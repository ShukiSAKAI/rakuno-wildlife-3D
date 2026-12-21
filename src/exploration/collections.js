// 見開きは公開記録の番号で結ぶ。写真や座標を保存しない。
import {dateInJapan,fieldOf,monthOf,validDay,FIELD_NAMES,mediaOf} from "./records.js";
import {LINEAGE} from "../games/hunt/hunt-layout.js";

export const sameKind=(a,b)=>Boolean(a && b && a.id!==b.id && a.taxonId && a.taxonId===b.taxonId && a.photo!==b.photo);
export const pairKey=(a,b)=>Math.min(a,b)+"."+Math.max(a,b);
export const obtained=(book,name)=>!!book[name] && !book[name].shown;
export const gameDay=(o,book,state)=>{
  const b=book[o.name];
  return dateInJapan(state.seen[o.id]) || (b?.o===o.id && b.n===1 ? dateInJapan(b.t) : "");
};
export {weekStart as dayOfWeekStart} from "./records.js";
export function noteDay(state, name, day, now=Date.now()) {
  if (!validDay(day,now)) return false;
  const days=Array.isArray(state.dates[name])?state.dates[name]:[];
  if (days.includes(day)) return false;
  state.dates[name]=[day,...days.filter(d=>validDay(d,now))].sort().reverse();
  return true;
}
export function validMark(p) {
  return Array.isArray(p) && p.length===2 && p.every(n=>Number.isInteger(n)&&n>=0&&n<=100);
}
export function saveComparison(state,book,a,b,marks,time=Date.now()) {
  if (!sameKind(a,b) || !obtained(book,a.name) || !validMark(marks?.[a.id]) || !validMark(marks?.[b.id])) return null;
  const key=pairKey(a.id,b.id), old=state.pairs[key];
  const first=!Object.keys(state.pairs).length;
  const entry={ids:[a.id,b.id],marks:{[a.id]:marks[a.id],[b.id]:marks[b.id]},at:old?.at||time,
    media:{[a.id]:mediaOf(a),[b.id]:mediaOf(b)},
    answer:old?.answer||"",letter:!!old?.letter||first};
  state.pairs[key]=entry;
  return {key,first,newPair:!old,entry};
}

export const questionFor = (o,p) => {
  if (!validMark(p)) return "新しい写真では、どこが気になるかな？";
  const side=p[0]<34?"左":p[0]>66?"右":"中央";
  const height=p[1]<34?"上":p[1]>66?"下":"";
  const where=side==="中央" && height ? height+"のほう" : side+height;
  const next={Aves:"羽の色やとまっている場所",Plantae:"枝先や葉の形",Insecta:"体の模様や足もと",
    Mammalia:"毛の色や姿勢",Fungi:"かさの形や生えている場所"}[o.iconic] || "形やまわりの様子";
  return `一枚目の${where}に目をつけたんだね。${next}は、もう一枚とどう違うかな？`;
};

export function savedPairs(state,archive) {
  const pairs=[];
  for (const [key,pair] of Object.entries(state.pairs)) {
    if (!Array.isArray(pair?.ids) || pair.ids.length!==2) continue;
    const [a,b]=pair.ids.map(archive.item);
    if (sameKind(a,b) && key===pairKey(a.id,b.id) && validMark(pair.marks?.[a.id]) && validMark(pair.marks?.[b.id]))
      pairs.push({...pair,key,a,b});
  }
  return pairs.sort((a,b)=>b.at-a.at);
}
export function fieldCounts(state,book,archive,records=archive.all) {
  const result=Object.fromEntries(Object.keys(FIELD_NAMES).map(k=>[k,{gathered:0,compared:0,recognized:0,example:0}]));
  const names=new Set();
  for (const o of records) {
    if (!obtained(book,o.name) || names.has(o.name)) continue;
    names.add(o.name);
    const metric=result[fieldOf(o)];
    metric.gathered++;
    const picture=archive.item(book[o.name].o) || archive.of(o.name)[0];
    if (picture && !metric.example) metric.example=picture.id;
  }
  for (const p of savedPairs(state,archive)) if (names.has(p.a.name)) result[fieldOf(p.a)].compared++;
  for (const [name,id] of Object.entries(state.correct)) {
    const o=archive.item(id);
    if (o && o.name===name) {
      const metric=result[fieldOf(o)];
      metric.recognized++;
      if (!metric.example)metric.example=o.id;
    }
  }
  return result;
}

// ひらがなや半角カナからも、野帳に載っている和名を探せるようにする。
const kana=s=>String(s??"").normalize("NFKC").toLowerCase().replace(/\s+/g,"").replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
export const nameMatches=(name,query)=>!query || kana(name).includes(kana(query));

// 野帳にある一枚と、今の季節に探せる別の種。名前を伏せる依頼などの除外は呼び出し元で行う。
export function lineageHint(book,records,owned,available,lineage=LINEAGE) {
  const saved=new Map();
  let first=null;
  for (const o of records) {
    if (!obtained(book,o.name) || !owned(o)) continue;
    first??=o;
    for (const rank of lineage[o.taxonId]||[]) {
      if (/[科属]$/.test(rank) && !saved.has(rank)) saved.set(rank,o);
    }
  }
  if (!first) return null;
  for (const next of records) {
    if (obtained(book,next.name) || !available(next)) continue;
    for (const rank of lineage[next.taxonId]||[]) {
      const found=saved.get(rank);
      if (found && found.taxonId!==next.taxonId) return {found,rank,next};
    }
  }
  return {found:first};
}

export function lineagePages(book,archive,lineage=LINEAGE) {
  const groups=new Map();
  for (const name of Object.keys(book)) {
    if (!obtained(book,name)) continue;
    const o=archive.of(name).find(r=>r.taxonId && lineage[r.taxonId]);
    if (!o) continue;
    for (const label of lineage[o.taxonId]) {
      if (!label || !/[科属]$/.test(label)) continue;
      if (!groups.has(label)) groups.set(label,new Map());
      groups.get(label).set(o.taxonId,o);
    }
  }
  return [...groups].filter(([,items])=>items.size>=2).sort((a,b)=>b[1].size-a[1].size||a[0].localeCompare(b[0],"ja"));
}

export function monthSeries(records) {
  const months=new Map();
  for (const o of records) {
    const month=monthOf(o);
    if (!month) continue;
    if(!months.has(month)) months.set(month,[]);
    months.get(month).push(o);
  }
  return [...months].sort((a,b)=>a[0]-b[0]);
}
export function fieldLocations(archive,place,seen) {
  const spots=new Map();
  for (const o of archive.visible()) {
    const key=place(o);
    if (!key || !monthOf(o)) continue;
    if(!spots.has(key)) spots.set(key,[]);
    spots.get(key).push(o);
  }
  return [...spots].map(([name,list])=>{
    const months=monthSeries(list);
    const found=months.filter(([,items])=>items.some(o=>seen[o.id])).length;
    return {name,months,found,done:found===months.length};
  }).sort((a,b)=>b.found-a.found||b.months.length-a.months.length||a.name.localeCompare(b.name,"ja"));
}
