// node --import tsx --test tests/appointments.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { appointments } from "../lib/appointments.ts";
const sql=new DatabaseSync(":memory:");
sql.exec(readFileSync("drizzle/0000_peaceful_speed.sql","utf8"));
const db={prepare(query){
  const s=sql.prepare(query);
  const bind=(...values)=>({bind,first:()=>s.get(...values),all:()=>({results:s.all(...values)}),run:()=>({meta:s.run(...values)})});
  return bind();
}};
const manager="manager@example.test", owner="owner@example.test", staff="staff@example.test";
async function call(user,data,expected=200,origin="https://example.test"){
  const res=await appointments(new Request("https://example.test/api/appointments",data?{
    method:"POST",body:JSON.stringify(data),headers:{"Content-Type":"application/json",Origin:origin}
  }:{}),db,owner,user);
  const body=await res.json();
  assert.equal(res.status,expected,body.error||"unexpected status");
  assert.equal(res.headers.get("cache-control"),"private, no-store");
  return body;
}
const fields={name:"Test visitor",phone:"714 555 0111",date:"2030-04-25",time:"10:30",vehicle:"BMW M4",notes:"",coverage:"Full vehicle",shade:"35%"};
const id=crypto.randomUUID();
const request={...fields,action:"request",id,reference:"images/18-1.webp"};
const edit={...fields,action:"edit",id,version:1,status:"Approved",internal:"test"};
test("private queue, valid submissions, access and transitions",async()=>{
  await call("",null,401);
  await call(staff,null,403);
  await call(staff,edit,403);
  await call("",{...request,status:"Approved"},400);
  await call("",{...request,phone:"1234"},400);
  await call("",{...request,reference:"//example.test"},400);
  await call("",{...request,date:"2030-02-30"},400);
  await call("",{...request,date:"2000-01-01"},400);
  await call("",{...request,date:"2030-03-10",time:"02:30"},400);
  await call("",request,403,"https://unrelated.test");
  assert.deepEqual(await call("",request),{ok:true});
  await call("",request);
  const data=await call(owner);
  assert.equal(data.records.length,1);
  assert.equal(data.records[0].status,"Pending");
  assert.equal(data.records[0].reference,request.reference);
  await call(owner,{action:"grant",email:manager,role:"Manager"});
  await call(manager,{action:"grant",email:staff,role:"Manager"},403);
  await call(manager,{action:"grant",email:staff,role:"Employee"});
  await call(staff,{action:"remove",email:manager,role:"Manager"},403);
  assert.deepEqual((await call(staff)).team,[]);
  await call(staff,edit);
  await call(manager,edit,409);
  await call(manager,{...edit,action:"add",id:crypto.randomUUID()},409);
  await call(manager,{...edit,time:"11:45",status:"Rescheduled",version:2});
  await call(staff,{...edit,time:"11:45",status:"Declined",version:3});
  const r=(await call(staff)).records[0];
  assert.deepEqual(r.history.map(e=>e.action),["Declined","Rescheduled","Approved","Requested"]);
  assert.equal(r.internal,edit.internal);
  await call(manager,{action:"remove",email:staff,role:"Employee"});
  await call(staff,null,403);
  await call(staff,edit,403);
});
