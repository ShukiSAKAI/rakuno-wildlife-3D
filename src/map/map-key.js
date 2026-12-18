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

export function setupMapKey(panel, map) {
  const open = panel.querySelector("#bm-show-key");
  const key = panel.querySelector("#bm-key");
  const count = open.querySelector("small");
  const buttons = [...key.querySelectorAll("[data-layer]")];
  function toggle(show) {
    key.hidden = !show;
    open.setAttribute("aria-expanded",String(show));
    if (show) {
      panel.scrollTop=0;
      key.querySelector(".bm-legend").scrollTop = 0;
      buttons[0].focus({preventScroll:true});
    } else if (key.contains(document.activeElement)) {
      open.focus({preventScroll:true});
    }
  }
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
  key.querySelector(".bm-back").onclick = () => toggle(false);
  key.onclick = e => { if (e.target===key) toggle(false); };
  open.onclick = () => toggle(key.hidden);
  const showRecords = () => set(buttons.find(b=>b.dataset.layer==="obs"),true);
  return {
    showRecords,
    close:() => { if (!key.hidden) toggle(false); },
    handle(e) {
      if (key.hidden || e.code!=="Escape") return false;
      toggle(false);
      e.preventDefault();
      return true;
    },
  };
}
