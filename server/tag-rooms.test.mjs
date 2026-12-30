import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { TagRooms } from "./src/tag-rooms.js";
import { arenaSlots, SPECIAL_AT, pickCount } from "../src/games/tag/tag-match.js";
import { HUNT_EDITION, huntVersion, HUNT_AREA, makeHunt, newHuntScore, takeHunt } from "../src/games/hunt/hunt-match.js";
import { connectRoom } from "../src/games/tag/tag-session.js";
import { planPrizes, prizeNow } from "../src/games/tag/tag-prize.js";

// 試合の境界を手元の時計で1ミリ秒ずつ確かめる。実際の接続は check-tag.mjs で別に試す。
function setup(t) {
  t.mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: 1000000 });
  const games = new TagRooms({
    maxPeers: 60, maxRate: 20, maxBytes: 1024, cleanName: s => s.slice(0, 16),
    hash: str => createHash("sha256").update(str).digest("hex"),
  });
  class Peer extends EventTarget {
    messages = [];
    constructor() { super(); games.connect(this); }
    send(raw) {
      assert.ok(Buffer.byteLength(raw) <= 1024);
      this.messages.push(JSON.parse(raw));
    }
    close() { this.dispatchEvent(new Event("close")); }
    raw(data) { this.dispatchEvent(new MessageEvent("message", { data })); }
    say(m) { this.raw(JSON.stringify(m)); }
    move(x = 0, options = {}) { this.say({ t: "move", x: -435 + x, y: 40, z: 108, yaw: 0, h: 0, ...options }); }
    last(type) { return this.messages.findLast(m => m.t === type); }
    get id() { return this.last("lobby")?.self; }
  }
  const join = async (pass = "", name = "参加者", options = {}) => {
    const p = new Peer();
    const request = { t: "join", v: 2, pass, name, rule: "normal", count: 0, want: false, ...options };
    if (request.rule === "hunt") request.v = huntVersion(request.v);
    p.say(request);
    await Promise.resolve();
    return p;
  };
  return { games, join, Peer, tick: n => t.mock.timers.tick(n) };
}

const north = { v: 3, areaId: "north" };
const timed = { v: 4, areaId: "north", duration:180 };
const mixed = {v:6, areaId:"central", duration:120, fill:4, level:1};

test("第9版は5分から。通常戦と増え鬼で5段階を受け付け、争奪戦とは分ける",async t=>{
  const {join}=setup(t);
  const opts={...mixed,v:9,duration:300};
  for (const bad of [{duration:299},{duration:901},{level:-1},{level:5},{level:2.5},{rule:"hunt"}]) {
    const p=await join("受付確認","学生",{...opts,...bad});
    assert.ok(p.last("error"));
  }
  for (const rule of ["normal","grow"]) for (let level=0;level<5;level++) {
    const p=await join("強さ確認","学生",{...opts,rule,level});
    assert.equal(p.last("lobby").level,level);
    p.close();
  }
});

test("第9版の中継が役割と円の端、解禁時刻、3種達成、重複取得を判定する",async t=>{
  const {games,join,tick}=setup(t);
  const opts={...mixed,v:9,duration:300,fill:0};
  const a=await join("色の試合","鬼",{...opts,want:true});
  const b=await join("色の試合","逃走者",opts);
  a.say({t:"start"});
  const room=[...games.rooms][0];
  const [oni,runner]=room.members;
  assert.ok(oni.it && !runner.it);
  const [gold,red]=room.plan.slice(0,2).map(e=>e.card);
  const move=(peer,c,dx=0,extra={})=>peer.move(0,{x:c.x+dx,z:c.z,y:c.y,pick:c.slot,...extra});
  tick(17999);
  move(a,gold);
  move(b,gold,19);
  assert.equal(b.last("pick"),undefined);
  assert.ok(runner.inZone);
  tick(1);
  move(a,gold);
  assert.equal(a.last("pick"),undefined);
  move(b,gold,19);
  assert.equal(a.last("pick").effect,"rally");
  assert.equal(runner.prizePoints,60);
  assert.ok(!runner.inZone && runner.safeUntil>Date.now()/1000);
  move(b,gold,19);
  assert.equal(runner.prizePoints,60);
  tick(5500);
  move(b,red);
  assert.equal(runner.prizePoints,60);
  move(a,red,21);
  assert.equal(oni.prizePoints,undefined);
  move(a,red,19);
  assert.equal(oni.prizePoints,60);
  assert.equal(oni.inZone,false);
  for(const i of [1,1,2,3,3]) {
    tick(5000);
    a.move(0,{x:red.x+19,y:red.y,z:red.z});
    const c=room.cards.find(c=>c.target===i && !runner.taken.has(c.slot));
    move(b,c);
    assert.equal(runner.targetPoints, i===3 ? 80 : undefined);
  }
  games.finish(room,"time");
  assert.equal(b.last("end").rows.find(r=>r.id===b.id).targetPoints,80);
});

test("第9版で31人補充し、金札と朱札が同時に現れても全員の成績が届く",async t=>{
  const {games,join,tick}=setup(t);
  const host=await join("全域確認","あ".repeat(16),{...mixed,v:9,areaId:"campus",duration:900,fill:32,level:4});
  host.say({t:"start"});
  const room=[...games.rooms][0];
  assert.equal(room.bots.length,31);
  assert.equal(room.plan.length,210);
  tick(12000);
  host.move(0,room.members[0].spawn);
  tick(9000);
  for(const p of room.members) {
    p.targetPoints=80;
    p.prizePoints=180;
  }
  games.finish(room,"time");
  assert.equal(host.last("end").offset+host.last("end").rows.length,32);
  assert.equal(host.last("error"),undefined);
});

test("全域の第8版も32人。NPCを31人補っても長い名前・鬼31人・順位が欠けない",async t=>{
  const {games,join,tick}=setup(t);
  const settings={...mixed,v:8,areaId:"campus",duration:300,fill:32,count:31};
  for (const bad of [{fill:33},{fill:31.5},{count:32},{areaId:"north",count:0},{v:7,count:0},{rule:"hunt",count:0}]) {
    const peer=await join("池の水面","案内",{...settings,...bad});
    assert.ok(peer.last("error"));
  }
  const host=await join("池の水面","あ".repeat(16),settings);
  assert.equal(host.last("lobby").oniCount,31);
  host.say({t:"start"});
  const room=[...games.rooms][0];
  assert.equal(room.bots.length,31);
  assert.equal(host.last("start").onis.length,31);
  tick(3200);
  assert.equal(host.messages.filter(m=>m.t==="moves").slice(-2).flatMap(m=>m.moves).length,31);
  games.finish(room,"time");
  assert.equal(host.last("end").offset+host.last("end").rows.length,32);
  assert.equal(host.last("error"),undefined);
  assert.equal(games.rooms.size,0);
});

for (const rule of ["normal","hunt"]) test(rule+"　招待は開いている部屋への参加だけ。主催を引き継がない",async t=>{
  const {games,join}=setup(t);
  const settings={...mixed,v:7,rule,fill:0};
  const visitor={...settings,t:"visit"};
  for (const pass of ["","    ",null]) {
    assert.equal((await join(pass,"招待",visitor)).last("error").reason,"invalid");
  }
  assert.equal((await join("並木と池","招待",visitor)).last("error").reason,"missing");
  assert.equal(games.rooms.size,0);
  const host=await join("並木と池","主催",settings);
  const guest=await join("並木と池","招待",visitor);
  const next=await join("並木と池","次の主催",settings);
  assert.equal(guest.last("lobby").players[0].id,host.id);
  host.close();
  assert.equal(guest.last("lobby").players[0].id,next.id);
  next.close();
  assert.equal(guest.last("error").reason,"missing");
  assert.equal(games.rooms.size,0);
});

for (const rule of ["normal","grow"]) test(rule+"　鬼15人は16人が集まってから出発する",async t=>{
  const {join}=setup(t);
  const settings={...timed,v:7,rule,level:1,fill:0};
  for (const invalid of [{count:16},{count:6,areaId:"central"},{count:6,fill:2},{count:2.5}]) {
    assert.equal((await join("広い会場","主",{...settings,...invalid})).last("error").reason,"invalid");
  }
  const host=await join("広い会場","主",{...settings,count:15});
  assert.equal(host.last("lobby").minPlayers,16);
  for(let i=1;i<15;i++) await join("広い会場","参加"+i,settings);
  host.say({t:"start"});
  assert.equal(host.last("start"),undefined);
  await join("広い会場","最後",settings);
  host.say({t:"start"});
  assert.equal(new Set(host.last("start").onis).size,15);
});

