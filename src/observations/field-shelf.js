import { t, speciesName, getLanguage } from "../locale/i18n.js";
import { icon,illustratedIcon } from "../ui/icons.js";
import { speciesPatch } from "../progress/paper-stock.js";
import {albumLimit} from "../progress/leaflets.js";
import { AREA_NAMES, areaIndex, dateInJapan, monthOf } from "../exploration/records.js";
import {districtAt} from "../map/districts.js";
import { seasons, seasonIndex, volumes, weekStart } from "../progress/field-index.js";
import { dayLabel } from "./fieldbook-pages.js";
import { esc, photoSource, credits } from "../exploration/elements.js";
import { LINEAGE } from "../games/hunt/hunt-layout.js";
import { pageOf, wirePager } from "./book-reader.js";

const bar = ({got,total})=>`<span class="fl-line"><i style="width:${Math.min(100,100*got/Math.max(1,total))}%"></i></span>`;
const tally = (v,unit)=>`<span class="fl-tally"><b>${v.got}</b> / <span>${v.total}${unit}</span></span>`;
const day=t=>dateInJapan(t) ? dayLabel(dateInJapan(t)) : "日付不明";
const volumeIcons={Aves:"bird",Mammalia:"fox",Herps:"frog",Insecta:"bug",Arachnida:"spider",Fungi:"mushroom",Other:"snail",Plantae:"leaf"};
const volumeColors={Aves:"#3f6474",Plantae:"#56733d",Insecta:"#86651d",Mammalia:"#805544",
  Herps:"#327060",Fungi:"#94563f",Arachnida:"#685879",Other:"#4f6867"};
export const leafLabels={unknown:"まだ見ぬ一種",named:"依頼で知った名前",seen:"見つけた・未報告",shared:"教えてもらった一枚",registered:"登録済み",complete:"全記録完成"};
export function lineage(o) {
  return (LINEAGE[o?.taxonId] || LINEAGE[o?.spId] || []).filter(Boolean);
}
const leafTags=(title,count,action,unit="件",art="")=>`<button type="button" class="fl-count" ${action}>
  ${art?illustratedIcon(art):""}<span>${esc(title)}</span>${tally(count,unit)}${bar(count)}</button>`;
const thumb = (o,label="")=>`<span class="fl-thumb fb-frame">${icon("photo")}${o?.photo?
  `<img src="${esc(o.photo)}" decoding="async" alt="${esc(label)}" loading="lazy">`:""}</span>`;
