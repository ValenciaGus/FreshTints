import { z } from "zod";
import { coverages, shades, statuses, validDate, validStart, when, localNow, reserved } from "./booking";
import type { Appointment, Member, Status } from "./booking";

const info = z.object({
  name:z.string().trim().min(1).max(80),
  phone:z.string().trim().max(25).regex(/^\+?[0-9(). -]+$/).refine(v=>/^\d{10,15}$/.test(v.replace(/\D/g,""))),
  vehicle:z.string().trim().min(1).max(90), coverage:z.enum(coverages), shade:z.enum(shades),
  date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(validDate),
  time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  notes:z.string().trim().max(400),
});
const request=info.extend({
  action:z.literal("request"), id:z.string().uuid(), website:z.literal("").optional(),
  reference:z.string().regex(/^(images\/\d+-\d+\.webp)?$/).default(""),
}).strict();
const change=info.extend({
  action:z.enum(["add","edit"]), id:z.string().uuid(), version:z.number().int().positive().optional(),
  status:z.enum(statuses),internal:z.string().trim().max(1200),
}).strict();
const manage=z.object({action:z.enum(["grant","remove"]),email:z.string().trim().toLowerCase().email().max(254),role:z.enum(["Manager","Employee"])}).strict();
const headers = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const reply=(data:unknown, status=200)=>Response.json(data,{status,headers});
const error=(message:string,code=400)=>reply({error:message},code);
const forbidden=()=>error("This account does not have access to the staff dashboard.",403);
const conflict=()=>error("Another team member changed this request. Close it and refresh before editing again.",409);
const booked=()=>error("Another appointment is reserved at that time. Choose a different start time.",409);

async function roleFor(db:D1Database, owner:string, email:string):Promise<Member|null> {
  if (!email) return null;
  if (owner && email===owner) return {email,role:"Owner"};
  return db.prepare("SELECT email,role FROM team WHERE email=? AND role IN ('Manager','Employee')").bind(email).first<Member>();
}
type Row=Omit<Appointment,"history">&{history:string};
export async function appointments(req:Request, db:D1Database, ownerEmail:string, signedEmail:string) {
  const owner=ownerEmail.trim().toLowerCase();
  const email=signedEmail.trim().toLowerCase();
  if(req.method==="GET"){
    const user=await roleFor(db,owner,email);
    if (!user) return email ? forbidden() : error("Please sign in.",401);
    const team=user.role==="Employee"? [] : (await db.prepare("SELECT email,role FROM team ORDER BY created").all<Member>()).results;
    const list=await db.prepare("SELECT * FROM appointments ORDER BY created DESC").all<Row>();
    return reply({user,team,records:list.results.map(r=>({...r,history:JSON.parse(r.history)}))});
  }
  if (req.method!=="POST") return error("Unsupported request.",405);
  const origin=req.headers.get("origin");
  if ((origin && origin!==new URL(req.url).origin) || req.headers.get("sec-fetch-site")==="cross-site") return forbidden();
  if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return error("Expected a JSON request.",415);
  if(Number(req.headers.get("content-length"))>16000)return error("Request too long.",413);
  const body=await req.text();
  if(body.length>16000)return error("Request too long.",413);
  let payload;
  try {payload=JSON.parse(body)} catch {return error("Invalid format.")}
  const customer=payload?.action==="request";
  const user=customer?null:await roleFor(db,owner,email);
  if(!customer&&!user)return forbidden();
  if(payload?.action==="grant"||payload?.action==="remove"){
    const result=manage.safeParse(payload);
    if(!result.success)return error("Enter a valid team email.");
    const {action,email:target,role}=result.data;
    if(!user || user.role==="Employee" || target===owner || target===email || (role==="Manager"&&user.role!=="Owner"))return forbidden();
    if(action==="grant"){
      const added=await db.prepare("INSERT OR IGNORE INTO team(email,role,created) VALUES(?,?,?)").bind(target,role,Date.now()).run();
      if(!added.meta.changes)return error("This account already has access.",409);
    } else {
      const removed=await db.prepare("DELETE FROM team WHERE email=? AND role=?").bind(target,role).run();
      if(!removed.meta.changes)return error("Access changed. Refresh the team list.",409);
    }
    return reply({ok:true});
  }
  const parsed=customer?request.safeParse(payload):change.safeParse(payload);
  if (!parsed.success) return error("Check the vehicle, name, phone number, service and date. Phone numbers need 10 to 15 digits.");
  const data=parsed.data;
  const {action,id,name,phone,vehicle,coverage,shade,date,time,notes}=data;
  const before=action==="edit"?await db.prepare("SELECT * FROM appointments WHERE id=?").bind(id).first<Row>():null;
  if(action==="edit"&&(!before || before.version!==data.version))return conflict();
  const status:Status=action==="request"?"Pending":data.status;
  const internal=action==="request"?"":data.internal;
  const slot=when(data);
  const moved=before && when(before)!==slot;
  const entering=status!==before?.status;
  if (!before && status!=="Approved" && status!=="Pending") return error("Choose approved or pending for a new appointment.");
  if ((!before || moved || (entering && reserved(status))) && (slot<=localNow() || !validStart(slot)))return error("Choose a future date and time in Pacific time.");
  if (moved && status!=="Rescheduled")return error("Save a time change as a reschedule.");
  if (status==="Rescheduled" && !moved && entering)return error("Choose a new time to reschedule.");
  if (entering && status==="Completed" && (!before || !reserved(before.status) || slot>localNow()))return error("Complete an approved appointment after its start time.");
  const now=Date.now();
  const event={at:now,actor:customer?"Website":email,action:!before?(customer?"Requested":"Added · "+status):moved?"Rescheduled":entering?status:"Edited",when:slot};
  const history=JSON.stringify([event,...(before?JSON.parse(before.history):[])].slice(0,60));
  try {
    if (before) {
      const changed=await db.prepare("UPDATE appointments SET name=?,phone=?,vehicle=?,coverage=?,shade=?,date=?,time=?,notes=?,internal=?,status=?,history=?,version=version+1 WHERE id=? AND version=?")
        .bind(name,phone,vehicle,coverage,shade,date,time,notes,internal,status,history,id,before.version).run();
      if(!changed.meta.changes)return conflict();
    } else {
      const reference=action==="request"?data.reference:"";
      const insert=await db.prepare("INSERT INTO appointments(id,name,phone,vehicle,coverage,shade,date,time,notes,reference,internal,status,history,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING")
        .bind(id,name,phone,vehicle,coverage,shade,date,time,notes,reference,internal,status,history,now).run();
      if(!insert.meta.changes && !customer)return conflict();
    }
  }catch(err){
    if(String(err).includes("UNIQUE constraint failed: appointments.date, appointments.time"))return booked();
    throw err;
  }
  return reply({ok:true});
}

