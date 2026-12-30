import { HUNT_EDITION } from "../src/games/hunt/hunt-layout.js";
import {test} from "node:test";
import assert from "node:assert/strict";
import {TagRooms} from "./src/tag-rooms.js";
import {drawRoom,roomConfig,ROOM_SPECIES} from "../src/community/room-rules.js";
import {readFileSync} from "node:fs";

const options={rule:"normal",areas:["central","southwest","north","campus"],capacity:0,count:0,level:1,fill:-1,duration:420,listed:true,call:0,watch:true};
function setup(t) {
  t.mock.timers.enable({apis:["Date","setTimeout","setInterval"],now:1000000});
  const games=new TagRooms({maxPeers:60,maxBytes:1024,maxRate:20,cleanName:s=>s,hash:async s=>s});
  const tick=(ms=200)=>t.mock.timers.tick(ms);
  class Peer extends EventTarget {
    messages=[];
    send(s){assert.ok(Buffer.byteLength(s)<=1024);const m=JSON.parse(s);
      if(m.t==="seat"){
        const {room}=this.last("room");
        room.total=Math.max(room.total,m.i+1);
        this.last("room").revision=m.revision;
      }
      this.messages.push(m);}
    close(){this.dispatchEvent(new Event("close"));}
    drop(){this.dispatchEvent(Object.assign(new Event("close"),{code:1006}));}
    last(t){return this.messages.findLast(m=>m.t===t);}
    get room(){return this.last("room")?.room;}
    get id(){return this.last("hello").id;}
    post(t,data={}){this.dispatchEvent(new MessageEvent("message",{data:JSON.stringify({t,id:this.room?.id,...data})}));}
    constructor(name){super();games.connect(this);if(name)this.post("hall",{name,deck:HUNT_EDITION});}
    async create(config={},pass=""){this.post("create",{config:{...options,...config},pass});await Promise.resolve();}
    async join(p,pass=""){this.post("joinRoom",{id:p.room.id,game:p.room.config.rule==="hunt"?"hunt":"tag",pass});await Promise.resolve();}
    play(intro,podium){const p=new Peer();p.post("ticket",{ticket:this.last("ticket").ticket,intro,podium,deck:this.room.config.rule==="hunt"?HUNT_EDITION:undefined});return p;}
  }
  return {games,tick,Peer};
}

