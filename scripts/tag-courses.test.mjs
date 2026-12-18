import test from "node:test";
import assert from "node:assert/strict";
import {COURSES,trial,courseRun,bestRun,optionsFor} from "../src/games/tag/tag-courses.js";

const find=id=>COURSES.find(c=>c.id===id);
function run(id){
  const step=trial(find(id));
  const p={x:0,y:0,z:0,yaw:0,run:{species:new Set(),taken:new Set()},score:{sets:0,slots:[]}};
  return (s={},change={},ms=1000)=>step(Object.assign(p,change),s,.05,ms);
}
test("13 courses isolate opponents and rules",()=>{
  assert.equal(new Set(COURSES.map(c=>c.id)).size,13);
  for(const c of COURSES){
    const o=optionsFor(c,"north",1,true);
    assert.equal(o.fill,["chase","escape"].includes(c.id)?2:1);
    assert.equal(o.rule,c.id==="hunt"?"hunt":"normal");
    assert.equal(o.duration,120);
  }
});
test("movement requires the corresponding action and flight ends on dismount",()=>{
  for(const [id,key] of Object.entries({web:"hooked",glide:"gliding",swoop:"swooping",dash:"boosting",flight:"flying",hide:"hidden"})){
    const tick=run(id);
    for(let x=0;x<200;x+=4)assert.equal(tick({grounded:true},{x}).done,false);
    let done=false;
    for(let x=200;x<200+find(id).target;x+=4)
      done=tick({[key]:true,grounded:id==="dash"},{x,h:id==="hide"}).done;
    assert.equal(done,id!=="flight",id);
    if(id==="flight")assert.ok(tick().done);
  }
});
test("air actions require correct sequence",()=>{
  const j=run("jump"),d=run("dive"),p=run("parkour");
  assert.ok(!j({airJump:3}).done);
  assert.ok(j({airJump:4}).done);
  d({},{y:8});
  assert.ok(!d({grounded:true},{y:0}).done);
  d({},{y:8});
  d({diving:true},{y:4});
  assert.ok(d({grounded:true},{y:0}).done);
  p({boosting:true,grounded:true});
  p({airJump:2});
  p({gliding:true});
  assert.ok(p({grounded:true}).done);
});
test("escape requires time, cards and survival; chase, species and sets are independent",()=>{
  const tick=run("escape");
  assert.ok(!tick({}, {},16000).done);
  assert.ok(!tick({}, {run:{taken:new Set([1,2,3])}},14999).done);
  assert.ok(tick({}, {},15000).done);
  assert.ok(tick({}, {it:true},16000).failed);
  assert.ok(run("cards")({}, {run:{species:new Set([1,2,3,4,5])}}).done);
  assert.ok(run("chase")({}, {catches:1}).done);
  assert.ok(run("hunt")({}, {score:{sets:1,slots:[]}}).done);
});
test("ghost follows personal best and ignores broken data",t=>{
  const data=new Map();
  const old=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}});
  t.after(()=>{if(old)Object.defineProperty(globalThis,"localStorage",old);else delete globalThis.localStorage});
  const play=()=>courseRun(find("jump"),"north").update;
  const p={x:0,y:0,z:0,yaw:0};
  const a=play();
  a(p,{},.02,100);
  assert.ok(a({...p,x:6},{airJump:4},.02,500).record);
  const b=play();
  b(p,{},.02,300,{place:g=>assert.equal(g.x,3)});
  b(p,{airJump:4},.02,700,{remove(){}});
  assert.equal(bestRun("north","jump").ms,500);
  assert.equal(bestRun("campus","jump"),undefined);
  data.set([...data.keys()][0],'{"ms":400,"path":[null]}');
  assert.equal(bestRun("north","jump"),undefined);
});

import {CHALLENGES,courseTime,courseKey,medal,clearStartYaw,courseGuide} from "../src/games/tag/tag-courses.js";

function practical(id){
  const {update}=courseRun(CHALLENGES.find(c=>c.id===id),"test");
  let ms=0;
  const p={x:0,y:0,z:0,yaw:0,run:{species:new Set(),taken:new Set()}};
  return (s={},x=0,y=0,values={},time=ms+50)=>update(Object.assign(p,values,{x,y}),s,.05,ms=time,{});
}
const ground={grounded:true},dash={...ground,boosting:true};

