import { z } from "zod";
import { coverages, roles, shades, statuses, validDate, validStart, when, localNow, reserved } from "./booking";
import type { Appointment, Change, Status } from "./booking";
import { bookingRules, claim } from "./limits";
import { fromThisSite } from "./security";
import { address, members, roleFor, sameAccount } from "./team";

/* Visitors type this text and staff read it, so nothing in it may hide, reverse or break up what is on screen.
   Cc, Cf and DI are the control and invisible characters. Three of them stay, because some languages and emoji need them. */
const hidden=/(?!\n)\p{Cc}|(?![\u200c\u200d\ufe0f])[\p{Cf}\p{DI}]|\p{Cs}/gu;
const lines=(v:string)=>v.normalize("NFC").replace(/\r\n?|[\v\f\u0085\u2028\u2029]/g,"\n").replace(/\t/g," ")
  .replace(hidden,"").replace(/(\p{M}{4})\p{M}+/gu,"$1").replace(/\n{3,}/g,"\n\n").trim();
const line=(v:string)=>lines(v).replace(/\s+/g," ");
const short=(most:number)=>z.string().transform(line).pipe(z.string().min(1).max(most));
const long=(most:number)=>z.string().transform(lines).pipe(z.string().max(most));
const digits=(phone:string)=>phone.replace(/\D/g,"").replace(/^1(?=\d{10}$)/,"");
const readable=/[\p{L}\p{N}]/u;

const info = z.object({
  name:short(80),
  phone:z.string().trim().max(25).regex(/^\+?[0-9(). -]+$/).refine(v=>/^\d{10,15}$/.test(v.replace(/\D/g,""))),
  vehicle:short(90), coverage:z.enum(coverages), shade:z.enum(shades),
  date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(validDate),
  time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  notes:long(400),
});
const request=info.extend({
  name:short(80).refine(v=>readable.test(v)), vehicle:short(90).refine(v=>readable.test(v)),
  action:z.literal("request"), id:z.string().uuid(), website:z.literal("").optional(),
  reference:z.string().regex(/^(images\/\d{1,4}-\d{1,3}\.webp)?$/).default(""),
}).strict();
const change=info.extend({
  action:z.enum(["add","edit"]), id:z.string().uuid(), version:z.number().int().positive().optional(),
  status:z.enum(statuses),internal:long(1200),
}).strict();
const member={email:z.string().transform(address).pipe(z.string().email().max(254)),role:z.enum(roles)};
const manage=z.discriminatedUnion("action",[
  z.object({action:z.enum(["grant","remove"]),...member}).strict(),
  z.object({action:z.literal("change"),...member,to:z.enum(roles)}).strict().refine(v=>v.to!==v.role),
]);
const headers = {"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"};
const reply=(data:unknown, status=200, extra={})=>Response.json(data,{status,headers:{...headers,...extra}});
const error=(message:string,code=400)=>reply({error:message},code);
const forbidden=(message="This account does not have access to the staff dashboard.")=>error(message,403);
const conflict=()=>error("Another team member changed this request. Close it and refresh before editing again.",409);
const booked=()=>error("Another appointment is reserved at that time. Choose a different start time.",409);
const tooLong=()=>error("Request too long.",413);
const busy=(seconds:number)=>reply({error:"We can’t take more online requests right now. Please message @freshtintss on Instagram and we’ll get you booked."},429,{"Retry-After":String(seconds)});

const day=86_400_000;
const pageSize=1000;
const bodyLimit=16_000;
/* Stops at the limit while reading, because the length a sender states can be missing or wrong. */
async function readBody(req:Request) {
  const reader=req.body?.getReader(), decoder=new TextDecoder();
  let text="", size=0;
  while(reader){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>bodyLimit){void reader.cancel().catch(()=>{});return null}
    text+=decoder.decode(value,{stream:true});
  }
  return text+decoder.decode();
}

