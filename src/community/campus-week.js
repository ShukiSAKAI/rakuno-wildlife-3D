import { dateInJapan, validDay, pictureRights, publicLocation, photoLicense, monthOf, weekStart } from "../exploration/records.js";
import {bookName} from "../progress/field-index.js";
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
export function campusWeek(records, allowed=()=>true, now=Date.now(),fetched) {
  const today=dateInJapan(now), midnight=Date.parse(today+"T00:00:00Z");
  const from=weekStart(now), until=ymd(Date.parse(from+"T00:00:00Z")+6*day), year=today.slice(0,4), month=today.slice(5,7);
  const fetchedDay=dateInJapan(Date.parse(fetched));
  const asOf=fetchedDay&&fetchedDay<today?fetchedDay:today;
  const all={today,from,until,asOf,earliest:"",range:new Map(),month:Number(month),season:months[+month-1],field:[],added:[],past:[],previous:[],first:[],newNames:[]};
  const firstBySpecies=new Map(), earlier=new Set();
  const nearbyYear=ymd(midnight-364*day), startYear=ymd(midnight-370*day);
  for (const o of records) {
    if (!publicLocation(o) || !allowed(o)) continue;
    if (o.added>asOf) continue;
    if (o.added>=from && validDay(o.added,now)) all.added.push(o);
    if (!validDay(o.date,now)||o.date>asOf) continue;
    if(!all.earliest||o.date<all.earliest)all.earliest=o.date;
    if(Number.isSafeInteger(o.taxonId)&&o.taxonId>0&&bookName(o.name)){
      // 野帳で同じ和名の種と亜種を二つの「初」扱いにしない。
      let info=all.range.get(o.name);
      if(!info){info={first:o,rows:[]};all.range.set(o.name,info);}
      if(o.date<info.first.date||o.date===info.first.date&&o.id<info.first.id)info.first=o;
      info.rows.push(o);
    }
    if (o.date>=from) all.field.push(o);
    if (o.date>=startYear && o.date<=nearbyYear) all.previous.push(o);
    if (o.date.slice(0,4)<year) {
      if (o.date.slice(5,7)===month) all.past.push(o);
      if (o.name && o.name!=="不明") earlier.add(o.name);
    } else if (!firstBySpecies.has(o.name) || o.date<firstBySpecies.get(o.name).date) firstBySpecies.set(o.name,o);
  }
  const since=ymd(midnight-29*day);
  const recent=[since,today];
  all.periods={field:[from,until],added:[from,until],previous:[startYear,nearbyYear],
    first:[since.slice(0,4)===year?since:year+"-01-01",today],newNames:recent};
  all.first=[...firstBySpecies.values()].filter(o=>earlier.has(o.name)&&o.date>=since);
  all.newNames=[...all.range.values()].map(g=>g.first).filter(o=>o.date>=since).sort(latest("date"));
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
    <small>${week.asOf<week.from ? "今週は更新待ち" : "今週 "+week.field.length+"件"}　${esc(week.asOf.replaceAll("-","/"))} 時点</small></${tag}>`;
}
// 先頭の写真と、見出しを押した先で同じ期間の観察を示す。
export function weekPreview(week, inBook=false) {
  const current=week.field.length>0;
  const count=current ? week.field.length : week.past.length;
  if (!count) return "";
  const period=current?"field":"past";
  const action=inBook ? `data-week="${period}"` : `data-board="new" data-period="${period}"`;
  return `<button type="button" class="ex-week" ${action}>
    <span>${icon("photo")} ${current?"今週の記録":"過去の"+week.month+"月の記録"}</span>
    <small>${count}件を見る →</small>
  </button>${weekPhotos(week.photos)}`;
}
// 観察日の区間と、記録を取り込んだ時点を別の行で示す。
export function weekPeriod(week, key) {
  let label="過去の"+week.month+"月の記録";
  if (key!=="past") {
    const [from,until]=week.periods[key];
    const end=from.slice(0,4)===until.slice(0,4) ? until.slice(5) : until;
    label=(from===until ? from : from+" – "+end).replaceAll("-","/");
  }
  const count=week[key].length;
  return `<div class="campus-period">
    <img src="./assets/ui/guide-${week.season}.webp" alt="">
    <div><b>${esc(label)}</b>
      <small>${count ? `<span class="week-count">${count}件</span>` : ""}<span>${esc(week.asOf.replaceAll("-","/"))} 時点</span></small></div>
  </div>`;
}
export function weekPhotos(list, added=false, from="") {
  const stamp=(date,label)=>{
    if(!date)return "観察日不明";
    return `<span>${esc(date.replaceAll("-","/"))}</span><span>${label}</span>`;
  };
  return `<div class="campus-prints">${list.map((o,i)=>`<button type="button" class="fb-new" data-record="${o.id}">
    ${pictureRights(o)
      ? `<span>${icon("photo")}<img ${i<3?'loading="eager" fetchpriority="high"':'loading="lazy"'} decoding="async" src="${esc(o.photo)}" alt="" /></span>`
      : `<span class="missing">${icon("photo")}<span>写真なし</span></span>`}
    <b>${esc(speciesName(o,o.name) || "名前を確認中")}</b>
    <small>${stamp(o.date,added&&o.date===o.added?"観察・登録":"観察")}</small>
    ${added&&o.date!==o.added?`<small>${stamp(o.added,"登録")}</small>${from&&o.date&&o.date<from?"<small>過去の観察を追加</small>":""}`:""}</button>`).join("")}</div>
    <section class="wx">${credits(list,pictureRights)}</section>`;
}
export const weekTabs=[["field","今週の観察"],["added","新着"],["past","同じ月"],["previous","一年前"],["first","今年初"],["newNames","収録範囲で初"]];
export function weekGuide(w,key) {
  return {
    field:"今週、学内で観察された生き物です。写真を選ぶと詳しい記録を読めます。",
    added:"今週、新しく登録された記録です。観察してから日がたって投稿されたものもあります。",
    past:"今も同じ場所で会えるとは限りません。",
    previous:"今から約一年前の一週間。今週の写真と比べてみよう。",
    first:"去年以前にも観察された生き物のうち、今年の最初の記録が直近30日以内のものです。",
    newNames:`収録した公開記録${w.earliest?"（"+w.earliest+"〜"+w.asOf+"）":""}を野帳と同じ和名でまとめました。最初の観察日が直近30日以内のものです。古い記録が加わると変わります。`
  }[key];
}
