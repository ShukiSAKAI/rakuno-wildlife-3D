// 試合の札を拾った順にまとめる。月別件数にはキャンパスの観察日を使う。
const idOK = id => Number.isSafeInteger(id) && id > 0;
export const hiddenRecord = r => r.obscured || r.private || r.masked || r.photoRestricted ||
  (r.geoprivacy && r.geoprivacy !== "open");

function speciesKey(r) {
  if (!idOK(r?.id) || typeof r.name !== "string" || !r.name.trim() || r.name.trim() === "不明") return null;
  if (r.taxonId != null) return idOK(r.taxonId) ? r.taxonId : null;
  // 同じ和名の別種や、学名と通称が同じものを混ぜない。
  const sci = typeof r.sci === "string" ? r.sci.trim() : "";
  const group = r.iconic || r.group || "";
  return typeof group === "string" ? JSON.stringify([group, sci, sci ? "" : r.name.trim()]) : null;
}

function hasPhoto(r) {
  if (typeof r.photo !== "string" || !r.photo.startsWith("https://")) return false;
  try {
    const url = new URL(r.photo);
    return !url.username && !url.password;
  } catch { return false; }
}

export function canShowPhoto(card) {
  const r=card?.record;
  return !!r && !card.masked && !card.unavailable && !hiddenRecord(r) && hasPhoto(r);
}

// 写真の説明と月別集計で同じ日付を使う。存在しない日を翌月に繰り越さない。
export function observationDay(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = new Date(date);
  return Number.isFinite(day.getTime()) && day.toISOString().startsWith(date) ? day : null;
}

export function reviewFinds(cards, taken, records) {
  if (!Array.isArray(cards) || !(taken instanceof Set) || !taken.size || !Array.isArray(records)) return [];
  const deck = new Map(), excluded = new Set(), groups = new Map();
  for (const card of cards) {
    const r = card?.record;
    if (!r) continue;
    if (card.masked || card.unavailable || hiddenRecord(r)) excluded.add(r.id);
    else if (!deck.has(r.id)) deck.set(r.id, r);
  }
  // 同じ観察番号で非公開の記録が重複していても、札から表示しない。
  for (const r of records) if (r && hiddenRecord(r)) excluded.add(r.id);
  for (const id of taken) {
    const record = deck.get(id);
    const key = speciesKey(record);
    if (key == null || excluded.has(id) || !hasPhoto(record)) continue;
    if (!groups.has(key)) groups.set(key, { record, picks: [], months: Array(12).fill(0) });
    groups.get(key).picks.push(record);
  }
  const counted = new Set();
  for (const r of records) {
    const group = groups.get(speciesKey(r));
    if (!group || excluded.has(r.id) || counted.has(r.id)) continue;
    const day = observationDay(r.date);
    if (!day) continue;
    group.months[day.getUTCMonth()]++;
    counted.add(r.id);
  }
  return [...groups.values()];
}
