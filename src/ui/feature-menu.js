import { icon } from "./icons.js";
import { closeSheet, resetSheet } from "./sheet.js";

// 入口も利用条件も散歩の画面と共有する。選んだときだけ各機能を呼び出す。
export function createFeatureMenu({ available, sections, opened, closed }) {
  const trigger = document.getElementById("pc-features");
  const shade = document.createElement("div");
  shade.id = "feature-shade";
  const menu = document.createElement("section");
  menu.id = "feature-menu";
  menu.className = "sheet";
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-modal", "true");
  menu.setAttribute("aria-labelledby", "feature-title");
  trigger.setAttribute("aria-controls", menu.id);
  menu.hidden = shade.hidden = true;
  menu.innerHTML = `
    <header><h2 id="feature-title">${icon("menu")}機能一覧</h2>
      <span><kbd>Tab</kbd> / <kbd>Esc</kbd> 閉じる</span>
      <button type="button" aria-label="閉じる">${icon("close")}</button>
    </header>
    <div class="fm-body">
      <div class="fm-grid"></div>
      <p class="fm-hint"></p>
      <h3 id="feature-heading"></h3>
      <div class="fm-list" role="group" aria-labelledby="feature-heading"></div>
    </div>
    <footer><span hidden>下に続きます</span>矢印キーで移動　Enter で選ぶ</footer>`;
  document.body.append(shade, menu);
  const grid = menu.querySelector(".fm-grid"), list = menu.querySelector(".fm-list");
  const hint = menu.querySelector(".fm-hint"), body = menu.querySelector(".fm-body");
  const exit = menu.querySelector("header button");
  const more = menu.querySelector("footer span");
  function updateScrollHint() {
    more.hidden = body.scrollTop + body.clientHeight >= body.scrollHeight - 2;
  }
  body.addEventListener("scroll", updateScrollHint);
  const resize = new ResizeObserver(updateScrollHint);
  resize.observe(body);
  resize.observe(list);
  let groups, selected = 0;
  const keyLabel = key => key ? `<kbd>${key}</kbd>` : "";

  function select(index) {
    selected = index;
    const group = groups[index];
    Array.from(grid.children).forEach((b, i) => b.setAttribute("aria-pressed", i === index));
    hint.textContent = group.hint;
    menu.querySelector("h3").textContent = group.title;
    list.innerHTML = group.items.map(({symbol, title, note, key, lock}, i) =>
      `<button type="button" data-item="${i}" ${lock ? "disabled" : ""}>
        ${icon(symbol)}<span><b>${title}</b><small>${lock || note}</small></span>
        ${lock ? icon("lock") : keyLabel(key) || '<span aria-hidden="true">›</span>'}
      </button>`).join("");
    body.scrollTop = 0;
  }

  function open() {
    resetSheet(menu);
    groups = sections();
    grid.innerHTML = groups.map(({title, symbol, hint}, i) =>
      `<button type="button" data-group="${i}" aria-description="${hint}">
        ${icon(symbol)}${title}</button>`).join("");
    select(selected);
    menu.hidden = shade.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    grid.children[selected].focus({preventScroll:true});
    opened();
  }
  function finish() {
    shade.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    closed();
  }
  function close() {
    closeSheet(menu, finish);
  }
  function choose(e) {
    e.stopPropagation();
    const button = e.target.closest("button");
    if (!button || button.disabled || menu.classList.contains("closing")) return;
    if (button === exit) return close();
    if (button.dataset.group != null) {
      button.focus({preventScroll:true});
      select(Number(button.dataset.group));
      return;
    }
    const item = groups[selected].items[button.dataset.item];
    // 元の操作の中で開く。確認窓や視点の固定に必要なブラウザの操作権を保つ。
    menu.hidden = true;
    finish();
    item.run(open);
  }

  // 通常のマウスと、視点を固定したまま動くゲーム内カーソルの両方に対応。
  function describe(button) {
    hint.textContent = groups[button?.dataset.group ?? selected].hint;
  }
  grid.addEventListener("mouseover", e => describe(e.target.closest("button")));
  grid.addEventListener("mouseleave", () => describe());
  grid.addEventListener("focusin", e => describe(e.target));
  new MutationObserver(() => describe(grid.querySelector(".aim-over")))
    .observe(grid, {subtree:true, attributes:true, attributeFilter:["class"]});

  function move(key) {
    const rows = [exit];
    for (const box of [grid, list]) rows.push(...box.querySelectorAll("button:enabled"));
    const current = document.activeElement;
    const at = rows.indexOf(current);
    let next = at + (key === "ArrowLeft" ? -1 : 1);
    if (at >= 0 && (key === "ArrowDown" || key === "ArrowUp")) {
      const sign = key === "ArrowDown" ? 1 : -1;
      const here = current.getBoundingClientRect();
      // ボタンの列数はウィンドウ幅と文字の倍率で変わる。現在の配置から隣の行を選ぶ。
      const candidates = rows.map((b, i) => {
        const r = b.getBoundingClientRect();
        const dy = sign * (r.top - here.top);
        return {i, dy, dx:Math.abs(r.left - here.left)};
      }).filter(p => p.dy > 4).sort((a,b) => a.dy - b.dy || a.dx - b.dx);
      next = candidates[0]?.i ?? at;
    }
    rows[(next + rows.length) % rows.length].focus();
  }
  function keydown(e) {
    const modified = e.altKey || e.metaKey || e.ctrlKey || e.isComposing;
    if (menu.hidden) {
      if (e.code !== "Tab" || modified || e.shiftKey || e.defaultPrevented ||
          e.target.closest?.("input, textarea, select, [contenteditable]") || !available()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) open();
      return;
    }
    if (document.querySelector("dialog[open], .confirm-sheet:not([hidden])")) return;
    e.stopImmediatePropagation();
    // ブラウザのショートカットは残し、散歩の操作には渡さない。
    if (modified) return;
    e.preventDefault();
    if (menu.classList.contains("closing")) return;
    if (e.code === "PageDown" || e.code === "PageUp") {
      body.scrollTop += body.clientHeight * (e.code === "PageDown" ? 0.85 : -0.85);
      return;
    }
    if (e.code.startsWith("Arrow")) return move(e.code);
    if (e.repeat) return;
    if (e.code === "Tab" || e.code === "Escape") return close();
    if (e.code === "Backspace") grid.children[selected].focus();
    if (["Space","Enter","NumpadEnter"].includes(e.code)) {
      const b = document.activeElement;
      if (!menu.contains(b)) return;
      b.click();
      if (grid.contains(b)) list.querySelector("button:enabled")?.focus();
    }
  }
  trigger.onclick = e => {
    e.stopPropagation();
    if (available()) open();
  };
  shade.onclick = close;
  menu.onclick = choose;
  window.addEventListener("keydown", keydown, true);
  return {get active() { return !menu.hidden; }, close};
}
