/* Shared by the tests: the site's database, built with the real migrations, and ways to sign in and call the booking API. */
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { appointments } from "../lib/appointments.ts";
import { localNow } from "../lib/booking.ts";
import { finishSignIn, signedIn, startSignIn } from "../lib/signin.ts";

export const migrations = readdirSync("drizzle").filter(file => file.endsWith(".sql")).sort();
export const migrate = (sql, files = migrations) => files.forEach(file => sql.exec(readFileSync("drizzle/" + file, "utf8")));

/** Works like the hosted database for everything the site uses. `sql` is the plain database behind it. */
export function database(files) {
  const sql = new DatabaseSync(":memory:");
  migrate(sql, files);
  const run = (query, values) => ({
    results: sql.prepare(query).all(...values),
    meta: { changes: sql.prepare("SELECT changes() AS n").get().n },
  });
  const prepare = (query, values = []) => ({
    now: () => run(query, values),
    bind: (...next) => prepare(query, next),
    first: async () => run(query, values).results[0] ?? null,
    all: async () => run(query, values),
    run: async () => run(query, values),
  });
  return {
    sql, prepare,
    async batch(list) {
      sql.exec("BEGIN");
      try {
        const results = list.map(statement => statement.now());
        sql.exec("COMMIT");
        return results;
      } catch (err) {
        sql.exec("ROLLBACK");
        throw err;
      }
    },
  };
}

export const site = "https://example.test";
export const owner = "owner@example.test";
/** Sends `data` as `user`, or reads the dashboard when there is no data. An empty user is a visitor. */
export async function call(db, user, data, headers = { Origin: site }, query = "", mainOwner = owner) {
  const res = await appointments(new Request(site + "/api/appointments" + query, data && {
    method: "POST", body: JSON.stringify(data), headers: { "Content-Type": "application/json", ...headers },
  }), db, mainOwner, user);
  return { status: res.status, headers: res.headers, ...await res.json() };
}

/** A date this many days from today, in Pacific time. */
export const inDays = days => localNow(new Date(Date.now() + days * 86_400_000)).slice(0, 10);

let count = 0;
/** A valid booking that differs from every other one. */
export const booking = (change = {}) => {
  count++;
  return {
    action: "request", id: crypto.randomUUID(), name: "Test visitor", phone: "714555" + String(count).padStart(4, "0"),
    date: inDays(30), time: "10:30", vehicle: "BMW M4", notes: "", coverage: "Full vehicle", shade: "35%", ...change,
  };
};

export const settings = { SHOP_OWNER_EMAIL: owner, GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret" };
/** The cookies a reply sets, in the form a browser sends them back. */
export const cookies = reply => reply.headers.getSetCookie().map(line => line.split(";")[0]).join("; ");
/**
 * Goes through the whole sign-in with a stand-in for Google that checks what Google checks.
 * `person` is what Google says about the account. `returning` changes what the browser brings back, and `google` changes Google's reply.
 */
export async function signIn(db, person, { returning = {}, google, headers, env } = {}) {
  env = { DB: db, ...settings, ...env };
  const start = startSignIn(new Request(site + "/auth/google"), env);
  const asked = Object.fromEntries(new URL(start.headers.get("location"), site).searchParams);
  const { cookie, ...query } = { cookie: cookies(start), code: "code", state: asked.state, ...returning };
  let calls = 0;
  const ask = async (url, { method, body, redirect, signal }) => {
    calls++;
    const sent = Object.fromEntries(body), matches = createHash("sha256").update(sent.code_verifier).digest("base64url") === asked.code_challenge;
    if (url !== "https://oauth2.googleapis.com/token" || method !== "POST" || sent.grant_type !== "authorization_code") throw new Error("Not a request Google knows");
    if (redirect !== "manual" || !signal) throw new Error("The secret could be sent on to another address, or the visitor could wait forever");
    if (sent.client_id !== "client" || sent.client_secret !== "secret") return Response.json({ error: "invalid_client" }, { status: 401 });
    if (sent.code !== "code" || sent.redirect_uri !== asked.redirect_uri || !matches) return Response.json({ error: "invalid_grant" }, { status: 400 });
    const token = { iss: "https://accounts.google.com", aud: "client", exp: Date.now() / 1000 + 3600, nonce: asked.nonce, email_verified: true, ...person };
    return Response.json({ id_token: `x.${Buffer.from(JSON.stringify(token)).toString("base64url")}.x` });
  };
  const end = await finishSignIn(new Request(`${site}/auth/google/callback?${new URLSearchParams(query)}`, { headers: { cookie, ...headers } }), env, google ?? ask);
  const session = cookies(end).split("; ").find(pair => pair.startsWith("__Host-freshtints-staff=")) ?? "";
  return { start, end, asked, calls, session, to: end.headers.get("location"), email: await signedIn(new Request(site, { headers: { cookie: session } }), db) };
}
