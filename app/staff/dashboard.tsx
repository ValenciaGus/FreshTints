"use client";

import {
  useState, useEffect, useLayoutEffect, useRef, useCallback, type CSSProperties, type ReactNode, type FormEvent,
} from "react";
import { DropdownMenu } from "radix-ui";
import {
  ArrowLeft, ArrowUpRight, CalendarCheck, CalendarClock, CalendarDays, CalendarX, CarFront, Check, CheckCheck,
  ChevronLeft, ChevronRight, CircleAlert, Clock3, Ellipsis, Inbox, ListFilter, LoaderCircle, LockKeyhole, LogOut,
  MessageSquare, Pencil, Phone, Plus, RefreshCw, RotateCcw, Search, ShieldCheck, Users, X,
} from "lucide-react";
import { coverages, roles, shades, statuses, localNow, pacific, reserved, today, validDate, when } from "../../lib/booking";
import type { Appointment, Board, Member, Role, Status } from "../../lib/booking";

const endpoint = "/api/appointments";
const slotDate=(s:string, options:Intl.DateTimeFormatOptions={weekday:"short",month:"short",day:"numeric",year:"numeric"})=>
  new Date(s.slice(0,10)+"T12:00:00Z").toLocaleDateString("en-US",{...options,timeZone:"UTC"});
