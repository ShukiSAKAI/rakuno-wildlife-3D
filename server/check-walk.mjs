// 実在のキャンパスの部屋には接続しない。手元の中継で合言葉、再合流、権限を検査する。
import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {setTimeout as wait} from "node:timers/promises";
import WebSocket from "ws";
import {localRelay} from "./local-relay.mjs";
import {records} from "./src/walk-records.js";
import {slotsFor} from "../src/exploration/bingo.js";
import {mergeWalk} from "../src/exploration/party.js";

const relay=localRelay();
const sockets=[];
async function until(test,label) {
  for(let i=0;i<350;i++) { if(test()) return; await wait(16); }
  throw new Error("届きません "+label);
}
async function connect(key=randomBytes(16).toString("hex"),mood=0) {
  const ws=new WebSocket("ws://127.0.0.1:"+(await relay.ready).port+"/ws?name=walk&k="+key+"&mood="+mood,
    {origin:"http://localhost:8001",handshakeTimeout:5000});
  sockets.push(ws);
  let text="";
  const p={ws,key,inbox:[],states:[],errors:[],send(m){ws.send(JSON.stringify(m));},act(action,m={}){
    const media=["reserve","find","note","route"].includes(action)?records.find(o=>o.id===m.id)?.media:undefined;
    p.send({t:"walk",g:p.g,round:p.state?.round?.id,action,media,...m});
  }};
  ws.on("message",raw=>{
    let m=JSON.parse(raw);
    if(m.t==="walk" || m.t==="walkPart")assert.ok(raw.length<=1024);
    if (m.t==="walkPart") {
      assert.ok(raw.length<=1024);
      text=(m.first?"":text)+m.part;
      if (!m.last) return;
      m=JSON.parse(text); m.t="walk";
    }
    if(m.t==="welcome") {p.id=m.id;assert.equal(m.walks,1);}
    if(m.t==="grp") {p.g=m.g; p.members=m.members;}
    if(m.event==="state" || m.event==="change") {
      p.state=mergeWalk(p.state,m);assert.ok(p.state && m.g===p.g);p.states.push(p.state);
    }
    if(m.event==="error") p.errors.push(m.why);
    p.inbox.push(m);
  });
  await until(()=>p.id,"接続");
  return p;
}

