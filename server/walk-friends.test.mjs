import {test} from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {setupFriends,restoreFriends,friendAction} from "./src/walk-friends.js";

function setup(t){
  const db=new DatabaseSync(":memory:");
  t.after(()=>db.close());
  const sql={exec(s,...args){
    const query=db.prepare(s);
    if(/^SELECT/.test(s))return {toArray:()=>query.all(...args)};
    query.run(...args);
  }};
  setupFriends(sql);
  const people=["a","b","c"].map(id=>({a:{id,name:"同じ名前",device:"private"+id},ws:{log:[],serializeAttachment(){}}}));
  const room={ctx:{storage:{sql}},peers:()=>people,byId:id=>people.find(p=>p.a.id===id),
    sendTo(ws,m){assert.ok(!JSON.stringify(m).includes("private"));ws.log.push(m);}};
  const act=(p,action,q,now=1000000,key)=>friendAction(room,p.ws,p.a,{action,to:q?.a.id,key},now);
  const restore=p=>restoreFriends(room,p.ws,p.a);
  const count=()=>db.prepare("SELECT COUNT(*) AS n FROM walk_friends").get().n;
  return {people,act,restore,count};
}
test("フレンドは本人の承認が必要。別人、期限切れ、取り消し、ひとりの気分札",t=>{
  const {people:[a,b,c],act,count}=setup(t);
  act(a,"ask",b);act(c,"accept",a);assert.equal(count(),0);
  act(b,"accept",a,1300000);assert.equal(count(),0);
  act(a,"ask",b,1310000);act(a,"cancel",b,1311000);act(b,"accept",a,1312000);assert.equal(count(),0);
  b.a.mood=2;act(a,"ask",b,1400000);assert.equal(count(),0);assert.ok(!a.a.offer);
});
test("再接続後は同じ端末だけに通知。第三者からの解除を断り、相手の不在時にも解除できる",t=>{
  const {people,act,count,restore}=setup(t);
  const [a,b,c]=people;
  act(a,"ask",b);act(b,"accept",a);assert.equal(count(),1);
  const key=b.ws.log.at(-1).key;assert.ok(key);assert.equal(c.ws.log.length,0);
  b.a.id="fresh";restore(b);assert.equal(a.ws.log.at(-1).id,"fresh");
  assert.equal(a.ws.log.at(-1).key,key);act(c,"remove",null,1200000,key);assert.equal(count(),1);
  people.splice(1,1);act(a,"remove",null,1200000,key);assert.equal(count(),0);
});