export const byTime = (a,b)=>b.t-a.t;
export function recentPhotos(leaves, visible, limit=3) {
  const latest=[];
  if(limit<=0)return latest;
  const records=Object.entries(leaves.data.photos).sort((a,b)=>byTime(a[1],b[1]));
  // 掲載を終えた一枚の代わりには、その次に新しい写真を載せる。
  for(const [id,entry] of records){
    if(!(entry.t>0))continue;
    const o=leaves.index.byId.get(+id);
    if(!o || !visible(o.name) || !leaves.available(o))continue;
    latest.push(o);
    if(latest.length>=limit)break;
  }
  return latest;
}
export function ledgerStrip(leaves,rank,next,registered,event) {
  const c=leaves.counts();
  const all=c.species.total>0&&c.species.got===c.species.total;
  const remaining=c.records.total-c.records.got;
  const goal=all&&!event?(remaining?`全種登録！　残りの観察記録は${remaining}件`:"全種と全記録を達成！"):next;
  return `<button type="button" class="fl-strip" data-ledger="tally">
    <span>${esc(rank)}　${tally(c.species,"種")}</span>${bar(c.species)}
    ${registered>c.species.got?`<small>集計外の${registered-c.species.got}種も野帳に残っています。</small>`:""}
    <span>観察記録　${tally(c.records,"件")}</span>${bar(c.records)}
    <small>${icon("gift")} ${esc(goal)}<i aria-hidden="true">›</i></small></button>`;
}
export function albumStrip(leaves,recent,dates) {
  const next=recent.find(o=>leaves.state(o.name)==="registered");
  const saved=recent[0];
  const label=o=>getLanguage()==="ja" ? o.name : speciesName(o);
  return `<section class="fl-recent">
    ${recent.length?`<h4>最近集めた写真</h4><div class="fl-row">${recent.map(o=>
      `<button type="button" class="fb-card fl-cut" data-name="${esc(o.name)}">${thumb(o)}<b>${esc(label(o))}</b></button>`).join("")}</div>${credits(recent)}`:""}
    <div class="fl-next">${icon("leaf")}<div>${next?
      `<b>${esc(t("次は、{name}の別の一枚",{name:label(next)}))}</b><p>近くで写真を開くだけで、野帳に追加されるよ。</p>`:
      saved?`<b>${esc(t("{name}の名前を覚えたかな？",{name:label(saved)}))}</b><p>${dates[saved.name]?.length?"キャンパスで見た日も残っているよ。":"シオリさんと、集めた写真を見返そう。"}</p>`:
      `<b>お願いを受けて、初めての一枚を探そう</b><p>見つけて報告すると、その生き物のページができるよ。</p>`}</div></div>
    ${next?`<button type="button" class="fb-card fl-link" data-name="${esc(next.name)}">${icon("book")} ${esc(t("{name}のページへ",{name:label(next)}))}</button>`:
      saved?`<button type="button" class="fl-link" data-ledger="review">${icon("photo")} 写真で思い出す</button>`:""}
    </section>`;
}
export function progressPage(leaves,visible,dates,tab,notePage=0,collection=null) {
  const c=leaves.counts(),data=leaves.data;
  const physical=Object.keys(dates).filter(n=>dates[n].length && visible(n));
  const archived=Object.keys(data.completed).length;
  const section=(id,label)=>`<button type="button" data-count-tab="${id}" aria-pressed="${tab===id||id==="cards"&&["postage","thanks"].includes(tab)}">${label}</button>`;
  const caps=`<div class="fl-sums">${leafTags("種の登録",c.species,'data-slice="registered"',"種","book")}
    ${leafTags("観察記録",c.records,'data-slice="photos"',"件","photo") }
    ${leafTags("全記録完成",c.complete,'data-slice="complete"',"種","medal")}</div>
    <div class="reader-tabs fl-choices">${[["volume","分冊"],["themes","テーマ"],["cards","記念"],["area","場所"],["month","季節"],["year","年"],["physical","実地"]].map(([id,label])=>section(id,label)).join("")}</div>`;
  const sorted = o=>Object.keys(o).sort((a,b)=>Number(a)-Number(b));
  const button=(k,key,label)=>leafTags(label,c[k][key],`data-slice="${k}.${key}"`);
  let body="";
  if(collection!=null)body=collection;
  else if(tab==="volume") {
    body=`<h4>分類ごとの分冊</h4><div class="fl-volumes">${Object.entries(volumes).filter(([k])=>c.volume[k]).map(([k,label])=>{
      const species=c.volume[k], rec=c.groupRecords[k];
      return `<button type="button" data-slice="volume.${k}" style="--spine:${volumeColors[k]}">
        <b>${icon(volumeIcons[k])}${esc(label)}</b>${tally(species,"種")}${bar(species)}
        <small>${rec.got} / ${rec.total}件　${data.milestones["groupRecords."+k]?"完成印":""}</small></button>`;
    }).join("")}</div>`;
  } else if(tab==="area") {
    body=`<h4>目印のある場所</h4><div class="fl-counts">${sorted(c.area).map(k=>button("area",k,AREA_NAMES[k])).join("")}</div>
      <p>ゲーム内での区分です。観察した場所と目印の位置が少しずれることがあります。</p>`;
  } else if(tab==="month") {
    body=`<h4>学内で観察された季節</h4><div class="fl-counts">${sorted(c.season).map(k=>button("season",k,seasons[k])).join("")}</div>
      <h4>観察月</h4><div class="fl-counts">${sorted(c.month).map(k=>button("month",k,k+"月")).join("")}</div>`;
  } else if(tab==="year") {
    body=`<h4>学内で観察された年</h4><div class="fl-counts">${sorted(c.year).reverse().map(k=>button("year",k,k+"年")).join("")}</div>
      <h4>今週の追加分</h4>${c.week.total?leafTags("学内記録に追加",c.week,'data-slice="week"'):"<p>今週の追加はまだありません。</p>"}
      <p>月曜から今日までに追加された記録です。観察した日とは別に数えます。</p>`;
  } else {
    const {rows,pager}=pageOf(physical.sort((a,b)=>dates[b][0].localeCompare(dates[a][0])),notePage,18);
    const entry=n=>leaves.registered(n)
      ? `<button type="button" class="fl-link" data-field-note="${esc(n)}">${icon("leaf")} ${esc(n)}<small>${esc(dates[n][0])}　${dates[n].length}日</small></button>`
      : `<details><summary>${esc(n)}　実地メモのみ</summary>${dates[n].map(esc).join("、")}</details>`;
    body=`<h4>現地での観察メモ　${physical.length}種</h4>
      <p>キャンパスで生き物を見た日のメモです。本人が書いた日付を表示し、ゲームの登録数や報酬には含めません。本人の記録との照合はまだ使えません。</p>
      ${physical.length?pager+rows.map(entry).join("")+pager:
       `<button type="button" class="fl-link" data-ledger="zukan">${icon("book")} 写真図鑑から種を選んで実地メモへ</button>`}`;
  }
  const stamp=data.milestones;
  return `<div class="fl-shelf">${caps}${body}
    <h4>これまでの完成印　${archived}種</h4>
    ${["species","records"].map((key,i)=>stamp[key]?`<p>${i?"全記録":"全種"}　${stamp[key].n}${i?"件":"種"}　${day(stamp[key].t)}</p>`:"").join("")}
    <p>新たな学内記録が加わっても、以前の印は残ります。対象は写真と和名を確認できる学内記録です。苦手な仲間は写真を表示しません。</p>
    <button type="button" class="fl-link" data-ledger="review">${icon("photo")} 写真で思い出す</button>
    <button type="button" class="fl-link" data-ledger="rank">${icon("medal")} ランクとバッジ</button></div>`;
}
export function inSlice(leaves,name,slice,now=Date.now()) {
  if(!slice)return true;
  const [key,id]=slice.split(".");
  if(key==="volume")return leaves.index.volumesByName.get(name)===id;
  const list=leaves.rows(name);
  if(key==="registered")return list.length>0 && leaves.registered(name);
  if(key==="complete")return leaves.state(name)==="complete";
  if(key==="photos")return list.some(leaves.owns);
  if(key==="area")return list.some(o=>areaIndex(o)===+id);
  if(key==="year")return list.some(o=>o.date?.slice(0,4)===id);
  if(key==="season")return list.some(o=>seasonIndex(monthOf(o))===+id);
  if(key==="month")return list.some(o=>monthOf(o)===+id);
  if(key==="week")return list.some(o=>o.added>=weekStart(now)&&o.added<=dateInJapan(now));
  return false;
}
export function sliceLabel(slice) {
  const [key,id]=slice.split(".");
  return {registered:"登録済み",complete:"全記録完成",photos:"記録を集めた種",area:AREA_NAMES[id],volume:volumes[id],year:id+"年",season:seasons[id],month:id+"月",week:"今週の追加分"}[key]||"";
}

