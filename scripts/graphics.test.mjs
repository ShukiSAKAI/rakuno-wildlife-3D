import test from "node:test";
import assert from "node:assert/strict";
import { createGraphics, limitScenery, readingFrames } from "../src/world/graphics.js";

test("読み物が開く間と閉じた直後は毎回描き、開いている間だけ背景を毎秒4回に抑える",()=>{
  const draw=readingFrames();
  for(let i=0;i<250;i+=10)assert.equal(draw(i,true),true);
  const painted=[];
  for(let i=250;i<2250;i+=10)if(draw(i,true))painted.push(i);
  assert.deepEqual(painted,[490,740,990,1240,1490,1740,1990,2240]);
  for(let i=2250;i<=2500;i+=5)assert.equal(draw(i,false),true);
  assert.equal(draw(2501,true),true);
});

test("画面サイズや解像度の変更、描画機能の復帰で古い背景を残さない",()=>{
  const draw=readingFrames();
  draw(0,true);draw(240,true);
  assert.equal(draw(260,true),false);
  assert.equal(draw(261,true,true),true);
  assert.equal(draw(270,true),true);
  assert.equal(draw(2,true),true);
  assert.equal(draw(1000,true),true);
  assert.equal(draw(1001,true),false);
  assert.equal(draw(1002,false),true);
});

function samples(graphics, ms, count) {
  for (let i = 0; i < count; i++) graphics.sample(ms);
}

test("60 FPS優先は低画質以下の解像度から始め、50 FPSが続くとさらに軽くする", () => {
  const g = createGraphics("fps");
  assert.ok(g.scale <= createGraphics("low").scale);
  assert.equal(g.settings.shadows || g.settings.grass || g.settings.bloom, false);
  assert.equal(g.settings.distance, 300);
  assert.equal(g.sample(20), false);
  g.sample(16.7);
  assert.equal(g.sample(20), false);
  assert.equal(g.sample(20), true);
  assert.ok(g.scale < g.settings.scale);
  samples(g, 33, 20);
  assert.equal(g.scale, 35);
  assert.equal(g.pixelRatio(1366, 768, 1, false), 0.35);
});

test("安定したら段階的に戻し、直後に遅くなった解像度は避ける", () => {
  const g = createGraphics("fps");
  samples(g, 25, 2);
  const reduced = g.scale;
  samples(g, 16.7, 5);
  assert.ok(g.scale > reduced);
  samples(g, 20, 2);
  samples(g, 16.7, 30);
  assert.equal(g.scale, reduced);
  g.resume();
  samples(g, 16.7, 30);
  assert.equal(g.scale, g.settings.scale);
});

test("個別設定の上限を超えず、影・草・にじみ・遠景は自動調整でも保持する", () => {
  const custom = { scale: 55, distance: 200, shadows: true, grass: false, bloom: true, target60: true };
  const g = createGraphics("custom", custom);
  samples(g, 35, 10);
  assert.equal(g.scale, 35);
  samples(g, 16.7, 40);
  assert.equal(g.scale, 55);
  assert.deepEqual(g.settings, custom);
  const fixed = createGraphics("custom", { ...custom, target60: false });
  assert.equal(fixed.reduceAtStartup(1.1), false);
  samples(fixed, 40, 10);
  assert.equal(fixed.scale, 55);
  assert.equal(fixed.pixelRatio(1366, 768, 1, false), 0.55);
});

test("スマホの自動画質は開始前から負荷を抑え、手動設定とPCには影響しない", () => {
  const phone = createGraphics("auto", null, true);
  const pixels = () => phone.pixelRatio(390, 844, 3, true) ** 2 * 390 * 844;
  assert.ok(pixels() < 600000);
  assert.equal(phone.settings.shadows, false);
  assert.equal(phone.settings.grass, false);
  assert.ok(phone.settings.distance < 900);
  samples(phone, 16, 40);
  assert.equal(phone.scale, 80);
  assert.equal(phone.settings.grass, true);
  samples(phone, 34, 2);
  assert.equal(phone.settings.grass, false);
  samples(phone, 16, 40);
  assert.equal(phone.settings.grass, false);
  assert.equal(createGraphics("auto").scale, 100);
  assert.equal(createGraphics("high", null, true).settings.shadows, true);
  assert.equal(createGraphics("custom", {scale: 95}, true).scale, 95);
});

test("古い設定を読み、従来の自動だけが高・中・低を切り替える", () => {
  for (const mode of ["auto", "high", "mid", "low"]) {
    const g = createGraphics(mode);
    assert.equal(g.mode, mode);
    samples(g, 20, 10);
    assert.equal(g.scale, g.settings.scale);
    samples(g, 35, 20);
    assert.equal(g.level, mode === "auto" ? "low" : mode);
  }
  for (const invalid of [undefined, "__proto__", ["fps"], 3]) assert.equal(createGraphics(invalid).mode, "auto");
  const bad = createGraphics("custom", { scale: -10, distance: 0, grass: "false" });
  assert.equal(bad.scale, 35);
  assert.equal(bad.settings.distance, 900);
  assert.equal(bad.settings.grass, false);
});

test("高精細画面の描画上限を保ち、タブを戻した直後は計測し直す", () => {
  const g = createGraphics("fps");
  assert.equal(g.sample(30), false);
  g.resume();
  assert.equal(g.sample(30), false);
  const width = 1920, height = 1080;
  for (const touch of [true, false]) {
    const ratio = g.pixelRatio(width, height, 2, touch);
    const pixels = width * height * ratio ** 2;
    assert.ok(pixels <= (touch ? 2_000_000 : 3_700_000) * (g.settings.scale / 100) ** 2 + 1);
  }
});

test("散歩の遠景だけを短くし、濃い霧や上空の見通しを変えない", () => {
  const fog = { near: 150, far: 900 };
  limitScenery(fog, 200, true);
  assert.equal(fog.far, 900);
  limitScenery(fog, 200, false);
  assert.equal(fog.far, 200);
  assert.ok(fog.near < fog.far);
  const mist = { near: 12, far: 150 };
  limitScenery(mist, 300, false);
  assert.deepEqual(mist, { near: 12, far: 150 });
});

test("重い背景の直後は窓の操作を優先し、再描画・散歩への復帰を妨げない", () => {
  const draw = readingFrames();
  assert.equal(draw(0, true), true);
  assert.equal(draw(410, true), false);
  assert.equal(draw(460, true), false);
  assert.equal(draw(815, true), false);
  assert.equal(draw(1060, true), false);
  assert.equal(draw(1070, true, true), true);
  assert.equal(draw(1380, true), false);
  assert.equal(draw(1382, false), true);
  assert.equal(draw(1383, true), true);
  assert.equal(draw(2690, true), true);
});

test("遅れて届く描画負荷も検知し、窓を操作できる時間を確保する", () => {
  const draw = readingFrames();
  assert.equal(draw(0,true),true);
  assert.equal(draw(240,true),true);
  assert.equal(draw(260,true),false);
  // 描画しなかったフレームの後に450ms待たされた。
  assert.equal(draw(710,true),false);
  assert.equal(draw(900,true),false);
  assert.equal(draw(1320,true),false);
  assert.equal(draw(1740,true),true);
  assert.equal(draw(2010,true),false);
  assert.equal(draw(2011,false),true);
});

test("重いフレームの後でも、タブに戻るとすぐに描き直す", () => {
  const draw = readingFrames();
  assert.equal(draw(0,true),true);
  assert.equal(draw(550,true),false);
  assert.equal(draw(1450,true),true);
  assert.equal(draw(1452,true),false);
  assert.equal(draw(1454,true,true),true);
});