test("待機中の切断は60秒だけ席と主催権を残し、名前だけでは復帰できない",async t=>{
  const {games,Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B");
  await a.create();await b.join(a);
  const first=a.last("hello");a.drop();
  const other=new Peer("A");assert.notEqual(other.id,first.id);assert.ok(!other.room);
  tick(59999);const c=new Peer();c.post("hall",{name:"C",resume:first.resume});
  assert.equal(c.id,first.id);assert.equal(c.room.host,"A");
  assert.notEqual(c.last("hello").resume,first.resume);
  c.drop();tick(60000);assert.equal(b.room.host,"B");
  assert.equal(games.hall.sleeping.size,0);
});
test("募集件数には非掲載、受付終了、満員の部屋を含めない",async t=>{
  const {games,Peer,tick}=setup(t),host=new Peer("主催"),other=new Peer("非掲載");
  await other.create({listed:false});
  assert.equal(games.hall.openCount(),0);
  await host.create({areas:["central"],capacity:2});
  assert.equal(games.hall.openCount(),1);
  tick();host.post("lock");assert.equal(games.hall.openCount(),0);
  tick();host.post("lock");assert.equal(games.hall.openCount(),1);
  await new Peer("参加").join(host);
  assert.equal(games.hall.openCount(),0);
});
test("募集の顔は先頭3人まで。服装の変更は該当席だけに反映する",async t=>{
  const {Peer,tick}=setup(t),visitor=new Peer("散歩中"),host=new Peer();
  host.post("hall",{name:"主催",style:"kango~123abc123"});
  await host.create();
  const others=[];
  for(const style of ["joho","jui","shoku"]){
    const p=new Peer();p.post("hall",{name:style,style});await p.join(host);others.push(p);
  }
  assert.deepEqual(visitor.last("offer").room.looks,["kango~123abc123","joho","jui"]);
  assert.deepEqual(others.at(-1).last("people").people.map(p=>p[8]),["kango~123abc123","joho","jui","shoku"]);
  tick();others[0].post("look",{style:"kankyo"});
  assert.equal(host.last("seat").i,1);
  assert.equal(host.last("seat").person[8],"kankyo");
  others[0].post("look",{style:"junkan"});
  assert.equal(visitor.last("offer").room.looks[1],"junkan");
});
for(const rule of ["normal","grow","hunt"]) test(rule+" 対戦中の切断・CPU代行・本人の復帰・鍵の失効",async t=>{
  const {games,Peer,tick}=setup(t),a=new Peer("A");
  await a.create({rule,areas:["central"],capacity:3});
  tick();a.post("check");const first=a.play();
  const key=first.last("returnKey").key;tick(4000);
  const match=[...games.rooms][0],player=match.members[0];
  first.drop();assert.equal(match.bots.length,3);
  tick(2000);assert.ok(player.pos);
  if(rule==="hunt"){
    const other=new Peer();other.post("return",{key,deck:"former"});
    assert.equal(other.last("resumed"),undefined);
    assert.ok(games.returning.has(key));
  }
  const b=new Peer();b.post("return",{key,deck:rule==="hunt"?HUNT_EDITION:undefined});
  assert.equal(b.last("resumed").x,player.pos.x);
  assert.equal(match.members[0].id,player.id);assert.equal(match.bots.length,2);
  const wrong=new Peer();wrong.post("return",{key});assert.equal(wrong.last("error").reason,"missing");
  b.drop();tick(60000);
  assert.equal(games.returning.size,0);
  assert.equal(games.rooms.size,0);
});
test("部屋名と出典は学内の公開写真に一致する",()=>{
  const {observations}=JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url)));
  assert.equal(new Set(ROOM_SPECIES.map(([n])=>n)).size,ROOM_SPECIES.length);
  for(const [name,id] of ROOM_SPECIES){
    const o=observations.find(o=>o.id===id);
    assert.equal(o.name,name);assert.equal(o.user,"turdus_exuviae");
    assert.ok(!o.obscured && o.photo && !o.photoRestricted && o.photoCredit==="no rights reserved");
  }
});
test("ルールを抽選せず、会場容量と任意の除外票を反映する",()=>{
  for(const bad of [{rule:"constructor"},{areas:["north","north"]},{areas:[]},{fill:33},{capacity:7,areas:["central"]},{capacity:32,rule:"hunt"},{count:2,rule:"hunt"},{duration:299},{watch:"false"}]) assert.ok(!roomConfig({...options,...bad}));
  assert.equal(drawRoom(options,[{vote:"central"}],()=>0).areaId,"southwest");
  const large=drawRoom(options,Array(17).fill({vote:"campus"}),()=>0);
  assert.equal(large.areaId,"campus");assert.equal(large.fill,32);
  assert.equal(drawRoom({...options,capacity:5},[{}],()=>0).size,5);
});
test("非掲載と合言葉を分け、満員や別の人からの開始を断り、退出時は主催を交代",async t=>{
  const {Peer}=setup(t),a=new Peer("A"),b=new Peer("B"),c=new Peer("C");
  await a.create({listed:false,capacity:2},"test42");
  assert.ok(!b.last("offer")&&!JSON.stringify(a.messages).includes("test42"));
  await b.join(a,"test42");await c.join(a,"test42");
  assert.equal(a.room.total,2);assert.ok(c.last("notice"));
  assert.equal(a.last("seat").person[0],b.id);assert.ok(b.last("people").last);
  b.post("check");assert.equal(a.room.phase,"open");
  a.close();assert.equal(b.room.host,"B");b.close();
});
test("部屋チャットは部屋と顔ぶれを検証し、4通を超えた連投を制限",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B"),c=new Peer("C");
  await a.create({},"4567");const old=a.last("room").revision;
  await b.join(a,"4567");await c.join(a,"4568");
  assert.ok(c.last("notice"));
  a.post("say",{revision:old,text:"古い宛先"});
  const revision=a.last("room").revision;
  for(const text of ["","あ".repeat(161),"1","2","3","4","5"])a.post("say",{revision,text});
  assert.equal(b.messages.filter(m=>m.t==="said").length,4);assert.ok(!c.last("said"));
  tick(1500);a.post("say",{revision,text:"6"});assert.equal(b.last("said").text,"6");
  a.post("chat");a.post("say",{revision,text:"7"});assert.equal(b.last("said").text,"6");
});
for(const rule of ["normal","grow","hunt"])test(rule+" 待ち時間、見送り、入場券の再利用拒否、観戦と再戦",async t=>{
  const {games,Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B"),c=new Peer("C");
  await a.create({rule,areas:["north"]});await b.join(a);await c.join(a);
  tick();b.post("ready",{value:1});a.post("check");tick(19999);
  assert.ok(!a.last("ticket"));tick(1);
  assert.ok(!c.last("ticket"));const one=a.play();const two=b.play();
  assert.equal(one.last("start")?.rule,rule);assert.ok(two.last("start"));assert.equal(a.room.phase,"play");
  assert.equal(one.last("start").fill,16);assert.equal(a.play().last("error")?.reason,"invalid");
  c.post("watch",{value:true});a.post("watch",{value:true});tick();
  assert.ok(c.last("live"));assert.ok(!a.last("live"));
  assert.ok(c.last("live").rows.every(p=>p[6] && Number.isFinite(p[8])));
  a.post("exit");assert.ok(a.last("notice"));assert.ok(!a.last("out"));
  c.post("cheer",{text:"場所を教えない"});assert.deepEqual(a.last("cheer"),{t:"cheer"});
  c.post("watch",{value:false});const received=c.last("live");
  tick(300);assert.equal(received,c.last("live"));
  c.post("say",{revision:c.last("room").revision,text:"応援"});assert.ok(!a.last("said"));
  games.finish([...games.rooms][0],"time");assert.equal(a.room.phase,"open");
  assert.equal(c.last("people").people[0][2],0);assert.equal(games.hall.tickets.size,0);
});

for (const rule of ["normal","grow","hunt"]) test(rule+" 主催者も観戦を予約でき、選手だけに入場券が届く",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("主催"),b=new Peer("選手"),c=new Peer("観戦");
  await a.create({rule,areas:["central"]});await b.join(a);await c.join(a);
  tick();for(const p of [a,c])p.post("ready",{value:-2});
  tick();a.post("check");assert.equal(a.room.phase,"check");
  tick();b.post("ready",{value:1});
  assert.ok(!a.last("ticket")&&!c.last("ticket"));
  const player=b.play();assert.equal(player.last("start").rule,rule);
  for(const p of [a,c])p.post("watch",{value:true});
  tick();assert.ok(a.last("live") && c.last("live"));
});
test("観戦を許可しない部屋では観戦の予約を受け付けない",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("主催"),b=new Peer("待機");
  await a.create({watch:false});await b.join(a);
  tick();b.post("ready",{value:-2});tick();a.post("check");
  assert.equal(a.room.phase,"check");tick();b.post("ready",{value:1});
  assert.ok(b.last("ticket"));
});

