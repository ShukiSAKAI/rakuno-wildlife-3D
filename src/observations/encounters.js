import {writeProgress} from "../progress/write.js";
import { hiddenRecord } from "../games/tag/tag-review.js";

// 初めて自分で開いた写真だけを保存する。依頼の進行や野帳とは別に扱う。
export function encounters(storage, records) {
  const key = "walkEncounters1";
  const byId = new Map();
  for (const o of records) {
    if (o.name && o.photo && !hiddenRecord(o)) byId.set(o.id,o);
  }
  const seen = new Map();
  try {
    for (const entry of JSON.parse(storage.getItem(key) || "[]")) {
      if (!Array.isArray(entry)) continue;
      const [id,time] = entry;
      const o = byId.get(id);
      if (o && Number.isFinite(time) && time >= 0 && time <= 8.64e15 && !seen.has(o.name)) seen.set(o.name, {o, time});
    }
  } catch { /* 保存が使えなくても今回の散歩では覚えておく */ }
  function remember(o) {
    if (!o.name || !o.photo || hiddenRecord(o) || seen.has(o.name) || byId.get(o.id)?.name !== o.name) return false;
    seen.set(o.name, {o, time:Date.now()});
    writeProgress({[key]:JSON.stringify([...seen.values()].map(x => [x.o.id,x.time]))},storage);

    return true;
  }
  return { seen, remember };
}