for (const rule of ["normal","grow"]) test(rule+"　捕獲網は第7版の追跡中の鬼だけ。特別な札は対象外",async t=>{
  const {join,games,tick}=setup(t);
  const pass="クモの網";
  const matches=[];
  for (const v of [6,7]) {
    const settings={...mixed,rule,v,fill:0};
    const oni=await join(pass,"鬼",{...settings,want:true});
    const runner=await join(pass,"逃走者",settings);
    oni.say({t:"start"});
    const room=[...games.rooms].find(r=>r.v===v);
    assert.equal(room.members.length,2);
    assert.deepEqual(oni.last("start").onis,[oni.id]);
    matches.push({oni,runner,room,v});
  }
  const request=(peer,room,pick,dx)=> {
    const {x,y,z}=room.cards[pick];
    peer.move(0,{x:x+dx,y,z,pick,f:0,net:true});
  };
  tick(17999);
  for (const {oni,room} of matches) {
    request(oni,room,0,8);
    assert.equal(oni.last("pick"),undefined);
  }
  tick(1);
  for (const {oni,runner,room,v} of matches) {
    request(runner,room,1,8);
    assert.equal(runner.last("pick"),undefined);
    request(oni,room,0,11);
    assert.equal(oni.last("pick"),undefined);
    request(oni,room,0,8);
    assert.equal(oni.last("pick")?.pick,v===7 ? 0 : undefined);
    room.specialAt=Date.now();
  }
  tick(5000);
  for (const {oni,room} of matches) {
    const pick=room.cards.length-1;
    request(oni,room,pick,8);
    assert.ok(!room.claimed);
    request(oni,room,pick,2);
    assert.equal(oni.last("pick")?.pick,pick);
  }
});

test("第6版は補充人数と強さを検査し、公開設定の変更や旧版への追加指定を断る", async t=>{
  const {join, games}=setup(t);
  for (const fill of [undefined,null,1,-1,7,3.5,"3",{},[4]])
    assert.equal((await join("試験の部屋","甲",{...mixed,fill})).last("error")?.reason,"invalid");
  for (const level of [undefined,null,-1,3,1.1,"1",{},[1]])
    assert.equal((await join("試験の部屋","甲",{...mixed,level})).last("error")?.reason,"invalid");
  for (const override of [{fill:0},{fill:6},{level:2},{v:5},{areaId:"north",duration:180}])
    assert.equal((await join("","甲",{...mixed,...override})).last("error")?.reason,"invalid");
  assert.equal(games.rooms.size,0);
  assert.equal(games.peers.size,0);
});

for (const [areaId,duration,fill,wait] of [["central",120,4,8000],["north",180,6,20000]]) {
  test(areaId+" の公開は1人から待ち始め、出発直前の人数で補う。旧版とは別室",async t=>{
    const {join, games, tick}=setup(t);
    const options={...mixed,areaId,duration,fill};
    const old=await join("","旧",{v:5,areaId,duration});
    const a=await join("","甲",options);
    const lobby=a.last("lobby");
    assert.equal(old.last("lobby").wait,null);
    assert.equal(lobby.minPlayers,1);
    assert.equal(lobby.wait,wait);
    assert.equal(lobby.fill,fill);
    assert.equal(lobby.level,1);
    assert.equal(lobby.oniCount,pickCount("normal",0,fill));
    tick(wait-1);
    assert.equal(a.last("start"),undefined);
    const guest=await join("","乙",options);
    assert.equal(guest.last("lobby").wait,1);
    if (areaId==="central") guest.close();
    tick(1);
    const start=a.last("start");
    assert.equal(start.players.length,fill);
    assert.equal(start.players.filter(p=>p.bot).length,fill-a.last("lobby").players.length);
    assert.equal(start.onis.length,lobby.oniCount);
    assert.ok(start.players.filter(p=>p.bot).every(p=>p.want===false && !p.name.includes("NPC")));
    assert.equal(games.peers.size,areaId==="central"?2:3);
    old.close();
    guest.close();
    a.close();
    assert.equal(games.rooms.size,0);
    assert.equal(games.peers.size,0);
  });
}

test("合言葉では主催者の補充設定を引き継ぐ。鬼2人は計3人から出発し、人だけなら3人待つ", async t=>{
  const {join,games}=setup(t);
  for (const fill of [2,0]) {
    const pass="木の実の丘";
    const host=await join(pass,"主",{...mixed,fill,level:0,count:2});
    const a=await join(pass,"甲",mixed);
    host.close();
    const lobby=a.last("lobby");
    assert.equal(lobby.minPlayers,fill?1:3);
    assert.equal(lobby.fill,fill?3:0);
    assert.equal(lobby.level,0);
    assert.equal(lobby.wait,null);
    const group=[a];
    if (!fill) {
      group.push(await join(pass,"乙",mixed));
      a.say({t:"start"});
      assert.equal(a.last("start"),undefined);
      group.push(await join(pass,"丙",mixed));
    }
    a.say({t:"start",level:2,fill:6});
    const {players,onis,...start}=a.last("start");
    assert.equal(start.fill,lobby.fill);
    assert.equal(start.level,0);
    assert.equal(players.length,3);
    assert.equal(players.filter(p=>p.bot).length,fill?2:0);
    assert.equal(onis.length,2);
    group.forEach(p=>p.close());
    assert.equal(games.rooms.size,0);
  }
});

test("同じ合言葉でも第5版と第6版は別室。増え鬼のおすすめは第6版だけ7人で2人になる",async t=>{
  const {join,games}=setup(t);
  const pass="私たちの森";
  const options={...timed,v:5,rule:"grow"};
  const v6={...options,v:6,fill:6,level:2};
  const old=await join(pass,"旧",options);
  const current=await join(pass,"新",v6);
  assert.equal(games.rooms.size,2);
  assert.equal(old.last("lobby").players.length,1);
  assert.equal(current.last("lobby").players.length,1);
  assert.equal(current.last("lobby").oniCount,1);
  for (let i=0;i<6;i++) {
    await join(pass,"旧"+i,options);
    await join(pass,"新"+i,v6);
  }
  assert.equal(old.last("lobby").oniCount,1);
  assert.equal(current.last("lobby").oniCount,2);
  current.say({t:"start"});
  assert.equal(old.last("start"),undefined);
  old.say({t:"start"});
  assert.equal(current.last("start").onis.length,2);
  assert.equal(old.last("start").onis.length,1);
});

test("最後の人の通信が途絶えたときもNPCを止め、同じ合言葉をすぐ使える",async t=>{
  const {join,games,tick}=setup(t);
  const pass="無人の広場";
  const a=await join(pass,"甲",mixed);
  a.say({t:"start"});
  tick(20000);
  assert.equal(a.last("error")?.reason,"idle");
  assert.equal(games.rooms.size,0);
  assert.equal(games.peers.size,0);
  const b=await join(pass,"乙",mixed);
  assert.equal(b.last("lobby").players.length,1);
  b.close();
  assert.equal(games.rooms.size,0);
});

for (const rule of ["normal","grow","hunt"]) for (const level of [0,1,2]) {
  test(rule+" 強さ"+level+" でNPCが移動・収集・成長する。人が減っても補充せず、最後の人の退出で終了",async t=>{
    const {join,games,tick}=setup(t);
    const pass="森の散歩道";
    const a=await join(pass,"甲",{...mixed,rule,level,fill:6});
    const b=await join(pass,"乙",{...mixed,rule});
    t.mock.method(crypto,"getRandomValues",arr=>arr.fill(12345));
    a.say({t:"start"});
    const [room]=games.rooms;
    assert.equal(room.bots.length,4);
    assert.equal(games.peers.size,2);
    tick(3000);
    assert.equal(b.last("moves"),undefined);
    a.close();
    assert.equal(room.members.length,5);
    for (let i=0;i<120;i++) tick(100);
    assert.equal(b.last("moves").moves.length,4);
    assert.ok(room.bots.every(p=>Math.hypot(p.pos.x-p.spawn.x,p.pos.z-p.spawn.z)>1));
    const rows=games.results(room,"time");
    assert.ok(room.bots.some(p=>p.run.stats.speed>1));
    for (const p of room.bots) assert.equal(rows.find(r=>r.id===p.id).n,p.run.taken.size);
    if (rule==="hunt") assert.ok(b.messages.some(m=>m.t==="pick" && m.id===room.bots[0].id));
    const lastStep=room.lastStep;
    b.close();
    tick(500);
    assert.equal(room.lastStep,lastStep);
    assert.equal(games.rooms.size,0);
    assert.equal(games.peers.size,0);
  });
}

async function zoneMatch(t,rule="normal") {
  const {join,games,tick}=setup(t);
  const options={...mixed,areaId:"campus",rule,fill:0};
  const by=await join("札のまわり","鬼",{...options,want:true});
  const runner=await join("札のまわり","走者",options);
  by.say({t:"start"});
  const [room]=games.rooms;
  const {card}=room.plan[0];
  const move=(p,offset=0,pick)=>p.move(0,{x:card.x+offset,y:card.y,z:card.z,f:0,pick});
  tick(18000);
  return {tick,room,by,runner,move,card};
}

test("予告中は鬼だけが水平距離20mに入っていてもタッチできない。1cm外ならタッチできる",async t=>{
  const {tick,by,runner,move}=await zoneMatch(t);
  move(by,20);
  move(runner,21);
  assert.equal(by.last("tag"),undefined);
  tick(100);
  move(by,20.01);
  move(runner,21);
  assert.equal(by.last("tag")?.target,runner.id);
});

test("2回の位置送信の間に安全地帯を横切ったときも保護する",async t=>{
  const {tick,by,runner,move,card}=await zoneMatch(t);
  const cross=offset=>runner.move(0,{x:card.x+19.9,z:card.z+offset,y:card.y,f:0});
  move(by,21);
  cross(-4);
  tick(200);
  move(by,21);
  cross(4);
  assert.equal(by.last("tag"),undefined);
  tick(200);
  move(by,21);
  move(runner,21);
  assert.equal(by.last("tag"),undefined);
});

