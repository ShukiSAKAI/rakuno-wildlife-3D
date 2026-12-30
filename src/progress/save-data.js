import { STUDY_KEY, validStudy } from "../study/records.js";
import { LEAVES_KEY, validLedger } from "./field-ledger.js";
import { mapsKey,validAtlas } from "../map/districts.js";
import { HONOURS_KEY,validHonours } from "./honours.js";
import { closetKey,validCloset } from "./wardrobe-record.js";
import { validBinding } from "./paper-stock.js";
import { validProjects } from "../exploration/project-records.js";
import { postKey, validPost } from "./postbag.js";
import { validRequestSave } from "../shiori/request-log.js";
import {petKey,validPet} from "../pets/choice.js";

// 通信の識別子や別のアプリの記録を含めない。追加する保存先はここで型も指定する。
const types = new Map();
for (const [kind, keys] of Object.entries({
  object: [
    LEAVES_KEY,mapsKey,HONOURS_KEY,closetKey,postKey,STUDY_KEY,
    "fieldbook1","quests3","shiori","shioriWalk1","campusStories1","birchNotebook1","spots1","notice1",
    "recall1","bingo1","bingoSeen1","stamps","quizStats1","showMeDay","riddleWalk1","boardPhotoPick",
    "walk-notes-v1","rakuno-reader-v1","rakuno-fieldbook-cover","rakuno-badge-best","walk-observer-card",
    "walkPractice1-pc","walkPractice1-touch","walkPractice1.tag","walkPractice1.hunt",
    "uiPrefs","envSettings","photoShow","walk-team-camera-v1",
  ],
  list: ["npcGifts","rakuno-fieldbook-presets","rakuno-wardrobe-presets","walkPracticeBest1","walkEncounters1"],
  names:["questMet","goList","playDays","avoidGroups","triviaRead"],
  flag:["tutorialDone","playDaysFilled","wildRaccoon","questBeep","fewTabs"],
  count:["shioriTalks","seenTips"],
  token:[petKey,"avatarStyle","walkAbilities","questDiff","markerMode","walk-audio-mode","rakuno-language","rakuno-bgm-choice","rakuno-bgm-before"],
})) for(const key of keys) types.set(key,kind);

