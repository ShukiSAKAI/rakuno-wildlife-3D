// 散歩で開いた一枚と、自分が選んだ目印。写真図鑑の登録・依頼の達成・現地観察とは別に扱う。
import {readProgress, writeProgress, unsaved} from "../progress/write.js";
import {approvedPhoto, mediaOf} from "../exploration/records.js";

export const STUDY_KEY = "walkStudy1";
export const SPECIAL_LIMIT = 3;
const idOK = n => Number.isSafeInteger(n) && n > 0;
const timeOK = n => idOK(n) && n < 8640000000000000 - 32400000;
const own = (value, keys) => !!value && typeof value === "object" && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(k=>Object.hasOwn(value,k));
const keyOf = r => r.id + "/" + r.media;
const fresh = () => ({v:1, photos:[], picks:[]});
const allowed = (o,media) => approvedPhoto(o,media) && !o.protected && !o.sensitive &&
  !o.revoked && !o.pending && !o.hidden && !o.excluded;

// この一枚で確認した選択肢だけを足す。別の記録や、同じ記録の別の写真には転用しない。
const details = new Map([
  ["324694190/587736910",["blackWhite","redFeathers"]],
  ["324707062/587764205",["blueFlowers","narrowLeaves"]],
  ["325595518/589535872",["roundBack","trunk"]],
  ["324778948/587912312",["yellowHair","onFlower"]],
  ["325661678/589667915",["belly","branches"]],
  ["346149314/630932264",["ears","cheeks"]],
  ["348225200/635049977",["feathers","perch"]],
]);
export const cueGroups = {
  color:["light","dark","red","yellow","green","blue","brown","contrast"],
  shape:["rounded","long","pointed"],
  pattern:["stripes","dots","patches"],
  surroundings:["plant","tree","ground","water"]
};
export const mainChoices = row => [...(details.get(keyOf(row)) || []),...Object.keys(cueGroups)];
const basic = Object.values(cueGroups).flat();
export const choicesFor = row => [...mainChoices(row),...basic];

// 学名が属までの記録も、普段の散歩では写真を控えて報告できる。
// 特別な依頼の枠だけは、同じ種の亜種や別の日の写真をまとめて数える。
function speciesOf(o) {
  if (idOK(o.spId)) return o.spId;
  return idOK(o.taxonId) && /^[A-Z][a-z-]+ [a-z][a-z-]+(?: |$)/.test(o.sci || "") &&
    !/(界|門|綱|目|科|属|族)$/.test(o.name) ? o.taxonId : 0;
}

// 復元時に最新の写真一覧と一致しなくても、以前の報告そのものは捨てない。
export function validStudy(value) {
  if (!own(value,["v","photos","picks"]) || value.v !== 1 ||
      !Array.isArray(value.photos) || !Array.isArray(value.picks) || value.picks.length > SPECIAL_LIMIT) return false;
  const rows = new Map(), selected = new Set();
  for (const r of value.photos) {
    if (!own(r,["id","media","seen","cue","reported","special"]) ||
        !idOK(r.id) || !idOK(r.media) || !timeOK(r.seen) || rows.has(keyOf(r)) ||
        !(r.cue === "" || choicesFor(r).includes(r.cue)) || typeof r.special !== "boolean" ||
        (r.reported === 0 ? r.special : !timeOK(r.reported) || r.reported < r.seen || !r.cue)) return false;
    rows.set(keyOf(r),r);
  }
  for (const p of value.picks) {
    if (!own(p,["id","media","kind"]) || !idOK(p.id) || !idOK(p.media) || !idOK(p.kind) ||
        rows.get(keyOf(p))?.reported !== 0 || selected.has(p.kind)) return false;
    selected.add(p.kind);
    rows.delete(keyOf(p));
  }
  return true;
}

