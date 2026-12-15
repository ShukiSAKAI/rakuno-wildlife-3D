import test from "node:test";
import assert from "node:assert/strict";
import { AREAS, getArea } from "../src/games/tag/tag-areas.js";
import { makeRound } from "../src/games/tag/tag-round.js";
import { arenaSlots, pickCount } from "../src/games/tag/tag-match.js";
import { makeHunt, newHuntScore } from "../src/games/hunt/hunt-match.js";
import { createPractice } from "../src/games/tag/tag-practice.js";
import { protectZone, botRoster } from "../src/games/tag/tag-npc.js";
import { npcTerrain } from "../server/src/npc-terrain.js";

for (const rule of ["normal","grow","hunt"]) {
  test(rule+"　ひとりで練習するときは各会場の定員まで別々のNPCが出発する",()=>{
    for (const id of Object.keys(AREAS)) {
      const area=getArea(id,rule);
      const n=area.limit;
      const players=[{id:"me",name:"自分"},...botRoster(rule,n-1)];
      assert.equal(players.length,n);
      assert.equal(new Set(players.map(p=>p.id)).size,n);
      assert.equal(new Set(players.map(p=>p.name)).size,n);
      assert.equal(players[1].name,rule==="hunt" ? "ハヤト" : "カケル");
      const hunt=rule==="hunt" && makeHunt(42,area.id);
      const onis=hunt ? [] : players.slice(1,1+pickCount(rule,0,n)).map(p=>p.id);
      const {members}=makeRound(players,onis,rule);
      const cards=hunt ? hunt.cards.map(c=>({...c,record:c})) :
        arenaSlots(42,area.id).slice(0,-1).map((c,id)=>({...c,record:{id}}));
      const makeBot=createPractice(npcTerrain,cards,42,area,1);
      const spawns=hunt ? hunt.spawns : area.spawns;
      members.forEach((p,i)=>{
        Object.assign(p,spawns[i]);
        if (hunt) p.score=newHuntScore();
      });
      const state={gather:true,hunters:members.filter(p=>p.it),runners:members.filter(p=>!p.it)};
      const bots=members.slice(1).map(p=>makeBot(p,p.run));
      for (let i=0;i<10;i++) for (const bot of bots) bot.step(.05,i*.05,state);
      for (const bot of bots) bot.dispose();
      for (let i=1;i<n;i++) {
        const p=members[i], start=spawns[i];
        assert.ok(Math.hypot(p.x-start.x,p.z-start.z)>0,area.id+" "+p.name);
      }
    }
  });
}

for (const rule of ["grow","normal"]) {
  test(rule+"　鬼と逃走者のどちらか片方でも円内ならタッチできない",()=>{
    const round=makeRound([{id:"me"},...botRoster(rule,1)],["npc0"],rule);
    const [runner,oni]=round.members;
    const focus={card:{x:0,z:0},open:false};
    function step(time,x,y,card=focus) {
      for (const p of round.members) {
        Object.assign(p,{x:p.it?x:y,z:0,y:0});
        protectZone(p,p,card,time);
      }
      round.practiceTags(time*1000,time);
    }
    step(1,20,20.2);
    assert.equal(oni.catches,0);
    assert.equal(runner.safeUntil,undefined);
    step(2,20.2,20);
    assert.equal(oni.catches,0);
    step(2.2,21,21);
    assert.equal(runner.safeUntil,5.2);
    step(5.19,21,21);
    assert.equal(oni.catches,0);
    step(5.2,21,21);
    assert.equal(oni.catches,1);
  });
}

test("札が消えた後の3秒は逃走者だけを守る",()=>{
  const focus={card:{x:0,z:0},open:true};
  for (const it of [false,true]) {
    const p={it,x:0,z:0};
    assert.ok(protectZone(p,p,focus,2));
    assert.equal(protectZone(p,p,null,2.1),!it);
    assert.equal(protectZone(p,p,null,5.09),!it);
    assert.equal(protectZone(p,p,null,5.1),false);
  }
});

test("中継用の地形では全会場の出発地点と札が壁に埋もれず、足元とのずれが小さい",()=>{
  for (const [id,area] of Object.entries(AREAS)) {
    for (const {x,y,z} of [...area.spawns,...arenaSlots(1,id),...makeHunt(1,id).cards]) {
      assert.ok(!npcTerrain.blockedAt(x,z,y),id);
      assert.ok(Math.abs(npcTerrain.groundAt(x,z,y)-y)<1.2,id);
    }
  }
});