for(const rule of ["normal","grow","hunt"]) test(rule+" 一人でCPU戦を観戦し、退出で終了",async t=>{
  const {Peer,tick,games}=setup(t),a=new Peer("観客");
  await a.create({rule,areas:["campus"]});
  tick();a.post("cpuWatch");
  assert.equal(a.room.phase,"play");
  const [match]=games.rooms;
  assert.equal(match.members.length,rule==="hunt"?16:32);
  assert.ok(match.members.every(p=>p.bot) && !a.last("ticket"));
  a.post("watch",{value:true});
  assert.equal(a.last("live").left,options.duration);
  tick(6000);
  assert.ok(a.last("live").rows.every(row=>Number.isFinite(row[9])));
  assert.ok(a.last("live").left<options.duration);
  assert.ok(a.last("live")?.last);
  assert.equal(a.last("live").seed,match.watchSeed);
  assert.equal(a.last("live").size,match.cards.length);
  assert.ok(a.last("live").rows.every(row=>row[13]?.[0]>=0 && row[13][0]<=100));
  a.post("exit");assert.equal(games.rooms.size,0);
});
test("観戦不可、人だけ、他の参加者がいる場合は単独開始できない",async t=>{
  const {Peer,tick}=setup(t);
  for(const config of [{watch:false},{fill:0},{}]){
    const a=new Peer("主催");await a.create(config);
    if(!Object.keys(config).length)await new Peer("選手").join(a);
    tick();a.post("cpuWatch");assert.equal(a.room.phase,"open");
  }
});

