import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createGrowth, BASE, TRAITS, XP, boostText, walkMobility } from "../src/observations/growth.js";

const groups = new Map([
  ["エゾリス", "Mammalia"], ["トノサマバッタ", "Insecta"],
  ["トビ", "Aves"], ["シラカンバ", "Plantae"],
]);
const groupOf = name => groups.get(name) || "Other";

test("開発者の散歩は登録なしでも全技を使え、能力の設定や本来の進み具合を変えない", () => {
  for (const n of [0, 30, 75, 100, 150]) {
    const g = createGrowth(groupOf, Array.from({ length: n }, (_, i) => "草" + i));
    const before = structuredClone(g.state);
    for (const enabled of [true, false]) {
      assert.deepEqual(walkMobility(g.state, enabled, true), {
        jumps: 4, jumpLabel: "四段ジャンプ", web: true, next: null,
        air: {lens:true,scan:true,dive:true,glide:true,dash:2,reach:90,chain:true,lift:true,fast:true,hold:true,leap:true},
      });
    }
    assert.deepEqual(g.state, before);
    assert.deepEqual(walkMobility(g.state, true, false), before.mobility);
    assert.deepEqual(walkMobility(g.state, false, false), createGrowth(groupOf).state.mobility);
  }
});

test("散歩の技は野帳の種類数から復元し、新しく覚えたときにだけ知らせる", () => {
  for (const [count, before, jumps, web, label] of [
    [30, 1, 2, false, "二段ジャンプ"], [75, 2, 3, false, "三段ジャンプ"],
    [100, 3, 3, true, "糸"], [150, 3, 4, true, "四段ジャンプ"],
  ]) {
    const names = Array.from({ length: count - 1 }, (_, i) => "草" + i);
    const g = createGrowth(groupOf, [...names, names[0]]);
    assert.equal(g.state.mobility.jumps, before);
    assert.equal(g.state.mobility.web, count > 100);
    assert.equal(g.state.mobility.next.label, label);
    assert.equal(g.state.mobility.next.count, count);
    assert.equal(g.register(names[0]), null);
    assert.equal(g.register("トビ").skill, label);
    assert.equal(g.state.mobility.jumps, jumps);
    assert.equal(g.state.mobility.web, web);
    assert.deepEqual(createGrowth(groupOf, [...names, "トビ"]).state.mobility, g.state.mobility);
    assert.equal(g.register("エゾリス").skill, null);
    if (count === 150) assert.equal(g.state.mobility.next.count,175);
  }
});

test("空の図鑑では補正がなく、初登録だけで経験値が増える", () => {
  const g = createGrowth(groupOf);
  assert.deepEqual(g.state.effects, BASE);
  assert.equal(g.state.xp, 0);
  assert.equal(g.register(""), null);
  const gain = g.register("エゾリス");
  assert.equal(gain.special, true);
  assert.equal(gain.trait.id, "run");
  assert.equal(g.state.xp, 10);
  const before = g.state;
  assert.equal(g.register("エゾリス"), null);
  assert.equal(g.state, before);
  assert.ok(g.state.effects.speed > 1);
});

test("3種類と8種類でレベルが上がり、獲得済みの能力も伸びる", () => {
  const g = createGrowth(groupOf, ["エゾリス", "トビ"]);
  assert.equal(g.state.level, 1);
  assert.equal(g.state.next, 30);
  const speed = g.state.effects.speed;
  assert.equal(g.register("シラカンバ").levelUp, true);
  assert.ok(g.state.effects.speed > speed);
  assert.equal(g.state.effects.jump, 1);
  assert.equal(g.state.next, 80);
  for (let i = 4; i <= 7; i++) assert.equal(g.register("種" + i).levelUp, false);
  assert.equal(g.state.level, 2);
  assert.equal(g.register("トノサマバッタ").level, 3);
  assert.equal(g.state.next, 150);
});

test("保存済みの図鑑と一つずつ登録した結果が一致し、別の試合には持ち込まない", () => {
  const names = [...groups.keys(), "トビ", "エゾリス"];
  const saved = createGrowth(groupOf, names);
  const walk = createGrowth(groupOf);
  for (const name of names.reverse()) walk.register(name);
  assert.deepEqual(walk.state, saved.state);
  assert.equal(saved.state.xp, 4 * XP);
  const round = createGrowth(groupOf);
  assert.deepEqual(round.state.effects, BASE);
  round.register("トビ");
  assert.deepEqual(walk.state, saved.state);
});

test("分類ごとに伸びる能力が変わり、上限を越えない", () => {
  const expected = {
    run: ["Mammalia", "Reptilia"], jump: ["Insecta", "Arachnida", "Amphibia"],
    float: ["Aves"], range: ["Plantae", "Fungi", "Other"],
  };
  for (const { id, species, max, bonus } of TRAITS) {
    for (const category of expected[id]) {
      const g = createGrowth(() => category);
      assert.equal(g.register("初めての種").trait.id, id);
      assert.equal(g.state.stats[id].special, false);
      const sameGroup = g.state.stats[id].value;
      const one = createGrowth(groupOf, [species]).state.stats[id];
      assert.equal(one.special, true);
      assert.ok(Math.abs(one.value - sameGroup - bonus) < 1e-6);
      g.register(species);
      for (let i = 0; i < 1000; i++) g.register(String(i));
      assert.ok(g.state.stats[id].value <= max + bonus);
    }
  }
});

test("4種類の特典を反映し、ジャンプの高さと落下中の重力を別々に補正する", () => {
  const { stats, effects } = createGrowth(groupOf, [...groups.keys()]).state;
  assert.equal(effects.speed, 1 + stats.run.value / 100);
  assert.ok(Math.abs(effects.jump ** 2 - 1 - stats.jump.value / 100) < 1e-6);
  assert.equal(effects.gravity, 1 - stats.float.value / 100);
  assert.equal(effects.range, stats.range.value);
});

test("特典の4種に対応する観察写真と分類がある", () => {
  const data = JSON.parse(readFileSync(new URL("../data/observations.json", import.meta.url), "utf8"));
  for (const [name, group] of groups) {
    assert.ok(data.observations.some(o => o.name === name && o.iconic === group && o.photo), name);
  }
});

test("表示が同じでも新しい種を登録するたびに実際の距離が伸びる", () => {
  const g = createGrowth(() => "Plantae", Array.from({ length: 200 }, (_, i) => "植物" + i));
  const before = g.state.effects.range;
  g.register("シロツメクサ");
  assert.equal(boostText("range", before), boostText("range", g.state.effects.range));
  assert.ok(g.state.effects.range > before);
});