// 開いた枝だけ描く。目・科・属が未確認のものに推測のラベルを付けない。
export function taxonomy(names,leaves,path,card) {
  const branches=new Map();
  for(const name of names) {
    const volume=leaves.index.volumesByName.get(name);
    const ranks=[volumes[volume]||"以前の記録",...lineage(leaves.rows(name)[0])];
    if(!path.every((label,i)=>ranks[i]===label))continue;
    const next=ranks[path.length]||"";
    if(!branches.has(next))branches.set(next,[]);
    branches.get(next).push(name);
  }
  const sorted=[...branches].sort(([k,a],[l,b])=>b.length-a.length || k.localeCompare(l,"ja"));
  const items=sorted.filter(([k])=>k).map(([label,list])=>
    `<button type="button" class="fl-link" data-branch="${esc(label)}">${icon("tree")} ${esc(label)}
      <small>${list.filter(leaves.registered).length} / ${list.length}種　›</small></button>`);
  const loose=branches.get("")||[];
  return `<div class="fl-tree"><div class="fl-path">${["全分類",...path].map((n,i)=>
    `<button type="button" data-ancestor="${i}" ${path.length===i?"disabled":""}>${esc(n)}</button>`).join(" › ")}</div>
    ${items.join("")}${loose.length?`${items.length?"<h4>詳しい分類の記載なし</h4>":""}
      <div class="fb-grid reader-list">${loose.map(card).join("")}</div>`:""}
    ${!branches.size?"<p>ここに当てはまる種はありません。上の分類名から戻れます。</p>":""}</div>`;
}
export {threadMark} from "../progress/paper-stock.js";
export function keepsake(name,group){
  const {glyph:alias,tone:shade,bits:n}=speciesPatch(name,group);
  return `<i class="fl-thread" style="--fl-tone:${shade};--fl-turn:${n%10*18}deg" aria-hidden="true">
    ${icon(alias)}<span>${[0,1,2,3,4].map(j=>`<i class="${n&(1<<j)?"bright":""}"></i>`).join("")}</span></i>`;
}
function folio(name,leaves,s,list,photo) {
  const stamp=s.stamp;
  if(!stamp)return "";
  const group=leaves.index.volumesByName.get(name);
  const months=[...new Set(list.map(monthOf).filter(Boolean))].sort((a,b)=>a-b);
  const monthsText=months.map(m=>m+"月").join("・");
  const first=list.find(o=>leaves.data.photos[o.id].first);
  const comment=months.length>1?`${months[0]}月と${months.at(-1)}月の写真、どこが似てる？　今度、並べて見ようよ。`:
    !list.length?"空きコマに、どんな場所で見つけたか聞かせてね。":
    list.length>1?"同じ名前の写真も、一枚ずつ見比べると違いが見つかるね。何が気になった？":
    months.length?`この一枚は${monthsText}の記録だね。今度、同じ頃にキャンパスを歩いてみようよ。`:
    "この一枚のどこが目に留まった？　今度、私にも教えてね。";
  const cover=first||photo;
  return `<details class="fl-spread">
    <summary>${keepsake(name,group)}<span><b>記念の見開き</b><small>野帳の切手とワッペン　＋2点</small></span></summary>
    <div class="fl-fold"><div>
      ${cover?`<button type="button" data-album-photo="${cover.id}" class="fl-postmark">${thumb(cover,name)}<strong>${esc(name)}</strong></button>
      <small translate="no">${photoSource(cover,"写真")}</small>`:`<b>${esc(name)}</b>`}
      ${monthsText?`<small>観察月　${monthsText}</small>`:""}
    </div><div>${keepsake(name,group)}<b>${esc(name)}のワッペン</b>
      <small>完成時　全${stamp.n}件</small>
      <button type="button" class="fl-sew" data-wear-mark hidden></button>
      <p>${comment}</p><small>シオリ</small>
    </div></div></details>`;
}
export function speciesShelf(name,leaves,dates,page=0) {
  const s=leaves.summary(name),photo=leaves.cover(name);
  const favorite=!!leaves.data.favorites[name];
  const lineageText=lineage(leaves.rows(name)[0]).map(rank=>t(rank)).join(" › ");
  const list=leaves.collected(name).sort((a,b)=>byTime(leaves.data.photos[a.id],leaves.data.photos[b.id]));
  const {rows,pager}=pageOf(list,page,8);
  return `<section class="fl-species ${s.stamp?"fl-complete":""}">
    <header><b>観察記録　${s.got} / ${s.total}件</b><button type="button" data-favorite aria-pressed="${favorite}">${icon("heart")} ${favorite?"お気に入り済み":"お気に入り"}</button></header>
    ${lineageText?`<p data-keep-original>${esc(lineageText)}</p>`:""}
    <div class="fl-seasons">${s.season.map(({got,total},i)=>
      `<span class="${!total?"none":got===total?"filled":""}">${t(seasons[i])}　${total?got+"/"+total:"—"}${total&&got===total?icon("check"):""}</span>`).join("")}</div>

    ${s.stamp?`<p class="fl-seal">${icon("medal")} ${s.stamp.t?day(s.stamp.t)+"に":""}全${s.stamp.n}件を完成${s.added?`　新着 ${s.added}件`:""}</p>`:""}
    ${folio(name,leaves,s,list,photo)}
    ${s.total>s.got?`<p>まだの季節や場所も探そう。近くで別の写真を開くと記録が増えます。</p>`:""}
    ${rows.length?`<details class="fl-album" ${rows.length<=2?"open":""}><summary>集めた写真と表紙　${list.length}件</summary>
      ${pager}<div class="fl-photos">${rows.map(o=>{
        const r=leaves.data.photos[o.id];
        const area=!o.moved&&districtAt(o.x,o.z)?.short;
        return `<article><button type="button" data-album-photo="${o.id}">${thumb(o,speciesName(o,name))}<b>${esc(t("観察　{date}",{date:o.date||t("日付不明")}))}</b>
        <small>${esc(t("登録　{date}",{date:dateInJapan(r.t)||t("日付不明")}))}</small><small>${area?t(area):getLanguage()==="ja"?"学内":t("キャンパス")}${r.first?"・"+t("最初の一枚"):""}</small></button>
        <small translate="no">${photoSource(o,t("写真"))}</small>
        <button type="button" data-surface="${o.id}" aria-pressed="${photo?.id===o.id}">${photo?.id===o.id?"この種の表紙":"表紙にする"}</button>
        ${Object.keys(leaves.data.albums).length<albumLimit?`<button type="button" data-make-album="${o.id}">この一枚で冊子を作る</button>`:""}</article>`;
      }).join("")}</div></details>`:""}
    <details class="fl-memo" ${leaves.data.memo[name]?"open":""}><summary>自分だけのメモ</summary>
      <label>見分ける手がかりや次に見たいこと<textarea rows="3" maxlength="140" data-memo>${esc(leaves.read(name))}</textarea></label>
      <small>この端末と書き出したセーブファイルだけに保存します。</small><output aria-live="polite"></output>
    </details>

    </section>`;
}
export function wireSpeciesShelf(el,leaves,name,{save,refresh,zoom,recall,turn,patch}) {
  const section=el.querySelector(".fl-species");
  const sew=section.querySelector("[data-wear-mark]");
  if(sew&&patch){
    const paint=()=>{
      const worn=patch.thread()?.key==="c."+name;
      sew.setAttribute("aria-pressed",String(worn));
      sew.innerHTML=icon(worn?"check":"outfit")+(worn?" 取り外す":" かばんに付ける");
    };
    sew.hidden=false;
    sew.onclick=()=>{if(patch.sew(name))paint();};
    paint();
  }
  const keep=()=>{save();refresh();};
  section.querySelector("[data-favorite]").onclick=()=>{leaves.toggle(name);keep();};
  const note=section.querySelector("[data-memo]");
  note.oninput=()=>{leaves.write(name,note.value);save();section.querySelector("output").textContent="メモを更新しました";};
  for(const b of section.querySelectorAll("[data-surface]"))b.onclick=()=>{
    if(leaves.choose(leaves.index.byId.get(+b.dataset.surface)))keep();
  };
  for(const b of section.querySelectorAll("[data-album-photo]")) b.onclick=()=>{
    const o=leaves.index.byId.get(+b.dataset.albumPhoto);
    if(leaves.available(o))zoom(o);
  };
  const q=el.querySelector("[data-recall]");
  if(q)q.onclick=()=>recall(+q.dataset.recall);
  wirePager(section,turn);
}
