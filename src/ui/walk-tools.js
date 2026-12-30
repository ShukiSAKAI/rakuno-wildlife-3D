import { t } from "../locale/i18n.js";
import { icon } from "./icons.js";
import { illustration, pinArt } from "./field-art.js";
import { menuArtwork } from "./walk-menu-art.js";

export const tools = [
  ["lens","双眼鏡","binoculars"], ["view","視点","view"], ["auto","自動歩行","walk"],
  ["photo","記念撮影","camera"], ["scenery","景色","photo"], ["tour","遊覧飛行","tour"],
  ["call","呼び寄せる","call"], ["gesture","しぐさ","gesture"], ["home","並木に戻る","here"],
];

export function pinnedTools(saved) {
  if (!Array.isArray(saved)) return [];
  return [...new Set(saved.filter(id => tools.some(([key]) => key===id)))].slice(0,2);
}

export function installWalkTools({button, bookBtn, pickBtn}) {
  const byId = id => document.getElementById(id);
  const bar = byId("t-buttons");
  const more = button("t-more",illustration("gear")+'<small>道具</small>',"散歩の道具");
  const pace = button("t-pace",icon("run")+'<small>走る</small>',"自動で走る");
  pace.hidden = true;
  const fixed = document.createElement("div");
  fixed.id = "t-fixed";
  bar.append(bookBtn, more, pace, fixed);
  document.body.append(pickBtn);
  const map = button("t-open-map",icon("map")+" 学内の地図","学内の地図を開く");
  map.onclick = () => { byId("hud-toggle").click(); byId("minimap").click(); };
  byId("hud-status").after(map);

  // 元の操作と固定した近道は同じ処理へ送る。自動歩行の状態や視点の絵の変化は各操作で管理する。
  const actions = document.createElement("div");
  actions.hidden = true;
  for (const [id] of tools) actions.append(byId("t-"+id));
  actions.append(byId("t-bgm"),byId("t-run"));
  document.body.append(actions);
}
const signs = {lens:"watch",view:"view",auto:"boot",photo:"camera",scenery:"tree",tour:"fly",call:"whistle",gesture:"glove",home:"sign"};
// パネルと近道で同じ操作・条件を引く。順番は携帯版の保存済みの道具を含めて共通。
const slots = {lens:[3,0],view:[0,2],photo:[3,1],scenery:[3,5],tour:[0,4],call:[3,3],gesture:[5,3],home:[0,5]};
export function toolAction(id, sections, autoTool) {
  if (id === "auto") return autoTool();
  const [group, item] = slots[id];
  return sections[group].items[item];
}

const storage = "walkToolPins1";
function readPins() {
  try { return pinnedTools(JSON.parse(localStorage.getItem(storage))); } catch { return []; }
}
const toolLabel = id => tools.find(([key]) => id === key)[1];
const byId = id => document.getElementById(id);

function desktopTools() {
  const row = document.createElement("div");
  row.className = "gp-kit-row";
  row.innerHTML = `<button type="button" id="pc-grove-tools" title="散歩の道具" aria-label="散歩の道具">${illustration("gear")}<span>道具</span></button>
    <div id="t-fixed"></div>`;
  byId("pc-features").after(row);
  return row.firstElementChild;
}

