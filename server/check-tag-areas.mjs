// 手元の中継で3試合を同時に開き、端末側の処理で16人の名簿・位置・得点を復元する。
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import WebSocket from "ws";
import { localRelay } from "./local-relay.mjs";
import { connectRoom } from "../tag-session.js";
import { getArea } from "../tag-areas.js";
import { arenaSlots } from "../tag-match.js";
import { makeHunt } from "../hunt-match.js";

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

async function play(rule,areaId) {
  const url = "ws://127.0.0.1:"+(await relay.ready).port+"/ws";
  const group = [];
  for (let i=0; i<16; i++) {
    const p = { moves:new Set(), flights:new Set() };
    p.room = connectRoom({relay:url, name:"野".repeat(16), pass:"試合-"+rule, rule, areaId:i?"central":areaId,
      duration:i?900:duration,
      count:0, want:false, fail:e=>failures.push(e), onMessage:m=>{
        if (m.t==="move") { p.moves.add(m.id); p.flights.add(m.f); }
        else p[m.t]=m;
        if (m.t==="end") p.room.close();
      }});
    clients.push(p);
    group.push(p);
    if (i===0) await waitFor(()=>p.lobby);
  }
  const [host] = group;
  await waitFor(()=>group.every(p=>p.lobby?.players.length===16));
  assert.ok(group.every(p=>p.lobby.duration===duration));
  host.room.start();
  await waitFor(()=>group.every(p=>p.start));
  const {players,seed,prep} = host.start;
  const {spawns} = getArea(areaId);
  const target = rule==="hunt" ? makeHunt(seed,areaId).cards.find(c=>c.active && c.index>=0)
    : {...arenaSlots(seed,areaId)[0],slot:0};
  const depart = performance.now()+prep;
  for (const p of group) {
    assert.equal(p.start.areaId,areaId);
    assert.equal(p.start.duration,duration);
    assert.deepEqual(p.start.players,players);
    p.pos=spawns[players.findIndex(q=>q.id===p.start.self)];
  }
  const origin = host.pos;
  const distance = Math.hypot(origin.x-target.x,origin.y-target.y,origin.z-target.z);
  const interval = setInterval(()=>{
    const elapsed = performance.now()-depart;
    const t = Math.min(1,Math.max(0,elapsed)*.035/Math.max(1,distance));
    const at = k=>origin[k]+t*(target[k]-origin[k]);
    for (const [i,p] of group.entries()) if (!p.end) p.room.move(p===host ?
      {x:at("x"),y:at("y"),z:at("z"),yaw:0,h:0,f:0,pick:t===1 && !p.pick ? target.slot : undefined} :
      {...p.pos,h:0,f:elapsed<3000 ? i%2+1 : 0});
  },125);
  try {
    await waitFor(()=>group.every(p=>p.moves.size===15 && p.flights.size===3),10000);
    console.log(rule, "16人の名簿、移動、ワシ2種を確認");
    await waitFor(()=>group.every(p=>p.end),duration*1000+10000);
    assert.equal(host.end.reason,"time");
    assert.equal(host.end.rows.length,16);
    assert.equal(host.end.rows.find(r=>r.id===host.start.self).n,1);
    for (const p of group) assert.deepEqual(p.end,host.end);
    console.log(rule, "全員の順位と取得数が一致");
  } finally { clearInterval(interval); }
}
try {
  await Promise.all([play("normal","north"),play("grow","southwest"),play("hunt","campus")]);
  assert.deepEqual(failures,[]);
  assert.ok(largest<=1024);
  console.log("最大",largest,"バイト、移動通知は1人あたり毎秒", (updates/48/duration).toFixed(1),"通");
} finally {
  for (const p of clients) p.room.close();
  for (const ws of sockets) ws.terminate();
  await relay.dispose();
}
