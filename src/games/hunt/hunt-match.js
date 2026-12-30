// 中継、練習、対戦画面で、同じ種と取得順から同じ札と得点を再現する。
import { randomSource, shuffle } from "../tag/tag-match.js";
import { AREAS, getArea } from "../tag/tag-areas.js";
import { LINEAGE, RECORDS, HUNT_EDITION } from "./hunt-layout.js";
export { HUNT_EDITION };

// 入室時だけルールと札の版を組にする。旧中継は数値以外の版を入室前に断る。
// 試合の処理には従来どおりルールの番号を渡す。
export const huntVersion = v => v + "/" + HUNT_EDITION;
export const huntRule = wire => [2,3,4,5,6,7].find(v => huntVersion(v) === wire);
export const sameHuntDeck = tape => tape.rule !== "hunt" || tape.deck === HUNT_EDITION;

// 会場を指定しない旧版の端末だけが使う外周。
export const HUNT_AREA = {x:0,z:0,radius:1500};
export const SET_BONUS = 12;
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
  return candidates[Math.floor(random()*candidates.length)] ?? ["",[]];
}

export function makeHunt(seed,areaId) {
  const random = randomSource(seed);
  // 旧版は中央館から出発して全域を使う。会場を選んだ試合はその会場から出発する。
  const area=areaId===undefined ? HUNT_AREA : getArea(areaId,"hunt");
  const spawns=(areaId===undefined ? AREAS.central : area).spawns.map(p=>({...p}));
  const spacing=areaId===undefined || area.id==="campus" ? 20 : 12;
  const cards = [], count = new Map(), deck = [];
  // 初期位置では拾えない距離を確保する。補充分もまとめて間引き、同じ場所での連続取得を防ぐ。
  for (const [id,x,y,z,iconic,taxonId,remote] of shuffle([...RECORDS],random)) {
    const pos = {x,z};
    if (distance2(area,pos)>area.radius**2 || spawns.some(p=>distance2(p,pos)<7**2)) continue;
    deck.push({id,x,y,z,iconic,taxonId,index:groups.indexOf(iconic),
      active:true,remote:!!remote,lineage:LINEAGE[taxonId] || []});
  }
  const fits=c=>!cards.some(p=>distance2(p,c)<spacing**2);
  function add(c,topic=false) {
    if (!fits(c)) return;
    const n=(count.get(c.iconic)||0)+1;
    count.set(c.iconic,n);
    // 各分類の3枚に1枚を補充用に残す。
    c.active=topic || n%3!==0;
    c.slot=cards.length;
    cards.push(c);
  }
  const topics=[];
  if (areaId!==undefined) {
    // 件数の少ない分類ほど、密集地を間引くときに残りにくい。お題の3地点と人数分を先に確保する。
    const pools=groups.map((iconic,index)=>({iconic,index,rows:deck.filter(c=>c.index===index)}))
      .sort((a,b)=>a.rows.length-b.rows.length);
    for (const {index,rows} of pools) {
      const [name,points]=chooseTopic(rows.filter(fits),index,random);
      topics[index]=name;
      for (const c of points) add(c,true);
    }
    for (const {iconic,rows} of pools) for (const c of rows) {
      if (count.get(iconic)>=area.limit) break;
      add(c);
    }
  }
  for (const c of deck) add(c);
  if (areaId===undefined) {
    // 旧版の取得順とお題は変えない。
    for (const i of groups.keys()) topics[i]=chooseTopic(cards,i,random)[0];
  } else {
    // 最寄りの札を補充待ちにしない。圃場の出発地点からも進む向きが分かる。
    for (const p of spawns) {
      let closest;
      for (const c of cards) if (c.index>=0 && (!closest || distance2(c,p)<distance2(closest,p))) closest=c;
      if (closest) closest.active=true;
    }
  }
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
  const next = field.cards.find(c=>!c.active && !c.taken && !c.prize && c.iconic===card.iconic);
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
    delta+=SET_BONUS;
  }
  // 注目の札は同じ枠に高い札があっても加点し、枠の価値は変えない。
  if (card.prize) {
    score.prizePoints = (score.prizePoints || 0) + card.prize;
    delta+=card.prize;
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
