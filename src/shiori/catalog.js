import {icon} from "../ui/icons.js";
import {goalRow} from "../ui/keepsake-goal.js";
import {esc} from "../exploration/elements.js";
import {paperShelves} from "../progress/paper-stock.js";
import {products,clothing,giftNote,owns} from "../progress/keepsakes.js";
import {pageOf} from "../observations/book-reader.js";

export const departments={
  outfit:"服",things:"小物と髪",paper:"野帳",gift:"記念品",
};
const gifts=[...clothing,...Object.values(paperShelves).flat()].filter(o=>o.gift);
const shelf=o=>o.slot?"paper":o.key.startsWith("outfit.")?"outfit":"things";
export function browse(a,section,filter="all"){
  const items=section==="gift"?gifts:products.filter(o=>shelf(o)===section);
  const take=o=>owns(a,o);
  return items.filter(o=>filter==="all"||take(o)===(filter==="owned"))
    .sort((l,r)=>section==="gift"?Number(take(r))-Number(take(l)):l.price-r.price);
}
function swatch(o,art){
  if(o.slot)return `<i class="sh-stationery sh-${o.slot}" style="--ink-tone:${o.tone}"${o.slot==="fabric"?` data-fabric="${o.id}"`:""}>${icon(o.glyph)}</i>`;
  return art(o.key)||icon("outfit");
}
const jumps=([section,label],sel)=>`<button type="button" data-rack="${section}" aria-pressed="${section===sel}">${label}</button>`;
const filters={all:"すべて",new:"まだの品",owned:"持っている"};
export function displayRack(a,art,{section,filter,index}){
  const list=browse(a,section,filter);
  const {pager,rows}=pageOf(list,index,12);
  const gift=section==="gift";
  return `<nav aria-label="カタログの種類">${Object.entries(departments).map(entry=>jumps(entry,section)).join("")}</nav>
    <div class="sc-filter">${Object.entries(filters).map(([id,label])=>`<button type="button" data-stock-view="${id}" aria-pressed="${filter===id}">${label}</button>`).join("")}
    <b>${list.length}品</b></div>
    ${pager}
    <div class="sc-samples">${rows.map(o=>{
      const have=owns(a,o);
      const state=have?"持っている":gift?giftNote(a,o.gift):o.price+"点";
      return `<button type="button" data-design="${o.key}" class="${have?"got":o.price<=a.points&&o.price?"ready":""}">
        <span>${swatch(o,art)}</span><b>${esc(o.name)}</b>
        <small>${have?icon("check"):""}${esc(state)}</small></button>`;
    }).join("")}</div>
    ${!rows.length?`<p>${filter==="new"?"この棚の品は全部そろったね。":"この棚の品はこれからだね。「すべて」から気になる品を試してみて。"}</p>`:""}`;
}
export function catalog(a,art,basket,lines,old){
  if(!a)return "";
  return `<section class="sc">
    <header><div><b>交換カタログ</b><small>試着して目標を一つ選べます</small></div>
      <strong>調査ポイント <b>${a.points}</b> 点</strong></header>
    ${goalRow(a,true)}
    <div class="sc-counter">
      <button type="button" data-fitting>${art("outfit.rowing")}<span>服を試す<small>着替えと小物</small></span>${icon("outfit")}</button>
      <button type="button" data-binding>${swatch(paperShelves.fabric[0])}<span>野帳を飾る<small>しおりと装丁</small></span>${icon("book")}</button>
    </div>
    <details class="sc-instructions">
      <summary>ポイントの集め方と、もらったお礼</summary>
      <p>野帳に新しく一種登録すると10点。同じ種の別の写真は4点、全部そろうとさらに2点だよ。交換しても調査員のランクはそのまま！</p>
      <h4>お願いのお礼</h4>
      ${old?"<p>前から歩いてくれているから、これまでのお礼は先に渡してあるよ。</p>":""}
      ${lines.length?`<ul>${lines.map(l=>`<li>${esc(l)}</li>`).join("")}</ul>`:"<p>お願いが終わったら、ここに並べようね。</p>"}
    </details>
    <div class="sc-rack">${displayRack(a,art,basket)}</div>
  </section>`;
}
