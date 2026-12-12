// 中継、練習、対戦画面で、同じ種と取得順から同じ札と得点を再現する。
import { randomSource, shuffle } from "./tag-match.js";
import { SPAWNS } from "./tag-layout.js";
import { HEIGHTS, LINEAGE, RECORDS } from "./hunt-layout.js";

export const HUNT_AREA = { x:0, z:0, radius:1500 };
export const HUNT_TIMES = { prep:3000, gather:120000, chase:0 };
const groups = ["Aves","Insecta","Plantae"];
const distance2 = (a,b) => (a.x-b.x)**2+(a.z-b.z)**2;

export function huntValue(card) {
  return card.index<0 ? 0 : 2+(card.remote ? 4 : 0)+(card.topic ? 4 : 0);
}

// 候補になるのは、最初から100m以上離れた3地点にある分類だけ。
function chooseTopic(cards,index,random) {
  const locations = new Map();
  for (const c of cards) {
    if (!c.active || c.index!==index) continue;
    for (const name of c.lineage) {
      if (!locations.has(name)) locations.set(name,[]);
      const points = locations.get(name);
      if (points.length<3 && points.every(p=>distance2(p,c)>=100**2)) points.push(c);
    }
  }
  const candidates = [...locations].filter(([,points])=>points.length===3);
  return candidates[Math.floor(random()*candidates.length)]?.[0] ?? "";
}

export function makeHunt(seed) {
  const random = randomSource(seed);
  const spawns = SPAWNS.map(([x,z,yaw],i)=>({x,y:HEIGHTS[i],z,yaw}));
  const cards = [], count = new Map();
  // 初期位置では拾えない距離を確保する。補充分もまとめて間引き、同じ場所での連続取得を防ぐ。
  for (const [id,x,y,z,iconic,taxonId,remote] of shuffle([...RECORDS],random)) {
    const pos = {x,z};
    if (spawns.some(p=>distance2(p,pos)<7**2) || cards.some(p=>distance2(p,pos)<20**2)) continue;
    const n = (count.get(iconic) || 0)+1;
    count.set(iconic,n);
    // 各分類の3枚に1枚を補充用に残す。
    cards.push({slot:cards.length,id,x,y,z,iconic,taxonId,index:groups.indexOf(iconic),
      active:n%3!==0,remote:!!remote,lineage:LINEAGE[taxonId] || []});
  }
  const topics = groups.map((_,i)=>chooseTopic(cards,i,random));
  for (const c of cards) {
    c.topic = c.index>=0 && c.lineage.includes(topics[c.index]);
    c.value = huntValue(c);
  }
  return {spawns,topics,cards};
}

export function newHuntScore() {
  return {points:0,sets:0,n:0,slots:[0,0,0]};
}

export function takeHunt(field,score,slot) {
  if (!Number.isInteger(slot)) return null;
  const card = field.cards[slot];
  if (!card?.active) return null;
  card.active=false;
  card.taken=true;
  const next = field.cards.find(c=>!c.active && !c.taken && c.iconic===card.iconic);
  if (next) next.active=true;
  score.n++;
  const i = card.index;
  if (i<0) return {delta:0,complete:false};
  let delta = Math.max(0,huntValue(card)-score.slots[i]);
  score.slots[i]+=delta;
  const complete = score.slots.every(v=>v>0);
  if (complete) {
    score.sets++;
    score.slots.fill(0);
    delta+=12;
  }
  score.points+=delta;
  return {delta,complete};
}

export function rankHunt(rows,reason) {
  const compare = (a,b)=>b.points-a.points || b.sets-a.sets;
  let rank = 1;
  return [...rows].sort(compare).map((row,i,sorted)=>{
    if (i && compare(row,sorted[i-1])) rank=i+1;
    return {...row,rank:reason==="time" ? rank : 0,winner:reason==="time" && rank===1};
  });
}
