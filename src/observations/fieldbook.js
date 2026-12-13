import { hiddenRecord, observationDay } from "../games/tag/tag-review.js";

// 野帳に残るのは初回の登録時刻。学内の観察日や端末のタイムゾーンと混ぜない。
export function registrationDay(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const jst = new Date(ms + 9 * 3600_000);
  return jst.getUTCFullYear() <= 9999 ? jst.toISOString().slice(0, 10) : "";
}

export const currentMonth = () => Number(registrationDay(Date.now()).slice(5, 7));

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

export function fieldbookRecord(records, id) {
  return (id != null && records.find(o => o.id === id && o.photo))
    || records.find(o => o.grade === "research" && o.photo)
    || records.find(o => o.photo) || records[0];
}
