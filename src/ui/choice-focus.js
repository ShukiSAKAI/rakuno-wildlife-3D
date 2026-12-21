// 列数の違う絵札、タブ、見出しを実際の位置でたどる。
export function moveFocus(panel, key) {
  const buttons = Array.from(panel.querySelectorAll("button:enabled")).filter(b => !b.closest("[inert]") && b.getClientRects().length);
  const from = document.activeElement;
  if (!buttons.includes(from)) return buttons[0]?.focus();
  const center = b => {
    const r = b.getBoundingClientRect();
    return [r.x + r.width/2, r.y + r.height/2];
  };
  const [x,y] = center(from);
  const vertical = key === "ArrowUp" || key === "ArrowDown";
  const sign = key === "ArrowUp" || key === "ArrowLeft" ? -1 : 1;
  let winner, best = Infinity;
  for (const b of buttons) {
    const [u,v] = center(b);
    const distance = sign * (vertical ? v-y : u-x);
    const score = distance + 2.5 * Math.abs(vertical ? u-x : v-y);
    if (distance > 3 && score < best) { best = score; winner = b; }
  }
  winner?.focus();
}

// 一覧内の矢印と、窓の端での Tab。入力欄や選択欄の標準操作は残す。
export function choiceKey(panel,e) {
  if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return;
  if(e.code==="Tab"){
    const all=Array.from(panel.querySelectorAll("button:enabled,a[href],input:enabled,select:enabled,summary,textarea:enabled,[tabindex='0']:not(:disabled)"))
      .filter(el=>el.tabIndex>=0&&!el.closest("[inert]")&&el.getClientRects().length);
    if(!all.length)return;
    const i=all.indexOf(document.activeElement);
    if(i<0||i===(e.shiftKey?0:all.length-1)){
      e.preventDefault();
      all[e.shiftKey?all.length-1:0].focus();
    }
    return;
  }
  const active=document.activeElement;
  if(!active?.matches("button")||!panel.contains(active))return;
  if(e.code.startsWith("Arrow")){
    e.preventDefault();
    moveFocus(active.closest(".ph-poses,.ph-preset")||panel,e.code);
  }
}
