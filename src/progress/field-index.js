import { areaIndex, dateInJapan, monthOf, photoLicense } from "../exploration/records.js";

// 既存の野帳と同じ和名を見出しにする。同じ和名の亜種を別々の宿題にしない。
const jp = /[ぁ-んァ-ヶ一-龠]/;
const unclassified = /(界|門|綱|目|科|属|亜綱|亜目|上科|族)$/;
export const volumes = Object.freeze({
  Aves:"鳥", Mammalia:"哺乳類", Herps:"爬虫類・両生類", Insecta:"昆虫",
  Arachnida:"クモの仲間", Plantae:"植物", Fungi:"菌類", Other:"その他",
});
export const seasons = ["春", "夏", "秋", "冬"];
export const seasonIndex = m => m < 1 || m > 12 ? -1 : Math.floor((m % 12) / 3 + 3) % 4;
export const volumeOf = o => o?.iconic==="Amphibia" || o?.iconic==="Reptilia" ? "Herps" :
  Object.hasOwn(volumes,o?.iconic) ? o.iconic : "Other";
export const searchWord = s => String(s??"").normalize("NFKC").trim().toLowerCase()
  .replace(/[ァ-ヶ]/g, c=>String.fromCharCode(c.charCodeAt(0)-96));
export const weekStart = t => {
  const day = dateInJapan(t);
  if (!day) return "";
  const d = new Date(day+"T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay()+6)%7);
  return d.toISOString().slice(0,10);
};
export function canCollect(o, exclude) {
  return !!photoLicense(o) && Number.isFinite(o.x) && Number.isFinite(o.z)
    && jp.test(o.name) && !unclassified.test(o.name) && !exclude?.has(o.name);
}

// 学内に公開されている目印の数が少ないほど、ゲームで探しにくい。野生での希少度とは別。
export const searchLevel = n => n>=10 ? 1 : n>=5 ? 2 : n>=3 ? 3 : n>=2 ? 4 : n===1 ? 5 : 0;
export function fieldIndex(records, exclude) {
  const byId = new Map(), byName = new Map(), groups = new Map(), volumesByName = new Map();
  for (const o of records) {
    if (byId.has(o?.id) || !canCollect(o, exclude)) continue;
    if (!byName.has(o.name)) {
      byName.set(o.name, []);
      groups.set(o.name, o.group || o.iconic || "Other");
      volumesByName.set(o.name,volumeOf(o));
    }
    byName.get(o.name).push(o);
    byId.set(o.id,o);
  }
  for (const rows of byName.values()) rows.sort((a,b)=>(b.date||"").localeCompare(a.date||"")||a.id-b.id);
  const names = [...byName.keys()];
  const words = new Map(names.map(n=>[n,searchWord([n,...byName.get(n).map(o=>o.sci)].join(" "))]));
  return { byId, byName, groups, volumesByName, names, words, list:[...byId.values()],
    level:name=>searchLevel(byName.get(name)?.length || 0) };
}

const pair=()=>({got:0,total:0});
const tallied = (bucket,k,has) => {
  const entry=bucket[k]??=pair();
  entry.total++;
  if (has)entry.got++;
};
// 同じ記録を月・年・エリアに重ねて表示するが、総数では一度だけ数える。
export function fieldCounts(index,registered,owns,time=Date.now()) {
  const start=weekStart(time), day=dateInJapan(time);
  const counts={species:pair(),records:pair(),complete:pair(),week:pair(),
    volume:{},groupRecords:{},area:{},season:{},month:{},year:{}};
  for (const name of index.names) {
    const listed=!!registered(name);
    const volume=index.volumesByName.get(name);
    tallied(counts,"species",listed);
    tallied(counts.volume,volume,listed);
    let done=listed;
    for (const o of index.byName.get(name)) {
      const has=listed && owns(o);
      if (!has)done=false;
      tallied(counts,"records",has);
      tallied(counts.groupRecords,volume,has);
      tallied(counts.area, areaIndex(o),has);
      const m=monthOf(o);
      if(m) {
        tallied(counts.month,m,has);
        tallied(counts.season,seasonIndex(m),has);
        if(/^\d{4}-/.test(o.date))tallied(counts.year,o.date.slice(0,4),has);
      }
      if (o.added>=start && o.added<=day)tallied(counts,"week",has);
    }
    tallied(counts,"complete",done);
  }
  return counts;
}
