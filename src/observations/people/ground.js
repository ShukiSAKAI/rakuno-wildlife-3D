// 初期配置では地面から、階段では直前の足の高さから乗れる段を探す。
// 階段や渡り廊下がない場所は、従来の地面の高さがそのまま使える。
export function residentGround(heightAt, survey) {
  function footAt(x, z, lastY) {
    const ground = heightAt(x, z);
    return survey?.surface(x, z, lastY ?? ground, ground) ?? ground;
  }
  function solidAt(x, z) {
    return !!survey?.blocked(x, z, footAt(x, z));
  }

  // 往路と復路の両方で段差と障害物を確認。経路を決めるときだけ調べる。
  function walkable(sx, sz, ex, ez, onMap) {
    if (!survey && !onMap) return true;
    const steps = Math.max(1, Math.ceil(Math.hypot(ex - sx, ez - sz) / .15));
    const start = footAt(sx, sz);
    let y = start;
    for (let i = 1; i <= 2 * steps; i++) {
      const t = Math.min(i, 2 * steps - i) / steps;
      const x = sx + (ex - sx) * t, z = sz + (ez - sz) * t;
      // 建物の角や路肩をかすめる短い区間も見逃さない。地図の判定は片道で足りる。
      if (i <= steps && onMap && !onMap(x, z)) return false;
      if (!survey) continue;
      const next = footAt(x, z, y);
      if (!Number.isFinite(next) || Math.abs(next - y) > .55 || survey.blocked(x, z, next)) return false;
      y = next;
    }
    return Math.abs(y - start) < .01;
  }
  return { footAt, solidAt, walkable };
}

// 人物の足元を基準にする。高さがない従来の呼び出しは平面のまま。
export function talkDistance(p, x, z, y) {
  return Math.hypot(p.x - x, p.z - z, Number.isFinite(y) && Number.isFinite(p.y) ? p.y - y : 0);
}

// 同じ位置では向きが不定になるため、通り過ぎるまで直前の角度を保つ。
export function facePlayer(dx, dz, currentYaw) {
  return dx * dx + dz * dz < .04 ? currentYaw : Math.atan2(-dx, -dz);
}
