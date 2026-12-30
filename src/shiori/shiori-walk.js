import {writeProgress} from "../progress/write.js";
import {monthOf,photoLicense,mediaOf,approvedPhoto} from "../exploration/records.js";
// 気づいた写真と、報告して野帳に登録した写真を分ける。古い15件の順番には触れない。
const KEY = "shioriWalk1";
export const NEAR_RADIUS = 30;
const FIRST_REPORT_LIMIT = 10;

// 自分の一枚で出題。同じ種類の別の記録がある場所を、はずれの選択肢にはしない。
export function recallQuestion(owned,records,locate,day) {
  const places=new Set(), byName=new Map(), byRecord=new Map();
  for(const o of records) {
    if(!photoLicense(o)||o.moved)continue;
    const p=locate(o);
    if(!p)continue;
    places.add(p);
    if(!byName.has(o.name))byName.set(o.name,new Set());
    byName.get(o.name).add(p);
    byRecord.set(o,p);
  }
  if(places.size<3)return null;
  const list=owned.filter(o=>byRecord.has(o)&&places.size-byName.get(o.name).size>=2);
  if(!list.length)return null;
  const n=Math.floor(Date.parse(day)/86400000);
  const seed=Number.isFinite(n)?Math.abs(n):0;
  const record=list[seed%list.length], name=record.name, answer=byRecord.get(record);
  const other=[...places].filter(p=>!byName.get(name).has(p));
  const first=other.splice(seed%other.length,1)[0];
  const choices=[first,other[Math.floor(seed/3)%other.length]];
  choices.splice(seed%3,0,answer);
  return {name,record,answer,choices};
}

// 次の一枚は月だけを示す。写真を見せる条件や、あとで集めたときの判定は野帳と共通。
export function birchSpace(first,leaves,allowed=()=>true) {
  if (first?.name!=="シラカンバ" || !leaves) return null;
  const rows=leaves.rows(first.name);
  const own=rows.find(o=>o.id===first.id);
  const month=monthOf(own);
  if (![5,12].includes(month) || !leaves.available(own) || !allowed(own)) return null;
  const missing=month===5?12:5;
  if (!rows.some(o=>monthOf(o)===missing && photoLicense(o) && allowed(o) && !leaves.owns(o))) return null;
  return {month,missing};
}

export function walkAccess(mode, { seen, event }) {
  if (mode !== "tag" && mode !== "hunt") return "locked";
  return event ? (seen ? "event" : "locked") : "full";
}

export function guidePhoto(rows, player, accepts = () => true) {
  let best = null, score = Infinity;
  for (const o of rows) {
    if (!o.photo || o.moved || o.obscured || !o.name) continue;
    const d2 = (o.x - player.x)**2 + (o.z - player.z)**2;
    if (d2 > 200**2 || !accepts(o)) continue;
    const d = Math.sqrt(d2);
    const value = (d <= 100 ? 0 : d <= 150 ? 1 : 2) * 500 + d - (o.name === "シラカンバ" ? 210 : 0);
    if (value < score) { best = o; score = value; }
  }
  return best;
}

