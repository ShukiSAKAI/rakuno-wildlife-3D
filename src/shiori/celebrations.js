import { approvedPhoto, mediaOf } from "../exploration/records.js";

// 旧版で同時に何段階も満たしていても、先輩から声をかけるのは一番新しい節目だけ。
export const steps=[10,30,50,100,200,300,500];
export const occasion="final";
const positive=n=>Number.isSafeInteger(n)&&n>0;
const obj=x=>!!x && typeof x==="object" && !Array.isArray(x);
export function validCelebrations(x) {
  return obj(x) && x.version===1 && (x.read===0 || steps.includes(x.read)) &&
    typeof x.later==="boolean" && (x.date===0 || positive(x.date) && x.date<8.64e15-32400000) &&
    (x.photo===0 && x.medium===0 || !!x.date && positive(x.photo) && positive(x.medium)) &&
    Object.keys(x).every(k=>["version","read","later","date","photo","medium"].includes(k));
}
export function celebrations(s,{honours,enabled,save,clock=Date.now}) {
  const log=validCelebrations(s.celebrations)?s.celebrations:{version:1,read:0,later:false,date:0,photo:0,medium:0};
  function store(){s.celebrations=log;save();}
  function unlocked(n){
    if(!enabled())return false;
    const a=honours();
    if(n===occasion)return a.has("final");
    return steps.includes(n) && (a.metrics.count>=n || Object.hasOwn(a.data.earned,"species."+n));
  }
  function fresh(){
    if(!enabled())return null;
    if(unlocked(occasion))return log.date || log.later ? null : occasion;
    return steps.findLast(n=>n>log.read && unlocked(n)) || null;
  }
  function read(n) {
    if(!unlocked(n))return;
    if(n===occasion){
      if(log.later||log.date)return;
      log.later=true;
    }else{
      if(log.read>=n)return;
      log.read=n;
    }
    store();
  }
  // 一度迎えた修了日は、後日写真を見直したり新しい種が増えたりしても上書きしない。
  function complete(selected,allow){
    if(!unlocked(occasion)||log.date&&(!selected||log.photo))return false;
    const {leaves}=honours().metrics;
    if(selected){
      const o=leaves.index.byId.get(selected.id);
      if(!leaves.available(o)||!approvedPhoto(o,mediaOf(selected))||!allow(o))return false;
      log.photo=o.id;log.medium=mediaOf(o);
    }
    log.date||=clock();
    log.read=steps.findLast(unlocked)||log.read;
    log.later=false;
    store();
    return true;
  }
  return {log,unlocked,fresh,read,complete};
}

// 写真の候補は本人の野帳に残るものだけ。非公開への変更や、同じ記録の写真の差し替えも尊重する。
export function memories({book,leaves},allow,log) {
  const {photos,favorites}=leaves.data;
  const list=leaves.index.list.filter(o=>leaves.available(o)&&allow(o));
  const dated=Object.entries(book).filter(([,b])=>positive(b.t)).sort((a,b)=>a[1].t-b[1].t);
  const [kind,paper]=dated[0]||[];
  const recent=o=>photos[o.id].t||0;
  list.sort((a,b)=>Number(!!favorites[b.name])-Number(!!favorites[a.name])||recent(b)-recent(a)||a.id-b.id);
  const first=list.find(o=>o.name===kind && photos[o.id].first);
  const firstName=kind&&leaves.rows(kind).some(allow)?kind:"";
  const known=!!firstName && dated.length===Object.keys(book).length && dated[1]?.[1]?.t!==paper.t;
  const saved=list.find(o=>o.id===log.photo&&approvedPhoto(o,log.medium));
  function portrait(n){
    const who=dated[n-1]?.[0];
    if(!list.length)return null;
    return list.find(o=>o.name===who&&photos[o.id].first)||
      list.find(o=>o.name===who)||list[(n-1)%list.length]||null;
  }
  return {first,firstName,known,at:paper?.t||0,photos:list,saved,portrait};
}