test("practical: separate records and inclusive medal thresholds",()=>{
  assert.equal(CHALLENGES.length,13);
  for(const c of CHALLENGES){
    assert.notEqual(courseKey("north",c.id,true),courseKey("north",c.id));
    assert.equal(medal(c,c.gold*1000),"金");
    assert.equal(medal(c,c.gold*1600),"銀");
    assert.equal(medal(c,c.gold*1600+1),"銅");
  }
});
test("practical: turn back to finish, running away adds no return progress",()=>{
  const step=practical("dash");
  for(let x=0;x<=52;x++)assert.ok(!step(dash,x).done);
  assert.match(step(dash,53).tip,/0\/18/);
  for(let x=52;x>8;x--)assert.ok(!step(dash,x).done);
  assert.ok(step(ground,8).done);
  for(const exit of [20,30]){
    const fly=practical("flight");
    fly(ground);
    for(let x=0;x<=122;x+=2)fly({flying:true},x,12);
    for(let x=120;x>=exit;x-=2)fly({flying:true},x,12);
    assert.equal(fly(ground,20).done,exit===20);
  }
});
test("practical: four jumps need a clean landing away from takeoff",()=>{
  const tick=practical("jump");
  tick(ground);
  for(const x of [0,12]){
    assert.ok(!tick({airJump:4},x,10).done);
    assert.equal(tick(ground,x).done,x===12);
  }
  tick({hooked:true},14,5);
  tick({airJump:4},32,10);
  assert.ok(!tick(ground,35).done);
});
test("practical: glide, parkour and dive require a final dive",()=>{
  for(const id of ["glide","parkour"]){
    for(const finish of [false,true]){
      const tick=practical(id);
      for(let x=0;x<=14;x++)tick(dash,x);
      tick({airJump:2},15,10);
      for(let x=16;x<=45;x++)tick({gliding:true},x,8);
      tick({diving:finish},46,6);
      assert.equal(tick(ground,47).done,finish);
    }
  }
  const dive=practical("dive");
  dive(ground);dive({airJump:3},0,10);dive({diving:true},0,5);
  assert.ok(dive(ground).done);
});
test("practical: separate hooks, sprint before and after swoop",()=>{
  const web=practical("web");
  web(ground);
  for(let x=1;x<=24;x++)web({hooked:true},x);
  assert.ok(!web(ground,24).done);
  for(let x=25;x<=36;x++)web({hooked:true},x);
  assert.ok(web(ground,36).done);
  const swoop=practical("swoop");
  for(let x=0;x<=12;x++)swoop(dash,x);
  for(let x=13;x<=26;x++)swoop({swooping:true},x);
  for(let x=27;x<38;x++)assert.ok(!swoop(dash,x).done);
  assert.ok(swoop(dash,38).done);
});
test("practical: collection, pursuit, hiding and escape",()=>{
  const run={species:new Set(Array(12).keys()),taken:new Set(Array(7).keys())};
  assert.ok(practical("cards")({},0,0,{run}).done);
  assert.ok(practical("hunt")({},0,0,{score:{sets:2,slots:[]}}).done);
  const chase=practical("chase");
  assert.ok(!chase({},0,0,{catches:1}).done);
  assert.ok(chase({sensed:true},0,0,{catches:1}).done);
  const escape=practical("escape");
  assert.ok(!escape({},0,0,{run},31000).done);
  assert.ok(escape({},0,0,{h:1}).done);
  assert.ok(escape({},0,0,{it:true}).failed);
  const hide=practical("hide");
  hide(ground,0,0,{run});
  for(let x=1;x<=21;x++)assert.ok(!hide(dash,x,0,{h:1}).done);
  run.taken.add(8);run.taken.add(9);
  assert.ok(hide(dash,22).done);
});

test("practical: keep a clear heading, turn away from walls",()=>{
  const p={x:0,z:0,yaw:0},area={...p,radius:90};
  const ctx={groundAt:()=>0,blockedAt:()=>false};
  assert.equal(clearStartYaw(p,area,ctx),0);
  ctx.blockedAt=(x,z)=>z<-32&&Math.abs(x)<10;
  assert.notEqual(clearStartYaw(p,area,ctx),0);
});

test("guidance prefers open ground and skips collected species and completed slots",()=>{
  const ctx={groundAt:()=>0,blockedAt:(x,z)=>x>2&&z===0};
  const p={x:0,z:0,run:{taken:new Set(),species:new Set([1])},score:{slots:[1,0,0]}};
  const cards=[1,2,3,4,5].map(n=>({x:0,z:n*4,y:0,active:true,index:n%3,record:{id:n,taxonId:n}}));
  cards[0].index=0;cards[1].y=12;cards[2].x=5;cards[2].z=0;
  const collect=courseGuide("cards",cards,ctx);
  assert.equal(collect(p,0),cards[3]);
  p.run.species.add(4);
  assert.equal(collect(p,.1),cards[4]);
  const hunt=courseGuide("hunt",cards,ctx);
  assert.equal(hunt(p,0),cards[3]);
  p.score.slots[1]=1;
  assert.equal(hunt(p,.1),cards[4]);
  assert.equal(courseGuide("escape",cards,ctx),undefined);
});
test("hide guide keeps the second card after picking up the first",()=>{
  const cards=[5,55,70].map(x=>({x,z:0,y:0,record:{id:x}}));
  const p={x:0,z:0,run:{taken:new Set()}};
  const guide=courseGuide("hide",cards,{groundAt:()=>0,blockedAt:()=>false});
  assert.equal(guide(p,0),cards[1]);
  p.h=1;p.run.taken.add(55);
  assert.equal(guide(p,.2),cards[2]);
});

import {arenaSlots,nearbyCards,canPick} from "../src/games/tag/tag-match.js";
test("indexed pickup preserves card order even at max range across cell boundaries",()=>{
  const cards=arenaSlots(17331,"campus",9),near=nearbyCards(cards);
  for(const c of cards.slice(0,150)){
    for(const dx of [-13.07,0,13.07]){
      const p={x:c.x+dx,y:c.y,z:c.z};
      const eligible=k=>!k.prize&&!k.special&&canPick(k,p,2.15,true);
      assert.deepEqual(near(p).filter(eligible),cards.filter(eligible));
    }
  }
});
test("course display and chase difficulty",()=>{
  assert.equal(courseTime(8001),"8.01秒");
  assert.equal(optionsFor(find("chase")).level,1);
  assert.equal(optionsFor(CHALLENGES.find(c=>c.id==="chase")).level,4);
});
