import test from "node:test";
import assert from "node:assert/strict";
import { canSpot, radarRange } from "../src/games/tag/tag-rules.js";
import { createTagMap, mapCards, mapOffset } from "../src/games/tag/tag-map.js";

test("地図には今の注目札だけを示し、次の札や非公開の札を出さない", () => {
  const cards=[1,2].map(x=>({x,z:0,prize:12,active:true,index:0,value:6}));
  const opts={cards,me:{x:0,z:0},hunt:true,radius:50};
  assert.deepEqual(mapCards(opts),[]);
  opts.focusPrize={card:cards[0]};
  assert.deepEqual(mapCards(opts),[{card:cards[0],highlight:true,d2:1}]);
  cards[0].unavailable=true;
  assert.deepEqual(mapCards(opts),[]);
});
import { FLIGHT_SPEED } from "../src/games/tag/tag-flight.js";

test("飛行中の地図は約4秒先を見せる。相手を遠くまで探すには察知が必要",()=>{
  const spans=[];
  const g=new Proxy({drawImage:(_img,_x,_y,w)=>spans.push(w/2)},{get:(o,k)=>o[k]??(()=>{})});
  const draw=createTagMap({getContext:()=>g},{x:0,z:0,scale:1},[]);
  const run={timers:{},stats:{sense:1}};
  const opts={me:{x:0,z:0,yaw:0},cards:[],others:new Map(),run};
  draw(opts,0,false);
  opts.me.f=1;
  draw(opts,0,false);
  run.timers.sense=5;
  draw(opts,0,false);
  assert.deepEqual(spans.slice(0,2),[68,FLIGHT_SPEED*4]);
  assert.ok(spans[2]>spans[1]);
  assert.equal(radarRange(false,1,true),radarRange(false,1));
  assert.ok(radarRange(true,1,true)>radarRange(true,1));
});

test("隠密は4mを超えると見えない。察知を使うと隠れた相手の発見距離も伸びる",()=>{
  assert.ok(canSpot(true,4,false,1));
  assert.ok(!canSpot(true,7,false,1));
  assert.ok(canSpot(true,7,true,1));
  assert.ok(!canSpot(true,20,true,1));
  assert.ok(canSpot(true,20,true,1.5));
  assert.ok(radarRange(true,1)>radarRange(false,1.8));
});

test("進む方向が地図の上。左に振り向くと元の前方が右に来る",()=>{
  const me={x:-430,z:120,yaw:Math.PI/2};
  const front=mapOffset(me,{x:-440,z:120},1);
  const right=mapOffset(me,{x:-430,z:110},1);
  assert.ok(Math.abs(front.x)<1e-6 && front.y===-10);
  assert.ok(Math.abs(right.y)<1e-6 && right.x===10);
});

const me={x:0,z:0,yaw:0,score:{slots:[2,0,0]}};
const card=(id,opts)=>({record:{id},x:id,z:0,index:0,value:2,active:true,...opts});
test("争奪戦の地図は有効な札だけ。察知で今の枠より高いボーナス札を強調",()=>{
  const cards=[card(1),card(2,{masked:true}),card(3,{unavailable:true}),card(4,{active:false}),
    card(5,{value:6}),card(6,{index:-1,value:0}),card(91,{value:10})];
  const opts={cards,me,hunt:true,radius:70};
  assert.deepEqual(mapCards(opts).map(p=>p.card.record.id),[1,5,6]);
  assert.ok(mapCards(opts).every(p=>!p.highlight));
  assert.deepEqual(mapCards({...opts,sense:true}).filter(p=>p.highlight).map(p=>p.card.record.id),[5]);
});

test("鬼ごっこの地図に取得済みの札や予告前の特別な札を出さない",()=>{
  const opts={me,cards:[card(1),card(2,{special:true}),card(3)],taken:new Set([1]),radius:45};
  assert.deepEqual(mapCards(opts).map(p=>p.card.record.id),[3]);
  assert.deepEqual(mapCards({...opts,prize:true}).map(p=>p.card.record.id),[2,3]);
});

test("地図には鳥・虫・植を描き、自分の矢印に重なる近い札は色だけで示す",()=>{
  const labels=[];
  const g=new Proxy({fillText:text=>labels.push(text)},{get:(o,k)=>o[k]??(()=>{})});
  const draw=createTagMap({getContext:()=>g},{x:0,z:0,scale:1},["blue","yellow","green"]);
  const cards=[card(55),card(-55,{index:1}),card(1,{index:2,z:60}),card(2,{z:-25})];
  const run={timers:{},stats:{sense:1}};
  draw({me,cards,run,others:new Map(),hunt:true},0,false);
  assert.deepEqual(labels,["鳥","虫","植"]);
});

test("鬼ごっこも争奪戦も、北の圃場にいるときは選んだ会場の外周を描く",()=>{
  const area={x:-120,z:-400,radius:480};
  const arcs=[];
  const g=new Proxy({arc:(...args)=>arcs.push(args)},{get:(o,k)=>o[k]??(()=>{})});
  const draw=createTagMap({getContext:()=>g},{x:0,z:0,scale:1},[]);
  for (const hunt of [true,false]) {
    arcs.length=0;
    const run={timers:{},stats:{sense:1},taken:new Set()};
    draw({me:{...me,x:area.x+479,z:area.z},area,cards:[],run,others:new Map(),hunt},0,false);
    assert.ok(arcs.some(([x,y,r])=>Math.abs(x+r)<3 && y===0 && r>500));
  }
});
