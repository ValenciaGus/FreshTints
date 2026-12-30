import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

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
]);

export const team = sqliteTable("team", {
  email: text("email").primaryKey(),
  role: text("role").notNull(),
  created: integer("created").notNull(),
});
