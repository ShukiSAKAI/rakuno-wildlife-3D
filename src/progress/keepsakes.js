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
const byGroup={birds:["birds.20","鳥を20種登録"],bugs:["insects.50","昆虫を50種登録"],patch:["complete.1","一種の記録を全部集める"]};
export function giftReady(a,goal) {
  if(!goal||!a)return false;
  if(a.has(goal))return true;
  if(Object.hasOwn(byGroup,goal))return Object.hasOwn(a.data.earned,byGroup[goal][0]);
  const [v,k]=goal.split(".");
  return Object.hasOwn(volumes,v)&&(a.data.levels[v]||0)>=Number(k);
}
export function giftNote(a,goal) {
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
export function exchangeCopy(a,item){
  return {title:item.name+"と交換しますか？",body:`調査ポイントを${item.price}点使います。残りは${a.points-item.price}点です。交換した品は何度でも使えます。`,ok:"交換する"};
}
