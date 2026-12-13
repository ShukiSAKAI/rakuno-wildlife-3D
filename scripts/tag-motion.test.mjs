import { test } from "node:test";
import assert from "node:assert/strict";
import { hunterSkills } from "../src/games/tag/tag-match.js";
import { createTagMotion, tappedHook } from "../src/games/tag/tag-motion.js";
import { createTagInput } from "../src/games/tag/tag-input.js";

function building(distance, top, depth = 20, minX = -10, maxX = 10) {
  const minZ = -distance - depth, maxZ = -distance;
  return {
    minX, maxX, minZ, maxZ, top, solid: true,
    pts: [[minX, maxZ], [maxX, maxZ], [maxX, minZ], [minX, minZ], [minX, maxZ]],
  };
}

function arena({ roofs = [], height = () => 0, start = 0, radius = 200, fps = 60 } = {}) {
  const eye = 1.6;
  const player = { x: 0, y: start + eye, z: 0 };
  const inside = (b, x, z) => b.solid && b.minX < x && x < b.maxX && b.minZ < z && z < b.maxZ;
  const blockedAt = (x, z, y) => roofs.some(b => inside(b, x, z) && b.top > y + 0.6);
  const model = createTagMotion({
    player, eye, radius, center: { x: 0, z: 0 }, buildingFootprints: roofs, blockedAt,
    groundAt(x, z, y) {
      let floor = height(x, z);
      for (const b of roofs) if (inside(b, x, z) && b.top <= y + 0.6) floor = Math.max(floor, b.top);
      return floor;
    },
  });
  function run(frames, input = {}, stats = {}) {
    let result;
    for (let i = 0; i < frames; i++) {
      result = model.step(1 / fps, input, stats);
      assert.ok(!blockedAt(player.x, player.z, player.y - eye));
      assert.ok(Math.hypot(player.x, player.z) <= radius + 1e-6);
      assert.ok(Math.hypot(result.speed, result.vy) <= 58.001);
    }
    return result;
  }
  return { run, player, feet: () => player.y - eye };
}

test("急襲は最初の方向へ20m。壁と15秒の待ち時間を守り、役が替わると止まる",()=>{
  for (const fps of [10,30,60,120]) {
    const {run,player}=arena({fps});
    const go={canSwoop:true,swoopTap:true,yaw:0};
    const start=run(1,go);
    assert.ok(start.swooping && start.swoopProgress>0 && start.swoopProgress<1);
    const state=run(fps,{canSwoop:true,yaw:Math.PI});
    assert.equal(state.swoopProgress,1);
    assert.ok(Math.abs(player.z+20)<.001);
    assert.ok(Math.abs(state.swoopCooldown-14)<.001);
    assert.equal(run(1,go).swooping,false);
    assert.ok(run(1,{...go,now:16}).swooping);
    const z=player.z;
    run(fps);
    assert.equal(player.z,z);
    const w=arena({fps,roofs:[building(3,15)]});
    w.run(fps,go);
    assert.ok(w.player.z>-3 && w.player.z<-1);
    const edge=arena({fps,radius:12});
    edge.run(fps,go);
    assert.ok(edge.player.z<=-11 && edge.player.z>=-12);
    const locked=arena({fps});
    locked.run(fps,{swoopTap:true});
    assert.equal(locked.player.z,0);
  }
});

test("鬼のダッシュは消費3割減。底力は20秒、40秒で強まり、捕獲や保護で止まる",()=>{
  const p={it:true,since:5000};
  const power=at=>hunterSkills(p,at,true);
  assert.deepEqual([24999,25000,44999,45000].map(t=>power(t).bear),[0,6,6,12]);
  const s=arena().run(60,{...power(45000),boost:true,z:-1});
  assert.ok(Math.abs(s.energy-87.4)<.001 && s.speed>18);
  p.lastCatch=45100;
  assert.equal(power(45101).bear,0);
  for (const blocked of [{shield:100000},{inZone:true},{f:2}]) {
    const skill=hunterSkills({...p,...blocked},90000,true);
    assert.ok(!skill.canSwoop && !skill.bear);
  }
  assert.ok(!hunterSkills(p,90000,false).canSwoop);
});

