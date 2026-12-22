import { test } from "node:test";
import assert from "node:assert/strict";
import { AREA, TIMES, boundaryHint, direction, makeField, newRun, playerNames, roundClock, touching } from "../src/games/tag/tag-rules.js";
import { tagEndpoint } from "../src/games/tag/tag-session.js";

const sample = (id, iconic = "Aves") => ({ id, name: "記録" + id, iconic, photo: "p", x: AREA.x, z: AREA.z });

test("外周から中心へ戻る先に校舎があるときは壁沿いを案内し、屋上では方角を示す",()=>{
  const area={x:5,z:3,radius:145}, me={x:5,z:148,y:0,yaw:0};
  const wall=(x,z,y)=>x===5 && z<=146 && y<8;
  assert.equal(boundaryHint(area,me,wall),"外周です　壁沿いに進もう");
  assert.equal(boundaryHint(area,{...me,y:8},wall),"外周です　前へ戻ろう");
  assert.equal(boundaryHint(area,{...me,yaw:Math.PI},()=>false),"外周です　後ろへ戻ろう");
});

test("外周から離れたら案内と壁の確認を終える",()=>{
  assert.equal(boundaryHint({x:5,z:3,radius:145},{x:5,z:142},()=>assert.fail()),"");
});

test("鳥と昆虫の実際の取得枚数だけを数える。特別な札も1枚、同じ札は二重に数えない", () => {
  const r=newRun();
  for (const iconic of ["Mammalia","Plantae","Arachnida"]) r.collect({iconic,id:100+r.taken.size});
  assert.equal(r.wingCards,0);
  for(let id=1;id<=11;id++) {
    const card={iconic:id%2?"Aves":"Insecta",id};
    r.collect(card,true);
    r.collect(card);
    assert.equal(r.wingCards,id);
    assert.equal(r.jumps,id<2?1:id<5?2:id<9?3:4);
  }
  assert.equal(newRun().jumps,1);
  r.reward("wind",4);
  assert.equal(r.timers.wind,19);
});

test("野生の勘は待ち時間を上書きし、18秒後すぐに手動で察知できる", () => {
  const run=newRun();
  assert.ok(run.use("sense",1));
  run.reward("sense",2);
  assert.equal(run.timers.sense,20);
  assert.equal(run.use("sense",19),false);
  assert.equal(run.use("sense",20),true);
  assert.equal(newRun().timers.sense,0);
});
const field = { seed: 21, groundAt: () => 0, blockedAt: () => false,
  records: Array.from({length: 350}, (_, i) => sample(i, i % 2 ? "Insecta" : "Aves")) };

test("試合ごとに一から始め、同じ記録は一度しか拾えない", () => {
  const a = newRun(), b = newRun(), bird = sample(1);
  assert.equal(a.collect(bird), "空中制御・気配察知");
  assert.ok(a.stats.air > a.stats.jump && a.stats.sense > 1);
  assert.equal(a.collect({...bird}), null);
  assert.equal(a.taken.size, 1);
  assert.equal(b.stats.air, 1);
  assert.equal(b.taken.size, 0);
  assert.deepEqual(newRun().stats, b.stats);
});

test("クモの記録で糸の力が伸び、集め続けても倍率が暴走しない", () => {
  const r = newRun();
  r.collect(sample(1, "Arachnida"));
  assert.ok(r.stats.web > r.stats.insight);
  const start = { ...r.stats };
  for (let k=2;k<300;k++) r.collect(sample(k, "Arachnida"));
  for (const [id, value] of Object.entries(r.stats)) assert.ok(value > start[id] && value < 1.8);
});

test("隠密と察知は別々に回復し、連打できない", () => {
  const r = newRun();
  assert.equal(r.use("hide", 0), true);
  assert.equal(r.use("hide", 1), false);
  assert.equal(r.use("sense", 1), true);
  assert.equal(r.use("sense", r.timers.sense + 1), false);
  const until = r.timers.hideReady;
  r.collect(sample(1, "Fungi"));
  assert.equal(r.use("hide", until), true);
  assert.ok(r.timers.hideReady - r.timers.hide < 14);
});

test("6人とも進む先に最初の一枚がある。苦手な分類を隠しても配置は変わらない", () => {
  const a = makeField(field);
  const b = makeField({...field,records:field.records.toReversed(),avoid:["Insecta"]});
  assert.equal(a.spawns.length, 6);
  assert.equal(a.cards.length, new Set(a.cards.map(c => c.record.id)).size);
  for (const [i, s] of a.spawns.entries()) {
    assert.equal(a.cards[i].x, s.x-9*Math.sin(s.yaw));
    assert.equal(a.cards[i].z, s.z-9*Math.cos(s.yaw));
  }
  assert.ok(b.cards.some(c => c.masked));
  for (const [i, c] of b.cards.entries()) {
    assert.equal(c.masked, c.record.iconic === "Insecta");
    assert.deepEqual({...c,masked:false}, a.cards[i]);
    assert.ok(Math.hypot(c.x-AREA.x,c.z-AREA.z)<AREA.radius);
  }
});

test("非公開の位置や名前のない記録は対象外。観察データを書き換えない", () => {
  const record = Object.freeze(sample(3));
  const {cards} = makeField({...field, records:[{...sample(1),obscured:true},{...sample(2),name:""},record]});
  assert.deepEqual(cards.map(c=>c.record), [record]);
});

test("3秒の準備、15秒の収集、105秒の追いかけを区切る", () => {
  assert.equal(roundClock(2999).phase, "prep");
  assert.equal(roundClock(TIMES.prep).phase, "gather");
  assert.equal(roundClock(17999).seconds, 1);
  assert.deepEqual(roundClock(18000), {phase:"chase",seconds:105,over:false});
  assert.deepEqual(roundClock(123000), {phase:"chase",seconds:0,over:true});
});

test("視点から見た方向を伝え、真上の階にいる相手はタッチしない", () => {
  assert.equal(direction(3, 0, 0), "右");
  assert.equal(direction(-3, 0, Math.PI/2), "前");
  const me = {x:0,y:0,z:0};
  assert.equal(touching(me,{x:2,y:0,z:0}), true);
  assert.equal(touching(me,{x:0,y:3,z:0}), false);
});

test("同名の参加者だけ番号で区別し、元の名前は変えない", () => {
  const members = [{id:1,name:"ゲスト"},{id:2,name:"カケル"},{id:3,name:"ゲスト"}];
  assert.deepEqual(playerNames(members).map(p=>p.name), ["ゲスト 1","カケル","ゲスト 3"]);
  assert.equal(members[0].name, "ゲスト");
});

test("試合用接続に散歩の引数を渡さず、公開ページのリンクから合言葉の送信先を変えられない", () => {
  assert.equal(tagEndpoint("wss://campus.test/ws?k=123","campus.test"),"wss://campus.test/tag");
  assert.throws(()=>tagEndpoint("wss://another.test/ws","campus.test","?relay=x"));
  assert.throws(()=>tagEndpoint("ws://campus.test/ws","campus.test"));
  assert.equal(tagEndpoint("ws://127.0.0.1:1188/ws","localhost","?relay=x"),"ws://127.0.0.1:1188/tag");
});
