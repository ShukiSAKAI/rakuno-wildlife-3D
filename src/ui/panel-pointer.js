import * as THREE from "three";

export function createPanelPointer({ controls, canvas, reticle, chatEl, gestureEl, bigmapEl, inPanel }) {
  let aimed = null, panelDrag = null;
  // 表示中の読み物は、窓の外にマウスがあっても背景へホイールを渡さない。
  function readingPanel() {
    const moment = document.getElementById("practice-moment");
    if (moment && !moment.hidden && !moment.classList.contains("pm-leaving")) return moment;
    return document.querySelector(":is(#keyhelp,#exhibit,#spot-panel,#shiori,#tour-quiz,#journal,#fieldbook,#quest):not([hidden]):not(.closing)")
      || (!chatEl.hidden && chatEl) || (!gestureEl.hidden && gestureEl) || (!bigmapEl.hidden && bigmapEl) || null;
  }
  function beginAim() {
    const panel = document.getElementById("photo-zoom").contains(reticle) ? null : readingPanel();
    // 会話の中央は相手の顔。せりふを読みながら、すぐ下の返事を選べる位置から始める。
    const paper = panel?.querySelector(".npc-paper"), rect = panel?.getBoundingClientRect();
    if (panel?.id === "practice-moment") {
      const button = panel.querySelector(".pm-ok").getBoundingClientRect();
      aimed = { x:button.left + 24, y:button.top + button.height/2 };
    } else if (paper) {
      // 開くアニメーションの移動量は含めない。文字を避け、主な返事の左端に合わせる。
      const reply = paper.querySelector(".primary");
      const left = paper.offsetLeft - paper.offsetWidth / 2;
      aimed = { x:left + reply.offsetLeft + 23, y:paper.offsetTop + reply.offsetTop + reply.offsetHeight / 2 };
    } else {
      aimed = {x:rect ? rect.left + rect.width/2 : innerWidth/2, y:rect ? rect.top + rect.height/2 : innerHeight/2};
    }
    reticle.classList.add("choosing");
    moveAim(0, 0);
  }
  function scrollReading(e) {
    let node = document.elementFromPoint(aimed.x, aimed.y);
    const view = node?.closest(".ex-view, .zoom-stage");
    if (view) {
      view.dispatchEvent(new WheelEvent("wheel", {clientX:aimed.x, clientY:aimed.y, deltaY:e.deltaY, cancelable:true}));
      return;
    }
    const scrollable = el => el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY);
    while (node && node !== document.body && !scrollable(node)) node = node.parentElement;
    if (!node || node === document.body) {
      const panel = readingPanel();
      if (!panel) return;
      node = scrollable(panel) ? panel : [...panel.querySelectorAll("*")].find(scrollable);
    }
    if (node) node.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? node.clientHeight : 1);
  }
  function panelPointer(type) {
    panelDrag.dispatchEvent(new PointerEvent(type, {bubbles:true, pointerId:1, clientX:aimed.x, clientY:aimed.y}));
  }
  function clickReading() {
    const el = document.elementFromPoint(aimed.x, aimed.y);
    if (!el || el === canvas || el === document.body) return;
    if (el.closest("input:not([type=checkbox],[type=radio]),textarea,select,.ex-make,.ex-make-grid")) {
      controls.unlock();
      el.focus();
      // 照準からの合成クリックだけでは、ブラウザの選択肢が開かない。
      if (el.matches("#fieldbook select") && el.showPicker) {
        try { el.showPicker(); return; } catch { /* 非対応なら通常の選択操作を残す */ }
      }
    }
    if (el.closest(".ex-view, .zoom-stage") && !el.closest(".ex-zoom")) {
      panelDrag = el;
      panelPointer("pointerdown");
    } else {
      const action = el.closest("button, a, label, summary, input, [role=button]");
      if (action) action.click();
      else el.dispatchEvent(new MouseEvent("click", {bubbles:true, cancelable:true, clientX:aimed.x, clientY:aimed.y}));
    }
  }
  addEventListener("mouseup", e => {
    if (e.button !== 0 || !panelDrag) return;
    panelPointer("pointerup");
    const target = panelDrag;
    panelDrag = null;
    target.dispatchEvent(new MouseEvent("click", {bubbles:true, cancelable:true, clientX:aimed.x, clientY:aimed.y}));
  });
  function moveAim(dx, dy) {
    aimed.x = THREE.MathUtils.clamp(aimed.x + dx, 0, innerWidth-1);
    aimed.y = THREE.MathUtils.clamp(aimed.y + dy, 0, innerHeight-1);
    reticle.style.transform = `translate(${aimed.x}px,${aimed.y}px)`;
  }
  function stopAim() {
    if (!aimed) return;
    panelDrag = null;
    aimed = null;
    reticle.classList.remove("choosing");
    reticle.style.removeProperty("transform");
  }
  addEventListener("mousemove", e => {
    if (!aimed) return;
    // 歩行カメラへ同じ移動量を二重に渡さない。
    e.stopPropagation();
    moveAim(e.movementX, e.movementY);
    if (panelDrag) panelPointer("pointermove");
  }, true);
  function releaseAim() { if (!inPanel()) stopAim(); }
  addEventListener("keyup", e => { if (!e.ctrlKey) releaseAim(); }, true);
  addEventListener("blur", () => { panelDrag = null; releaseAim(); });
  document.addEventListener("fullscreenchange", releaseAim);

  return { beginAim, stopAim, clickReading, scrollReading, readingPanel, get position() { return aimed; } };
}