test("共同練習の位置は同室で練習する人だけに届き、場外・連投・退出後は反映しない",async t=>{
  const {Peer,tick}=setup(t);
  const a=new Peer("A"),b=new Peer("B"),c=new Peer("C"),d=new Peer("D");
  await a.create({areas:["central"]});await b.join(a);await c.join(a);await d.create({areas:["central"]});
  tick();
  const move={x:-435,y:45,z:108,yaw:.5,f:0};
  for(const p of [a,b,d])p.post("training",{value:true});
  a.post("warm",{...move,x:"-435"});a.post("warm",{...move,x:3000});
  b.post("warm",move);assert.equal(b.last("warm"),undefined);
  tick();
  a.post("warm",move);a.post("warm",{...move,y:70});
  for(const p of [b,c,d])p.post("warm",move);
  assert.equal(c.last("warm"),undefined);assert.equal(d.last("warm"),undefined);
  const data=b.last("warm");
  assert.deepEqual(data.rows,[[a.id,-43500,4500,10800,500,0,Date.now()]]);
  a.post("training",{value:false});tick();b.post("warm",move);
  assert.equal(b.last("warm"),data);
});

test("room intro shares venue, vote and start time; rematch skips draw",async t=>{
  const {games,Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B");
  await a.create();await b.join(a);
  for(const prep of [11000,8000,3000]){
    tick();b.post("vote",{value:"central"});tick();b.post("ready",{value:1});a.post("check");
    const ticket=a.last("ticket");
    assert.deepEqual(ticket.candidates,options.areas);
    assert.equal(ticket.ban,"central");assert.notEqual(ticket.areaId,"central");
    const one=a.play(1),two=b.play(prep===3000?undefined:1);
    for(const player of [one,two]){
      const m=player.last("start");
      assert.equal(m.prep,prep);assert.equal(m.areaId,ticket.areaId);
    }
    const [room]=games.rooms;
    assert.equal(room.endAt-room.started,prep+420000);
    assert.equal(room.lastStep,room.started+prep);
    games.finish(room,"time");
  }
});
for(const rule of ["normal","grow","hunt"])test(rule+" full venue intro within packet limit",async t=>{
  const {Peer,tick}=setup(t),size=rule==="hunt"?16:32;
  const seats=Array.from({length:size},()=>new Peer("あ".repeat(16)));
  await seats[0].create({rule,areas:["campus"],count:rule==="hunt"?0:31});
  for(const p of seats.slice(1))await p.join(seats[0]);
  tick();for(const p of seats.slice(1))p.post("ready",{value:1});
  seats[0].post("check");
  const players=seats.map(p=>p.play(1));
  for(const p of players)assert.equal(p.last("start")?.prep,8000);
});

for(const rule of ["normal","grow","hunt"])test(rule+" podium is shared with viewers only after a completed match",async t=>{
  const {games,Peer,tick}=setup(t);
  const a=new Peer("A"),b=new Peer("B"),c=new Peer("C");
  await a.create({rule,areas:["campus"]});await b.join(a);await c.join(a);
  tick();b.post("ready",{value:-2});c.post("ready",{value:-1});a.post("check");
  const player=a.play(1,1);
  b.post("watch",{value:true});
  tick(9000);
  assert.ok(!player.last("honors")&&!b.last("honors"));
  games.finish([...games.rooms][0],"time");
  const get=p=>p.messages.filter(m=>m.t==="honors").flatMap(m=>m.part);
  assert.equal(get(player).length,rule==="hunt"?16:32);
  assert.deepEqual(get(player),get(b));assert.equal(get(c).length,0);
  assert.equal(get(b)[0].rank,1);assert.ok(b.last("trail").path.length>=2);
  assert.equal(player.last("trail").path.at(-1)[2],get(player).find(p=>p.name==="A").rank);
  const {key,ids}=a.last("album");
  assert.deepEqual(ids,[]);
  c.post("photo",{key,value:true});b.post("photo",{key:"old",value:true});
  a.post("photo",{key,value:1});
  assert.deepEqual(b.last("album").ids,[]);
  b.post("photo",{key,value:true});a.post("photo",{key,value:true});
  assert.equal(a.last("album").ids.length,2);
  a.post("photo",{key,value:false});
  assert.deepEqual(a.last("album").ids,[b.last("hello").id]);
  b.post("exit");
  assert.deepEqual(a.last("album").ids,[]);
  assert.ok(!c.last("album"));
});

for(const rule of ["normal","grow","hunt"])test(rule+" 前の会場で条件を変更して再戦",async t=>{
  const {games,Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B");
  await a.create({rule,fill:4});await b.join(a);
  tick();b.post("ready",{value:1});a.post("check");
  const venue=a.last("ticket").areaId;
  a.play(1,1);b.play(1,1);
  games.finish([...games.rooms][0],"time");
  assert.equal(a.room.last,venue);
  const next={revision:a.last("room").revision,rule:rule==="normal"?"grow":rule,same:true,level:2,count:0,fill:5,duration:300};
  tick();b.post("nextRound",next);assert.equal(a.room.config.fill,4);
  tick();a.post("nextRound",{...next,level:23});assert.equal(a.room.config.fill,4);
  tick();a.post("nextRound",{...next,rule:rule==="hunt"?"normal":"hunt"});assert.equal(a.room.config.fill,4);
  tick();b.post("ready",{value:1});a.post("nextRound",next);
  assert.equal(b.room.config.fill,5);assert.equal(b.room.config.rule,next.rule);
  assert.equal(b.room.config.level,2);assert.equal(b.room.same,true);
  tick();a.post("check");assert.equal(b.room.phase,"check");
  b.post("ready",{value:1});assert.equal(b.last("ticket").areaId,venue);
  assert.deepEqual(b.last("ticket").candidates,[venue]);
});

test("同じ部屋の同種目だけで一斉に出発し、基本と実戦のベストを分ける",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B"),c=new Peer("C"),other=new Peer("D");
  await a.create();await b.join(a);await c.join(a);await other.create();
  const key="2-jump",team=true;
  a.post("drill",{key,team});
  assert.equal(b.last("heat").n,1);
  assert.ok(!other.last("heat"));
  tick(3200);b.post("drill",{key,team});
  assert.equal(b.last("drill").left,11800);
  c.post("drill",{key:"1-jump",team});
  assert.ok(c.last("drillBusy"));

  a.post("finishDrill",{key,ms:3000});
  assert.ok(!a.last("times"));
  tick(11800);tick(3100);
  b.post("times",{key});
  a.post("finishDrill",{key,ms:3100});
  a.post("finishDrill",{key,ms:2900});
  assert.deepEqual(b.last("times").rows,[[a.id,3100]]);
  tick(300);b.post("finishDrill",{key,ms:3400});
  assert.deepEqual(b.last("times").rows,[[a.id,3100],[b.id,3400]]);
  assert.ok(!other.last("times"));
  c.post("times",{key:"1-jump"});assert.deepEqual(c.last("times").rows,[]);
  a.post("training",{value:false});a.post("drill",{key,team:false});
  tick(7500);a.post("finishDrill",{key,ms:4500});
  assert.equal(a.last("times").rows[0][1],3100);
  a.post("exit");tick(500);b.post("times",{key});
  assert.deepEqual(b.last("times").rows,[[b.id,3400]]);
});
test("練習の取消と不正な送信を処理する",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B");
  await a.create();await b.join(a);
  for(const key of ["1-unknown","1-flight",null,"3-hide",[]])a.post("drill",{key,team:true});
  assert.ok(!a.last("drill"));
  const key="1-dash";
  a.post("drill",{key,team:true});a.post("training",{value:false});
  assert.equal(b.last("heat").left,0);
  tick(1000);a.post("drill",{key,team:false});
  tick(11000);
  for(const ms of [1,300.2,120001,700,"8000",null])a.post("finishDrill",{key,ms});
  assert.ok(!a.last("times"));
  a.post("finishDrill",{key,ms:8000});assert.deepEqual(a.last("times").rows,[[a.id,8000]]);
});

