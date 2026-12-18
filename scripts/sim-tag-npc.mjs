// node scripts/sim-tag-npc.mjs [各条件の試行数] [会場名] [参加人数,...] [鬼の人数,...] [強さ0〜4（3は初めて、4は上級）] [先頭の逃走者の強さ0〜4（3は初めて、4は上級）]
// 中継の地形と0.1秒刻みの動作、練習のタッチ判定を使う。末尾の引数を指定すると先頭は必ず逃走者。
// 例　node scripts/sim-tag-npc.mjs 8 campus 32 9,10,11 1 2
import { npcTerrain } from "../server/src/npc-terrain.js";
import { getArea } from "../src/games/tag/tag-areas.js";
import { drawStarts, arenaSlots, canPick, chooseOni, pickCount, matchTimes, randomSource, pursuitAvailable, CATCH_RULE, netScale } from "../src/games/tag/tag-match.js";
import { protectZone } from "../src/games/tag/tag-npc.js";
import { createPractice } from "../src/games/tag/tag-practice.js";
import { activePrizes, markTarget, nearestPrize, planPrizes, rallyReward, splitPrize, RALLY } from "../src/games/tag/tag-prize.js";
import { makeRound } from "../src/games/tag/tag-round.js";
import { SAFE_RADIUS, GRACE_SECONDS } from "../src/games/tag/tag-npc.js";
// 試合の決まりの版。SIM_V=10 で、第10版（タッチの点・鬼の時間の点・金札の山分け）を試す。
const v=Number(process.env.SIM_V ?? 9);
// 調整用。SIM_IT・SIM_RATE・SIM_MAX で、鬼の時間の点とタッチの点の倍率を一時的に変える。
if (process.env.SIM_IT) CATCH_RULE.it=Number(process.env.SIM_IT);
if (process.env.SIM_RATE) CATCH_RULE.rate=Number(process.env.SIM_RATE);
if (process.env.SIM_MAX) CATCH_RULE.max=Number(process.env.SIM_MAX);

