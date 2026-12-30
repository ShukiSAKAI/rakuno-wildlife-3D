// 移動中は二本目の指に click が来ないことがある。地図を押した指だけを追い、
// 短押しと長押しのいずれか一方を確定する。キーボードやゲーム内カーソルの click も残す。
export function bindMiniMapPress(element, {touch, open, change, withStick, win = window, doc = document}) {
  const hold = 520;
  let press = null, suppressClick = false;
  function clear() {
    if (press) win.clearTimeout(press.timer);
    press = null;
  }
  function abort() {
    if (press) suppressClick = true;
    clear();
  }
  const matching = e => press && press.id === e.pointerId;
  const moved = e => Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10;
  function longPress() {
    if (!press || doc.hidden || (press.second && !withStick())) return abort();
    clear();
    suppressClick = true;
    change();
  }
  if (touch) {
    win.addEventListener("blur", abort);
    win.addEventListener("pagehide", abort);
    doc.addEventListener("visibilitychange", abort);
    element.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      if (press && !matching(e)) return abort();
      clear();
      suppressClick = false;
      const second = e.pointerType === "touch" && !e.isPrimary;
      if (second && !withStick(e.pointerId)) { suppressClick = true; return; }
      press = { id:e.pointerId, second, x:e.clientX, y:e.clientY, at:e.timeStamp, timer:win.setTimeout(longPress, hold) };
    });
    element.addEventListener("pointermove", e => { if (matching(e) && moved(e)) abort(); });
    for (const event of ["pointerleave", "pointercancel", "lostpointercapture"]) {
      element.addEventListener(event, e => { if (matching(e)) abort(); });
    }
    element.addEventListener("pointerup", e => {
      if (!matching(e)) return;
      if (doc.hidden || moved(e)) return abort();
      if (e.timeStamp - press.at >= hold) return longPress();
      const second = press.second;
      clear();
      if (second) {
        suppressClick = true;
        if (withStick()) open();
      }
    });
    element.addEventListener("contextmenu", e => e.preventDefault());
  }
  element.addEventListener("click", e => {
    e.stopPropagation();
    if (!suppressClick || (e.detail === 0 && !e.pointerType)) open();
    suppressClick = false;
  });
}