test("安全地帯を出てから3秒間は守られる。解除後も保護中のすれ違いでは捕まらない",async t=>{
  const {tick,by,runner,move}=await zoneMatch(t);
  move(by,21);
  move(runner,20);
  tick(200);
  move(runner,22);
  tick(2999);
  move(by,21);
  move(runner,22);
  assert.equal(by.last("tag"),undefined);
  tick(2);
  move(by,21);
  move(runner,28);
  assert.equal(by.last("tag"),undefined);
  tick(100);
  move(by,28);
  move(runner,28);
  assert.equal(by.last("tag")?.target,runner.id);
});

for (const rule of ["normal","grow"]) for (const oniPicks of [true,false]) {
  test(rule+" で"+(oniPicks?"鬼":"逃走者")+"が注目の札を取った時刻から3秒守る",async t=>{
    const {tick,by,runner,move,card}=await zoneMatch(t,rule);
    move(by);
    move(runner);
    tick(5000);
    move(oniPicks?by:runner,0,card.slot);
    move(oniPicks?runner:by);
    assert.equal(by.last("pick")?.id,oniPicks?by.id:runner.id);
    assert.equal(by.last("tag"),undefined);
    tick(2999);
    move(by);
    move(runner);
    assert.equal(by.last("tag"),undefined);
    tick(1);
    move(by);
    move(runner);
    assert.equal(by.last("tag")?.target,runner.id);
    if (rule==="grow") assert.equal(by.last("end")?.reason,"caught");
  });
}

test("鬼の取得と同じ時刻に届いた逃走者の位置も安全地帯に含める",async t=>{
  const {tick,by,runner,move,card}=await zoneMatch(t);
  move(by);
  move(runner,21);
  tick(5000);
  move(by,0,card.slot);
  move(runner);
  assert.equal(by.last("pick")?.id,by.id);
  tick(100);
  move(by);
  move(runner);
  assert.equal(by.last("tag"),undefined);
});

test("札の期限切れ後、移動が遅れて届いても期限から3秒で保護が切れる",async t=>{
  const {tick,by,runner,move,room}=await zoneMatch(t);
  move(by);
  move(runner);
  for (const duration of [10000,10000,10000,4999]) {
    tick(duration);
    move(by);
    move(runner);
  }
  assert.equal(by.last("tag"),undefined);
  tick(3000);
  move(by);
  move(runner);
  assert.equal(by.last("tag"),undefined);
  assert.equal(room.members[1].safeUntil,(Date.now()+1)/1000);
  tick(1);
  move(by);
  move(runner);
  assert.equal(by.last("tag")?.target,runner.id);
});

test("公開は会場別の時間に固定。旧版や範囲外の時間を混ぜない", async t => {
  const {join,games,tick}=setup(t);
  for (const duration of [undefined,null,"60",59,900.01,901,60.5,{},[180]]) {
    const p = await join("雪の小道","甲",{...timed,duration});
    assert.equal(p.last("error")?.reason,"invalid");
  }
  assert.equal((await join("","甲",{...timed,duration:60})).last("error")?.reason,"invalid");
  assert.equal((await join("","甲",{...north,duration:180})).last("error")?.reason,"invalid");
  const old=await join("","旧",north);
  const a=await join("","甲",timed), b=await join("","乙",timed);
  assert.equal(games.rooms.size,2);
  assert.equal(old.last("lobby").wait,null);
  assert.equal(a.last("lobby").duration,180);
  tick(20000);
  const {prep,gather,chase,duration}=b.last("start");
  assert.deepEqual([prep,gather,chase,duration],[3000,15000,165000,180]);
});

for (const [rule,duration] of [["normal",60],["grow",97],["hunt",900]]) {
  test(rule+" の制限時間を主催者の交代後も引き継ぎ、準備と分けて計る",async t=>{
    const {join,games,tick}=setup(t);
    const host=await join("白樺並木","主催者",{...timed,rule,duration});
    const group=[await join("白樺並木","甲",{...timed,rule,areaId:"central"}),await join("白樺並木","乙",{...timed,rule})];
    host.close();
    const [a,b]=group;
    assert.equal(a.last("lobby").duration,duration);
    a.say({t:"start",duration:1});
    const m=b.last("start");
    assert.equal(m.duration,duration);
    assert.equal(m.gather,rule==="hunt"?duration*1000:15000);
    assert.equal(m.gather+m.chase,duration*1000);
    const room=[...games.rooms][0];
    const ms=m.prep+duration*1000;
    for (let at=10000;at<ms;at+=10000) {
      tick(10000);
      group.forEach((p,i)=>p.move(0,{...room.area.spawns[i],f:0}));
    }
    tick((ms-1)%10000);
    assert.equal(a.last("end"),undefined);
    tick(1);
    assert.equal(a.last("end")?.reason,"time");
    assert.deepEqual(a.last("end"),b.last("end"));
  });
}

test("通常戦で6秒と8mを両方満たすまでタッチを返せない", async t=>{
  const {join,games,tick}=setup(t);
  const a=await join("牧場の朝","甲",{...timed,want:true}), b=await join("牧場の朝","乙",timed);
  a.say({t:"start"});
  const [room]=games.rooms;
  const base=room.area.spawns[0];
  const pair=(delay,d=0)=>{
    tick(delay);
    a.move(0,base);
    b.move(0,{...base,x:base.x+d});
  };
  pair(18000);
  assert.equal(a.last("tag")?.by,a.id);
  pair(3000);
  pair(3000);
  pair(500,7.99);
  pair(500);
  assert.equal(a.last("tag").by,a.id);
  assert.ok(!b.last("separated"));
  pair(500,8);
  assert.equal(b.last("separated")?.id,a.id);
  assert.ok(!a.last("separated"));
  assert.equal(a.last("tag").by,a.id);
  pair(500);
  assert.equal(a.last("tag").by,b.id);
  pair(500,10);
  assert.equal(a.last("separated")?.id,b.id);
  pair(500);
  pair(4999);
  assert.equal(a.last("tag").by,b.id);
  pair(1);
  assert.equal(a.last("tag").by,a.id);
});

test("同じ速さで走る相手との送信がずれても、離れたことにはしない",async t=>{
  const {join,games,tick}=setup(t);
  const a=await join("夕方の畑","甲",{...timed,want:true}), b=await join("夕方の畑","乙",timed);
  a.say({t:"start"});
  const [room]=games.rooms;
  const base=room.area.spawns[0];
  tick(18000);
  a.move(0,base); b.move(0,base);
  tick(200);
  a.move(0,{...base,x:base.x+10});
  b.move(0,{...base,x:base.x+10});
  tick(6000);
  a.move(0,base); b.move(0,base);
  assert.equal(a.last("tag").by,a.id);
  assert.equal(room.members[1].returnLock.separated,false);
  assert.ok(!b.last("separated"));
});

for (const rule of ["normal","hunt"]) test(rule+" 第7版のワシは着地後30秒まで再使用できない",async t=>{
  const {join,games,tick}=setup(t);
  const options={...timed,v:7,fill:0,level:1,rule};
  const a=await join("朝雲ひかる","甲",options), b=await join("朝雲ひかる","乙",options);
  a.say({t:"start"});
  const [room]=games.rooms;
  tick(18000);
  const pos=room.area.spawns[0];
  const ride=f=>{
    b.move(0,{...room.area.spawns[1],f:0});
    a.move(0,{...pos,f});
  };
  ride(1);
  assert.equal(b.last("move").f,1);
  tick(500);
  ride(0);
  tick(15000);
  ride(1);
  assert.equal(b.last("move").f,0);
  tick(14999);
  ride(2);
  assert.equal(b.last("move").f,0);
  tick(1);
  ride(2);
  assert.equal(b.last("move").f,2);
});

test("旧版のワシの種類・会場・時間を検査。空中は札もタッチも無効、8秒で降りて18秒待つ",async t=>{
  const {join,games,tick}=setup(t);
  const a=await join("夕焼け雲","甲",timed), b=await join("夕焼け雲","乙",timed);
  a.say({t:"start"});
  const [room]=games.rooms;
  tick(18000);
  const pos={...room.cards[0],pick:0};
  for (const f of [null,true,3,-1,1.2,"1",{}]) a.move(0,{...pos,f});
  assert.equal(b.last("move"),undefined);
  a.move(0,{...pos,f:1});
  b.move(0,{...pos,f:0});
  assert.equal(b.last("move").f,1);
  assert.equal(a.last("pick"),undefined);
  assert.equal(a.last("tag"),undefined);
  tick(7999);
  a.move(0,{...pos,f:2});
  assert.equal(b.last("move").f,1);
  tick(1);
  a.move(0,{...pos,f:1});
  assert.equal(b.last("move").f,0);
  assert.equal(a.last("pick"),undefined);
  a.move(0,{...pos,f:0}); b.move(0,{...pos,f:0});
  assert.equal(a.last("pick").pick,0);
  assert.ok(a.last("tag"));
  tick(17999);
  a.move(0,{...pos,f:2}); b.move(0,{...pos,f:0});
  assert.equal(b.last("move").f,0);
  tick(1);
  a.move(0,{...pos,f:2});
  assert.equal(b.last("move").f,2);
  tick(100);
  a.move(0,{...pos,f:0}); a.move(0,{...pos,f:1});
  assert.equal(b.last("move").f,0);
  const central={...timed,areaId:"central",duration:120};
  const c=await join("","丙",central),d=await join("","丁",central);
  tick(11000);
  c.move(0,{...[...games.rooms].find(r=>r.areaId==="central").area.spawns[0],f:1});
  assert.equal(d.last("move"),undefined);
});