export function saveKind(key) {
  if (/^tagCourse[12]\.[\w-]{1,30}\.[\w-]{1,30}$/.test(key)) return "object";
  if (/^walkHelp1\.[\w.-]{1,60}$/.test(key)) return "flag";
  return types.get(key);
}
const game = "ikimono-sanpo";
const version = 1;
export const MAX_BYTES = 18*1024*1024;
const obj = v=>v!==null && typeof v==="object" && !Array.isArray(v);
const names = a=>Array.isArray(a) && a.every(x=>typeof x==="string");
const count = n=>Number.isSafeInteger(n) && n>=0;
const ownName = k=>!Object.hasOwn(Object.prototype,k) && k!=="prototype";
const badText = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]|<\s*[!/a-z]|(?:java|vb)script\s*:/i;
// この3欄は入力をそのまま表示する。表示側では文字列として扱い、HTML に差し込むときは必ずエスケープする。
// 同じ名前のキーが別の場所にあっても、自由記入欄とはみなさない。
function textFields(key,v) {
  let list,field,limit;
  if(key==="rakuno-wardrobe-presets") [list,field,limit]=[v,"title",24];
  if(key==="rakuno-fieldbook-presets") [list,field,limit]=[v,"name",24];
  if(key==="walk-notes-v1") [list,field,limit]=[["pairs","projects"].flatMap(k=>obj(v[k])?Object.values(v[k]):[]),"answer",160];
  if(!list)return;
  const rows=new WeakSet(list.filter(obj));
  return (row,k)=>k===field && rows.has(row) && typeof row[k]==="string" && row[k].length<=limit;
}
function safeTree(v,free,depth=0) {
  if (depth>24) return false;
  if (typeof v==="string") return v.length<=32000 && !badText.test(v);
  if (typeof v==="number") return Number.isFinite(v);
  if (Array.isArray(v)) return v.length<=50000 && v.every(item=>safeTree(item,free,depth+1));
  return !obj(v) || Object.keys(v).every(k=>k.length<=512 && ownName(k) && !badText.test(k) &&
    (free?.(v,k)||safeTree(v[k],free,depth+1)));
}
function validateValue(key,v) {
  switch(key) {
    case STUDY_KEY: return validStudy(v);
    case LEAVES_KEY: return validLedger(v);
    case mapsKey: return validAtlas(v);
    case HONOURS_KEY: return validHonours(v);
    case closetKey: return validCloset(v);
    case postKey: return validPost(v);
    case "walk-notes-v1": return validBinding(v.binding) && validProjects(v.projects);
    case "fieldbook1":
      return Object.values(v).every(b=>obj(b) && (b.n==null || count(b.n)) &&
        (b.t==null || (count(b.t) && b.t<=8.64e15)) && (b.o==null || count(b.o)) &&
        (b.by==null || typeof b.by==="string") && (b.npc==null || typeof b.npc==="string"));
    case "quests3":
      return Object.values(v).every(s=>obj(s) && Object.values(s).every(q=>obj(q) && names(q.done) &&
        [q.active,q.paused,q.story].every(n=>n==null || typeof n==="string") &&
        (q.manualPause==null || typeof q.manualPause==="string" && !!q.manualPause && q.manualPause===q.paused && !q.active) &&
        (q.foundMedia==null || count(q.foundMedia) && q.foundMedia>0) &&
        (q.sh==null || Array.isArray(q.sh)&&q.sh.length===3&&q.sh.every(Number.isFinite)) &&
        (q.trail==null || obj(q.trail) && typeof q.trail.kind==="string" && typeof q.trail.name==="string" &&
          Array.isArray(q.trail.refs) && q.trail.refs.length>=1 && q.trail.refs.length<=2 && count(q.trail.step) &&
          q.trail.step<q.trail.refs.length && q.trail.refs.every(r=>obj(r) && count(r.id) && count(r.media)))));
    case "spots1":
      return Object.values(v).every(row=>Array.isArray(row) && row.every(p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite)));
    case "notice1": return Object.values(v).every(n=>typeof n==="string");
    case "npcGifts": case "rakuno-wardrobe-presets": case "rakuno-fieldbook-presets":
      return v.every(obj);
    case "walkPracticeBest1": case "walkEncounters1":
      return v.every(entry=>Array.isArray(entry) && entry.length===2 && count(entry[1]));
    case "shioriWalk1": {
      const note=v.firstNote;
      return [v.recent,v.pending].every(a=>a==null || Array.isArray(a)) &&
        (note==null || obj(note)&&count(note.id)&&note.id>0&&note.id===v.photos?.first&&
          count(note.media)&&note.media>0&&typeof note.name==="string"&&note.name.length<=180);
    }
    case "shiori": return validRequestSave(v);
    case "quizStats1": return Object.values(v).every(count);
    default: return true;
  }
}
export function checkSection(key,text) {
  if(key===petKey)return validPet(text);
  if (typeof text!=="string" || text.length>MAX_BYTES) return false;
  const kind=saveKind(key);
  if (!kind) return false;
  if (kind==="token") return /^[a-zA-Z0-9_.~-]{1,100}$/.test(text);
  if (kind==="flag") return /^(0|1)$/.test(text);
  if (kind==="count") return /^\d{1,14}$/.test(text);
  try {
    const v=JSON.parse(text);
    if (!(kind==="object"?obj(v):kind==="list"?Array.isArray(v):names(v))) return false;
    return validateValue(key,v) && safeTree(v,textFields(key,v));
  } catch {return false;}
}
function portable(key,text) {
  if(key!=="walk-notes-v1") return text;
  // 班の一時識別子と通信中の盤は持ち出さない。個人の盤・記念の列・実地メモは残す。
  const notes=JSON.parse(text);
  for(const k of ["lastTeam","lastUser","teamHand"])delete notes[k];
  return JSON.stringify(notes);
}
export function rawSave(storage) {
  const values={};
  for(let i=0;i<storage.length;i++) {
    const key=storage.key(i);
    if(saveKind(key)) values[key]=storage.getItem(key);
  }
  return values;
}
export function collectSave(storage,pending={}) {
  const values={},broken=[];
  for (const [key,value] of Object.entries({...rawSave(storage),...pending})) {
    if (!checkSection(key,value)) broken.push(key);
    else values[key]=portable(key,value);
  }
  return {values,broken};
}
export function summarize(values) {
  const parse=(k,fallback)=>values[k]?JSON.parse(values[k]):fallback;
  const book=parse("fieldbook1",{});
  return {species:Object.keys(book).length, days:parse("playDays",[]).length,
    gifts:parse("npcGifts",[]).length, outfit:!!values.avatarStyle};
}
export function compareSave(a,b) {
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length && keys.every(k=>a[k]===b[k]);
}
export function rotate(list,entry) {
  if(!Object.keys(entry.values).length || (list.length && compareSave(list[0].values,entry.values))) return list;
  return [entry,...list.filter(e=>!compareSave(entry.values,e.values))].slice(0,3);
}
function assertValid(values) {
  if(!obj(values) || !Object.keys(values).length || Object.keys(values).length>500 ||
    Object.entries(values).some(([key,v])=>!checkSection(key,v) || portable(key,v)!==v))
    throw Error("このデータには読み取れない項目があります。");
}
// ファイルの欠損を見分ける。正規の利用者かどうかを判定するためのものではない。
function check(data) {
  let hash=2166136261;
  for(let i=0;i<data.length;i++) hash=Math.imul(hash^data.charCodeAt(i),16777619);
  return (hash>>>0).toString(16).padStart(8,"0");
}