async function checkSmallGroups() {
  const a=await connect(), b=await connect(), outsider=await connect(undefined,2);
  a.send({t:"inv",to:outsider.id});
  await until(()=>a.inbox.some(m=>m.t==="ivx" && m.busy),"ひとりで散歩");
  assert.ok(!outsider.inbox.some(m=>m.t==="inv"));
  a.act("ticket",{split:true,cap:2});
  await until(()=>a.state?.ticket,"招待");
  const {code}=a.state.ticket;
  assert.match(code,/^[A-F0-9]{8}$/);
  b.act("join",{code,seat:0});
  await until(()=>b.state && a.members.length===2,"友達と同じ班");
  assert.equal(a.g,b.g);
  assert.equal(b.state.ticket,null);
  assert.equal(b.state.capacity,2);
  const third=await connect();
  a.send({t:"inv",to:third.id});
  await until(()=>third.inbox.some(m=>m.t==="inv"),"通常の誘い");
  third.send({t:"acc",from:a.id});
  await until(()=>third.inbox.some(m=>m.t==="ivx" && m.full),"通常の誘いでも班の定員を守る");
  assert.ok(!third.g);
  third.act("join",{code,seat:0});
  await until(()=>third.errors.includes("full"),"満員なら別の班に勝手に入れない");
  outsider.act("join",{code});
  await until(()=>outsider.state,"別班");
  assert.notEqual(a.g,outsider.g);
  assert.notDeepEqual(a.state.flag,outsider.state.flag);
  assert.equal(outsider.state.capacity,2);
  outsider.act("flag",{x:4500,z:0,at:Date.now()+900000,purpose:1});
  await until(()=>outsider.errors.includes("flag"),"地図の外の集合旗は無効");
  a.act("flag",{x:38,z:119,at:Date.now()+900000,purpose:1});
  await until(()=>b.state.flag.x===38,"集合旗");
  b.act("start",{mode:"shared"});
  await until(()=>b.errors.includes("host"),"主催者の開始を待つ");
  a.act("start",{mode:"shared"});
  await until(()=>a.state.round,"盤");
  const r=records.find(o=>slotsFor(a.state.round.card,o).length>1);
  const i=slotsFor(a.state.round.card,r)[0];
  a.act("find",{id:r.id,slot:i});
  await until(()=>a.errors.includes("near"),"遠隔登録を拒否");
  a.send({t:"s",x:r.x,z:r.z,y:56,yaw:0,sp:0});
  await wait(1050);
  a.act("find",{id:r.id,slot:i});
  await until(()=>b.state.round?.card.photos[i]===r.id,"一枚目の写真");
  a.act("note",{id:r.id});
  await until(()=>b.state.notes.length===1,"発見");
  a.act("note",{id:r.id});
  await until(()=>a.errors.includes("duplicate"),"重複を拒否");
  b.act("reply",{id:r.id,choice:1});
  await until(()=>a.state.notes[0].replies[b.id]===1,"返事");
  assert.equal(outsider.state.notes.length,0);
  outsider.act("flag",{g:a.g,x:1,z:2,at:Date.now()+2000,purpose:0});
  await until(()=>outsider.errors.includes("group"),"他班に干渉できない");
  outsider.send({t:"walk",action:"mood",value:0,extra:"あ".repeat(450)});
  await wait(80);
  assert.ok(!a.inbox.some(m=>m.t==="mood" && m.id===outsider.id));
  await wait(1030);
  const aim=(i+1)%9;
  a.act("aim",{slot:aim});
  await until(()=>b.state.round.card.pencils[a.id]===aim,"担当の筆跡");
  const second=records.find(o=>o.id!==r.id);
  b.send({t:"s",x:second.x,z:second.z,y:56});
  b.act("note",{id:second.id});
  await until(()=>a.state.notes.length===2,"返事待ちの二通目");
  a.act("reply",{id:second.id,choice:0});
  await until(()=>b.state.notes[1].replies[a.id]===0,"向かう");
  a.act("reserve",{id:0});
  await until(()=>a.errors.includes("missing"),"一覧にない写真は扱わない");
  a.ws.close();
  await until(()=>b.members.length===1 && !Object.hasOwn(b.state.notes[1].replies,a.id),"一人で続行");
  assert.equal(b.state.round.card.pencils[a.id],undefined);
  assert.equal(b.state.flag.x,38);
  const c=await connect(a.key);
  await until(()=>c.state?.round?.card?.photos[i]===r.id,"再合流");
  assert.equal(c.g,b.g);
  assert.equal(c.id,a.id);
  assert.equal(c.state.round.card.pencils[c.id],aim);
  assert.equal(c.state.notes[1].replies[c.id],0);
  assert.equal(c.state.notes[0].id,r.id);
  c.act("submit",{id:r.id,media:r.media,focus:0,until:Date.now()+5000000});
  await until(()=>c.errors.includes("exhibit"),"主催者のみ");
  const owner=randomBytes(16).toString("hex");
  b.act("submit",{id:r.id,media:1,focus:0,until:Date.now()+5000000,owner});
  await until(()=>b.errors.includes("exhibit"),"写真の差し替え");
  b.act("submit",{id:r.id,media:r.media,focus:0,until:Date.now()+5000000,owner});
  await until(()=>b.inbox.some(m=>m.event==="gallery" && m.list.length===1),"確認待ち");
  const entry=b.inbox.find(m=>m.event==="gallery").list[0];
  assert.ok(!entry.ok && entry.mine && entry.media===r.media);
  outsider.act("publish",{key:entry.key});
  await until(()=>outsider.inbox.some(m=>m.event==="gallery"),"他の人は展示を承認できない");
  assert.deepEqual(outsider.inbox.find(m=>m.event==="gallery").list,[]);
  assert.ok(!JSON.stringify(entry).includes(owner));
  const otherTab=await connect();
  otherTab.act("gallery",{owner});
  await until(()=>otherTab.inbox.some(m=>m.event==="gallery" && m.list[0]?.mine),"別タブで管理");
  otherTab.act("withdraw",{key:entry.key,owner});
  await until(()=>otherTab.inbox.some(m=>m.event==="gallery" && !m.list.length),"取り下げ");
  await wait(1100);
  b.act("start",{mode:"pair"});
  await until(()=>c.state.round.mode==="pair","二人の役割");
  const photo=b.state.round.role==="photo"?b:c,map=photo===b?c:b;
  assert.ok(map.state.round.zone && photo.state.round.photo);
  assert.ok(!map.state.round.photo && !photo.state.round.zone);
  const target=records.find(o=>o.id===photo.state.round.photo);
  photo.send({t:"s",x:target.x,z:target.z,y:56});
  photo.act("find",{id:target.id});
  await until(()=>map.state.round.role==="photo","交代");
  console.log("招待・班分け・旗・写真・重複・別班・切断復帰・展示・役割交代を確認");

  // 班の上限で32枚の手紙を送り合う。最後の手紙にも全員から返信し、再接続して控えを照合する。
  const host=await connect(), users=[host];
  host.act("ticket");
  await until(()=>host.state?.ticket,"8人の招待");
  const normal=host.state.ticket.code;
  for (let i=1;i<8;i++){
    const peer=await connect();
    peer.act("join",{code:normal});
    await until(()=>peer.state?.host===host.id,"8人の班へ参加");
    users.push(peer);
  }
  const ninth=await connect();
  ninth.act("join",{code:normal});
  await until(()=>ninth.errors.includes("full"),"9人目は満員");
  const previous=c.state.notes.length;
  await wait(1050);
  for(let i=0;i<4;i++)for(const [j,p] of users.entries()){
    const o=records[i*8+j];
    p.send({t:"s",x:o.x,z:o.z,y:56});
    p.act("note",{id:o.id});
  }
  await until(()=>users.every(p=>p.state.notes.length===32),"32枚の手紙");
  const last=host.state.notes.at(-1);
  await wait(1050);
  for (const p of users)if(p.id!==last.from)p.act("reply",{id:last.id,choice:1});
  await until(()=>users.every(p=>Object.keys(p.state.notes.at(-1).replies).length===7),"7人が返事");
  assert.equal(c.state.notes.length,previous);
  assert.equal(ninth.state,undefined);
  assert.ok(users.every(p=>p.inbox.filter(m=>m.event==="change" && m.note).length===39));
  const original=users.at(-1);
  original.ws.close();
  await until(()=>host.members.length===7,"8人からひとり切断");
  const rejoin=await connect(original.key);
  await until(()=>rejoin.state?.notes?.length===32 && host.members.length===8,"全手紙を復元");
  users[7]=rejoin;
  assert.deepEqual(rejoin.state.notes,host.state.notes);
  host.act("start",{mode:"race"});
  await until(()=>users.every(p=>p.state.round?.mode==="race"),"8人の三列勝負");
  assert.equal(new Set(users.map(p=>p.state.round.card.cells.join("/"))).size,8);
  assert.ok(users.every(p=>p.state.round.scores.length===8));
  const shared=records.find(o=>slotsFor(host.state.round.card,o).length>1);
  host.send({t:"s",x:shared.x,z:shared.z,y:56});
  host.act("find",{id:shared.id});
  await until(()=>users.every(p=>p.state.round.pending===shared.id),"全員の手に一枚");
  for(const p of users)p.act("place",{id:shared.id,slot:slotsFor(p.state.round.card,shared)[0]});
  await until(()=>users.every(p=>p.state.round.card.photos.includes(shared.id)),"別々の盤に写真を置く");
  assert.ok(users.every(p=>p.errors.length===0));
  console.log("8人で手紙32枚・7人の返信・切断からの復帰・三列勝負・別班との分離を確認");
}

