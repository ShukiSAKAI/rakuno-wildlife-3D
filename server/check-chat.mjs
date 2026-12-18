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
// 相手ごとの招待有効期限、公開を外したプロフィール、部屋と班の区別を確認する。
async function profiles() {
  const [a,b,c,d]=await Promise.all(["みずき","ゆき","さくら","しずく"].map(name=>connect(name)));
  const profile={t:"p",name:"みずき",style:"jui",extras:{
    count:9,hello:1,photos:[[1,2]],skills:[[1,2,3,4]],home:"非公開",image:"非公開",userId:1234
  }};
  a.send({...profile,extra:"長".repeat(340)});
  a.send(profile);
  await until(()=>b.has("p"),"プロフィール");
  assert.deepEqual(b.log.filter(m=>m.t==="p").map(m=>m.extras),[{count:9,hello:1,photos:[[1,2]],skills:[[1,2,3,4]]}]);
  a.send({...profile,extras:{}});
  await until(()=>b.log.some(m=>m.t==="p"&&!Object.keys(m.extras).length),"公開を取り消す");
  const e=await connect("はる");
  const greeting=e.log.find(m=>m.t==="welcome");
  assert.equal(greeting.cards,1);
  assert.deepEqual(greeting.peers.find(p=>p.id===a.id).extras,{});
  d.send({t:"inv",to:b.id,purpose:9});
  d.send({t:"inv",to:b.id,purpose:3,room:"000000"});
  d.send({t:"inv",to:c.id,purpose:3,room:"654321",game:"hunt",password:"非公開"});
  await until(()=>c.has("inv"),"対戦のお誘い");
  const call=c.log.find(m=>m.t==="inv");
  assert.equal(call.room,"654321");
  assert.equal(call.game,"hunt");
  assert.ok(!Object.hasOwn(call,"password"));
  c.send({t:"acc",from:d.id});
  await until(()=>c.has("ivx"),"対戦で班に参加させない");
  assert.ok(!b.has("inv")&&!c.g&&!d.g);
  a.send({t:"inv",to:b.id,purpose:1});
  a.send({t:"inv",to:b.id,purpose:1});
  a.send({t:"inv",to:c.id,purpose:2});
  await until(()=>a.log.filter(m=>m.t==="inviteWait").length===2,"連投制限");
  assert.equal(b.log.filter(m=>m.t==="inv").length,1);
  assert.equal(b.log.find(m=>m.t==="inv").purpose,1);
  assert.equal(c.log.filter(m=>m.t==="inv").length,1);
  assert.ok(!e.has("inv")&&!e.has("p"));
  await wait(3050);
  a.send({t:"inv",to:c.id,purpose:2});
  await until(()=>c.log.some(m=>m.t==="inv"&&m.from===a.id&&m.purpose===2),"2人目");
  b.send({t:"acc",from:a.id});
  await until(()=>b.g && b.g===a.g,"最初の相手も参加");
  c.send({t:"acc",from:a.id});
  await until(()=>c.g===b.g && a.members.length===3,"同じ班に参加");
  assert.ok(!d.g&&!e.g);
  await wait(3050);
  const inviteRoom={t:"inv",to:b.id,purpose:3,room:"123456",game:"tag"};
  a.send(inviteRoom);
  await until(()=>b.log.some(m=>m.t==="inv"&&m.room==="123456"&&m.same),"班内の対戦招待");
  await wait(3050);
  a.send(inviteRoom);
  await until(()=>a.log.filter(m=>m.t==="inviteWait").length===3,"対戦の再招待制限");
  assert.equal(b.log.filter(m=>m.t==="inv"&&m.room==="123456").length,1);
  b.send({t:"lg"});
  await until(()=>!b.g,"班を抜ける");
  b.send({t:"acc",from:a.id});
  await until(()=>b.has("ivx"),"参加済みの誘いを再使用しない");
  console.log("プロフィールの公開・非公開、招待の宛先・連投制限・複数人の参加を確認しました");
}
try {
  if (process.argv.includes("--profiles")) await profiles();
  else if (process.argv.includes("--full")) await simultaneous();
  else await smallGroups();
} finally {
  for(const p of clients)p.ws.close();
  await relay.dispose();
}
