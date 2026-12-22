// 片方の指で向きを変えながら、もう片方で技を使えるようにする。
export function bindTagControls(hud, { touch, canvas, turn, hold, action, tapScene }) {
  const held = new Map();
  let view = null;
  function press(e, el) {
    if (e.button !== 0 || hud.hidden || el.classList.contains("pressed")) return;
    const key = el.dataset.skill;
    // 秒読み中はダッシュボタンの位置も景色。そこに置いた指で開始後の操作をふさがない。
    if (!key && view !== null && !held.get(view).waiting) return;
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch { /* 指がすでに離れている */ }
    held.set(e.pointerId, { el, key, x: e.clientX, y: e.clientY, start:e.timeStamp, dragging: false,
      waiting: !key && hud.classList.contains("tag-waiting") });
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
    // 秒読みから静止している指は、ダッシュ側や先に置いたもう一方の指の旋回を妨げない。
    const waiting = hud.classList.contains("tag-waiting");
    if (view !== null && view !== e.pointerId && (waiting || !held.get(view).waiting)) return;
    if (!p.key && !waiting) {
      p.waiting = false;
      view = e.pointerId;
    }
    turn(dx, dy);
  }
  function release(e) {
    const p = held.get(e.pointerId);
    if (!p) return;
    held.delete(e.pointerId);
    if (e.pointerId === view) {
      view = null;
      if (!hud.hidden && !p.waiting && !p.dragging && e.type === "pointerup" && e.timeStamp - p.start < 320 &&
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

// 種目を終えた指を離すと、消えた「ダッシュ」の下に現れた「もう一度」に
// click だけが届くことがある。結果画面を押し始めた操作だけを受け取る。
export function guardTagResults(panel,hud,now=()=>performance.now()) {
  let active=false,openedAt=0,last=null,pressed=null;
  hud.addEventListener("pointerdown",e=>{
    if(e.pointerType==="touch")last={x:e.clientX,y:e.clientY,time:now(),pointerId:e.pointerId};
  },true);
  panel.addEventListener("pointerdown",e=>{
    if(!active)return;
    pressed=e.target.closest("button");
    // 終了時に連打していた場所だけ、窓が開いて指が止まるまでの一拍を除く。
    if(e.pointerType==="touch" && last && openedAt-last.time<700 && now()-openedAt<420 &&
       Math.hypot(e.clientX-last.x,e.clientY-last.y)<46)pressed=null;
  },true);
  panel.addEventListener("pointerup",e=>{
    // 画面が切り替わっても指が残ったときは、離した時点から数える。
    if(active && !pressed && e.pointerType==="touch" && last?.pointerId===e.pointerId){
      openedAt=now();
      last={x:e.clientX,y:e.clientY,time:openedAt};
    }
  },true);
  panel.addEventListener("pointercancel",()=>{pressed=null;},true);
  panel.addEventListener("click",e=>{
    if(!active || !e.detail || (e.pointerType!=="touch" && !e.sourceCapabilities?.firesTouchEvents))return;
    const button=e.target.closest("button");
    if(button && button!==pressed){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    pressed=null;
  },true);
  return enabled=>{active=enabled;openedAt=now();pressed=null;};
}
