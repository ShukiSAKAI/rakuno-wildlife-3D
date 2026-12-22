// 生き物収集鬼ごっこ。個人の野帳とは別に、毎試合まっさらな状態で始める。
import { PRIZE } from "./tag-prize.js";
import { hiddenRecord } from "./tag-review.js";
import { JUMP_CARDS, AREA, TIMES, arenaSlots, randomSource, shuffle } from "./tag-match.js";
import { getArea } from "./tag-areas.js";
export { AREA, TIMES, randomSource };
export const SKILLS = {
  speed: "走力", jump: "大ジャンプ", accel: "加速", stamina: "持久力",
  air: "空中制御", recovery: "回復力", web: "糸の力", stealth: "隠密性",
  sense: "気配察知", insight: "洞察力",
};
const pairs = {
  Mammalia: ["speed", "stamina"], Reptilia: ["accel", "stealth"],
  Aves: ["air", "sense"], Arachnida: ["web", "sense"],
  Amphibia: ["jump", "recovery"], Fungi: ["recovery", "insight"],
  Mollusca: ["stealth", "stamina"], Actinopterygii: ["accel", "air"],
};
const featured = {
  エゾリス: "speed", トノサマバッタ: "jump", トビ: "air", シラカンバ: "insight",
};
export function traits(record) {
  const group = record.iconic;
  if (Object.hasOwn(featured, record.name)) return [featured[record.name], featured[record.name]];
  if (group === "Insecta") {
    if (/バッタ|コオロギ|キリギリス/.test(record.name)) return ["jump", "accel"];
    if (/チョウ|トンボ/.test(record.name)) return ["air", "accel"];
    return [["jump", "web"], ["accel", "jump"], ["stealth", "speed"], ["web", "sense"]][record.id % 4];
  }
  if (group === "Plantae") return [["stamina", "recovery"], ["insight", "stealth"],
    ["recovery", "stamina"], ["insight", "speed"]][record.id % 4];
  return pairs[group] || ["insight", "sense"];
}

export function newRun(duration) {
  const scale=duration ? Math.sqrt(Math.max(300,duration)/300) : 1;
  const jumpCards=duration ? [5,14,30].map(n=>Math.round(n*scale)) : JUMP_CARDS;
  const stats = Object.fromEntries(Object.keys(SKILLS).map(id => [id, 1]));
  let wingCards = 0;
  const points = Object.fromEntries(Object.keys(SKILLS).map(id => [id, 0]));
  const taken = new Set(), species = new Set();
  const timers = { hide: 0, sense: 0, hideReady: 0, senseReady: 0, wind: 0, refill: 0 };
  return {
    stats, taken, timers, species, jumpCards, cap:duration ? 2.15 : 1.8,
    get wingCards() { return wingCards; },
    get jumps() {
      const i = jumpCards.findIndex(n => wingCards < n);
      return 1 + (i < 0 ? JUMP_CARDS.length : i);
    },
    collect(record, special = false) {
      if (!record || taken.has(record.id)) return null;
      taken.add(record.id);
      if (record.iconic === "Aves" || record.iconic === "Insecta") wingCards++;
      species.add(speciesOf(record));
      const gains = traits(record);
      // 特別な札は得点と観察数では1枚。得意な能力の伸びだけを4枚分にする。
      for (const id of gains) points[id] += special ? 4 : 1;
      for (const id in stats) {
        // どの札でも少しずつ成長する。序盤ほど一枚の効果を大きくする。
        const value = points[id] + taken.size * .09;
        stats[id] = duration ? 1 + 1.15 * value / (value + 9*scale) : 1 + .8 * value / (value + 6);
      }
      return [...new Set(gains)].map(id => SKILLS[id]).join("・");
    },
    reward(effect, now, limits=PRIZE) {
      if (effect==="rally") {
        timers.refill++;
        timers.wind=Math.max(timers.wind,now+limits.wind);
        timers.senseReady=timers.sense=Math.max(timers.sense,now+limits.sense);
        return;
      }
      if (effect==="wind") timers.wind=now+limits.wind;
      // 発動中に手動で上書きして残り時間を短くしない。終了直後から通常の察知を使える。
      if (effect==="sense") timers.senseReady=timers.sense=now+limits.sense;
    },
    use(key, now) {
      if (key !== "hide" && key !== "sense") return false;
      if (timers[key + "Ready"] > now) return false;
      const hide = key === "hide", skill = hide ? stats.stealth : stats.sense;
      timers[key] = now + (hide ? 3.2 : 5) * skill;
      timers[key + "Ready"] = timers[key] + (hide ? 14 : 10) / stats.recovery;
      return true;
    },
    summary() {
      return Object.entries(SKILLS).map(([id, label]) => ({ label, value: "+" + Math.round((stats[id] - 1) * 100) + "%" }));
    },
  };
}

export function speciesOf(record) {
  return record.taxonId ?? JSON.stringify([record.iconic || record.group,record.sci || record.name]);
}

