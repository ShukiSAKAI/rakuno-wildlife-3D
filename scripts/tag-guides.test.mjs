import test from "node:test";
import assert from "node:assert/strict";
import { guideTargets, guideBox } from "../src/games/tag/tag-guides.js";

function match() {
  const opponents = [
    {it:true, dist:20, x:0, z:-20, spottable:false},
    {it:true, dist:840, x:840, z:0, spottable:true},
    {it:true, dist:810, x:810, z:0, spottable:true},
    {it:false, dist:5, x:0, z:5, spottable:true},
  ];
  return {phase:"chase", me:{it:false}, others:new Map(opponents.entries()),
    run:{timers:{sense:8}}, focusPrize:{card:{x:230, z:40, prize:30, masked:true}, open:false, seconds:12}};
}

test("スマホでは札と秒数だけに縮めても方角と察知先は変わらない",()=>{
  const game=match();
  game.focusPrize.card.team="gold";
  const [prize,sense]=guideTargets(game,7);
  const [small,other]=guideTargets(game,7,true);
  assert.deepEqual(small,{...prize,label:"金札 12秒"});
  assert.deepEqual(other,sense);
  game.focusPrize.open=true;game.focusPrize.card.team="red";
  assert.equal(guideTargets(game,7,true)[0].label,"朱札");
});

test("隠密や古い位置を除き、鬼が交代すれば地図の外からでも追う側と逃げる側を切り替える", () => {
  const g = match();
  const first = guideTargets(g, 7);
  assert.equal(first.length, 2);
  assert.deepEqual(first[1], {key:"tag-sense", kind:"sense", label:"鬼", x:810, z:0});
  g.me.it = true;
  assert.deepEqual(guideTargets(g, 7)[1], {key:"tag-sense", kind:"sense", label:"逃走者", x:0, z:5});
  g.others.delete(3);
  assert.equal(guideTargets(g, 7).length, 1);
  g.me.it = false;
  assert.equal(guideTargets(g, 8).length, 1);
});

test("収集中は鬼の役を明かさない。争奪戦では一番近い人を案内する", () => {
  const g = match();
  g.focusPrize = null;
  g.phase = "prep";
  assert.deepEqual(guideTargets(g, 0), []);
  g.phase = "gather";
  assert.equal(guideTargets(g, 1)[0].label, "相手");
  g.hunt = {};
  assert.equal(guideTargets(g, 1)[0].z, 5);
});

test("注目の札を予告から解禁へ切り替え、取得後や非公開のときは位置を出さない", () => {
  const g = match();
  const prize = g.focusPrize;
  assert.equal(guideTargets(g, 8)[0].label, "注目の札 ＋30点\nあと12秒");
  prize.open = true;
  prize.card.prize = 12;
  assert.equal(guideTargets(g, 8)[0].label, "注目の札 ＋12点\n解禁中");
  prize.card.unavailable = true;
  assert.deepEqual(guideTargets(g, 8), []);
  prize.card.unavailable = false;
  prize.card.claimed = true;
  assert.deepEqual(guideTargets(g, 8), []);
});

test("正面の写真を避け、わずかな向きの変化で案内が左右に飛ばない", () => {
  const bounds = {left:12, top:12, right:378, bottom:800, width:366, height:788};
  const photo = {left:167, right:313, top:245, bottom:391, photo:true};
  const a = guideBox(bounds, [photo], 195, 470, -Math.PI/2, 140, 40);
  assert.ok(a.right < photo.left);
  const b = guideBox(bounds, [], 195, 470, -Math.PI/2+.01, 140, 40, a.reverse);
  assert.equal(a.reverse, b.reverse);
});

test("スマホ縦・横とパソコンで同じ向きの矢印を一周させても、画面内で操作欄を避ける", () => {
  const rect = (left, top, width, height) => ({left,top,width,height,right:left+width,bottom:top+height});
  const overlaps = (a,b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  for (const [w,h] of [[390,844],[320,568],[844,390],[1280,720]]) {
    const bounds = rect(12,12,w-24,h-56);
    const ui = [rect(12,12,Math.min(w-118,246),158), rect(w-99,12,87,103),
      rect(12,h-140,w-24,96)];
    if (w >= 1000) ui.push(rect(w/2-70,h*.4,140,25));
    for (let degree = 0; degree < 360; degree += 3) {
      const a = degree * Math.PI / 180;
      const prize = guideBox(bounds, ui, w/2, h*.55, a, 138, 40);
      const sense = guideBox(bounds, [...ui,prize], w/2, h*.55, a, 121, 34);
      assert.ok(!overlaps(prize, sense), w+"px "+degree);
      for (const box of [prize,sense]) {
        assert.ok(box.left >= bounds.left && box.right <= bounds.right);
        assert.ok(box.top >= bounds.top && box.bottom <= bounds.bottom);
        assert.ok(!ui.some(r=>overlaps(r, box)), w+"px "+degree);
      }
    }
  }
});

test("小さい横画面で左下のスティックと右下のジャンプに案内の距離が隠れない", () => {
  const bounds = {left:5, top:5, right:563, bottom:284, width:558, height:279};
  const ui = [
    {left:5,top:6,right:279,bottom:54}, {left:5,top:58,right:116,bottom:104},
    {left:126,top:63,right:442,bottom:151}, {left:374,top:6,right:560,bottom:93},
    {left:7,top:124,right:57,bottom:174}, {left:10,top:182,right:115,bottom:284},
    {left:449,top:183,right:496,bottom:230}, {left:449,top:235,right:496,bottom:283},
    {left:499,top:173,right:561,bottom:284}
  ];
  for (let degree=0; degree<360; degree+=5) {
    const box=guideBox(bounds,ui,284,207,degree*Math.PI/180,162,34);
    assert.ok(!ui.some(b=>box.left<b.right && box.right>b.left && box.top<b.bottom && box.bottom>b.top), String(degree));
  }
});