test("空中では押し直した回数だけ跳べる。上限を守り、着地すると回数が戻る",()=>{
  for (const jumps of [1,2,3,4]) {
    const {run}=arena();
    for (let i=1;i<=jumps;i++) {
      const s=run(1,{jump:true,jumps});
      assert.ok(s.vy>13);
      assert.equal(s.jumpsLeft,jumps-i);
      assert.equal(s.airJump,i===1 ? 0 : i);
      assert.equal(run(10,{jump:true,jumps}).jumpsLeft,jumps-i);
      run(8,{jumps});
    }
    assert.ok(run(1,{jump:true,jumps}).vy<10);
    assert.equal(run(240,{jumps}).jumpsLeft,jumps);
    assert.ok(run(1,{jump:true,jumps}).vy>13);
  }
});

test("指先の延長線上にある木と屋上だけを手元から狙う。空振り、壁越し、射程外では掛からない",()=>{
  const player={x:0,y:1.6,z:0}, origin={x:1,y:3,z:5};
  const tree={x:9,y:8,z:-20}, roof=building(32,14,10,-19,22);
  const tap=(x,y,z,bs=[roof],range=78)=>{
    const d=Math.hypot(x-1,y-3,z-5);
    return tappedHook({origin,direction:{x:(x-1)/d,y:(y-3)/d,z:(z-5)/d}},bs,
      (x,z,r,visit)=>visit(tree),()=>0,player,range,player,100);
  };
  assert.ok(tap(9,8,-20).tree && tap(9,1,-20).tree);
  assert.equal(tap(-6,6,-32).z,-32);
  assert.equal(tap(9,8,-20,[building(10,12)]).y,12);
  assert.equal(tap(9,8,-20,[building(10,12,1,4,4.65)]),null);
  assert.equal(tap(9,8,-20,[],10),null);
  assert.equal(tap(0,26,-20),null);
});

test("追撃は走力を15％上げ、解除後は元に戻る。成長の上限を超えない",()=>{
  const {run}=arena();
  const stats={speed:1.2};
  const boosted=run(90,{z:-1,pursuit:true},stats);
  assert.ok(Math.abs(boosted.speed-13.8)<.01);
  assert.ok(Math.abs(run(90,{z:-1},stats).speed-12)<.01);
  assert.equal(stats.speed,1.2);
  assert.ok(Math.abs(run(90,{z:-1,pursuit:true},{speed:1.7}).speed-18)<.01);
});

test("追い風は一度だけ全快し、終了すると元の走る速さに戻る", () => {
  const {run}=arena({radius:500});
  assert.ok(run(340,{boost:true,z:-1}).exhausted);
  const first=run(1,{windUntil:16,z:-1});
  assert.equal(first.energy,first.maxEnergy);
  assert.equal(first.exhausted,false);
  const boosted=run(60,{windUntil:16,z:-1,boost:true});
  assert.ok(boosted.energy<90 && boosted.speed>22);
  assert.ok(run(60,{windUntil:16,z:-1,now:16}).speed<10.1);
});

test("加速と速さは別々に伸び、地面の傾斜にならって走る", () => {
  const normal = arena(), upgraded = arena({ height: (x, z) => 0.1 * z });
  const forward = { z: -1 };
  assert.ok(upgraded.run(3, forward, { accel: 1.5 }).speed > normal.run(3, forward).speed);
  const running = upgraded.run(90, forward, { speed: 1.3 });
  assert.ok(running.speed > 12.9 && running.grounded);
  assert.ok(Math.abs(upgraded.feet() - upgraded.player.z * 0.1) < 1e-6);
  assert.ok(upgraded.run(30, { boost: true }, { speed: 1.3 }).speed > running.speed);
});

test("加速の持久力が尽きると止まり、回復力によって使えるまでの時間が縮まる", () => {
  const normal = arena(), fast = arena();
  for (const model of [normal, fast]) {
    const tired = model.run(350, { boost: true });
    assert.equal(tired.energy, 0);
    assert.equal(tired.boosting, false);
  }
  assert.ok(fast.run(60, {}, { recovery: 1.8 }).energy > normal.run(60).energy);
  const full = fast.run(600, {}, { stamina: 1.5 });
  assert.equal(full.maxEnergy, 150);
  assert.equal(full.energy, 150);
});

