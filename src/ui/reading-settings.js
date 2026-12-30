import { icon } from "./icons.js";
import { reduceGameMotion } from "./motion.js";
import { askConfirm } from "./confirm.js";
import { confirmCopy } from "./confirm-copy.js";

import { directions } from "../world/walk-weather.js";

const cameraNotes = {
  steady:"坂道で視点の上下の揺れを抑えます。",
  standard:"上下も左右も見回しやすい設定です。",
  slow:"少し高い位置から、ゆっくり歩きます。",
  quick:"小さな動きでもすばやく振り向けます。",
  overhead:"後ろから見るときは斜め上から見下ろし、左右だけを向きます。",
};
const inputNotes = {
  drag:"右ボタンを押したままマウスを動かすと、まわりを見回せます。",
  move:"景色の上でマウスを動かすと見回せます。",
  lock:"散歩中はマウスを固定します。Esc キーで解除できます。",
};
const defaults = {
  bgm: 100, sfx: 100, ambientVolume: 0, quietSteps: false, animalTaps: true,
  weatherPower: 70, windPower: 40, windTo: "E", shallowSnow: false, gentleWeather: false,
  bright: 100, text: 1, scale: 1, gfx: "auto",
  cursor: "arrow", cursorSpeed: 100, cursorSize: 100, reduceMotion: false,
  cameraStyle: "steady", cameraInput: "lock", lookSpeedX: 100, lookSpeedY: 100, reverseLook: false,
  showNames: true, walkPerf: true, walkDisplay: "normal", miniSize: "normal", wideLabels: true, matchPerf: false, alwaysCover: false,
  shortCelebration:false,quietCelebration:false, guidance:"auto", hideWalkInfo:false,
};
const touchDefaults = { ...defaults, cameraInput: "drag" };
export function readPreferences(touch=false) {
  let saved;
  try { saved = JSON.parse(localStorage.getItem("uiPrefs")); } catch { /* 初期値 */ }
  const initial = touch ? touchDefaults : defaults;
  const prefs = { ...initial, ...saved };
  if (touch) {
    // 従来の設定にはスマホ専用の初期値がない。初回だけ静かな表示で始める。
    if (!saved?.walkDisplay) prefs.walkPerf=false;
    if (!saved?.miniSize) prefs.wideLabels=false;
  }
  if (typeof prefs.windTo !== "string" || !Object.hasOwn(directions,prefs.windTo)) prefs.windTo=defaults.windTo;
  if (!["small","normal","large","off"].includes(prefs.miniSize)) prefs.miniSize="normal";
  if (!["simple","normal","full"].includes(prefs.walkDisplay)) prefs.walkDisplay="normal";
  if (!["full","auto","free","known"].includes(prefs.guidance)) prefs.guidance="auto";
  if (!["arrow","circle"].includes(prefs.cursor)) prefs.cursor=defaults.cursor;
  if (typeof prefs.cameraStyle !== "string" || !Object.hasOwn(cameraNotes, prefs.cameraStyle)) prefs.cameraStyle = defaults.cameraStyle;
  if (typeof prefs.cameraInput !== "string" || !Object.hasOwn(inputNotes, prefs.cameraInput)) prefs.cameraInput = initial.cameraInput;
  for (const [key,min,max] of [["lookSpeedX",45,180],["lookSpeedY",15,140]]) {
    const value = prefs[key];
    if (!Number.isFinite(value) || value < min || value > max || value % 5 !== 0) prefs[key] = defaults[key];
  }
  for (const [key,v] of Object.entries(defaults)) if (typeof v==="boolean" && typeof prefs[key]!=="boolean") prefs[key]=v;
  for (const [key, min, max] of [["bgm",0,100],["sfx",0,100],["ambientVolume",0,100],["weatherPower",5,100],["windPower",0,100],["bright",60,160],["scale",.9,1.2],["text",.9,1.3],["cursorSpeed",50,250],["cursorSize",75,175]]) {
    if (!Number.isFinite(prefs[key]) || prefs[key]<min || prefs[key]>max) prefs[key]=defaults[key];
  }
  return prefs;
}

