// 中継と練習の共通ルール。得点や札の位置は各参加者の自己申告に頼らない。
import { AREAS, getArea } from "./tag-areas.js";

export const AREA = AREAS.central;
export const TIMES = { prep: 3000, gather: 15000, chase: 105000 };
export const SPECIAL_AT = specialAt(TIMES);
export const POINTS = { second: 1, catch: 15, card: 3, species: 2, initial: 10 };
export const GROW_BONUS = { last: 30, escape: 60, sweep: 60 };

// 受付・入室では秒単位。試合の各段階はミリ秒単位で時計を合わせる。
export function defaultSeconds(areaId) {
  return areaId === "campus" ? 300 : areaId === "central" ? 120 : 180;
}
export const validDuration = seconds => Number.isInteger(seconds) && seconds >= 60 && seconds <= 900;
export function matchTimes(rule, areaId, duration = defaultSeconds(areaId)) {
  if (!validDuration(duration)) throw new RangeError("試合時間は60〜900秒です");
  const gather = rule === "hunt" ? duration * 1000 : TIMES.gather;
  return { prep: TIMES.prep, gather, chase: duration * 1000 - gather, duration };
}
export function specialAt({prep, gather, chase}) {
  const length = gather + chase;
  return prep + Math.max(length / 2, length - 60000);
}

// 今捕まえた人との間だけ、時間と距離の両方を確かめる。距離は一度離れればよい。
export function returnLock(id, at) {
  return { id, until: at + 6000, separated: false };
}
export function updateReturnLock(p, distance, at) {
  const lock = p.returnLock;
  if (distance >= 8) lock.separated = true;
  if (lock.separated && at >= lock.until) p.returnLock = null;
}

export function pickCount(rule, count, players) {
  // 少人数の増え鬼は一度捕まると決着が早い。広い会場の7人以上は通常戦と同じ。
  const recommended=rule==="normal" || (rule==="grow" && players>=7) ? Math.ceil(players/4) : 1;
  return Math.min(Math.max(0, players-1), count || recommended);
}

export function randomSource(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
}

export function shuffle(items, rand) {
  for (let i = items.length - 1; i > 0; --i) {
    const j = Math.floor(rand() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function chooseOni(players, number, random = Math.random) {
  const yes = [], rest = [];
  for (const p of players) (p.want ? yes : rest).push(p.id);
  return shuffle(yes, random).concat(shuffle(rest, random)).slice(0, number);
}

export function scoreRow(row) {
  const points = Math.floor(row.ms / 1000) * POINTS.second + row.catches * POINTS.catch
    + row.n * POINTS.card + row.unique * POINTS.species + (row.initial ? POINTS.initial : 0)
    + (row.prizePoints || 0);
  return { ...row, points };
}

export function rankRows(rows, rule, reason) {
  const decided = reason === "time" || reason === "caught";
  // 最初の鬼の逃走時間も0。開始直後に全員が捕まった場合でも二重に足さない。
  const last = Math.max(...rows.filter(r=>!r.initial).map(r=>r.ms));
  const sorted = rows.map(row => {
    if (rule !== "grow" || !decided) return row;
    let bonus = 0;
    if (reason === "time") {
      if (!row.it) bonus = GROW_BONUS.escape;
    } else if (row.initial) bonus = GROW_BONUS.sweep;
    else if (row.ms === last) bonus = GROW_BONUS.last;
    return { ...row, points: row.points + bonus };
  });
  const byScore = (a, b) => b.points - a.points || b.n - a.n;
  sorted.sort(byScore);
  let rank = 1;
  return sorted.map((row,i) => {
    const winner = decided && !byScore(row,sorted[0]);
    if (i && byScore(row,sorted[i-1])) rank = i+1;
    return { ...row, rank: decided ? rank : 0, winner };
  });
}

// 先頭は全員の出発地点の前。集合場所の近くの平地から特別な札の場所を1つ取り分ける。
// species は試合内の分類番号。重複する分類の置き方だけを中継と共有し、
// 生き物の名前や写真は端末側にある学内の観察データから選ぶ。
export function arenaSlots(seed,areaId="central") {
  const {spawns,places,limit,x,z}=getArea(areaId);
  const rand = randomSource(seed);
  const start = spawns.map(({x,z,yaw},i) => [x-9*Math.sin(yaw),places[i][1],z-9*Math.cos(yaw)]);
  const rest = shuffle(places.slice(limit),rand);
  const cx=areaId==="central"?x:spawns.reduce((sum,p)=>sum+p.x,0)/limit;
  const cz=areaId==="central"?z:spawns.reduce((sum,p)=>sum+p.z,0)/limit;
  const index = rest.findIndex(([x,,z,open=1]) => open && Math.hypot(x-cx,z-cz) < 64);
  const [special] = rest.splice(index,1);
  const slots = [...start,...rest,special];
  const pairs = Math.floor(slots.length/5);
  const types = shuffle(slots.map((_,i) => i < pairs ? i : i-pairs),rand);
  return slots.map(([x,y,z],i) => ({x,y,z,species:types[i]}));
}

// 最大の洞察力は1.8倍。札に触れたときの足元を使い、別の階の札は拾えない。
export function canPick(slot, pos, insight = 1.8) {
  return !pos.f && Math.abs(slot.y-pos.y) <= 4.5 && Math.hypot(slot.x-pos.x,slot.z-pos.z) <= 3.8*insight;
}
