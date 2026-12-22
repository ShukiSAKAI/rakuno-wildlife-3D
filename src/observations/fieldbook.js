import { photoLicense, validDay } from "../exploration/records.js";
import { hiddenRecord, observationDay } from "../games/tag/tag-review.js";

// 野帳に残るのは初回の登録時刻。学内の観察日や端末のタイムゾーンと混ぜない。
const JST_OFFSET = 9 * 3600_000;
const END_OF_DATES = Date.UTC(10000, 0, 1) - JST_OFFSET;
const validRegistration = ms => Number.isFinite(ms) && ms > 0 && ms < END_OF_DATES;
export function registrationDay(ms) {
  return validRegistration(ms) ? new Date(ms + JST_OFFSET).toISOString().slice(0, 10) : "";
}

export const currentMonth = () => Number(registrationDay(Date.now()).slice(5, 7));

// 古い野帳に登録日がない種や、まだ仲間に見せてもらっただけの種は先頭に置かない。
function firstRegistration(entry) {
  const t = entry.t;
  return !entry.shown && validRegistration(t) ? t : 0;
}
export function registrationOrder(a, b, earliest = false) {
  const x = firstRegistration(a), y = firstRegistration(b);
  if (!x || !y) return Number(!x) - Number(!y);
  return earliest ? x - y : y - x;
}

const compareKana = new Intl.Collator("ja").compare;
export function sortCollection(names, order, {leaves, field, book, recsByName}) {
  if (names.length < 2) return names;
  if (order === "kana") return names.sort(compareKana);
  if (order === "many") return names.sort((a,b) => leaves.rows(b).length - leaves.rows(a).length || compareKana(a,b));
  if (order === "level") return names.sort((a,b) => field.level(b) - field.level(a) || compareKana(a,b));
  if (order === "missing") {
    // 絞り込んだ種だけを一度ずつ数える。写真が増えた次の表示には持ち越さない。
    const missing = new Map();
    for (const name of names) {
      let count = 0;
      for (const o of leaves.rows(name)) if (!leaves.owns(o)) count++;
      missing.set(name, count);
    }
    return names.sort((a,b) => missing.get(b) - missing.get(a) || compareKana(a,b));
  }
  return names.sort((a,b) => {
    const ba = book[a], bb = book[b];
    if (ba && bb) return registrationOrder(ba, bb, order === "oldest");
    if (ba) return -1;
    if (bb) return 1;
    return (recsByName.get(b)?.length || 0) - (recsByName.get(a)?.length || 0);
  });
}

function groupByDay(book, visible = () => true) {
  const days = new Map();
  for (const [name, entry] of Object.entries(book)) {
    if (!entry || entry.shown || !visible(name)) continue;
    const day = registrationDay(entry.t);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(name);
  }
  return days;
}

export const journalLength = (book, visible) => groupByDay(book, visible).size;

export function journalDays(book, visible, hasPhoto = () => true) {
  const days = groupByDay(book, visible);
  return [...days.keys()].sort().reverse().map(day => {
    const names = days.get(day);
    if (day) names.sort((a, b) => book[b].t - book[a].t);
    const lead = names.findIndex(hasPhoto);
    if (lead > 0) names.unshift(...names.splice(lead, 1));
    return {day, names};
  });
}

// 月を選ぶたびに学内の全記録を読み直さず、図鑑の絞り込みと詳細にも同じ集計を使う。
export function campusCalendar(observations) {
  const byName = new Map();
  for (const record of observations) {
    if (!record?.name || hiddenRecord(record)) continue;
    if (!byName.has(record.name)) byName.set(record.name, {records: [], counts: Array(12).fill(0)});
    const {records, counts} = byName.get(record.name);
    records.push(record);
    const day = observationDay(record.date);
    if (day) counts[day.getUTCMonth()]++;
  }
  return byName;
}

export function seasonalEntries(calendar, book, month, visible = () => true) {
  const entries = [];
  for (const name of Object.keys(book)) {
    const count = calendar.get(name)?.counts[month - 1];
    if (count && book[name] && visible(name)) entries.push({name, count});
  }
  return entries.sort((a,b) => b.count - a.count || a.name.localeCompare(b.name, "ja"));
}

// 月別の写真はその月の学内記録だけ。同じ種類の別の月の代表写真を流用しない。
export function monthPhoto(entry,month,now=Date.now()){
  if(!entry?.counts[month-1])return;
  let latest;
  for(const o of entry.records){
    if(+o.date?.slice?.(5,7)!==month || !validDay(o.date,now) || !photoLicense(o))continue;
    if(!latest || o.date>latest.date || (o.date===latest.date && o.id>latest.id))latest=o;
  }
  return latest;
}

export function seasonIdeas(calendar,book,month,visible=()=>true,now=Date.now()){
  const choices=[];
  for(const [name,entry] of calendar){
    if(book[name] || !entry.counts[month-1] || !visible(name))continue;
    const o=monthPhoto(entry,month,now);
    if(o)choices.push(o);
  }
  choices.sort((a,b)=>b.date.localeCompare(a.date) || b.id-a.id);
  // まず分類の違う仲間を一枚ずつ。足りないときだけ同じ仲間の写真も使う。
  const groups=new Set(), result=[], rest=[];
  for(const o of choices){
    const group=o.iconic || o.group;
    if(groups.has(group))rest.push(o);
    else {groups.add(group);result.push(o);}
    if(result.length===3)break;
  }
  return result.concat(rest).slice(0,3);
}

export function fieldbookRecord(records, id) {
  return (id != null && records.find(o => o.id === id && o.photo))
    || records.find(o => o.grade === "research" && o.photo)
    || records.find(o => o.photo) || records[0];
}
