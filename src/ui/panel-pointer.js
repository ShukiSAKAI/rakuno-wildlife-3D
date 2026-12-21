import * as THREE from "three";
import { createPanelOptions } from "./panel-options.js";

export function createPanelPointer({ canvas, reticle, chatEl, gestureEl, bigmapEl, inPanel, prefs }) {
  let aimed = null, panelDrag = null;
  const options = createPanelOptions(reticle);
  // 表示中の読み物は、窓の外にマウスがあっても背景へホイールを渡さない。
  function readingPanel() {
    const confirm=document.querySelector(".confirm-sheet:not([hidden]):not(.closing)");
    if(confirm)return confirm;
    const dialog = reticle.closest("dialog[open]:not(.closing)") || document.querySelector("dialog[open]:not(.closing)");
    if (dialog) return dialog;
    const detail = document.querySelector("#detail.reading-detail:not([hidden])");
    if (detail) return detail;
    const moment = document.getElementById("practice-moment");
    if (moment && !moment.hidden && !moment.classList.contains("pm-leaving")) return moment;
    return document.querySelector("#tag-hud:not([hidden]) .tag-compose:not([hidden])")
      || document.querySelector("#gps-dialog:not([hidden])")
      || document.querySelector(":is(#feature-menu,#t-more-menu,#pin-stack,#online-list,#tag-panel,#photo-panel,#exhibit,#spot-panel,#shiori,#tour-menu,#tour-quiz,#journal,#fieldbook,#quest):not([hidden]):not(.closing)")
      || (!chatEl.hidden && chatEl) || (!gestureEl.hidden && gestureEl) || (!bigmapEl.hidden && bigmapEl) || document.querySelector("#start:not(.hidden)");
  }
  function beginAim() {
    stopScroll();
    options.close();
    const panel = document.getElementById("photo-zoom").contains(reticle) ? null : readingPanel();
    // 会話の中央は相手の顔。せりふを読みながら、すぐ下の返事を選べる位置から始める。
    const paper = panel?.querySelector(".npc-paper"), rect = panel?.getBoundingClientRect();
    const reply = paper?.querySelector(".primary, .q-buttons button:enabled");
    if (panel?.id === "practice-moment") {
      const button = panel.querySelector(".pm-ok").getBoundingClientRect();
      aimed = { x:button.left + 24, y:button.top + button.height/2 };
    } else if (panel === chatEl || panel?.matches(".tag-compose")) {
      // 開いた瞬間に班のメッセージが隠れないよう、見出しの左端から始める。
      aimed = {x:rect.left + 24, y:rect.top + 24};
    } else if (reply) {
      // 開くアニメーションの移動量は含めない。文字を避け、主な返事の左端に合わせる。
      const left = paper.offsetLeft - paper.offsetWidth / 2;
      aimed = { x:left + reply.offsetLeft + 16, y:paper.offsetTop + reply.offsetTop + reply.offsetHeight / 3 };
    } else {
      aimed = {x:rect ? rect.left + rect.width/2 : innerWidth/2, y:rect ? rect.top + rect.height/2 : innerHeight/2};
    }
    reticle.classList.add("choosing");
    reticle.classList.toggle("menu-pointer",inPanel());
    moveAim(0, 0);
  }
  function scrollReading(e) {
    if (options.scroll(e, aimed)) return;
    let node = document.elementFromPoint(aimed.x, aimed.y);
    const view = node?.closest(".ex-view, .zoom-stage, .maplibregl-canvas, #bm-chart, .fb-framing-preview:has(img)");
    if (view) {
      view.dispatchEvent(new WheelEvent("wheel", {bubbles:true, clientX:aimed.x, clientY:aimed.y, deltaY:e.deltaY, cancelable:true}));
      return;
    }
    scrollByWheel(scrollTarget(node), e);
  }
  function scrollTarget(node) {
    const scrollable = el => el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY);
    while (node && node !== document.body && !scrollable(node)) node = node.parentElement;
    if (node && node !== document.body) return node;
    const panel = readingPanel();
    if (!panel) return;
    // 見出しや余白で回したときは本文を優先する。長い図鑑で全要素の高さを調べない。
    if (panel.id === "fieldbook") {
      const page = panel.querySelector(panel.classList.contains("toc-open") ? ".fb-sections" : ".fb-page");
      return page && scrollable(page) ? page : null;
    }
    if (scrollable(panel)) return panel;
    const body = panel.querySelector(".desk-body,.ol-body,.tag-desk-scroll,.ex-home,.tm-body");
    if (body) return scrollable(body) ? body : null;
    for (const child of panel.querySelectorAll("*")) if (scrollable(child)) return child;
  }
  function scrollByWheel(node, e) {
    if (node) node.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? node.clientHeight : 1);
  }
  let auto = null, consumedClick = false;
  function stopScroll() {
    if (!auto) return;
    cancelAnimationFrame(auto.frame);
    auto.marker.remove();
    auto = null;
  }
  function advance(now) {
    const {node, y, last} = auto;
    if (!aimed || !inPanel() || !node.getClientRects().length || readingPanel() !== auto.panel) return stopScroll();
    const dy = aimed.y - y;
    const speed = Math.min(3600, Math.max(0, Math.abs(dy) - 8) ** 1.6 * 1.6);
    auto.remainder += Math.sign(dy) * speed * Math.max(0, Math.min(50, now - last)) / 1000;
    const pixels = Math.trunc(auto.remainder);
    auto.remainder -= pixels;
    node.scrollTop += pixels;
    auto.last = now;
    auto.frame = requestAnimationFrame(advance);
  }
  addEventListener("wheel", e => {
    stopScroll();
    // 固定を解除した窓では通常のスクロールもブラウザ側で止まっている。
    if (e.ctrlKey && !document.pointerLockElement && e.target instanceof Element &&
        !e.target.closest(".ex-view, .zoom-stage, .maplibregl-canvas, #bm-chart") && readingPanel()) {
      scrollByWheel(scrollTarget(e.target), e);
    }
  }, true);
  addEventListener("mousedown", e => {
    consumedClick = !!auto;
    if (auto) {
      stopScroll();
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (e.button !== 1 || !aimed || !inPanel() || !document.pointerLockElement) return;
    const hit = document.elementFromPoint(aimed.x, aimed.y);
    if (hit?.closest(".ex-view, .zoom-stage, .maplibregl-canvas, #bm-chart")) return;
    const node = scrollTarget(hit);
    if (!node) return;
    consumedClick = true;
    e.preventDefault();
    e.stopImmediatePropagation();
    const marker = document.createElement("span");
    marker.style.cssText = `position:fixed;pointer-events:none;z-index:2147483646;left:${aimed.x}px;top:${aimed.y}px;transform:translate(-50%,-50%);width:20px;height:20px;border-radius:50%;border:2px solid #fff;background:#36584499;box-shadow:0 0 0 1px #365844`;
    reticle.parentElement.append(marker);
    auto = {node, marker, panel:readingPanel(), y:aimed.y, last:performance.now(), remainder:0, frame:requestAnimationFrame(advance)};
  }, true);
  for (const type of ["click", "auxclick"]) addEventListener(type, e => {
    if (!consumedClick || !e.isTrusted || e.detail === 0) return;
    consumedClick = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  addEventListener("blur", stopScroll);
  addEventListener("resize", stopScroll);
  addEventListener("keydown", e => {
    if (!auto) return;
    stopScroll();
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  function panelPointer(type) {
    if (panelDrag.matches("input[type=range]")) {
      const rect = panelDrag.getBoundingClientRect();
      const min = Number(panelDrag.min || 0), max = Number(panelDrag.max || 100);
      panelDrag.value = min + (max-min) * THREE.MathUtils.clamp((aimed.x-rect.left-8)/Math.max(1,rect.width-16),0,1);
      panelDrag.dispatchEvent(new Event(type === "pointerup" ? "change" : "input", { bubbles:true }));
      return;
    }
    if (panelDrag.matches(".maplibregl-canvas")) {
      panelDrag.dispatchEvent(new MouseEvent(type.replace("pointer","mouse"), {bubbles:true, cancelable:true,
        buttons:type === "pointerup" ? 0 : 1, clientX:aimed.x, clientY:aimed.y, view:window}));
      return;
    }
    panelDrag.dispatchEvent(new PointerEvent(type, {bubbles:true, pointerId:1, clientX:aimed.x, clientY:aimed.y}));
  }
  function clickReading() {
    const el = document.elementFromPoint(aimed.x, aimed.y);
    if (options.click(el)) return;
    if (!el || el === canvas || el === document.body) return;
    if (el.matches(":disabled")) return;
    if (el.matches("input[type=range]")) {
      panelDrag = el;
      panelPointer("pointerdown");
      return;
    }
    if (el.matches("input,textarea,select")) {
      el.focus();
    } else if (document.activeElement?.matches("input,textarea,select")) document.activeElement.blur();
    if (el.closest(".ex-view, .zoom-stage, .maplibregl-canvas, #bm-chart, .fb-framing-preview:has(img)") && !el.closest(".ex-zoom")) {
      panelDrag = el;
      panelPointer("pointerdown");
    } else {
      const action = el.closest("button, a, label, summary, input, [role=button]");
      // 照準からの click() だけでは、確認の窓を閉じた後のキー操作が直前のボタンに戻らない。
      if (action?.matches("button:enabled, a[href], summary")) action.focus({preventScroll:true});
      // 写真の見比べなど、押した位置そのものが入力になるボタンだけ照準の座標を渡す。
      if(action?.hasAttribute("data-point-pick")){
        if(!action.matches(":disabled")) action.dispatchEvent(new MouseEvent("click",{
          bubbles:true,cancelable:true,clientX:aimed.x,clientY:aimed.y,view:window,detail:1,
        }));
      } else if (action) action.click();
      else el.dispatchEvent(new MouseEvent("click", {bubbles:true, cancelable:true, clientX:aimed.x, clientY:aimed.y}));
    }
  }
  addEventListener("mouseup", e => {
    if (e.target.matches?.(".maplibregl-canvas")) return;
    if (e.button !== 0 || !panelDrag) return;
    const target = panelDrag;
    panelPointer("pointerup");
    // 地図の印などは離した瞬間に別の画面へ移る。元の面へクリックを重ねない。
    if (target !== panelDrag) return;
    panelDrag = null;
    if (!aimed || target.matches("input[type=range]")) return;
    // 実際にマウスを放した操作。キーボードからのクリック（detail=0）と区別し、
    // ポスターをドラッグした直後に同じ紙を開かないようにする。
    target.dispatchEvent(new MouseEvent("click", {bubbles:true, cancelable:true, detail:1, clientX:aimed.x, clientY:aimed.y}));
  });
  // 動くたびに紙面全体を再計算せず、照準だけ先に合成する。
  // 押せるものの強調は1フレームに1回。クリック判定には常に最新の座標を使う。
  let hoverFrame = 0, hovered = null;
  function highlight(next) {
    if (next === hovered) return;
    hovered?.classList.remove("aim-over");
    hovered = next;
    next?.classList.add("aim-over");
    reticle.classList.toggle("aim-hit",!!next);
  }
  function updateHover() {
    hoverFrame = 0;
    if (!aimed || !inPanel() || panelDrag) return highlight(null);
    options.hover(aimed);
    const hit = document.elementFromPoint(aimed.x,aimed.y)?.closest("button,summary,a,input,select,textarea,[role=button],[role=option]");
    highlight(hit && !hit.matches(":disabled,[aria-disabled=true]") ? hit : null);
  }
  function queueHover() {
    if (!hoverFrame && aimed && inPanel()) hoverFrame = requestAnimationFrame(updateHover);
  }
  document.addEventListener("scroll", queueHover, true);
  function moveAim(dx, dy) {
    const speed = inPanel() ? prefs.cursorSpeed/100 : 1;
    aimed.x = THREE.MathUtils.clamp(aimed.x + dx*speed, 0, innerWidth-1);
    aimed.y = THREE.MathUtils.clamp(aimed.y + dy*speed, 0, innerHeight-1);
    reticle.style.transform = `translate3d(${aimed.x}px,${aimed.y}px,0) scale(var(--pointer-size,1))`;
    queueHover();
  }
  function stopAim() {
    stopScroll();
    options.close();
    if (!aimed) return;
    panelDrag = null;
    aimed = null;
    cancelAnimationFrame(hoverFrame);
    hoverFrame = 0;
    highlight(null);
    reticle.classList.remove("choosing","menu-pointer");
    reticle.style.removeProperty("transform");
  }
  addEventListener("mousemove", e => {
    if (e.target.matches?.(".maplibregl-canvas")) return;
    if (!aimed) return;
    // 歩行カメラへ同じ移動量を二重に渡さない。
    e.stopPropagation();
    moveAim(e.movementX, e.movementY);
    if (panelDrag) panelPointer("pointermove");
  }, true);
  function releaseAim() { if (!inPanel()) stopAim(); }
  addEventListener("keyup", e => { if (!e.ctrlKey) releaseAim(); }, true);
  addEventListener("keydown", e => { if (aimed && inPanel()) options.key(e); }, true);
  addEventListener("resize", options.close);
  addEventListener("blur", () => { options.close(); panelDrag = null; releaseAim(); });
  document.addEventListener("fullscreenchange", releaseAim);

  function centerOn(element) {
    if (!aimed || !element) return;
    const r=element.getBoundingClientRect();
    aimed.x=r.left+r.width/2;
    aimed.y=r.top+r.height/2;
    moveAim(0,0);
  }
  return { centerOn, beginAim, stopAim, clickReading, scrollReading, readingPanel, get position() { return aimed; } };
}
