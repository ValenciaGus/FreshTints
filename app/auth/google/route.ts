import { env } from "cloudflare:workers";
import { startSignIn } from "../../../lib/signin";

export const dynamic = "force-dynamic";
export function GET(req: Request) {
  return startSignIn(req, env);
}
