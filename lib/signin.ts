/* Staff sign in with Google. This server talks to Google itself, so pages load no outside script and never see a Google token.
   Customers never come through here, because booking needs no account. */
import { Buffer } from "node:buffer";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { claim, signInRules } from "./limits";
import { fromThisSite, googlePage } from "./security";
import { address, findMember } from "./team";

const googleToken = "https://oauth2.googleapis.com/token";
const minute = 60, week = 7 * 24 * 60 * minute;
// With __Host- in front, browsers take these only from this exact site over HTTPS, so no other site can plant one.
const pending = "__Host-freshtints-signin", staff = "__Host-freshtints-staff";

const random = () => randomBytes(32).toString("base64url");
const hash = (value: string) => createHash("sha256").update(value).digest("base64url");

const cookie = (name: string, value: string, seconds: number, sameSite: "Lax" | "Strict") =>
  `${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=${sameSite}`;
function read(req: Request, name: string) {
  const value = (req.headers.get("cookie") || "").split(/; */).find(part => part.startsWith(name + "="))?.slice(name.length + 1) ?? "";
  return /^[\w-]{43}$/.test(value) ? value : "";
}
function go(to: string, ...cookies: string[]) {
  const headers = new Headers({ Location: to, "Cache-Control": "private, no-store" });
  for (const value of cookies) headers.append("Set-Cookie", value);
  return new Response(null, { status: 303, headers });
}
/** Back to the staff page, which explains the problem. Its words are in app/staff/dashboard.tsx. */
const back = (problem = "", ...cookies: string[]) => go("/staff" + (problem && "?signin=" + problem), ...cookies);

const settings = (env: Cloudflare.Env) =>
  ({ id: env.GOOGLE_CLIENT_ID?.trim(), secret: env.GOOGLE_CLIENT_SECRET?.trim(), owner: address(env.SHOP_OWNER_EMAIL || "") });
// This exact address has to be listed in the Google client.
const returnAddress = (req: Request) => new URL("/auth/google/callback", req.url).href;

/** Sends the visitor to Google to choose an account. */
export function startSignIn(req: Request, env: Cloudflare.Env) {
  const { id, secret } = settings(env);
  if (!id || !secret) return back("setup");
  // One secret stays in this browser. Google only gets its fingerprints, and they must all match when the visitor returns.
  const proof = random();
  return go(googlePage + "?" + new URLSearchParams({
    client_id: id, redirect_uri: returnAddress(req), response_type: "code", scope: "openid email", prompt: "select_account",
    state: hash("state " + proof), nonce: hash("nonce " + proof), code_challenge: hash(proof), code_challenge_method: "S256",
  }), cookie(pending, proof, 10 * minute, "Lax"));
}

const answer = z.object({ id_token: z.string().optional(), error: z.string().max(60).optional() });
const identity = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]), aud: z.string(), exp: z.number(), nonce: z.string(),
  email: z.string(), email_verified: z.boolean(), hd: z.string().optional(),
});
/** Reads the middle part of a Google token. It came straight from Google, so its signature needs no second check. */
function claims(token = "") {
  try {
    return identity.parse(JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()));
  } catch {
    return null;
  }
}

/** Google sends the visitor back here. Only people on the team get a session. */
export async function finishSignIn(req: Request, env: Cloudflare.Env, ask: typeof fetch = fetch) {
  const { id, secret, owner } = settings(env), db = env.DB!, asked = new URL(req.url).searchParams, proof = read(req, pending);
  const done = (problem = "", ...cookies: string[]) => back(problem, cookie(pending, "", 0, "Lax"), ...cookies);
  try {
    if (!id || !secret) return done("setup");
    if (!proof || asked.get("state") !== hash("state " + proof)) return done("again");
    const code = asked.get("code");
    if (!code) return done(asked.get("error") === "access_denied" ? "" : "again");
    const full = await signInRules(req).then(rules => claim(db, rules))
      .catch(err => { console.error("Could not check the sign-in limit", err); return null; });
    if (full) return done("busy");

    const reply = await ask(googleToken, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        grant_type: "authorization_code", code, redirect_uri: returnAddress(req), client_id: id, client_secret: secret, code_verifier: proof,
      }),
    });
    const { id_token, error } = answer.catch({}).parse(await reply.json().catch(() => ({})));
    if (!reply.ok) {
      console.error(`Google refused a sign-in: ${reply.status} ${error ?? "without a reason"}`);
      // A code that is old or already used is the visitor's to fix. Any other refusal is about the client ID or secret.
      return done(reply.status >= 500 || error === "invalid_grant" ? "again" : "setup");
    }
    const person = claims(id_token);
    if (!person || person.aud !== id || person.nonce !== hash("nonce " + proof) || person.exp * 1000 <= Date.now()) {
      console.error("Google's reply did not match the sign-in it was for");
      return done("again");
    }
    // Google runs Gmail and Workspace addresses itself. Any other address could belong to someone new by now.
    const email = address(person.email);
    if (!person.email_verified || !(person.hd || /@(gmail|googlemail)\.com$/.test(email))) return done("outside");
    const member = await findMember(db, owner, email);
    if (!member) return done(owner ? "denied" : "setup");

    const key = random(), now = Date.now();
    await db.batch([
      db.prepare("DELETE FROM sessions WHERE expires<=?").bind(now),
      // Only the fingerprint is kept, so nobody who reads the database can use it to sign in.
      db.prepare("INSERT INTO sessions(id,email,created,expires) VALUES(?,?,?,?)").bind(hash(key), member.email, now, now + week * 1000),
    ]);
    return done("", cookie(staff, key, week, "Strict"));
  } catch (err) {
    console.error("Sign-in failed", err);
    return done("again");
  }
}

/** The signed-in person's address, or "" for a visitor. What they may do is decided separately, by their role. */
export async function signedIn(req: Request, db: D1Database) {
  const key = read(req, staff);
  if (!key) return "";
  const session = await db.prepare("SELECT email FROM sessions WHERE id=? AND expires>?").bind(hash(key), Date.now()).first<{ email: string }>();
  return session?.email ?? "";
}

export async function signOut(req: Request, db: D1Database) {
  if (!fromThisSite(req)) return new Response("Please sign out from the staff page.", { status: 403 });
  const key = read(req, staff);
  if (key) await db.prepare("DELETE FROM sessions WHERE id=?").bind(hash(key)).run().catch(err => console.error("Could not end a session", err));
  return go("/", cookie(staff, "", 0, "Strict"));
}
