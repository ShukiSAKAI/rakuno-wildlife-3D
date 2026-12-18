// 手元の中継で最大32人の試合とNPCを交えた試合を同時に開き、端末で名簿・位置・得点を復元する。
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import WebSocket from "ws";
import { localRelay } from "./local-relay.mjs";
import { connectRoom } from "../src/games/tag/tag-session.js";
import { getArea } from "../src/games/tag/tag-areas.js";
import { arenaSlots, drawStarts } from "../src/games/tag/tag-match.js";
import { makeHunt, newHuntScore, takeHunt } from "../src/games/hunt/hunt-match.js";
import { planPrizes, prizeNow, RALLY, shareOf } from "../src/games/tag/tag-prize.js";

const relay = localRelay();
const duration = 60;
const clients = [], sockets = [], failures = [];
let largest = 0, updates = 0;
globalThis.location = { hostname:"localhost" };
globalThis.WebSocket = class extends WebSocket {
  constructor(url) {
    super(url, {origin:"http://localhost:8001"});
    sockets.push(this);
    this.on("message", data => {
      largest = Math.max(largest, data.byteLength);
      if (JSON.parse(data).t === "moves") updates++;
    });
  }
};
async function waitFor(test, ms=10000) {
  const end = performance.now() + ms;
  while (!test()) {
    assert.deepEqual(failures, []);
    assert.ok(performance.now()<end, "時間内に通知が届きません");
    await sleep(25);
  }
}

