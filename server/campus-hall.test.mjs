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
    constructor(name){super();games.connect(this);if(name)this.post("hall",{name});}
    async create(config={},pass=""){this.post("create",{config:{...options,...config},pass});await Promise.resolve();}
    async join(p,pass=""){this.post("joinRoom",{id:p.room.id,game:p.room.config.rule==="hunt"?"hunt":"tag",pass});await Promise.resolve();}
    play(){const p=new Peer();p.post("ticket",{ticket:this.last("ticket").ticket});return p;}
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
  const b=new Peer();b.post("return",{key});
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