test("最後の練習者が切断したら募集を閉じ、復帰後も完走済みの記録だけ残す",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B");
  await a.create();await b.join(a);
  const key="2-jump",resume=a.last("hello").resume;
  a.post("drill",{key,team:false});tick(6000);
  a.post("finishDrill",{key,ms:3000});a.post("training",{value:false});
  a.post("drill",{key,team:true});assert.equal(b.last("heat").n,1);
  a.drop();assert.equal(b.last("heat").left,0);
  const back=new Peer();back.post("hall",{name:"A",resume});
  back.post("times",{key});assert.deepEqual(back.last("times").rows,[[a.id,3000]]);
  back.post("finishDrill",{key,ms:500});back.post("exit");
  b.post("times",{key});assert.deepEqual(b.last("times").rows,[]);
});

test("共同練習は同室の観客に同じ回だけ送り、全員の完走で終了する",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B"),c=new Peer("C"),d=new Peer("D"),e=new Peer("E");
  await a.create();for(const p of [b,c,d])await p.join(a);
  await e.create();
  const key="2-jump",move={x:-435,y:45,z:108,yaw:0,f:0,visual:[72,-1,0],count:3,slots:[3,5,7],progress:2};
  a.post("drill",{key,team:true});tick(500);
  b.post("drill",{key,team:true});d.post("drill",{key,team:false});
  e.post("watchPractice",{to:a.id});c.post("watchPractice",{to:a.id});
  tick(14500);
  a.post("warm",{...move,x:3000});assert.ok(!c.last("warmView"));
  d.post("warm",move);b.post("warm",move);tick(160);a.post("warm",move);
  assert.ok(!e.last("warmView"));
  const frame=c.last("warmView");
  assert.deepEqual(frame.rows.map(p=>p[0]),[a.id,b.id]);
  assert.equal(frame.ms,160);
  assert.deepEqual(frame.rows[0].slice(7),[[72,-1,0],3,[3,5,7],2]);
  tick(3000);a.post("finishDrill",{key,ms:3160});a.post("training",{value:false});
  assert.ok(!c.last("warmEnd"));
  b.post("warm",{...move,visual:[1,2,3,5000,0,0],slots:["bad"],count:-1,progress:"bad"});
  assert.deepEqual(c.last("warmView").rows[0].slice(7),[null,0,[],0]);
  b.post("finishDrill",{key,ms:3160});b.post("training",{value:false});
  assert.equal(c.last("warmEnd").ms,3160);
});
test("練習観戦は許可制で、解除後は新しい位置を送らない",async t=>{
  const {Peer,tick}=setup(t);
  for(const watch of [false,true]){
    const a=new Peer("A"),b=new Peer("B");
    await a.create({watch});await b.join(a);
    a.post("training",{value:true});b.post("watchPractice",{to:a.id});
    const move={x:-435,y:45,z:108,yaw:0,f:0};
    a.post("warm",move);
    assert.equal(!!b.last("warmView"),watch);
    b.post("watchPractice",{to:null});tick(300);a.post("warm",move);
    assert.equal(b.messages.filter(m=>m.t==="warmView").length,Number(watch));
  }
});

