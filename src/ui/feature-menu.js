import { icon } from "./icons.js";
import { closeSheet, resetSheet } from "./sheet.js";
import { groups, pages, spread, esc } from "./feature-pages.js";
import { menuArtwork, menuFront, menuFooter } from "./walk-menu-art.js";
import { createToolPocket, toolAction } from "./walk-tools.js";

import { moveFocus } from "./choice-focus.js";

export function createFeatureMenu({ touch, available, sections, opened, closed, companion, autoTool, info, center, menuSuggestion }) {
  const trigger = document.getElementById(touch ? "t-pause" : "pc-features");
  const shade = document.createElement("div"), menu = document.createElement("section");
  shade.id = "feature-shade";
  menu.id = "feature-menu";
  menu.className = "grove-panel";
  menu.setAttribute("role","dialog");
  menu.setAttribute("aria-modal","true");
  menu.setAttribute("aria-labelledby","gp-title");
  trigger.setAttribute("aria-controls",menu.id);
  menu.hidden = shade.hidden = true;
  document.body.append(shade,menu);
  let panel = null, origin = null, current = -1, group, last = 1, suggestion;
  const pocket = createToolPocket({
    touch, available, enter, choose, close,
    action: id => id === "info" ? {run:info} : toolAction(id, sections(), autoTool),
  });

  function enter(root,button) {
    resetSheet(root);
    panel = root;
    origin = button;
    root.hidden = false;
    button.setAttribute("aria-expanded","true");
    document.body.classList.toggle("tools-open",root !== menu);
    opened();
  }
  function finish(restore) {
    shade.hidden = true;
    document.body.classList.remove("tools-open");
    origin.setAttribute("aria-expanded","false");
    panel = null;
    closed();
    if (restore && !touch && !document.pointerLockElement) origin.focus({preventScroll:true});
  }
  function close() {
    if (panel) closeSheet(panel,() => finish(true));
  }
  function choose(item, back) {
    if (!panel || panel.classList.contains("closing")) return;
    // 視点固定や確認窓に必要な、押した瞬間の操作権を保つ。
    panel.hidden = true;
    finish(false);
    item.run(back);
  }
  function draw(index, target, animate = true) {
    current = index;
    let content;
    if (index < 0) {
      group = null;
      const next = menuSuggestion?.();
      suggestion = next?.title && next.label && typeof next.run === "function" ? next : null;
      content = menuFront(groups, suggestion, esc);
    } else {
      last = index;
      group = sections()[index];
      const symbol = groups.find(g => g[2] === index)[0];
      const leaf = Math.max(0,pages[index].findIndex(([,ids]) => ids.includes(target)));
      content = `<div class="gp-name"><button type="button" data-home aria-label="メニューに戻る">${icon("back")}</button>
        ${menuArtwork(symbol)}<h2 id="gp-title">${esc(group.title)}</h2></div>
        ${spread(index,group.items,leaf,companion(),touch)}`;
    }
    menu.classList.toggle("gp-sub",index >= 0);
    menu.innerHTML = `<div class="gp-content ${animate ? index < 0 ? "gp-back" : "gp-in" : ""}">${content}</div>
      <button type="button" class="gp-x" data-exit aria-label="閉じて散歩に戻る">${icon("close")}</button>
      ${menuFooter(touch,index >= 0)}`;
    const selector = index < 0 ? `[data-group="${last}"]` : target != null ?
      `[data-item="${target}"]` : "[data-part]:not([hidden]) [data-item]:not([data-locked])";
    const focus = menu.querySelector(selector) || menu.querySelector("[data-home]");
    focus?.focus({preventScroll:true});
    if (target != null) focus?.scrollIntoView({block:"nearest"});
  }
  function open(index = -1, target) {
    if (panel) return;
    shade.hidden = false;
    enter(menu,trigger);
    draw(index,target,false);
  }
  function back() {
    if (panel === pocket.root) pocket.back();
    else if (current >= 0) draw(-1);
    else close();
  }
  function describe(b) {
    const line = menu.querySelector(".pg-tip");
    if (!line || !group) return;
    const item = b && group.items[Number(b.dataset.item)];
    const touchNote = touch && ({"6-2":"近くで「乗る」「降りる」を押す","3-5":"ボタンを隠して景色を見る"})[current+"-"+b?.dataset.item];
    line.textContent = item ? item.lock || touchNote || item.note : "";
    line.classList.toggle("pg-warning",!!item?.lock);
  }
  menu.onclick = e => {
    e.stopPropagation();
    const b = e.target.closest("button");
    if (!b || b.disabled || menu.classList.contains("closing")) return;
    if (b.hasAttribute("data-exit")) return close();
    if (b.hasAttribute("data-home")) return back();
    if (b.hasAttribute("data-continue") && suggestion) {
      return choose(suggestion,() => {
        open();
        const bookmark = menu.querySelector("[data-continue]");
        bookmark?.focus({preventScroll:true});
        if (bookmark && !touch && document.pointerLockElement) center(bookmark);
      });
    }
    if (b.dataset.group != null) return draw(Number(b.dataset.group));
    if (b.dataset.leaf != null) {
      for (const tab of menu.querySelectorAll("[data-leaf]")) tab.setAttribute("aria-pressed",String(tab === b));
      for (const row of menu.querySelectorAll("[data-part]")) row.hidden = row.dataset.part !== b.dataset.leaf;
      menu.querySelector(".gp-rows").scrollTop = 0;
      return describe(null);
    }
    if (b.dataset.item != null) {
      const index = current, id = Number(b.dataset.item);
      const item = group.items[id];
      if (item.lock) return describe(b);
      const top = menu.querySelector(".gp-rows").scrollTop;
      choose(item,() => {
        open(index,id);
        menu.querySelector(".gp-rows").scrollTop = top;
        const button=menu.querySelector(`[data-item="${id}"]`);
        button?.scrollIntoView({block:"nearest"});
        // 戻った直後に、選んだ項目とゲーム内カーソルの指す項目をそろえる。
        if (button && !touch && document.pointerLockElement) center(button);
      });
    }
  };
  menu.addEventListener("focusin",e => describe(e.target.closest("[data-item]")));
  menu.addEventListener("pointerover",e => {
    if (e.pointerType === "mouse") describe(e.target.closest("[data-item]"));
  });
  menu.addEventListener("pointerleave",() => describe(null));
  new MutationObserver(changes => {
    if (changes.some(c => c.target.hasAttribute("data-item"))) describe(menu.querySelector("[data-item].aim-over"));
  }).observe(menu,{attributes:true,subtree:true,attributeFilter:["class"]});

  function keydown(e) {
    const modified = e.altKey || e.metaKey || e.ctrlKey || e.isComposing;
    if (!panel) {
      if (e.code !== "Tab" || modified || e.shiftKey || e.defaultPrevented ||
          e.target.closest?.("input, textarea, select, [contenteditable]") || !available()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) open();
      return;
    }
    if (document.querySelector("dialog[open], .confirm-sheet:not([hidden])")) return;
    e.stopImmediatePropagation();
    if (modified) return;
    e.preventDefault();
    if (panel.classList.contains("closing")) return;
    if (e.code.startsWith("Arrow")) return moveFocus(panel,e.code);
    if (e.code === "PageDown" || e.code === "PageUp") {
      const body = panel.querySelector(".gp-rows,#tool-grid,.gp-buttons")?.closest(".gp-rows,#tool-grid,.gp-content");
      if (body) body.scrollTop += body.clientHeight * (e.code === "PageDown" ? .85 : -.85);
      return;
    }
    if (e.repeat) return;
    if (e.code === "Tab") close();
    else if (e.code === "Escape" || e.code === "Backspace") back();
    else if (["Space","Enter","NumpadEnter"].includes(e.code) && panel.contains(document.activeElement)) document.activeElement.click();
  }
  if (!touch) trigger.onclick = e => {
    e.stopPropagation();
    if (available()) open();
  };
  shade.onclick = close;
  window.addEventListener("keydown",keydown,true);
  return {get active() { return !!panel; }, open, close};
}
