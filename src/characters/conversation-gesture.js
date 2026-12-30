// 待機姿勢を作ったあとに一度だけ重ねる。肩に少し遅れて前腕を開き、ひじから戻す。
// ケープの裾は肩から約19cm。上腕をほぼ鉛直に保ち、裾の下で手を添える。
export function greet(rig, seconds, cape = false, presenting = false) {
  const ease = t => {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
  };
  const lift = ease(seconds / .48) * ease((1.54 - seconds) / .62);
  if (!lift) return;
  const bend = ease((seconds - .13) / .47) * ease((1.42 - seconds) / .55);
  const arm = rig.arms[0], elbow = arm.userData.elbow;
  const side = Math.sign(arm.position.x);
  rig.upper.rotation.x -= .052 * lift;
  rig.upper.rotation.y -= side * .065 * lift;
  arm.rotation.x += (cape ? .09 : .28) * lift;
  arm.rotation.z += side * (cape ? .045 : .22) * lift;
  elbow.rotation.x += (presenting ? 1.03 : .73) * bend;
  elbow.rotation.z += side * (presenting ? .05 : .23) * bend;
  if (cape) rig.answer?.(seconds, presenting);
}
