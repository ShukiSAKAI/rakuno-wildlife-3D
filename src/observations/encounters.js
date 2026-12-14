// 初めて自分で開いた写真だけを保存する。依頼の進行や野帳とは別に扱う。
export function encounters(storage, records) {
  const key = "walkEncounters1";
  const byId = new Map(records.map(o => [o.id, o]));
  const seen = new Map();
  try {
    for (const [id, time] of JSON.parse(storage.getItem(key) || "[]")) {
      const o = byId.get(id);
      if (o?.name && Number.isFinite(time) && !seen.has(o.name)) seen.set(o.name, {o, time});
    }
  } catch { /* 保存が使えなくても今回の散歩では覚えておく */ }
  function remember(o) {
    if (!o.name || !o.photo || seen.has(o.name) || !byId.has(o.id)) return false;
    seen.set(o.name, {o, time:Date.now()});
    try { storage.setItem(key, JSON.stringify([...seen.values()].map(x => [x.o.id, x.time]))); }
    catch { /* 容量不足でも散歩は続ける */ }
    return true;
  }
  return { seen, remember };
}