const clock=(t:string)=>new Date("2000-01-01T"+t.slice(-5)+"Z").toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit",timeZone:"UTC"});
const shift=(s:string,n:number)=>new Date(Date.parse(s+"T12:00:00Z")+86400000*n).toISOString().slice(0,10);
const stamp=(ms:number)=>new Date(ms).toLocaleString("en-US",{timeZone:pacific,month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
const tint=(r:Appointment)=>r.shade==="Help me choose"?"Shade undecided":r.shade+" VLT";
const coverage=(r:Appointment)=>r.coverage==="Help me choose"?"Consultation":r.coverage;
const initials=(v:string)=>v.split("@")[0].split(/[ ._-]+/).map(x=>x[0]).join("").toUpperCase().slice(0,2);
const dial=(r:Appointment)=>r.phone.replace(/[^+\d]/g,"");
const due=(r:Appointment)=>reserved(r.status)&&when(r)<=localNow();
const outcome=(status:Status)=>status==="Pending"?"Request reopened":"Appointment "+status.toLowerCase();
/* An edit sends the whole record, so a change of status carries everything else along. */
const snapshot=(r:Appointment)=>({
  name:r.name,phone:r.phone,vehicle:r.vehicle,coverage:r.coverage,shade:r.shade,
  date:r.date,time:r.time,notes:r.notes,internal:r.internal,version:r.version,
});
function ThemeToggle(){
  return <button type="button" className="theme-toggle">
    <b className="to-dark">Switch to dark mode</b><b className="to-light">Switch to light mode</b>
    <i className="thumb"><svg aria-hidden="true" viewBox="0 0 24 24">
      <path className="rays" d="M12 2.5v1.8m0 15.4v1.8M2.5 12h1.8m15.4 0h1.8M5.3 5.3l1.3 1.3m10.8 10.8 1.3 1.3M5.3 18.7l1.3-1.3M17.4 6.6l1.3-1.3"/>
      <circle className="disc" cx="12" cy="12" r="4.5"/><circle className="bite" cx="12" cy="12" r="6.7"/>
    </svg></i>
  </button>;
}

/* Google's own logo and colors. Its rules do not allow changing them. */
function GoogleLogo(){
  return <svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#ea4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285f4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#fbbc05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34a853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>
}
/* Why a sign-in did not work. The server sends only the name, so a link can never put its own words on this page. */
const problems=new Map([
  ["denied","That Google account isn’t on the team. Ask an owner or manager to add it, or choose a different account."],
  ["outside","Staff accounts need a Gmail or Google Workspace address. Please choose a different Google account."],
  ["again","Sign-in didn’t finish. Please try again, and check that your browser allows cookies."],
  ["busy","Too many sign-in attempts. Please try again in an hour."],
  ["setup","Google sign-in isn’t ready yet. The owner needs to check its settings."],
]);

function Badge({status}:{status:Status}){
  return <span className={"badge "+status}><i/>{status}</span>
}

function DrawnCheck(){
  return <svg className="check" viewBox="0 0 64 64" aria-hidden="true">
    <circle className="ring" cx="32" cy="32" r="27" pathLength="100"/><path className="tick" d="m21 33.2 7.6 7.6L43.4 25.4" pathLength="100"/>
  </svg>
}

/* One highlight slides to the pressed button. Its shape and timing are in theme.css. */
function Segments({label,className,children}:{label?:string;className:string;children:ReactNode}){
  const group=useRef<HTMLDivElement>(null);
  const mark=useRef<HTMLElement>(null);
  const from=useRef<number|null>(null);
  const place=useCallback((slide:boolean)=>{
    const box=group.current,pill=mark.current,target=box?.querySelector<HTMLElement>("[aria-pressed=true]");
    if(!box||!pill||!target)return;
    const left=target.offsetLeft;
    const moving=slide&&from.current!==null;
    pill.dataset.to=moving&&left<from.current!?"left":"right";
    if(!moving)pill.style.transition="none";
    Object.assign(pill.style,{left:left+"px",right:box.clientWidth-left-target.offsetWidth+"px",top:target.offsetTop+"px",height:target.offsetHeight+"px"});
    if(!moving){pill.getBoundingClientRect();pill.style.transition=""}
    from.current=left;
  },[]);
  useLayoutEffect(()=>place(true));
  useEffect(()=>{
    const resize=new ResizeObserver(()=>place(false));
    resize.observe(group.current!);
    return ()=>resize.disconnect();
  },[place]);
  return <div ref={group} className={"segments "+className} role="group" aria-label={label}>
    {children}<i ref={mark} className="glider on" aria-hidden="true"/>
  </div>
}

/* Destructive actions need a steady press. Letting go early drains the button. */
const holdTime=1200;
function HoldButton({label,busyLabel,icon,disabled,describe,onConfirm}:{
  label:string;busyLabel:string;icon:ReactNode;disabled?:boolean;describe?:string;onConfirm:()=>Promise<boolean>;
}){
  const [phase,setPhase]=useState<"idle"|"holding"|"done">("idle");
  const timer=useRef(0);
  const pressed=useRef(false);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const confirm=async()=>{
    setPhase("done");
    // Let the confirmation land before the panel or row goes away.
    await new Promise(next=>setTimeout(next,360));
    if(!await onConfirm())setPhase("idle");
  };
  const press=()=>{
    if(phase!=="idle")return;
    pressed.current=true;
    setPhase("holding");
    timer.current=window.setTimeout(()=>void confirm(),holdTime);
  };
  const letGo=()=>{
    clearTimeout(timer.current);
    setPhase(now=>now==="holding"?"idle":now);
  };
  const keyed=(key:string)=>key===" "||key==="Enter";
  return <button type="button" className={"hold "+phase} disabled={disabled&&phase!=="done"} aria-label={describe}
    style={{"--hold":holdTime+"ms"} as CSSProperties}
    onPointerDown={e=>{
      if(e.button)return;
      // Touch keeps the pointer on the button. Release it so sliding off cancels.
      if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
      press();
    }}
    onPointerUp={letGo} onPointerLeave={letGo} onPointerCancel={letGo} onBlur={letGo} onContextMenu={e=>e.preventDefault()}
    onKeyDown={e=>{if(keyed(e.key)){e.preventDefault();if(!e.repeat)press()}}}
    onKeyUp={e=>{if(keyed(e.key)){e.preventDefault();letGo()}}}
    onClick={()=>{
      // Voice and switch control send a click with no press before it.
      if(!pressed.current&&phase==="idle")void confirm();
      pressed.current=false;
    }}>
    {icon}<span>{phase==="done"?busyLabel:label}</span>
  </button>
}
function Bin(){
  return <svg className="bin" viewBox="0 0 24 24" aria-hidden="true">
    <g><path d="M3.5 6h17"/><path d="M8.5 6V4.2A1.7 1.7 0 0 1 10.2 2.5h3.6a1.7 1.7 0 0 1 1.7 1.7V6"/></g>
    <path d="M18.7 6v13.3a2 2 0 0 1-2 2H7.3a2 2 0 0 1-2-2V6"/><path d="M10 11v5.5M14 11v5.5"/>
  </svg>
}

function Drawer({close,title,children,locked=false}:{close:()=>void;title:string;children:ReactNode;locked?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    dialog.querySelector("h2")?.focus();
    return ()=>dialog.close();
  },[]);
  return <dialog aria-label={title} ref={ref} onCancel={e=>{e.preventDefault();if(!locked)close()}}
    onClick={e=>{if(!locked && e.target===ref.current && e.clientX < ref.current!.getBoundingClientRect().left)close()}}>
    <div className="drawer">
      <div className="drawerTop"><h2 tabIndex={-1}>{title}</h2><button disabled={locked} className="icon" aria-label="Close panel" onClick={close}><X/></button></div>
      {children}
    </div>
  </dialog>
}

type Panel="details"|"edit"|"reschedule"|"decline"|"add";
type Save=(payload:object,notice:string)=>Promise<void>;
function RecordPanel({item:r,start,close,save,records}:{item?:Appointment;start:Panel;close:()=>void;save:Save;records:Appointment[]}){
  const [view,setView]=useState<Panel>(start);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [date,setDate]=useState(r?.date||today());
  const [time,setTime]=useState(r?.time||"");
  const [id]=useState(()=>r?.id||crypto.randomUUID());
  const title={add:"New appointment",details:"Appointment details",edit:"Edit appointment",reschedule:"Reschedule",decline:"Decline request"}[view];
  const appointments=records.filter(x=>x.id!==id&&x.date===date&&reserved(x.status)).sort((a,b)=>a.time.localeCompare(b.time));
  const taken=appointments.some(x=>x.time===time);
  const go=(page:Panel)=>{setView(page);setDate(r?.date||today());setTime(r?.time||"");setError("")};
  const send=async(status:Status,fields:Record<string,unknown>={})=>{
    if(busy)return false;
    setError("");setBusy(true);
    try {
      await save({action:r?"edit":"add",id,...(r?snapshot(r):{}),...fields,status},
        !r?"Appointment added":view==="edit"?"Changes saved":outcome(status));
      close();
      return true;
    }catch(err){setError((err as Error).message);setBusy(false);return false}
  };
  const form=useRef<HTMLFormElement>(null);
  const entries=()=>Object.fromEntries(new FormData(form.current!));
  const submit=(e:FormEvent)=>{
    e.preventDefault();
    if(view==="decline")return;
    const fields=entries();
    void send(view==="reschedule"?"Rescheduled":r?.status||fields.status as Status,fields);
  };
  const schedule=view==="add"||view==="reschedule";
  const errorBox=error?<p role="alert" className="error">{error}</p>:null;
  return <Drawer title={title} close={close} locked={busy}>
    {r && view==="details"?<>
      <div className="scroll" key="summary">
        <div className="row between"><Badge status={r.status}/><small>Added {stamp(r.created)}</small></div>
        <h3 className="name">{r.name}</h3>
        <div className="row contact"><a href={"tel:"+dial(r)}><Phone/>{r.phone}</a><a href={"sms:"+dial(r)}><MessageSquare/>Text</a>
          <button onClick={()=>go("edit")}><Pencil/>Edit</button></div>
        <div className="service">
          <div className="row"><CalendarDays/><div><b>{slotDate(r.date)}</b><span>{clock(r.time)} Pacific time</span></div></div>
          <div className="row"><CarFront/><div><b>{r.vehicle}</b><span>Ceramic tint · {coverage(r)} · {tint(r)}</span></div></div>
        </div>
        {taken && r.status==="Pending" && <p className="error">This start time is already reserved. Choose Reschedule to offer another time.</p>}
        {r.reference && <div className="reference"><h4>Customer’s gallery selection</h4><a href={"/"+r.reference} target="_blank" rel="noopener"><img src={"/"+r.reference} alt="Requested tint finish"/></a></div>}
        <h4>Customer notes</h4><p className="notes">{r.notes||"No notes provided."}</p>
        <h4>Private staff notes</h4><p className="notes">{r.internal||"Use Edit to add a note for the team."}</p>
        <h4>Activity</h4>
        <ol className="history">{r.history.map((e,i)=><li key={i}><b>{e.action}</b> · {slotDate(e.when)} at {clock(e.when)}
          <small>{e.actor} · {stamp(e.at)} PT</small></li>)}</ol>
      </div>
      <div className="bottom">{errorBox}
        <small>Call or text the customer to confirm any changes.</small>
        <div className="row actions">
          {r.status!=="Completed" && r.status!=="Declined" && <button className="danger" disabled={busy} onClick={()=>go("decline")}>Decline</button>}
          {r.status!=="Completed" && <button disabled={busy} onClick={()=>go("reschedule")}><CalendarClock/>Reschedule</button>}
          {r.status==="Pending" && <button disabled={busy||taken} className="primary" onClick={()=>send("Approved")}><Check/>Approve</button>}
          {due(r) && <button disabled={busy} className="primary" onClick={()=>send("Completed")}>Complete</button>}
          {(r.status==="Declined"||r.status==="Completed") && <button disabled={busy} onClick={()=>send("Pending")}>Reopen</button>}
        </div>
      </div>
    </>:<form ref={form} onSubmit={submit} key={view}>
      <div className="scroll fields">
        {r && <div><h3>{r.name}</h3><p>{r.vehicle} · {slotDate(r.date)} at {clock(r.time)} PT</p></div>}
        {view==="decline" && <p>Declining releases this time. The request stays in the appointment history. Please contact the customer directly.</p>}
        {(view==="edit" || view==="add") && <>
          <label>Customer name<input name="name" required maxLength={80} defaultValue={r?.name}/></label>
          <label>Phone number<input name="phone" type="tel" required maxLength={25} defaultValue={r?.phone}/></label>
          <label>Vehicle<input name="vehicle" placeholder="Year, make, and model" maxLength={90} required defaultValue={r?.vehicle}/></label>
          <div className="pair">
            <label>Coverage<select name="coverage" defaultValue={r?.coverage}>{coverages.map(v=><option key={v}>{v}</option>)}</select></label>
            <label>Shade<select name="shade" defaultValue={r?.shade}>{shades.map(v=><option key={v}>{v}</option>)}</select></label>
          </div>
        </>}
        {schedule && <>
          <div className="pair">
            <label>Date<input type="date" required name="date" min={today()} value={date} onChange={e=>setDate(e.target.value)}/></label>
            <label>Time (PT)<input type="time" required name="time" value={time} onChange={e=>setTime(e.target.value)}/></label>
          </div>
          {appointments.length>0 && <p className={taken?"error":"info"}>Reserved starts · {appointments.map(x=>clock(x.time)).join(", ")}</p>}
          {view==="add"?<label>Status<select name="status"><option>Approved</option><option>Pending</option></select></label>:
            <p className="info">This reserves the new time. Confirm it with the customer by phone or text.</p>}
        </>}
        {(view==="edit"||view==="add") && <label>Customer notes<textarea name="notes" maxLength={400} rows={3} defaultValue={r?.notes}/></label>}
        <label>Private staff notes<textarea name="internal" maxLength={1200} rows={4} defaultValue={r?.internal} placeholder="Visible to your team only"/></label>
      </div>
      <div className="bottom">{errorBox}<div className="row actions">
        <button type="button" disabled={busy} onClick={()=>view===start?close():go("details")}>Cancel</button>
        {view==="decline"?<HoldButton label="Hold to decline" busyLabel="Declining…" icon={<CalendarX/>} disabled={busy} onConfirm={()=>send("Declined",entries())}/>:
          <button className="primary" disabled={busy || (view==="reschedule" && (taken || (date===r?.date&&time===r?.time)))}>
            {busy?<><LoaderCircle className="spin"/>Saving…</>:view==="reschedule"?"Reserve new time":view==="add"?"Add appointment":"Save changes"}
          </button>}
      </div></div>
    </form>}
  </Drawer>
}

const teamResults={
  grant:["Dashboard access granted","Access granted. The account is listed below."],
  change:["Role changed","Role changed. It applies right away."],
  remove:["Access removed","Access removed."],
};
type TeamUpdate=(action:keyof typeof teamResults,account:object)=>Promise<boolean>;

/* Owners can pick another role here. It counts only once it is saved, so a slip of the finger changes nothing. */
function TeamMember({person:{email,role,main},user,busy,update}:{person:Member;user:Member;busy:boolean;update:TeamUpdate}){
  const [picked,setPicked]=useState<Role|null>(null);
  const picker=useRef<HTMLSelectElement>(null);
  const you=email===user.email, owner=user.role==="Owner", fixed=main||you;
  const saveRole=async()=>{
    // The button leaves once the role is saved, so keep the keyboard on the list.
    picker.current?.focus();
    if(await update("change",{email,role,to:picked}))setPicked(null);
  };
  return <div className="row between member">
    <div><b>{email}</b>
      {owner&&!fixed?<span className="row">
        <select ref={picker} aria-label={"Role for "+email} value={picked??role} onChange={e=>setPicked(e.target.value as Role)}>
          {roles.map(r=><option key={r}>{r}</option>)}
        </select>
        {picked&&picked!==role&&<button className="primary" disabled={busy} onClick={saveRole}>Save role</button>}
      </span>:<small>{role}{you?" · You":main?" · Main account":""}</small>}
    </div>
    {!fixed&&(owner||role==="Employee") &&
      <HoldButton label="Hold to remove" busyLabel="Removing…" describe={"Hold to remove "+email} icon={<Bin/>} disabled={busy} onConfirm={()=>update("remove",{email,role})}/>}
  </div>
}

function Team({data,close,save}:{data:Board;close:()=>void;save:Save}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [updated,setUpdated]=useState("");
  const update:TeamUpdate=async(action,account)=>{
    setBusy(true);setError("");setUpdated("");
    const [toast,note]=teamResults[action];
    try{await save({action,...account},toast);setUpdated(note);return true}
    catch(e){setError((e as Error).message);return false}
    finally{setBusy(false)}
  };
  return <Drawer title="Team access" close={close} locked={busy}>
    <div className="scroll fields">
      <div className="row"><ShieldCheck/><b>{data.user.role} · {data.user.email}</b></div>
      <p>Employees can manage all appointments. Managers can also add and remove employees. Owners can manage everyone’s access.</p>
      <p>Use the Gmail or Google Workspace address each person signs in with. No invitation is sent here.</p>
      <form className="fields" onSubmit={e=>{
        e.preventDefault();const form=e.currentTarget;void update("grant",Object.fromEntries(new FormData(form)));
      }}>
        <label>Google email<input type="email" name="email" required placeholder="name@gmail.com" maxLength={254}/></label>
        <label>Role<select name="role">{roles.filter(r=>r==="Employee"||data.user.role==="Owner").map(r=><option key={r}>{r}</option>)}</select></label>
        <button className="primary" disabled={busy}><Plus/>Grant access</button>
      </form>
      {error && <p role="alert" className="error">{error}</p>}
      {updated && <p className="info" role="status">{updated}</p>}
      <h3 className="label">Team members · {data.team.length}</h3>
      {data.team.map(person=><TeamMember key={person.email} person={person} user={data.user} busy={busy} update={update}/>)}
      {data.changes.length>0 && <div><h3 className="label">Recent access changes</h3>
        <ol className="history">{data.changes.map(c=><li key={c.at+c.action+c.email}><b>{c.action}</b> · {c.email}
          <small>{c.role} · by {c.actor} · {stamp(c.at)} PT</small></li>)}</ol></div>}
    </div>
  </Drawer>
}

/* Opens out of the button that was pressed, and one highlight follows the pointer or arrow keys. */
function RowMenu({item:r,taken,busy,show,run}:{
  item:Appointment;taken:boolean;busy:boolean;show:(view:Panel)=>void;run:(status:Status)=>void;
}){
  const trigger=useRef<HTMLButtonElement>(null);
  const mark=useRef<HTMLElement>(null);
  const leaving=useRef(0);
  const follow=(el:HTMLElement)=>{
    const pill=mark.current,item=el.closest<HTMLElement>("[role=menuitem]");
    clearTimeout(leaving.current);
    if(!pill)return;
    // Between two items focus rests on the menu for a moment, so do not fade out at once.
    if(!item){leaving.current=window.setTimeout(()=>pill.classList.remove("on"),70);return}
    const first=!pill.classList.contains("on");
    if(first)pill.style.transition="none";
    Object.assign(pill.style,{top:item.offsetTop+"px",height:item.offsetHeight+"px"});
    if(first){pill.getBoundingClientRect();pill.style.transition=""}
    pill.classList.toggle("warn",item.classList.contains("danger"));
    pill.classList.add("on");
  };
  // Focus the row first, so closing the panel returns there.
  const open=(view:Panel)=>()=>{trigger.current?.focus();show(view)};
  return <DropdownMenu.Root modal={false}>
    <DropdownMenu.Trigger asChild><button ref={trigger} disabled={busy} className="icon more" aria-label={"Actions for "+r.name}>
      {busy?<LoaderCircle className="spin"/>:<Ellipsis/>}</button></DropdownMenu.Trigger>
    <DropdownMenu.Portal><DropdownMenu.Content className="menu" align="end" sideOffset={5} collisionPadding={12} loop onFocus={e=>follow(e.target)}>
      <i ref={mark} className="glider" aria-hidden="true"/>
      {r.status==="Pending" && <DropdownMenu.Item disabled={taken} onSelect={()=>run("Approved")}><Check/>{taken?"Time already reserved":"Approve"}</DropdownMenu.Item>}
      {due(r) && <DropdownMenu.Item onSelect={()=>run("Completed")}><CheckCheck/>Mark completed</DropdownMenu.Item>}
      {(r.status==="Declined"||r.status==="Completed") && <DropdownMenu.Item onSelect={()=>run("Pending")}><RotateCcw/>Reopen</DropdownMenu.Item>}
      {r.status!=="Completed" && <DropdownMenu.Item onSelect={open("reschedule")}><CalendarClock/>Reschedule</DropdownMenu.Item>}
      <DropdownMenu.Item onSelect={open("edit")}><Pencil/>Edit</DropdownMenu.Item>
      <DropdownMenu.Separator/>
      <DropdownMenu.Item asChild><a href={"tel:"+dial(r)}><Phone/>Call {r.name.split(" ")[0]}</a></DropdownMenu.Item>
      <DropdownMenu.Item asChild><a href={"sms:"+dial(r)}><MessageSquare/>Text</a></DropdownMenu.Item>
      {r.status!=="Completed" && r.status!=="Declined" && <><DropdownMenu.Separator/>
        <DropdownMenu.Item className="danger" onSelect={open("decline")}><CalendarX/>Decline</DropdownMenu.Item></>}
    </DropdownMenu.Content></DropdownMenu.Portal>
  </DropdownMenu.Root>
}

type View="All requests"|"Pending"|"Today"|"Upcoming"|"Schedule";
export default function Dashboard({signin}:{signin:string}){
  const [board,setBoard]=useState<Board|null>(null);
  const [auth,setAuth]=useState(0);
  const [warning,setWarning]=useState("");
  const [notice,setNotice]=useState<{text:string;failed?:boolean}|null>(null);
  const [pending,setPending]=useState(false);
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("All statuses");
  const [view,setView]=useState<View>("All requests");
  const [day,setDay]=useState(today);
  const [panel,setPanel]=useState<"team"|"add"|{item:Appointment;view:Panel}|null>(null);
  const [working,setWorking]=useState("");
  const search=useRef<HTMLInputElement>(null);
  const generation=useRef(0);
  const pages=useRef(1);
  const closePanel=()=>{
    const drawer=document.querySelector<HTMLDialogElement>("dialog[open]");
    if(!drawer || window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      setPanel(null);
      return;
    }
    if(drawer.classList.contains("exit"))return;
    drawer.classList.add("exit");
    drawer.inert=true;
    // Keep the dialog mounted until both the sheet and backdrop have left.
    window.setTimeout(()=>{drawer.close();setPanel(null)},245);
  };
  const refresh=useCallback(async()=>{
    const token=++generation.current;
    setPending(true);
    try {
      const res=await fetch(endpoint+"?pages="+pages.current,{cache:"no-store"});
      if(token!==generation.current)return;
      if(res.status===401||res.status===403){
        setAuth(res.status); setBoard(null); setPanel(null);return;
      }
      if(!res.ok)throw new Error();
      const next=await res.json() as Board;
      if(token===generation.current){setBoard(next);setAuth(0);setWarning("")}
    }catch{
      if(token===generation.current)setWarning("Couldn’t refresh the list. Check your connection and try again.");
    }finally{if(token===generation.current)setPending(false)}
  },[]);
  useEffect(()=>{
    void refresh();
    const sync=()=>{if(!document.hidden)void refresh()};
    const timer=setInterval(sync,45000);
    document.addEventListener("visibilitychange",sync);
    // The Back button can restore this page after its owner has signed out, so check again before showing anything.
    const restored=(e:PageTransitionEvent)=>{if(e.persisted){setBoard(null);setPanel(null);void refresh()}};
    window.addEventListener("pageshow",restored);
    return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",sync);window.removeEventListener("pageshow",restored)};
  },[refresh]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(null),notice.failed?7000:3600);
    return ()=>clearTimeout(timer);
  },[notice]);
  useEffect(()=>{
    const find=(e:KeyboardEvent)=>{
      if(!(e.metaKey||e.ctrlKey)||e.altKey||e.shiftKey||e.key.toLowerCase()!=="k"||!search.current||document.querySelector("dialog[open]"))return;
      e.preventDefault();
      search.current.focus();
      search.current.select();
    };
    document.addEventListener("keydown",find);
    return ()=>document.removeEventListener("keydown",find);
  },[]);
  const save:Save=async(payload,msg)=>{
    let res;
    try{
      res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    }catch{throw new Error("Connection interrupted. Refresh to check whether your change was saved.")}
    if(res.status===403||res.status===401||res.status===409)void refresh();
    const result=await res.json().catch(()=>({})) as {ok?:boolean;error?:string};
    if(!res.ok||!result.ok)throw new Error(result.error||"Unable to confirm the change. Please refresh.");
    await refresh();
    setNotice({text:msg});
  };
  const run=async(r:Appointment,next:Status)=>{
    setWorking(r.id);
    try{await save({action:"edit",id:r.id,...snapshot(r),status:next},outcome(next))}
    catch(e){setNotice({text:(e as Error).message,failed:true})}
    finally{setWorking("")}
  };
  const problem=problems.get(auth===403?"denied":signin);
  const home=<a className="brand" href="/" aria-label="FreshTints website"><img src="/mark.svg" alt=""/>FRESH<span>TINTS</span></a>;
  if(!board)return <main className="gate"><ThemeToggle/>{home}<section>
    {auth?<><LockKeyhole/><h1>{auth===403||signin==="denied"?"Staff access required":"Staff sign in"}</h1>
      <p role={problem&&"alert"}>{problem??"Sign in with the Google account your manager approved."}</p>
      <a className="google" target="_top" href="/auth/google"><GoogleLogo/>Sign in with Google</a>
    </>:warning?<><p role="alert">{warning}</p><button onClick={refresh}>Try again</button></>:<div className="row" role="status"><LoaderCircle className="spin"/>Opening appointments…</div>}
    </section><a href="/"><ArrowLeft/>Return to website</a></main>;
  const {user,records}=board;
  const now=localNow();
  const current=now.slice(0,10);
  const change=(v:View)=>{
    setView(v);setQuery("");setStatus("All statuses");setDay(current);
  };
  const groups={
    "All requests":records,
    Pending:records.filter(x=>x.status==="Pending"),
    Today:records.filter(x=>reserved(x.status)&&x.date===current),
    Upcoming:records.filter(x=>reserved(x.status)&&when(x)>now),
    Schedule:records.filter(x=>x.date===day&&(reserved(x.status)||x.status==="Completed")),
  };
  const cards=[
    {title:"All requests",Icon:Inbox},
    {title:"Pending",Icon:Clock3},
    {title:"Today",Icon:CalendarCheck},
    {title:"Upcoming",Icon:CalendarClock}
  ] as const;
  const q=query.trim().toLowerCase();
  const rows=groups[view].filter(x=>(status==="All statuses"||status===x.status)&&
    ([x.name,x.phone,x.vehicle,x.coverage,x.shade,x.date].some(v=>v.toLowerCase().includes(q)) ||
    (/^[0-9 ()+.-]*\d[0-9 ()+.-]*$/.test(q)&&x.phone.replace(/\D/g,"").includes(q.replace(/\D/g,"")))));
  if(view!=="All requests")rows.sort((a,b)=>when(a).localeCompare(when(b)));
  const calendar=view==="Schedule";
  const days=Array.from({length:7},(_,i)=>shift(day,i-new Date(day+"T12:00:00Z").getUTCDay()));
  const filtered=q||status!=="All statuses";
  return <>
    <header><div className="wrap row between">
      <div className="row logo">{home}<i/> <span>Staff</span></div>
      <nav className="row" aria-label="Staff tools">
        <a href="/" className="web">View site<ArrowUpRight/></a>
        <ThemeToggle/>
        {user.role!=="Employee" && <button className="clear" onClick={()=>setPanel("team")}><Users/>Team</button>}
        <span title={user.email} className="avatar">{initials(user.email)}</span>
        <form method="post" action="/auth/signout" target="_top"><button className="icon" title="Sign out" aria-label="Sign out"><LogOut/></button></form>
      </nav>
    </div></header>
    <main className="wrap">
      <div className="title row between">
        <div><h1>Appointments</h1><p>{slotDate(current,{weekday:"long",month:"long",day:"numeric"})} <span>·</span> Pacific time</p></div>
        <button className="primary" onClick={()=>setPanel("add")}><Plus/>New appointment</button>
      </div>
      <div className="cards">
        {cards.map(({title,Icon})=><button key={title} aria-pressed={view===title} onClick={()=>change(title)}>
          <span className="metric"><Icon/></span><span>{title}<strong>{groups[title].length}{board.more&&(title==="All requests"||title==="Pending")&&"+"}</strong></span>
        </button>)}
      </div>
      <div className="row between sectionHead">
        <Segments label="View" className="tabs">
          <button aria-pressed={!calendar} onClick={()=>change("All requests")}><Inbox/>Requests</button>
          <button aria-pressed={calendar} onClick={()=>change("Schedule")}><CalendarDays/>Schedule</button>
        </Segments>
        <button className="clear sync" aria-label="Refresh appointments" disabled={pending} onClick={refresh}><RefreshCw className={pending?"spin":""}/><span>Refresh</span></button>
      </div>
      {warning && <p className="error" role="alert">{warning}</p>}
      <section className="book">
        {calendar && <div className="calendar">
          <div className="row between">
            <div className="row"><button className="icon" aria-label="Previous week" onClick={()=>setDay(shift(day,-7))}><ChevronLeft/></button>
              <button className="icon" aria-label="Next week" onClick={()=>setDay(shift(day,7))}><ChevronRight/></button>
              <b>{slotDate(day,{month:"long",year:"numeric"})}</b></div>
            <div className="row"><button onClick={()=>setDay(current)}>Today</button>
              <input aria-label="Schedule date" type="date" value={day} onChange={e=>{if(validDate(e.target.value))setDay(e.target.value)}}/></div>
          </div>
          <Segments label="Day" className="week">{days.map((d,i)=><button key={i} aria-pressed={d===day} aria-current={d===current?"date":undefined} onClick={()=>setDay(d)}>
            {slotDate(d,{weekday:"short"})}<strong>{d.slice(8)}</strong>
            <i className={records.some(x=>x.date===d&&reserved(x.status))?"dot":""}/>
          </button>)}</Segments>
        </div>}
        <div className="row filters">
          <label className="search"><Search/><input ref={search} type="search" aria-label="Search appointments" value={query} placeholder="Search name, phone, or vehicle" onChange={e=>setQuery(e.target.value)}/>
            {!query && <kbd aria-hidden="true">{/Mac|iPhone|iPad/.test(navigator.platform)?"⌘K":"Ctrl K"}</kbd>}</label>
          {(view==="All requests"||view==="Pending")?<label className="status"><ListFilter/>
            <select aria-label="Filter by status" value={view==="Pending"?"Pending":status} onChange={e=>{setView("All requests");setStatus(e.target.value)}}>
              <option>All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}
            </select></label>:<b>{calendar?slotDate(day):view+" · Reserved"}</b>}
        </div>
        <div className="columns head" aria-hidden="true"><span>Customer</span><span>Vehicle & service</span><span>Appointment · PT</span><span>Status</span><span/></div>
        <div className="listing" key={view+status+(calendar?day:"")}>
          {rows.map((r,i)=><div key={r.id} className="columns entry" style={{animationDelay:Math.min(i*28,140)+"ms"}}>
            <button className="cover" aria-label={"Open appointment for "+r.name} onClick={()=>setPanel({item:r,view:"details"})}/>
            <span className="person row"><span className="avatar" aria-hidden="true">{initials(r.name)}</span><span><b>{r.name}</b><small>{r.phone}</small></span></span>
            <span className="vehicle"><b>{r.vehicle}</b><small>{coverage(r)} · {tint(r)}</small></span>
            <span className="date"><b>{slotDate(r.date)}</b><small>{clock(r.time)}</small></span>
            <Badge status={r.status}/>
            <RowMenu item={r} busy={working===r.id} taken={records.some(x=>x.id!==r.id&&x.date===r.date&&x.time===r.time&&reserved(x.status))}
              show={next=>setPanel({item:r,view:next})} run={next=>void run(r,next)}/>
          </div>)}
          {!rows.length && <div className="empty">
            <span>{filtered?<Search/>:calendar?<CalendarDays/>:view==="Pending"?<CheckCheck/>:<Inbox/>}</span>
            <h2>{filtered?"No matches":calendar||view==="Today"?"No appointments this day":view==="Pending"?"All caught up":view==="Upcoming"?"No upcoming bookings":"No requests yet"}</h2>
            <p>{filtered?"Try another search or reset your filters.":view==="All requests"?"Online requests and appointments you add will appear here.":view==="Pending"?"There are no requests waiting for review.":"Approved and rescheduled appointments appear here."}</p>
            {filtered?<button onClick={()=>{setStatus("All statuses");setQuery("")}}>Clear filters</button>:
              view==="All requests"?<a href="/#book">View booking form<ArrowUpRight/></a>:<button onClick={()=>change("All requests")}>View all requests</button>}
          </div>}
        </div>
        {board.more && <div className="older"><p>Showing the newest requests and every upcoming appointment.</p>
          <button disabled={pending} onClick={()=>{pages.current++;void refresh()}}>Show older requests</button></div>}
      </section>
      <div className="legend row between"><span>{rows.length} {rows.length===1?"appointment":"appointments"}</span><span>{user.role} · Costa Mesa, CA</span></div>
    </main>
    {panel==="team"?<Team data={board} save={save} close={closePanel}/>:
      panel==="add"?<RecordPanel start="add" records={records} save={save} close={closePanel}/>:
      panel?<RecordPanel item={panel.item} start={panel.view} records={records} save={save} close={closePanel}/>:null}
    {notice && <div className={notice.failed?"toast failed":"toast"} role={notice.failed?"alert":"status"}>{notice.failed?<CircleAlert/>:<DrawnCheck/>}{notice.text}</div>}
  </>;
}
