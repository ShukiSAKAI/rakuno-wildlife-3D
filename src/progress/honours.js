// 種、写真、達成、交換を別々に数える。写真の差し替えや新しい掲載で既得の記念品を取り消さない。
import {volumes} from "./field-index.js";
import {districts} from "../map/districts.js";

export const HONOURS_KEY="walkHonours1";
export const steps=[
  [0,"見習い"],[5,"駆け出し調査員"],[15,"並木の調査員"],[30,"調査員"],[50,"季節の調査員"],
  [75,"草原の調査員"],[100,"ベテラン調査員"],[150,"野帳の案内人"],[200,"自然の案内人"],
  [300,"フィールドの達人"],[400,"観察の名手"],[500,"キャンパス博士"],[600,"四季の語り部"],[700,"森の語り部"],
  [Infinity,"名誉調査員"],
];
export const oldRank=[0,1,3,6,9,11];
export const mementos=[
  [1,"ribbon","先輩とおそろいのしおり"],[5,"badge","調査員バッジ"],[10,"cloth","白樺の表紙"],
  [30,"vest","調査員ベスト"],[50,"id","名前入りの調査員証"],[60,"willow","柳の芽の切手"],[75,"pack","野外調査用リュック"],
  [90,"tracks","雪うさぎの切手"],[100,"jacket","フィールドジャケット"],[125,"cloud","ひつじ雲の切手"],[150,"guide","小さな図鑑づくり"],[200,"seasons","四季の刺しゅうの服と夏の林の切手"],
  [300,"gold","金の装丁と夕焼けの切手"],[400,"trek","探検装備一式と秋の実りの切手"],[500,"senior","上級調査員の服と冬の星の切手"],
  [600,"brass","金色の双眼鏡と徽章"],[Infinity,"final","特別な野帳と修了証"],
];
export const fields=[
  [10,"バッジ"],[25,"称号"],[50,"小物"],[75,"衣装"],[100,"刺しゅうと切手"],
];
// 母数が少ないと一度にいくつかの段階を越える。達成した分はすべて渡す。
export const fieldTarget=(total,i)=>Math.ceil(total*fields[i][0]/100);
export const fieldLevel=(got,total)=>total ? fields.filter((_,i)=>got>=fieldTarget(total,i)).length : 0;
export const pointsByLevel=n=>5*n*(n+1);
export const incomeSources={
  names:"初めての種",extra:"同じ種の別記録",finished:"一種の全記録",challenge:"難しい依頼",
  levels:"分類のバッジ",district:"エリアの全記録",special:"特別なお願い",
};
export const statKeys=["tag","hunt","bingo","coop","camera","buddy","outfit","binding","lens","route","letter","story","race","thanks","teamBingo"];
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e8;
const validId=k=>typeof k==="string"&&k.length<=72&&/^[a-zA-Z0-9_.-]+$/.test(k)&&!Object.hasOwn(Object.prototype,k)&&k!=="prototype";
const record=(data,test=count,allowed)=>data!=null&&typeof data==="object"&&!Array.isArray(data)&&
  Object.entries(data).every(([k,v])=>validId(k)&&(!allowed||allowed.includes(k))&&test(v));
