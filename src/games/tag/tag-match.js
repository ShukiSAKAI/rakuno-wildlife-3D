// 中継と練習の共通ルール。得点や札の位置は各参加者の自己申告に頼らない。
import { AREAS, getArea } from "./tag-areas.js";

import { TRAILS } from "./tag-trails-layout.js";
import { SAFE_RADIUS } from "./tag-npc.js";

export const AREA = AREAS.central;
export const TIMES = { prep: 3000, gather: 15000, chase: 105000 };
export const SPECIAL_AT = specialAt(TIMES);
export const POINTS = { second: 1, catch: 15, card: 3, species: 2, initial: 10 };
export const GROW_BONUS = { last: 30, escape: 60, sweep: 60 };
// 第10版から。タッチの点は、捕まえた相手が直前に逃げ続けた秒数で決める（わざと捕まって点を回す遊び方を防ぐ）。
// 鬼でいる間も1秒ごとに少し入る。逃げる1秒より低くし、わざと鬼になっても得をしないようにする。
export const CATCH_RULE = { rate: .5, min: 3, max: 30, it: .5 };
export const catchValue = streakMs => Math.min(CATCH_RULE.max, Math.max(CATCH_RULE.min, Math.floor(streakMs / 1000 * CATCH_RULE.rate)));
export const NET_SCALE = 1.6, PURSUIT_RANGE = 30, PURSUIT_BONUS = 15;
// 第10版から鬼の捕獲網を2倍に。鬼の時間が長い人は札が少なくなりやすく、それが得点の差の一番の原因だったため。
export const NET_SCALE_V10 = 2;
export const netScale = (v = 9) => v >= 10 ? NET_SCALE_V10 : NET_SCALE;

export const SWOOP_DISTANCE = 20, SWOOP_SECONDS = .45, SWOOP_WAIT = 15;
// 第10版の急襲の追尾。出した瞬間に正面の左右45°・24m以内で一番近い逃走者を選び、1回で合計40°まで向きを寄せる。
export const SWOOP_HOMING = { range: 24, cone: Math.PI / 4, turn: 40 * Math.PI / 180 };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// 隠密・保護・飛行中の人、すぐにはタッチし返せない相手は選ばない（追撃と同じ扱い）。now は秒、at はミリ秒。
export function swoopMark(oni, yaw, players, now, at) {
  let best = null, nearest = SWOOP_HOMING.range;
  for (const p of players) {
    if (p.it || p.h || p.f || p.inZone || p.safeUntil > now || at < p.shield || p.id === oni.returnLock?.id) continue;
    const dx = p.x - oni.x, dz = p.z - oni.z, d = Math.hypot(dx, dz);
    if (d > nearest || Math.abs(wrap(Math.atan2(-dx, -dz) - yaw)) > SWOOP_HOMING.cone) continue;
    best = p; nearest = d;
  }
  return best;
}
export const WOLF_DISCOUNT = 30;
export const JUMP_CARDS = [2, 5, 9];

// 追跡の時計は練習では開始からの経過時間、中継では絶対時刻。いずれもミリ秒。
export function hunterSkills(p, at, enabled) {
  const live = p.it && enabled && !p.f && !p.inZone && !(at < p.shield);
  const elapsed = at - (p.lastCatch ?? p.itSince ?? p.since ?? 0);
  return {
    wolf: p.it,
    bear: live ? elapsed >= 40000 ? 12 : elapsed >= 20000 ? 6 : 0 : 0,
    canSwoop: live,
  };
}

// 増え鬼は、鬼のほうが多くなった時点から数の優位だけで追う。
export const pursuitAvailable = (rule, hunters, total) => rule !== "grow" || hunters*2 <= total;

// now は保護と通信の時計（秒）、at はタッチの時計（ミリ秒）。
// 隠密中・保護中の人が近くにいても、加速の有無から位置が分からないようにする。
export function canPursue(oni, players, now, at) {
  if (!oni.it || oni.f || oni.inZone || at < oni.shield) return false;
  return players.some(p => !p.it && !p.f && !p.h && !p.inZone && !(p.safeUntil > now) &&
    !(at < p.shield) && p.id !== oni.returnLock?.id &&
    (p.time === undefined || now-p.time < 1) &&
    Math.hypot(p.x-oni.x,p.z-oni.z) <= PURSUIT_RANGE);
}

// 受付・入室では秒単位。試合の各段階はミリ秒単位で時計を合わせる。
export function defaultSeconds(areaId,version=8) {
  if (version>=9) return 300;
  return areaId === "campus" ? 300 : areaId === "central" ? 120 : 180;
}
export const validDuration = (seconds,version=8) => Number.isInteger(seconds) && seconds >= (version>=9 ? 300 : 60) && seconds <= 900;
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

