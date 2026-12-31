// npm test
/* Each test covers one way someone could get into the staff dashboard who should not. If a change breaks one, fix the change and keep the test. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { secure } from "../lib/security.ts";
import { signedIn, signOut } from "../lib/signin.ts";
import { call, cookies, database, owner, signIn, site } from "./site.mjs";

const quiet = (t, method) => t.mock.method(console, method, () => {});
const shop = { email: owner, hd: "example.test" };
const sessions = db => db.sql.prepare("SELECT * FROM sessions").all();
const as = cookie => new Request(site + "/api/appointments", { headers: { cookie } });

test("only people on the team can sign in", async () => {
  const db = database();
  await call(db, owner, { action: "grant", email: "Kim.Lee@gmail.com", role: "Manager" });
  await call(db, owner, { action: "grant", email: "sam@example.test", role: "Employee" });
  for (const [person, email] of [[shop, owner], [{ email: "kim.lee@gmail.com" }, "kim.lee@gmail.com"], [{ email: "Sam@example.test", hd: "example.test" }, "sam@example.test"]]) {
    const visit = await signIn(db, person);
    assert.deepEqual([visit.to, visit.email], ["/staff", email]);
    assert.equal((await call(db, visit.email)).status, 200);
  }
  const before = sessions(db).length;
  for (const email of ["stranger@gmail.com", "kim.lee@gmail.com.evil.example", "\u212aim.lee@gmail.com", "kimlee@example.test", "kim.lee+1@gmail.com", "", "%", "' OR 1=1--@gmail.com"]) {
    const visit = await signIn(db, { email, hd: "example.test" });
    assert.deepEqual([visit.to, visit.session, visit.email], ["/staff?signin=denied", "", ""], email);
  }
  assert.equal(sessions(db).length, before);
});

test("Google is asked for the least it can give, and only on its own page", async () => {
  const { start, asked } = await signIn(database(), shop), to = start.headers.get("location");
  assert.equal(new URL(to).origin + new URL(to).pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.deepEqual([asked.scope, asked.response_type, asked.code_challenge_method, asked.redirect_uri], ["openid email", "code", "S256", site + "/auth/google/callback"]);
  const secret = cookies(start).split("=")[1];
  assert.ok(!to.includes(secret) && !to.includes("client_secret"), "neither secret is in the address");
  assert.equal(secure(start, "", site).headers.get("location"), to);
  for (const other of ["https://accounts.google.com/", "https://accounts.google.com.evil.example/o/oauth2/v2/auth?", "https://accounts.google.com/o/oauth2/v2/auth/../../x?", "http://accounts.google.com/o/oauth2/v2/auth?"])
    assert.equal(secure(new Response(null, { status: 303, headers: { Location: other } }), "", site).status, 404, other);
});

test("a sign-in can only be finished by the browser that started it", async t => {
  quiet(t, "error");
  const db = database(), other = await signIn(db, shop);
  const count = sessions(db).length, blank = createHash("sha256").update("state ").digest("base64url");
  for (const returning of [
    { cookie: "" }, { cookie: "", state: blank }, { state: "" }, { state: "x".repeat(43) }, { state: other.asked.state }, { cookie: cookies(other.start) },
    { cookie: "__Host-freshtints-signin=short" }, { cookie: "freshtints-signin=" + cookies(other.start).split("=")[1] },
  ]) {
    const visit = await signIn(db, shop, { returning });
    assert.deepEqual([visit.to, visit.calls, visit.session], ["/staff?signin=again", 0, ""], JSON.stringify(returning));
  }
  // Another browser's cookie and matching state, but a code that Google gave to this one.
  const mixed = await signIn(db, shop, { returning: { state: other.asked.state, cookie: cookies(other.start) } });
  assert.deepEqual([mixed.to, mixed.calls, mixed.session], ["/staff?signin=again", 1, ""]);
  assert.equal((await signIn(db, shop, { returning: { code: "used" } })).to, "/staff?signin=again");
  assert.equal(sessions(db).length, count);
});

test("a token that was not made for this sign-in is refused", async t => {
  quiet(t, "error");
  const db = database();
  for (const change of [{ aud: "another-client" }, { iss: "https://evil.example" }, { nonce: "old" }, { nonce: undefined }, { exp: Date.now() / 1000 - 1 }, { exp: undefined }, { email: undefined }, { email_verified: undefined }])
    assert.equal((await signIn(db, { ...shop, ...change })).to, "/staff?signin=again", JSON.stringify(change));
  for (const body of ["not json", "null", "{}", '{"id_token":5}', '{"id_token":"x"}', '{"id_token":"x.e30.x"}', '{"id_token":"x.bm8.x"}'])
    assert.equal((await signIn(db, shop, { google: async () => new Response(body) })).to, "/staff?signin=again", body);
  assert.equal(sessions(db).length, 0);
});

test("an address Google does not run proves nothing", async () => {
  const db = database();
  await call(db, owner, { action: "grant", email: "kim@yahoo.example", role: "Employee" });
  for (const person of [{ email: "kim@yahoo.example" }, { email: owner }, { ...shop, email_verified: false }, { email: "kim@gmail.com.yahoo.example" }, { email: "kim@notgmail.com" }, { email: owner, hd: "" }])
    assert.deepEqual([(await signIn(db, person)).to, sessions(db).length], ["/staff?signin=outside", 0], JSON.stringify(person));
});

test("dots in a Gmail address do not matter, so nobody is locked out or added twice", async t => {
  quiet(t, "warn");
  const db = database(), env = { SHOP_OWNER_EMAIL: " The.Shop@gmail.com " };
  for (const email of ["the.shop@gmail.com", "theshop@gmail.com", "T.h.e.shop@googlemail.com"]) assert.equal((await signIn(db, { email }, { env })).email, "the.shop@gmail.com", email);
  await call(db, owner, { action: "grant", email: "kim.lee@gmail.com", role: "Employee" });
  assert.equal((await signIn(db, { email: "kimlee@gmail.com" })).email, "kim.lee@gmail.com");
  assert.equal((await call(db, owner, { action: "grant", email: "kimlee@googlemail.com", role: "Manager" })).status, 409);
  await call(db, owner, { action: "grant", email: "kim.lee@example.test", role: "Employee" });
  assert.equal((await signIn(db, { email: "kimlee@example.test", hd: "example.test" })).to, "/staff?signin=denied", "elsewhere dots make a different address");
});

test("the sign-in stays out of reach of scripts, other sites and anyone reading the database", async () => {
  const db = database(), { start, end, session } = await signIn(db, shop);
  const [started] = start.headers.getSetCookie(), [cleared, kept] = end.headers.getSetCookie();
  assert.match(started, /^__Host-freshtints-signin=[\w-]{43}; Path=\/; Max-Age=600; HttpOnly; Secure; SameSite=Lax$/);
  assert.equal(cleared, "__Host-freshtints-signin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax");
  assert.match(kept, /^__Host-freshtints-staff=[\w-]{43}; Path=\/; Max-Age=604800; HttpOnly; Secure; SameSite=Strict$/);
  for (const reply of [start, end]) assert.equal(reply.headers.get("cache-control"), "private, no-store");
  const [saved] = sessions(db);
  assert.ok(!JSON.stringify(saved).includes(session.split("=")[1]), "only a fingerprint is stored");
  assert.equal(await signedIn(as("__Host-freshtints-staff=" + saved.id), db), "", "and the fingerprint does not sign anyone in");
});

test("a sign-in ends after a week, and at once when signing out", async t => {
  const db = database(), { session } = await signIn(db, shop), phone = await signIn(db, shop);
  const leave = headers => signOut(new Request(site + "/auth/signout", { method: "POST", headers: { cookie: session, ...headers } }), db);
  for (const headers of [{}, { "Sec-Fetch-Site": "cross-site" }, { "Sec-Fetch-Site": "same-site", Origin: site }, { Origin: "https://evil.example" }])
    assert.equal((await leave(headers)).status, 403, "another site cannot sign staff out");
  assert.equal(await signedIn(as(session), db), owner);
  const left = await leave({ "Sec-Fetch-Site": "same-origin" });
  assert.deepEqual([left.status, left.headers.get("location")], [303, "/"]);
  assert.match(left.headers.getSetCookie()[0], /^__Host-freshtints-staff=; .*Max-Age=0/);
  assert.equal(await signedIn(as(session), db), "", "a copy of the cookie is useless");
  assert.equal(await signedIn(as(phone.session), db), owner, "other devices stay signed in");
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 7 * 86_400_000 + 1000 });
  assert.equal(await signedIn(as(phone.session), db), "");
  await signIn(db, shop);
  assert.equal(sessions(db).length, 1, "old sign-ins are cleared away");
});

test("someone who is removed is signed out, even if they are added back", async () => {
  const db = database(), email = "kim.lee@gmail.com", access = { email, role: "Employee" };
  await call(db, owner, { action: "grant", ...access });
  const { session } = await signIn(db, { email: "kimlee@gmail.com" }), who = () => signedIn(as(session), db);
  assert.equal((await call(db, owner, { action: "remove", email, role: "Manager" })).status, 409);
  assert.equal(await who(), email, "a removal that did not happen signs nobody out");
  await call(db, owner, { action: "change", ...access, to: "Manager" });
  assert.equal((await call(db, await who())).user.role, "Manager", "a new role counts at once");
  await call(db, owner, { action: "remove", email, role: "Manager" });
  assert.equal(await who(), "");
  await call(db, owner, { action: "grant", ...access });
  assert.equal(await who(), "");
});

test("headers, guesses and made-up cookies sign nobody in", async () => {
  const db = database();
  await signIn(db, shop);
  for (const headers of [
    { "oai-authenticated-user-id": "x", "oai-authenticated-user-email": owner }, { authorization: "Bearer " + owner }, { cookie: "" }, { cookie: "__Host-freshtints-staff" },
    { cookie: "__Host-freshtints-staff=" }, { cookie: "__Host-freshtints-staff=" + owner }, { cookie: "__Host-freshtints-staff=" + "A".repeat(43) }, { cookie: "__Host-freshtints-staff=' OR 1=1--" },
  ]) assert.equal(await signedIn(new Request(site, { headers }), db), "", JSON.stringify(headers));
});

test("missing or wrong Google settings let nobody in, and say so", async t => {
  const log = quiet(t, "error"), db = database();
  for (const env of [{ GOOGLE_CLIENT_ID: undefined }, { GOOGLE_CLIENT_SECRET: " " }]) {
    const visit = await signIn(db, shop, { env });
    assert.deepEqual([visit.start.headers.get("location"), visit.to, visit.calls], ["/staff?signin=setup", "/staff?signin=setup", 0]);
  }
  assert.equal((await signIn(db, shop, { env: { GOOGLE_CLIENT_SECRET: "wrong" } })).to, "/staff?signin=setup");
  assert.deepEqual(log.mock.calls[0].arguments, ["Google refused a sign-in: 401 invalid_client"]);
  for (const person of [shop, { ...shop, email: "" }])
    assert.deepEqual([(await signIn(db, person, { env: { SHOP_OWNER_EMAIL: "" } })).to, sessions(db).length], ["/staff?signin=setup", 0], "without an owner nobody is one");
  assert.equal((await signIn(db, shop, { env: { GOOGLE_CLIENT_ID: " client\n", GOOGLE_CLIENT_SECRET: "secret " } })).to, "/staff", "stray spaces from pasting do no harm");
});

test("trouble at Google or in the database never signs anyone in", async t => {
  const log = quiet(t, "error"), db = database();
  for (const google of [async () => { throw new Error("offline"); }, async () => new Response("<html>", { status: 502 }), async () => new Response(null, { status: 302, headers: { Location: "https://evil.example" } })])
    assert.notEqual((await signIn(db, shop, { google })).to, "/staff");
  assert.equal((await signIn(db, shop, { returning: { code: "", error: "access_denied" } })).to, "/staff", "choosing Cancel is not an error");
  assert.equal((await signIn(db, shop, { returning: { code: "", error: "Call 555-0100" } })).to, "/staff?signin=again", "outside text is not passed on");
  assert.equal(sessions(db).length, 0);
  assert.ok(!JSON.stringify(log.mock.calls.map(c => c.arguments.map(String))).includes(owner), "the log names nobody");
  db.sql.exec("DROP TABLE limits");
  assert.equal((await signIn(db, shop, { headers: { "cf-connecting-ip": "203.0.113.7" } })).to, "/staff", "a broken counter does not lock staff out");
});

test("one visitor cannot keep the sign-in busy", async () => {
  const db = database(), visits = [];
  for (let i = 0; i < 32; i++) visits.push(await signIn(db, { email: "stranger@gmail.com" }, { headers: { "cf-connecting-ip": "203.0.113.7" } }));
  assert.deepEqual(visits.map(v => v.calls), [...Array(30).fill(1), 0, 0], "Google is not asked again");
  assert.equal(visits.at(-1).to, "/staff?signin=busy");
  assert.equal((await signIn(db, shop, { headers: { "cf-connecting-ip": "203.0.113.8" } })).to, "/staff");
});