test("練習の観戦枠は部屋ごとに8席、退出後に再利用できる",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("A");
  await a.create({areas:["campus"]});
  const viewers=[];
  for(let i=0;i<9;i++){
    const q=new Peer("観客"+i);await q.join(a);viewers.push(q);
  }
  a.post("training",{value:true});
  for(const q of viewers)q.post("watchPractice",{to:a.id});
  assert.ok(viewers[8].last("warmEnd").busy);
  viewers[0].post("watchPractice",{to:null});tick();
  viewers[8].post("watchPractice",{to:a.id});
  a.post("warm",{x:-435,y:45,z:108,yaw:0,f:0});
  assert.ok(viewers[8].last("warmView"));assert.ok(!viewers[0].last("warmView"));
  a.drop();assert.ok(viewers[1].last("warmEnd"));
});

test("free practice keeps the original spectator clock and compresses roster positions",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B"),c=new Peer("C");
  await a.create();await b.join(a);await c.join(a);
  const move={x:-435,y:45,z:108,yaw:.5,f:0,compact:true};
  a.post("training",{value:true});tick(4000);
  c.post("watchPractice",{to:a.id});a.post("warm",move);
  tick(150);b.post("training",{value:true});b.post("warm",move);
  assert.equal(c.last("warmView").ms,1150);
  assert.equal(b.last("warm").compact,true);
  assert.deepEqual(b.last("warm").rows,[[0,-43500,4500,10800,500,0,150]]);
  a.post("training",{value:false});tick(150);b.post("warm",move);
  assert.equal(c.last("warmView").ms,1300);
});
test("individual starts do not leak positions into a team heat",async t=>{
  const {Peer}=setup(t),a=new Peer("A"),b=new Peer("B");
  await a.create();await b.join(a);
  const key="2-jump",move={x:-435,y:45,z:108,yaw:.5,f:0};
  a.post("drill",{key,team:true});b.post("drill",{key,team:false});
  a.post("warm",move);b.post("warm",move);
  assert.equal(b.last("warm"),undefined);
});