export function pickCount(rule, count, players, version=8) {
  // 中央館の少人数戦は従来通り。大人数では通常戦は約3割、増え鬼は連鎖を見込んで少なく始める。
  const recommended=version<8 || players<=6
    ? (rule==="normal" || (rule==="grow" && players>=7) ? Math.ceil(players/4) : 1)
    : rule==="grow" ? Math.ceil(players/12) : Math.ceil(players*3/10);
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
  const caught = row.catchPoints ?? row.catches * POINTS.catch;
  const oni = row.itMs == null ? 0 : Math.floor(row.itMs / 1000 * CATCH_RULE.it);
  const points = Math.floor(row.ms / 1000) * POINTS.second + caught + oni
    + row.n * POINTS.card + row.unique * POINTS.species + (row.initial ? POINTS.initial : 0)
    + (row.prizePoints || 0) + (row.targetPoints || 0);
  return { ...row, points };
}

export const byScore = (a, b) => b.points - a.points || b.n - a.n;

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
export function arenaSlots(seed,areaId="central",version=8) {
  if (version>=9) return trailSlots(seed,areaId);
  const {spawns,places,limit,x,z}=getArea(areaId,"normal",version);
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

// 普通の札の位置は試合中に変わらない。洞察力の上限と捕獲網を含む
// 取得半径より大きい区画に分け、隣接区画にも元の札順で登録する。
export function nearbyCards(cards){
  const size=Math.ceil(3.8*2.15*NET_SCALE_V10), cells=new Map(),empty=[];
  for(const card of cards){
    if(card.special||card.prize)continue;
    const x=Math.floor(card.x/size),z=Math.floor(card.z/size);
    for(let i=x-1;i<=x+1;i++){
      if(!cells.has(i))cells.set(i,new Map());
      const column=cells.get(i);
      for(let j=z-1;j<=z+1;j++){
        if(!column.has(j))column.set(j,[]);
        column.get(j).push(card);
      }
    }
  }
  return p=>cells.get(Math.floor(p.x/size))?.get(Math.floor(p.z/size))||empty;
}
// 通常の札は足元の高さも見る。役割別の札は地面の円全体が対象。
// net は捕獲網の倍率。true は第9版までの倍率（NET_SCALE）として扱う。
export function canPick(slot, pos, insight = 1.8, net = false) {
  // 最大32人分の札を毎フレーム調べるため、東西だけで範囲外と分かる札は距離を計算しない。
  if (slot.team) return !pos.f && Math.hypot(slot.x-pos.x,slot.z-pos.z)<=SAFE_RADIUS;
  const scale=net===true ? NET_SCALE : net || 1;
  const radius=3.8*insight*(!slot.special && !slot.prize ? scale : 1);
  const dx=slot.x-pos.x;
  return Math.abs(dx)<=radius && !pos.f && Math.abs(slot.y-pos.y)<=4.5 && Math.hypot(dx,slot.z-pos.z)<=radius;
}

// 先頭の2人は出会える距離から。大人数では小さな集団を別々の地区に置く。
export function drawStarts(seed,areaId,total) {
  const area=getArea(areaId);
  const rand=randomSource(seed ^ 0x73c42);
  const pool=shuffle(TRAILS[areaId]?.starts.map(([x,y,z,yaw])=>({x,y,z,yaw})) || [...area.spawns],rand);
  const starts=[];
  for(let i=0;i<total;i++) {
    const group=i%4;
    const d=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
    let best=Infinity, index=0;
    for (const [k,p] of pool.entries()) {
      const spacing=starts.reduce((min,q)=>Math.min(min,d(p,q)),Infinity);
      const offset=group ? Math.abs(d(p,starts[i-group])-115) : 0;
      const cost=offset+Math.max(0, (group ? 72 : 280)-spacing)*4;
      if (cost<best) {best=cost;index=k;}
      if (!cost) break;
    }
    starts.push(pool.splice(index,1)[0]);
  }
  return shuffle(starts,rand);
}

// 同じ乱数で、写真を持たない中継でも3種の札番号を再現できるようにする。
function trailSlots(seed,id) {
  const rand=randomSource(seed ^ 0x491da);
  const places=[...getArea(id).places,...(TRAILS[id]?.extra || [])];
  const slots=shuffle(places,rand).map(([x,y,z,ground=1],slot)=>({x,y,z,ground,slot}));
  const pool=slots.filter(c=>c.ground);
  // 各地に3種をひと組ずつ置く。隣り合う札だけで完成しないようにする。
  const anchors=[];
  for (let i=0;i<6;i++) {
    const center=pool.find(c=>anchors.every(p=>Math.hypot(c.x-p.x,c.z-p.z)>(id==="campus"?260:65))) || pool[0];
    anchors.push(center);
    for (const target of shuffle([1,2,3],rand)) {
      let best=Infinity,index=0;
      pool.forEach((c,j)=>{
        const cost=Math.abs(Math.hypot(c.x-center.x,c.z-center.z)-(id==="campus"?70:40));
        if (cost<best) {best=cost;index=j;}
      });
      const c=pool.splice(index,1)[0];
      c.species=-target;
      c.target=target;
    }
  }
  const ordinary=slots.filter(p=>!p.target),pairs=Math.floor(ordinary.length/5);
  ordinary.forEach((c,i)=>{c.species=i<pairs ? i : i-pairs;});
  return slots;
}