// 散歩の支度・設定・最初の案内が同じ要素を使う。リセットしても野帳や通信設定は変えない。
export function setupReadingSettings(prefs, { save, sound, resetGraphics, miniSizeChanged, noPointerLock = false }) {
  const byId = id => document.getElementById(id);
  const root = document.documentElement;
  // 読み込めない一枚でレイアウトがずれたり、壊れた画像の印が残ったりしないようにする。
  document.addEventListener("error",event=>{
    const img=event.target;
    if(img.matches?.(".lb-zoom img")){
      const note=document.createElement("span");
      note.className="lb-nophoto";note.textContent="写真を読み込めませんでした";
      img.replaceWith(note);
      return;
    }
    // 本やヒントの写真は、撮影者と記録へのリンクを残して同じ写真だけを読み直す。
    if(img.matches?.("#journal .j-card img,#online-list .oc-photo img") && img.getAttribute("src") && !img.closest("a,button")) {
      const retry=document.createElement("button");
      retry.type="button";
      retry.className="photo-load-error";
      retry.setAttribute("aria-label","写真を読み直す");
      retry.title="写真を読み直す";
      retry.innerHTML=`${icon("photo")}<span>再試行</span>`;
      retry.onclick=()=>{
        const source=img.getAttribute("src");
        retry.replaceWith(img);
        img.src=source;
      };
      img.replaceWith(retry);
      return;
    }
    if(!img.matches?.(".campus-prints img,.wx-tile img,.wx-pic,.observer-photos img,.ex-frame img,.ex-crop img,.ex-thumbs img")) return;
    img.hidden=true;
    if (img.closest(".rq-observe,#journal .j-card,.oc-print,.oc-photo,.ex-frame,.ex-crop,.ex-thumbs")) {
      const note = document.createElement("small");
      note.className = "photo-load-error";
      note.textContent = img.closest(".ex-thumbs,.oc-print") ? "読込失敗" : img.closest(".j-card") ? "写真を表示できません" : "写真を読み込めませんでした";
      if (img.closest(".rq-observe")) img.nextElementSibling?.append(note);
      else img.replaceWith(note);
    } else if (img.closest(".campus-prints")) {
      img.parentElement.classList.add("missing");
      img.parentElement.textContent="写真を読み込めませんでした";
    }
  },true);
  const inputs = [...document.querySelectorAll("[data-reading]")];
  function apply() {
    root.style.setProperty("--ui-zoom", prefs.scale);
    root.toggleAttribute("data-small-panels", prefs.scale < 1);
    root.style.setProperty("--read-size", prefs.text);
    root.dataset.cursor = prefs.cursor;
    const cameraInput = noPointerLock && prefs.cameraInput === "lock" ? "drag" : prefs.cameraInput;
    root.dataset.cameraInput = cameraInput;
    root.dataset.cameraStyle = prefs.cameraStyle;
    byId("walk-view-note").textContent = cameraNotes[prefs.cameraStyle];
    byId("walk-input-note").textContent = inputNotes[cameraInput];
    root.dataset.walkDisplay = prefs.walkDisplay;
    root.dataset.guidance = prefs.guidance;
    root.toggleAttribute("data-info-away",prefs.hideWalkInfo);
    root.dataset.miniSize = prefs.miniSize;
    root.style.setProperty("--aim-size", prefs.cursorSize / 100);
    root.toggleAttribute("data-text-size",prefs.text !== 1);
    reduceGameMotion(prefs.reduceMotion);
    sound();
    for (const b of byId("pref-text").children) {
      const current = Number(b.dataset.v) === prefs.text;
      b.classList.toggle("on", current);
      b.setAttribute("aria-pressed", String(current));
    }
    for (const el of inputs) {
      const key = el.dataset.reading;
      const n = key === "cameraInput" ? cameraInput : prefs[key];
      if (key === "cameraInput" && el.value === "lock") el.disabled = noPointerLock;
      if (el.type === "checkbox") el.checked = n;
      else if (el.tagName === "BUTTON") el.setAttribute("aria-pressed",String(el.value===n));
      else {
        el.value = key === "scale" ? Math.round(n*100) : n;
        el.nextElementSibling.textContent = el.value + "%";
      }
    }
    document.dispatchEvent(new Event("reading-settings"));
  }
  for (const el of inputs) {
    const key = el.dataset.reading;
    const button = el.tagName === "BUTTON";
    el.addEventListener(button ? "click" : "input", () => {
      prefs[key] = button ? el.value : el.type === "checkbox" ? el.checked : Number(el.value) / (key === "scale" ? 100 : 1);
      if (key === 'miniSize') miniSizeChanged?.(prefs.miniSize);
      apply();
      save();
    });
  }
  for (const [label, value] of [["小",.9],["標準",1],["大",1.15],["特大",1.3]]) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.dataset.v = value;
    b.onclick = () => { prefs.text = value; apply(); save(); };
    byId("pref-text").append(b);
  }
  byId("reset-reading").onclick = async () => {
    if (!await askConfirm(confirmCopy("resetReading"))) return;
    const touch = document.body.classList.contains("touch");
    Object.assign(prefs, touch ? touchDefaults : defaults);
    if (touch) prefs.walkPerf=prefs.wideLabels=false;
    delete prefs.customGraphics;
    byId("bgm-choice").value = "auto";
    byId("bgm-choice").dispatchEvent(new Event("change"));
    apply();
    miniSizeChanged?.(prefs.miniSize);
    resetGraphics();
    save();
  };
  apply();
  // 地図側から表示を変えた場合も、設定には同じ状態を表示する。
  return function syncMiniSize(hidden) {
    if ((prefs.miniSize === "off") === hidden) return;
    prefs.miniSize = hidden ? "off" : "normal";
    apply();
    save();
  };
}
