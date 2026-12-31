/* Counts what visitors send, so nobody can flood the booking form or the sign-in. Each rule is one row in the limits table. */
const hour = 3_600_000, day = 24 * hour;
export type Rule = { key: string; most: number; per: number };

// Addresses that do not stand for one person: this computer, a private network, or Cloudflare's own servers.
const shared = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|f[cd]|fe80:|2a06:98c0:3600:)/;

/** Who sent the request, or "" when that cannot be told. Cloudflare sets this header, and visitors cannot change it. */
export function visitor(req: Request) {
  // An ordinary address can also be written in the longer form, with this start.
  const address = (req.headers.get("cf-connecting-ip") || "").trim().toLowerCase().replace(/^::ffff:(?=[\d.]+$)/, "");
  if (!address || shared.test(address)) return "";
  if (!address.includes(":")) return address;
  // One home or phone has a whole IPv6 range to itself, and the first four groups name that range.
  const [start, end] = address.split("::").map(half => half ? half.split(":") : []);
  const groups = end ? [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end] : start;
  return groups.slice(0, 4).join(":");
}

// Keep a fingerprint, not the address or phone number itself. The rows are deleted when they expire.
async function mark(value: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("fresh-tints " + value));
  return Array.from(new Uint8Array(hash).slice(0, 16), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** The most a visitor, a phone number and the whole site may send. Generous for customers, far too low for a flood. */
export async function bookingRules(req: Request, phone: string): Promise<Rule[]> {
  const from = visitor(req);
  const person = from && await mark("visitor " + from);
  return [
    ...(person ? [{ key: "visitor-hour:" + person, most: 10, per: hour }, { key: "visitor-day:" + person, most: 20, per: day }] : []),
    { key: "phone-day:" + await mark("phone " + phone), most: 5, per: day },
    { key: "site-hour", most: 60, per: hour },
    { key: "site-day", most: 200, per: day },
  ];
}

/** Each sign-in asks Google, so one visitor may only try so often. There is no limit for everyone, which could lock staff out. */
export async function signInRules(req: Request): Promise<Rule[]> {
  const from = visitor(req);
  return from ? [{ key: "signin-hour:" + await mark("visitor " + from), most: 30, per: hour }] : [];
}

/**
 * Takes one place under every rule, or none at all if any rule is full. Returns the full rule and the seconds to wait.
 * It is one transaction, so requests that arrive together cannot slip past the limit.
 */
export async function claim(db: D1Database, rules: Rule[], now = Date.now()) {
  if (!rules.length) return null;
  const table = `WITH rule(key,most,expires) AS (VALUES ${rules.map(() => "(?,?,?)").join(",")})`;
  const values = rules.flatMap(rule => [rule.key, rule.most, now + rule.per]);
  const full = "FROM limits JOIN rule USING(key) WHERE limits.hits>=rule.most";
  const [, taken, blocked] = await db.batch<{ key: string; until: number }>([
    db.prepare("DELETE FROM limits WHERE expires<=?").bind(now),
    db.prepare(`${table} INSERT INTO limits(key,hits,expires) SELECT key,1,expires FROM rule WHERE NOT EXISTS (SELECT 1 ${full}) ON CONFLICT(key) DO UPDATE SET hits=hits+1`).bind(...values),
    db.prepare(`${table} SELECT key, limits.expires AS until ${full} ORDER BY until DESC LIMIT 1`).bind(...values),
  ]);
  const [stop] = blocked.results;
  if (taken.meta.changes || !stop) return null;
  return { rule: stop.key.split(":")[0], wait: Math.ceil((stop.until - now) / 1000) };
}