const sum=obj=>Object.values(obj).reduce((n,v)=>n+v,0);
const paid=price=>Number.isInteger(price)&&price>=1&&price<=10000;
const time=t=>Number.isSafeInteger(t)&&t>=0&&t<=8.64e15;
const level=n=>count(n)&&n<=fields.length;
const legacyKeys=["names","records","awards","points"];
export function validHonours(v){
  return !!v&&v.version===1&&count(v.rank)&&v.rank<steps.length&&
    record(v.totals,count,Object.keys(incomeSources))&&record(v.levels,level,Object.keys(volumes))&&
    record(v.stats,count,statKeys)&&record(v.special,n=>count(n)&&n>=20&&n<=100)&&
    record(v.purchases,paid)&&sum(v.purchases)<=sum(v.totals)&&record(v.earned,time)&&
    (v.goal==null||validId(v.goal))&&(v.title===""||validId(v.title))&&typeof v.hide==="boolean"&&
    (v.legacy===null||record(v.legacy,count,legacyKeys)&&legacyKeys.every(k=>count(v.legacy[k])));
}
export function readHonours(){
  try {const raw=JSON.parse(localStorage.getItem(HONOURS_KEY));return validHonours(raw)?raw:null;}
  catch {return null;}
}
export function account(data) {
  const gained=sum(data.totals),spent=sum(data.purchases);
  return {gained,spent,points:gained-spent};
}
export function rankAt(count,total,all,previous=0) {
  const index=all?steps.length-1:Math.max(previous,steps.findLastIndex(([min])=>min<=count&&min<total));
  const name=steps[index][1];
  const next=steps[index+1];
  if (!next||!total) return {index,name};
  const last=next[0]>=total;
  return {index,name,next:last?"名誉調査員":next[1],goal:last?total:next[0],last};
}
function income(leaves,book,atlas,data) {
  const {photos,completed,challenges}=leaves.data;
  const counts=new Map();
  // 観察番号がない古い記録には別記録分のポイントを付けない。再報告した枚数も数えない。
  let extra=0;
  for (const {name} of Object.values(photos)) {
    if(!Object.hasOwn(book,name))continue;
    if(counts.has(name)) extra++;
    counts.set(name,true);
  }
  const names=Object.keys(book).length,finished=Object.keys(completed).filter(name=>Object.hasOwn(book,name)).length;
  const district=districts.filter(({id})=>Object.hasOwn(atlas.data.completed,id)).length;
  return {names:names*10,extra:extra*4,finished:finished*2,challenge:sum(challenges),
    levels:Object.values(data.levels).reduce((s,n)=>s+pointsByLevel(n),0),district:district*50,special:sum(data.special)};
}
export function honours({raw,save,clock=Date.now,evaluate,priorGift}) {
  const data=validHonours(raw)?raw:{version:1,rank:0,levels:{},stats:{},totals:{},purchases:{},earned:{},special:{},title:"",hide:false,legacy:null};
  let first=!validHonours(raw),dirty=first,revision=0;
  const store=()=>{
    if(!dirty)return;
    dirty=false;
    revision++;
    save?.({[HONOURS_KEY]:JSON.stringify(data)});
  };
  function increase(dict,k,n) {
    if(count(n) && (!Object.hasOwn(dict,k)||dict[k]<n)) {dict[k]=n;dirty=true;}
  }
  let rows=[],metrics={};
  function refresh({leaves,book,atlas,minimum=0,...info}) {
    const c=leaves.counts(),before=account(data);
    const time=first?0:clock();
    const full=!!leaves.data.milestones.species;
    for(const [key,b] of Object.entries(c.volume)){
      const maxed=leaves.data.milestones["volume."+key];
      increase(data.levels,key,maxed?fields.length:fieldLevel(b.got,b.total));
    }
    const rank=rankAt(c.species.got,c.species.total,full,Math.max(data.rank,minimum));
    if(rank.index>data.rank){data.rank=rank.index;dirty=true;}
    const sources=income(leaves,book,atlas,data);
    for(const [k,n] of Object.entries(sources))increase(data.totals,k,n);
    const bank=account(data);
    metrics={...info,leaves,book,atlas,data,c,rank,full,...bank,count:Object.keys(book).length};
    rows=evaluate?.(metrics)??[];
    for (const {id,done} of rows) {
      if(done&&!Object.hasOwn(data.earned,id)) {data.earned[id]=time;dirty=true;}
    }
    if(first&&metrics.count) {
      const records=Object.keys(leaves.data.photos).length;
      data.legacy={names:metrics.count,records,awards:Object.keys(data.earned).length,points:bank.gained};
    }
    first=false;
    store();
    return bank.gained-before.gained;
  }
  function event(id,amount=1) {
    if(!statKeys.includes(id)||!count(amount)||amount===0)return;
    increase(data.stats,id,(data.stats[id]||0)+amount);
    store();
  }
  function special(key,points=20) {
    if(!validId(key)||Object.hasOwn(data.special,key)||!Number.isInteger(points)||points<20||points>100)return false;
    data.special[key]=points;
    data.totals.special=sum(data.special);
    dirty=true;store();return true;
  }
  // 価格は作品一覧から渡す。UI の二度押しを含め、同じ品の領収書は一枚だけ。
  function buy(item) {
    if(!validId(item?.key)||!paid(item.price)||Object.hasOwn(data.purchases,item.key)||item.price>account(data).points)return false;
    data.purchases[item.key]=item.price;
    if(data.goal===item.key)delete data.goal;
    dirty=true;store();return true;
  }
  function setGoal(key) {
    if(key===(data.goal||"") || key!==""&&(!validId(key)||has(key)))return false;
    if(key)data.goal=key;
    else delete data.goal;
    dirty=true;store();return true;
  }
  function title(id) {
    if(id!==""&&(!Object.hasOwn(data.earned,id)||!rows.some(r=>r.id===id&&r.title)))return false;
    data.title=id;dirty=true;store();return true;
  }
  const has=key=>{
    if(Object.hasOwn(data.purchases,key))return true;
    if(key==="shiori.pond"||key==="shiori.stamps")return Object.hasOwn(data.special,key)||!!priorGift?.(key);
    if(/^season\.(spring|summer|autumn|winter)$/.test(key)||key==="project.thesis"||key==="project.campus")return !!priorGift?.(key);
    const goal=mementos.find(m=>m[1]===key)?.[0];
    if(!goal)return false;
    return goal===Infinity?!!metrics.full:data.totals.names>=goal*10;
  };
  return {data,refresh,special,event,buy,title,has,setGoal,
    get rows(){return rows;},get metrics(){return metrics;},get revision(){return revision;},
    get label(){return rows.find(r=>r.id===data.title&&data.earned[r.id]!=null)?.title||"";},
    get points(){return account(data).points;},
    hide(flag){data.hide=!!flag;dirty=true;store();},
    dismiss(){if(data.legacy){data.legacy=null;dirty=true;store();}},
  };
}