test("会場別の公開募集。旧版と混ざらず、中央館の定員は6人、ほかは20秒待つ", async t => {
  const { games, join, tick } = setup(t);
  for (const areaId of [undefined, null, ["north"], "constructor", "__proto__", {}, 1, "east"]) {
    assert.equal((await join("", "試験", { v:3, areaId })).last("error")?.reason, "invalid");
  }
  assert.equal((await join("", "旧版", { areaId:"north" })).last("error")?.reason, "invalid");
  const a = await join("", "北1", north), b = await join("", "北2", north);
  const old = await join(), other = await join("", "南西", { v:3, areaId:"southwest" });
  const central = [];
  for (let i=0; i<7; i++) central.push(await join("", "中央", { v:3, areaId:"central" }));
  assert.equal(games.rooms.size, 5);
  assert.equal(central[0].last("lobby").players.length, 6);
  for (const p of [old, other, central[6]]) assert.equal(p.last("lobby").wait, null);
  assert.equal(a.last("lobby").wait, 20000);
  a.say({ t:"start" });
  tick(8000);
  assert.equal(a.last("start"), undefined);
  assert.equal(central[0].last("start").areaId, "central");
  tick(12000);
  assert.equal(a.last("start").areaId, "north");
  assert.equal(b.last("start").players.length, 2);
});

test("合言葉で会場と設定を統一。新しい主催者が人数を確認して出発し、無操作の部屋は解散", async t => {
  const { games, join, tick } = setup(t);
  const key = "北の牧場";
  const a = await join(key, "先頭", { ...north, rule:"grow", count:2 });
  const b = await join(key, "次", { v:3, areaId:"central" });
  a.say({t:"start"});
  assert.equal(a.last("start"), undefined);
  const c = await join(key, "友人", north);
  b.say({t:"start"});
  tick(21000);
  assert.equal(c.last("start"), undefined);
  assert.equal(c.last("lobby").wait, null);
  a.close();
  b.say({t:"start"});
  assert.equal(b.last("start"), undefined);
  const d = await join(key, "友人", north);
  assert.equal(d.last("lobby").players[0].id, b.id);
  b.say({t:"start"});
  const m = c.last("start");
  assert.deepEqual([m.areaId, m.rule, m.onis.length], ["north","grow",2]);
  b.say({t:"start"});
  assert.equal(b.messages.filter(m=>m.t==="start").length, 1);
  assert.equal((await join(key, "遅刻", north)).last("error").reason, "busy");
  const idle = await join("無人駅前", "先頭", north);
  await join("無人駅前","次",north);
  tick(300000);
  assert.equal(idle.last("error").reason, "timeout");
  assert.equal(games.rooms.size, 0);
});

test("新しい鬼ごっこは最初の移動も出発地点から検査し、会場の外では札を取れない", async t => {
  const { games, join, tick } = setup(t);
  const a = await join("", "北1", north), b = await join("", "北2", north);
  tick(20000);
  const { area } = [...games.rooms][0], {x,y,z} = area.spawns[0];
  a.move(0, {x,y,z});
  assert.equal(b.last("move"), undefined);
  tick(3000);
  a.move(0, {x:x+24,y,z,pick:0});
  assert.equal(b.last("move"), undefined);
  a.move(0, {x,y,z});
  const first = b.last("move");
  assert.equal(first.x, x);
  tick(16000);
  a.move(0,{x:area.x+area.radius+3,y,z:area.z,pick:0});
  assert.equal(b.last("move"), first);
  assert.equal(a.last("pick"), undefined);
});

// 実際の端末側の処理と中継をつなぎ、分割した通知の復元と1通の上限を両方向で確かめる。
for (const rule of ["normal","grow","hunt"])
for (const v of [3,4,5,6,rule==="hunt" ? 7 : 8])
for (const size of v===8 ? [16,32] : [16])
test(rule+" 第"+v+"版の"+size+"人戦で全員に同じ名簿・移動・順位が届く", async t => {
  const areaId=size===32 ? "campus" : "north";
  const { games, Peer, join, tick } = setup(t);
  const original = globalThis.WebSocket;
  globalThis.location = {hostname:"localhost"};
  let socket;
  const failures = [], sizes = [];
  globalThis.WebSocket = class {
    readyState = 1;
    bufferedAmount = 0;
    constructor() {
      socket = this;
      this.remote = new Peer();
      this.remote.send = data => {
        sizes.push(Buffer.byteLength(data));
        this.onmessage?.({data});
      };
    }
    send(data) { sizes.push(Buffer.byteLength(data)); this.remote.raw(data); }
    close() { this.remote.close(); }
  };
  t.after(() => { globalThis.WebSocket = original; delete globalThis.location; });
  const clients = [], pass = "北の野鳥";
  for (let i=0; i<size; i++) {
    const messages = [];
    const connection = connectRoom({relay:"ws://localhost/ws", rule, areaId:i?"central":areaId,duration:v>=4?(i?60:120):undefined, prizes:v>=5,
      ...(v>=6 ? {fill:6,level:1,oniPowers:v>=7} : {}),
      pass, count:0, want:false, name:"鳥".repeat(16), fail:e=>failures.push(e), onMessage:m=>messages.push(m)});
    socket.onopen();
    await Promise.resolve();
    clients.push({connection, messages, last:type=>messages.findLast(m=>m.t===type)});
  }
  assert.deepEqual(failures, []);
  const {players} = clients[0].last("lobby");
  assert.equal(players.length, size);
  assert.equal((await join(pass,"遅刻",{...(v>=6 ? mixed : v>=4 ? timed : north),v,rule,areaId})).last("error").reason, "full");
  clients[0].connection.start();
  const [room] = games.rooms;
  for (const [i,c] of clients.entries()) {
    const m = c.last("start");
    assert.equal(m.v, v);
    assert.deepEqual(m.players, players);
    assert.equal(m.self, players[i].id);
    assert.equal(m.areaId, areaId);
    if (v>=4) assert.equal(m.duration,120);
    assert.equal(m.onis.length, rule==="hunt" ? 0 : v>=6 ? pickCount(rule,0,size,v) : rule==="normal" ? 4 : 1);
  }
  tick(3000);
  const move = () => clients.forEach((c,i) => c.connection.move({...room.area.spawns[i],h:0,f:v>=4?i%3:undefined}));
  move();
  move();
  tick(99);
  assert.ok(!clients[0].last("move"));
  tick(1);
  for (const c of clients) {
    const moves = c.messages.filter(m=>m.t==="move");
    assert.equal(moves.length, size-1);
    assert.ok(moves.every(m=>m.id!==c.last("start").self));
    for (const m of moves) {
      const index = players.findIndex(p=>p.id===m.id);
      if (v>=4) assert.equal(m.f,index%3);
      const pos = room.area.spawns[index];
      assert.ok(Math.hypot(m.x-pos.x,m.y-pos.y,m.z-pos.z) < .01);
    }
  }
  for (let i=0; i<12; i++) { move(); tick(10000); }
  assert.ok(Math.max(...sizes) <= 1024);
  assert.deepEqual(failures, []);
  const end = clients[0].last("end");
  assert.equal(end.reason, "time");
  assert.equal(end.rows.length, size);
  for (const c of clients) assert.deepEqual(c.last("end"),end);
  assert.equal(games.rooms.size, 0);
  assert.equal(games.peers.size, 0);
});

for (const v of [5,7]) for (const rule of ["normal","grow","hunt"]) test(rule+" 第"+v+"版は解禁後に注目の札を1人だけが取り、引き寄せも全員に同時に届く",async t=>{
  const {join,games,tick}=setup(t);
  const options={v,rule,areaId:"campus",duration:120,...(v===7 ? {fill:0,level:1} : {})};
  const limit=v===7 ? 5 : 3;
  const clients=[];
  for (let i=0;i<6;i++) clients.push(await join("高い木の上","参加者"+i,options));
  const [a,b,c]=clients;
  a.say({t:"start"});
  const [room]=games.rooms;
  const m=a.last("start");
  const hunt=rule==="hunt" && makeHunt(m.seed,m.areaId);
  const cards=hunt ? hunt.cards : arenaSlots(m.seed,m.areaId,m.v);
  const plan=planPrizes({...m,cards});
  const target=prizeNow(plan,20000).card;
  const go=(p,card=target,props={})=>{
    const {x,y,z,slot}=card;
    p.move(0,{x,y,z,pick:slot,f:0,...props});
  };
  // 先取りを試す。途中で速度の制限を超えないよう、全員が一度同じ地点に集まる。
  tick(m.prep+12000);
  clients.forEach((p,i)=>i<3 ? go(p) : p.move(0,room.area.spawns[i]));
  assert.equal(a.last("pick"),undefined);
  tick(7999);
  go(b);
  assert.equal(b.last("pick"),undefined);
  tick(1);
  go(a,target,{f:2});
  go(b,target,{extra:[0],effect:"wind"});
  go(b,target,{prizePoints:900});
  go(c,target,{y:target.y+4.51});
  assert.equal(c.last("pick"),undefined);
  // その日の観察記録に左右されないよう、上限を超える数の通常札を足元へ寄せる。
  const nearby=room.cards.filter(k=>!k.prize && !k.special && (!hunt || k.active)).slice(0,6);
  for(const k of nearby) Object.assign(k,{x:target.x,y:target.y,z:target.z});
  t.mock.method(crypto,"getRandomValues",arr=>arr.fill(0));
  go(b);
  go(c);
  go(b);
  const event=b.last("pick");
  assert.equal(event.id,b.id);
  assert.equal(event.effect,"magnet");
  assert.equal(event.extra.length,limit);
  assert.ok(event.extra.every(slot=>!cards[slot].prize && !cards[slot].special));
  for (const p of clients) assert.deepEqual(p.messages.filter(x=>x.t==="pick"),[event]);
  const row=games.results(room,"time").find(r=>r.id===b.id);
  assert.equal(row.prizePoints,hunt ? 12 : 30);
  assert.equal(row.n,limit+1);
  if (hunt) {
    const score=newHuntScore();
    for (const pick of [event.pick,...event.extra]) assert.ok(takeHunt(hunt,score,pick));
    assert.equal(score.points,row.points);
    assert.deepEqual(room.cards.map(k=>k.active),cards.map(k=>k.active));
  }
  b.close();
  go(c);
  assert.deepEqual(c.messages.filter(m=>m.t==="pick"),[event]);
});

