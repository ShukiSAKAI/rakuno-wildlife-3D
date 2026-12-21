// 地図の外も案内する。隠密と通信の鮮度は相手を描画するときと同じ判定を使う。
export function guideTargets(g, now, compact=false) {
  const list = [];
  if (g.phase === "prep") return list;
  const prize = g.focusPrize;
  if (prize && !prize.card.unavailable && !prize.card.claimed) {
    const {x, y, z, prize: points} = prize.card;
    const status = prize.open ? "解禁中" : "あと" + prize.seconds + "秒";
    const short=(prize.card.team==="gold"?"金札":prize.card.team==="red"?"朱札":"注目")+(prize.open?"":" "+prize.seconds+"秒");
    list.push({key:"tag-prize", kind:"prize", x, y, z, label:compact?short:`${prize.card.team==="gold" ? "金札" : prize.card.team==="red" ? "鬼の朱札" : "注目の札"} ＋${points}点\n${status}`});
  }
  if (g.run.timers.sense > now) {
    const chase = g.phase === "chase" && !g.hunt;
    let target;
    for (const p of g.others.values()) {
      if (!p.spottable || (chase && p.it === g.me.it)) continue;
      if (!target || p.dist < target.dist) target = p;
    }
    if (target) {
      const label = !chase ? "相手" : target.it ? "鬼" : "逃走者";
      list.push({key:"tag-sense", kind:"sense", x:target.x, z:target.z, label});
    }
  }
  return list;
}

// 道しるべの向きは変えず、自分の体の外側で、操作ボタンや先に置いた札を避ける。
export function guideBox(bounds, obstacles, cx, cy, angle, w, h, previousLeft) {
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const rx = clamp(bounds.width * .16, 60, 98);
  const ry = clamp(bounds.height * .2, 64, 137);
  const offset = Math.max(32, Math.abs(dx) * rx - 16);
  const y = clamp(cy + dy * ry - h / 2, bounds.top, bounds.bottom - h);
  // 真正面でわずかに揺れても、左右を行き来させない。
  const preferred = Math.abs(dx) < .08 ? !!previousLeft : dx < 0;
  let best, cost = Infinity;
  // 正面や背後で2本が並んだら、上下に分けるか、反対側にラベルを出す。
  const idealX = left => clamp(left ? cx - offset - w : cx + offset, bounds.left, bounds.right - w);
  function consider(left, x) {
    const rows = obstacles.filter(b => x < b.right + 4 && x + w > b.left - 4);
    const positions = [y];
    for (const b of rows) positions.push(b.top - h - 4, b.bottom + 4);
    for (const top of positions) {
      if (top < bounds.top || top + h > bounds.bottom) continue;
      let score = Math.abs(top - y) + Math.abs(x - idealX(left)) + (left === preferred ? 0 : 28 + 2 * Math.abs(dx) * rx);
      // 狭いときは矢印同士の重なりをまず避け、次に操作欄、写真の順で避ける。
      for (const b of rows) if (top < b.bottom + 4 && top + h > b.top - 4)
        score += b.photo ? 300 : b.guide ? 100000 : 10000;
      if (score < cost) {
        cost = score;
        best = {left:x, right:x + w, top, bottom:top + h, reverse:left, guide:true};
      }
    }
  }
  consider(preferred, idealX(preferred));
  if (cost) consider(!preferred, idealX(!preferred));
  if (cost >= 10000) {
    // 横持ちで両側が操作ボタンに塞がるときは、ラベルの端を空いた隙間に寄せる。
    for (const b of obstacles) {
      for (const x of [b.left - w - 4, b.right + 4]) {
        if (x < bounds.left || x + w > bounds.right) continue;
        consider(x + w / 2 < cx, x);
      }
    }
  }
  return best || {left:bounds.left, top:bounds.top, reverse:false};
}