async function play(rule,areaId,trails=false) {
  const duration=trails ? 300 : 60;
  const url = "ws://127.0.0.1:"+(await relay.ready).port+"/ws";
  const group = [], size=getArea(areaId,rule).limit;
  for (let i=0; i<size; i++) {
    const p = { moves:new Set(), flights:new Set(), picks:[] };
    p.room = connectRoom({relay:url, trails, name:"野".repeat(16), pass:"試合-"+rule, rule, areaId:i?"central":areaId,
      duration:i?900:duration, prizes:true, fill:6, level:1,
      count:0, want:false, fail:e=>failures.push(e), onMessage:m=>{
        if (m.t==="move") { p.moves.add(m.id); p.flights.add(m.f); }
        else if (m.t==="pick") p.picks.push(m);
        else p[m.t]=m;
        if (m.t==="end") p.room.close();
      }});
    clients.push(p);
    group.push(p);
    if (i===0) await waitFor(()=>p.lobby);
  }
  const [host] = group;
  await waitFor(()=>group.every(p=>p.lobby?.players.length===size));
  assert.ok(group.every(p=>p.lobby.duration===duration));
  host.room.start();
  await waitFor(()=>group.every(p=>p.start));
  const {players,seed,prep} = host.start;
  assert.equal(host.start.v,trails?10:rule==="hunt"?7:8);
  assert.ok(players.every(p=>!p.bot));
  const spawns=trails ? drawStarts(seed,areaId,size) : getArea(areaId,rule).spawns;
  const hunt = rule==="hunt" && makeHunt(seed,areaId);
  const cards = hunt ? hunt.cards : arenaSlots(seed,areaId,host.start.v);
  const plan = planPrizes({areaId,rule,seed,duration,cards,v:host.start.v,players});
  const target = trails ? plan.find(f=>f.card.team==="gold").card : areaId==="campus" ? prizeNow(plan,5000).card : {...cards[0],slot:0};
  const depart = performance.now()+prep;
  for (const p of group) {
    assert.equal(p.start.areaId,areaId);
    assert.equal(p.start.duration,duration);
    assert.equal(p.start.cardCount,cards.length);
    assert.deepEqual(p.start.players,players);
    p.pos=spawns[players.findIndex(q=>q.id===p.start.self)];
  }
  const interval = setInterval(()=>{
    const elapsed = performance.now()-depart;
    for (const [i,p] of group.entries()) if (!p.end) {
      const origin=p.pos;
      const distance = Math.hypot(origin.x-target.x,origin.y-target.y,origin.z-target.z);
      const t = Math.min(1,Math.max(0,elapsed)*.035/Math.max(1,distance));
      const at = k=>origin[k]+t*(target[k]-origin[k]);
      const f = i && elapsed<3000 ? i%2+1 : 0;
      // 全域では全員が予告中から同じ札を狙い、解禁後に誰かが取ってもしばらく試し続ける。
      p.room.move(p===host || target.prize ?
        {x:at("x"),y:at("y"),z:at("z"),yaw:0,h:0,f,pick:t===1 && elapsed<30000 ? target.slot : undefined} :
        {...origin,h:0,f});
    }
  },125);
  try {
    await waitFor(()=>group.every(p=>p.moves.size===size-1 && p.flights.size===3),10000);
    console.log(rule, size+"人の名簿、移動、ワシ2種を確認");
    await waitFor(()=>group.every(p=>p.end),duration*1000+10000);
    assert.equal(host.end.reason,"time");
    assert.equal(host.end.rows.length,size);
    const winners=host.picks.length;
    if(trails)assert.ok(winners>0 && winners<=size);
    else assert.equal(winners,1);
    assert.equal(new Set(host.picks.map(p=>p.id)).size,winners);
    for(const pick of host.picks){
      assert.equal(pick.pick,target.slot);
      const row=host.end.rows.find(r=>r.id===pick.id);
      assert.equal(row.n,1+(pick.extra?.length ?? 0));
      if(trails){
        // 第10版以降は同じ役の人で点と引き寄せ枚数を分ける。
        assert.equal(pick.effect,"rally");
        assert.equal(pick.n,winners);
        assert.equal(pick.points,shareOf(target.prize,winners));
        assert.equal(row.prizePoints,pick.points);
        assert.ok(pick.extra.length<=Math.ceil(RALLY.count/winners));
      }else if(target.prize)assert.equal(row.prizePoints,target.prize);
    }
    if (target.prize) {
      for (const p of group) assert.deepEqual(p.picks,host.picks);
      assert.equal(host.end.rows.filter(r=>r.n).length,winners);
      if (hunt) {
        const [pick]=host.picks;
        const winner=host.end.rows.find(r=>r.id===pick.id);
        const score = newHuntScore();
        for (const slot of [pick.pick,...pick.extra]) assert.ok(takeHunt(hunt,score,slot));
        assert.equal(winner.points,score.points);
      }
      console.log(rule, "注目の札の取得者・効果・加点が全員一致");
    }
    for (const p of group) assert.deepEqual(p.end,host.end);
    console.log(rule, "全員の順位と取得数が一致");
  } finally { clearInterval(interval); }
}
async function withBots(rule,areaId,level) {
  const url = "ws://127.0.0.1:"+(await relay.ready).port+"/ws";
  const open=areaId==="central", fill=open?4:areaId==="campus" && rule==="normal"?32:6;
  const p={moves:new Set(),picks:[]};
  p.room=connectRoom({relay:url,name:"主催者",rule,areaId,level,fill,pass:open?"":"仲間と"+rule,
    duration:open?120:duration,count:0,want:false,fail:e=>failures.push(e),onMessage:m=>{
      if (m.t==="move") p.moves.add(m.id);
      else if (m.t==="pick") p.picks.push(m);
      else p[m.t]=m;
      if (m.t==="end") p.room.close();
    }});
  clients.push(p);
  await waitFor(()=>p.lobby);
  assert.equal(p.lobby.players.length,1);
  assert.equal(p.lobby.minPlayers,1);
  if (open) assert.ok(p.lobby.wait>0 && p.lobby.wait<=8000);
  else p.room.start();
  await waitFor(()=>p.start);
  assert.equal(p.start.players.filter(a=>a.bot).length,fill-1);
  assert.equal(p.start.level,level);
  const origin=getArea(areaId).spawns[0];
  const interval=setInterval(()=>{ if (!p.end) p.room.move({...origin,h:0,f:0}); },125);
  try {
    await waitFor(()=>p.moves.size===fill-1);
    if (open) {
      p.room.close();
      console.log("公開で1人から待ち、中央館でNPC3人と出発");
      return;
    }
    await waitFor(()=>p.end,duration*1000+10000);
    assert.ok(["time","caught"].includes(p.end.reason));
    assert.equal(p.end.rows.length,fill);
    assert.ok(p.end.rows.some(r=>r.n>0 && p.moves.has(r.id)));
    if (rule==="hunt") {
      const n=p.picks.reduce((total,m)=>total+1+(m.extra?.length||0),0);
      assert.equal(p.end.rows.reduce((total,r)=>total+r.n,0),n);
    }
    console.log(rule,"NPC"+(fill-1)+"人の位置、取得、順位を確認");
  } finally { clearInterval(interval); }
}
try {
  if (process.argv.includes("--trails")) await play("normal","campus",true);
  else await Promise.all([play("normal","campus"),play("hunt","campus"),
    withBots("normal","central",1),withBots("normal","campus",1),withBots("grow","north",0),withBots("hunt","campus",2)]);
  if (!process.argv.includes("--trails")) await play("grow","southwest");
  assert.deepEqual(failures,[]);
  assert.ok(largest<=1024);
  console.log("最大",largest,"バイト、移動通知は全試合で",updates,"通");
} finally {
  for (const p of clients) p.room.close();
  for (const ws of sockets) ws.terminate();
  await relay.dispose();
}