test("ジャンプの長押しで着地後に再び跳ばず、能力が伸びた分だけ高く跳べる", () => {
  function peak(jump) {
    const a = arena();
    let height = 0;
    for (let i = 0; i < 120; i++) {
      a.run(1, { jump: true }, { jump });
      height = Math.max(height, a.feet());
    }
    assert.equal(a.feet(), 0);
    assert.ok(a.run(1, { jump: true }).grounded);
    a.run(1);
    assert.ok(a.run(1, { jump: true }).vy > 0);
    return height;
  }
  assert.ok(Math.abs(peak(1.6) / peak(1) - 1.6) < 0.02);
});

test("空中では滑空、自由落下、急降下を選べる。滑空を離せば再び落下する", () => {
  const glide = arena({ start: 50 }), fall = arena({ start: 50 }), dive = arena({ start: 50 });
  const g = glide.run(60, { glide: true });
  const f = fall.run(60);
  const d = dive.run(60, { glide: true, dive: true });
  assert.ok(g.gliding && d.diving && !d.gliding);
  assert.ok(glide.feet() > fall.feet() && fall.feet() > dive.feet());
  assert.ok(g.vy > f.vy && f.vy > d.vy);
  assert.ok(glide.run(20).vy < g.vy);
  assert.ok(dive.run(60, { dive: true }).grounded);
});

test("空中制御が上がると、同じ距離を落下する間に進路を変えやすくなる", () => {
  const a = arena({ start: 20 }), b = arena({ start: 20 });
  for (const runner of [a, b]) runner.run(12, { z: -1 });
  a.run(8, { x: 1 });
  b.run(8, { x: 1 }, { air: 1.7 });
  assert.ok(b.player.x > a.player.x);
  assert.equal(a.feet(), b.feet());
});

test("糸は正面の建物に届くときだけ掛かり、持久力は空振りで消費しない", () => {
  const a = arena({ roofs: [building(90, 15)] });
  const miss = a.run(1, { web: true });
  assert.ok(!miss.canHook && !miss.hooked);
  assert.equal(miss.energy, miss.maxEnergy);
  a.run(1);
  assert.ok(a.run(1, { web: true }, { web: 1.8 }).hooked);
  const b = arena({ roofs: [building(20, 15)] });
  assert.ok(!b.run(1, { web: true, yaw: Math.PI }).hooked);
  b.run(1);
  assert.ok(b.run(1, { web: true, yaw: 0.6 }).hooked);
});

test("糸を途中で離すと上昇しながら前に飛び、急降下でも糸を外せる", () => {
  const a = arena({ roofs: [building(40, 24)] });
  assert.ok(a.run(30, { web: true }).hooked);
  const z = a.player.z, y = a.feet();
  const free = a.run(6);
  assert.ok(!free.hooked && free.speed > 18);
  assert.ok(a.player.z < z - 1.8 && a.feet() > y);
  assert.ok(a.run(1, { web: true }).hooked);
  assert.ok(!a.run(1, { web: true, dive: true }).hooked);
});

test("糸を最後まで巻き取ると屋上に着地し、手前の高い壁や屋根を突き抜けない", () => {
  for (const [distance, height] of [[30, 13], [2, 35], [50, 5], [10, 30]]) {
    const a = arena({ roofs: [building(distance, height), building(distance + 30, 4)], fps: 20 });
    const s = a.run(75, { web: true });
    assert.ok(!s.hooked && s.grounded);
    assert.ok(Math.abs(a.feet() - height) < 1e-6);
  }
});

test("屋上から飛び移るときは自分の足元の建物を選ばない", () => {
  const a = arena({ roofs: [building(-3, 10, 23), building(25, 35)], start: 10 });
  const s = a.run(180, { web: true });
  assert.ok(s.grounded);
  assert.ok(Math.abs(a.feet() - 35) < 1e-6);
});

test("壁まで走っても肩を入れる余白が残り、壁沿いや後ろへ動ける", () => {
  const a = arena({ roofs: [building(5, 12)] });
  a.run(100, { z: -1 });
  assert.ok(a.player.z >= -4.75 && a.player.z < -4.60);
  a.run(15, { x: .7, z: -.7 });
  assert.ok(a.player.x > .5 && a.player.z >= -4.75);
  a.run(15, { z: 1 });
  assert.ok(a.player.z > -4);
});

