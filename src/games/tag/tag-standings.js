import { byScore } from "./tag-match.js";

// 試合開始からの経過時間（準備を除く）。短い試合では発表が重ならないようにする。
export function checkpoints(duration) {
  const times=[["half",duration*500]];
  if(duration>120) times.push(["last",(duration-60)*1000]);
  return times;
}

export function validStandings({at,rows},members) {
  return members?.size>0 && (at==="half" || at==="last") &&
    Array.isArray(rows) && rows.length===members.size &&
    rows.every(r=>members.has(r?.id) && Number.isSafeInteger(r.points) && r.points>=0 &&
      Number.isSafeInteger(r.n) && r.n>=0) && new Set(rows.map(r=>r.id)).size===rows.length;
}

// 中間点では逃げ切りなど、試合終了で決まるボーナスを足さない。
export function standings(rows,selfId) {
  const sorted=rows.slice().sort(byScore), top=[];
  let rank=1,self;
  for (const [i,row] of sorted.entries()) {
    if (i && byScore(row,sorted[i-1])) rank=i+1;
    const {id,name,points}=row;
    if (i<3) top.push({id,name,points,rank});
    if (id===selfId) self={rank,points};
  }
  return {top,self};
}