export function createStudyLog({records,avoid=()=>[],hidden=()=>[],storage,now=Date.now,canWrite=()=>true}) {
  // 本編の公開範囲・除外処理を通った一覧からだけ参照する。番号が重なる場合は保留する。
  const byId = new Map();
  for (const o of records) if (idOK(o?.id)) byId.set(o.id,byId.has(o.id) ? null : o);
  function checkCurrent() {
    const blocked = new Set(avoid()), masked = new Set(hidden());
    return row => {
      const o = byId.get(row.id);
      return allowed(o,row.media) && !blocked.has(o.group) && !blocked.has(o.iconic) &&
        !masked.has(o.name) ? o : null;
    };
  }
  function read() {
    const raw = readProgress(STUDY_KEY,storage);
    if (raw == null) return {raw,data:fresh()};
    try {
      const data = JSON.parse(raw);
      if (validStudy(data)) return {raw,data};
    } catch { /* 破損した記録に新しい発見を上書きしない */ }
    return {raw,data:null};
  }
  function save(previous,data) {
    if (!canWrite() || readProgress(STUDY_KEY,storage) !== previous || !validStudy(data)) return false;
    // 容量不足の場合も本編の退避先に残り、書き出し・再保存の対象になる。
    writeProgress({[STUDY_KEY]:JSON.stringify(data)},storage);
    return true;
  }
  function discover(o,seen=now()) {
    if (!o || byId.get(o.id) !== o || !timeOK(seen) || !canWrite()) return false;
    const row = {id:o.id,media:mediaOf(o),seen,cue:"",reported:0,special:false};
    if (!checkCurrent()(row)) return false;
    const {raw,data} = read();
    if (!data || data.photos.some(r=>keyOf(r) === keyOf(row))) return false;
    data.photos.push(row);
    return save(raw,data);
  }
  function snapshot() {
    const {raw,data} = read();
    const view = {raw,damaged:!data,temporary:Object.hasOwn(unsaved(),STUDY_KEY),writable:canWrite(),
      pending:[],reported:[],picks:[],unavailable:0};
    if (!data) return view;
    const current = checkCurrent(), visible = new Map();
    for (const row of data.photos) {
      const o = current(row);
      if (!o) { view.unavailable++; continue; }
      const item = {...row,o,kind:speciesOf(o),slot:-1};
      visible.set(keyOf(row),item);
      (item.reported ? view.reported : view.pending).push(item);
    }
    view.picks = data.picks.map((p,index)=>{
      const item = visible.get(keyOf(p));
      // 種の同定が変わったときは選び直してもらう。外しても元の控えは残る。
      if (!item || item.kind !== p.kind) return null;
      item.slot = index;
      return item;
    });
    view.pending.sort((a,b)=>b.seen-a.seen);
    view.reported.sort((a,b)=>b.reported-a.reported);
    return view;
  }
  function summary() {
    const view = snapshot();
    return {pending:view.pending.length,reported:view.reported.length,selected:view.picks.length};
  }
  function hasPhoto(o,view=snapshot()) {
    const matches=row=>row.id===o?.id && allowed(o,row.media);
    return view.pending.some(matches) || view.reported.some(matches);
  }
  // 操作の直前にも掲載条件・未報告・別タブの変更を確かめる。外した写真や下書きは消さない。
  function change(view,action,item,value) {
    const {raw,data} = read();
    if (!data || raw !== view.raw || !canWrite()) return false;
    const slotOK = i => Number.isInteger(i) && i >= 0 && i < data.picks.length;
    if (action === "remove" && slotOK(value)) {
      data.picks.splice(value,1);
      return save(raw,data);
    }
    const r = item && data.photos.find(p=>keyOf(p) === keyOf(item));
    const o = r && checkCurrent()(r);
    if (!o || o !== item.o || r.reported) return false;
    const slot = data.picks.findIndex(p=>keyOf(p) === keyOf(r));
    const kind = speciesOf(o);
    switch (action) {
      case "cue":
        if (!choicesFor(r).includes(value)) return false;
        r.cue = value;
        break;
      case "pick": {
        if (!kind || slot >= 0) return false;
        if (value !== undefined && !slotOK(value)) return false;
        if (value === undefined && data.picks.length >= SPECIAL_LIMIT) return false;
        if (data.picks.some((p,i)=>i !== value && p.kind === kind)) return false;
        const pick = {id:r.id,media:r.media,kind};
        if (value === undefined) data.picks.push(pick);
        else data.picks[value] = pick;
        break;
      }
      case "report":
        if (!r.cue || (slot >= 0 && data.picks[slot].kind !== kind)) return false;
        r.reported = Math.max(now(),r.seen);
        r.special = slot >= 0;
        if (r.special) data.picks.splice(slot,1);
        break;
      default: return false;
    }
    return save(raw,data);
  }
  return {discover,snapshot,summary,hasPhoto,change};
}
