import { dateInJapan, validDay, pictureRights, publicLocation, photoLicense, monthOf } from "../exploration/records.js";
import { credits, esc } from "../exploration/elements.js";
import { speciesName } from "../locale/i18n.js";
import { icon } from "../ui/icons.js";

const day = 86400000;
const ymd = ms => new Date(ms).toISOString().slice(0,10);
const dateLabel = d => Number(d.slice(5,7))+"月"+Number(d.slice(8,10))+"日";
const latest = key => (a,b) => (b[key]||"").localeCompare(a[key]||"") || b.id-a.id;
const months=["winter","winter","spring","spring","spring","summer","summer","summer","autumn","autumn","autumn","winter"];

// 観察と追加は別の日。昨日見つかった一枚を、昨日登録された過去の写真より優先する。
export function dailyPhoto(records, allowed=()=>true, now=Date.now()) {
  const today=dateInJapan(now), yesterday=dateInJapan(now-day), month=+today.slice(5,7);
  const candidates=records.filter(o=>allowed(o) && photoLicense(o) && validDay(o.date,now));
  if (!candidates.length) return null;
  const options=[
    ["昨日の観察記録",o=>o.date===yesterday],
    ["昨日追加された記録",o=>o.added===yesterday],
    [`いまの時期（${month}月）の記録`,o=>monthOf(o)===month],
    ["今の季節の記録",o=>months[monthOf(o)-1]===months[month-1]],
    ["キャンパスの記録",()=>true],
  ];
  let hash=2166136261;
  for (const ch of today) hash=Math.imul(hash ^ ch.charCodeAt(0),16777619);
  for (const [reason,match] of options) {
    const rows=candidates.filter(match);
    if (!rows.length) continue;
    const named=rows.filter(o=>/[ぁ-んァ-ヶ一-龠]/.test(o.name));
    const choices=named.length?named:rows;
    return {obs:choices[(hash>>>0)%choices.length],reason};
  }
  return null;
}

// 日付は学内の暦。端末のタイムゾーンや、散歩の季節・時刻は使わない。
export function campusWeek(records, allowed=()=>true, now=Date.now()) {
  const today=dateInJapan(now), midnight=Date.parse(today+"T00:00:00Z");
  const monday=midnight-((new Date(midnight).getUTCDay()+6)%7)*day;
  const from=ymd(monday), until=ymd(monday+6*day), year=today.slice(0,4), month=today.slice(5,7);
  const all={today,from,until,month:Number(month),season:months[+month-1],field:[],added:[],past:[],previous:[],first:[]};
  const firstBySpecies=new Map(), earlier=new Set();
  const nearbyYear=ymd(midnight-364*day), startYear=ymd(midnight-370*day);
  for (const o of records) {
    if (!publicLocation(o) || !allowed(o)) continue;
    if (o.added>=from && validDay(o.added,now)) all.added.push(o);
    if (!validDay(o.date,now)) continue;
    if (o.date>=from) all.field.push(o);
    if (o.date>=startYear && o.date<=nearbyYear) all.previous.push(o);
    if (o.date.slice(0,4)<year) {
      if (o.date.slice(5,7)===month) all.past.push(o);
      if (o.name && o.name!=="不明") earlier.add(o.name);
    } else if (!firstBySpecies.has(o.name) || o.date<firstBySpecies.get(o.name).date) firstBySpecies.set(o.name,o);
  }
  const since=ymd(midnight-29*day);
  all.first=[...firstBySpecies.values()].filter(o=>earlier.has(o.name)&&o.date>=since);
  for (const key of ["field","past","previous","first","added"]) all[key].sort(latest(key==="added"?"added":"date"));
  // 今週の撮影が少なくても、別の日の一枚を今週のものとは表示しない。
  const list=all.field.length?all.field:all.past;
  const used=new Set();
  all.photos=list.filter(o=>pictureRights(o) && !used.has(o.name) && used.add(o.name)).slice(0,3);
  return all;
}

export function weekHero(week,tag="div") {
  const s=week.season, name={winter:"冬",summer:"夏",autumn:"秋",spring:"春"}[s];
  return `<${tag} class="campus-date" ${tag==="button"?'type="button" data-board="new"':""}>
    <img src="./assets/ui/guide-${s}.webp" alt="">
    <span>${icon({winter:"snow",spring:"sakura",summer:"sun",autumn:"leaf"}[s])} ${dateLabel(week.from)}〜${dateLabel(week.until)}</span>
    <b>${name}のキャンパスだより</b>
    <small>今週の観察 ${week.field.length}件　·　${dateLabel(week.today)}時点</small></${tag}>`;
}
export function weekPhotos(list, added=false) {
  const year=dateInJapan(Date.now()).slice(0,4);
  const stamp=(date,label)=>{
    if(!date)return "観察日不明";
    const short=date.startsWith(year)?date.slice(5):date;
    return `<span>${esc(short.replaceAll("-","/"))}</span><span>${label}</span>`;
  };
  return `<div class="campus-prints">${list.map((o,i)=>`<button type="button" class="fb-new" data-record="${o.id}">
    ${pictureRights(o)
      ? `<span>${icon("photo")}<img ${i<3?'loading="eager" fetchpriority="high"':'loading="lazy"'} decoding="async" src="${esc(o.photo)}" alt="" /></span>`
      : `<span class="missing">${icon("photo")}<span>写真なし</span></span>`}
    <b>${esc(speciesName(o,o.name) || "名前を確認中")}</b>
    <small>${stamp(o.date,"観察")}</small>
    ${added?`<small>${stamp(o.added,"登録")}</small>`:""}</button>`).join("")}</div>
    <section class="wx">${credits(list,pictureRights)}</section>`;
}
export const weekTabs=[["field","今週の観察"],["added","新着"],["past","同じ月"],["previous","一年前"],["first","今年初"]];
export function weekGuide(w,key) {
  return {
    field:"今週、学内で観察された生き物です。写真を選ぶと詳しい記録を読めます。",
    added:"今週、新しく登録された記録です。観察してから日がたって投稿されたものもあります。",
    past:"過去の"+w.month+"月に学内で観察された生き物です。今も同じ場所で会えるとは限りません。",
    previous:"今から約一年前の一週間。今週の写真と比べてみよう。",
    first:"去年以前にも観察された生き物のうち、今年の最初の記録が直近30日以内のものです。"
  }[key];
}
