import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const appointments = sqliteTable("appointments", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  vehicle: text("vehicle").notNull(),
  coverage: text("coverage").notNull(),
  shade: text("shade").notNull(),
  date: text("date").notNull(),
  time: text("time").notNull(),
  notes: text("notes").notNull(),
  reference: text("reference").notNull(),
  internal: text("internal").notNull(),
  status: text("status").notNull(),
  history: text("history").notNull(),
  created: integer("created").notNull(),
  version: integer("version").notNull().default(1),
}, (table) => [
  uniqueIndex("reserved_start").on(table.date,table.time).where(sql`status IN ('Approved','Rescheduled')`),
  index("appointments_created").on(table.created),
]);

export const team = sqliteTable("team", {
  email: text("email").primaryKey(),
  role: text("role").notNull(),
  created: integer("created").notNull(),
});

// Who is signed in. The id is a fingerprint of the key in that person's browser. See lib/signin.ts.
export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  created: integer("created").notNull(),
  expires: integer("expires").notNull(),
});

// Who gave, changed or removed dashboard access. Rows are only ever added.
export const accessLog = sqliteTable("access_log", {
  id: integer("id").primaryKey(),
  at: integer("at").notNull(),
  actor: text("actor").notNull(),
  action: text("action").notNull(),
  email: text("email").notNull(),
  role: text("role").notNull(),
});

// How often each visitor, phone number and the whole site has sent a request lately. See lib/limits.ts.
export const limits = sqliteTable("limits", {
  key: text("key").primaryKey(),
  hits: integer("hits").notNull(),
  expires: integer("expires").notNull(),
}, (table) => [index("limits_expires").on(table.expires)]);
