import test from "node:test";
import assert from "node:assert/strict";
import {describePins,groupPins,pinPriority,pinStyle,fanSlots,markerNameRect} from "../src/observations/marker-plan.js";
import {LENS_UNLOCK,lensPower,compassName} from "../src/walk/binoculars.js";

const now=Date.parse("2026-12-18T15:01:00Z");
const cards=[0,1,2,3,4,5].map(i=>Object.freeze({id:i+1,x:i-1.4,z:0,name:"記録"+i,photo:"photo",added:i<3?"2026-12-06":"2026-12-05"}));
const leaves={
  index:{byId:new Map(cards.map(o=>[o.id,o])),level:()=>4},
  data:{photos:{1:{t:now}},favorites:[cards[1],cards[2]].reduce((m,o)=>({...m,[o.name]:true}),{})},
  registered:name=>name===cards[0].name, owns:o=>o.id===1,available:()=>true,entry:()=>null
};
const goals=[
  {name:cards[1].name,records:[cards[1]],hidden:true,locate:true},
  {name:cards[2].name,records:[cards[2]],hidden:false,locate:true}
];
const info=describePins(cards,leaves,goals,now);

test("束の先頭は案内の出ている依頼。同じ位置をずらさず、遠い記録は別の束にする",()=>{
  const {groups,owner}=groupPins([...cards].reverse(),info);
  assert.deepEqual(groups.map(g=>g.map(o=>o.id)),[[3,2,4,5,1],[6]]);
  assert.equal(owner.get(1)[0],cards[2]);
  assert.equal(new Set(groups.flat()).size,cards.length);
  for(const group of groups)for(const card of group)
    assert.ok(Math.abs(card.x-group[0].x)<=2.8);
  assert.deepEqual(groupPins(cards,info).groups,groups);
});
test("名前を伏せた依頼で星や縁の太さ、並び順に正解を出さない",()=>{
  const a=pinStyle(cards[1],info,1);
  assert.equal(a.status,"seek");
  assert.ok(!a.star && !a.weight);
  assert.equal(pinPriority(cards[1],info.get(2),()=>true),pinPriority(cards[3],info.get(4),()=>true));
  assert.equal(pinStyle(cards[2],info,5).status,"quest");
  assert.ok(pinStyle(cards[2],info,5).star);
});
test("収集した日と追加日の境は日本時間。14日目までは新着の葉をつける",()=>{
  assert.equal(pinStyle(cards[0],info,1).stamp,"12/19");
  assert.equal(info.get(3).fresh,true);
  assert.equal(info.get(4).fresh,false);
  for(const date of [null,"2027-01-01","2026-12-05"]){
    assert.ok(!describePins([{...cards[1],added:date}],leaves,[],now).get(2).fresh);
  }
});
test("写真をめくる前後は重複せず、たくさん重なっても一度に3枚まで",()=>{
  for(let n=2;n<50;n++)for(let i=0;i<n;i++){
    const slots=fanSlots(n,i);
    assert.equal(slots.length,Math.min(n,3));
    assert.equal(new Set(slots).size,slots.length);
    assert.ok(slots.includes(i)&&slots.every(s=>s>=0&&s<n));
  }
});
test("双眼鏡は15種、2倍から10倍。北を正面に東西を取り違えない",()=>{
  assert.equal(LENS_UNLOCK,15);
  assert.deepEqual([-10,7.5,11,NaN].map(lensPower),[2,7.5,10,2]);
  assert.deepEqual([0,-Math.PI/2,Math.PI,Math.PI/2,-4*Math.PI].map(compassName),["北","東","南","西","北"]);
});

test("写真の名札は普段は下に置き、主人公の顔に重なる場合は上に寄せる",()=>{
  const face={left:166,top:373,right:224,bottom:432};
  assert.deepEqual(markerNameRect(183,362,98,23,390,844,[],null,274,42),
    {left:134,right:232,top:362,bottom:385});
  assert.deepEqual(markerNameRect(183,362,98,23,390,844,[],face,274,42),
    {left:134,right:232,top:244,bottom:267});
  const note={left:10,right:352,top:180,bottom:310};
  const side=markerNameRect(183,362,98,23,390,844,[note],face,274,42);
  assert.ok(side.left>face.right && side.right<390);
  assert.equal(markerNameRect(183,362,98,23,390,844,[note,side],face,274,42).right<face.left,true);
  assert.equal(markerNameRect(183,362,228,23,390,844,[note],face,274,42),null);
});
test("画面外、測定前、ほかの操作と重なる名札にはタップ判定を作らない",()=>{
  const at=(x,y,w,h,occupied=[])=>markerNameRect(x,y,w,h,320,568,occupied,null,140,30);
  for(const args of [[5,98,100,26],[101,567,110,26],[160,92,0,24],[NaN,97,99,25]])assert.equal(at(...args),null);
  const other=at(107,92,102,28);
  assert.equal(at(145,94,74,26,[other]),null);
  assert.ok(at(207,94,74,26,[other]));
});
