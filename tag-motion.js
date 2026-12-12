// 鬼ごっこの移動。高さは足元で計算し、散歩と共用の player には目の高さを入れる。
const GRAVITY = 22;
const WEB_COST = 10;
const JUMP_COST = 13;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const gain = n => clamp(n || 1, 1, 1.8);
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

// 視線が建物の外周を横切る位置。手前の縁に糸を掛け、奥の縁で見下ろした先の死角を求める。
function walls(pts, x, z, dx, dz) {
  let first = Infinity, last = 0, crossings = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const ax = pts[j][0] - x, az = pts[j][1] - z;
    const ex = pts[i][0] - pts[j][0], ez = pts[i][1] - pts[j][1];
    const det = dx * ez - dz * ex;
    if (Math.abs(det) < 1e-8) continue;
    const u = (ax * dz - az * dx) / det;
    if (u < 0 || u >= 1) continue;
    const t = (ax * ez - az * ex) / det;
    if (t > 0) {
      first = Math.min(first, t);
      last = Math.max(last, t);
      crossings++;
    }
  }
  return crossings ? { d: first, last, inside: crossings % 2 === 1 } : null;
}

function findRoof(buildings, player, yaw, pitch, range, center, radius) {
  let best = null, score = Infinity;
  const hits = [];
  // まず正面を狙い、左右に少しずれた校舎も候補にする。
  for (const offset of [0, 0.08, -0.08, 0.18, -0.18, 0.31, -0.31, 0.43, -0.43]) {
    if (Math.abs(offset) > score) break;
    const dx = -Math.sin(yaw + offset), dz = -Math.cos(yaw + offset);
    hits.length = 0;
    for (const b of buildings) {
      if (b.minX > player.x + range || b.maxX < player.x - range ||
          b.minZ > player.z + range || b.maxZ < player.z - range) continue;
      const hit = walls(b.pts, player.x, player.z, dx, dz);
      if (hit && hit.d <= range) hits.push({ ...hit, y: b.top });
    }
    hits.sort((a, b) => a.d - b.d || b.y - a.y);
    let skyline = -Infinity;
    for (const { d, last, inside, y } of hits) {
      const dy = y - (player.y - 0.35);
      // 手前の建物の輪郭より下なら、その壁を貫くので選ばない。
      const angle = Math.atan2(dy, d);
      const hidden = angle <= skyline;
      skyline = Math.max(skyline, dy < 0 ? Math.atan2(dy, last) : angle);
      if (hidden || inside) continue; // 自分が立つ屋上の反対側の縁は狙わない
      const x = player.x + dx * d, z = player.z + dz * d;
      if (Math.hypot(x - center.x, z - center.z) > radius ||
          Math.hypot(d, dy) > range || (dy < 0 && d < 5) || angle < -0.75) continue;
      const rank = Math.abs(offset) + 0.38 * Math.abs(angle - pitch) + 0.23 * d / range;
      if (rank < score) { score = rank; best = { x, y, z, dx, dz }; }
    }
  }
  return best;
}

// 屋根と空のどちらを背景にしても糸が読めるように、細い緑の縁を付ける。
function createThread(T, scene) {
  const shape = new T.CylinderGeometry(1, 1, 1, 7, 1, true);
  const thread = new T.Mesh(shape, new T.MeshBasicMaterial({ color: 0xf6f7f3 }));
  const edge = new T.Mesh(shape, new T.MeshBasicMaterial({ color: 0x23392a, side: T.BackSide }));
  const tip = new T.Mesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: 0xe6eee2 }));
  edge.scale.set(1.65, 1, 1.65);
  thread.add(edge);
  thread.visible = tip.visible = false;
  scene.add(thread, tip);
  const up = new T.Vector3(0, 1, 0), from = new T.Vector3(), delta = new T.Vector3();
  return {
    draw(player, yaw, hook, time) {
      thread.visible = tip.visible = !!hook;
      if (!hook) return;
      from.set(player.x + 0.23 * Math.cos(yaw), player.y - 0.35, player.z - 0.23 * Math.sin(yaw));
      delta.set(hook.x, hook.y + 0.06, hook.z).sub(from);
      const length = delta.length(), reach = Math.min(1, time / 0.09);
      const width = 0.022 + length * 0.0007;
      tip.position.copy(from).addScaledVector(delta, reach);
      tip.scale.setScalar(width * 4);
      thread.position.copy(from).addScaledVector(delta, 0.5 * reach);
      thread.scale.set(width, length * reach, width);
      thread.quaternion.setFromUnitVectors(up, delta.normalize());
    },
    dispose() {
      scene.remove(thread, tip);
      shape.dispose(); tip.geometry.dispose();
      thread.material.dispose(); edge.material.dispose(); tip.material.dispose();
    },
  };
}

