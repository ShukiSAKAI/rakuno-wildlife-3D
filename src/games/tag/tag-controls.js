// 片方の指で向きを変えながら、もう片方で技を使えるようにする。
export function bindTagControls(hud, { touch, canvas, turn, hold, action, tapScene }) {
  const held = new Map();
  let view = null;
  function press(e, el) {
    if (e.button !== 0 || hud.hidden || el.classList.contains("pressed")) return;
    const key = el.dataset.skill;
    if (!key && view !== null) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch { /* 指がすでに離れている */ }
    held.set(e.pointerId, { el, key, x: e.clientX, y: e.clientY, start:e.timeStamp, dragging: false });
    if (!key) view = e.pointerId;
    else {
      el.classList.add("pressed");
      hold(key, true);
    }
  }
  function drag(e) {
    const p = held.get(e.pointerId);
    if (!p) return;
    // 景色を触った指を優先。ダッシュ側にも最新位置を残し、指の交代で急に回らないようにする。
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.dragging && dx*dx + dy*dy < (p.key ? 16 : 49)) return;
    p.dragging = true;
    p.x = e.clientX;
    p.y = e.clientY;
    if (view === null || view === e.pointerId) turn(dx, dy);
  }
  function release(e) {
    const p = held.get(e.pointerId);
    if (!p) return;
    held.delete(e.pointerId);
    if (e.pointerId === view) {
      view = null;
      if (!hud.hidden && !p.dragging && e.type === "pointerup" && e.timeStamp - p.start < 320 &&
          Math.hypot(e.clientX-p.x,e.clientY-p.y)<7) tapScene?.(e.clientX,e.clientY);
    }
    if (p.key) {
      p.el.classList.remove("pressed");
      hold(p.key, false, e.type !== "pointerup");
    }
  }
  function clear() {
    for (const [pointerId, { el }] of held) {
      release({ pointerId });
      if (el.hasPointerCapture?.(pointerId)) el.releasePointerCapture(pointerId);
    }
  }
  function bind(el, steer) {
    el.addEventListener("pointerdown", e => press(e, el));
    if (steer) el.addEventListener("pointermove", drag);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(type, release);
  }
  if (touch) bind(canvas, true);
  for (const button of hud.querySelectorAll("[data-skill]")) {
    const key = button.dataset.skill;
    if (key === "hide" || key === "sense") {
      button.onclick = () => action(key);
      continue;
    }
    bind(button, touch && key === "boost");
    // 支援技術のクリックには応じる。2本目の指のために発行した click で二重に技を出さない。
    button.onclick = e => { if (e.isTrusted && !e.detail) { hold(key, true); hold(key, false); } };
  }
  const doc = hud.ownerDocument;
  doc.defaultView.addEventListener("blur", clear);
  doc.addEventListener("visibilitychange", () => { if (doc.hidden) clear(); });
  return clear;
}
