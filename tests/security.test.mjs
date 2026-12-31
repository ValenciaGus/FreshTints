// npm test
/* Each test covers one way the site could be misused. If a change breaks one, fix the change and keep the test. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { appointments } from "../lib/appointments.ts";
import { visitor } from "../lib/limits.ts";
import { pagePolicy, secure } from "../lib/security.ts";
import { booking, call, database, inDays, migrate, migrations, owner, site } from "./site.mjs";

const rows = db => db.sql.prepare("SELECT * FROM appointments ORDER BY created, rowid").all();
const from = address => ({ Origin: site, "cf-connecting-ip": address });
const quiet = (t, method) => t.mock.method(console, method, () => {});
const added = change => ({ ...booking(change), action: "add", status: "Approved", internal: "" });

test("only this site can send changes", async () => {
  const db = database();
  const sent = headers => call(db, "", booking(), headers).then(reply => reply.status);
  assert.equal(await sent({ "Sec-Fetch-Site": "same-origin", Origin: site }), 200);
  assert.equal(await sent({ Origin: site }), 200, "older browsers send only Origin");
  for (const headers of [
    {}, { Origin: "null" }, { Origin: "https://evil.example" }, { Origin: site + ".evil.example" },
    { "Sec-Fetch-Site": "cross-site", Origin: site }, { "Sec-Fetch-Site": "same-site" }, { "Sec-Fetch-Site": "none" },
  ]) assert.equal(await sent(headers), 403, JSON.stringify(headers));
  assert.equal(rows(db).length, 2);
});

test("an endless request is cut off early", async () => {
  let sent = 0;
  const body = new ReadableStream({ pull(stream) { stream.enqueue(new Uint8Array(4000).fill(32)); if (++sent === 2000) stream.close(); } });
  const res = await appointments(new Request(site + "/api/appointments", {
    method: "POST", body, duplex: "half", headers: { "Content-Type": "application/json", Origin: site },
  }), database(), owner, "");
  assert.equal(res.status, 413);
  assert.ok(sent < 10, `read ${sent} pieces`);
});

test("text cannot hide, reverse or break up what staff see", async () => {
  const db = database();
  await call(db, "", booking({ name: "Ana\u202e\u0000\u200b\ud800  M\u2028ora", vehicle: "BMW\nM4", notes: "one\r\ntwo\n\n\n\n\nthree\u0007" }));
  await call(db, "", booking({ name: "e" + "\u0301".repeat(60) }));
  await call(db, "", booking({ name: "Zoë 田中 👨‍👩‍👧 O’Neil <b>" }));
  const [first, accents, plain] = rows(db);
  assert.deepEqual([first.name, first.vehicle, first.notes], ["Ana M ora", "BMW M4", "one\ntwo\n\nthree"]);
  assert.ok(accents.name.length <= 5);
  assert.equal(plain.name, "Zoë 田中 👨‍👩‍👧 O’Neil <b>");
  for (const name of ["\u200b\u200b", "\u3164\uffa0", "   ", "...", "\u0000"]) assert.equal((await call(db, "", booking({ name }))).status, 400);
});

test("invalid values are refused", async () => {
  const db = database();
  for (const change of [
    { phone: "-7145550123456789" }, { phone: 7145550123 }, { coverage: "Free" }, { shade: "-5%" }, { time: "25:00" }, { date: "2030-02-30" },
    { name: "x".repeat(81) }, { name: { toString: 1 } }, { notes: "x".repeat(401) }, { id: "1" }, { price: 0 }, { status: "Approved" },
    { version: 9 }, { website: "spam" }, { reference: "https://evil.example/a.webp" }, { reference: "images/../staff" }, { date: inDays(367) },
  ]) assert.equal((await call(db, "", booking(change))).status, 400, JSON.stringify(change));
  for (const data of [[], "text", 5, { action: "delete" }, { action: "__proto__" }]) assert.ok([400, 403].includes((await call(db, "", data)).status));
  assert.equal(rows(db).length, 0);
  assert.equal((await call(db, owner, added({ date: inDays(700) }))).status, 200, "staff can plan further ahead");
});

test("sending the same request again saves it once", async () => {
  const db = database(), first = booking();
  for (const again of [first, first, { ...first, id: crypto.randomUUID() }, { ...first, id: crypto.randomUUID(), phone: "+1 " + first.phone }])
    assert.equal((await call(db, "", again)).status, 200);
  assert.equal(rows(db).length, 1);
  await call(db, "", { ...first, id: crypto.randomUUID(), vehicle: "Audi A4" });
  assert.equal(rows(db).length, 2, "a second car is a second request");
});

test("one visitor cannot flood the booking form", async t => {
  const db = database(), first = booking(), log = quiet(t, "warn");
  await call(db, "", first, from("203.0.113.7"));
  const replies = await Promise.all(Array.from({ length: 30 }, () => call(db, "", booking(), from("203.0.113.7"))));
  const refused = replies.filter(reply => reply.status === 429);
  assert.equal(rows(db).length, 10);
  assert.equal(refused.length, 21);
  assert.ok(refused.every(reply => Number(reply.headers.get("retry-after")) > 0 && /Instagram/.test(reply.error)));
  assert.deepEqual(log.mock.calls[0].arguments, ["Booking refused, limit reached: visitor-hour"]);
  assert.equal((await call(db, "", first, from("203.0.113.7"))).status, 200, "a repeat of a saved request is still confirmed");
  assert.equal((await call(db, "", booking(), from("203.0.113.8"))).status, 200, "other visitors are not affected");
  assert.equal((await call(db, owner, added(), from("203.0.113.7"))).status, 200, "staff are not limited");
});

test("changing address or phone number does not get around the limits", async t => {
  quiet(t, "warn");
  const phone = database();
  for (let i = 0; i < 12; i++) {
    const number = i % 2 ? "(714) 555-0100" : "+1 714 555 0100";
    await call(phone, "", booking({ phone: number, vehicle: "Car " + i }), from("198.51.100." + i));
  }
  assert.equal(rows(phone).length, 5);
  const everyone = database();
  await Promise.all(Array.from({ length: 90 }, (_, i) => call(everyone, "", booking(), from("198.51.100." + i))));
  assert.equal(rows(everyone).length, 60);
});

test("the limits lift again, and keep no addresses or phone numbers", async t => {
  quiet(t, "warn");
  const db = database(), sent = booking();
  const send = () => call(db, "", booking(), from("203.0.113.7")).then(reply => reply.status);
  await call(db, "", sent, from("203.0.113.7"));
  for (let i = 0; i < 12; i++) await send();
  const kept = JSON.stringify(db.sql.prepare("SELECT * FROM limits").all());
  assert.ok(!kept.includes("203.0.113.7") && !kept.includes(sent.phone));
  assert.equal(await send(), 429);
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 3_601_000 });
  assert.equal(await send(), 200);
});

test("a broken counter never costs a booking", async t => {
  const db = database(), log = quiet(t, "error");
  db.sql.exec("DROP TABLE limits");
  assert.equal((await call(db, "", booking())).status, 200);
  assert.equal(rows(db).length, 1);
  assert.equal(log.mock.callCount(), 1);
});

test("visitors are told apart by address", () => {
  const who = address => visitor(new Request(site, { headers: address ? { "cf-connecting-ip": address } : {} }));
  assert.equal(who("203.0.113.7"), "203.0.113.7");
  assert.equal(who("::ffff:203.0.113.7"), "203.0.113.7");
  assert.equal(who("2001:db8:1:2::1"), who("2001:DB8:1:2:ffff::9"), "one home has a whole range");
  assert.notEqual(who("2001:db8:1:2::1"), who("2001:db8:1:3::1"));
  for (const address of ["", "127.0.0.1", "10.1.2.3", "::1", "2a06:98c0:3600::103"]) assert.equal(who(address), "", address);
});

test("nobody can give themselves access", async t => {
  quiet(t, "warn");
  const db = database(), manager = "manager@example.test", employee = "employee@example.test", stranger = "stranger@example.test";
  await call(db, owner, { action: "grant", email: manager, role: "Manager" });
  await call(db, manager, { action: "grant", email: employee, role: "Employee" });
  for (const [user, data] of [
    ["", { action: "grant", email: stranger, role: "Employee" }], [stranger, { action: "grant", email: stranger, role: "Manager" }],
    [employee, { action: "grant", email: stranger, role: "Employee" }], [employee, { action: "grant", email: employee, role: "Manager" }],
    [manager, { action: "grant", email: stranger, role: "Manager" }], [manager, { action: "remove", email: owner, role: "Manager" }],
    [manager, { action: "grant", email: owner, role: "Employee" }], [manager, { action: "grant", email: manager, role: "Employee" }],
    [manager, { action: "grant", email: stranger, role: "Owner" }], [manager, { action: "change", email: employee, role: "Employee", to: "Manager" }],
    [manager, { action: "change", email: manager, role: "Manager", to: "Owner" }], [employee, { action: "change", email: employee, role: "Employee", to: "Owner" }],
  ]) assert.equal((await call(db, user, data)).status, 403, `${user} ${JSON.stringify(data)}`);
  assert.equal(db.sql.prepare("SELECT count(*) AS n FROM team").get().n, 2);
  db.sql.prepare("INSERT INTO team VALUES(?,'Admin',1)").run(stranger);
  assert.equal((await call(db, stranger)).status, 403, "a role the site does not know opens nothing");
});

test("owners manage everyone except themselves and the main owner", async t => {
  quiet(t, "warn");
  const db = database(), second = "second@gmail.com", third = "third@example.test";
  const team = async () => (await call(db, owner)).team.map(person => [person.email, person.role, !!person.main]);
  const send = (user, action, email, role, to) => call(db, user, { action, email, role, to }).then(reply => reply.status);
  assert.equal(await send(owner, "grant", second, "Owner"), 200);
  assert.equal(await send(second, "grant", third, "Employee"), 200);
  assert.equal(await send(second, "change", third, "Employee", "Owner"), 200);
  assert.equal(await send(third, "change", second, "Owner", "Manager"), 200, "an owner can change another");
  assert.equal(await send(second, "remove", third, "Owner"), 403, "who is then no longer an owner");
  assert.deepEqual(await team(), [[owner, "Owner", true], [second, "Manager", false], [third, "Owner", false]]);
  for (const [action, email, role, to] of [
    ["remove", owner, "Owner"], ["change", owner, "Owner", "Employee"], ["grant", owner, "Employee"], ["remove", third, "Owner"], ["change", third, "Owner", "Manager"], ["grant", third, "Employee"],
  ]) assert.equal(await send(third, action, email, role, to), 403, `${action} ${email}`);
  assert.equal(await send(third, "change", second, "Employee", "Owner"), 409, "the role on screen was out of date");
  for (const to of [undefined, "Manager", "owner", "Admin", ["Owner"]]) assert.equal(await send(owner, "change", second, "Manager", to), 400, String(to));
  assert.equal((await call(db, owner, { action: "grant", email: "x@example.test", role: "Employee", to: "Owner" })).status, 400);
  assert.equal(await send(owner, "remove", third, "Owner"), 200);
  assert.equal((await call(db, third)).status, 403);
  assert.deepEqual((await call(db, owner)).changes.slice(0, 2).map(c => [c.action, c.role]), [["Removed", "Owner"], ["Changed", "Owner to Manager"]]);
});

test("the main owner cannot be changed under another spelling of the same Gmail account", async t => {
  quiet(t, "warn");
  const db = database(), main = "the.shop@gmail.com", second = "second@gmail.com";
  const send = (user, data) => call(db, user, data, undefined, "", main);
  await send(main, { action: "grant", email: second, role: "Owner" });
  for (const email of [main, "theshop@gmail.com", "T.heShop@googlemail.com"])
    for (const action of ["grant", "remove"]) assert.equal((await send(second, { action, email, role: "Owner" })).status, 403, `${action} ${email}`);
  assert.deepEqual((await send(main)).team.map(person => person.email), [main, second]);
});

test("a look-alike address is not a team member", async () => {
  const db = database();
  await call(db, owner, { action: "grant", email: "Kim@Example.test", role: "Employee" });
  assert.equal((await call(db, "KIM@example.TEST")).status, 200, "capital letters do not matter");
  assert.equal((await call(db, "\u212aim@example.test")).status, 403, "the Kelvin sign is not a K");
});

test("nobody is the owner when the setting is missing", async () => {
  for (const user of ["", " ", owner, "undefined"])
    assert.notEqual((await appointments(new Request(site + "/api/appointments"), database(), "", user)).status, 200);
});

test("changes to team access are recorded, for managers only", async t => {
  quiet(t, "warn");
  const db = database(), manager = "manager@example.test", employee = "employee@example.test";
  await call(db, owner, { action: "grant", email: manager, role: "Manager" });
  const twice = [1, 2].map(() => call(db, manager, { action: "grant", email: employee, role: "Employee" }));
  assert.deepEqual((await Promise.all(twice)).map(reply => reply.status), [200, 409], "sent twice at the same moment");
  await call(db, manager, { action: "grant", email: employee, role: "Employee" });
  await call(db, employee, { action: "remove", email: manager, role: "Manager" });
  const seen = await call(db, employee);
  assert.deepEqual([seen.team, seen.changes], [[], []]);
  await call(db, owner, { action: "remove", email: employee, role: "Employee" });
  await call(db, owner, { action: "remove", email: employee, role: "Employee" });
  assert.deepEqual((await call(db, manager)).changes.map(c => [c.action, c.email, c.role, c.actor]), [
    ["Removed", employee, "Employee", owner], ["Granted", employee, "Employee", manager], ["Granted", manager, "Manager", owner],
  ]);
});

test("a very long list loads in parts and never hides an upcoming appointment", async () => {
  const db = database();
  await call(db, owner, added({ name: "Booked long ago" }));
  db.sql.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<1500)
    INSERT INTO appointments SELECT 'x'||i,'Junk','7145550100','Car','Windshield','5%','2020-01-01','10:00','','','','Pending','[]',${Date.now()}+i,1 FROM n`);
  const first = await call(db, owner);
  assert.equal(first.records.length, 1001);
  assert.equal(first.more, true);
  assert.ok(first.records.some(record => record.name === "Booked long ago"));
  const all = await call(db, owner, undefined, undefined, "?pages=2");
  assert.deepEqual([all.records.length, all.more], [1501, false]);
  for (const pages of ["-1", "0", "abc", "1e9", "' OR 1=1"]) assert.equal((await call(db, owner, undefined, undefined, "?pages=" + encodeURIComponent(pages))).status, 200);
});

test("the update keeps every existing appointment, and the site still loads if it has not run yet", async t => {
  const sql = new DatabaseSync(":memory:");
  migrate(sql, migrations.slice(0, 1));
  sql.exec("INSERT INTO appointments VALUES('a','Ana','7145550100','Car','Windshield','5%','2030-01-01','10:00','','','','Approved','[]',1,3); INSERT INTO team VALUES('a@example.test','Manager',1)");
  const saved = () => ["appointments", "team"].map(table => sql.prepare("SELECT * FROM " + table).all());
  const before = saved();
  migrate(sql, migrations.slice(1));
  assert.deepEqual(saved(), before);

  quiet(t, "error");
  const old = database(migrations.slice(0, 1));
  assert.equal((await call(old, "", booking())).status, 200);
  assert.equal((await call(old, owner)).records.length, 1);
});

test("pages run only the site's own scripts and cannot be framed by other sites", () => {
  const policy = pagePolicy("one-time-code", "hash");
  const page = secure(new Response("<p>", { headers: { "Content-Type": "text/html; charset=utf-8" } }), policy, site);
  assert.equal(page.headers.get("content-security-policy"), policy);
  assert.match(policy, /default-src 'none'/);
  assert.match(policy, /frame-ancestors 'self' https:\/\/chatgpt\.com$/);
  const scripts = policy.split("; ").find(rule => rule.startsWith("script-src"));
  assert.ok(!/unsafe|\*|https?:/.test(scripts), scripts);
  for (const name of ["x-content-type-options", "referrer-policy", "strict-transport-security", "permissions-policy"]) assert.ok(page.headers.get(name), name);
});

test("the site never sends visitors to another address", () => {
  const go = to => secure(new Response(null, { status: 302, headers: { Location: to } }), "", site);
  for (const to of ["https://evil.example", "//evil.example", "/\\evil.example", "http://example.test/", "javascript:alert(1)", "https://["]) {
    assert.equal(go(to).status, 404, to);
    assert.equal(go(to).headers.get("location"), null);
  }
  for (const to of ["/staff", "?a=1", site + "/staff"]) assert.equal(go(to).status, 302, to);
});

test("files get their headers too, and versioned files stay cached", () => {
  const rules = readFileSync("public/_headers", "utf8");
  assert.match(rules, /^\/\*\n(  .+\n)*  X-Content-Type-Options: nosniff$/m);
  assert.match(rules, /^\/_next\/static\/\*\n  Cache-Control: public, max-age=31536000, immutable$/m);
});
