// 野帳で覚えた技。試合の持久力や制限時間から独立させ、掛け先の探し方と糸の絵だけを共用する。
import { createThread, findHook } from "../games/tag/tag-motion.js";

const RANGE = 65;
const SPEED = 24;

export function createWalkMotion({ THREE, scene, player, eye, buildingFootprints, treeHooks, blockedAt, groundAt, inBounds }) {
  const buildings = buildingFootprints.filter(b => b.solid && Number.isFinite(b.top));
  let used = 0, hook = null, elapsed = 0, thread, chain=null;

  function release() {
    if (!hook) return;
    hook = null;
    chain=null;
    thread?.draw(player, 0, null, 0);
  }

  function jump(grounded, limit) {
    // 段差から踏み出しても、空中で地上の一段目は使えない。
    const spent = grounded ? 0 : Math.max(used, 1);
    if (spent >= limit) return false;
    used = spent + 1;
    release();
    return true;
  }

  function cast(yaw, pitch, power={}) {
    if (hook) return false;
    const range=power.reach||RANGE;
    const aim = findHook(buildings, treeHooks, player, yaw, pitch, range, player, range);
    if (!aim || !inBounds(aim.x, aim.z)) return false;
    hook = aim;
    chain=power.chain?{reach:range}:null;
    elapsed = 0;
    if (scene) thread ??= createThread(THREE, scene);
    return true;
  }

  function step(dt, yaw, pitch=0) {
    if (!hook) return;
    // 校舎では縁を少し越えて屋上に降ろす。木では枝の高さで手を離す。
    const x = hook.x + (hook.tree ? 0 : 1.4 * hook.dx);
    const z = hook.z + (hook.tree ? 0 : 1.4 * hook.dz);
    const y = hook.y + (hook.tree ? .3 : 1.2);
    // 最大24cmずつ進めて、描画が遅いときも細い壁や屋上を通り抜けないようにする。
    for (let left = dt; left > 0; left -= .01) {
      const h = Math.min(left, .01);
      elapsed += h;
      const foot = player.y - eye;
      const dx = x - player.x, dy = y - foot, dz = z - player.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance < .12 || elapsed >= 5) {
        const next=distance<.12&&chain;
        release();
        if(next)cast(yaw,pitch,next);
        return;
      }
      const speed = Math.min(SPEED, 4 + elapsed * 120, 4 + distance * 4);
      const k = Math.min(1, speed * h / distance);
      const nx = player.x + dx * k, nz = player.z + dz * k;
      const nextFoot = foot + dy * k, high = Math.max(foot, nextFoot);
      if (!inBounds(nx, nz)) { release(); return; }
      if (!blockedAt(nx, nz, high)) {
        player.x = nx;
        player.z = nz;
      } else if (dy <= 0) { release(); return; }
      const floor = groundAt(player.x, player.z, high);
      player.y = Math.max(nextFoot, floor) + eye;
      if (nextFoot < floor && dy <= 0) { release(); return; }
    }
    thread?.draw(player, yaw, hook, elapsed);
  }

  return { jump, land() { used = 0; }, cast, release, step, get hooked() { return !!hook; } };
}
