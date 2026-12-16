// 写真を一枚ずつ置く盤。中継と端末で同じ判定を使う。従来の自動カードとは別に保存する。
import { areaIndex, AREA_NAMES, monthOf, mediaOf } from "./records.js";

export const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
export const MODES = { shared:"一枚で二列", race:"三列勝負", duo:"写真係と地図係", pair:"ふたりで探索", event:"観察会ビンゴ" };
const month = o => o.month || monthOf(o);
const group = g => o => o.iconic === g;
export const THEMES = {
  bird:["鳥","鳥の仲間",group("Aves")], plant:["草木","植物の写真",group("Plantae")],
  insect:["昆虫","昆虫の仲間",group("Insecta")], fungi:["きのこ","菌類の写真",group("Fungi")],
  beast:["けもの","哺乳類の写真",group("Mammalia")], spider:["クモ類","クモの仲間",group("Arachnida")],
  spring:["春の記録","3〜5月の写真",o => month(o)>=3 && month(o)<=5],
  summer:["夏の記録","6〜8月の写真",o => month(o)>=6 && month(o)<=8],
  autumn:["秋の記録","9〜11月の写真",o => month(o)>=9 && month(o)<=11],
  winter:["冬の記録","12〜2月の写真",o => month(o)===12 || [1,2].includes(month(o))],
  early:["月のはじめ","1〜10日の写真",o => day(o)>0 && day(o)<=10],
  mid:["月のなかば","11〜20日の写真",o => day(o)>10 && day(o)<=20],
  late:["月のおわり","21日以降の写真",o => day(o)>20],
  research:["研究用","研究用グレードの記録",o => o.grade==="research"],
  any:["とっておき","好きな一枚",() => true],
  question:["これ、何？","野外で名前が分からなかったものを持ち寄ろう",() => false],
  ...Object.fromEntries(AREA_NAMES.map((name,i)=>["zone"+i,[name,name+"の記録",o=>areaIndex(o)===i]])),
};
const day = o => o.day || Number(o.date?.slice(8,10));
export const matches = (theme, o) => !!o && !!THEMES[theme]?.[2]?.(o);
export const isPaired = mode => mode==="pair" || mode==="duo";
export const slotsFor = (card, o) => !o || card.photos.includes(o.id) ? [] :
  card.cells.flatMap((theme,i)=>!card.photos[i] && matches(theme,o) ? [i] : []);
export const completed = card => LINES.flatMap((line,i)=>line.every(n=>card.photos[n]) ? [i] : []);
export const openCount = card => card.photos.filter(p=>!p).length;
export const linesAt = (card,index) => card.photos[index]?0:
  LINES.filter(line=>line.includes(index) && line.every(i=>i===index || card.photos[i])).length;

// 正解の位置を出さず、二人で探すときと同じ広さの範囲を示す。
export const rangeFor=o=>[Math.floor(o.x/160)*160+80, Math.floor(o.z/160)*160+80, areaIndex(o)];
export function searchAreas(r,slot,records) {
  if (!r || isPaired(r.mode) || r.card.photos[slot] || r.winners?.length) return [];
  const buckets=new Map();
  for(const o of records) {
    if(!matches(r.card.cells[slot],o) || r.card.photos.includes(o.id) || r.used?.includes(o.id))continue;
    const [x,z,area]=rangeFor(o),k=x+"/"+z;
    if(!buckets.has(k))buckets.set(k,{x,z,r:115,area,n:0});
    buckets.get(k).n++;
  }
  return [...buckets.values()].sort((a,b)=>b.n-a.n||a.x-b.x||a.z-b.z);
}
export function randomOrder(rows, seed) {
  const copy = rows.slice();
  for (let i=copy.length-1;i>0;i--) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    const j = Math.floor((seed/4294967296)*(i+1));
    [copy[i],copy[j]] = [copy[j],copy[i]];
  }
  return copy;
}

