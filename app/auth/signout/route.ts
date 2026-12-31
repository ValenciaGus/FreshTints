import { env } from "cloudflare:workers";
import { signOut } from "../../../lib/signin";

export const dynamic = "force-dynamic";
export function POST(req: Request) {
  return signOut(req, env.DB!);
}