export function createToolPocket({ touch, available, action, enter, choose, close }) {
  const trigger = touch ? byId("t-more") : desktopTools();
  const quick = byId("t-fixed"), stop = byId("t-stop"), lens = byId("t-lens");
  const manual = byId("flight-manual");
  const root = document.createElement("div");
  root.id = "t-more-menu";
  root.hidden = true;
  root.innerHTML = `<section aria-labelledby="tool-title" role="dialog" aria-modal="true">
    <header><h2 id="tool-title">${menuArtwork("gear")}散歩の道具</h2>
      <button type="button" id="tool-pin" aria-pressed="false">${pinArt}<span>固定する</span></button>
      <button type="button" aria-label="閉じて散歩に戻る" id="tool-close">${icon("close")}</button>
    </header>
    <div id="tool-grid">${tools.map(([id,name]) => `<button type="button" id="tool-${id}" data-tool="${id}">
      <i>${menuArtwork(signs[id])}</i><span>${name}</span><small></small>
    </button>`).join("")}</div>
    <div id="tool-note" role="status"></div>
    <button type="button" id="tool-info" aria-haspopup="dialog">${icon("info")}インフォメーション</button>
  </section>`;
  document.body.append(root);
  trigger.setAttribute("aria-controls",root.id);
  trigger.setAttribute("aria-haspopup","dialog");
  trigger.setAttribute("aria-expanded","false");
  const grid = byId("tool-grid"), pin = byId("tool-pin"), note = byId("tool-note"), info = byId("tool-info");
  const pins = readPins();
  let editing = false, replace = "", actions;

  function refreshQuick() {
    const ids = [...pins];
    if (touch && document.documentElement.dataset.walkDisplay === "full" && ids.length < 2 && !ids.includes("view")) ids.push("view");
    // スマホには独立した停止ボタンがある。PCでは自動歩行の間だけ、すぐに止まれる位置を確保。
    const walking = !stop.hidden;
    if (!touch && walking && !ids.includes("auto")) ids.unshift("auto");
    quick.innerHTML = ids.map(id => {
      if (touch && ((id === "lens" && lens.hidden) || (id === "auto" && walking))) return "";
      const halt = id === "auto" && walking;
      const name = halt ? "止まる" : id==="tour" && manual && !manual.hidden ? "手動へ" : toolLabel(id);
      const caption = touch && !halt ? ({home:"並木へ",call:"呼ぶ"})[id] || name : name;
      const art = halt ? icon("pause") : illustration(signs[id]);
      return `<button type="button" id="pin-${id}" data-tool="${id}" aria-label="${name}" title="${name}" class="${halt?"stopping":""}">${art}<small>${caption}</small></button>`;
    }).join("");
  }
  function reflect(message = "") {
    pin.setAttribute("aria-pressed",String(editing));
    pin.querySelector("span").textContent = editing ? "完了" : "固定する";
    for (const b of grid.children) {
      const id = b.dataset.tool, item = actions[id], fixed = pins.includes(id);
      const blocked = !editing && !!item.lock;
      b.classList.toggle("locked",blocked);
      b.classList.toggle("pinned",fixed);
      b.classList.toggle("pending",replace === id);
      b.toggleAttribute("data-locked",blocked);
      if (editing) b.setAttribute("aria-pressed",String(fixed));
      else b.removeAttribute("aria-pressed");
      b.querySelector("span").textContent = id==="tour" && item.title==="遊覧飛行をやめる" ? "手動へ" : toolLabel(id);
      b.querySelector("small").textContent = blocked ?
        (id==="lens" && item.lock.includes("野帳") ? "野帳15種" : "条件を見る") : "";
      b.setAttribute("aria-description", blocked ? t(item.lock) : fixed ? t("散歩画面に固定中") : "");
      if (blocked) b.setAttribute("aria-label",t("{name}の条件を見る",{name:t(toolLabel(id))}));
      else b.removeAttribute("aria-label");
    }
    note.textContent = message || (editing ? `散歩画面に固定（${pins.length}/2）` : "");
    info.hidden = !!note.textContent;
  }
  function edit(value) {
    editing = value;
    replace = "";
    reflect();
  }
  function togglePin(id) {
    const index = pins.indexOf(id);
    if (replace && index >= 0) pins[index] = replace;
    else if (index >= 0) pins.splice(index,1);
    else if (pins.length < 2) pins.push(id);
    else {
      replace = replace === id ? "" : id;
      reflect(replace ? t("「{tool}」と入れ替える道具を選んでね",{tool:t(toolLabel(id))}) : "");
      return;
    }
    replace = "";
    refreshQuick();
    try { localStorage.setItem(storage,JSON.stringify(pins)); }
    catch { reflect("この端末では今回だけ使えます"); return; }
    reflect();
  }
  function open(id) {
    if (!root.hidden) return;
    enter(root,trigger);
    actions = Object.fromEntries(tools.map(([key]) => [key,action(key)]));
    grid.scrollTop = 0;
    edit(false);
    const first = id ? byId("tool-"+id) : grid.querySelector("button:not([data-locked])");
    (first || pin).focus({preventScroll:true});
    if (id) {
      first?.scrollIntoView({block:"nearest"});
      if (actions[id].lock) reflect(actions[id].lock);
    }
  }
  function select(e) {
    const id = e.target.closest("[data-tool]")?.dataset.tool;
    if (!id || root.classList.contains("closing")) return;
    e.stopPropagation();
    const direct = e.currentTarget === quick;
    if (direct && (!available() || !root.hidden)) return;
    if (editing && !direct) return togglePin(id);
    const item = action(id);
    if (item.lock) return direct ? open(id) : reflect(item.lock);
    if (direct) item.run();
    else choose(item,() => open(id));
  }
  pin.onclick = () => edit(!editing);
  byId("tool-close").onclick = close;
  info.onclick = () => choose(action("info"),() => open());
  root.onclick = e => { if (e.target === root) close(); };
  trigger.onclick = e => {
    e.stopPropagation();
    if (!root.hidden) close();
    else if (available()) open();
  };
  grid.onclick = quick.onclick = select;
  document.addEventListener("reading-settings",refreshQuick);
  const observer = new MutationObserver(refreshQuick);
  for (const el of [stop,lens,manual]) if (el) observer.observe(el,{attributeFilter:["hidden"]});
  refreshQuick();
  return {root, back() {
    if (replace) { replace = ""; reflect(); }
    else if (editing) edit(false);
    else close();
  }};
}