// 同じ一枚を二度使わずに埋められるか。マスごとに異なる候補を割り当て直す。
export function feasible(cells, lookup) {
  const used = new Map();
  function assign(i, tried) {
    if (cells[i]==="question") return true;
    for (const id of lookup.get(cells[i]) || []) {
      if (tried.has(id)) continue;
      tried.add(id);
      if (!used.has(id) || assign(used.get(id), tried)) { used.set(id,i); return true; }
    }
    return false;
  }
  return cells.every((_,idx)=>assign(idx,new Set()));
}

const themeGroup=key=>key.startsWith("zone") ? "place" :
  ["early","mid","late"].includes(key) ? "day" :
  ["spring","summer","autumn","winter"].includes(key) ? "season" :
  key==="research" ? "grade" : "nature";

// 最初の「とっておき」だけに置ける写真も残す。お題が日付や場所に偏らないようにする。
function variedThemes(choices,pool){
  const result=["any"];
  let singles=pool.get("any");
  const count={nature:0,day:0,season:0,place:0,grade:0};
  const limits={nature:5,day:1,season:2,place:2,grade:1};
  // 表示する記録を絞った場合は、遊べる九マスを優先して条件をゆるめる。
  for(const pass of [0,1,2]) for(const key of choices) {
    if(result.includes(key))continue;
    const family=themeGroup(key);
    if(pass===0 && (count[family]>=limits[family] || (family!=="nature" && result.length-count.nature>5)))continue;
    const used=new Set(pool.get(key)), next=singles.filter(id=>!used.has(id));
    if(pass<2 && next.length<5)continue;
    if(!feasible([...result,key],pool))continue;
    result.push(key);
    count[family]++;
    singles=next;
    if(result.length===9)return [...result.slice(1,5),result[0],...result.slice(5)];
  }
  return null;
}

export function chooseThemes(records, seed, fixed = [], area = -1) {
  if (!Array.isArray(fixed) || ![0,3].includes(fixed.length) || new Set(fixed).size!==fixed.length ||
      fixed.some(k=>typeof k!=="string" || !Object.hasOwn(THEMES,k))) return null;
  const local = area>=0 ? records.filter(o=>areaIndex(o)===area) : records;
  const pool = new Map();
  for (const key of Object.keys(THEMES)) pool.set(key,records.filter(o=>matches(key,o)).map(o=>o.id));
  if (!feasible(fixed,pool)) return null;
  // 観察会では主催者の三つを対角線に、残りは集合場所の近くで達成できるお題にする。
  const cells = fixed.length ? fixed.slice() : ["any"];
  const counts = new Map([...pool.keys()].map(k=>[k,area<0 ? pool.get(k).length : local.filter(o=>matches(k,o)).length]));
  const count = key => counts.get(key);
  const choices = randomOrder([...pool.keys()].filter(k=>!cells.includes(k) && k!=="question" && count(k)),seed)
    .sort((a,b)=>Number(count(a)<5)-Number(count(b)<5));
  if (!fixed.length) return variedThemes(choices,pool);
  if (choices.includes("zone"+area)) choices.unshift("zone"+area);
  const localPool = new Map(pool);
  for (const key of choices) {
    if (cells.length===9) break;
    if (cells.includes(key))continue;
    if (area>=0) localPool.set(key,local.filter(o=>matches(key,o)).map(o=>o.id));
    if (feasible([...cells,key],localPool)) cells.push(key);
  }
  if (cells.length!==9) return null;
  return [cells[0],cells[3],cells[4],cells[5],cells[1],cells[6],cells[7],cells[8],cells[2]];
}

export function blankCard(cells) {
  return { cells:[...cells], photos:Array(9).fill(0), pencils:{}, placed:{}, awards:[] };
}
export function put(card, index, o, user) {
  if (!Number.isInteger(index) || index<0 || index>=9 || card.photos[index]) return false;
  if (card.cells[index]==="question" ? o!==null : !slotsFor(card,o).includes(index)) return false;
  const before = completed(card);
  card.photos[index] = o?.id ?? -1;
  if (o) {
    card.media ||= Array(9).fill(null);
    card.media[index]=o.media ?? mediaOf(o);
  }
  card.placed[index] = user;
  for (const [id,i] of Object.entries(card.pencils)) if (i===index) delete card.pencils[id];
  const lines = completed(card).filter(i=>!before.includes(i));
  if (lines.length) card.awards.push({lines, cross:lines.length>1 ? index : -1});
  return true;
}

