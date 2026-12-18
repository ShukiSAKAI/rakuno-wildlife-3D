import {writeProgress} from "../../progress/write.js";
// 写真を見比べる物語。散歩の発見・報告・本人の観察とは別に保存する。
import { canShowPhoto, hiddenRecord, observationDay } from "../../games/tag/tag-review.js";

export const BIRCH_KEY = "birchNotebook1";
export const chapters = ["空欄", "翼と尾", "別の人の一枚", "もう一度、空へ", "今日のページ"];
export const features = ["翼の先", "尾の形", "胸の模様"];
export const stages = {
  opening: 0, first: 0, look: 1, yuzu: 2, shion: 2, sora: 2,
  memory: 3, pencil: 3, sky: 4, today: 4, spread: 4,
};
export const hobby = "チゴハヤブサ";
// 観察番号が同じでも、写真が入れ替わったら元の構図を前提にしない。
const originals = {
  kite: ["トビ", 325661682, 589668725],
  hawk: ["ハイタカ", 324690289, 587729524],
  buzzard: ["ノスリ", 350149150, 638832667],
  turn: ["ノスリ", 348413539, 635423048],
  far: ["トビ", 332002785, 602417353],
  hobby: [hobby, 377314477, 689970198],
};
export const birds = [hobby, "ハイタカ", "トビ", "ノスリ"];
const idOK = n => Number.isSafeInteger(n) && n > 0;
const monthOf = o => observationDay(o.date)?.getUTCMonth() + 1 || null;

// 保存するのは写真を探し直すための番号と月だけ。URL、撮影者、位置は現在の公開データから読む。
export function birchAlbum(records, saved = {}) {
  const excluded = new Set(records.filter(o => hiddenRecord(o)).map(o => o.id));
  const pool = records.filter(o => idOK(o.id) && !excluded.has(o.id) && birds.includes(o.name) &&
    o.iconic === "Aves" && canShowPhoto({record:o}));
  const album = {}, used = new Set();
  for (const [key,[name,id,photo]] of Object.entries(originals)) {
    const options = pool.filter(o => o.name === name && !used.has(o.id));
    const record = options.find(o => o.id === saved[key]?.id) || options.find(o => o.id === id) || options[0];
    if (!record) continue;
    used.add(record.id);
    album[key] = {record, original:record.id === id && record.photo.includes("/photos/" + photo + "/")};
  }
  return album;
}

function restore(raw) {
  const empty = {step:"opening", photos:{}};
  if (!raw || !Object.hasOwn(stages,raw.step) || typeof raw.step !== "string") return empty;
  const {step, first, feature, candidate, day} = raw;
  const chapter = stages[step];
  if (chapter >= 1 && !birds.includes(first) && first !== null) return empty;
  if (chapter >= 2 && !features.includes(feature)) return empty;
  if (chapter >= 4 && !birds.includes(candidate)) return empty;
  if (step === "spread" && (raw.today !== hobby || !observationDay(day))) return empty;
  const state = {step, photos:{}};
  if (chapter >= 1) state.first = first;
  if (chapter >= 2) state.feature = feature;
  if (chapter >= 4) state.candidate = candidate;
  if (step === "spread") Object.assign(state, {day, today:hobby});
  for (const key of Object.keys(originals)) {
    const p = raw.photos?.[key];
    if (idOK(p?.id)) state.photos[key] = {id:p.id, month:Number.isInteger(p.month) && p.month >= 1 && p.month <= 12 ? p.month : null};
  }
  return state;
}

export function createBirchNotebook(storage) {
  let state = restore(null), failed = false;
  try { state = restore(JSON.parse(storage?.getItem(BIRCH_KEY) || "null")); } catch { /* 最初から読める */ }
  function write(next) {
    state = next;
    // 開発用の試し読みは保存先を渡さない。本人の物語を上書きしない。
    failed=!!storage && !writeProgress({[BIRCH_KEY]:JSON.stringify(state)},storage);
  }
  function advance(step, album, pick, day) {
    if (step !== state.step || step === "spread") return;
    const next = {...state, photos:{...state.photos}};
    const sequence = Object.keys(stages);
    next.step = sequence[sequence.indexOf(step) + 1];
    if (step === "first") {
      if (pick !== null && !Object.values(album).some(p => p.record.name === pick)) return;
      next.first = pick;
    }
    if (step === "look") {
      if (!features.includes(pick)) return;
      next.feature = pick;
    }
    if (step === "pencil") {
      if (!birds.includes(pick)) return;
      next.candidate = pick;
    }
    if (step === "today") {
      if (!observationDay(day)) return;
      Object.assign(next,{today:hobby, day});
    }
    for (const [key,{record}] of Object.entries(album)) {
      if (Object.hasOwn(originals,key)) next.photos[key] = {id:record.id,month:monthOf(record)};
    }
    write(next);
  }
  return {
    get state() { return state; },
    get failed() { return failed; },
    advance,
    changeCandidate(name) {
      if (state.step === "spread" && birds.includes(name)) write({...state, candidate:name});
    },
    reset() { write(restore(null)); },
  };
}

export function birchAccess(count, event, dev, preview) {
  if (event || !Number.isFinite(count) || (count < 10 && !dev)) return null;
  return preview || count < 10 ? "preview" : "save";
}