// オープンキャンパスを想定。合言葉は同じでも、手紙・担当・写真は班の二人だけに届く。
async function checkTeams() {
  const owner=await connect();
  owner.act("ticket",{split:true,cap:2});
  await until(()=>owner.state?.ticket,"大人数の招待");
  const users=[owner];
  for (let i=1;i<60;i+=5) {
    const next=await Promise.all(Array.from({length:Math.min(5,60-i)},()=>connect()));
    for(const peer of next)peer.act("join",{code:owner.state.ticket.code});
    users.push(...next);
  }
  await until(()=>users.every(p=>p.state && p.members?.length===2),"60人の班分け");
  const groups=Map.groupBy(users,p=>p.g);
  assert.equal(groups.size,30);
  const leaders=users.filter(p=>p.state.host===p.id);
  assert.equal(leaders.length,30);
  assert.equal(new Set(leaders.map(p=>p.state.seat)).size,30);
  assert.equal(new Set(leaders.map(p=>p.state.flag.x+"."+p.state.flag.z)).size,30);
  for(const p of leaders)p.act("start",{mode:"shared"});
  await until(()=>users.every(p=>p.state.round?.mode==="shared"),"全班に盤を用意");
  const assigned=new Map();
  for(const p of leaders) {
    const {card}=p.state.round;
    const o=records.find(o=>!assigned.has(o.id) && slotsFor(card,o).length>0);
    assert.ok(o);
    assigned.set(o.id,p.g);
    p.send({t:"s",x:o.x,z:o.z,y:56});
    p.act("note",{id:o.id});
    p.act("find",{id:o.id,slot:slotsFor(card,o)[0]});
  }
  await until(()=>users.every(p=>p.state.notes.length && p.state.round.turn===1),"全班で同時に発見");
  for(const [g,pair] of groups) {
    assert.equal(pair.length,2);
    assert.deepEqual(pair[0].state.round,pair[1].state.round);
    for(const p of pair) {
      assert.equal(p.state.notes.length,1);
      const id=p.state.notes[0].id;
      assert.equal(assigned.get(id),g);
      assert.deepEqual(p.state.round.card.photos.filter(Boolean),[id]);
      assert.ok(p.states.every(s=>s.g===g && s.notes.every(n=>assigned.get(n.id)===g)));
      assert.deepEqual(p.errors,[]);
    }
  }
  console.log("同時接続60人を30班に分け、集合場所・手紙・同時に置いた写真を班ごとに確認");
}

try {
  if (process.argv.includes("--teams")) await checkTeams();
  else await checkSmallGroups();
} finally {
  for(const ws of sockets) ws.terminate();
  await relay.dispose();
}
