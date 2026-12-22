import test from "node:test";
import assert from "node:assert/strict";
import { PHOTO, LIFT, photoAppearance, photoBlend, photoLift, photoLimit, photoEdgeDistance, pickNearbyMarker } from "../src/observations/marker-photo.js";

test("PCの照準を外したとき、手前の写真が遠い目印に負けない",()=>{
  const far = pickNearbyMarker(null,"遠くの玉",27,false,false);
  const near = pickNearbyMarker(far,"手前の写真",33,true,false);
  assert.equal(near.marker,"手前の写真");
  assert.equal(pickNearbyMarker(near,"別の遠い玉",27,false,false),near);
  assert.equal(pickNearbyMarker(near,"さらに近い写真",22,true,false).marker,"さらに近い写真");
  assert.equal(pickNearbyMarker(far,"範囲の外",42,true,false),far);
  assert.equal(pickNearbyMarker(far,"別の玉",26,false,false).marker,"別の玉");
});

test("タッチでは指に近い順と従来の範囲を保つ",()=>{
  const far = pickNearbyMarker(null,"指先の玉",9,false,true);
  assert.equal(pickNearbyMarker(far,"手前の写真",14,true,true),far);
  assert.equal(pickNearbyMarker(null,"範囲の外",28,true,true),null);
});

test("写真の下端から離れた上辺や角も、見えている縁までの距離で選ぶ", () => {
  assert.equal(photoEdgeDistance(0, 90, 100, .04, 0), 0);
  assert.equal(photoEdgeDistance(0, 103, 100, .04, 0), 7);
  assert.equal(photoEdgeDistance(53, 100, 100, .04, 0), 5);
  assert.equal(photoEdgeDistance(0, -34, 100, .04, 0), 30);
  for (const a of [-.2, .2]) {
    const d = photoEdgeDistance(-120 * Math.sin(a), 120 * Math.cos(a), 100, -.1, a);
    assert.ok(Math.abs(d - 10) < 1e-6);
  }
});

test("写真の片隅が先に上がり、反対に少し傾いてから正面に戻る", () => {
  assert.ok(LIFT.reset > LIFT.near);
  const rest = { angle: 0, lift: 0, scale: 1 };
  assert.deepEqual(photoLift(0, 1), rest);
  const corner = photoLift(0.27, 1), peak = photoLift(0.35, 1);
  assert.ok(corner.angle > peak.angle && peak.angle > 0);
  assert.ok(peak.lift > corner.lift && peak.scale > 1);
  assert.ok(photoLift(0.73, 1).angle < 0);
  assert.deepEqual(photoLift(LIFT.duration, 1), rest);
  assert.deepEqual(photoLift(LIFT.duration + 1, 1), rest);
});

test("左右どちらに引き出しても、紙の下の角が名札にかからない", () => {
  for (let frame = 0; frame <= 120; frame++) {
    const t = LIFT.duration * frame / 120;
    const right = photoLift(t, 1), left = photoLift(t, 2);
    assert.equal(right.angle, -left.angle);
    assert.equal(right.lift, left.lift);
    // タブを中心に回転。紙の下辺はタブの下端より上にある。
    const bottom = right.lift * Math.cos(right.angle) - 0.5 * Math.abs(Math.sin(right.angle));
    assert.ok(bottom >= 0);
  }
});

test("写真が現れる前に読み込み範囲に入り、近づくほど濃く大きくなる", () => {
  let prev = photoAppearance(PHOTO.range);
  assert.equal(prev.opacity, 0);
  assert.ok(PHOTO.range > 36);
  for (let i = PHOTO.range * 10 - 1; i >= 0; i--) {
    const next = photoAppearance(i / 10);
    assert.ok(next.size >= prev.size && next.size - prev.size < 0.011);
    assert.ok(next.opacity >= prev.opacity && next.opacity - prev.opacity < 0.013);
    prev = next;
  }
  assert.equal(photoAppearance(36).opacity, 0);
  assert.equal(photoAppearance(24).opacity, 1);
  assert.ok(photoAppearance(14).size < photoAppearance(7).size);
  assert.deepEqual(prev, { opacity: 1, size: PHOTO.size });
});

test("接近と後退のどちらでも、同じ時間が経てば同じ大きさになる", () => {
  function simulate(fps, from, to) {
    let size = photoAppearance(from).size;
    const goal = photoAppearance(to).size;
    for (let i = 0; i < fps / 5; i++) size += (goal - size) * photoBlend(1 / fps, false);
    assert.ok(size > 0.28 && size < PHOTO.size);
    return size;
  }
  for (const [from, to] of [[40, 4], [4, 40]]) {
    assert.ok(Math.abs(simulate(30, from, to) - simulate(120, from, to)) < 1e-9);
  }
  assert.equal(photoBlend(0, true), 1);
  assert.equal(photoBlend(10, false), photoBlend(0.1, false));
});

test("縦画面でも横画面でも写真は横52%・縦30%以内に収まる", () => {
  for (const [width, height] of [[390, 844], [1100, 690], [360, 900]]) {
    const projection = [1.6 * height / width, 0, 0, 0, 0, 1.6];
    assert.equal(photoLimit(-1, projection), 0);
    for (const depth of [0.1, 1.5, 4, 20]) {
      const max = photoLimit(depth, projection);
      const px = max * projection[5] * height / (2 * depth);
      assert.ok(Math.abs(px - Math.min(width * 0.52, height * 0.3)) < 1e-8);
    }
  }
});
