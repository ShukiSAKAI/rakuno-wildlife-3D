// 手元の中継に二つの班と一人で接続し、画面に渡す前の配信先を検査する。
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import WebSocket from "ws";
import { localRelay } from "./local-relay.mjs";
import { groupAudience } from "../src/community/group-text.js";

const relay = localRelay(), clients = [];
const until = async (ok, step) => {
  for(let i=0;i<240;i++) { if(ok()) return; await wait(20); }
  throw Error("届きません "+step);
};

async function connect(name, k=randomBytes(16).toString("hex")) {
  const url = "ws://127.0.0.1:" + (await relay.ready).port + "/ws?" + new URLSearchParams({name,k});
  const ws = new WebSocket(url,{origin:"http://localhost:8001",handshakeTimeout:5000});
  const p = {
    ws,k,log:[],members:[],seq:0,
    send(msg) { this.ws.send(JSON.stringify(msg)); },
    has(t) {return this.log.some(m=>m.t===t);},
    say(text,extras={}) {
      this.send({t:"gc",text,g:this.g,seq:++this.seq,to:groupAudience(this.members),...extras});
    },
    heard(text) {return this.log.some(m=>m.text===text);}
  };
  clients.push(p);
  ws.on("message",raw=>{
    const m=JSON.parse(raw);
    if(m.t==="welcome"){p.id=m.id;assert.equal(m.groupChat,1);}
    if(m.t==="grp"){p.g=m.g;p.members=m.members;}
    if(m.t==="gc" || m.t==="gcError")assert.ok(raw.length<=1024);
    p.log.push(m);
  });
  await until(()=>p.id,"接続");
  return p;
}
async function invite(a,b,size=2) {
  a.send({t:"inv",to:b.id});
  await until(()=>b.log.some(m=>m.t==="inv"&&m.from===a.id),"誘い");
  b.send({t:"acc",from:a.id});
  await until(()=>a.g && a.g===b.g && a.members.length===size,"参加");
}
// 定型文用の全体配信や、隣の班に一文字も漏れないことを、送受信した全接続で確かめる。
async function simultaneous() {
  const count=60;
  const us = await Promise.all(Array.from({length:count},(_,i)=>connect("散歩"+i)));
  const groups=[];
  for(let i=0;i<count;i+=2) groups.push(invite(us[i],us[i+1]));
  await Promise.all(groups);
  const notes = us.map((_,i)=>"第"+(i+1)+"番の人から班へ");
  const before=performance.now();
  us.forEach((p,i)=>p.say(notes[i]));
  await until(()=>us.every((p,i)=>p.heard(notes[i]) && p.heard(notes[i^1])),"全員の会話");
  // 全員が次の定型文を受け取っても、各画面には自分と仲間の二通だけ。
  us.at(-1).send({t:"c",id:0});
  // 定型文は送信者の画面で描き、中継はそれ以外の接続に一通ずつ返す。
  await until(()=>us.slice(0,-1).every(p=>p.has("c")),"全体へのあいさつ");
  assert.equal(us.at(-1).has("c"),false);
  for (const [i,p] of us.entries()) {
    const chat=p.log.filter(m=>m.t==="gc");
    assert.deepEqual(chat.map(m=>m.text).sort(),[notes[i],notes[i^1]].sort());
    assert.equal(p.log.filter(m=>m.t!=="gc" && m.text).length,0);
  }
  console.log(count+"人・"+groups.length+"班で自由文を同時に送信。班外への配信なし。全員への定型文も確認（"+Math.round(performance.now()-before)+"ms）");
}
async function smallGroups(){
  const a=await connect("はる"), b=await connect("あき"), c=await connect("そら"),
        d=await connect("なつ"), e=await connect("ふゆ");
  await invite(a,b);
  await invite(c,d);
  assert.notEqual(a.g,c.g);
  const note="<b>白樺並木</b>で待ってるよ";
  a.say(note,{id:c.id,name:"そら"});
  await until(()=>b.heard(note)&&a.heard(note),"班の2人");
  assert.equal(b.log.find(m=>m.t==="gc").name,"はる");
  assert.equal(b.log.find(m=>m.t==="gc").id,a.id);
  for(const p of [e,c,d])p.say("外から",{g:a.g,to:groupAudience(a.members)});
  const audience=groupAudience(a.members);
  await invite(a,e,3);
  a.say("古い宛先",{to:audience});
  await until(()=>a.log.some(m=>m.why==="changed"),"顔ぶれの変更");
  e.say("着いた");
  await until(()=>b.heard("着いた")&&a.heard("着いた"),"合流");
  assert.ok(!e.heard(note));
  b.send({t:"lg"});
  await until(()=>!b.g && a.members.length===2,"脱退");
  b.say("脱退後",{g:a.g,to:groupAudience(a.members)});
  e.say("二人だけ");
  await until(()=>a.heard("二人だけ"),"脱退した後");
  assert.ok(!b.heard("二人だけ"));

  for(let i=0;i<6;i++)c.say("短い返事");
  await until(()=>c.log.some(m=>m.why==="wait"),"連投を制限");
  assert.equal(d.log.filter(m=>m.t==="gc").length,4);
  assert.ok(!d.has("gcError"));
  a.say("あ".repeat(340));
  a.say("次の場所");
  await until(()=>e.heard("次の場所"),"長すぎる文を無視した後");
  await wait(1700);
  c.say("また送れる");
  await until(()=>d.heard("また送れる"),"回復");
  const fresh=await connect("なつ",d.k);
  await until(()=>fresh.g && c.g===fresh.g,"再接続");
  await until(()=>c.heard("また送れる"),"本人への確認");
  const cooldown=c.log.find(m=>m.text==="また送れる").wait;
  assert.ok(cooldown>=0 && cooldown<=1500);
  await wait(cooldown+60);
  c.say("次の返事");
  await until(()=>fresh.heard("次の返事"),"新しい接続");
  assert.ok(!fresh.heard("短い返事")&&!d.heard("次の返事"));
  a.send({t:"c",id:1,text:"送らない"});
  await until(()=>[b,c,e,fresh].every(p=>p.has("c")),"定型文");
  for(const p of clients){
    for(const v of ["古い宛先","外から","脱退後","送らない","あ".repeat(340)]) assert.ok(!p.heard(v));
    if([d,c,fresh].includes(p)) assert.ok(!p.heard(note)&&!p.heard("二人だけ")&&!p.heard("次の場所"));
    else assert.ok(!p.heard("短い返事")&&!p.heard("また送れる"));
  }
  console.log("班内配信・外部の遮断・合流・脱退・連投・再接続・定型文を確認しました");
}
try {
  if (process.argv.includes("--full")) await simultaneous();
  else await smallGroups();
} finally {
  for(const p of clients)p.ws.close();
  await relay.dispose();
}
