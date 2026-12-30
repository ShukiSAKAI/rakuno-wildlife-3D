// 散歩の視点設定。速さの補正は、タッチの操作とマウスの操作で別々に始める。
const profiles = {
  steady:   { x: 95, y: 41, stick: 1.32, start: .25, lag: .087, height: 5.8, out: 6.2, yaw: 1,   turn: 3.4, terrain: .23, lift: 0,   distance: 1 },
  standard: { x:100, y: 76, stick: 1.08, start: .38, lag: .055, height: 8.4, out: 9,   yaw: 2,   turn: 5,   terrain: .30, lift: 0,   distance: 1 },
  slow:     { x: 98, y: 60, stick: 1.14, start: .28, lag: .110, height: 6.7, out: 6.6, yaw: 1.2, turn: 3,   terrain: .28, lift: 1.2, distance: 1.20 },
  quick:    { x:135, y:100, stick:  .93, start: .73, lag: .023, height: 14,  out: 18,  yaw: 2.8, turn: 7.4, terrain: .44, lift: 0,   distance: 1 },
  overhead: { x:105, y: 55, stick: 1.13, start: .32, lag: .072, height: 7.8, out: 7,   yaw: 1.4, turn: 3.5, terrain: .25, lift: 4.5, distance: 1.36 },
};
const clip = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
export const WALK_STICK_LIMIT = .15;

export function createWalkView(prefs, touch, reduced) {
  const profile = () => profiles[prefs.cameraStyle] || profiles.steady;
  const quiet = () => reduced() || !["quick", "standard"].includes(prefs.cameraStyle);
  const gain = () => (profile().x + (touch ? (prefs.cameraStyle === "steady" ? 18 : 26) : 0)) * prefs.lookSpeedX / 10000;
  let speed = 0, ux = 0, uz = 0, edgeTime = 0;
  let lastTime = -Infinity, budget = 0;
  function stop() { speed = ux = uz = edgeTime = 0; }
  function resetLook() { lastTime = -Infinity; budget = 0; }

  // 端で指が少し揺れても歩く・走るを繰り返さない。端まで倒したらすぐに走る。
  function runEdge(magnitude, dt, walking) {
    if (!walking || magnitude <= .95) { edgeTime = 0; return magnitude > .95; }
    edgeTime = magnitude >= .98 ? .16 : Math.min(.16, edgeTime + clip(dt, 0, .05));
    return edgeTime >= .16;
  }
  function stickInput(m) {
    if (m <= WALK_STICK_LIMIT) return 0;
    return m >= .95 ? m : .08 + .87 * ((m - WALK_STICK_LIMIT) / .8) ** profile().stick;
  }
  // 動き出しの速さを時間で積分し、離したらその場で止める。反転は新たな一歩。
  function stepSpeed(target, x, z, dt) {
    const mag = Math.hypot(x, z);
    if (!mag || target <= 0 || !(dt > 0)) { stop(); return 0; }
    const {start, lag} = profile(), nx = x / mag, nz = z / mag;
    const first = !speed || ux * nx + uz * nz < -.2;
    const launch = first ? target * start : Math.min(target, speed);
    speed = target - (target - launch) * Math.exp(-dt / lag);
    ux = nx;
    uz = nz;
    return target + (target - launch) * Math.expm1(-dt / lag) * lag / dt;
  }
  // 入力のあった瞬間だけ回す。端末が大きな移動を一度に通知しても後のフレームには送らない。
  function look(dx, dy, radians, time, out, fixed) {
    const p = profile(), rate = p.turn * (reduced() ? .88 : 1);
    const x = dx * radians * gain();
    const y = fixed ? 0 : dy * radians * p.y * prefs.lookSpeedY / 10000 * (prefs.reverseLook ? -1 : 1);
    budget = Math.min(rate * .072, budget + rate * clip((time - lastTime) * .001, 0, .072));
    lastTime = time;
    const length = Math.hypot(x, y), scale = length > budget ? budget / length : 1;
    budget = Math.max(0, budget - length);
    out.x = x ? x * scale : 0;
    out.y = y ? y * scale : 0;
  }
  function eye(y, target, dt, first, air) {
    const delta = target - y;
    if (y === null || Math.abs(delta) > 8) return target;
    const p = profile(), dead = (1 - p.terrain) * (first ? .026 : .034);
    // わずかな段差では前の高さを保ち、許容幅の外側だけを追う。
    const residual = air ? delta : delta - clip(delta, -dead, dead);
    if (!residual) return y;
    const rate = p.height * (first ? 1.15 : 1);
    const step = residual * -Math.expm1(-dt * (air ? Math.max(rate, 9) : rate));
    const limit = dt * (air ? 19 : quiet() ? 4.7 : 7.4);
    return y + clip(step, -limit, limit);
  }
  function distance(value, clear, full, dt) {
    if (value >= clear - .008) return clear;
    const rate = profile().out;
    return Math.min(clear, value + Math.min(6.35, rate) * dt * Math.max(1, full / 7),
      clear + (value - clear) * Math.exp(-dt * rate));
  }
  function courseTurn(angle, dt, waiting) {
    if (waiting && quiet()) return 0;
    const limit = profile().yaw * dt;
    return clip(Math.atan2(Math.sin(angle), Math.cos(angle)) * -Math.expm1(-3 * dt), -limit, limit);
  }
  let last = null, vehicle = null, offset = null, wasAir = false;
  let footX = NaN, footZ = NaN, before = null, returnPitch = null, pending = 0, liftShift = 0;
  function newPlace(x, z) {
    const jumped = (x - footX) ** 2 + (z - footZ) ** 2 > 18 ** 2;
    footX = x;
    footZ = z;
    if (jumped) {
      last = offset = before = returnPitch = null;
      wasAir = false;
      pending = liftShift = 0;
      stop();
      resetLook();
    }
    return jumped;
  }
  // 乗り降りで足元が移った分だけを補う。普通に歩いて止まった後は流さない。
  function focus(x, z, rider, dt, inAir) {
    if (last && vehicle !== rider && Math.hypot(last.x - x, last.z - z) < 13) offset = {x:last.x - x, z:last.z - z};
    if (offset && vehicle !== rider && (inAir || wasAir)) {
      const m = Math.hypot(offset.x, offset.z);
      const scale = Math.min(1, (touch ? .6 : 1.25) / (m || 1));
      offset.x *= scale;
      offset.z *= scale;
    }
    wasAir = inAir;
    vehicle = rider;
    if (offset) {
      const m = Math.hypot(offset.x, offset.z);
      const scale = m < .018 ? 0 : 1 - Math.min(m, dt * (quiet() ? 4.6 : 7.9), m * -Math.expm1(-dt * 10)) / m;
      x += offset.x *= scale;
      z += offset.z *= scale;
      if (!scale) offset = null;
    }
    return last = { x, z };
  }
  function flightPitch(flying, angle, dt) {
    if (flying) { returnPitch = angle; pending = 0; liftShift = .78; return angle; }
    if (returnPitch !== null) { pending = clip(returnPitch - angle, -.3, .3); returnPitch = null; }
    const remaining = pending * Math.exp(-dt * (quiet() ? 4.8 : 6.2));
    pending = Math.abs(remaining) < .0006 ? 0 : remaining;
    return clip(angle + pending, -Math.PI / 2, Math.PI / 2);
  }
  function view(full, lift, dt, enabled) {
    if (!enabled) { before = null; return { full, lift }; }
    const curve = (a, b) => a + clip((b - a) * -Math.expm1(-9 * dt), -dt * 9, dt * 9);
    if (before && Math.abs(before.full - full) < 40) {
      full = curve(before.full, full);
      lift = liftShift > 0 ? before.lift + clip((lift - before.lift) * -Math.expm1(-5 * dt), -dt * 3.6, dt * 3.6) : curve(before.lift, lift);
      liftShift = Math.max(0, liftShift - dt);
    }
    return before = { full, lift };
  }
  return {
    get fixed() { return prefs.cameraStyle === "overhead"; },
    get gentle() { return prefs.cameraStyle === "slow"; },
    get quiet() { return quiet(); },
    get profile() { return profile(); },
    get gain() { return gain(); },
    get pullRate() { return quiet() ? 3.6 : 7.5; },
    resetLook, look, stop, runEdge, stepSpeed, stickInput, eye, distance, courseTurn, newPlace, focus, flightPitch, view,
  };
}

