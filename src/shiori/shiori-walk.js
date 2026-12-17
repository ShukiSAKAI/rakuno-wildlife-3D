// 気づいた写真と、報告して野帳に登録した写真を分ける。古い15件の順番には触れない。
const KEY = "shioriWalk1";
export const NEAR_RADIUS = 30;
export const WALK_GOALS = { tag: 5, hunt: 10 };

export function walkAccess(mode, { legacy, seen, count = 0, event }) {
  if (event) return seen ? "event" : "locked";
  if (legacy || count >= WALK_GOALS[mode]) return "full";
  return seen ? "invite" : "locked";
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
    try { (storage ?? localStorage).setItem(KEY, JSON.stringify(state)); } catch { /* この散歩では続ける */ }
  }
  // 保存するのは観察番号だけ。記録が差し替わったときは見つからない分だけ探し直せる。
  const lookup = new Map();
  function find(id) {
    if (id == null) return null;
    if (!lookup.has(id)) lookup.set(id, obs.find(o => o.id === id && o.photo && o.name) ?? null);
    return lookup.get(id);
  }
  for (const [key, id] of Object.entries(state.photos)) {
    if (find(id)) continue;
    delete state.photos[key];
    delete state.answers[key];
    if (key === "first") delete state.answers.month;
    if (key === "shore") delete state.answers.pond;
  }
  if (state.answers.wish && !find(state.answers.wish)) {
    delete state.answers.wish;
    delete state.answers.return;
  }
  const photo = k => find(state.photos[k]);
  const pending = () => state.pending.map(find).filter(o => o && !known(o.name));
  if (!saved) persist();

  return {
    legacy, event, classMode, freeStart, photo, pending, find,
    recent: () => state.recent.map(find).filter(Boolean),
    get first() { return !freeStart && !state.intro && !preview(); },
    get active() { return state.active; },
    get seen() { return !!state.photos.first || state.reported; },
    get reported() { return state.reported; },
    get answers() { return state.answers; },
    get map() { return freeStart || preview() || this.seen; },
    get buddy() { return freeStart || preview() || (!event && helped()); },
    access(mode) { return walkAccess(mode, { event, seen: this.seen, legacy: freeStart || preview(), count: count() }); },
    begin(active) {
      state.intro = true;
      state.active ||= active;
      persist();
    },
    observe(o, places, distance, eligible = true) {
      if (preview() || !o?.photo || !o.name || !Number.isFinite(distance) || distance > NEAR_RADIUS ||
        (legacy && !state.active)) return;
      state.active = true;
      if (!photo("first")) state.photos.first = o.id; // 別の写真を続けて見ても、一枚目は変えない。
      if (!event) {
        state.recent = [o.id, ...state.recent.filter(id => id !== o.id)].slice(0, 10);
        if (places.includes("central") && o.group === "Aves") state.photos.central ??= o.id;
        if (places.includes("pond") && o.id !== state.photos.shore) state.photos.pond ??= o.id;
        if (places.includes("shore") && o.id !== state.photos.pond) state.photos.shore ??= o.id;
        // シオリさんの同行は最初の10種類まで。図鑑への登録は報告したときだけ。
        const waiting = pending();
        state.pending = waiting.map(p => p.id);
        if (eligible && !known(o.name) && count() + waiting.length < WALK_GOALS.hunt && !waiting.some(p => p.name === o.name)) {
          state.pending.push(o.id);
        }
      }
      persist();
    },
    answer(key, value) { state.answers[key] = value; persist(); },
    report(record) {
      if (event || preview() || !this.seen) return 0;
      const records = pending();
      state.pending = [];
      state.reported = true;
      let added = 0;
      for (const o of records) if (record(o)) added++;
      persist();
      return added;
    },
  };
}
