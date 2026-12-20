import { approvedPhoto, dateInJapan, mediaOf, monthOf } from "../exploration/records.js";
import { fieldCounts, seasonIndex } from "./field-index.js";
import { validVolume, validAlbumKeys, volumeKey, albumLimit } from "./leaflets.js";

export const LEAVES_KEY = "walkLeaves1";
const dict = v=>!!v && typeof v==="object" && !Array.isArray(v);
const stamp = t=>Number.isSafeInteger(t) && (t===0 || !!dateInJapan(t));
const number = v=>Number.isSafeInteger(v) && v>0;
const pin = p=>dict(p) && typeof p.name==="string" && number(p.media) && stamp(p.t);
const award = p=>dict(p) && stamp(p.t) && number(p.n);
const valid = {
  photos:p=>pin(p) && typeof p.source==="string" && (p.firstMedia==null || number(p.firstMedia)),
  seen:pin, held:pin, shared:pin,
  completed:award, milestones:award,
  cover:number, memo:s=>typeof s==="string" && s.length<=2048,
  favorites:v=>v===true, review:number, learned:number, known:v=>v===true,
  knowledge:number,
  library:v=>stamp(v), challenges:v=>v===2||v===5,
  albums:validVolume,
};
export function validLedger(s) {
  return dict(s) && (s.albums==null||validAlbumKeys(s.albums)) && Object.keys(valid).every(k=>s[k]==null ||
    dict(s[k]) && Object.values(s[k]).every(valid[k]));
}
function pages(raw) {
  const data={};
  for (const [key,test] of Object.entries(valid)) {
    data[key]=Object.create(null);
    if (dict(raw?.[key])) for(const [id,v] of Object.entries(raw[key])) {
      if(key==="albums"&&(!volumeKey(id)||Object.keys(data[key]).length>=albumLimit))continue;
      if (test(v) && id!=="prototype" && !Object.hasOwn(Object.prototype,id)) data[key][id]=v;
    }
  }
  return data;
}
export function readLedger() {
  try {return JSON.parse(localStorage.getItem(LEAVES_KEY));} catch {return null;}
}

