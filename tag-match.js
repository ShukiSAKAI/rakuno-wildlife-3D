// 中継と練習の共通ルール。得点や札の位置は各参加者の自己申告に頼らない。
import { PLACES, SPAWNS } from "./tag-layout.js";

export const AREA = { x: -435, z: 108, radius: 145 };
export const TIMES = { prep: 3000, gather: 15000, chase: 105000 };
export const SPECIAL_AT = TIMES.prep + TIMES.gather + TIMES.chase - 60000;
export const POINTS = { second: 1, catch: 15, card: 3, species: 2, initial: 10 };

export function pickCount(rule, count, players) {
  return Math.min(Math.max(0, players-1), count || (rule === "normal" && players >= 5 ? 2 : 1));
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
    + row.n * POINTS.card + row.unique * POINTS.species + (row.initial ? POINTS.initial : 0);
  return { ...row, points };
}

export function rankRows(rows, rule, reason) {
  const grow = rule === "grow";
  const decided = reason === "time" || reason === "caught";
  const last = Math.max(...rows.map(r => r.ms));
  const hasInitial = rows.some(r => r.initial);
  const won = r => reason === "time" ? !r.it : (hasInitial ? r.initial : r.ms === last);
  const byScore = (a, b) => b.points - a.points || b.n - a.n;
  const compare = (a, b) => grow ? Number(won(b))-Number(won(a)) || b.ms-a.ms || byScore(a,b) : byScore(a,b);
  const sorted = [...rows].sort(compare);
  let rank = 1;
  return sorted.map((row,i) => {
    const winner = decided && (grow ? won(row) : !byScore(row,sorted[0]));
    if (i && !winner && compare(row,sorted[i-1])) rank = i+1;
    return { ...row, rank: decided ? rank : 0, winner };
  });
}

// 先頭6枚はスタート地点の前。中央付近の平地から特別な札の場所を1つ取り分ける。
// species は試合内の分類番号。重複する分類の置き方だけを中継と共有し、
// 生き物の名前や写真は端末側にある学内の観察データから選ぶ。
export function arenaSlots(seed) {
  const rand = randomSource(seed);
  const start = SPAWNS.map(([x,z,yaw],i) => [x-9*Math.sin(yaw),PLACES[i][1],z-9*Math.cos(yaw)]);
  const rest = shuffle(PLACES.slice(6),rand);
  const index = rest.findIndex(([x,,z,open]) => open && Math.hypot(x-AREA.x,z-AREA.z) < 64);
  const [special] = rest.splice(index,1);
  const slots = [...start,...rest,special];
  const pairs = Math.floor(slots.length/5);
  const types = shuffle(slots.map((_,i) => i < pairs ? i : i-pairs),rand);
  return slots.map(([x,y,z],i) => ({x,y,z,species:types[i]}));
}

// 最大の洞察力は1.8倍。札に触れたときの足元を使い、別の階の札は拾えない。
export function canPick(slot, pos, insight = 1.8) {
  return Math.abs(slot.y-pos.y) <= 4.5 && Math.hypot(slot.x-pos.x,slot.z-pos.z) <= 3.8*insight;
}