export function createTagMotion({ THREE, scene, player, eye, groundAt, blockedAt, buildingFootprints, center, radius }) {
  const thread = scene && createThread(THREE, scene);
  const buildings = buildingFootprints.filter(b => b.solid && Number.isFinite(b.top) &&
    !(b.minX > center.x + radius || b.maxX < center.x - radius ||
      b.minZ > center.z + radius || b.maxZ < center.z - radius));
  let vx = 0, vy = 0, vz = 0;
  let grounded = player.y - eye <= groundAt(player.x, player.z, player.y - eye) + 0.05;
  let energy = 100, maxEnergy = 100, rest = 0, tired = false;
  let jumpHeld = false, jumpBuffer = 0, grace = 0;
  let webHeld = false, hook = null, target = null, pullTime = 0, aimWait = 0;
  let landingY = null;
  let boosting = false, gliding = false, diving = false;

  // 自動で壁まで走ったときも体が半分埋まらないよう、進む先に肩幅の半分だけ余白を取る。
  // 離れるときは振り返った先だけ確かめるので、角に立っていても抜け出せる。
  function hitsWall(x, z, high) {
    if (blockedAt(x, z, high)) return true;
    return (x !== player.x && blockedAt(x + .25*Math.sign(x - player.x), z, high)) ||
      (z !== player.z && blockedAt(x, z + .25*Math.sign(z - player.z), high));
  }

  // 足元が通れない壁では、壁に沿う成分だけ残す。着地判定には下がる前の足元も使う。
  function move(dt) {
    const foot = player.y - eye;
    const high = foot + Math.max(0, vy * dt);
    let x = player.x + vx * dt, z = player.z + vz * dt;
    const r = Math.hypot(x - center.x, z - center.z);
    if (r > radius) {
      const nx = (x - center.x) / r, nz = (z - center.z) / r;
      x = center.x + radius * nx; z = center.z + radius * nz;
      const out = Math.max(0, nx * vx + nz * vz);
      vx -= nx * out; vz -= nz * out;
    }
    if (hitsWall(x, z, high)) {
      if (!hitsWall(x, player.z, high)) { z = player.z; vz = 0; }
      else if (!hitsWall(player.x, z, high)) { x = player.x; vx = 0; }
      else { x = player.x; z = player.z; vx = vz = 0; }
    }
    if (Math.hypot(x - center.x, z - center.z) <= radius + 1e-6) {
      player.x = x; player.z = z;
    }
    const floor = groundAt(player.x, player.z, high);
    const y = foot + vy * dt;
    grounded = y <= floor || (grounded && vy <= 0 && y - floor <= 0.75);
    if (grounded) vy = 0;
    player.y = (grounded ? floor : y) + eye;
  }

  function spend(amount) {
    energy = Math.max(0, energy - amount);
    rest = 0.45;
    if (energy === 0) tired = true;
  }

  function step(dt, input, stats) {
    const { x = 0, z = 0, yaw = 0, pitch = 0 } = input;
    const speed = gain(stats.speed), air = gain(stats.air), web = gain(stats.web);
    const nextMax = 100 * gain(stats.stamina);
    energy *= nextMax / maxEnergy;
    maxEnergy = nextMax;
    // 空振りや到着の次のフレームで再びタップした場合も、新しい押下として扱う。
    const press = input.web && (!webHeld || (input.webTap && !hook));
    if (!input.web || input.dive || tired) hook = null;
    aimWait -= dt;
    if (!hook && (press || aimWait <= 0)) {
      target = findRoof(buildings, player, yaw, pitch, 78 * Math.sqrt(web), center, radius);
      aimWait = 0.08;
    }
    if (press && !input.dive && !tired && target && energy >= WEB_COST) {
      hook = target;
      pullTime = 0;
      spend(WEB_COST);
      vy = Math.max(vy, 7);
      grounded = false;
      grace = jumpBuffer = 0;
    }
    if (input.jump && !jumpHeld && !hook) jumpBuffer = 0.12;
    jumpHeld = input.jump;
    webHeld = input.web;

    // 低いフレームレートでも壁・屋上を飛び越してしまわないように小さな時間幅で進める。
    const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (grounded) grace = 0.09;
      if (jumpBuffer > 0 && grace > 0 && !tired && energy >= JUMP_COST) {
        vy = Math.sqrt(2 * GRAVITY * 4.4 * gain(stats.jump));
        grounded = false;
        jumpBuffer = grace = 0;
        spend(JUMP_COST);
      }
      jumpBuffer -= h;
      grace -= h;
      rest -= h;
      diving = !grounded && !!input.dive;
      gliding = !grounded && !hook && !diving && !tired && !!input.glide && vy <= 0;
      boosting = !!input.boost && !tired && !hook && !diving;
      if (landingY !== null && (grounded || diving || gliding || hook || player.y - eye < landingY)) landingY = null;
      if (hook) {
        pullTime += h;
        const dx = hook.x - player.x, dz = hook.z - player.z;
        // 目標を屋上の少し上に置き、縁を越えてから慣性で屋上に降りられるようにする。
        const dy = hook.y + 2.4 - (player.y - eye);
        const dist = Math.hypot(dx, dy, dz);
        const k = damp(6.5, h), pull = 34 * Math.sqrt(web) / Math.max(dist, 0.5);
        vx += (dx * pull + x * 3 * air - vx) * k;
        vz += (dz * pull + z * 3 * air - vz) * k;
        vy += (dy * pull - vy) * k;
        spend(15 * h);
        if (dist < 2.2 || tired || pullTime > 3.5) {
          // 引き切ったときだけ縁で減速して着地を助ける。途中で離せば勢いはそのまま。
          if (dist < 2.2) {
            vx = 8 * hook.dx; vz = 8 * hook.dz;
            vy = clamp(vy, 4, 5.5);
            if (input.autoRun) landingY = hook.y;
          }
          hook = target = null;
          aimWait = 0;
        }
      } else {
        const pace = 10 * speed * (boosting ? 1.65 : gliding ? 1.2 : 1);
        const steer = Math.hypot(x, z) > 0.01;
        if (steer || boosting || gliding) {
          // 自動前進で振り返っても屋上の手前に落ちないよう、巻き取り直後だけ向きを緩やかに変える。
          const airTurn = landingY !== null ? 0.35 : 3.4 * air;
          const k = damp(grounded ? 9 * gain(stats.accel) : airTurn, h);
          const goal = grounded ? pace : Math.max(pace, Math.hypot(vx, vz) * Math.exp(-0.55 * h));
          vx += ((steer ? x : -Math.sin(yaw)) * goal - vx) * k;
          vz += ((steer ? z : -Math.cos(yaw)) * goal - vz) * k;
        } else {
          const drag = Math.exp(-(grounded ? 14 : 0.4) * h);
          vx *= drag; vz *= drag;
        }
        if (gliding) vy += (-3.5 / air - vy) * damp(6, h);
        else vy = Math.max(diving ? -37 : -28, vy - (diving ? 85 : GRAVITY) * h);
        if (boosting || gliding) spend(((boosting ? 18 : 0) + (gliding ? 8 : 0)) * h);
        else if (rest <= 0) {
          energy = Math.min(maxEnergy, energy + 17 * gain(stats.recovery) * h);
          if (energy >= 0.22 * maxEnergy) tired = false;
        }
      }
      const scale = Math.max(1, Math.hypot(vx, vy, vz) / 58);
      vx /= scale; vy /= scale; vz /= scale;
      move(h);
    }
    thread?.draw(player, yaw, hook, pullTime);
    return {
      grounded, energy, maxEnergy, exhausted: tired, hooked: !!hook, canHook: !!target && !tired && energy >= WEB_COST,
      speed: Math.hypot(vx, vz), vy, boosting, gliding: gliding && !grounded, diving: diving && !grounded,
    };
  }

  return { step, dispose: () => thread?.dispose() };
}
