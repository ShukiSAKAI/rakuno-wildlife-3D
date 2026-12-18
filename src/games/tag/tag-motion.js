// 鬼ごっこの移動。高さは足元で計算し、散歩と共用の player には目の高さを入れる。
import { FLIGHT_SPEED, FLIGHT_SECONDS, FLIGHT_WAIT, OLD_FLIGHT_WAIT, canFly } from "./tag-flight.js";
import { PURSUIT_BONUS, SWOOP_DISTANCE, SWOOP_SECONDS, SWOOP_WAIT, SWOOP_HOMING, WOLF_DISCOUNT } from "./tag-match.js";
import { roofEntry, roofHeight } from "../../world/farm-roof.js";

const GRAVITY = 22;
const MAX_SPEED = 58;
const WEB_COST = 10;
const JUMP_COST = 13;
const AIM_ANGLE = .43;
const AIM_SLOPE = Math.tan(AIM_ANGLE);
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const gain = n => clamp(n || 1, 1, 2.15);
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

// 並木、林、校舎周りの木を起動時に一度だけ区画に分け、練習相手とも共用する。
export function createTreeHooks(...groves) {
  const columns = new Map(), cell = x => Math.floor(x / 40);
  for (const grove of groves) for (const p of grove?.hooks ?? []) {
    const i = cell(p.x), j = cell(p.z);
    if (!columns.has(i)) columns.set(i, new Map());
    const column = columns.get(i);
    if (!column.has(j)) column.set(j, []);
    column.get(j).push(p);
  }
  return (x, z, range, visit) => {
    for (let i = cell(x - range); i <= cell(x + range); i++) {
      const column = columns.get(i);
      if (!column) continue;
      for (let j = cell(z - range); j <= cell(z + range); j++) column.get(j)?.forEach(visit);
    }
  };
}

// 木は校舎を探す9方向のちょうど間にもあるため、枝へ向かう線で壁を調べる。
function treeBlocked(buildings, player, tree, d, dy, ownRoof) {
  const dx = (tree.x - player.x) / d, dz = (tree.z - player.z) / d;
  const from = player.y - .35;
  const minY = Math.min(from, tree.y);
  const minX = Math.min(player.x, tree.x), maxX = Math.max(player.x, tree.x);
  const minZ = Math.min(player.z, tree.z), maxZ = Math.max(player.z, tree.z);
  for (const b of buildings) {
    if (b === ownRoof || b.top + (b.gable?.rise || 0) < minY || b.minX > maxX || b.maxX < minX || b.minZ > maxZ || b.maxZ < minZ) continue;
    const hit = walls(b.pts, player.x, player.z, dx, dz);
    if (!hit || (!hit.inside && hit.d > d)) continue;
    if (b.gable) {
      const o = {x:player.x,y:from,z:player.z};
      const t = roofEntry(b,o,{x:dx,y:dy/d,z:dz},hit.inside ? 0 : hit.d,Math.min(d,hit.last));
      if (t < Infinity) return true;
      continue;
    }
    // 見下ろしたときは、奥の縁で糸が屋上よりも下に入らないか確かめる。
    const at = dy < 0 ? Math.min(d, hit.last) : hit.inside ? 0 : hit.d;
    if (from + dy * at / d <= b.top) return true;
  }
  return false;
}

