/* Headers for every page and API reply. Files in public/ get theirs from public/_headers. */
const always = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=31536000",
  "Permissions-Policy": "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()",
};

/**
 * What a page may load and run. Only this site's own scripts pass, so text that slips into a page can never run as code.
 * To add something from another company, such as a map or analytics, add its address to the line it needs.
 */
export const pagePolicy = (nonce: string, themeHash: string) => [
  "default-src 'none'",
  `script-src 'self' 'nonce-${nonce}' 'sha256-${themeHash}'`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  // ChatGPT may show the site inside its own window. No other website can put it in a frame.
  "frame-ancestors 'self' https://chatgpt.com",
].join("; ");

/** Where staff choose their Google account. The site never sends anyone to any other address. */
export const googlePage = "https://accounts.google.com/o/oauth2/v2/auth";

/** Browsers state which site a request came from, and a page cannot fake it. Only this site may make changes. */
export function fromThisSite(req: Request) {
  const site = req.headers.get("sec-fetch-site");
  return site ? site === "same-origin" : req.headers.get("origin") === new URL(req.url).origin;
}

/** Adds the headers, and stops any redirect that would leave the site, except the one to Google's sign-in page. */
export function secure(response: Response, policy: string, origin: string) {
  const target = response.headers.get("Location");
  const leaves = target !== null && !target.startsWith(googlePage + "?")
    && !(URL.canParse(target, origin) && new URL(target, origin).origin === origin);
  const safe = leaves
    ? new Response("Not found", { status: 404 })
    : new Response(response.body, response);
  for (const [name, value] of Object.entries(always)) safe.headers.set(name, value);
  if (safe.headers.get("Content-Type")?.startsWith("text/html")) {
    safe.headers.set("Content-Security-Policy", policy);
    // Pressing Back after signing out must not bring the dashboard back from memory.
    if (!safe.headers.has("Cache-Control")) safe.headers.set("Cache-Control", "private, no-store");
  }
  return safe;
}
