import { env } from "cloudflare:workers";
import { appointments } from "../../../lib/appointments";
import { signedIn } from "../../../lib/signin";

export const dynamic = "force-dynamic";
async function handle(req: Request) {
  try {
    return await appointments(req,env.DB!,env.SHOP_OWNER_EMAIL || "",await signedIn(req,env.DB!));
  } catch (err) {
    console.error("Appointment request failed", err);
    return Response.json({error:"Unable to reach the appointment book. Please try again."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
export {handle as GET,handle as POST};

