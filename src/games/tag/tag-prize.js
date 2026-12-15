// 端末と中継で同じ順序を再現する。時刻は出発前のカウントを除いたミリ秒。
import { getArea } from "./tag-areas.js";
import { defaultSeconds, randomSource, shuffle } from "./tag-match.js";
import { FLIGHT_SPEED, FLIGHT_SECONDS } from "./tag-flight.js";

export const PRIZE = { count:5, range:80, wind:15, sense:18 };
export const OLD_PRIZE = { count:3, range:60, wind:10, sense:12 };
const FIRST = 5000, INTERVAL = 45000, NOTICE = 15000, MIN_OPEN = 10000;
const RANGE = FLIGHT_SPEED * FLIGHT_SECONDS;

// 初回は全員の出発地点、次からは直前の札からワシで届く範囲を優先する。
// 候補の少ない場所では、希望の距離からのずれが一番小さい地点を選ぶ。
function nextSpot(pool, origins) {
  let index = 0, best = Infinity;
  for (let i=0; i<pool.length; i++) {
    let gap = 0;
    for (const p of origins) {
      const d = Math.hypot(pool[i].x-p.x,pool[i].z-p.z);
      gap = Math.max(gap, 180-d, d-RANGE);
    }
    if (gap<best) { best=gap; index=i; }
    if (!gap) break;
  }
  return {card:pool.splice(index,1)[0],gap:best};
}

export function planPrizes({areaId,rule,seed,v,duration=defaultSeconds(areaId),cards}) {
  if (areaId!=="campus") return [];
  const hunt = rule==="hunt";
  const {spawns} = getArea(areaId,rule,v);
  // 鬼ごっこでは出発直後の札と、旧ルールの特別な札を抽選から除く。
  if (!hunt) {
    cards.forEach((card,i)=>{ card.slot=i; });
    if (cards.length) cards.at(-1).special=true;
  }
  // 写真の表示設定や端末ごとの読み込み状況を抽選に使わない。
  const eligible = hunt ? cards.filter(c=>c.active && c.value>=6) : cards.slice(spawns.length,-1);
  const random = randomSource(seed ^ 0x64a93), end = duration*1000;
  let plan = [], best = Infinity;
  // 途中にワシで届かない区間があれば、順番を引き直して移動しやすい方を残す。
  for (let attempt=0; attempt<5 && best>0; attempt++) {
    const pool = shuffle([...eligible],random), route = [];
    let origins = spawns, total = 0;
    for (let start=FIRST; pool.length && start+NOTICE+MIN_OPEN<=end; start+=INTERVAL) {
      const {card,gap} = nextSpot(pool,origins);
      route.push({card,start,unlock:start+NOTICE,end:Math.min(start+INTERVAL,end)});
      total+=gap;
      origins=[card];
    }
    if (total<best) { plan=route; best=total; }
  }
  for (const {card} of plan) card.prize = hunt ? 12 : 30;
  return plan;
}

export function prizeNow(plan,ms) {
  const event = plan[Math.floor((ms-FIRST)/INTERVAL)];
  if (!event || ms>=event.end || event.card.claimed) return null;
  const open = ms>=event.unlock;
  return {card:event.card,open,seconds:Math.ceil(((open ? event.end : event.unlock)-ms)/1000)};
}

// 効果だけを抽選し、札の取得処理は通常と共通にする。観察地点は動かさない。
export function drawReward(cards,card,position,canDraw,random=Math.random,limits=PRIZE) {
  const roll = random();
  if (roll<1/3) {
    const d2 = c => (c.x-position.x)**2+(c.z-position.z)**2;
    const extra = cards.filter(c=>c!==card && !c.prize && !c.special &&
      Math.abs(c.y-position.y)<=4.5 && d2(c)<=limits.range**2 && canDraw(c))
      .sort((a,b)=>d2(a)-d2(b)).slice(0,limits.count).map(c=>c.slot);
    if (extra.length) return {effect:"magnet",extra};
    return {effect:random()<.5 ? "wind" : "sense",extra:[]};
  }
  return {effect:roll<2/3 ? "wind" : "sense",extra:[]};
}
