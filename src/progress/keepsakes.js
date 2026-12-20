// 着替えとシオリさんのカタログは同じ価格・記念品の条件を使う。
// おすすめの組み合わせや色違いは、別の商品にはしない。
import { newClothes } from "../characters/collection.js";
import { footPieces, hairPieces, headwear, wearSlots } from "../characters/field-gear.js";
import { mementos, fields, fieldTarget } from "./honours.js";
import { volumes } from "./field-index.js";
import { stationery } from "./paper-stock.js";

export const clothing=[...newClothes,...headwear,...footPieces,...hairPieces,...Object.values(wearSlots).flat()]
  .filter(o=>o.gift||o.price);
const all=[...clothing,...stationery.filter(o=>o.price||o.gift)];
export const products=all.filter(o=>o.price);
const catalog=new Map(all.map(o=>[o.key,o]));
export const product=key=>catalog.get(key);
export const giftFor=condition=>all.find(item=>item.gift===condition);
const byGroup={birds:["birds.20","鳥を20種登録"],bugs:["insects.50","昆虫を50種登録"],patch:["complete.1","一種の記録を全部集める"]};
export function giftReady(a,goal) {
  if(!goal||!a)return false;
  if(a.has(goal))return true;
  if(Object.hasOwn(byGroup,goal))return Object.hasOwn(a.data.earned,byGroup[goal][0]);
  const [v,k]=goal.split(".");
  return Object.hasOwn(volumes,v)&&(a.data.levels[v]||0)>=Number(k);
}
export function giftNote(a,goal) {
  const periods={"season.spring":"春","season.summer":"夏","season.autumn":"秋","season.winter":"冬"};
  if(Object.hasOwn(periods,goal))return periods[goal]+"の手紙を報告（毎年挑戦できます）";
  if(goal==="project.thesis")return "野帳の写真を比べて卒業研究を報告";
  if(goal==="project.campus")return "キャンパス生物相調査を報告";
  if(goal==="shiori.pond")return "第2章「水面と足もと」を報告";
  if(goal==="shiori.stamps")return "第8章「学内をひとめぐり」を報告";
  if(Object.hasOwn(byGroup,goal))return byGroup[goal][1];
  const n=mementos.find(e=>e[1]===goal)?.[0];
  if(n)return (n===Infinity?"全種":n+"種")+"を野帳に登録";
  const [v,k]=goal.split(".");
  if(Object.hasOwn(volumes,v)&&fields[k-1]){
    const total=a?.metrics.c.volume[v]?.total;
    return volumes[v]+"の巻を"+(total?fieldTarget(total,k-1)+"種":fields[k-1][0]+"％")+"まで埋める";
  }
  return "シオリさんの記念品";
}
export function owns(a,o) {
  if(!o)return false;
  if(o.gift)return giftReady(a,o.gift);
  return !o.price||!!a?.has(o.key);
}
export function exchange(a,key){
  const item=product(key);
  return !!item?.price && !owns(a,item) && a.buy(item);
}
export function chooseGoal(a,key){
  if(!a?.setGoal)return false;
  if(key==="")return a.setGoal("");
  const item=product(key);
  return !!item&&!!(item.gift||item.price)&&!owns(a,item)&&a.setGoal(item.key);
}
export function goalInfo(a){
  const item=product(a?.data?.goal);
  if(!item||owns(a,item))return null;
  const left=item.price?Math.max(0,item.price-a.points):null;
  const hint=item.gift?giftNote(a,item.gift):left?"あと"+left+"点":"交換できます";
  return {item,left,hint};
}
export function finishGoal(a){
  return !!a?.data.goal&&!goalInfo(a)&&chooseGoal(a,"");
}
export function exchangeCopy(a,item){
  return {title:item.name+"と交換しますか？",body:`調査ポイントを${item.price}点使います。残りは${a.points-item.price}点です。交換した品は何度でも使えます。`,ok:"交換する"};
}