type Row=Omit<Appointment,"history">&{history:string};
export async function appointments(req:Request, db:D1Database, ownerEmail:string, signedEmail:string) {
  const owner=address(ownerEmail);
  const email=address(signedEmail);
  const refuse=(what:string,message?:string)=>{
    // Leave a trace in the host's log, because the dashboard does not normally send these.
    if(email)console.warn(`Refused: ${email} tried to ${what}`);
    return forbidden(message);
  };
  if(req.method==="GET"){
    const user=await roleFor(db,owner,email);
    if (!user) return email ? forbidden() : error("Please sign in.",401);
    // The newest requests, and every upcoming appointment however long ago it was made.
    const pages=Math.min(Math.max(Math.trunc(Number(new URL(req.url).searchParams.get("pages")))||1,1),20);
    const most=pages*pageSize;
    const [newest,upcoming]=await db.batch<Row>([
      db.prepare("SELECT * FROM appointments ORDER BY created DESC LIMIT ?").bind(most+1),
      db.prepare("SELECT * FROM appointments WHERE status IN ('Approved','Rescheduled') AND date>=?").bind(localNow().slice(0,10)),
    ]);
    const rows=new Map([...newest.results.slice(0,most),...upcoming.results].map(r=>[r.id,r]));
    const records=[...rows.values()].sort((a,b)=>b.created-a.created).map(r=>({...r,history:JSON.parse(r.history)}));
    const board={user,records,more:newest.results.length>most};
    if(user.role==="Employee")return reply({...board,team:[],changes:[]});
    const team=(await members(db)).filter(person=>!sameAccount(person.email,owner));
    if(owner)team.unshift({email:owner,role:"Owner",main:true});
    // The appointments matter more than this list, so a problem with it must not take the dashboard down.
    const changes=await db.prepare("SELECT at,actor,action,email,role FROM access_log ORDER BY id DESC LIMIT 10").all<Change>()
      .then(log=>log.results,err=>{console.error("Could not read the access log",err);return []});
    return reply({...board,team,changes});
  }
  if (req.method!=="POST") return error("Unsupported request.",405);
  if(!fromThisSite(req))return forbidden();
  if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return error("Expected a JSON request.",415);
  if(Number(req.headers.get("content-length"))>bodyLimit)return tooLong();
  const body=await readBody(req);
  if(body===null)return tooLong();
  let payload;
  try {payload=JSON.parse(body)} catch {return error("Invalid format.")}
  const customer=payload?.action==="request";
  const user=customer?null:await roleFor(db,owner,email);
  if(!customer&&!user)return refuse("change the appointment book");
  if(["grant","change","remove"].includes(payload?.action)){
    const result=manage.safeParse(payload);
    if(!result.success)return error("Enter a valid team email.");
    const {action,email:target,role}=result.data;
    const what=`${action} ${role} access for ${target}`;
    // Owners manage everyone. Managers only add and remove employees.
    if(!(user?.role==="Owner" || (user?.role==="Manager"&&role==="Employee"&&action!=="change")))return refuse(what);
    // Nobody can shut themselves out by mistake, and the shop always keeps its main owner.
    if(sameAccount(target,owner) || sameAccount(target,email))return refuse(what,"Your own access and the main owner’s can’t be changed here.");
    // The note is written in the same transaction, and only when the change will really happen.
    const at=Date.now(), log="INSERT INTO access_log(at,actor,action,email,role) SELECT ?,?,?,?,? WHERE";
    if(action==="grant"){
      if((await members(db)).some(person=>sameAccount(person.email,target)))return error("This account already has access.",409);
      const [,added]=await db.batch([
        db.prepare(log+" NOT EXISTS (SELECT 1 FROM team WHERE email=?)").bind(at,email,"Granted",target,role,target),
        db.prepare("INSERT OR IGNORE INTO team(email,role,created) VALUES(?,?,?)").bind(target,role,at),
      ]);
      if(!added.meta.changes)return error("This account already has access.",409);
    } else {
      const to=action==="change"?result.data.to:null;
      const [,done]=await db.batch([
        db.prepare(log+" EXISTS (SELECT 1 FROM team WHERE email=? AND role=?)").bind(at,email,to?"Changed":"Removed",target,to?`${role} to ${to}`:role,target,role),
        to?db.prepare("UPDATE team SET role=? WHERE email=? AND role=?").bind(to,target,role):db.prepare("DELETE FROM team WHERE email=? AND role=?").bind(target,role),
        // Sign a removed person out everywhere, so an old sign-in does not work again if they are ever added back.
        db.prepare("DELETE FROM sessions WHERE email=? AND NOT EXISTS (SELECT 1 FROM team WHERE email=?)").bind(target,target),
      ]);
      if(!done.meta.changes)return error("Access changed. Refresh the team list.",409);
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
  if (customer && date>localNow(new Date(Date.now()+366*day)).slice(0,10)) return error("Choose a date within the next year.");
  if (moved && status!=="Rescheduled")return error("Save a time change as a reschedule.");
  if (status==="Rescheduled" && !moved && entering)return error("Choose a new time to reschedule.");
  if (entering && status==="Completed" && (!before || !reserved(before.status) || slot>localNow()))return error("Complete an approved appointment after its start time.");
  const now=Date.now();
  if (customer) {
    // Sending a request again, after a reload or a lost connection, must neither fail nor book twice.
    const earlier=await db.prepare("SELECT * FROM appointments WHERE id=? OR (created>? AND status='Pending' AND date=? AND time=?)").bind(id,now-day,date,time).all<Row>();
    const same=(r:Row)=>digits(r.phone)===digits(phone)&&r.name===name&&r.vehicle===vehicle&&r.coverage===coverage&&r.shade===shade&&r.notes===notes;
    if(earlier.results.some(r=>r.id===id||same(r)))return reply({ok:true});
    // If counting ever fails, take the booking anyway. Losing a customer would be worse.
    const full=await bookingRules(req,digits(phone)).then(rules=>claim(db,rules,now))
      .catch(err=>{console.error("Could not check the booking limits",err);return null});
    if(full){
      console.warn(`Booking refused, limit reached: ${full.rule}`);
      return busy(full.wait);
    }
  }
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