test("期限切れの注目札、次の予告中の札、全域で廃止した特別な札は取れない",async t=>{
  const {join,games,tick}=setup(t);
  const options={v:5,rule:"normal",areaId:"campus",duration:120};
  const a=await join("観察の森","甲",options), b=await join("観察の森","乙",options);
  a.say({t:"start"});
  const [room]=games.rooms;
  const [first,next]=room.plan;
  const p=room.members[0];
  tick(3000);
  for (let i=0;i<6;i++) {
    tick(10000);
    a.move(0,room.area.spawns[0]);
    b.move(0,room.area.spawns[1]);
  }
  for (const card of [first.card,next.card,room.cards.at(-1)]) {
    // 置いた地点を中継が受理したことも確かめ、距離で拒まれた場合と区別する。
    p.pos={x:card.x,y:card.y,z:card.z,at:Date.now()};
    a.move(0,{x:card.x,y:card.y,z:card.z,pick:card.slot,f:0});
    assert.equal(b.last("move").x,card.x);
    assert.equal(a.last("pick"),undefined);
  }
});

test("全員に注目札の加点がある15分の試合で、6人分ずつ全員の順位が届く",async t=>{
  const {join,games}=setup(t);
  const players=[];
  for(let i=0;i<12;i++) players.push(await join("雪の校庭","甲",{v:5,areaId:"campus",duration:900}));
  players[0].say({t:"start"});
  const [room]=games.rooms;
  for (const p of room.members) {
    p.catches=295;
    p.prizePoints=600;
    p.taken=new Set(room.cards.keys());
    p.species=new Set(room.cards.map(c=>c.species));
  }
  games.finish(room,"time");
  for(const p of players) {
    assert.equal(p.last("error"),undefined);
    assert.equal(p.last("part").of,"end");
    const rows=p.last("part").items.concat(p.last("end").rows);
    assert.equal(rows.length,12);
    assert.ok(rows.every(r=>r.prizePoints===600));
  }
});

test("第5版で範囲外・重複・不明な取得通知や不正な加点を拒む",t=>{
  const previous=globalThis.WebSocket;
  let socket;
  globalThis.location={hostname:"localhost"};
  globalThis.WebSocket=class {
    constructor() { socket=this; }
    send() {}
    close() {}
  };
  t.after(()=>{ globalThis.WebSocket=previous; delete globalThis.location; });
  const players=[{id:"0",name:"甲"},{id:"1",name:"乙"}];
  const start={v:5,t:"start",areaId:"campus",seed:10,cardCount:20,duration:300,players,rule:"normal",self:"0",onis:["1"],prep:3000,gather:15000,chase:285000};
  const pick={t:"pick",id:"0",pick:2,effect:"magnet",extra:[1,3]};
  for (const packet of [
    {...start,seed:0},{...start,cardCount:1e9},
    {...pick,pick:-1},{...pick,id:"2"},{...pick,effect:"unknown"},{...pick,effect:undefined},{...pick,effect:"wind"},
    ...[undefined,[],{},[1,1],[2],[1,3,4,5],[20],[.5]].map(extra=>({...pick,extra})),
    {t:"end",rows:[{id:"0",points:40,prizePoints:31},{id:"1",points:0}]},
  ]) {
    const errors=[], received=[];
    connectRoom({relay:"ws://localhost/ws",prizes:true,areaId:"campus",duration:300,rule:"normal",pass:"",name:"甲",count:0,want:true,
      fail:e=>errors.push(e),onMessage:m=>received.push(m)});
    socket.onopen();
    if (packet.t!=="start") socket.onmessage({data:JSON.stringify(start)});
    socket.onmessage({data:JSON.stringify(packet)});
    assert.equal(errors.length,1);
    assert.equal(received.length,packet.t==="start"?0:1);
  }
});

test("募集は2人から。途中参加で延長せず、1人に戻れば待ち直す", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  assert.equal(a.last("lobby").wait, 8000);
  tick(3000);
  const c = await join();
  assert.equal(c.last("lobby").wait, 5000);
  c.close(); b.close();
  assert.equal(a.last("lobby").wait, null);
  tick(6000);
  assert.equal(a.last("start"), undefined);
  const d = await join();
  tick(7999);
  assert.equal(a.last("start"), undefined);
  tick(1);
  assert.equal(a.last("start").seed, d.last("start").seed);
  assert.equal(d.last("start").players.length, 2);
});

test("6人を超えた公開募集は別室。同じ合言葉の満員時は新しい部屋を作らない", async t => {
  const { games, join, tick } = setup(t);
  const first = await join();
  for (let i = 0; i < 5; i++) await join();
  assert.equal(first.last("lobby").players.length, 6);
  assert.equal((await join()).last("lobby").wait, null);
  const p = await join("  すずめの羽  ");
  for (let i = 0; i < 5; i++) await join("すす\u3099めの羽");
  assert.equal(p.last("lobby").players.length, 6);
  assert.equal((await join("すずめの羽")).last("error").reason, "full");
  tick(8000);
  assert.equal((await join("すずめの羽")).last("error").reason, "busy");
  assert.equal(games.rooms.size, 3);
  assert.ok(!JSON.stringify(p.messages).includes("すずめの羽"));
});

test("不正な合言葉、バイト数超過、未入室のままの接続を残さない", async t => {
  const { games, Peer, join, tick } = setup(t);
  for (const pass of [null, {}, 1234, "   ", "abc", "a".repeat(21), "abcd\u0000"]) {
    assert.equal((await join(pass)).last("error").reason, "invalid");
  }
  const p = new Peer();
  p.say({ t: "join", name: "あ".repeat(340), pass: "" });
  assert.equal(p.last("error").reason, "invalid");
  const q = new Peer();
  tick(10000);
  assert.equal(q.last("error").reason, "timeout");
  const alone = await join();
  tick(300000);
  assert.equal(alone.last("error").reason, "timeout");
  assert.equal(games.peers.size, 0);
  assert.equal(games.rooms.size, 0);
});

test("全室合計で60人まで。空いた枠には別の参加者が入れる", async t => {
  const { join, games } = setup(t);
  const people = [];
  for (let i = 0; i < 60; i++) people.push(await join());
  assert.equal(games.rooms.size, 10);
  assert.equal((await join()).last("error").reason, "full");
  people[0].close();
  const extra = await join();
  assert.equal(extra.last("lobby").players.length, 6);
  assert.equal(games.peers.size, 60);
});

test("隠密の合図を続けて送っても効果時間は延びない", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  tick(8000);
  a.move(0, { h: 1 });
  assert.equal(b.last("move").h, 1);
  tick(6501);
  a.move(0, { h: 1 });
  assert.equal(b.last("move").h, 0);
  a.move(0, { h: 0 }); a.move(0, { h: 1 });
  assert.equal(b.last("move").h, 0);
  tick(6500);
  a.move(0, { h: 1 });
  assert.equal(b.last("move").h, 1);
});

test("送り主と役割は中継が決める。範囲外・瞬間移動・連投を転送しない", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  tick(8000);
  a.say({ t: "tag", it: b.id }); a.say({ t: "end" });
  a.move(0, { id: b.id, n: 500, points: 1000, secret: "転送しない" });
  const msg = b.last("move");
  assert.equal(msg.id, a.id);
  assert.ok(!("secret" in msg || "n" in msg || "points" in msg));
  for (const options of [{ x: null }, { x: 0 }, { z: "108" }, { y: 2000 }, { pick: -1 }, { pick: 1000 },
    { pick: 0.1 }, { pick: null }, { pick: [0] }, { pick: "0" }, { h: true }]) a.move(0, options);
  a.move(110);
  assert.equal(b.last("move"), msg);
  assert.ok(!b.last("tag") && !b.last("end"));
  tick(1000);
  const before = b.messages.length;
  for (let i = 0; i < 36; i++) a.move();
  assert.equal(b.messages.length - before, 20);
  tick(20000);
  assert.equal(a.last("error")?.reason || b.last("error")?.reason, "idle");
});

