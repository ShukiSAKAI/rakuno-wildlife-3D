// 端末と中継で同じ順序を再現する。時刻は出発前のカウントを除いたミリ秒。
import { getArea } from "./tag-areas.js";
import { defaultSeconds, drawStarts, randomSource, shuffle } from "./tag-match.js";
import { FLIGHT_SPEED, FLIGHT_SECONDS } from "./tag-flight.js";
import { SAFE_RADIUS } from "./tag-npc.js";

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

export function planPrizes({areaId,rule,seed,v,duration=defaultSeconds(areaId,v),cards,players}) {
  if (v>=9 && rule!=="hunt") return trailPlan(areaId,seed,duration,cards,players.length);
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

export const RALLY = {count:7,range:110,wind:18,sense:20,points:60};
export const SET_REWARD = {wind:28,sense:28,points:80};
const WAVE=30000, ALERT=10000;

// 同時に出る札を離し、金札に入ったまま朱札を拾えないようにする。
function trailPlan(id,seed,duration,cards,total) {
  const campus=id==="campus";
  const gold=campus ? Math.min(4,2+Math.floor(total/12)) : id!=="central" && total>=8 ? 2 : 1;
  const red=campus ? Math.min(3,1+Math.floor(total/12)) : 1;
  // 会場の端からも円に入れるよう、円の外に少し走れる余白を残す。
  const area=getArea(id);
  const pool=shuffle(cards.filter(c=>c.ground && !c.target &&
    Math.hypot(c.x-area.x,c.z-area.z)<=area.radius-SAFE_RADIUS-2),randomSource(seed ^ 0x7657));
  const plan=[],starts=drawStarts(seed,id,total);
  let previous=[];
  const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  for(let start=FIRST;start+ALERT+5000<=duration*1000;start+=WAVE) {
    const wave=[];
    for(let i=0;i<gold+red;i++) {
      const peers=i<gold ? wave : wave.slice(gold);
      // 最初は出発集団のうちまだカバーしていない場所を優先。
      // 次からは同じ色の前回の地点からワシで届き、別の地区に移れる場所を選ぶ。
      const origin=previous[i] || (peers.length ? starts.reduce((best,p)=>{
        const gap=Math.min(...peers.map(q=>dist(q,p)));
        return gap>best.gap ? {gap,p} : best;
      },{gap:-1}).p : starts[0]);
      let index=-1,best=Infinity;
      for (let j=0;j<pool.length;j++) {
        const c=pool[j];
        const gap=wave.reduce((d,q)=>Math.min(d,dist(c,q)),Infinity);
        if (gap<55) continue;
        const d=dist(c,origin);
        const far=previous.length ? RANGE : 210;
        const cost=Math.max(0, Math.min(140,area.radius*.5)-d,d-far)*2+
          Math.max(0,Math.min(area.radius*.68,380)-gap);
        if (cost<best) {index=j;best=cost;}
        if (!cost) break;
      }
      if(index<0) break;
      const card=pool.splice(index,1)[0];
      card.team=i<gold ? "gold" : "red";
      card.prize=RALLY.points;
      wave.push(card);
      plan.push({card,start,unlock:start+ALERT,end:Math.min(start+WAVE,duration*1000)});
    }
    previous=wave;
  }
  return plan;
}

export function activePrizes(plan,ms) {
  const live=[];
  for(const event of plan) {
    if (event.start>ms) break;
    if (event.end<=ms || event.card.claimed) continue;
    const open=ms>=event.unlock;
    live.push({card:event.card,open,start:event.start,seconds:Math.ceil(((open?event.end:event.unlock)-ms)/1000)});
  }
  return live;
}

export function nearestPrize(live,p) {
  let best=Infinity,result=null;
  for (const f of live) {
    const c=f.card;
    if (c.claimed || (c.team==="red")!==p.it) continue;
    const distance=(p.x-c.x)**2+(p.z-c.z)**2;
    if (distance<best) {best=distance;result=f;}
  }
  return result;
}

export function rallyReward(cards,card,pos,canDraw,count=RALLY.count) {
  const d=c=>(c.x-pos.x)**2+(c.z-pos.z)**2;
  const extra=cards.filter(c=>!c.prize && !c.target && !c.special && Math.abs(c.y-pos.y)<=4.5 &&
    d(c)<=RALLY.range**2 && canDraw(c)).sort((a,b)=>d(a)-d(b)).slice(0,count).map(c=>c.slot);
  return {effect:"rally",extra};
}

// 第10版から。解禁の瞬間に円の中にいた同じ陣営の人で、点と引き寄せる札を分ける。
// 集まるほど1人の取り分が減るので、1か所に集まって待つ得が小さくなる。
export const SHARE_MIN=10;
export const shareOf=(prize,n)=>n<=1 ? prize : Math.max(SHARE_MIN,Math.floor(prize/n));
export function splitPrize(cards,card,winners,canDrawFor) {
  const n=Math.max(1,winners.length), points=shareOf(card.prize,n), count=Math.ceil(RALLY.count/n);
  // 追い風と察知の秒数も人数で割る。分けた全員が満額の効果を受けると、集まった側だけが速くなる。
  const limits={...RALLY,wind:RALLY.wind/n,sense:RALLY.sense/n};
  return winners.map(p=>({p,points,limits,...rallyReward(cards,card,p,canDrawFor(p),count)}));
}

// 3種は1試合につき一度だけ。中継は個人の写真データを必要としない。
export function markTarget(p,card,now) {
  if (!card.target || p.targetPoints) return false;
  (p.targets ??= new Set()).add(card.target);
  if (p.targets.size!==3) return false;
  p.targetPoints=SET_REWARD.points;
  p.run?.reward("rally",now,SET_REWARD);
  return true;
}