// 書き込み中にブラウザが終了した場合の、端末内だけの巻き戻し用。
// 修復前の壊れた項目も原文のまま退避するので、持ち出しファイルとは分けて検査する。
export function rollbackPoint(values) {
  return {raw:values,check:check(JSON.stringify(values))};
}
export function rollbackValues(entry) {
  if(!obj(entry))return null;
  const sealed=Object.hasOwn(entry,"raw");
  const raw=sealed?entry.raw:entry;
  if(!obj(raw)||Object.getPrototypeOf(raw)!==Object.prototype)return null;
  if(Object.entries(raw).some(([k,v])=>!saveKind(k)||typeof v!=="string"))return null;
  if(sealed?entry.check!==check(JSON.stringify(raw)):!Object.keys(raw).length)return null;
  return raw;
}
export function makeFile(values,at=Date.now()) {
  assertValid(values);
  const payload={game,version,at,values};
  const text=JSON.stringify({...payload,check:check(JSON.stringify(payload))});
  if(new TextEncoder().encode(text).length>MAX_BYTES)throw Error("データが大きすぎます。");
  return text;
}
export function readFileSave(text) {
  if(typeof text!=="string" || text.length>MAX_BYTES)throw Error("ファイルが大きすぎます。");
  let file;
  try{file=JSON.parse(text);}catch{throw Error("ファイルを読み取れませんでした。別の控えを選んでください。");}
  if(file?.game!==game || file.version!==version)throw Error("この版で読める散歩のデータを選んでください。");
  const {at,values}=file;
  assertValid(values);
  if(!count(at) || at>8.64e15 || file.check!==check(JSON.stringify({game,version,at,values})))
    throw Error("控えの一部が壊れています。別の控えを選んでください。");
  return {at,values};
}

// 変更する項目にだけ触れる。使用量を先に減らしてから、大きな項目を書き込む。
export function replaceRaw(storage,before,after) {
  const grow=[];
  for(const key of new Set([...Object.keys(before),...Object.keys(after)])) {
    if(!saveKind(key) || before[key]===after[key])continue;
    if(!Object.hasOwn(after,key))storage.removeItem(key);
    else if(after[key].length<=(before[key]?.length??0))storage.setItem(key,after[key]);
    else grow.push(key);
  }
  for(const key of grow)storage.setItem(key,after[key]);
  if(!compareSave(rawSave(storage),after))throw Error("書き込んだ内容を確認できませんでした。");
}
export function applySave(storage,values) {
  assertValid(values);
  const before=rawSave(storage);
  try {replaceRaw(storage,before,values);}
  catch(error) {
    replaceRaw(storage,rawSave(storage),before);
    throw error;
  }
}
