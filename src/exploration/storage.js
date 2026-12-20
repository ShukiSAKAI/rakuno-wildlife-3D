import {writeProgress} from "../progress/write.js";
import {validProject} from "./project-records.js";
import { MOODS, isIndex } from "./party.js";
import {LINES,THEMES,MODES,completed} from "./bingo.js";
import {dateInJapan,validDay} from "./records.js";
export const FIELD_KEY = "walk-notes-v1";
const validRecord = o => o && typeof o==="object" && !Array.isArray(o);
const index=(n,max)=>Number.isInteger(n) && n>=0 && n<max;
const id=n=>Number.isSafeInteger(n) && n>0;
const ids=list=>Array.isArray(list) && list.every(id);
const time=n=>id(n) && !!dateInJapan(n);
const arrayOf=(list,ok)=>Array.isArray(list) && list.every(ok);
const mark=p=>Array.isArray(p) && p.length===2 && p.every(n=>index(n,101));
const venue=s=>validRecord(s) && index(s.venue,4) && time(s.at);
const award=a=>Array.isArray(a?.lines) && a.lines.every(i=>index(i,8)) && (a.cross===-1 || index(a.cross,9));
const round=r=>validRecord(r) && typeof r.id==="string" && Object.hasOwn(MODES,r.mode) && validCard(r.card) &&
  (!r.clues || arrayOf(r.clues,c=>Array.isArray(c) && typeof c[0]==="string" && index(c[1],10))) &&
  (!r.used || ids(r.used)) && (!r.winners || arrayOf(r.winners,p=>typeof p==="string"));
export function validCard(card) {
  return Array.isArray(card?.cells) && card.cells.length===9 &&
    card.cells.every(k=>typeof k==="string" && Object.hasOwn(THEMES,k)) &&
    Array.isArray(card.photos) && card.photos.length===9 && card.photos.every(Number.isSafeInteger) &&
    validRecord(card.placed) && Object.values(card.placed).every(who=>typeof who==="string") &&
    validRecord(card.pencils) && Object.values(card.pencils).every(i=>index(i,9)) && arrayOf(card.awards,award);
}
// 一部のページを復元できないときも、ほかのページと従来の野帳は使えるようにする。
function restorePages(state) {
  const keep=(key,ok)=>{for (const [k,v] of Object.entries(state[key])) if(!ok(v,k)) delete state[key][k];};
  keep("projects",(v,k)=>validProject(v,k));
  keep("dates",(days,k)=>{
    if (!Array.isArray(days)) return false;
    state.dates[k]=[...new Set(days.filter(d=>validDay(d)))].sort().reverse();
    return state.dates[k].length>0;
  });
  keep("pairs",(p,k)=>ids(p?.ids) && p.ids.length===2 && p.ids[0]!==p.ids[1] &&
    [...p.ids].sort((a,b)=>a-b).join(".")===k && p.ids.every(i=>mark(p.marks?.[i])) && typeof p.answer==="string");
  keep("seasonal",(s,k)=>{
    const n={spring:2,summer:2,autumn:3,winter:2}[k];
    return time(s?.at) && (!s.sent || time(s.sent)) && s.ids?.length===n &&
      arrayOf(s.ids,i=>i===0||id(i)) && s.names?.length===n && arrayOf(s.names,v=>typeof v==="string") &&
      s.colors?.length===3 && arrayOf(s.colors,v=>v===-1||index(v,9)) && (s.front===-1 || index(s.front,n));
  });
  keep("read",(v,k)=>validRecord(v) && typeof v.edition==="string" && (k.startsWith("q.")?index(v.pick,5):
    index(v.count,4) && ids(v.ids) && v.ids.length===3 && typeof v.active==="boolean"));
  keep("days",m=>index(m-1,12));
  keep("seen",time);
  if (!ids(state.friend.known)) state.friend={};
  state.match=state.match.filter(m=>venue(m) && ids(m.ids) && m.ids.length).slice(0,16);
  state.stamps=state.stamps.filter(s=>venue(s) && id(s.id) && validDay(s.day)).slice(0,150);
  state.pages=[...new Set(state.pages.filter(id))].slice(0,10);
  state.picks=[...new Set(state.picks.filter(id))];
  state.souvenirs=state.souvenirs.filter(x=>validRecord(x) && arrayOf(x.photos,i=>id(i)||i===-1) &&
    x.photos.length===3 && validDay(x.date) && Object.hasOwn(MODES,x.mode)).slice(0,160);
}
export function loadNotes(store) {
  let data = {};
  try { data=JSON.parse(store.getItem(FIELD_KEY)) || {}; } catch { /* 初回や保存できない端末 */ }
  const state = {
    dates:{}, seen:{}, pairs:{}, projects:{}, seasonal:{}, leaves:{}, reports:{}, correct:{}, first:{}, growth:{},
    trail:{}, binding:{}, friend:{}, topic:{}, read:{}, journal:{}, days:{},
    stamps:[], souvenirs:[], match:[], pages:[], picks:[], pickMedia:{},
    mood:0, filter:0, mine:null, active:"auto", hand:{}, teamHand:{}, title:"", thread:"", featured:0,
    lastTeam:null, lastUser:"", paused:"", coverLast:0,
  };
  for (const [k,v] of Object.entries(state)) {
    if (Array.isArray(v)) { if (Array.isArray(data[k])) state[k]=data[k]; }
    else if (validRecord(v)) { if (validRecord(data[k])) state[k]=data[k]; }
    else if (v!==null && typeof v===typeof data[k]) state[k]=data[k];
  }
  restorePages(state);
  if (round(data.mine) && Array.isArray(data.mine.used) && arrayOf(data.mine.players,p=>typeof p==="string") && Array.isArray(data.mine.clues) &&
      Array.isArray(data.mine.winners) && (data.mine.mode!=="race" ||
        (validCard(data.mine.race?.me?.card) && validCard(data.mine.race?.shiori?.card)))) state.mine=data.mine;
  if (round(data.lastTeam)) state.lastTeam=data.lastTeam;
  if (!isIndex(state.mood, MOODS)) state.mood=0;
  if (![0,1,2].includes(state.filter)) state.filter=0;
  if (!state.mine || state.active!=="mine") state.active="auto";
  return state;
}
export function saveNotes(store,data) {
  return writeProgress({[FIELD_KEY]:JSON.stringify(data)},store);
}

export function keepLines(state,round,time=Date.now()) {
  if (!round || round.mode==="pair") return [];
  const {card,id}=round;
  const fresh=[];
  for (const index of completed(card)) {
    const key=id+"."+index;
    if (state.journal[key]) continue;
    const award=card.awards.find(a=>a.lines?.includes(index));
    const photos=LINES[index].map(i=>card.photos[i]);
    const media=LINES[index].map(i=>card.media?.[i]??null);
    const cross=award?.cross>=0 ? card.photos[award.cross] : 0;
    fresh.push({key,photos,media,cross,date:dateInJapan(time),mode:round.mode});
    state.journal[key]=true;
  }
  state.souvenirs=[...fresh,...state.souvenirs].slice(0,160);
  return fresh;
}