test("解散は主催者だけ。参加確認のタイマーも部屋一覧も残さない",async t=>{
  const {games,Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B"),c=new Peer("C");
  await a.create();await b.join(a);tick();b.post("exit",{mode:"disband"});
  assert.equal(a.room.total,2);a.post("check");assert.equal(a.room.phase,"check");
  a.post("exit",{mode:"disband"});tick(21000);
  for(const p of [a,b]){
    assert.ok(p.last("out"));assert.match(p.last("notice").message,/解散/);assert.ok(!p.last("ticket"));
  }
  assert.equal(c.last("remove").id,a.room.id);assert.equal(games.hall.rooms.size,0);
});
test("退出時は主催を指定相手に譲る。不在なら元の主催者が残る",async t=>{
  const {Peer}=setup(t),a=new Peer("A"),b=new Peer("B"),c=new Peer("C");
  await a.create();await b.join(a);await c.join(a);
  a.post("exit",{mode:"pass",to:"abc"});assert.match(a.last("notice").message,/選び直/);
  a.post("exit",{mode:"pass",to:a.id});assert.ok(!a.last("out"));
  a.post("exit",{mode:"pass",to:c.id});assert.ok(a.last("out"));assert.equal(b.room.host,"C");assert.equal(b.room.total,2);
});
test("初戦前に設定を変更。人数・合言葉・非掲載・準備・練習・古い操作を検証",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B"),c=new Peer("C"),d=new Peer("D");
  await a.create();await b.join(a);await c.join(a);tick();
  const revision=a.last("room").revision;
  const config={...options,listed:false,watch:false,capacity:4,areas:["north"],rule:"grow"};
  b.post("settings",{config,revision});assert.equal(a.room.config.rule,"normal");tick();
  b.post("ready",{value:1});c.post("training",{value:true});
  a.post("settings",{config:{...config,capacity:2},revision});assert.match(a.last("notice").message,/定員/);tick();
  a.post("settings",{config,revision,pass:"短い"});assert.equal(a.room.config.rule,"normal");tick();
  a.post("settings",{config,revision,pass:"ひみつだよ"});await Promise.resolve();
  assert.ok(c.last("endTraining"));assert.ok(a.last("people").people.every(p=>p[2]===0&&!p[5]));
  assert.equal(d.last("remove").id,a.room.id);assert.ok(a.room.password);assert.equal(a.room.config.rule,"grow");
  tick();a.post("settings",{config:options,revision});assert.equal(a.room.config.rule,"grow");
  await d.join(a);assert.ok(!d.room);tick(1900);await d.join(a,"ひみつだよ");assert.equal(d.room.id,a.room.id);
  tick();a.post("settings",{config:{...options,rule:"hunt"},revision:a.last("room").revision});
  assert.equal(b.room.config.rule,"grow");
  tick();a.post("settings",{config:options,revision:a.last("room").revision,pass:""});
  assert.equal(d.room.password,false);assert.equal(d.room.config.listed,true);
});

for(const legacy of [true,false])test("飛行と中間発表は全員が第11版に対応した試合から使う "+(legacy?"混在":"全員新版"),async t=>{
  const {Peer,tick}=setup(t);
  const a=new Peer(),b=new Peer();
  a.post("hall",{name:"主催",v:11});b.post("hall",{name:"参加",v:legacy?10:11});
  await a.create({fill:0});await b.join(a);tick();b.post("ready",{value:1});a.post("check");
  assert.equal(a.last("ticket").v,legacy?10:11);
  assert.equal(b.last("ticket").v,a.last("ticket").v);
  const x=a.play(),y=b.play();
  assert.equal(x.last("start").v,a.last("ticket").v);
  assert.equal(y.last("start").v,a.last("ticket").v);
});