// 三人称ではカメラと手元が離れている。指先から見えた物を先に決め、手元から届くかを別に調べる。
// タップ時だけ建物の外周と枝の位置を使う。葉や窓の三角形は走査しない。
export function tappedHook({origin:o, direction:v}, buildings, trees, ground, player, range, center, radius) {
  let front = Infinity, roof, aim;
  for (const b of buildings) {
    if (b.minX > player.x + range || b.maxX < player.x - range ||
        b.minZ > player.z + range || b.maxZ < player.z - range) continue;
    const hit = walls(b.pts,o.x,o.z,v.x,v.z);
    if (!hit) continue;
    let t = hit.inside ? 0 : hit.d;
    if (b.gable) t = roofEntry(b,o,v,t,hit.last);
    else if (o.y + t*v.y > b.top) {
      if (v.y >= 0) continue;
      t = (b.top-o.y)/v.y;
      if (t > hit.last) continue;
    }
    if (t <= 0 || t >= front) continue;
    const x=o.x+t*v.x, z=o.z+t*v.z;
    if (o.y+t*v.y < ground(x,z)) continue;
    front=t;
    roof=b;
    aim={x,y:roofHeight(b,x,z),z};
  }
  const horizontal = v.x*v.x + v.z*v.z;
  trees?.(player.x,player.z,range,tree=>{
    const t=((tree.x-o.x)*v.x+(tree.z-o.z)*v.z)/horizontal;
    if (!(t>0 && t<front)) return;
    const y=o.y+t*v.y, base=ground(tree.x,tree.z), height=tree.y-base;
    if (y<base || y>tree.y+height*.35) return;
    const width = y<base+height*.48 ? .48 : clamp(height*.26,1,3.4);
    if (Math.hypot(tree.x-o.x-t*v.x,tree.z-o.z-t*v.z)>width) return;
    front=t;
    roof=null;
    aim={x:tree.x,y:tree.y,z:tree.z,tree:true};
  });
  if (!aim || front > range + Math.hypot(o.x-player.x,o.y-player.y,o.z-player.z) + 8) return null;
  for (let t=2;t<front;t+=2)
    if (ground(o.x+t*v.x,o.z+t*v.z)>o.y+t*v.y) return null;
  const x=aim.x-player.x, z=aim.z-player.z;
  let d=Math.hypot(x,z);
  if (d<.01) return null;
  if (roof) {
    const dx=x/d,dz=z/d;
    const edge=walls(roof.pts,player.x,player.z,dx,dz);
    if (!edge || edge.inside) return null;
    d=edge.d;
    const ax=player.x+d*dx, az=player.z+d*dz;
    aim={x:ax,y:roofHeight(roof,ax,az),z:az,dx,dz};
  }
  const dy=aim.y-player.y+.35;
  if (Math.hypot(d,dy)>range || (d<5 && (!roof || dy<0)) || Math.atan2(dy,d)<-.75 ||
      Math.hypot(aim.x-center.x,aim.z-center.z)>radius || treeBlocked(buildings,player,aim,d,dy,roof)) return null;
  return aim;
}

export function findHook(buildings, treeHooks, player, yaw, pitch, range, center, radius) {
  let best = null, score = Infinity;
  const hits = [];
  const aimScore = (offset, angle, d) => Math.abs(offset) + .38 * Math.abs(angle - pitch) + .23 * d / range;
  // まず正面を狙い、左右に少しずれた校舎も候補にする。
  for (const offset of [0, 0.08, -0.08, 0.18, -0.18, 0.31, -0.31, AIM_ANGLE, -AIM_ANGLE]) {
    if (Math.abs(offset) > score) break;
    const dx = -Math.sin(yaw + offset), dz = -Math.cos(yaw + offset);
    hits.length = 0;
    for (const b of buildings) {
      if (b.minX > player.x + range || b.maxX < player.x - range ||
          b.minZ > player.z + range || b.maxZ < player.z - range) continue;
      const hit = walls(b.pts, player.x, player.z, dx, dz);
      if (hit && hit.d <= range) hits.push({ ...hit, y: roofHeight(b,player.x+hit.d*dx,player.z+hit.d*dz) });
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
      const rank = aimScore(offset, angle, d);
      if (rank < score) { score = rank; best = { x, y, z, dx, dz }; }
    }
  }
  // 校舎と木を同じ基準で比べる。足元の木をつかみ直さず、次の木へ飛び移れる。
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  treeHooks?.(player.x, player.z, range, tree => {
    const x = tree.x - player.x, z = tree.z - player.z;
    const ahead = x*fx + z*fz, side = Math.abs(x*fz - z*fx);
    if (ahead <= 0 || side > ahead * AIM_SLOPE) return;
    const dy = tree.y - (player.y - .35), d2 = x*x + z*z;
    if (d2 < 5**2 || d2 + dy*dy > range*range ||
        (tree.x - center.x)**2 + (tree.z - center.z)**2 > radius*radius) return;
    const d = Math.sqrt(d2), angle = Math.atan2(dy, d);
    if (angle < -.75) return;
    const rank = aimScore(Math.atan2(side, ahead), angle, d);
    if (rank >= score || treeBlocked(buildings, player, tree, d, dy)) return;
    score = rank;
    best = { x: tree.x, y: tree.y, z: tree.z, tree: true };
  });
  return best;
}

