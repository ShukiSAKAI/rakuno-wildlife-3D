// 腰から足首までの距離で膝の角度を決める。左右のペダルは常に半回転ずれる。
export function poseCycling(legs, cycle) {
  const thigh = .37, shin = .39;
  const rise = Math.cos(cycle.angle) * cycle.radius;
  const reach = Math.sin(cycle.angle) * cycle.radius;
  for (const leg of legs) {
    const side = Math.sign(leg.position.x);
    // 腰はサドルの7cm上。踏み面から足首まで12cm、靴の中央より6cm後ろ。
    const down = .95 - (cycle.y + side * rise + .01 + .12);
    const forward = cycle.seatZ - (cycle.z + side * reach + .06);
    const cosine = (down*down + forward*forward - thigh*thigh - shin*shin) / (2*thigh*shin);
    const bend = Math.acos(Math.max(-1, Math.min(1, cosine)));
    const hip = Math.atan2(forward, down) + Math.atan2(shin*Math.sin(bend), thigh + shin*Math.cos(bend));
    leg.rotation.set(hip, 0, 0);
    leg.userData.knee.rotation.set(-bend, 0, 0);
    leg.userData.ankle.rotation.x = bend - hip;
  }
}

// 立ち姿の腰は 88 cm、ひざは地上 51 cm。靴のかかととつま先を結ぶ面で接地を測る。
// 前に出した足はかかとから、後ろの足はつま先で地面を蹴る。
function soleY(hip, knee) {
  const pitch = hip + knee;
  const front = Math.sin(pitch), down = Math.cos(pitch);
  const bottom = .509*down + Math.max(.094*front, -.187*front);
  const rim = .501*down + Math.max(.106*front, -.198*front);
  return .88 - .37*Math.cos(hip) - Math.max(bottom,rim);
}

// 脚の回転を書き込み、靴底と地面をそろえるための腰の高さの補正量だけを返す。
// カメラやプレイヤーの座標には加えない。
export function poseStride(legs, phase, stride, air, vertical, landing, airborne) {
  const step = Math.sin(phase), lift = Math.cos(phase);
  const hop = Math.max(0, Math.min(1, (stride-.54)/.16));
  // 振り出す膝を先に上げ、つま先が地面をこすらないようにする。
  const bend = Math.min(.361, stride*1.55) + stride*.65;
  const jump = Math.max(-.20, Math.min(.20, vertical*.025))*air;
  let lowest = Infinity;
  for (let i=0; i<2; i++) {
    const s = i ? -1 : 1;
    const forward = Math.max(0, lift*s);
    const swing = forward*forward*bend;
    const hip = step*s*stride*.89 + swing + s*.20*air + jump + landing*.39;
    const knee = -2.21*swing - Math.max(0,-step*s)*stride*.12 - .44*air - landing*.87;
    legs[i].rotation.set(hip,0,0);
    legs[i].userData.knee.rotation.set(knee,0,0);
    lowest = Math.min(lowest,soleY(hip,knee));
  }
  // 走りで左右の脚が開いた瞬間だけ、わずかに宙に浮く。
  const flight = Math.max(0,(Math.abs(step)-.57)/.43);
  return airborne ? 0 : .001 - lowest + .086*hop*flight*flight*(3-2*flight);
}
