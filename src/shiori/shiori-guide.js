import { hiddenRecord, observationDay } from "../games/tag/tag-review.js";

// 1件は1種の1話題。学内の写真は記録番号で参照し、座標やURLを原稿に複製しない。
const topics = ["find", "life", "compare"];
const fields = new Set(["species", "topic", "status", "text", "questText", "by", "source", "photos", "other", "frames"]);
const hasText = value => typeof value === "string" && !!value.trim();

// 見本で選んだ2枚。元の写真が掲載できなくなったら別の写真に自動で差し替えない。
const woodpeckers = [
  { id: 324694190, name: "アカゲラ", frame: [64, 50, 1] },
  { id: 326419627, name: "エゾオオアカゲラ", frame: [49, 55, 2.1] },
];

// 野帳と同じ種の番号を使い、和名の異なる亜種や栽培・飼育の記録は分ける。
function recordKey(o) {
  const taxon = o.spId || o.taxonId || o.sci || ["record", o.id];
  return JSON.stringify([o.name, taxon, !!o.captive]);
}

function recordPage(sample, records, quest) {
  const months = new Set(), used = new Set(), images = new Set();
  const photos = [], rest = [];
  // 開いた写真を先頭にして、月の異なる写真を1枚ずつ先に見せる。
  for (const o of [sample, ...records]) {
    const day = observationDay(o.date);
    const month = day && day.getUTCMonth() + 1;
    if (month && !quest) months.add(month);
    if (!hasText(o.photo) || images.has(o.photo)) continue;
    images.add(o.photo);
    if (!photos.length || (month && !used.has(month))) photos.push(o);
    else rest.push(o);
    used.add(month);
  }
  if (!photos.length) return null;
  return { topic: "records", photos: photos.concat(rest), months: [...months].sort((a,b) => a-b) };
}

// 見比べ用の写真の中心位置（横・縦の百分率）と倍率。拡大画面は原寸の構図で開く。
function validFrame(frame) {
  return Array.isArray(frame) && frame.length === 3 && frame.every(Number.isFinite) &&
    frame[0] >= 0 && frame[0] <= 100 && frame[1] >= 0 && frame[1] <= 100 &&
    frame[2] >= 1 && frame[2] <= 4;
}

function valid(entry, status) {
  if (!entry || entry.status !== status || !topics.includes(entry.topic) ||
      !hasText(entry.species) || !hasText(entry.text) || !Object.keys(entry).every(k => fields.has(k))) return false;
  for (const field of ["questText", "by", "source"]) {
    if (entry[field] !== undefined && !hasText(entry[field])) return false;
  }
  if (entry.topic !== "compare") return entry.photos === undefined && entry.other === undefined && entry.frames === undefined;
  if (entry.frames !== undefined && !(Array.isArray(entry.frames) && entry.frames.length === 2 && entry.frames.every(validFrame))) return false;
  return hasText(entry.other) && entry.species !== entry.other && Array.isArray(entry.photos) &&
    entry.photos.length === 2 && entry.photos[0] !== entry.photos[1] &&
    entry.photos.every(id => Number.isSafeInteger(id) && id > 0);
}

// 公開前の検査用。画面で隠しても、ファイルに入れた文は配布されてしまう。
export function validatePublishedGuide(rows) {
  if (!Array.isArray(rows) || !rows.every(r => valid(r, "published"))) return false;
  const keys = new Set(rows.map(r => JSON.stringify([r.species, r.topic])));
  return keys.size === rows.length;
}

export function createGuideIndex(observations, published, local = [], canShow = () => true) {
  const bySpecies = new Map();
  const groups = new Map();
  const photos = new Map();
  const blocked = new Set(observations.filter(o => o && hiddenRecord(o)).map(o => o.id));
  for (const o of observations) {
    if (!Number.isSafeInteger(o?.id) || o.id <= 0 || !hasText(o.name) || o.name === "不明" ||
        blocked.has(o.id) || photos.has(o.id)) continue;
    const key = recordKey(o);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
    photos.set(o.id, o);
  }
  function add(rows, status) {
    if (!Array.isArray(rows)) return;
    for (const row of rows) {
      if (!valid(row, status)) continue;
      const group = bySpecies.get(row.species) ?? new Map();
      if (group.has(row.topic)) continue;
      group.set(row.topic, row);
      bySpecies.set(row.species, group);
    }
  }
  add(published, "published");
  add(local, "ai-draft");
  const usable = o => !!o && hasText(o.photo) && canShow(o);

  function select(sample, quest = false) {
    const group = bySpecies.get(sample?.name);
    if (!group || hiddenRecord(sample) || !canShow(sample)) return [];
    const result = [];
    for (const topic of topics) {
      const row = group.get(topic);
      // 地名・月などを伏せるため、通常の本文をクエスト用に流用しない。
      const text = quest ? row?.questText : row?.text;
      if (!text) continue;
      const pair = row.photos?.map(id => photos.get(id));
      if (pair && (pair[0]?.name !== row.species || pair[1]?.name !== row.other || !pair.every(usable))) continue;
      const draft = row.status === "ai-draft";
      result.push({ topic, text, draft, by: draft ? "" : row.by || "",
        source: quest ? "" : row.source || "", photos: pair || [sample], frames: row.frames });
    }
    return result;
  }
  // 寄稿の有無とは独立に、ゲームで使える記録だけを案内する。
  function pages(sample, quest = false) {
    const o = photos.get(sample?.id);
    if (!o || hiddenRecord(sample) || !canShow(o)) return [];
    const rows = select(o, quest);
    const page = recordPage(o, groups.get(recordKey(o)).filter(canShow), quest);
    if (page) rows.push(page);
    if (page && !o.captive && !rows.some(row => row.topic === "compare")) {
      const i = woodpeckers.findIndex(w => w.name === o.name);
      if (i !== -1) {
        const order = [woodpeckers[i], woodpeckers[1-i]];
        const pair = order.map(w => photos.get(w.id));
        if (pair.every((p,j) => usable(p) && p.name === order[j].name) && recordKey(pair[0]) === recordKey(o)) {
          rows.push({ topic: "compare", photos: pair, frames: order.map(w => w.frame) });
        }
      }
    }
    return rows;
  }
  return { topics: select, pages };
}
