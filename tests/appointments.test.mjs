// npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { booking, call as send, database, inDays, owner, site } from "./site.mjs";
const db=database();
const manager="manager@example.test", staff="staff@example.test";
async function call(user,data,expected=200,origin=site){
  const {status,headers,...body}=await send(db,user,data,{Origin:origin});
  assert.equal(status,expected,body.error||"unexpected status");
  assert.equal(headers.get("cache-control"),"private, no-store");
  return body;
}
const id=crypto.randomUUID();
const request=booking({id,phone:"714 555 0111",reference:"images/18-1.webp"});
const {reference,...fields}=request;
const edit={...fields,action:"edit",version:1,status:"Approved",internal:"test"};
const add={...edit,action:"add",id:crypto.randomUUID()};
test("private queue, valid submissions, access and transitions",async()=>{
  await call("",null,401);
  await call(staff,null,403);
  await call(staff,edit,403);
  await call("",{...request,status:"Approved"},400);
  await call("",{...request,phone:"1234"},400);
  await call("",{...request,reference:"//example.test"},400);
  await call("",{...request,date:inDays(30).slice(0,8)+"32"},400);
  await call("",{...request,date:"2000-01-01"},400);
  // The clocks go forward that night, so 2:30 never happens.
  await call(owner,{...add,date:"2040-03-11",time:"02:30"},400);
  await call(owner,{...add,date:"2040-03-11",time:"03:30"});
  await call("",request,403,"https://unrelated.test");
  assert.deepEqual(await call("",request),{ok:true});
  await call("",request);
  const data=await call(owner);
  assert.equal(data.records.length,2);
  assert.equal(data.records[0].status,"Pending");
  assert.equal(data.records[0].reference,reference);
  await call(owner,{action:"grant",email:manager,role:"Manager"});
  await call(manager,{action:"grant",email:staff,role:"Manager"},403);
  await call(manager,{action:"grant",email:staff,role:"Employee"});
  await call(staff,{action:"remove",email:manager,role:"Manager"},403);
  await call(staff,edit);
  await call(manager,edit,409);
  await call(manager,{...add,id:crypto.randomUUID()},409);
  await call(manager,{...edit,time:"11:45",status:"Rescheduled",version:2});
  await call(staff,{...edit,time:"11:45",status:"Declined",version:3});
  const r=(await call(staff)).records.find(r=>r.id===id);
  assert.deepEqual(r.history.map(e=>e.action),["Declined","Rescheduled","Approved","Requested"]);
  assert.equal(r.internal,edit.internal);
  await call(manager,{action:"remove",email:staff,role:"Employee"});
  await call(staff,null,403);
  await call(staff,edit,403);
});