// 一歩を最大15cmに区切る。自動散歩は障害物の手前で止まり、手動では壁に沿って進む。
export function walkPoint(player, targetX, targetZ, feet, blockedAt, groundAt, slide = false, follow = true) {
  let x = player.x, z = player.z;
  const count = Math.max(1, Math.ceil(Math.hypot(targetX - x, targetZ - z) / .15));
  const dx = (targetX - x) / count, dz = (targetZ - z) / count;
  for (let i = 1; i <= count; i++) {
    const nx = !slide && i === count ? targetX : x + dx;
    const nz = !slide && i === count ? targetZ : z + dz;
    if (!blockedAt(nx, nz, feet)) { x = nx; z = nz; }
    else if (!slide) return null;
    else if (dx && !blockedAt(nx, z, feet)) x = nx;
    else if (dz && !blockedAt(x, nz, feet)) z = nz;
    else break;
    // 板の下の地面ではなく、一つ前の段を基準にする。落下中は床を追わない。
    if (follow && i < count) {
      const h = groundAt(x, z, feet);
      if (feet - h > .75) follow = false;
      else feet = h;
    }
  }
  return { x, z, feet };
}

// 最初の一瞬だけ乗り手と相棒を一緒に持ち上げる。着地・写真・通信の座標は動かさない。
export function drawTakeoff(mount, rider, age, draw) {
  const shift = 2.2 * (1 - clip(age / .24, 0, 1)) ** 2;
  if (!shift) return draw();
  const before = mount.position.y, seat = rider.position.y;
  mount.position.y -= shift;
  rider.position.y -= shift;
  try {
    return draw();
  } finally {
    mount.position.y = before;
    rider.position.y = seat;
    mount.updateMatrixWorld(true);
    rider.updateMatrixWorld(true);
  }
}