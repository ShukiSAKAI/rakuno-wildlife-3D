import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { optionName, t } from "../locale/i18n.js";
import { AVATAR_STYLES, LOOK_PARTS } from "./models.js";
import { sections, silhouette, slotTitle, ident, fabrics, outfitGroup } from "./fitting.js";
import { outfitsBySeason } from "../progress/wardrobe-record.js";
import { collectionGroups } from "./collection.js";

const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const itemName=(slot,i)=>esc(optionName(LOOK_PARTS[slot][i].name,slotTitle[slot],i+1));
const list=(entries,selected)=>entries.map(([id,label])=>`<option value="${esc(id)}" ${id===selected?"selected":""}>${esc(label)}</option>`).join("");
const angles=["正面","横","背面"];
const tabs=["shirt","face","hat","gear","palette"];
const seasons=Object.entries(outfitsBySeason);

export function fittingRoom(shop) {
  return `<div class="wd-head">
    <button class="wd-back" type="button">${icon("back")}戻る</button>
    <b id="wd-title">${illustration("shirt")}${shop?"服飾カタログ":"着替え"}</b>
    <small class="wd-count"></small>
    <button class="wd-close" aria-label="閉じる" type="button">${icon("close")}</button>
  </div>
  <div class="wd-body">
    <div class="wd-preview">
      <button class="wd-photo" type="button" aria-label="試着を大きく見る">
        <canvas width="336" height="480"></canvas><i class="wd-zoom">${icon("plus")}</i>
      </button>
      <div class="wd-spec">
        <div class="wd-picked"><strong></strong><button class="wd-star" type="button" aria-label="お気に入り">${icon("heart")}</button></div>
        <div class="wd-turn">${angles.map((l,i)=>`<button type="button" data-angle="${i}">${l}</button>`).join("")}</div>
        <div class="wd-look">
          <button type="button" class="wd-before">変更前を見る</button>
          <button type="button" class="wd-reset">元に戻す</button>
        </div>
        <small class="wd-legend"></small>
      </div>
    </div>
    <div class="wd-side">
      <div class="wd-tabs" role="group" aria-label="着替える場所">${sections.map(([s],n)=>
        `<button data-tab="${n}" type="button">${illustration(tabs[n])}<span>${s}</span></button>`).join("")}</div>
      <div class="wd-filters"></div>
      <div class="wd-options"></div>
    </div>
  </div>
  <aside class="wd-trying" role="status" hidden></aside>
  <div class="wd-buttons wd-foot">
    <button type="button" class="wd-presets">${illustration("diary")}コーデ帳</button>
    <button type="button" class="wd-random">${icon("shuffle")}おまかせ</button>
    <button type="button" class="wd-ok primary">着替える</button>
  </div>
  <dialog class="wd-confirm wd-preset-dialog" aria-labelledby="wd-notes-title">
    <div class="wd-head"><button type="button" data-close>${icon("back")}戻る</button><b id="wd-notes-title">${illustration("diary")}コーデ帳</b></div>
    <div class="wd-notes">
      <small>今の試着を記録します。未入手の組み合わせも残せます。</small>
      <form class="wd-preset-form">
        <label>コーデの名前<input name="title" maxlength="24" autocomplete="off" placeholder="例　並木を歩く日" required></label>
        <button type="submit">保存</button>
      </form>
      <p role="status" class="wd-preset-status"></p>
      <h4>季節ごとの一着</h4>
      <small>季節の名前を押すと、その日の一着を試せます。</small>
      <ul class="wd-seasons"></ul>
      <h4>保存したコーデ</h4><ul class="wd-preset-list"></ul>
      <h4>学類のおすすめ</h4>
      <div class="wd-department"><select class="wd-base" aria-label="学類のおすすめ">${list(Object.entries(AVATAR_STYLES).map(([id,v])=>[id,t(v.name)]))}</select>
        <button type="button" data-apply>試す</button></div>
    </div>
  </dialog>
  <dialog class="wd-confirm" role="alertdialog" aria-labelledby="wd-confirm-title">
    <h3 id="wd-confirm-title">着替えてから閉じますか？</h3>
    <p class="wd-locked" hidden>まだ持っていない品があります。気に入ったら、コーデ帳に残しておけます。</p>
    <div class="wd-buttons">
      <button type="button" data-close>試着に戻る</button>
      <button type="button" class="wd-discard">着替えず閉じる</button>
      <button type="button" class="wd-save primary">着替える</button>
    </div>
  </dialog>`;
}

