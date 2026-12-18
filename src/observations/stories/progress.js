import {writeProgress} from "../../progress/write.js";
import yuzu from "./yuzu.js";
import shion from "./shion.js";
import sora from "./sora.js";
import { hiddenRecord } from "../../games/tag/tag-review.js";
import { campusAlbums, pickPlates } from "./campus-albums.js";

export const fieldStories = {yuzu,shion,sora};
export const stories = {...fieldStories,...campusAlbums};
export const storyPoints = id => 20 + (stories[id].episodes.length - 3) * 10;
// 読了した物語一つに一度だけ。旧版の読了分や報酬更新前に中断した分も同じキーで受け取る。
export function creditStories(progress,awards){
  let gained=0;
  for(const [id,story] of Object.entries(stories)) {
    if(progress.length(id)!==story.episodes.length)continue;
    const points=storyPoints(id);
    if(awards.special("story."+id,points))gained+=points;
  }
  return gained;
}
export function storyStatus(id,progress,reports) {
  const story=stories[id];
  if(!story)return null;
  const {done,work}=progress.get(id), next=story.episodes[done.length];
  const left=next?Math.max(0,next.reports-reports):0;
  const status=left?"あと"+left+"回の報告":!next?"読み返す":work?"つづき":"第"+(done.length+1)+"話を読む";
  return {title:story.title,read:done.length,total:story.episodes.length,left,next,status};
}
const key = "campusStories1";
const trees = ["シラカンバ", "イタヤカエデ", "ハウチワカエデ", "ミズナラ"];
// ダイズの目線で見られる草花。木やつる植物まで候補にしない。
const herbs = new Set([
  "ヤブニンジン","シロツメクサ","エゾエンゴサク","ヒメオドリコソウ","ノハラムラサキ",
  "スギナ","エンレイソウ","マイヅルソウ","オオタチツボスミレ","ヒナギク",
  "タチイヌノフグリ","オオバナミミナグサ","アオイスミレ","ミチタネツケバナ",
  "セイヨウタンポポ","ムラサキツメクサ","ヘラオオバコ","オオバコ","ブタナ","スズラン"
]);
const month = o => Number(o.date?.slice(5,7));
export const readable = o => !!(o?.name && o.photo && !hiddenRecord(o));

export function eligible(kind, o, previous) {
  if (!readable(o)) return false;
  if (kind === "bird") return o.iconic === "Aves" && o.name !== previous?.name;
  if (kind === "tree") return trees.includes(o.name);
  return kind === "plant" && o.iconic === "Plantae" && herbs.has(o.name) && o.name !== previous?.name;
}

// 探す対象は今の季節に絞る。見比べる写真は月をまたいで選べる。
export function selectTarget(kind, pool, previous, anchor) {
  const distance = o => Math.hypot(o.x - anchor.x, o.z - anchor.z);
  const rank = o => kind === "tree" ? trees.indexOf(o.name) : 0;
  return pool.filter(o => eligible(kind,o,previous))
    .sort((a,b) => rank(a)-rank(b) || distance(a)-distance(b) || a.id-b.id)[0];
}

// 観察記録の更新で写真がなくなっても、公開中の同種の記録から探し直す。
// 月を見比べた場合は、選んだ月も変えない。
export function savedPhoto(answer, index, pool, matchMonth = false) {
  if (!answer) return;
  const name = answer.names?.[index] ?? (answer.ids.length === 1 ? answer.chosen : null);
  const when = answer.months?.[index];
  const fits = o => (!name || o.name === name) && (!matchMonth || !when || month(o) === when);
  return pool.find(o => o.id === answer.ids[index] && fits(o)) ||
    (name && pool.find(o => o.name === name && fits(o)));
}

export function album(id, index, past, pool, inBook) {
  const episode=stories[id]?.episodes[index];
  if (episode?.plates) return pickPlates(episode,pool,past);
  const byId = key => pool.find(o => o.id === key);
  if (id === "shion" && index === 1) {
    const last = savedPhoto(past[0],0,pool);
    for (const name of new Set([last?.name,...trees])) {
      if (!name) continue;
      const a = last?.name === name && month(last) ? last : pool.find(o => o.name === name && month(o));
      const b = a && pool.find(o => o.name === name && month(o) && month(o) !== month(a));
      if (b) return [a,b];
    }
    return [];
  }
  if (id === "sora" && index === 0) {
    const bird = byId(324685554) || pool.find(o => o.iconic === "Aves" && o.name === "シジュウカラ");
    return bird ? [bird] : [];
  }
  if (index === 2) {
    const pair = past[1].ids.map((_,i) => savedPhoto(past[1],i,pool,id === "shion")).filter(Boolean);
    if (id === "yuzu") {
      const saved = pool.filter(o => eligible("plant",o) && inBook(o.name));
      const unique = new Map();
      for (const o of [...pair,...saved]) if (inBook(o.name) && !unique.has(o.name)) unique.set(o.name,o);
      return [...unique.values()].slice(0,2);
    }
    if (id === "shion" && pair.length < 2) {
      const fallback = album(id,1,past,pool,inBook);
      return fallback.some(o => month(o) === past[1].month) ? fallback : [];
    }
    return pair;
  }
  return [];
}

export function createProgress(storage, warn) {
  const data = {};
  try {
    const raw = JSON.parse(storage.getItem(key) || "{}");
    for (const [id,story] of Object.entries(stories)) {
      const row = raw[id];
      if (!Array.isArray(row?.done) || row.done.length > story.episodes.length) continue;
      if (!row.done.every((r,i) => Array.isArray(r?.ids) && r.ids.length && r.ids.length <= 2 &&
        r.ids.every(Number.isInteger) && story.episodes[i].choices.includes(r.pick))) continue;
      const episode=story.episodes[row.done.length];
      const stages=episode?.hunt ? ["intro","task","seek","prompt","hint"] : ["intro","prompt","hint"];
      const work = episode && stages.includes(row.work?.stage) ? row.work : null;
      data[id] = {done:row.done, work};
    }
  } catch { /* ほかの進行データはそのまま残す */ }
  function save() {
    if(!writeProgress({[key]:JSON.stringify(data)},storage))
      warn("お話を保存できませんでした。今の散歩では続けられます");
  }
  function get(id) { return data[id] ||= {done:[], work:null}; }
  function stage(id, stage, details = {}) {
    get(id).work = {stage,...details};
    save();
  }
  function cancel(id, season, name) {
    const w = data[id]?.work;
    if (w?.stage === "seek" && w.season === season && w.name === name) stage(id,"task");
  }
  function report(id, season, name, record) {
    const w = data[id]?.work;
    if (w?.stage !== "seek" || w.season !== season || w.name !== name) return;
    stage(id,"prompt",{observed:readable(record) ? record.id : w.sample,name});
  }
  function finish(id, index, photos, choice) {
    const row = get(id);
    if (index !== row.done.length || !photos.length) return;
    const episode = stories[id].episodes[index];
    const chosen = episode.choosePhoto ? photos[choice] : photos[0];
    if (!chosen || !episode.choices[choice]) return;
    const answer = {at:Date.now(), ids:photos.map(o => o.id), names:photos.map(o => o.name), months:photos.map(month),
      pick:episode.choices[choice], chosen:chosen.name, month:month(chosen)};
    row.done.push(answer);
    row.work = null;
    save();
    return answer;
  }
  return {get, stage, cancel, report, finish, length:id=>data[id]?.done.length||0,
    reset() { for (const id of Object.keys(data)) delete data[id]; save(); }};
}
