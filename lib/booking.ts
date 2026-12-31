export const statuses = ["Pending","Approved","Rescheduled","Declined","Completed"] as const;
export type Status = typeof statuses[number];
export const coverages = ["Help me choose","Side windows","Sides & rear","Full vehicle","Windshield"] as const;
export const shades = ["Help me choose","5%","15%","35%","50%","70%"] as const;
export type Fields = {
  name:string; phone:string; vehicle:string; coverage:string; shade:string;
  date:string; time:string; notes:string; internal:string;
};
export type Event = { at:number; actor:string; action:string; when:string };
export type Appointment = Fields & {
  id:string; status:Status; version:number; created:number; history:Event[]; reference:string;
};
export const roles = ["Employee","Manager","Owner"] as const;
export type Role = typeof roles[number];
// The main owner is named in the host's settings, so the dashboard cannot change that person's access.
export type Member = {email:string; role:Role; main?:boolean};
export type Change = {at:number; actor:string; action:string; email:string; role:string};
export type Board = {user:Member; records:Appointment[]; more:boolean; team:Member[]; changes:Change[]};
export const reserved = (s:Status) => s==="Approved" || s==="Rescheduled";
export const pacific = "America/Los_Angeles";
export function localNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA",{timeZone:pacific,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
  const v = Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return v.year+"-"+v.month+"-"+v.day+"T"+v.hour+":"+v.minute;
}
export const today = () => localNow().slice(0,10);
export const when = (a: Pick<Fields,"date"|"time">) => a.date+"T"+a.time;
export function validDate(value:string) {
  const d=new Date(value+"T12:00:00Z");
  return Number.isFinite(d.valueOf()) && d.toISOString().slice(0,10)===value;
}
export function validStart(value:string) {
  // Test both Pacific offsets so the skipped spring hour is never offered.
  return ["-08:00","-07:00"].some(offset=>localNow(new Date(value+offset))===value);
}

