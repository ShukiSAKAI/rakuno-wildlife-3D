// 生き物収集鬼ごっこ。個人の野帳とは別に、毎試合まっさらな状態で始める。
export const AREA = { x: -435, z: 108, radius: 145 };
export const TIMES = { prep: 3000, gather: 15000, chase: 105000 };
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

export function newRun() {
  const stats = Object.fromEntries(Object.keys(SKILLS).map(id => [id, 1]));
  const points = Object.fromEntries(Object.keys(SKILLS).map(id => [id, 0]));
  const taken = new Set();
  const timers = { hide: 0, sense: 0, hideReady: 0, senseReady: 0 };
  return {
    stats, taken, timers,
    collect(record) {
      if (!record || taken.has(record.id)) return null;
      taken.add(record.id);
      const gains = traits(record);
      for (const id of gains) points[id]++;
      for (const id in stats) {
        // どの札でも少しずつ成長する。序盤ほど一枚の効果を大きくする。
        const value = points[id] + taken.size * .09;
        stats[id] = 1 + .8 * value / (value + 6);
      }
      return [...new Set(gains)].map(id => SKILLS[id]).join("・");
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

// 部屋ごとの並び順を同じにする。札は実際の観察記録を使った試合用品で、地図の観察地点とは別。
export function randomSource(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
}
function shuffle(items, rand) {
  for (let i = items.length - 1; i > 0; --i) {
    const j = Math.floor(rand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
export function makeField({ seed, records, groundAt, blockedAt, avoid = [] }) {
  const rand = randomSource(seed);
  const open = (x, z) => {
    const y = groundAt(x, z);
    return [[0,0],[1,0],[-1,0],[0,1],[0,-1]].every(([dx,dz]) => !blockedAt(x+dx,z+dz,y));
  };
  const places = [];
  const spawns = [];
  // 最初の札を越えても走れ、カメラが背後の壁に当たらない場所から出発する。
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3 + .28;
    for (let k = 0; k < 160; k++) {
      const a = angle + Math.sin(k * 2.4) * .36, r = 48 + (k % 80) * .95;
      const x = AREA.x + Math.sin(a) * r, z = AREA.z + Math.cos(a) * r;
      const fx = x - Math.sin(a) * 9, fz = z - Math.cos(a) * 9;
      if (!open(x,z) || !open(fx,fz)) continue;
      let clear = true;
      for (let d = -6; d <= (k < 80 ? 26 : 10); d += 2) {
        if (!open(x-Math.sin(a)*d,z-Math.cos(a)*d)) { clear = false; break; }
      }
      if (!clear) continue;
      spawns.push({x,z,y:groundAt(x,z),yaw:a});
      places.push({x:fx,z:fz,y:groundAt(fx,fz)});
      break;
    }
  }
  // 建物の上も使う。屋上から飛び移る動機を作る。
  for (let dz = -128; dz <= 128; dz += 16) for (let dx = -128; dx <= 128; dx += 16) {
    const x = AREA.x + dx + rand()*8-4, z = AREA.z + dz + rand()*8-4;
    if (Math.hypot(x-AREA.x,z-AREA.z) > AREA.radius-5 || places.some(p=>Math.hypot(x-p.x,z-p.z)<9)) continue;
    const y = groundAt(x,z,Infinity);
    if (open(x,z) || y > groundAt(x,z)+2) places.push({x,z,y});
  }
  const pool = records.filter(o => o.photo && o.name && !o.obscured && Number.isInteger(o.id) &&
    o.name !== "不明").sort((a,b)=>a.id-b.id);
  const near = o => Math.hypot(o.x - AREA.x, o.z - AREA.z) <= AREA.radius;
  const deck = shuffle(pool.filter(near),rand).concat(shuffle(pool.filter(o=>!near(o)),rand));
  // 表示設定が違う人も同じ位置で同じ能力を得る。苦手な分類の名前と絵は伏せる。
  const cards = places.slice(0,6).concat(shuffle(places.slice(6),rand)).slice(0,deck.length)
    .map((p,i)=>({...p,record:deck[i],masked:avoid.includes(deck[i].group ?? deck[i].iconic)}));
  return { spawns, cards };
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

// 表示名を設定していない友達同士でも、誰が鬼か分かるようにする。
export function playerNames(players) {
  return players.map((p, i) => players.some(q => q.id !== p.id && q.name === p.name)
    ? { ...p, name: p.name + " " + (i+1) } : p);
}

// 練習も対戦も、同じ距離と高度でタッチする。
export function touching(a,b) {
  return Math.hypot(a.x-b.x,a.z-b.z) <= 2.8 && Math.abs(a.y-b.y) <= 2.5;
}