// 屋根と空のどちらを背景にしても糸が読めるように、細い緑の縁を付ける。
export function createThread(T, scene) {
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

export function createTagMotion({ THREE, scene, player, eye, groundAt, blockedAt, buildingFootprints, treeHooks, center, radius }) {
  const thread = scene && createThread(THREE, scene);
  const buildings = buildingFootprints.filter(b => b.solid && Number.isFinite(b.top) &&
    !(b.minX > center.x + radius || b.maxX < center.x - radius ||
      b.minZ > center.z + radius || b.maxZ < center.z - radius));
  let vx = 0, vy = 0, vz = 0;
  let grounded = player.y - eye <= groundAt(player.x, player.z, player.y - eye) + 0.05;
  let energy = 100, maxEnergy = 100, rest = 0, tired = false;
  let jumpHeld = false, jumpBuffer = 0, grace = 0, jumpsUsed = 0, jumps = 1;
  let swoopLeft = 0, swoopReady = 0, swoopYaw = 0, approach = 0, swoopTurn = 0;
  let webHeld = false, hook = null, target = null, pullTime = 0, aimWait = 0;
  let landingY = null, airJump = 0;
  let boosting = false, gliding = false, diving = false;
  const flyable = canFly(center.id);
  let now = 0, flightEnd = 0, flightReady = 0;
  let lastWind = 0, lastRefill = 0;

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

  function recover(h, stats) {
    if (rest > 0) return;
    energy = Math.min(maxEnergy, energy + 17 * gain(stats.recovery) * h);
    if (energy >= 0.22 * maxEnergy) tired = false;
  }

  // 木の上を飛び、前方の地形や校舎を見て早めに上昇する。急旋回で壁に向いた場合は
  // 通常の移動と同じ当たり判定で、屋根より高くなるまで進まない。
  function fly(dt, yaw, stats) {
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
    let height = groundAt(player.x, player.z) + 24;
    for (let d = 0; d <= 64; d += 8) {
      const top = groundAt(player.x + d*dx, player.z + d*dz, Infinity);
      height = Math.max(height, top + 5);
    }
    const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const climb = clamp(3 * (height - (player.y - eye)), -15, 32);
      vy += (climb - vy) * damp(9, h);
      const speed = Math.min(FLIGHT_SPEED, Math.sqrt(MAX_SPEED**2 - vy**2));
      vx += (dx * speed - vx) * damp(11, h);
      vz += (dz * speed - vz) * damp(11, h);
      const scale = Math.max(1, Math.hypot(vx, vz) / speed);
      vx /= scale; vz /= scale;
      rest -= h;
      recover(h, stats);
      move(h);
    }
  }

  function status() {
    return {
      visual:[Math.round(100*energy/maxEnergy),swoopLeft>0?Math.round(100*(1-swoopLeft/SWOOP_SECONDS)):-1,airJump||0,
        ...(hook?[Math.round(hook.x),Math.round(hook.y),Math.round(hook.z)]:[])],
      grounded, energy, maxEnergy, exhausted: tired, hooked: !!hook, canHook: !!target && !tired && energy >= WEB_COST,
      speed: Math.hypot(vx, vz), vy, boosting, gliding: gliding && !grounded, diving: diving && !grounded,
      jumps, jumpsLeft: grounded ? jumps : Math.max(0, jumps - Math.max(1, jumpsUsed)),
      swoopYaw, swoopProgress: 1 - swoopLeft / SWOOP_SECONDS, airJump,
      swooping: swoopLeft > 0, swoopCooldown: Math.max(0, swoopReady - now),
      flying: !!flightEnd, flightLeft: Math.max(0, flightEnd-now), flightCooldown: Math.max(0, flightReady-now),
    };
  }

  function step(dt, input, stats) {
    airJump = 0;
    const { x = 0, z = 0, yaw = 0, pitch = 0 } = input;
    // 追撃はその場の走力だけに加算する。札で伸びた能力や飛行速度には残さない。
    const speed = Math.min(input.cap ?? 1.8,gain((stats.speed || 1) * (input.pursuit ? 1 + PURSUIT_BONUS/100 : 1)));
    jumps = input.jumps ?? 1;
    const air = gain(stats.air), web = gain(stats.web);
    const nextMax = 100 * gain(stats.stamina);
    energy *= nextMax / maxEnergy;
    maxEnergy = nextMax;
    // 通常の描画時間は0.05秒で頭打ち。飛行中は試合の時計に合わせて進め、
    // 画面に戻った瞬間に何百mも移動しないよう、補うのは直近の0.2秒までとする。
    const previous = now;
    now = input.now ?? now + dt;
    const tailwind = input.windUntil > now;
    // 長い追い風の途中で次の札を取っても、持久力は毎回回復する。
    if (tailwind && (lastWind !== input.windUntil || lastRefill !== input.refill)) {
      lastWind=input.windUntil;
      lastRefill=input.refill;
      energy=maxEnergy;
      tired=false;
      rest=0;
    }
    // 役割が変わったときだけ時間制限を切り替える。毎フレーム延長しない。
    if (input.freeFlight) {
      flightReady = 0;
      if (flightEnd) flightEnd = Infinity;
    } else if (flightEnd === Infinity) flightEnd = now + FLIGHT_SECONDS;
    const flightDt = flightEnd && dt > 0 ? clamp(now-previous,0,.2) : dt;
    if (flightEnd && (input.flightTap || input.dive || now >= flightEnd)) {
      // 降りたい場所を通り過ぎないように減速。着地までは滑空や糸にも移れる。
      flightReady = input.freeFlight ? 0 : Math.min(now, flightEnd) + (input.legacy ? OLD_FLIGHT_WAIT : FLIGHT_WAIT);
      flightEnd = 0;
      vx *= .12; vz *= .12; vy = -12;
    } else if (flyable && dt > 0 && input.flightTap && !input.dive && now >= flightReady) {
      flightEnd = input.freeFlight ? Infinity : now + FLIGHT_SECONDS;
      hook = target = landingY = null;
      grace = jumpBuffer = aimWait = 0;
      boosting = gliding = diving = grounded = false;
      thread?.draw(player, yaw, null);
    }
    if (swoopLeft && (!input.canSwoop || flightEnd || input.dive)) swoopLeft = vx = vz = 0;
    if (flightEnd) {
      jumpHeld = input.jump;
      webHeld = input.web;
      fly(flightDt, yaw, stats);
      return status();
    }
    // 空振りや到着の次のフレームで再びタップした場合も、新しい押下として扱う。
    const press = input.web && (!webHeld || (input.webTap && !hook));
    if (!input.web || input.dive || tired) hook = null;
    aimWait -= dt;
    // NPC は照準を画面に出さないので、糸を使うときだけ掛け先を探す。
    if (!hook && (press || (input.previewHook!==false && aimWait <= 0))) {
      const range = 78 * Math.sqrt(web);
      target = input.webRay
        ? tappedHook(input.webRay,buildings,treeHooks,groundAt,player,range,center,radius)
        : findHook(buildings, treeHooks, player, yaw, pitch, range, center, radius);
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
    if (input.swoopTap && input.canSwoop && !hook && !input.dive && now >= swoopReady) {
      approach = clamp(-vx*Math.sin(yaw)-vz*Math.cos(yaw),0,10*speed*(input.boost ? 1.65 : 1));
      swoopLeft = SWOOP_SECONDS;
      swoopReady = now + SWOOP_WAIT;
      swoopYaw = yaw;
      // 追う相手（input.swoopTarget）がいるときだけ、曲がれる角度を残す。
      swoopTurn = input.swoopTarget ? SWOOP_HOMING.turn : 0;
    }
    if (hook && swoopLeft) swoopLeft = vx = vz = 0;
    if (input.jump && (!jumpHeld || input.jumpTap) && !hook && !input.dive) jumpBuffer = 0.12;
    jumpHeld = input.jump;
    webHeld = input.web;

    // 低いフレームレートでも壁・屋上を飛び越してしまわないように小さな時間幅で進める。
    const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (grounded) { grace = 0.09; jumpsUsed = 0; }
      // 崖や糸から離れた直後も、空中で使えるのは追加分だけ。
      const spent = grace > 0 ? 0 : Math.max(1, jumpsUsed);
      if (jumpBuffer > 0 && spent < jumps && !tired && energy >= JUMP_COST && !input.dive) {
        jumpsUsed = spent + 1;
        if (spent) airJump = jumpsUsed;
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
      if (swoopLeft > 0) {
        // 方向を固定。最後の小刻みな移動も含めて距離をそろえる。壁と外周は通常どおり判定する。
        const v = (SWOOP_DISTANCE / SWOOP_SECONDS) * Math.min(1, swoopLeft / h);
        const mark = input.swoopTarget;
        if (swoopTurn > 0 && mark) {
          // 急襲の前半で曲がり切れる速さで、相手の方へ向きを寄せる。
          const want = Math.atan2(-(mark.x - player.x), -(mark.z - player.z)) - swoopYaw;
          const limit = Math.min(swoopTurn, SWOOP_HOMING.turn / (SWOOP_SECONDS * .6) * h);
          const turn = clamp(Math.atan2(Math.sin(want), Math.cos(want)), -limit, limit);
          swoopYaw += turn;
          swoopTurn -= Math.abs(turn);
        }
        swoopLeft = Math.max(0, swoopLeft - h);
        vx = -Math.sin(swoopYaw) * v;
        vz = -Math.cos(swoopYaw) * v;
        vy = clamp(vy - GRAVITY * h,-28,32);
        gliding = boosting = false;
        move(h);
        if (!swoopLeft) {
          // 踏み込みを終えたら元の走りに戻す。壁で止まった成分は復活させない。
          if (vx) vx = -Math.sin(swoopYaw)*approach;
          if (vz) vz = -Math.cos(swoopYaw)*approach;
        }
        continue;
      }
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
          // 木では着地のために減速せず、枝を越えて次の木へ飛び移る勢いを残す。
          if (dist < 2.2 && !hook.tree) {
            vx = 8 * hook.dx; vz = 8 * hook.dz;
            vy = clamp(vy, 4, 5.5);
            if (input.autoRun) landingY = hook.y;
          }
          hook = target = null;
          aimWait = 0;
        }
      } else {
        const pace = 10 * speed * (1 + (input.bear || 0) / 100) * (boosting ? 1.65 : gliding ? 1.2 : 1) * (tailwind && grounded ? 1.4 : 1);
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
        if (boosting || gliding) spend(((boosting ? 18 * (input.wolf ? 1 - WOLF_DISCOUNT/100 : 1) : 0) + (gliding ? 8 : 0)) * h);
        else recover(h,stats);
      }
      const scale = Math.max(1, Math.hypot(vx, vy, vz) / MAX_SPEED);
      vx /= scale; vy /= scale; vz /= scale;
      move(h);
    }
    thread?.draw(player, yaw, hook, pullTime);
    return status();
  }

  return { step, dispose: () => thread?.dispose() };
}