test("切断中の中間発表は全員分を復帰通知の前に本人に届ける",async t=>{
  const {Peer,tick,games}=setup(t);
  const a=new Peer();
  a.post("hall",{name:"主催",v:11});
  await a.create({areas:["central"],duration:300});
  tick();a.post("check");
  const first=a.play(),key=first.last("returnKey").key,[room]=games.rooms;
  clearInterval(room.idle);
  clearInterval(room.batch);
  tick(room.prepMs+149000);
  first.drop();
  tick(2000);
  const restored=new Peer();
  restored.post("return",{key});
  const part=restored.last("part"),end=restored.last("standings");
  assert.equal(part.of,"standings");
  assert.equal(end.at,"half");
  assert.equal(end.offset,part.items.length);
  assert.equal(end.rows.length+part.items.length,6);
  assert.equal(restored.messages.at(-1).t,"resumed");
  games.finish(room,"time");
});

test("譲る相手が退出した後の古い確認では主催も部屋も変えない",async t=>{
  const {Peer,tick}=setup(t),a=new Peer("主催"),b=new Peer("参加者"),c=new Peer("次の主催");
  await a.create();await b.join(a);await c.join(a);tick();
  const revision=a.last("room").revision;
  c.post("exit");
  a.post("exit",{mode:"pass",to:c.id,revision});
  assert.ok(!a.last("out"));
  a.post("exit",{mode:"disband",revision});
  assert.ok(!b.last("out"));
  assert.equal(a.room.host,"主催");
  assert.equal(a.room.total,2);
});

test("札の版が異なる待機者は争奪戦の作成・参加・観戦ができない。鬼ごっこは利用可能",async t=>{
  const {games,Peer,tick}=setup(t),host=new Peer("新"),old=new Peer();
  const settings={rule:"hunt",areas:["central"],capacity:3};
  old.post("hall",{name:"旧",v:11});
  assert.equal(host.last("hello").deck,HUNT_EDITION);
  await old.create(settings);
  assert.equal(games.hall.rooms.size,0);
  assert.match(old.last("notice").message,/再読み込み/);
  await host.create(settings);
  tick();await old.join(host);
  assert.equal(old.room,undefined);
  assert.equal(host.room.total,1);
  tick();host.post("check");
  const ticket=host.last("ticket").ticket;
  const foreign=new Peer();
  foreign.post("ticket",{ticket,deck:"former"});
  assert.equal(foreign.last("start"),undefined);
  assert.ok(games.hall.tickets.has(ticket));
  const active=host.play();
  assert.equal(active.last("start").deck,HUNT_EDITION);
  tick();await old.join(host);
  assert.equal(old.room,undefined);
  tick();await old.create({rule:"normal"});
  assert.equal(old.room.config.rule,"normal");
});
test("鬼ごっこの部屋でも、争奪戦の練習を見る人と選手の札を照合する",async t=>{
  const {Peer,tick}=setup(t),player=new Peer("選手"),viewer=new Peer("観戦者"),old=new Peer();
  old.post("hall",{name:"前の版"});
  await player.create();await old.join(player);await viewer.join(player);tick();
  player.post("drill",{key:"2-hunt",team:false});
  old.post("watchPractice",{to:player.id});viewer.post("watchPractice",{to:player.id});
  assert.equal(old.last("warmEnd").update,true);
  tick(3200);player.post("warm",{x:-435,y:45,z:108,yaw:0,f:0});
  assert.equal(old.last("warmView"),undefined);
  assert.equal(viewer.last("warmView")?.key,"2-hunt");
});
test("札の版が違う接続は待機室に戻る鍵を使い切らない",async t=>{
  const {games,Peer,tick}=setup(t),a=new Peer("A"),b=new Peer("B");
  await a.create({rule:"hunt",areas:["central"],capacity:3});
  await b.join(a);
  const first=a.last("hello");a.drop();tick(500);
  const stale=new Peer();stale.post("hall",{name:"旧",resume:first.resume,deck:"former"});
  assert.equal(stale.last("hello").restored,false);
  assert.ok(games.hall.sleeping.has(first.resume));
  const next=new Peer();next.post("hall",{name:"新",resume:first.resume,deck:HUNT_EDITION});
  assert.equal(next.id,first.id);
  assert.ok(next.last("hello").restored);
});