export function createShioriWalk({ storage, obs, event = false, classroom = false, count = () => 0, known = () => false, helped = () => false, preview = () => false }) {
  // 初回にだけ旧版の進み具合を調べる。練習を飛ばしても、再起動で旧版扱いにしない。
  const read = key => { try { return (storage ?? localStorage).getItem(key); } catch { return null; } };
  let saved;
  if (!event) try { saved = JSON.parse(read(KEY)); } catch { /* 古い記録はそのまま残す */ }
  const legacy = !event && (saved?.version === 1 ? !!saved.legacy :
    read("tutorialDone") === "1" || ["shiori","shioriTalks","fieldbook1","quests3"].some(k => {
      const raw = read(k);
      return raw && raw !== "{}" && raw !== "0" && raw !== "null";
    }));
  // 授業用URLの間だけ初回の制限を外す。旧版の利用歴や練習・報告の実績には書き込まない。
  // 保存しない体験会を同時に指定した場合は体験会を優先する。
  const classMode = classroom && !event;
  const freeStart = legacy || classMode;
  const state = {
    version: 1, legacy, intro: !!saved?.intro, active: !!saved?.active, reported: !!saved?.reported,
    photos: { ...saved?.photos }, answers: { ...saved?.answers },
    recent: Array.isArray(saved?.recent) ? saved.recent.slice(0, 10) : [],
    pending: Array.isArray(saved?.pending) ? saved.pending.slice(0, 10) : [],
  };
  function persist() {
    if (event || preview()) return;
    writeProgress({[KEY]:JSON.stringify(state)},storage);
  }
  // 保存するのは観察番号だけ。記録が差し替わったときは見つからない分だけ探し直せる。
  const lookup = new Map();
  function find(id) {
    if (id == null) return null;
    if (!lookup.has(id)) lookup.set(id, obs.find(o => o.id === id && o.photo && o.name) ?? null);
    return lookup.get(id);
  }
  for (const [key, id] of Object.entries(state.photos)) {
    // 報告後の一枚は、掲載が一時止まっても番号だけ残す。閲覧は現在の条件で確かめる。
    if (find(id) || key === "first" && state.reported && Number.isSafeInteger(id) && id > 0) continue;
    delete state.photos[key];
    delete state.answers[key];
    if (key === "first") delete state.answers.month;
    if (key === "shore") delete state.answers.pond;
  }
  if (state.answers.wish && !find(state.answers.wish)) {
    delete state.answers.wish;
    delete state.answers.return;
  }
  // 設定の変更で元の番号まで失わないよう、表示のたびに判定する。
  let visibility = () => () => true;
  function visible(id) {
    const o=find(id);
    return o && visibility()(o) ? o : null;
  }
  const photo = k => visible(state.photos[k]);
  // 属や科など、写真図鑑の種数には入らない最初の出会いは散歩日記で見返す。
  const firstNote=()=>{
    const o=photo("first"), note=state.firstNote;
    return note&&o&&note.id===o.id&&note.name===o.name&&approvedPhoto(o,note.media)?o:null;
  };
  if(saved?.firstNote){
    const {id,name,media}=saved.firstNote;
    if(id===state.photos.first && typeof name==="string" && Number.isSafeInteger(media)&&media>0)
      state.firstNote={id,name,media};
  }
  const waiting = () => state.pending.map(find).filter(o => o && !known(o.name));
  function pending() {
    const kept=waiting(), records=kept.filter(visibility());
    // 非表示の控えを含めて十枠が埋まっていても、選び直した一枚から始められる。
    if(!state.reported && kept.length===FIRST_REPORT_LIMIT) {
      const first=photo("first");
      if(first && !state.firstNote && !known(first.name) && !kept.some(o=>o.name===first.name))
        records.unshift(first);
    }
    return records.slice(0,Math.max(0,FIRST_REPORT_LIMIT-count()));
  }
  if (!saved) persist();

  return {
    legacy, event, classMode, freeStart, photo, pending, find:visible,
    setVisibility(filter) { visibility=filter; },
    recent: () => state.recent.map(find).filter(Boolean).filter(visibility()),
    get first() { return !freeStart && !state.intro && !preview(); },
    get active() { return state.active; },
    get seen() { return state.reported || !!photo("first"); },
    get firstHidden() { return !!state.photos.first && !photo("first"); },
    get reported() { return state.reported; },
    get firstNote() { return firstNote(); },
    get answers() { return state.answers; },
    get map() { return !event || preview() || this.seen; },
    get buddy() { return freeStart || preview() || (!event && helped()); },
    access(mode) { return walkAccess(mode, { event, seen: this.seen }); },
    begin(active) {
      state.intro = true;
      state.active ||= active;
      persist();
    },
    observe(o, places, distance, eligible = true) {
      if (preview() || !o?.photo || !o.name || !Number.isFinite(distance) || distance > NEAR_RADIUS ||
        (legacy && !state.active) || !visibility()(o)) return;
      state.active = true;
      if (!photo("first") && !(state.reported && state.photos.first)) {
        state.photos.first = o.id; // 別の写真を続けて見ても、一枚目は変えない。
        delete state.firstNote;
        if(!event&&!eligible&&photoLicense(o))state.firstNote={id:o.id,name:o.name,media:mediaOf(o)};
      }
      if (!event) {
        state.recent = [o.id, ...state.recent.filter(id => id !== o.id)].slice(0, 10);
        if (places.includes("central") && o.group === "Aves") state.photos.central ??= o.id;
        if (places.includes("pond") && o.id !== state.photos.shore) state.photos.pond ??= o.id;
        if (places.includes("shore") && o.id !== state.photos.pond) state.photos.shore ??= o.id;
        // シオリさんの同行は最初の10種類まで。図鑑への登録は報告したときだけ。
        const kept = waiting();
        state.pending = kept.map(p => p.id);
        if (eligible && !known(o.name) && count() + kept.length < FIRST_REPORT_LIMIT && !kept.some(p => p.name === o.name)) {
          state.pending.push(o.id);
        }
      }
      persist();
    },
    answer(key, value) { state.answers[key] = value; persist(); },
    report(record) {
      if (event || preview() || !this.seen) return 0;
      const records = pending();
      state.pending = waiting().filter(o=>!records.includes(o)).map(o=>o.id);
      state.reported = true;
      let added = 0;
      for (const o of records) if (record(o)) added++;
      persist();
      return added;
    },
  };
}
