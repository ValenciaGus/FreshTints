/* Shared by the tests: the site's database, built with the real migrations, and a way to call the booking API. */
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { appointments } from "../lib/appointments.ts";
import { localNow } from "../lib/booking.ts";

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
export async function call(db, user, data, headers = { Origin: site }, query = "") {
  const res = await appointments(new Request(site + "/api/appointments" + query, data && {
    method: "POST", body: JSON.stringify(data), headers: { "Content-Type": "application/json", ...headers },
  }), db, owner, user);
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