const groups=["Mammalia","Aves","Insecta","Plantae","Amphibia","Arachnida","Reptilia","Fungi"];
const trials=Number(process.argv[2] ?? 4);
const areas=process.argv[3] ? [process.argv[3]] : ["central","campus"];
const counts=process.argv[4]?.split(",").map(Number) ?? [2,3,4,5,6,8,12,16];
const sizes=process.argv[5] ? process.argv[5].split(",").map(Number) : undefined; // 空なら人数に合わせたおすすめの鬼の数
const level=Number(process.argv[6] ?? 1);
const lead=process.argv[7]===undefined ? null : Number(process.argv[7]);
const step=100;
function inside(members,card) {
  return members.filter(p=>(card.team==="red")===p.it && canPick(card,p,p.run.stats.insight));
}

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
  const round=makeRound(players,chooseOni(lead===null ? players : players.slice(1),number,random),rule,times.duration,v);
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
  // 金札の集まり具合。解禁の瞬間に円の中にいた逃走者の数と、予告中に円の中で待った延べ秒数。
  const gold={waves:0,inside:0,wait:0,seen:new Set(),split:0,splitWaves:0};
  for (let ms=step; ms<times.duration*1000; ms+=step) {
    const now=ms/1000, at=ms-times.gather, gather=at<0;
    const hunters=members.filter(p=>p.it), runners=members.filter(p=>!p.it);
    const live=activePrizes(plan,ms);
    const pursuitEnabled=pursuitAvailable(rule,hunters.length,n);
    const state={hunters,runners,gather,at,pursuitEnabled,grow:rule==="grow"};
    bots.forEach((bot,i)=>bot.step(step/1000,now,{...state,v,focus:nearestPrize(live,members[i])}));
    for (const p of members) protectZone(p,p,live,now,v);
    for (const {card,open} of live) if (card.team==="gold" && !card.claimed) {
      const inside=runners.filter(p=>Math.hypot(p.x-card.x,p.z-card.z)<=SAFE_RADIUS).length;
      if (!open) gold.wait+=inside*step/1000;
      else if (!gold.seen.has(card)) { gold.seen.add(card); gold.waves++; gold.inside+=inside; }
    }
    for (const {card,open} of live) if (open && v>=10) {
      const winners=inside(members,card);
      if (!winners.length) continue;
      card.claimed=true;
      if (card.team==="gold") { gold.split+=winners.length; gold.splitWaves++; }
      for (const {p,points,extra,effect,limits} of splitPrize(cards,card,winners,w=>c=>!w.run.taken.has(c.record.id))) {
        p.prizePoints=(p.prizePoints||0)+points;
        add(p,card,now);
        for (const slot of extra) add(p,cards[slot],now);
        p.run.reward(effect,now,limits);
        if (!p.it) p.safeUntil=now+GRACE_SECONDS;
      }
    } else if (open) {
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
        if (canPick(c,p,p.run.stats.insight,p.it && !gather && netScale(v)) && !p.run.taken.has(c.slot)) add(p,c,now);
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
  const end=(caught??(times.chase/1000))*1000;
  const table=round.standings(end,caught?"caught":"time");
  const top=table[0];
  // 鬼をしていた時間の長い4分の1と短い4分の1の平均順位、最後に鬼だった人と逃走者の平均順位。
  const ranks=table.map(r=>({rank:r.rank,it:r.it,itMs:end-r.ms}));
  // SIM_DUMP=1 で1試合ごとの内訳（鬼の秒数・タッチ・札・金札/朱札・合計）を標準エラーに出す。
  if (process.env.SIM_DUMP && rule==="normal") for (const r of table) console.error([r.rank,Math.round((end-r.ms)/1000),r.catches,r.catchPoints??"",r.n,r.unique,r.prizePoints||0,r.targetPoints||0,r.points].join("\t"));
  const byIt=[...ranks].sort((a,b)=>b.itMs-a.itMs), q=Math.max(1,Math.floor(n/4));
  const avg=list=>list.length ? list.reduce((a,r)=>a+r.rank,0)/list.length : null;
  return {won:top.id==="p0",caught, first, playerFirst, free:100*escaped/(n-number), tags:members.reduce((sum,p)=>sum+p.catches,0),
    longIt:avg(byIt.slice(0,q)), shortIt:avg(byIt.slice(-q)), lastOni:avg(ranks.filter(r=>r.it)), lastRunner:avg(ranks.filter(r=>!r.it)),
    goldInside:gold.waves ? gold.inside/gold.waves : null, goldWait:gold.waves ? gold.wait/gold.waves : null};
}

function mean(values) {
  values=values.filter(v=>v!=null);
  return values.length ? (values.reduce((a,b)=>a+b,0)/values.length).toFixed(1) : "-";
}

console.log("会場,参加人数,最初の鬼,試行数,追跡秒,通常タッチ毎分,通常で無傷の逃走者%,通常初タッチ秒,増え鬼で無傷の逃走者%,増え鬼全員捕獲試合数,捕獲時平均秒,未捕獲を制限時間とした平均秒,通常で先頭が捕まった試合数,先頭の平均逃走秒,通常で先頭が勝った試合数,鬼が長い人の平均順位,鬼が短い人の平均順位,最後の鬼の平均順位,最後の逃走者の平均順位,金札解禁時に円内の逃走者,金札1枚あたり円で待った延べ秒");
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
        lead===null ? "-" : normal.filter(t=>t.playerFirst!==null).length,lead===null ? "-" : mean(normal.map(t=>t.playerFirst??seconds)),normal.filter(t=>t.won).length,
        mean(normal.map(t=>t.longIt)),mean(normal.map(t=>t.shortIt)),mean(normal.map(t=>t.lastOni)),mean(normal.map(t=>t.lastRunner)),
        mean(normal.map(t=>t.goldInside)),mean(normal.map(t=>t.goldWait))].join(","));
    }
  }
}
