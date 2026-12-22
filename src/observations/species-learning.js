// 一種のページ。既存の写真台帳が更新されたときの記録で振り返る。
import {dateInJapan,monthOf,photoLicense,mediaOf} from "../exploration/records.js";
import {seasons,seasonIndex,volumes} from "../progress/field-index.js";
import {observationDay} from "../games/tag/tag-review.js";
import {districtAt} from "../map/districts.js";
import {noteFor,sourceLink,fieldNotes} from "../exploration/field-notes.js";
import {topics} from "../exploration/project-records.js";
import {esc} from "../exploration/elements.js";
import {icon} from "../ui/icons.js";
import {lineage} from "./field-shelf.js";
import {getLanguage,t} from "../locale/i18n.js";

export function recordedRange(records) {
  let first="",last="";
  for(const o of records){
    if(!observationDay(o?.date))continue;
    if(!first||first>o.date)first=o.date;
    if(last<o.date)last=o.date;
  }
  return {first,last};
}
export function recordWindow(calendar,fetched) {
  const range=recordedRange([...calendar.values()].flatMap(s=>s.records));
  const updated=typeof fetched==="string"?dateInJapan(Date.parse(fetched)):"";
  return {...range,updated};
}
export function firstEncounter(leaves,name) {
  const seen=Object.entries(leaves.data.seen).filter(([,r])=>r.name===name&&r.t>0).sort((a,b)=>a[1].t-b[1].t)[0];
  if(!seen)return null;
  const o=leaves.index.byId.get(Number(seen[0]));
  const visible=o?.name===name && !o.moved && leaves.entry("seen",o) && Number.isFinite(o.x)&&Number.isFinite(o.z);
  return {day:dateInJapan(seen[1].t),area:visible?districtAt(o.x,o.z)?.short||"":""};
}
export function studyMarks(leaves,name) {
  const d=leaves.data, photos=Object.keys(d.photos).filter(k=>d.photos[k].name===name);
  const discovered=photos.some(k=>d.photos[k].source!=="shared")||Object.values(d.seen).some(o=>o.name===name);
  return [
    ["発見",discovered,"近くで目印を開くか、ゲームで自分の写真を集める"],
    ["収集",!!d.completed[name],"この種の写真をすべて集める。一度そろえば達成は残ります"],
    ["知識",!!d.knowledge?.[name],"このページで学内の記録について一問解く"],
    ["識別",photos.some(k=>d.learned[k]>0),"写真で名前を思い出す。自己採点を含むゲームの練習です"]
  ];
}
const day=s=>s?.replaceAll("-","/")||"";
export function recordQuestion(o) {
  if(!photoLicense(o)||!observationDay(o.date))return null;
  const current=monthOf(o),answer=seasonIndex(current);
  if(answer<0)return null;
  return {id:o.id,answer,question:"このページの代表写真と同じ季節に学内を歩くなら、どの時期？",
    options:["春（3〜5月）","夏（6〜8月）","秋（9〜11月）","冬（12〜2月）"],
    explanation:t("この一枚は{date}の記録。{season}の散歩で周りを見てみよう。ほかの季節にも出会えるかもしれません。",
      {date:day(o.date),season:t(seasons[answer])})};
}
export function answerRecord(leaves,name,id,answer,now=Date.now()){
  const o=leaves.cover(name);
  if(!o||o.id!==id||!leaves.available(o)||!dateInJapan(now))return null;
  const q=recordQuestion(o);
  if(!q||!Number.isInteger(answer)||!q.options[answer])return null;
  if(answer!==q.answer)return false;
  if(!leaves.data.knowledge[name]){
    leaves.data.knowledge[name]=now;
    leaves.change();
  }
  return true;
}
function questionHtml(q,done) {
  if(!q)return "";
  return done?`<p>${esc(q.explanation)}</p>`:
    `<div class="fl-question"><p>${q.question}</p>
      <div>${q.options.map((s,i)=>`<button type="button" data-knowledge="${i}">${s}</button>`).join("")}</div>
      <output role="status"></output></div>`;
}
function link(attr,label,glyph) {
  return `<button type="button" class="fl-link" ${attr}>${icon(glyph)} ${esc(label)}</button>`;
}
export function lessonPage(leaves,name,active=true,hidden) {
  const marks=studyMarks(leaves,name),got=marks.filter(([,v])=>v).length;
  const photo=leaves.cover(name),q=recordQuestion(photo);
  const n=noteFor(name,hidden);
  return `<div class="fl-learning">
    <details class="fl-skills">
      <summary>${icon("leaf")} <b>習熟度　${got} / 4</b><span>${marks.map(([label,v])=>
        `<span class="${v?"earned":""}">${v?icon("check"):""}${label}</span>`).join("")}</span></summary>
      <ul>${marks.map(([label,v,h])=>`<li><b>${v?t("{skill}済み",{skill:t(label)}):label}</b>　${h}</li>`).join("")}</ul>
      ${active?questionHtml(q,marks[2][1]):""}
      ${active&&photo?link(`data-recall="${photo.id}"`,"名前を隠して思い出す","search"):""}
    </details>
    ${n&&active?`<details><summary>${icon("telescope")} ${n===fieldNotes.twins?"見分ける手がかり":"生態と観察のヒント"}</summary>
      <p>${esc(n.text)}</p>${sourceLink(n)}</details>`:""}
  </div>`;
}
export function wireLesson(el,leaves,name,persist,active) {
  for(const d of el.querySelectorAll(".fb-info details"))d.addEventListener("toggle",()=>{
    if(!d.open||!el.contains(d)||!d.matches(":focus-within, :hover"))return;
    const page=el.querySelector(".fb-page"),box=d.getBoundingClientRect(),bounds=page.getBoundingClientRect();
    const delta=Math.min(box.top-bounds.top-8,box.bottom-bounds.bottom+12);
    if(delta>0)page.scrollTop+=delta;
  });
  const q=recordQuestion(leaves.cover(name));
  if(!q||!active)return;
  for(const b of el.querySelectorAll("[data-knowledge]"))b.onclick=()=>{
    if(!el.contains(b))return;
    const result=answerRecord(leaves,name,q.id,Number(b.dataset.knowledge));
    const box=b.closest(".fl-question");
    const output=box.querySelector("output");
    if(result!==true){
      output.textContent=t(result===false?"上にある写真の「学内での観察」の月を見て、もう一度考えてみよう。":"代表写真を確認し直そう。");
      // 画面の下端で答えたときも、指を動かさずにヒントを読める位置まで出す。
      output.scrollIntoView({block:"nearest",inline:"nearest"});
      return;
    }
    persist();
    const skills=b.closest(".fl-skills"),summary=skills.querySelector("summary");
    const temp=document.createElement("div");
    temp.innerHTML=lessonPage(leaves,name);
    summary.innerHTML=temp.querySelector("summary").innerHTML;
    skills.querySelector("ul").innerHTML=temp.querySelector("ul").innerHTML;
    box.querySelector("div").hidden=true;
    output.textContent=t("正解。")+(getLanguage()==="ja"?"":" ")+q.explanation;
    summary.focus({preventScroll:true});
    output.scrollIntoView({block:"nearest",inline:"nearest"});
  };
}

