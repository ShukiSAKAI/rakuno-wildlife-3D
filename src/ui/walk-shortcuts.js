// 散歩の近道。発言の送信や記念撮影、入力の開始は各機能に任せる。
import { illustration } from "./field-art.js";
import { icon } from "./icons.js";

const byId = id => document.getElementById(id);
function shortcut(id, html, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.id = id;
  button.innerHTML = html;
  button.addEventListener("pointerdown", e => e.stopPropagation());
  button.addEventListener("click", e => {
    e.stopPropagation();
    if (e.detail > 0) button.blur();
    action();
  });
  return button;
}

// 班の発言欄・名前などで数字を入力しているときは、散歩の操作を横取りしない。
export function foldKey(e, available) {
  return e.code === "Digit9" && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
    !e.repeat && !e.defaultPrevented && !e.isComposing && e.keyCode !== 229 &&
    !e.target?.closest?.("input, textarea, select, [contenteditable]") &&
    byId("chat").hidden && available();
}

export function lookLabel(mode, lockBlocked) {
  return mode === "move" || (mode === "lock" && !lockBlocked) ? "マウス移動" : "右ドラッグ";
}

export function installWalkShortcuts({ touch, available, takePhoto, showKeys, lockBlocked }) {
  if (byId("walk-fold")) return;
  const body = document.body;
  const fold = shortcut("walk-fold", "<span></span>" + (touch ? "" : "<kbd>9</kbd>"), toggle);
  fold.setAttribute("aria-controls", touch
    ? "t-chat t-photo walk-coach-line"
    : "pc-grove-tools pc-book pc-chat pc-info pc-home pc-settings t-fixed");
  function expand(open) {
    body.classList.toggle("shortcuts-folded", !open);
    fold.setAttribute("aria-expanded", String(open));
    fold.setAttribute("aria-label", open ? "操作をたたむ" : "操作を表示");
    fold.querySelector("span").textContent = open ? "たたむ" : "操作";
  }
  function toggle() {
    if (available()) expand(body.classList.contains("shortcuts-folded"));
  }

  if (touch) {
    const tools = document.createElement("div");
    tools.id = "walk-shortcuts";
    tools.setAttribute("role", "group");
    tools.setAttribute("aria-label", "散歩の操作");
    // 同じボタンを移すと、未読件数、班への参加、会話を閉じた後の状態を保てる。
    const chat = byId("t-chat"), photo = byId("t-photo");
    photo.insertAdjacentHTML("beforeend", '<small class="t-lab" aria-hidden="true">記念撮影</small>');
    photo.setAttribute("aria-label", "記念撮影");
    const coach = document.createElement("div");
    coach.id = "walk-coach-line";
    coach.textContent = "左の丸で歩く　右で見回す";
    tools.append(fold, chat, photo, coach);
    tools.addEventListener("pointerdown", e => e.stopPropagation());
    tools.addEventListener("click", e => e.stopPropagation());
    byId("hud").append(tools);
  } else {
    fold.setAttribute("aria-keyshortcuts", "9");
    byId("side-buttons").append(fold);
    // 下の早見表は近道をたたんでも残す。H・Y と同じ窓を開く。
    const bar = byId("keyhint");
    const look = document.createElement("div");
    look.id = "walk-look";
    look.innerHTML = "<kbd></kbd>見回す";
    function reflectCamera() {
      look.firstChild.textContent = lookLabel(document.documentElement.dataset.cameraInput, lockBlocked);
    }
    reflectCamera();
    document.addEventListener("reading-settings", reflectCamera);
    bar.firstElementChild.after(look);
    const picture = shortcut("walk-picture", illustration("camera") + "記念撮影<kbd>Y</kbd>", () => {
      if (available()) takePhoto();
    });
    const keys = shortcut("walk-keys", icon("controls") + "操作一覧<kbd>H</kbd>", () => {
      if (available()) showKeys();
    });
    picture.setAttribute("aria-keyshortcuts", "Y");
    keys.setAttribute("aria-keyshortcuts", "H");
    bar.append(picture, keys);
    window.addEventListener("keydown", e => {
      if (!foldKey(e, available)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      expand(body.classList.contains("shortcuts-folded"));
    }, true);
  }
  expand(true);
  body.classList.add("walk-illustrated");
}