export function filters({tab,slot,group,filter,mode}){
  const parts=Object.entries(sections[tab][1]);
  const all=[["","すべての服"],...[...collectionGroups,"定番","アイヌの装い"].map(n=>[n,n])];
  const choices=slot==="outfit" ? all.concat(parts.slice(1).map(([k,s])=>["@"+k,s])):
    parts.map(([k,s])=>["@"+k,s]);
  return `<select class="wd-parts" aria-label="服の種類や部位">${list(choices,slot==="outfit"?group:"@"+slot)}</select>
    <select class="wd-filter" aria-label="所持とお気に入り">${list([["all","すべて"],["owned","所持"],["locked","未入手"],["star","お気に入り"],["shop","交換品"]],filter)}</select>
    ${slot==="outfit"?`<select class="wd-mode" aria-label="一式か単品を選ぶ">${list([["set","一式"],["colors","服と色"],["single","単品"]],mode)}</select>`:""}`;
}

export function variations(look){
  const set=fabrics(look.outfit);
  return `<div class="wd-var"><h4>${itemName("outfit",look.outfit)}の配色</h4>
    <div>${set.map(([name,...values],i)=>`<button type="button" data-preset="${i}">${["top","pants","shoes"].map((slot,j)=>
      `<i style="background:${LOOK_PARTS[slot].find(item=>item.name===values[j])?.c}"></i>`).join("")}${esc(optionName(name,"色違い",i+1))}</button>`).join("")}</div></div>`;
}

export function swatches({look,slot,group,filter,notes,owned,condition}){
  const palette=LOOK_PARTS[slot][0].c;
  const cards=LOOK_PARTS[slot].map((o,i)=>{
    if(o.legacy||slot==="outfit"&&group&&group!==outfitGroup(o))return "";
    const has=owned(o),favorite=notes.stars.has(ident(slot,i));
    if(filter==="owned"&&!has||filter==="locked"&&has||filter==="star"&&!favorite||filter==="shop"&&!o.price)return "";
    const selected=look[slot]===i;
    const face=palette?`<i class="wd-sw" style="background:${o.c}"></i>`:
      silhouette(slot,i)||`<i class="wd-off">${icon("minus")}</i>`;
    const name=itemName(slot,i);
    return `<button type="button" data-key="${slot}" data-i="${i}" class="${selected?"on ":""}${has?"":"locked"}"
       aria-pressed="${selected}" title="${name}${has?"":"　"+esc(condition(o))}">
      ${favorite?`<span class="wd-loved">${icon("heart")}</span>`:""}
      ${face}<span class="wd-name">${name}</span>
      ${has?"":`<small>${o.price?o.price+"点":icon("lock")+"記念品"}</small>`}
    </button>`;
  }).join("");
  return `${slot==="top"?variations(look):""}${cards?`<div class="wd-grid ${palette?"colors":""}">${cards}</div>`:
    `<div class="wd-no-results"><p>${filter==="star"?"気に入ったら、試着名の横のハートを押してね。":"この条件の品はありません。"}</p>
      <button type="button" data-clear>すべて表示</button></div>`}`;
}

export function savedRows(notes,load,seasonsList,list){
  const row=(title,style,action)=>`<li><button type="button" data-saved ${style?"":"disabled"}>
    ${style?silhouette("outfit",load(style).outfit):`<i class="wd-off">${icon("outfit")}</i>`}
    <span>${esc(title)}<small>${style?itemName("outfit",load(style).outfit):"未登録"}</small></span></button>
    <button type="button" data-replace>${action}</button></li>`;
  seasonsList.innerHTML=seasons.map(([key,name])=>row(name,notes.seasons[key],notes.seasons[key]?"入れ替え":"今の試着を保存")).join("");
  list.innerHTML=notes.presets.map(e=>row(e.title,e.style,"削除")).join("")||"<li>名前を付けて保存するとここに並びます。</li>";
}
