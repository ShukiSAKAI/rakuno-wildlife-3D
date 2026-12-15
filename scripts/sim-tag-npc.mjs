// node scripts/sim-tag-npc.mjs [各条件の試行数] [会場名] [参加人数,...] [鬼の人数,...] [強さ0〜4（3は初めて、4は上級）] [先頭の逃走者の強さ0〜4（3は初めて、4は上級）]
// 中継の地形と0.1秒刻みの動作、練習のタッチ判定を使う。末尾の引数を指定すると先頭は必ず逃走者。
// 例　node scripts/sim-tag-npc.mjs 8 campus 32 9,10,11 1 2
import { npcTerrain } from "../server/src/npc-terrain.js";
import { getArea } from "../src/games/tag/tag-areas.js";
import { drawStarts, arenaSlots, canPick, chooseOni, pickCount, matchTimes, randomSource, pursuitAvailable } from "../src/games/tag/tag-match.js";
import { protectZone } from "../src/games/tag/tag-npc.js";
import { createPractice } from "../src/games/tag/tag-practice.js";
import { activePrizes, markTarget, nearestPrize, planPrizes, rallyReward, RALLY } from "../src/games/tag/tag-prize.js";
import { makeRound } from "../src/games/tag/tag-round.js";

const groups=["Mammalia","Aves","Insecta","Plantae","Amphibia","Arachnida","Reptilia","Fungi"];
const trials=Number(process.argv[2] ?? 4);
const areas=process.argv[3] ? [process.argv[3]] : ["central","campus"];
const counts=process.argv[4]?.split(",").map(Number) ?? [2,3,4,5,6,8,12,16];
const sizes=process.argv[5]?.split(",").map(Number);
const level=Number(process.argv[6] ?? 1);
const lead=process.argv[7]===undefined ? null : Number(process.argv[7]);
const step=100;

function nearest(members,card) {
  let first, best=Infinity;
  for (const p of members) if ((card.team==="red")===p.it && canPick(card,p,p.run.stats.insight)) {
    const d=Math.hypot(p.x-card.x,p.z-card.z);
    if (d<best) { first=p; best=d; }
  }
  return first;
}

function simulate(area,n,number,rule,seed) {
  const areaId=area.id, times=matchTimes(rule,areaId,300);
  const players=drawStarts(seed,areaId,n).map((p,i)=>({...p,id:"p"+i}));
  const random=randomSource(seed);
  const round=makeRound(players,chooseOni(lead===null ? players : players.slice(1),number,random),rule,times.duration);
  const { members }=round;
  const cards=arenaSlots(seed,areaId,9).map((c,slot)=>({...c,slot,
    record:{id:slot,taxonId:c.species,iconic:groups[Math.abs(c.species)%groups.length]}}));
  const plan=planPrizes({areaId,rule,seed,cards,players,v:9});
  const ordinary=cards.filter(c=>!c.special && !c.prize);
  const make=createPractice(npcTerrain,ordinary,seed,area,level);
  const makeLead=lead===null ? make : createPractice(npcTerrain,ordinary,seed^991,area,lead);
  const bots=members.map((p,i)=>(i ? make : makeLead)(p,p.run));
  const add=(p,c,now)=>{p.run.collect(c.record,!!c.prize);markTarget(p,c,now);};
  let caught=null, first=null, playerFirst=null;
  const tagged=new Set();
  for (let ms=step; ms<times.duration*1000; ms+=step) {
    const now=ms/1000, at=ms-times.gather, gather=at<0;
    const hunters=members.filter(p=>p.it), runners=members.filter(p=>!p.it);
    const live=activePrizes(plan,ms);
    const pursuitEnabled=pursuitAvailable(rule,hunters.length,n);
    const state={hunters,runners,gather,at,pursuitEnabled};
    bots.forEach((bot,i)=>bot.step(step/1000,now,{...state,focus:nearestPrize(live,members[i])}));
    for (const p of members) protectZone(p,p,live,now);
    for (const {card,open} of live) if (open) {
      const winner=nearest(members,card);
      if (!winner) continue;
      const reward=rallyReward(cards,card,winner,c=>!winner.run.taken.has(c.record.id));
      card.claimed=true;
      winner.prizePoints=(winner.prizePoints||0)+card.prize;
      add(winner,card,now);
      for (const slot of reward.extra) add(winner,cards[slot],now);
      winner.run.reward(reward.effect,now,RALLY);
    }
    for (const p of members) {
      if (p.f) continue;
      for (const c of ordinary) {
        if (canPick(c,p,p.run.stats.insight,p.it && !gather) && !p.run.taken.has(c.slot)) add(p,c,now);
      }
    }
    if (!gather) {
      const done=round.practiceTags(at,now);
      for (const p of runners) if (p.it) { tagged.add(p.id); if (p===members[0]) playerFirst ??= at/1000; first ??= at/1000; }
      if (done) { caught=at/1000; break; }
    }
  }
  for (const bot of bots) bot.dispose();
  const escaped=members.filter(p=>!p.initial && !tagged.has(p.id)).length;
  const top=round.standings((caught??(times.chase/1000))*1000,caught?"caught":"time")[0];
  return {won:top.id==="p0",caught, first, playerFirst, free:100*escaped/(n-number), tags:members.reduce((sum,p)=>sum+p.catches,0)};
}

function mean(values) {
  return values.length ? (values.reduce((a,b)=>a+b,0)/values.length).toFixed(1) : "-";
}

console.log("会場,参加人数,最初の鬼,試行数,追跡秒,通常タッチ毎分,通常で無傷の逃走者%,通常初タッチ秒,増え鬼で無傷の逃走者%,増え鬼全員捕獲試合数,捕獲時平均秒,未捕獲を制限時間とした平均秒,通常で先頭が捕まった試合数,先頭の平均逃走秒,通常で先頭が勝った試合数");
for (const id of areas) {
  const area=getArea(id);
  const seconds=matchTimes("normal",id,300).chase/1000;
  for (const n of counts) {
    if (n>area.limit || n<2) continue;
    const suggested=new Set([pickCount("grow",0,n),pickCount("normal",0,n)]);
    for (const number of (sizes ?? [...suggested]).filter(k=>Number.isInteger(k) && k>0 && k<n)) {
      const normal=[], grow=[];
      for (let i=0;i<trials;i++) {
        const seed=20261212+i*9973;
        normal.push(simulate(area,n,number,"normal",seed));
        grow.push(simulate(area,n,number,"grow",seed));
      }
      const caught=grow.map(t=>t.caught).filter(t=>t!==null);
      console.log([id,n,number,trials,seconds,mean(normal.map(t=>60*t.tags/seconds)),
        mean(normal.map(t=>t.free)),mean(normal.map(t=>t.first??seconds)),mean(grow.map(t=>t.free)),
        caught.length,mean(caught),mean(grow.map(t=>t.caught??seconds)),
        lead===null ? "-" : normal.filter(t=>t.playerFirst!==null).length,lead===null ? "-" : mean(normal.map(t=>t.playerFirst??seconds)),normal.filter(t=>t.won).length].join(","));
    }
  }
}
