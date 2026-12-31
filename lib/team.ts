/* Who may open the staff dashboard: the main owner, named in the host's settings, and the people in the team table. */
import type { Member } from "./booking";

// Only A to Z change case. A few other letters turn into plain ones, and would match someone else's address.
export const address = (email: string) => email.trim().replace(/[A-Z]+/g, letters => letters.toLowerCase());

// Gmail ignores dots, so kim.lee@gmail.com and kimlee@gmail.com are one Google account.
const account = (email: string) =>
  address(email).replace(/^([^@]+)@(?:gmail|googlemail)\.com$/, (_, name: string) => name.replaceAll(".", "") + "@gmail.com");
export const sameAccount = (a: string, b: string) => account(a) === account(b);

const everyone = "SELECT email,role FROM team WHERE role IN ('Owner','Manager','Employee')";
export const members = async (db: D1Database) => (await db.prepare(everyone + " ORDER BY created").all<Member>()).results;

/** Asked on every request, so a change to someone's access counts at once. */
export async function roleFor(db: D1Database, owner: string, email: string): Promise<Member | null> {
  if (!email) return null;
  if (email === owner) return { email, role: "Owner" };
  return db.prepare(everyone + " AND email=?").bind(email).first<Member>();
}

/** The team member a Google account belongs to, with the address as the team wrote it, or null for anyone else. */
export async function findMember(db: D1Database, owner: string, email: string): Promise<Member | null> {
  if (owner && sameAccount(email, owner)) return { email: owner, role: "Owner" };
  return (await members(db)).find(person => sameAccount(person.email, email)) ?? null;
}