// 日々入れ替わる観察記録を、同じ分類の札が同じ場所にくるように割り当てる。
// 写真を見比べられるよう、複数の記録がある分類から先に2枚ずつ確保する。
export function makeField({ seed, records, groundAt, avoid = [], areaId, v=8 }) {
  const area = areaId===undefined ? AREA : getArea(areaId);
  const spawns = area.spawns.map(p=>areaId===undefined ? {...p,y:groundAt(p.x,p.z)} : {...p});
  const slots = arenaSlots(seed,areaId,v);
  const rand = randomSource(seed ^ 0x39ae1);
  const pool = records.filter(o => o.photo && o.name && o.name !== "不明" && Number.isInteger(o.id)
    && !hiddenRecord(o)).sort((a,b)=>a.id-b.id);
  const near = o => Math.hypot(o.x - area.x, o.z - area.z) <= area.radius;
  const groups = new Map(), seen = new Set();
  for (const r of shuffle(pool.filter(near),rand).concat(shuffle(pool.filter(o=>!near(o)),rand))) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const id = speciesOf(r);
    if (!groups.has(id)) groups.set(id,[]);
    groups.get(id).push(r);
  }
  const required = new Map();
  for (const s of slots) required.set(s.species,(required.get(s.species)||0)+1);
  const available = [...groups.values()];
  const assigned = new Map();
  if (v>=9) {
    // 対戦中は各端末の非表示設定にかかわらず、同じ種を同じ位置に割り当てる。
    // 属や綱だけが分かる記録は出題しない。亜種まで分かる場合はその名前を使う。
    const choices=shuffle(available.filter(g=>g.length>=6 && g[0].taxonId &&
      /^[A-Z][a-z-]+ [a-z-]+(?: [a-z-]+)?$/.test(g[0].sci)),rand);
    for (const id of [-1,-2,-3]) {
      const at=choices.findIndex(g=>![...assigned.values()].some(other=>other[0].iconic===g[0].iconic));
      const group=choices.splice(Math.max(0,at),1)[0];
      if (!group) return {cards:[],spawns,complete:false};
      assigned.set(id,group);
    }
  }
  const targets=new Set(assigned.values());
  const pairs=available.filter(g=>g.length>=2 && !targets.has(g));
  for (const [id,n] of required) if (n===2 && pairs.length) assigned.set(id,pairs.shift());
  const used = new Set(assigned.values());
  const rest = available.filter(g=>!used.has(g));
  for (const id of required.keys()) if (!assigned.has(id)) assigned.set(id,rest.shift());
  const cards = [];
  for (const [slot,pos] of slots.entries()) {
    const record = assigned.get(pos.species)?.shift();
    if (!record) continue;
    cards.push({...pos,slot,record,special:v<9 && slot===slots.length-1,masked:avoid.includes(record.group ?? record.iconic)});
  }
  return {spawns,cards,complete:cards.length===slots.length};
}

export function roundClock(elapsed, times = TIMES) {
  const {prep,gather,chase} = times;
  const phase = elapsed < prep ? "prep" : elapsed < prep + gather ? "gather" : "chase";
  const end = prep + (phase !== "prep" ? gather : 0) + (phase === "chase" ? chase : 0);
  return {phase,seconds:Math.max(0,Math.ceil((end-elapsed)/1000)),over:elapsed>=prep+gather+chase};
}

export function direction(dx, dz, yaw) {
  const i = Math.round((Math.atan2(-dx, -dz) - yaw) * 4 / Math.PI);
  return ["前", "左前", "左", "左後ろ", "後ろ", "右後ろ", "右", "右前"][(i % 8 + 8) % 8];
}

export function boundaryHint(area, me, blockedAt) {
  const dx=area.x-me.x, dz=area.z-me.z, distance=Math.hypot(dx,dz);
  if (distance<=area.radius-6) return "";
  // 中心方向がすぐ校舎の壁なら、行き止まりに誘導しない。屋上では足元の高さで判定する。
  for (let step=1;step<=3;step++) {
    if (blockedAt(me.x+dx*step/distance,me.z+dz*step/distance,me.y))
      return "外周です　壁沿いに進もう";
  }
  return "外周です　"+direction(dx,dz,me.yaw)+"へ戻ろう";
}

// 近くの相手は隠密でも見える。姿、地図、方角表示、練習相手の判断をそろえる。
export const canSpot = (hidden,d,sense=false,skill=1) => !hidden || d <= (sense ? 18*skill : 4);
export const radarRange = (sense,skill,flying=false) => (sense ? (flying ? 280 : 115) : 26)*skill;

// 表示名を設定していない友達同士でも、誰が鬼か分かるようにする。
export function playerNames(players) {
  return players.map((p, i) => players.some(q => q.id !== p.id && q.name === p.name)
    ? { ...p, name: p.name + " " + (i+1) } : p);
}

// 練習も対戦も、同じ距離と高度でタッチする。
export function touching(a,b) {
  return Math.hypot(a.x-b.x,a.z-b.z) <= 2.8 && Math.abs(a.y-b.y) <= 2.5;
}
