import home from "./home.html?raw";
import theme from "./theme.js?raw";

const page = home.replace("<!-- initial-theme -->", () => "<script>" + theme + "</script>");

export function GET(request: Request) {
  // Link previews and search engines need full addresses, on whichever domain the site is served from.
  const html = page.replaceAll("%origin%", new URL(request.url).origin);
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" } });
}