test("描画頻度が変わっても壁を抜けず、試合範囲の外へ走ったり糸を掛けたりできない", () => {
  for (const fps of [20, 30, 60, 120]) {
    const a = arena({ roofs: [building(7, 20, 1)], fps });
    a.run(fps, { boost: true }, { speed: 1.8 });
    assert.ok(a.player.z >= -7 && a.player.z < -6.5);
    const b = arena({ roofs: [building(30, 16)], radius: 12, fps });
    assert.ok(!b.run(1, { web: true }).hooked);
    b.run(fps * 2, { x: 1, boost: true });
    assert.ok(Math.abs(b.player.x - 12) < 1e-6);
  }
});

function touchArena(stats = {}) {
  const a = arena({ roofs: [building(30, 14, 26), building(64, 21)] });
  const input = createTagInput({ x: 0, y: 0 }, true);
  function frame(yaw = 0) {
    const state = a.run(1, input.readInput(yaw, 0), stats);
    input.afterMotion(state);
    return state;
  }
  function tap() { input.hold("web", true); input.hold("web", false); }
  return { frame, tap, hold: input.hold, player: a.player, feet: a.feet };
}

test("糸は一度のタップで引き続け、再タップですぐ外せる。急降下でも解除する", () => {
  const { frame, tap, hold } = touchArena();
  tap();
  for (let i = 0; i < 24; i++) assert.equal(frame().hooked, true);
  tap();
  const released = frame();
  assert.ok(!released.hooked && released.speed > 18);
  assert.equal(frame().hooked, false);
  tap();
  assert.equal(frame().hooked, true);
  hold("dive", true);
  assert.equal(frame().hooked, false);
  hold("dive", false);
  assert.equal(frame().hooked, false);
});

test("糸の空振り後は勝手に掛け直さず、すぐに狙い直して再タップできる", () => {
  const { frame, tap, hold } = touchArena();
  hold("web", true);
  const missed = frame(Math.PI);
  assert.ok(!missed.hooked && missed.energy === missed.maxEnergy);
  for (let i = 0; i < 12; i++) assert.equal(frame().hooked, false);
  hold("web", false);
  tap();
  assert.equal(frame(Math.PI).hooked, false);
  tap();
  assert.equal(frame().hooked, true);
});

test("屋上まで糸を長押ししても次の建物には自動で掛からない", () => {
  const { frame, hold, tap } = touchArena();
  hold("web", true);
  let state = frame();
  assert.ok(state.hooked);
  for (let i = 0; i < 120 && state.hooked; i++) state = frame();
  assert.ok(!state.hooked);
  for (let i = 0; i < 30; i++) {
    hold("web", true);
    state = frame();
    assert.ok(!state.hooked);
  }
  assert.ok(state.canHook);
  hold("web", false);
  tap();
  assert.ok(frame().hooked);
});

test("自動前進中に振り返っても最後まで引けば屋上に着き、着地後は視点の向きへ走る", () => {
  for (const boost of [false, true]) {
    const { frame, tap, hold, feet, player } = touchArena({ air: 1.8, speed: 1.8, web: 1.8 });
    tap();
    hold("boost", boost);
    let state = frame();
    assert.ok(state.hooked);
    for (let i = 0; i < 150 && !state.grounded; i++) state = frame(Math.PI);
    assert.ok(state.grounded && Math.abs(feet() - 14) < 1e-6);
    const z = player.z;
    for (let i = 0; i < 9; i++) frame(Math.PI);
    assert.ok(player.z > z);
  }
});

test("途中で糸を手放したら着地を待たず空中で向きを変えられる", () => {
  const { frame, tap, player } = touchArena({ air: 1.8 });
  tap();
  for (let i = 0; i < 20; i++) frame();
  tap();
  for (let i = 0; i < 20; i++) frame(Math.PI);
  const z = player.z;
  const state = frame(Math.PI);
  assert.ok(!state.grounded && !state.hooked && player.z > z);
});
