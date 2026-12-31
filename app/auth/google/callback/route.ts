import { env } from "cloudflare:workers";
import { finishSignIn } from "../../../../lib/signin";

export const dynamic = "force-dynamic";
export function GET(req: Request) {
  return finishSignIn(req, env);
}