export function chooseSlot(card, record) {
  const score = i => LINES.reduce((sum,line)=>sum+(line.includes(i) ? [1,4,32][line.filter(n=>card.photos[n]).length] : 0),0);
  return slotsFor(card,record).sort((a,b)=>score(b)-score(a))[0];
}
export function createRound({mode="shared",id,seed,records,fixed=[],area=-1,players=[]}) {
  if (!Object.hasOwn(MODES,mode)) return null;
  const cells = chooseThemes(records,seed,fixed,area);
  if (!cells) return null;
  const round = { mode,id,seed,card:blankCard(cells), turn:0, goal:0, clues:[], race:{}, used:[], winners:[], players:[...players] };
  if (mode==="race") for (const key of players) joinRace(round,key);
  if (isPaired(mode)) nextGoal(round,records);
  return round;
}
export function joinRace(round,key) {
  if (round.race[key] || Object.keys(round.race).length>=8 || round.winners.length) return;
  const cards = Object.values(round.race).map(r=>r.card.cells.join());
  const cells = randomOrder(round.card.cells,round.seed+cards.length*7213);
  for(let i=0;i<9 && cards.includes(cells.join());i++)cells.push(cells.shift());
  round.race[key] = {card:blankCard(cells),pending:0};
}

// 同じ写真で三列目を作った人は同着。次の写真を出す前に前の一手を確定する。
export function settleRace(round, byId) {
  for (const [user,row] of Object.entries(round.race)) {
    const o = byId.get(row.pending);
    if (o) put(row.card,chooseSlot(row.card,o),o,user);
    row.pending = 0;
  }
  round.winners = Object.keys(round.race).filter(user=>round.players.includes(user) && completed(round.race[user].card).length>=3);
}
export function playRace(round, o, byId, auto = []) {
  if (!o || round.winners.length || round.used.includes(o.id)) return false;
  settleRace(round,byId);
  if (round.winners.length) return true;
  let played=false;
  for (const [user,row] of Object.entries(round.race)) {
    if(!round.players.includes(user))continue;
    const possible = slotsFor(row.card,o);
    if (!possible.length) continue;
    played=true;
    if (possible.length===1 || auto.includes(user)) put(row.card,chooseSlot(row.card,o),o,user);
    else row.pending = o.id;
  }
  if (!played) return false;
  round.turn++;
  round.used.push(o.id);
  if (!Object.values(round.race).some(r=>r.pending)) settleRace(round,byId);
  return true;
}
export function placeRace(round,user,index,byId) {
  const row=round.race[user];
  if (!row?.pending || !put(row.card,index,byId.get(row.pending),user)) return false;
  row.pending=0;
  if (!Object.values(round.race).some(r=>r.pending)) settleRace(round,byId);
  return true;
}

export function nextGoal(round,records) {
  const list = records.filter(o=>round.mode==="pair" ? !round.used.includes(o.id) : slotsFor(round.card,o).length);
  const choices=list.length>1 ? list.filter(o=>o.id!==round.goal) : list;
  round.goal = randomOrder(choices,round.seed+round.turn*911+round.goal)[0]?.id || 0;
  // 同じ範囲にある別の写真も、地図係には答えを見せず区別できる。
  round.edition=(round.edition||0)+1;
  round.clues = [];
}
export function roleFor(round,user) {
  const n = round.mode==="pair" ? round.turn : completed(round.card).length;
  return (Math.max(0,round.players.indexOf(user))+n)%2===0 ? "photo" : "map";
}
export function advance(round, o, index, user, records) {
  if (isPaired(round.mode) && (!o || o.id!==round.goal)) return false;
  if (round.mode==="pair") {
    round.used.push(o.id);
    if (round.used.length>60) round.used.shift();
  } else if (round.mode==="race" || !put(round.card,index,o,user)) return false;
  round.turn++;
  if (isPaired(round.mode)) nextGoal(round,records);
  return true;
}
