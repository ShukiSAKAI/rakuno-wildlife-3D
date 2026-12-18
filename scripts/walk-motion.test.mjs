import { test } from "node:test";
import assert from "node:assert/strict";
import { createTreeHooks } from "../src/games/tag/tag-motion.js";
import { createWalkMotion } from "../src/walk/walk-motion.js";

function walk({ trees = [], roof = false, limit = 200 } = {}) {
  const player = { x: 0, y: 1.6, z: 0 };
  const building = { solid: true, top: 12, minX: -8, maxX: 8, minZ: -46, maxZ: -22,
    pts: [[-8,-22], [8,-22], [8,-46], [-8,-46]] };
  const blockedAt = (x, z, y) => roof && z < -22 && z > -46 && Math.abs(x) < 8 && y + .6 < 12;
  const motion = createWalkMotion({
    player, eye: 1.6, buildingFootprints: roof ? [building] : [],
    treeHooks: createTreeHooks({ hooks: trees }), blockedAt,
    groundAt: (x, z, y) => roof && z < -22 && y + .6 >= 12 ? 12 : 0,
    inBounds: (x, z) => Math.hypot(x, z) < limit,
  });
  function pull(fps) {
    for (let i = 0; i < 5 * fps && motion.hooked; i++) {
      const z = player.z;
      motion.step(1 / fps, 0);
      assert.ok(!blockedAt(player.x, player.z, player.y - 1.6));
      assert.ok(Math.abs(player.z - z) <= 30 / fps, "糸で一瞬にして移動しない");
    }
    assert.ok(!motion.hooked);
  }
  return { player, motion, pull };
}

test("着地までに使える回数だけ跳べる。屋上から落ちたときも地上の一段分は使えない", () => {
  const { motion } = walk();
  assert.equal(motion.jump(false, 1), false);
  assert.equal(motion.jump(false, 2), true);
  assert.equal(motion.jump(false, 2), false);
  for (let max = 1; max <= 4; max++) {
    assert.ok(motion.jump(true, max));
    for (let i = 1; i < max; i++) assert.ok(motion.jump(false, max));
    assert.equal(motion.jump(false, max), false);
    motion.land();
    assert.equal(motion.jump(false, max), max > 1);
  }
});

test("糸で屋上の縁を越える。フレームの間隔が違っても壁の中に入らない", () => {
  for (const fps of [20, 60, 120]) {
    const { motion, player, pull } = walk({ roof: true });
    assert.equal(motion.cast(Math.PI, 0), false);
    assert.ok(motion.cast(0, .35));
    pull(fps);
    assert.ok(player.z < -22 && player.z > -26);
    assert.ok(player.y >= 12 + 1.6 && player.y < 16);
  }
});

const tree = { x: 0, y: 10, z: -33 };
test("木まで引き寄せ、途中で離せる。糸を使っただけではジャンプ回数は戻らない", () => {
  const { player, motion, pull } = walk({ trees: [tree] });
  motion.jump(true, 2);
  motion.jump(false, 2);
  assert.ok(motion.cast(0, .2));
  for (let i = 0; i < 10; i++) motion.step(.02, 0);
  assert.ok(player.y > 1.6 && player.z < 0 && player.z > -15);
  motion.release();
  const here = { ...player };
  motion.step(.05, 0);
  assert.deepEqual(player, here);
  assert.equal(motion.jump(false, 2), false);
  assert.ok(motion.cast(0, .2));
  pull(60);
  assert.ok(player.y > tree.y && player.z < -31);
});

test("射程外の枝や地図の外に引っ張られない。途中で跳ぶと糸を離す", () => {
  assert.equal(walk({ trees: [{ ...tree, z: -120 }] }).motion.cast(0, 0), false);
  assert.equal(walk({ trees: [tree], limit: 15 }).motion.cast(0, 0), false);
  const { motion } = walk({ trees: [tree] });
  assert.ok(motion.cast(0, 0));
  assert.ok(motion.jump(false, 2));
  assert.equal(motion.hooked, false);
});

test("長い糸は従来の射程を超え、90mより遠い枝には掛からない", () => {
  const near=walk({trees:[{...tree,z:-80}]}),far=walk({trees:[{...tree,z:-92}]});
  assert.equal(near.motion.cast(0,.12),false);
  assert.ok(near.motion.cast(0,.12,{reach:90}));
  near.pull(60);
  assert.ok(near.player.z < -79);
  assert.equal(far.motion.cast(0,.12,{reach:90}),false);
});

test("糸をかけ継いでも、3本目の木まで勝手に進まない", () => {
  for(const chain of [true,false]) {
    const trees=[tree,{...tree,z:-66},{...tree,z:-99}];
    const {player,motion,pull}=walk({trees});
    assert.ok(motion.cast(0,.24,{reach:90,chain}));
    pull(60);
    assert.ok(Math.abs(player.z-(chain?-66:-33))<.4,"z="+player.z);
  }
});
