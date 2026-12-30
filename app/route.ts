import home from "./home.html?raw";
import theme from "./theme.js?raw";

const page = home.replace("<!-- initial-theme -->", () => "<script>" + theme + "</script>");

export function GET() {
  return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" } });
}
