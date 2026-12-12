import test from "node:test";
import assert from "node:assert/strict";
import { AREAS } from "../tag-areas.js";
import { makeRound } from "../tag-round.js";
import { arenaSlots } from "../tag-match.js";
import { makeHunt } from "../hunt-match.js";
import { protectZone, botRoster } from "../tag-npc.js";
import { npcTerrain } from "../server/src/npc-terrain.js";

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