test("収集中・高さが異なる間・交代直後はタッチしない。鬼の退出で別の鬼を選ぶ", async t => {
  const { join, tick, games } = setup(t);
  const players = [await join(), await join(), await join()];
  tick(8000);
  const old = players.find(p => p.last("start").onis.includes(p.id));
  const [next, other] = players.filter(p => p !== old);
  tick(17999);
  old.move(); next.move(); other.move(80);
  assert.equal(old.last("tag"), undefined);
  tick(1);
  next.move(0, { y: 45 });
  assert.equal(old.last("tag"), undefined);
  tick(100);
  next.move(2); old.move();
  assert.deepEqual(old.last("tag").onis, [next.id]);
  tick(2999); old.move(); next.move();
  assert.deepEqual(old.last("tag").onis, [next.id]);
  tick(1); next.move(); old.move();
  assert.deepEqual(old.last("tag").onis, [old.id]);
  old.close();
  assert.ok([next.id, other.id].includes(next.last("tag").onis[0]));
  assert.equal(next.last("tag").by, null);
  assert.equal(next.last("left").id, old.id);
  other.close();
  assert.equal(next.last("end").reason, "alone");
  assert.equal(games.peers.size, 0);
});

test("高速移動で位置の送信と送信の間にすれ違った場合もタッチできる", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  tick(8000); tick(18000);
  a.move(-4); b.move(0); tick(125);
  a.move(4); b.move(0);
  assert.ok(a.last("tag"));
});

test("等速で追うときは相手の一つ前の位置に着いてもタッチにならない", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  tick(8000); tick(18000);
  a.move(-5); b.move(0); tick(125);
  a.move(0); b.move(5); tick(125);
  a.move(5); b.move(10);
  assert.equal(a.last("tag"), undefined);
});

test("収集時間は逃げた時間に含めない。最初の鬼には10点を付け、端末が指定した得点や枚数を使わない", async t => {
  const { join, tick, games } = setup(t);
  const group = [await join(), await join(), await join()];
  tick(8000);
  const [it] = group[0].last("start").onis;
  for (let second = 0; second < 123; second++) {
    group.forEach((p, i) => p.move(10 * i, { n: i, points: 1000 }));
    tick(1000);
  }
  const { rows, reason } = group[0].last("end");
  assert.equal(reason, "time");
  assert.deepEqual(rows.map(r => r.ms), [105000, 105000, 0]);
  assert.equal(rows[2].id, it);
  assert.deepEqual(rows.map(r => r.points), [105, 105, 10]);
  assert.ok(rows.every(r => r.n === 0));
  assert.equal(games.rooms.size, 0);
  assert.equal(games.peers.size, 0);
});

test("古い接続や不正なルール・人数・鬼希望は部屋に入れない", async t => {
  const { join, games } = setup(t);
  assert.equal((await join("", "旧版", { v: undefined })).last("error").reason, "update");
  for (const options of [{ rule: "other" }, { rule: [] }, { want: 1 }, { want: null }, { count: -1 },
    { count: 3 }, { count: "2" }, { count: 0.5 }, { count: 2 }]) {
    assert.equal((await join("", "ゲスト", options)).last("error").reason, "invalid");
  }
  assert.equal(games.peers.size, 0);
  assert.equal(games.rooms.size, 0);
});

test("公開はルールごとの募集。通常戦の鬼は4人で1人、5人で2人、増え鬼は6人でも1人", async t => {
  const { join, games, tick } = setup(t);
  const normal = [], grow = [];
  for (let i = 0; i < 6; i++) {
    normal.push(await join("", "あ".repeat(16), { want: i < 2 }));
    grow.push(await join("", "い".repeat(16), { rule: "grow", want: i === 4 }));
    assert.equal(normal[0].last("lobby").oniCount, i >= 4 ? 2 : 1);
    assert.equal(grow[0].last("lobby").oniCount, 1);
  }
  assert.equal(games.rooms.size, 2);
  tick(8000);
  assert.deepEqual(normal[0].last("start").onis.sort(), [normal[0].id, normal[1].id].sort());
  assert.deepEqual(grow[0].last("start").onis, [grow[4].id]);
  assert.equal(grow[0].last("start").players[4].want, true);
  assert.equal(normal[0].last("start").v, 2);
  normal[5].close();
  normal[4].close();
  assert.equal(normal[0].last("tag").initial.length, 1);
  assert.deepEqual(normal[0].last("tag").initial, normal[0].last("tag").onis);
  for (let i = 0; i < 123; i++) {
    grow.forEach((p, j) => p.move(j * 10));
    tick(1000);
  }
  assert.equal(grow[0].last("end").reason, "time");
  assert.equal(grow[0].last("end").rows.filter(r => !r.it).length, 5);
});

test("合言葉の部屋は最初の設定を使う。鬼2人なら3人目を待ち、欠員が出たら待ち直す", async t => {
  const { join, tick } = setup(t);
  const pass = "学校の花";
  const a = await join(pass, "主", { rule: "grow", count: 2 });
  const b = await join(pass);
  const room = b.last("lobby");
  assert.deepEqual([room.rule, room.count, room.minPlayers, room.wait], ["grow", 2, 3, null]);
  tick(9000);
  const c = await join(pass);
  tick(4000);
  a.close();
  assert.equal(b.last("lobby").wait, null);
  tick(8000);
  assert.equal(c.last("start"), undefined);
  const d = await join(pass);
  assert.equal(d.last("lobby").wait, 8000);
  tick(8000);
  assert.equal(c.last("start").rule, "grow");
  assert.equal(c.last("start").onis.length, 2);
});

test("争奪戦は公開でも合言葉が同じでも鬼ごっこと別室。鬼の指定や1024バイトを超える通信は拒む", async t => {
  const { games, join, tick } = setup(t);
  const pass = "冬の牧場", hunt = { rule: "hunt" };
  for (const options of [{ count: 1 }, { count: 2 }, { want: true }]) {
    const p = await join(pass, "誤指定", { ...hunt, ...options });
    assert.equal(p.last("error").reason, "invalid");
  }
  const a = await join(pass), b = await join();
  const c = await join(pass, "争奪戦", hunt), d = await join("", "争奪戦", hunt);
  assert.equal(games.rooms.size, 4);
  assert.ok([a, b, c, d].every(p => p.last("lobby").wait === null));
  await join(pass, "参加者", hunt);
  assert.equal(c.last("lobby").oniCount, 0);
  assert.equal(c.last("lobby").wait, 8000);
  assert.equal(a.last("lobby").wait, null);
  const raw = JSON.stringify({ t: "move", pad: "あ".repeat(320) });
  const limit = raw + " ".repeat(1024 - Buffer.byteLength(raw));
  d.raw(limit);
  assert.equal(d.last("error"), undefined);
  d.raw(limit + " ");
  assert.equal(d.last("error").reason, "invalid");
  tick(8000);
  assert.equal(c.last("start").rule, "hunt");
  assert.deepEqual(c.last("start").onis, []);
  assert.ok(!JSON.stringify(c.messages).includes(pass));
  assert.equal((await join(pass, "途中参加", hunt)).last("error").reason, "busy");
  assert.equal((await join(pass)).last("lobby").wait, 8000);
});

test("争奪戦の入室時は鬼の希望を送らない。鬼なしで始め、別のルールや大きすぎる通知は断る", t => {
  const previous = globalThis.WebSocket;
  let socket;
  globalThis.location = { hostname: "localhost" };
  globalThis.WebSocket = class {
    constructor() { socket = this; }
    send(data) { this.join = JSON.parse(data); }
    close() {}
  };
  t.after(() => { globalThis.WebSocket = previous; delete globalThis.location; });
  const players = [{ id: "1", name: "甲" }, { id: "2", name: "乙" }];
  const start = { t: "start", rule: "hunt", v: 2, deck: HUNT_EDITION, self: "1", players, onis: [] };
  for (const msg of [start, { ...start, deck: undefined }, { ...start, deck: "former" }, { ...start, onis: ["2"] }, { ...start, rule: "grow", onis: ["1"] },
    { ...start, pad: "あ".repeat(310) }]) {
    let received, error;
    const connection = connectRoom({ relay: "ws://localhost/ws", rule: "hunt", count: 1, want: true,
      name: "甲", pass: "", onMessage: m => { received = m; }, fail: e => { error = e; } });
    socket.onopen();
    assert.deepEqual(socket.join, { t: "join", v: huntVersion(2), rule: "hunt", count: 0, want: false, name: "甲", pass: "" });
    socket.onmessage({ data: JSON.stringify(msg) });
    assert.equal(!!error, msg !== start);
    assert.deepEqual(received, msg === start ? start : undefined);
    connection.close();
  }
});

test("会場や版が違う名簿、重複や欠落がある分割通知を画面に渡さない", t => {
  const original = globalThis.WebSocket;
  let socket;
  globalThis.location = {hostname:"localhost"};
  globalThis.WebSocket = class {
    constructor() { socket=this; }
    send() {}
    close() {}
  };
  t.after(() => { globalThis.WebSocket=original; delete globalThis.location; });
  const players = Array.from({length:6},(_,i)=>({id:String(i),name:"北"}));
  const part = {t:"part", of:"lobby", offset:0, items:players};
  const lobby = {t:"lobby",...north,rule:"normal",self:"0",players};
  for (const messages of [
    [{...lobby,areaId:"campus"}], [{...lobby,v:2}], [{...lobby,offset:6}],
    [part,part], [part,{...lobby,offset:6}], [part,{...lobby,offset:12}],
    [part,{...lobby,t:"start",offset:6}], [part,{...part,offset:6},{...part,offset:12}],
    [{t:"moves",moves:[["1",0,0,0,0,0]]}],
  ]) {
    const results = [], errors = [];
    connectRoom({relay:"ws://localhost/ws", areaId:"north", rule:"normal", pass:"", name:"北", count:0, want:false,
      fail:e=>errors.push(e), onMessage:m=>results.push(m)});
    socket.onopen();
    for (const message of messages) socket.onmessage({data:JSON.stringify(message)});
    assert.equal(errors.length,1);
    assert.deepEqual(results,[]);
  }
});

