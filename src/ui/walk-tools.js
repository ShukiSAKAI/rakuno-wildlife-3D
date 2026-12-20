import { icon } from "./icons.js";
import { motionPreference } from "./motion.js";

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
  const more = button("t-more",icon("more")+'<small>道具</small>',"散歩の道具");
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
  const pocket = document.createElement("div");
  pocket.id = "t-more-menu";
  pocket.hidden = true;
  pocket.innerHTML = `<section aria-labelledby="tool-title" role="dialog" aria-modal="true">
    <header><strong id="tool-title">${icon("leaf")} 散歩の道具</strong>
    <button type="button" id="tool-pin" aria-pressed="false">固定する</button>
    <button type="button" aria-label="しまう" id="tool-close">${icon("close")}</button></header>
    <div id="tool-grid"></div><div id="tool-note" role="status"></div>
    <button type="button" id="tool-info" aria-haspopup="dialog">${icon("info")} インフォメーション</button>
  </section>`;
  document.body.append(pocket);
  more.setAttribute("aria-haspopup","dialog");
  more.setAttribute("aria-controls", pocket.id);
  more.setAttribute("aria-expanded","false");
  const grid = byId("tool-grid"), note = byId("tool-note"), pin = byId("tool-pin");
  const storage = "walkToolPins1";
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storage)); } catch {}
  const pins = pinnedTools(saved);
  let editing = false;
  const hint = () => editing ? "いつも使う道具を2つまで選べます（"+pins.length+"/2）" : "";
  for (const [id,label,art] of tools) {
    const cell = button("tool-"+id,`<i>${icon(art)}</i><span>${label}</span><small></small>`,label);
    cell.dataset.tool = id;
    grid.append(cell);
  }
  function reflect() {
    const locked = byId("t-lens").hidden;
    const lens = byId("tool-lens");
    lens.classList.toggle("locked",locked);
    lens.querySelector("small").textContent = locked ? document.body.classList.contains("walk-mounted")?"徒歩で使用":"野帳15種" : "";
    for (const cell of grid.children) {
      const on = pins.includes(cell.dataset.tool);
      cell.classList.toggle("pinned",on);
      if (editing) cell.setAttribute("aria-pressed",String(on));
      else cell.removeAttribute("aria-pressed");
    }
    fixed.replaceChildren();
    const quickIds = [...pins];
    if (document.documentElement.dataset.walkDisplay==="full" && !quickIds.includes("view") && quickIds.length<2) quickIds.push("view");
    for (const id of quickIds) {
      if ((id==="lens" && locked) || (id==="auto" && !pace.hidden)) continue;
      const [,label,art] = tools.find(([key])=>id===key);
      const quick = button("pin-"+id,icon(art)+"<small>"+label+"</small>",label);
      quick.dataset.tool=id;
      fixed.append(quick);
    }
  }
  function edit(value) {
    editing = value;
    pin.textContent = value ? "完了" : "固定する";
    pin.setAttribute("aria-pressed",String(value));
    note.textContent=hint();
    reflect();
  }
  let closing;
  function toggle(open, instant=false) {
    closing?.cancel();
    closing=null;
    if (!open && !instant && !motionPreference.matches) {
      closing=pocket.animate([{opacity:1},{opacity:0}],{duration:150});
      closing.onfinish=()=>toggle(false,true);
      return;
    }
    if(open)edit(false);
    pocket.hidden=!open;
    document.body.classList.toggle("tools-open",open);
    more.setAttribute("aria-expanded",String(open));
    if (open && !motionPreference.matches) pocket.firstElementChild.animate(
      [{opacity:0,transform:"translateY(20px)"},{opacity:1,transform:"translateY(0)"}],
      {duration:250,easing:"cubic-bezier(.19,1.25,.4,1)"});
  }
  function select(e) {
    const id = e.target.closest("[data-tool]")?.dataset.tool;
    if (!id || closing) return;
    e.stopPropagation();
    if (editing && !pocket.hidden) {
      const i=pins.indexOf(id);
      if (i>=0) pins.splice(i,1);
      else if (pins.length<2) pins.push(id);
      else { note.textContent="固定済みの道具を1つ外してから選んでね。"; return; }
      try { localStorage.setItem(storage,JSON.stringify(pins)); } catch {}
      note.textContent=hint();
      reflect();
      return;
    }
    const action=byId("t-"+id);
    if (id==="lens" && action.hidden) {
      note.textContent=document.body.classList.contains("walk-mounted")?"相棒から降りて使おう。":"野帳に15種登録すると双眼鏡を使えるよ。";
      return;
    }
    if (!pocket.hidden) toggle(false,true);
    action.click();
  }
  pin.onclick = () => edit(!editing);
  byId("tool-info").onclick = () => { toggle(false,true); byId("t-info").click(); };
  byId("tool-close").onclick=()=>toggle(false);
  more.onclick = () => toggle(pocket.hidden);
  pocket.onclick = e => { if(e.target===pocket)toggle(false); };
  grid.onclick = fixed.onclick = select;
  document.addEventListener("reading-settings",reflect);
  const observer = new MutationObserver(reflect);
  for (const el of [byId("t-lens"),pace]) observer.observe(el,{attributeFilter:["hidden"]});
  reflect();
}