export function timeline(leaves,name,recs,window,dates,showArea) {
  const s=firstEncounter(leaves,name);
  const {first,last}=recordedRange(recs);
  const local=dates[name]||[];
  return `<details class="fl-timeline"><summary>${icon("clock")} ゲームの出会いと学内の観察</summary>
    ${s?`<p>ゲームで初めて目印を開いた日　${day(s.day)}${s.area&&showArea?"　"+esc(s.area):""}</p>`:""}
    ${first?`<p>学内の収録記録　${day(first)}${first===last?"（この日のみ）":" 〜 "+day(last)}</p>
      <small>全体の収録期間　${day(window.first)} 〜 ${day(window.last)}${window.updated?"<br>データの更新　"+day(window.updated):""}
      <br>記録のない時期にも、生き物がいることがあります。</small>`:""}
    ${local.length?`<p>自分の現地メモ　${esc(local[0])}${local.length>1?" ほか"+(local.length-1)+"日":""}</p>`:""}
    <small>現地メモは自分の控えです。本人の記録との照合はまだ使えません。</small>
  </details>`;
}
export function branchOf(leaves,name,rank) {
  const o=leaves.rows(name)[0],ranks=lineage(o),i=ranks.indexOf(rank),v=volumes[leaves.index.volumesByName.get(name)];
  return v&&i>=0?[v,...ranks.slice(0,i+1)]:null;
}
// 野帳の登録順だけで振り返る。再報告で変わる写真番号や、写真の撮影日は使わない。
export function firstBranches(leaves,book,name){
  const b=book[name],rows=leaves.rows(name);
  if(!b||b.shown||!(b.t>0)||!rows.some(leaves.available))return [];
  const first=new Set(lineage(rows[0]).slice(1).filter(label=>rows.every(o=>lineage(o).includes(label))));
  if(!first.size)return [];
  for(const [other,item] of Object.entries(book)){
    if(other===name||item?.shown||item?.t>b.t)continue;
    for(const o of leaves.rows(other)){
      for(const label of lineage(o))first.delete(label);
      if(!first.size)return [];
    }
  }
  return [...first];
}
export function relatedStudies(leaves,name,reports,hasRequest,masked) {
  if(masked.has(name))return "";
  const ranks=lineage(leaves.rows(name)[0]).slice(1);
  const links=ranks.map(r=>link(`data-relatives="${esc(r)}"`,r+"の仲間を開く","tree"));
  if(hasRequest)links.push(link("data-trip-quests","引き受けた依頼の続き","quest"));
  const seen=new Set();
  for(const [key,r] of Object.entries(reports)){
    const photos=r.ids.map(id=>leaves.index.byId.get(id));
    if(!photos.every(o=>o&&!masked.has(o.name)&&leaves.available(o)&&mediaOf(o)===r.media[o.id])||!photos.some(o=>o.name===name))continue;
    links.push(link(`data-study-link="${key}"`,"報告済み　"+topics[key].title,"check"));seen.add(key);
  }
  for(const key of ["twins","food","origin","migration"]){
    const n=fieldNotes[key];
    if(!seen.has(key)&&n.names.includes(name)&&!n.names.some(s=>masked.has(s)))
      links.push(link(`data-study-link="${key}"`,topics[key].title,"telescope"));
  }
  if(!links.length)return "";
  return `<details class="fl-related"><summary>${icon("tree")} 仲間と関連する調査</summary>${links.join("")}</details>`;
}