// fieldbook1 はこれまでどおり正式に報告した種の原簿。写真番号や日付のない古い一種も残す。
// 写真の URL・自由入力・手元の観察日などを他のプレイヤーに送らない。
export function fieldLedger(index,book,raw,clock=Date.now) {
  const data=pages(raw);
  let revision=0, cached, dirty=false;
  const change=()=>{cached=null;dirty=true;revision++;};
  const registered=name=>Object.hasOwn(book(),name);
  const owns=o=>!!o && data.photos[o.id]?.name===o.name && registered(o.name);
  const available=o=>owns(o) && approvedPhoto(o,data.photos[o.id].media);
  const rows = name=>index.byName.get(name) || [];
  const collected = name=>rows(name).filter(available);
  const counts=()=>{
    if(cached?.day!==dateInJapan(clock())) cached={day:dateInJapan(clock()),value:fieldCounts(index,registered,owns,clock())};
    return cached.value;
  };
  const remember = (table,key,n,t) => {
    if (!n || Object.hasOwn(table,key))return false;
    table[key]={n,t};
    change();
    return true;
  };
  const checkName=(name,t)=>{
    const list=rows(name);
    return list.length && list.every(owns) ? remember(data.completed,name,list.length,t) : false;
  };
  const milestones=t=>{
    const c=counts();
    for (const k of ["species","records"]) {
      if(c[k].got===c[k].total)remember(data.milestones,k,c[k].total,t);
    }
    for (const k of ["volume","groupRecords","area","season","month","year"]) {
      for (const [id,r] of Object.entries(c[k])) if(r.got===r.total)remember(data.milestones,k+"."+id,r.total,t);
    }
  };
  const cleanPlans=name=>{
    for (const key of ["shared","held"]) {
      for(const [id,v] of Object.entries(data[key])) if(v.name===name)delete data[key][id];
    }
  };
  function reconcile() {
    const opening=Object.keys(data.library).length===0;
    const time=clock();
    for(const o of index.list) {
      if(Object.hasOwn(data.library,o.id))continue;
      data.library[o.id]=opening ? 0 : time;
      change();
    }
    for(const [name,b] of Object.entries(book())) {
      const o=index.byId.get(b?.o);
      if(o?.name===name && !data.photos[o.id]) {
        // 旧版の o は最後に報告した番号。複数回の場合、初回の登録日をこの写真の日付に流用しない。
        const first=b.n===1 && !b.shown && !b.coop;
        data.photos[o.id]={name,media:mediaOf(o),t:first && stamp(b.t)?b.t:0,source:"legacy",first};
        change();
      }
      checkName(name,0);
    }
    milestones(0);
  }
  reconcile();

  function register(name,o,source="report",first=false) {
    if(!registered(name))return null;
    const active=index.byId.get(o?.id);
    const t=clock();
    change();
    cleanPlans(name);
    if(!active || active.name!==name || o.name!==name || !approvedPhoto(o,mediaOf(active))) {
      milestones(t);
      return null;
    }
    if(owns(o)) {
      // 同じ観察記録に新しい写真が掲載された。再訪した時だけ表紙候補を置き換え、加点はしない。
      if(!available(active)) {
        const saved=data.photos[o.id];
        // 記録番号が同じでも、別の写真には初回の印を移さない。元の写真が戻れば印も戻る。
        if(saved.first) saved.firstMedia??=saved.media;
        saved.media=mediaOf(active);
        saved.first=saved.firstMedia===saved.media;
      }
      milestones(t);
      return null;
    }
    data.photos[o.id]={name,media:mediaOf(active),t,source,first};
    const completed=checkName(name,t);
    milestones(t);
    return {o:active,first,completed,t,count:rows(name).filter(owns).length,total:rows(name).length};
  }
  function mark(table,o,extra={}) {
    const active=index.byId.get(o?.id);
    if(!active || registered(active.name) || o.name!==active.name || !approvedPhoto(o,mediaOf(active)))return false;
    const media=mediaOf(o);
    if(table[o.id]?.name===o.name && table[o.id].media===media)return false;
    table[o.id]={name:o.name,t:clock(),media,...extra};
    change();
    return true;
  }
  function openNearby(o,distance,radius) {
    if (!Number.isFinite(distance) || distance<0 || !(distance<=radius))return null;
    if(!registered(o?.name)) {
      mark(data.seen,o);
      return null;
    }
    if(available(o))return null;
    return register(o.name,o,"walk");
  }
  const entry=(key,o)=>!!o && data[key]?.[o.id]?.name===o.name && approvedPhoto(o,data[key][o.id].media);
  function state(name) {
    const list=rows(name);
    if(registered(name))return list.length && list.every(owns) ? "complete" : "registered";
    if(list.some(o=>entry("seen",o)))return "seen";
    if(list.some(o=>entry("shared",o)))return "shared";
    return data.known[name]?"named":"unknown";
  }
  function summary(name) {
    const list=rows(name);
    const season=Array.from({length:4},()=>({total:0,got:0}));
    let got=0,added=0;
    for (const o of list) {
      const s=season[seasonIndex(monthOf(o))];
      if(s)s.total++;
      if(owns(o)){got++;if(s)s.got++;}
      else if(data.library[o.id])added++;
    }
    return {got,total:list.length,season,added,stamp:data.completed[name],state:state(name)};
  }
  function cover(name) {
    const list=collected(name);
    return list.find(o=>o.id===data.cover[name]) || list.find(o=>data.photos[o.id].first) || list[0];
  }
  return {index,data,registered,owns,available,counts,summary,state,register,openNearby,collected,cover,
    entry,change,mark,rows,
    get revision(){return revision;}, get dirty(){return dirty;}, saved(){dirty=false;},
    identify(name) {if(index.byName.has(name) && !data.known[name]){data.known[name]=true;change();}},
    hold(o){return entry("seen",o) && mark(data.held,o);},
    share(o){return mark(data.shared,o);},
    choose(o){if(!available(o))return false;data.cover[o.name]=o.id;change();return true;},
    toggle(name){if(!registered(name))return;
      if(data.favorites[name])delete data.favorites[name];else data.favorites[name]=true;
      change();
    },
    write(name,s) {
      if(!registered(name) || typeof s!=="string")return;
      const text=encodeURIComponent(Array.from(s.trim()).slice(0,140).join("").replace(/[\ud800-\udfff]/gu,""));
      if(text)data.memo[name]=text;else delete data.memo[name];
      change();
    },
    read(name){try{return decodeURIComponent(data.memo[name]||"");}catch{return "";}},
  };
}
