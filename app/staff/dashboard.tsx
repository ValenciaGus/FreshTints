"use client";

import { useState, useEffect, useRef, useCallback, type ReactNode, type FormEvent } from "react";
import {
  ArrowLeft, ArrowUpRight, CalendarCheck, CalendarClock, CalendarDays, CarFront, Check, CheckCheck,
  ChevronLeft, ChevronRight, Clock3, Inbox, ListFilter, LoaderCircle, LockKeyhole, LogOut,
  MessageSquare, Moon, Sun, Pencil, Phone, Plus, RefreshCw, Search, ShieldCheck, Trash2, Users, X,
} from "lucide-react";
import { coverages, shades, statuses, localNow, pacific, reserved, today, when } from "../../lib/booking";
import type { Appointment, Board, Member, Status } from "../../lib/booking";

const endpoint = "/api/appointments";
const slotDate=(s:string, options:Intl.DateTimeFormatOptions={weekday:"short",month:"short",day:"numeric",year:"numeric"})=>
  new Date(s.slice(0,10)+"T12:00:00Z").toLocaleDateString("en-US",{...options,timeZone:"UTC"});
const clock=(t:string)=>new Date("2000-01-01T"+t.slice(-5)+"Z").toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit",timeZone:"UTC"});
const shift=(s:string,n:number)=>new Date(Date.parse(s+"T12:00:00Z")+86400000*n).toISOString().slice(0,10);
const stamp=(ms:number)=>new Date(ms).toLocaleString("en-US",{timeZone:pacific,month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
const tint=(r:Appointment)=>r.shade==="Help me choose"?"Shade undecided":r.shade+" VLT";
const coverage=(r:Appointment)=>r.coverage==="Help me choose"?"Consultation":r.coverage;
const initials=(v:string)=>v.split("@")[0].split(/[ ._-]+/).map(x=>x[0]).join("").toUpperCase().slice(0,2);
function ThemeToggle(){
  return <button type="button" className="theme-toggle">
    <span className="moon-icon" title="Switch to dark mode"><b>Switch to dark mode</b><Moon aria-hidden="true"/></span>
    <span className="sun-icon" title="Switch to light mode"><b>Switch to light mode</b><Sun aria-hidden="true"/></span>
  </button>;
}

function Badge({status}:{status:Status}){
  return <span className={"badge "+status}><i/>{status}</span>
}

function Drawer({close,title,children,locked=false}:{close:()=>void;title:string;children:ReactNode;locked?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog aria-label={title} ref={ref} onCancel={e=>{e.preventDefault();if(!locked)close()}}
    onClick={e=>{if(!locked && e.target===ref.current && e.clientX < ref.current!.getBoundingClientRect().left)close()}}>
    <div className="drawer">
      <div className="drawerTop"><h2>{title}</h2><button disabled={locked} className="icon" aria-label="Close panel" onClick={close}><X/></button></div>
      {children}
    </div>
  </dialog>
}

type Panel="details"|"edit"|"reschedule"|"decline"|"add";
type Save=(payload:object,notice:string)=>Promise<void>;
function RecordPanel({item:r,close,save,records}:{item?:Appointment;close:()=>void;save:Save;records:Appointment[]}){
  const [view,setView]=useState<Panel>(r?"details":"add");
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
    if(busy)return;
    setError("");setBusy(true);
    const previous=r?{name:r.name,phone:r.phone,vehicle:r.vehicle,coverage:r.coverage,shade:r.shade,date:r.date,time:r.time,notes:r.notes,internal:r.internal,version:r.version}:{};
    try {
      await save({action:r?"edit":"add",id,...previous,...fields,status},
        !r?"Appointment added":view==="edit"?"Changes saved":status==="Pending"?"Request reopened":"Appointment "+status.toLowerCase());
      close();
    }catch(err){setError((err as Error).message);setBusy(false)}
  };
  const submit=(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    const status=view==="reschedule"?"Rescheduled":view==="decline"?"Declined":r?.status||fields.status as Status;
    void send(status,fields);
  };
  const contact=r?.phone.replace(/[^+\d]/g,"");
  const schedule=view==="add"||view==="reschedule";
  const errorBox=error?<p role="alert" className="error">{error}</p>:null;
  return <Drawer title={title} close={close} locked={busy}>
    {r && view==="details"?<>
      <div className="scroll" key="summary">
        <div className="row between"><Badge status={r.status}/><small>Added {stamp(r.created)}</small></div>
        <h3 className="name">{r.name}</h3>
        <div className="row contact"><a href={"tel:"+contact}><Phone/>{r.phone}</a><a href={"sms:"+contact}><MessageSquare/>Text</a>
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
          {reserved(r.status) && when(r)<=localNow() && <button disabled={busy} className="primary" onClick={()=>send("Completed")}>Complete</button>}
          {(r.status==="Declined"||r.status==="Completed") && <button disabled={busy} onClick={()=>send("Pending")}>Reopen</button>}
        </div>
      </div>
    </>:<form onSubmit={submit} key={view}>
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
        <button type="button" disabled={busy} onClick={()=>r?go("details"):close()}>Cancel</button>
        <button className={view==="decline"?"decline":"primary"} disabled={busy || (view==="reschedule" && (taken || (date===r?.date&&time===r?.time)))}>
          {busy?"Saving…":view==="decline"?"Confirm decline":view==="reschedule"?"Reserve new time":view==="add"?"Add appointment":"Save changes"}
        </button>
      </div></div>
    </form>}
  </Drawer>
}

function Team({data,close,save}:{data:Board;close:()=>void;save:Save}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [updated,setUpdated]=useState("");
  const [selected,setSelected]=useState<Member|null>(null);
  const update=async(action:string,account:object)=>{
    setBusy(true);setError("");setUpdated("");
    try{await save({action,...account},action==="grant"?"Dashboard access granted":"Access removed");setSelected(null);setUpdated(action==="grant"?"Access granted. The account is listed below.":"Access removed.")}
    catch(e){setError((e as Error).message)}
    finally{setBusy(false)}
  };
  return <Drawer title="Team access" close={close} locked={busy}>
    <div className="scroll fields">
      <div className="row"><ShieldCheck/><b>{data.user.role} · {data.user.email}</b></div>
      <p>Employees can manage all appointments. Managers can also add and remove employees. Only the owner can grant manager access.</p>
      <p>Use the email on each person’s ChatGPT account. They also need access to the site. No invitation is sent here.</p>
      <form className="fields" onSubmit={e=>{
        e.preventDefault();const form=e.currentTarget;void update("grant",Object.fromEntries(new FormData(form)));
      }}>
        <label>Account email<input type="email" name="email" required placeholder="name@company.com" maxLength={254}/></label>
        <label>Role<select name="role"><option>Employee</option>{data.user.role==="Owner"&&<option>Manager</option>}</select></label>
        <button className="primary" disabled={busy}><Plus/>Grant access</button>
      </form>
      {error && <p role="alert" className="error">{error}</p>}
      {updated && <p className="info" role="status">{updated}</p>}
      <h4>Team members · {data.team.length}</h4>
      {!data.team.length && <p>No additional accounts have been added.</p>}
      {data.team.map(person=><div className="row between" key={person.email}>
        <div><b>{person.email}</b><small>{person.role}</small></div>
        {(data.user.role==="Owner"||person.role==="Employee") && (selected===person?
          <div className="row"><button disabled={busy} className="danger" onClick={()=>update("remove",person)}>Remove</button>
            <button className="icon" aria-label="Cancel removal" onClick={()=>setSelected(null)}><X/></button></div>:
          <button disabled={busy} className="icon danger" aria-label={"Remove "+person.email} onClick={()=>setSelected(person)}><Trash2/></button>)}
      </div>)}
    </div>
  </Drawer>
}

type View="All requests"|"Pending"|"Today"|"Upcoming"|"Schedule";
export default function Dashboard({signIn,signOut}:{signIn:string;signOut:string}){
  const [board,setBoard]=useState<Board|null>(null);
  const [auth,setAuth]=useState(0);
  const [warning,setWarning]=useState("");
  const [notice,setNotice]=useState("");
  const [pending,setPending]=useState(false);
  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("All statuses");
  const [view,setView]=useState<View>("All requests");
  const [day,setDay]=useState(today);
  const [panel,setPanel]=useState<"team"|"add"|Appointment|null>(null);
  const generation=useRef(0);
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
      const res=await fetch(endpoint,{cache:"no-store"});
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
    return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",sync)};
  },[refresh]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(""),3600);
    return ()=>clearTimeout(timer);
  },[notice]);
  const save:Save=async(payload,msg)=>{
    let res;
    try{
      res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    }catch{throw new Error("Connection interrupted. Refresh to check whether your change was saved.")}
    if(res.status===403||res.status===401||res.status===409)void refresh();
    const result=await res.json().catch(()=>({})) as {ok?:boolean;error?:string};
    if(!res.ok||!result.ok)throw new Error(result.error||"Unable to confirm the change. Please refresh.");
    await refresh();
    setNotice(msg);
  };
  const home=<a className="brand" href="/" aria-label="Fresh Tints website"><img src="/mark.svg" alt=""/>FRESH<span>TINTS</span></a>;
  if(!board)return <main className="gate"><ThemeToggle/>{home}<section>
    {auth?<><LockKeyhole/><h1>{auth===401?"Staff sign in":"Staff access required"}</h1>
      <p>{auth===401?"Sign in with the ChatGPT account your manager approved.":"Ask your manager to grant dashboard access to your signed-in email."}</p>
      <a className="primary" target="_top" href={auth===401?signIn:signOut}>{auth===401?"Sign in with ChatGPT":"Sign out"}</a>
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
        <a className="icon" title="Sign out" aria-label="Sign out" href={signOut} target="_top"><LogOut/></a>
      </nav>
    </div></header>
    <main className="wrap">
      <div className="title row between">
        <div><h1>Appointments</h1><p>{slotDate(current,{weekday:"long",month:"long",day:"numeric"})} <span>·</span> Pacific time</p></div>
        <button className="primary" onClick={()=>setPanel("add")}><Plus/>New appointment</button>
      </div>
      <div className="cards">
        {cards.map(({title,Icon})=><button key={title} aria-pressed={view===title} onClick={()=>change(title)}>
          <span className="metric"><Icon/></span><span>{title}<strong>{groups[title].length}</strong></span>
        </button>)}
      </div>
      <div className="row between sectionHead">
        <div className="tabs" role="group" aria-label="View">
          <button aria-pressed={!calendar} onClick={()=>change("All requests")}><Inbox/>Requests</button>
          <button aria-pressed={calendar} onClick={()=>change("Schedule")}><CalendarDays/>Schedule</button>
        </div>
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
              <input aria-label="Schedule date" type="date" value={day} onChange={e=>{if(e.target.value)setDay(e.target.value)}}/></div>
          </div>
          <div className="week">{days.map(d=><button key={d} aria-pressed={d===day} onClick={()=>setDay(d)}>
            {slotDate(d,{weekday:"short"})}<strong>{d.slice(8)}</strong>
            <i className={records.some(x=>x.date===d&&reserved(x.status))?"dot":""}/>
          </button>)}</div>
        </div>}
        <div className="row filters">
          <label className="search"><Search/><input type="search" aria-label="Search appointments" value={query} placeholder="Search name, phone, or vehicle" onChange={e=>setQuery(e.target.value)}/></label>
          {(view==="All requests"||view==="Pending")?<label className="status"><ListFilter/>
            <select aria-label="Filter by status" value={view==="Pending"?"Pending":status} onChange={e=>{setView("All requests");setStatus(e.target.value)}}>
              <option>All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}
            </select></label>:<b>{calendar?slotDate(day):view+" · Reserved"}</b>}
        </div>
        <div className="columns head" aria-hidden="true"><span>Customer</span><span>Vehicle & service</span><span>Appointment · PT</span><span>Status</span><span/></div>
        <div className="listing" key={view+status+(calendar?day:"")}>
          {rows.map((r,i)=><button key={r.id} className="columns entry" style={{animationDelay:Math.min(i*28,140)+"ms"}} onClick={()=>setPanel(r)}>
            <span className="person row"><span className="avatar">{initials(r.name)}</span><span><b>{r.name}</b><small>{r.phone}</small></span></span>
            <span className="vehicle"><b>{r.vehicle}</b><small>{coverage(r)} · {tint(r)}</small></span>
            <span className="date"><b>{slotDate(r.date)}</b><small>{clock(r.time)}</small></span>
            <Badge status={r.status}/><ChevronRight/>
          </button>)}
          {!rows.length && <div className="empty">
            <span>{filtered?<Search/>:calendar?<CalendarDays/>:view==="Pending"?<CheckCheck/>:<Inbox/>}</span>
            <h2>{filtered?"No matches":calendar||view==="Today"?"No appointments this day":view==="Pending"?"All caught up":view==="Upcoming"?"No upcoming bookings":"No requests yet"}</h2>
            <p>{filtered?"Try another search or reset your filters.":view==="All requests"?"Online requests and appointments you add will appear here.":view==="Pending"?"There are no requests waiting for review.":"Approved and rescheduled appointments appear here."}</p>
            {filtered?<button onClick={()=>{setStatus("All statuses");setQuery("")}}>Clear filters</button>:
              view==="All requests"?<a href="/#book">View booking form<ArrowUpRight/></a>:<button onClick={()=>change("All requests")}>View all requests</button>}
          </div>}
        </div>
      </section>
      <div className="legend row between"><span>{rows.length} {rows.length===1?"appointment":"appointments"}</span><span>{user.role} · Costa Mesa, CA</span></div>
    </main>
    {panel==="team"?<Team data={board} save={save} close={closePanel}/>:panel?<RecordPanel item={panel==="add"?undefined:panel} records={records} save={save} close={closePanel}/>:null}
    {notice && <div className="toast" role="status"><Check/>{notice}</div>}
  </>;
}
