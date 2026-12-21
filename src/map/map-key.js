import { choiceKey } from "../ui/choice-focus.js";

// 印の切り替えは全体図にだけ反映する。散歩中の写真や、選んで探している一種は消さない。
const layers = {
  obs: ["obs"],
  npc: ["npcs", "npc-report", "npc-report-label", "npc-mark", "npc-game", "npc-game-label", "npc-quiz", "npc-quiz-label"],
  sign: ["sign-mark", "sign-name"],
  peer: ["peers", "peer-name"],
};

export function applyMapKey(map, name, visible) {
  if (!map?.getLayer) return;
  for (const layer of layers[name] || []) {
    if (map.getLayer(layer)) map.setLayoutProperty(layer, "visibility", visible ? "visible" : "none");
  }
}

export function setupMapKey(panel, map, months) {
  const open = panel.querySelector("#bm-show-key");
  const key = panel.querySelector("#bm-key");
  const count = open.querySelector("small");
  const buttons = [...key.querySelectorAll("[data-layer]")];
  const calendar = panel.querySelector("#bm-months");
  const monthLabel = panel.querySelector("#bm-cal-label");
  const monthList = calendar.querySelector(".bm-month-list");
  let layer=null, trigger=null, blocked=[];
  // 印と月は同じ地図の上に重ねる。開く前から操作できなかった箇所は戻さない。
  function close() {
    if (!layer) return;
    layer.hidden=true;
    trigger.setAttribute("aria-expanded","false");
    for (const el of blocked) el.inert=false;
    if (!panel.hidden) trigger.focus({preventScroll:true});
    layer=trigger=null;
    blocked=[];
  }
  function show(node,button,first) {
    close();
    panel.scrollTop=0;
    layer=node;
    trigger=button;
    blocked=Array.from(panel.children).filter(el=>el!==node && !el.inert);
    for (const el of blocked) el.inert=true;
    node.hidden=false;
    button.setAttribute("aria-expanded","true");
    node.firstElementChild.scrollTop=0;
    first.focus({preventScroll:true});
    if(first.getBoundingClientRect().bottom>node.getBoundingClientRect().bottom)
      first.scrollIntoView({block:"nearest"});
  }
  function showMonths() {
    months.stop();
    const current=months.current();
    const counts=months.byMonth();
    const total=counts.reduce((n,x)=>n+x,0);
    const note=calendar.querySelector(".bm-no-date");
    note.hidden=!counts[0];
    note.textContent=counts[0]?"うち月不明 "+counts[0]+"件":"";
    const most=Math.max(1,...counts.slice(1));
    monthList.replaceChildren();
    for (let i=0;i<=12;i++) {
      const b=i?document.createElement("button"):calendar.querySelector('[data-month="0"]');
      if (i) {
        b.type="button";
        b.dataset.month=String(i);
        b.innerHTML=`<span>${i}月</span><small></small>`;
        b.style.setProperty("--share",counts[i]/most);
        monthList.append(b);
      }
      b.querySelector("small").textContent=(i?counts[i]:total)+"件";
      b.setAttribute("aria-pressed",String(current===i));
    }
    show(calendar,monthLabel,monthList.querySelector('[aria-pressed="true"]')||monthList.firstElementChild);
  }
  monthLabel.onclick=showMonths;
  calendar.onclick=e=>{
    const b=e.target.closest("[data-month]");
    if (b) months.choose(Number(b.dataset.month));
    if (b || e.target===calendar || e.target.closest(".bm-month-close")) close();
  };
  function set(button, visible) {
    if (String(visible) === button.getAttribute("aria-pressed")) return;
    button.setAttribute("aria-pressed",String(visible));
    map.showLayer(button.dataset.layer,visible);
    const chosen = buttons.filter(b=>b.getAttribute("aria-pressed")==="true").length;
    count.textContent = chosen + "/" + buttons.length;
    open.classList.toggle("bm-filtered",chosen!==buttons.length);
  }
  for (const b of buttons) b.onclick = () => set(b,b.getAttribute("aria-pressed")!=="true");
  key.querySelector(".bm-show-all").onclick = () => buttons.forEach(b => set(b,true));
  key.querySelector(".bm-back").onclick = close;
  key.onclick = e => { if (e.target===key) close(); };
  open.onclick = () => show(key,open,buttons[0]);
  const showRecords = () => set(buttons.find(b=>b.dataset.layer==="obs"),true);
  return {
    showRecords,
    close,
    get active() { return !!layer; },
    handle(e) {
      if (!layer) return false;
      if (["Escape","Backspace","KeyN"].includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) close();
      } else choiceKey(layer,e);
      return true;
    },
  };
}