test("第4版の端末で長すぎる時計、整合しない出発通知や異常な飛行情報を断る", t => {
  const previous=globalThis.WebSocket;
  let socket;
  globalThis.location={hostname:"localhost"};
  globalThis.WebSocket=class {
    constructor() { socket=this; }
    send() {}
    close() {}
  };
  t.after(()=>{ globalThis.WebSocket=previous; delete globalThis.location; });
  const players=[{id:"0",name:"甲"},{id:"1",name:"乙"}];
  const start={...timed,t:"start",players,rule:"normal",self:"0",onis:["1"],prep:3000,gather:15000,chase:165000};
  const move={t:"move",id:"1",x:0,y:1,z:0,yaw:0,h:0,f:1};
  for (const packet of [{...start,duration:901},{...start,chase:165001},{...start,duration:60,chase:45000},
    {...move,f:"1"},{...move,y:500},{...move,x:99999},{t:"moves",moves:[["1",0,0,0,0,0,3]]}]) {
    const errors=[], received=[];
    connectRoom({relay:"ws://localhost/ws", ...timed,rule:"normal",pass:"",name:"甲",count:0,want:true,
      fail:e=>errors.push(e),onMessage:m=>received.push(m)});
    socket.onopen();
    if (packet.t!=="start") socket.onmessage({data:JSON.stringify(start)});
    socket.onmessage({data:JSON.stringify(packet)});
    assert.equal(errors.length,1);
    assert.equal(received.length,packet.t==="start"?0:1);
  }
});

test("争奪戦は6人で同じ札を取っても先着1人だけ。補充と得点を再現し、120秒で終了する", async t => {
  const { join, games, tick } = setup(t);
  const group = [];
  for (let i = 0; i < 6; i++) group.push(await join("", "い".repeat(16), { rule: "hunt" }));
  tick(8000);
  const [a, b] = group;
  const start = a.last("start");
  assert.deepEqual([start.prep, start.gather, start.chase, start.onis], [3000, 120000, 0, []]);
  assert.ok(group.every(p => p.last("start").seed === start.seed && p.last("start").players.length === 6));
  const field = makeHunt(start.seed), score = newHuntScore();
  const { cards, spawns } = field;
  const room = [...games.rooms][0];
  const distance = (p, q) => Math.hypot(p.x-q.x, p.y-q.y, p.z-q.z);
  const first = cards.filter(c => c.active && c.index >= 0 && cards.some(k => !k.active && k.iconic === c.iconic))
    .sort((p, q) => distance(p, spawns[0]) - distance(q, spawns[0]))[0];
  const active = new Set(cards.filter(c => c.active).map(c => c.slot));
  const claim = ({ x, y, z, slot }) => ({ x, y, z, pick: slot, points: 999, n: 200, sets: 40, id: b.id });
  tick(2999);
  a.move(0, claim(first));
  assert.equal(b.last("move"), undefined);
  tick(1);
  const far = cards.find(c => c.active && distance(c, spawns[0]) > 150);
  a.move(0, claim(far));
  for (const pick of [null, 0.5, -1, cards.length, [1], "2"]) a.move(0, { ...spawns[0], pick });
  a.move(0, { x: HUNT_AREA.x + HUNT_AREA.radius + 2, z: HUNT_AREA.z });
  assert.equal(b.last("move"), undefined);
  // 毎秒60mで全員を移動させる。1通目も所定の開始地点からの距離で判定する。
  const end = Date.now() + 120000;
  let from = spawns;
  function approach(card) {
    const seconds = Math.max(1, Math.ceil(Math.max(...from.map(p => distance(p, card))) / 60));
    for (let i = 1; i <= seconds; i++) {
      tick(1000);
      group.forEach((peer, j) => {
        const p = from[j], part = k => p[k] + (card[k] - p[k]) * i / seconds;
        peer.move(0, { x: part("x"), y: part("y"), z: part("z") });
      });
    }
    from = group.map(() => card);
  }
  approach(first);
  a.move(0, { ...claim(first), y: first.y + 5 });
  b.move(0, { ...claim(first), z: first.z + 7 });
  assert.equal(a.last("pick"), undefined);
  for (const p of group) p.move(0, claim(first));
  a.move(0, claim(first));
  assert.equal(room.members.filter(p => p.score.n === 1).length, 1);
  assert.ok(takeHunt(field, score, first.slot));
  const added = cards.find(c => c.active && !active.has(c.slot));
  assert.equal(added.iconic, first.iconic);
  assert.deepEqual(room.cards.map(c => c.active), cards.map(c => c.active));
  approach(added);
  a.move(0, claim(added));
  assert.ok(takeHunt(field, score, added.slot));
  assert.deepEqual(room.members[0].score, score);
  for (const p of group) {
    assert.deepEqual(p.messages.filter(m => m.t === "pick"), [
      { t: "pick", id: a.id, pick: first.slot }, { t: "pick", id: a.id, pick: added.slot },
    ]);
    assert.equal(p.last("tag"), undefined);
  }
  while (Date.now() < end - 1) {
    tick(Math.min(1000, end - 1 - Date.now()));
    for (const p of group) p.move(0, claim(added));
  }
  assert.equal(a.last("end"), undefined);
  tick(1);
  const result = a.last("end");
  assert.equal(result.reason, "time");
  assert.deepEqual(result.rows[0], { id: a.id, points: score.points, sets: score.sets, n: 2, rank: 1, winner: true });
  assert.ok(result.rows.slice(1).every(r => !r.n && !r.points && !r.sets && r.rank === 2 && !r.winner));
  for (const p of group) assert.deepEqual(p.last("end"), result);
  assert.equal(games.rooms.size, 0);
  assert.equal(games.peers.size, 0);
});

test("争奪戦で取得者が退出しても札は戻らず、最後の1人には勝敗を付けない", async t => {
  const { join, tick } = setup(t);
  const play = () => join("", "参加者", { rule: "hunt" });
  const a = await play(), b = await play(), c = await play();
  tick(8000);
  const { cards, spawns } = makeHunt(a.last("start").seed);
  const { x, y, z, slot } = cards.find(k => k.active && Math.hypot(k.x-spawns[0].x, k.z-spawns[0].z) < 200);
  tick(13000);
  a.move(0, { x, y, z, pick: slot });
  a.close();
  b.move(0, { x, y, z, pick: slot });
  assert.equal(c.last("pick").id, a.id);
  assert.equal(c.last("tag"), undefined);
  assert.equal(c.last("left").id, a.id);
  b.close();
  const result = c.last("end");
  assert.equal(result.reason, "alone");
  assert.deepEqual(result.rows, [{ id: c.id, n: 0, points: 0, sets: 0, rank: 0, winner: false }]);
});

test("鬼が2人でも、タッチした組だけが3秒待つ。タッチごとに15点を1回だけ加算", async t => {
  const { join, tick } = setup(t);
  const pass = "草原の風";
  const a = await join(pass, "鬼1", { count: 2, want: true });
  const b = await join(pass, "鬼2", { want: true });
  const c = await join(pass), d = await join(pass);
  tick(8000);
  tick(18000);
  a.move(); b.move(30); c.move(8); d.move(38);
  tick(5600);
  a.move(); c.move();
  const msg = a.last("tag");
  assert.deepEqual([msg.by, msg.target, msg.shield, msg.at], [a.id, c.id, 3000, 5600]);
  c.move(); a.move();
  assert.equal(a.last("tag"), msg);
  b.move(30); d.move(30);
  assert.deepEqual(a.last("tag").onis.sort(), [c.id, d.id].sort());
  assert.equal(a.messages.filter(m => m.t === "tag").length, 2);
  for (let i = 0; i < 100; i++) {
    tick(1000);
    a.move(); c.move(10); b.move(30); d.move(40);
  }
  const { rows } = a.last("end");
  assert.equal(rows.length, 4);
  for (const r of rows) {
    if ([a.id, b.id].includes(r.id)) assert.deepEqual([r.ms, r.catches, r.points], [99400, 1, 124]);
    else assert.deepEqual([r.ms, r.catches, r.points], [5600, 0, 5]);
  }
});

test("増え鬼は鬼が残り、新しい鬼も次の人を捕まえられる。最後のタッチですぐに終了", async t => {
  const { join, tick, games } = setup(t);
  const a = await join("", "鬼", { rule: "grow", want: true });
  const b = await join("", "二人目", { rule: "grow" });
  const c = await join("", "三人目", { rule: "grow" });
  tick(8000); tick(18000);
  a.move(); b.move(); c.move(8);
  assert.deepEqual(a.last("tag").onis.sort(), [a.id, b.id].sort());
  tick(2999);
  b.move(8); c.move(8);
  assert.equal(a.last("end"), undefined);
  tick(1);
  b.move(8); c.move(8);
  assert.equal(a.last("tag").by, b.id);
  assert.equal(c.last("tag").target, c.id);
  const { reason, rows } = a.last("end");
  assert.equal(reason, "caught");
  assert.equal(rows.filter(r => r.initial).length, 1);
  assert.equal(rows.find(r => r.id === c.id).ms, 3000);
  assert.deepEqual(rows.map(r => [r.id,r.points]), [[a.id,85],[c.id,33],[b.id,15]]);
  assert.ok(rows.every(r => r.it));
  assert.equal(games.rooms.size, 0);
  assert.equal(games.peers.size, 0);
});

