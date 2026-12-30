import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { appointments } from "../../../lib/appointments";

export const dynamic = "force-dynamic";
async function handle(req: Request) {
  try {
    const user=await getChatGPTUser();
    return await appointments(req,env.DB!,env.SHOP_OWNER_EMAIL || "",user?.email || "");
  } catch (err) {
    console.error("Appointment request failed", err);
    return Response.json({error:"Unable to reach the appointment book. Please try again."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
export {handle as GET,handle as POST};

