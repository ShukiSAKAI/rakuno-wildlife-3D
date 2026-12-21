import {illustration} from "./field-art.js";
import {icon} from "./icons.js";
import {choiceKey} from "./choice-focus.js";
import {closeSheet,resetSheet,swipeToClose} from "./sheet.js";
import {t} from "../locale/i18n.js";

// 季節や地図の条件を満たす記録の数は、分類を外しても残す。
// 再び選んだときに何件見えるかを、目印の重なりにかかわらず数える。
export function filterRecords(records, enabled, accepts) {
  const counts = new Map();
  const visible = records.filter(record => {
    if (!accepts(record)) return false;
    const key = record.group;
    counts.set(key, (counts.get(key) || 0) + 1);
    return enabled.has(key);
  });
  return {counts,visible};
}

export function createWalkFilters({groups,records,enabled,rebuild,togglePhotos,opened,closed}) {
  const trigger = document.getElementById("filters-toggle");
  const known = new Set(records.map(o=>o.group));
  const choices = Object.entries(groups).filter(([key])=>known.has(key));
  const panel = document.createElement("dialog");
  panel.id="walk-filters";
  panel.setAttribute("aria-labelledby","wf-title");
  panel.innerHTML=`<section class="sheet" hidden>
    <header>
      <h2 id="wf-title">${illustration("lens")}散歩の目印</h2>
      <button type="button" data-close aria-label="閉じる">${icon("close")}</button>
    </header>
    <div class="wf-options">
      <button class="mode" type="button">${illustration("photo")}<span>写真の目印</span><i aria-hidden="true"></i></button>
      <button type="button" data-all="markers">${illustration("tree")}<span>全部選ぶ</span></button>
    </div>
    <div id="marker-groups" role="group" aria-label="分類で絞りこむ">${choices.map(([key,[name,color]])=>`
      <button type="button" data-group="${key}" aria-pressed="true">
        <i>${illustration(key)}<span style="background:${color}"></span></i>
        <span>${name}<small></small></span>
        <i class="wf-check" aria-hidden="true">${icon("check")}</i>
      </button>`).join("")}
    </div>
    <footer><span role="status"></span><button type="button" data-close>完了</button></footer>
  </section>`;
  document.body.append(panel);
  const sheet=panel.querySelector("section"), grid=panel.querySelector("#marker-groups");
  const buttons=[...grid.children], mode=panel.querySelector(".mode");
  const all=panel.querySelector("[data-all]"), status=panel.querySelector("[role=status]");
  const label=trigger.querySelector("span");
  let scroll=0, focus;
  function update(counts,visible,photoMode) {
    const selected = buttons.filter(b=>enabled.has(b.dataset.group)).length;
    const complete=selected===buttons.length;
    mode.setAttribute("aria-pressed",String(photoMode));
    all.disabled=complete;
    label.textContent=complete?t("分類で絞りこむ"):t("分類 {n} / {max}",{n:selected,max:buttons.length});
    trigger.classList.toggle("filtered",!complete);
    for(const b of buttons){
      const {group}=b.dataset;
      b.setAttribute("aria-pressed",String(enabled.has(group)));
      b.querySelector("small").textContent=t("{n}件",{n:counts.get(group)||0});
    }
    status.textContent=visible?t("表示中の記録 {n}件",{n:visible}):
      selected?"条件に合う記録がありません":"分類を選んでください";
  }
  function open() {
    if(panel.open)return;
    resetSheet(sheet);
    sheet.hidden=false;
    document.body.classList.add("filters-open");
    trigger.setAttribute("aria-expanded","true");
    panel.showModal();
    opened();
    grid.scrollTop=scroll;
    (focus||buttons[0]||mode).focus({preventScroll:true});
  }
  function close(){
    if(!panel.open)return;
    scroll=grid.scrollTop;
    closeSheet(sheet,()=>{
      trigger.setAttribute("aria-expanded","false");
      document.body.classList.remove("filters-open");
      panel.close();
      closed();
    });
  }
  trigger.onclick=e=>{e.stopPropagation();open();};
  panel.addEventListener("cancel",e=>{e.preventDefault();close();});
  panel.addEventListener("keydown",e=>{
    e.stopPropagation();
    if(e.key==="Escape"||e.key==="Backspace"){
      e.preventDefault();if(!e.repeat)close();return;
    }
    // スクロールの外に続く行へも進めるよう、同じ列のボタンを先に探す。
    const i=buttons.indexOf(e.target);
    if(i>=0 && /^Arrow(Up|Down)$/.test(e.key) && !e.altKey && !e.ctrlKey && !e.metaKey){
      const cols=getComputedStyle(grid).gridTemplateColumns.split(" ").length;
      const next=i+(e.key==="ArrowUp"?-cols:cols);
      e.preventDefault();
      const to=next<0?mode:buttons[next]||sheet.querySelector("footer button");
      to.focus();
      return;
    }
    choiceKey(sheet,e);
  });
  panel.addEventListener("click",e=>{
    e.stopPropagation();
    if(sheet.classList.contains("closing"))return;
    const b=e.target.closest("button");
    if(e.target===panel||b?.hasAttribute("data-close"))return close();
    if(b===mode)return togglePhotos();
    if(b===all){
      for(const [key] of choices)enabled.add(key);
      rebuild();
      focus=buttons[0];grid.scrollTop=0;
      focus?.focus({preventScroll:true});
    }else if(b?.dataset.group){
      const key=b.dataset.group;
      enabled.has(key)?enabled.delete(key):enabled.add(key);
      focus=b;
      rebuild();
    }
  });
  swipeToClose(sheet,"header",close);
  return {update, get open(){return panel.open;}};
}