test("最後の逃走者が退出したときは増え鬼の勝敗を付けない", async t => {
  const { join, tick } = setup(t);
  const a = await join("秋の並木", "鬼", { rule: "grow", want: true });
  const b = await join("秋の並木"), c = await join("秋の並木");
  tick(8000); tick(18000);
  a.move(); b.move();
  c.close();
  assert.equal(a.last("end").reason, "disband");
  assert.equal(a.last("end").rows.length, 2);
});

test("増え鬼の鬼が退出して交代する場合は、代役に最初の鬼の点を付けない", async t => {
  const { join, tick } = setup(t);
  const a = await join("春の牧場", "鬼", { rule: "grow", want: true });
  const b = await join("春の牧場"), c = await join("春の牧場");
  tick(8000); tick(18000); tick(600);
  a.close();
  const msg = b.last("tag");
  assert.equal(msg.onis.length, 1);
  assert.equal(msg.initial, undefined);
  assert.equal(msg.at, 600);
  b.move(); c.move();
  assert.equal(b.last("end").reason, "caught");
  assert.ok(b.last("end").rows.every(r => !r.initial));
});

test("位置と収集時刻を確認。同じ札は各自1回、得点の件数と初めての種類を別々に数える", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join();
  tick(8000);
  const slots = arenaSlots(a.last("start").seed);
  const deck = slots.slice(0, -1);
  const repeated = deck.findIndex((slot, i) => deck.some((c, j) => j < i && slot.species === c.species));
  const first = deck.findIndex(slot => slot.species === deck[repeated].species);
  const other = deck.findIndex(slot => slot.species !== deck[first].species);
  const claim = pick => {
    const { x, y, z } = slots[pick];
    return { x, y, z, pick };
  };
  const opts = claim(first);
  tick(2999);
  a.move(0, opts);
  assert.equal(a.last("pick"), undefined);
  tick(1);
  b.move(0, { ...opts, y: opts.y + 20 });
  assert.equal(b.last("pick"), undefined);
  a.move(0, opts);
  assert.deepEqual(a.last("pick"), { t: "pick", pick: first, id: a.id });
  assert.equal(b.last("pick"), undefined);
  assert.equal(b.last("move").pick, undefined);
  a.move(0, opts);
  assert.equal(a.messages.filter(m => m.t === "pick").length, 1);
  tick(500);
  b.move(0, opts);
  assert.equal(b.last("pick").id, b.id);
  tick(5000);
  a.move(0, claim(repeated));
  tick(5000);
  a.move(0, claim(other));
  b.close();
  const row = a.last("end").rows[0];
  assert.equal(row.n, 3);
  assert.equal(row.unique, 2);
  assert.equal(row.points, 13 + (row.initial ? 10 : 0));
});

test("残り60秒の特別な札は同時に取っても一人だけ。取った人が退出しても復活しない", async t => {
  const { join, tick } = setup(t);
  const a = await join(), b = await join(), c = await join();
  tick(8000);
  const slots = arenaSlots(a.last("start").seed);
  const { x, y, z } = slots.at(-1);
  const opts = { x, y, z, pick: slots.length - 1 };
  for (let elapsed = 0; elapsed < SPECIAL_AT - 1; elapsed += 1000) {
    a.move(0, opts); b.move(0, { x, y, z }); c.move(0, { x, y: y + 30, z });
    tick(Math.min(1000, SPECIAL_AT - 1 - elapsed));
  }
  a.move(0, opts);
  assert.equal(a.last("pick"), undefined);
  tick(1);
  c.move(0, { ...opts, y: y + 30 });
  assert.equal(c.last("pick"), undefined);
  a.move(0, opts); b.move(0, opts);
  for (const p of [a, b, c]) assert.deepEqual(p.last("pick"), { t: "pick", id: a.id, pick: opts.pick });
  a.close(); b.move(0, opts);
  assert.equal(b.messages.filter(m => m.t === "pick").length, 1);
  c.close();
  assert.equal(b.last("end").rows[0].n, 0);
});

for (const [v,rule,free] of [[11,"normal",true],[11,"grow",false],[10,"normal",false]]) {
  test("第"+v+"版 "+rule+" 鬼と逃走者の飛行制限を中継で区別する",async t=>{
    const {games,join,tick}=setup(t);
    const opts={...timed,v,rule,fill:0,duration:300,level:1};
    const a=await join("飛行試験","甲",{...opts,want:true}),b=await join("飛行試験","乙",opts);
    a.say({t:"start"});
    const [room]=games.rooms;
    const [oni,runner]=room.members;
    assert.ok(oni.it && !runner.it);
    const fly=f=>{
      a.move(0,{...oni.spawn,f}); b.move(0,{...runner.spawn,f});
    };
    tick(room.prepMs+15000);
    fly(1);
    assert.equal(oni.f,1);assert.equal(runner.f,1);
    tick(8100);fly(1);
    assert.equal(oni.f,free?1:0);assert.equal(runner.f,0);
    tick(100);fly(0);tick(100);fly(2);
    assert.equal(oni.f,free?2:0);assert.equal(runner.f,0);
    if(free){
      // 役割切り替えを直接進めて、飛行中に逃走者になった場合も確かめる。
      games.tag(room,oni,runner,Date.now());
      assert.equal(oni.landAt,Date.now()+8000);
      tick(7999);fly(2);
      assert.equal(oni.f,2);assert.equal(runner.f,2);
      tick(1);fly(2);assert.equal(oni.f,0);
    }
  });
}
for (const [v,rule] of [[11,"normal"],[11,"grow"],[10,"normal"]]) {
  test("第"+v+"版 "+rule+" 予告は準備を除いた折り返しと残り1分に各1回",async t=>{
    const {games,join,tick}=setup(t);
    const options={...timed,v,rule,fill:0,duration:300,level:1};
    const a=await join("順位確認","甲",options),b=await join("順位確認","乙",options);
    a.say({t:"start"});
    const [room]=games.rooms;
    // 動かない2人をそれぞれの出発位置に置き、接続を維持する。
    const move=()=>[a,b].forEach((p,i)=>p.move(0,{...room.members[i].spawn,f:0}));
    tick(room.prepMs);move();
    const advance=ms=>{while(ms>0){const step=Math.min(ms,10000);tick(step);move();ms-=step;}};
    const labels=()=>a.messages.filter(m=>m.t==="standings").map(m=>m.at);
    advance(149999);assert.deepEqual(labels(),[]);
    advance(1);assert.deepEqual(labels(),v===11?["half"]:[]);
    if(v===11){
      assert.deepEqual(a.last("standings"),b.last("standings"));
      assert.deepEqual(a.last("standings").rows,games.results(room,"live").map(({id,points,n})=>({id,points,n})));
    }
    advance(89999);assert.equal(labels().length,Number(v===11));
    advance(1);advance(1000);
    assert.deepEqual(labels(),v===11?["half","last"]:[]);
    games.finish(room,"time");
  });
}

test("学内全域の32人分の中間発表を通信上限内で分割し、全員の順位を復元できる",async t=>{
  const {games,join,tick}=setup(t);
  const host=await join("シラカバ","あ".repeat(12),{...mixed,v:11,areaId:"campus",duration:300,fill:32});
  host.say({t:"start"});
  const [room]=games.rooms;
  assert.equal(room.members.length,32);
  // 選手の動きは固定し、発表タイマーだけを進める。
  clearInterval(room.batch);
  clearInterval(room.idle);
  tick(room.prepMs+150000);
  const rows=[];
  for(const m of host.messages.filter(m=>m.t==="part" && m.of==="standings")){
    assert.equal(m.offset,rows.length);
    assert.equal(m.items.length,4);
    rows.push(...m.items);
  }
  const last=host.last("standings");
  assert.equal(last.at,"half");
  assert.equal(last.offset,rows.length);
  rows.push(...last.rows);
  assert.equal(new Set(rows.map(r=>r.id)).size,32);
  assert.deepEqual(rows,games.results(room,"live").map(({id,points,n})=>({id,points,n})));
  games.finish(room,"time");
});

test("争奪戦で異なる札の版を使う端末には、部屋や選手の席を作らない", async t => {
  const {games,Peer,join}=setup(t);
  const valid={...mixed,v:7,rule:"hunt",fill:0,count:0,want:false};
  const host=await join("並木と池","新",valid);
  assert.equal(host.last("lobby").deck,HUNT_EDITION);
  const room=[...games.rooms][0];
  for(const op of ["join","visit"]) for (const v of [7,2,"7/old",huntVersion(7)+" ",null,{},[huntVersion(7)]]){
    const peer=new Peer();
    peer.say({...valid,t:op,v,pass:"並木と池",name:"旧"});
    assert.equal(peer.last("error")?.reason,"update");
    assert.equal(peer.last("lobby"),undefined);
    assert.equal(room.members.length,1);
    assert.equal(games.rooms.size,1);
  }
  const next=await join("並木と池","新しい参加者",{...valid,t:"visit"});
  assert.equal(next.last("lobby").players.length,2);
});
