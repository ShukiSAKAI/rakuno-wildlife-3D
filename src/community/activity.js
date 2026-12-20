import {validDress} from "../characters/dress-code.js";
// 散歩の相手に送れる状態。部屋番号、募集文、合言葉や練習場の座標は含めない。
// 散歩と対戦部屋で同じ部位だけを受け付ける。非公開時は共通の服。
const STYLES=["junkan","shoku","kankyo","joho","jui","kango"];
const everyday=["bow","wave","joy","angry","sad","point","lie","come"];
// 追加のポーズは古い端末でも再生できる身ぶりを添える。本人のお礼や達成情報は送らない。
export function gesturePacket(id){
  if(id==="wings")return {g:"joy",photo:id};
  if(id==="branch"||id==="listen")return {g:"point",photo:id};
  return everyday.includes(id)?{g:id}:null;
}
export function receiveGesture({g,photo}){
  const p=gesturePacket(photo);
  return p?.photo&&p.g===g?photo:everyday.includes(g)?g:null;
}
export function cleanStyle(value) {
  if(typeof value!=="string")return STYLES[0];
  const [base,code]=value.split("~");
  if(!STYLES.includes(base))return STYLES[0];
  return validDress(code) && value===base+"~"+code ? value : base;
}
export const AWAY=["離席中","練習場","通常鬼中","増え鬼中","争奪戦中"];
// 表示名、気分札と歩いている位置は、従来どおり公開の散歩で使う。
// 野帳と調査員証には別の公開先を設ける。古い端末で選んだ項目を勝手に公開しない。
export const CARD_ACCESS={self:"自分だけ",group:"同じ班",all:"全員"};
export const BOOK_FIELDS={
  title:"選んだ称号",rank:"ランクと調査員証の種類",count:"登録した種数",records:"集めた記録の数",
  cover:"表紙の装丁と自分で選んだ表紙の写真",favorite:"選んだ生き物の写真（3枚まで）",
  badges:"バッジの数と選んだバッジ（3個まで）",skills:"得意分野と分類ごとの成長",volumes:"完成した分冊",
  outings:"対戦、観戦、切手などの件数",
};
export const WALK_FIELDS={activity:"今遊んでいるゲーム",look:"アバターと相棒"};
export const PROFILE_FIELDS={...WALK_FIELDS,...BOOK_FIELDS};
export const CARD_GREETINGS=["","鳥を探しながら、のんびり歩いています。","小さな虫に目がありません。","季節の花を探しています。","森の足もとが気になります。","写真を見比べるのが好きです。","いっしょに野帳を埋めませんか？","初めての散歩です。よろしくね。","遊び相手を探しています。"];
export const PURPOSES=["班で散歩","記念撮影","観察ビンゴ","対戦"];
export function shareOptions(values){
  const result={access:typeof values?.access==="string"&&Object.hasOwn(CARD_ACCESS,values.access)?values.access:"self"};
  for(const k of Object.keys(PROFILE_FIELDS))
    result[k]=typeof values?.[k]==="boolean"?values[k]:Object.hasOwn(WALK_FIELDS,k);
  return result;
}
// 別のタブでは別の班に入っていることもある。公開の取り消しだけを今の散歩にも適用する。
export function limitSharing(current,incoming){
  const next=shareOptions(current),other=shareOptions(incoming);
  if(other.access==="self"||next.access==="all")next.access=other.access;
  for(const k of Object.keys(PROFILE_FIELDS))next[k]=next[k]&&incoming?.[k]===true;
  return next;
}
export function profileExtras(value){
  const data={};
  for(const k of ["favorite","count","badges"]){
    if(Number.isSafeInteger(value?.[k]) && value[k]>=0 && value[k]<=(k==="favorite"?2147483647:10000))data[k]=value[k];
  }
  // 送り手にも中継にも同じ上限を設ける。画像・自由記述・日時や場所の詳細は受け取らない。
  const index=(n,length)=>Number.isInteger(n)&&n>=0&&n<length;
  for(const [key,length] of Object.entries({scene:4,pose:3,color:4,pattern:3,field:12,hello:CARD_GREETINGS.length,buddy:7})){
    if(index(value?.[key],length))data[key]=value[key];
  }
  if(Array.isArray(value?.outings)&&value.outings.length===5&&value.outings.every(n=>index(n,1000000)))
    data.outings=value.outings.slice();
  for(const [k,length] of Object.entries({records:100001,rank:15,volumes:256,award:4294967296})){
    if(index(value?.[k],length))data[k]=value[k];
  }
  if(value?.named===1&&data.rank!=null)data.named=1;
  const levels=value?.levels;
  if(Array.isArray(levels)&&levels.length===8&&levels.every(n=>index(n,6)))data.levels=levels.slice();
  // 各部品の番号。後ろの2つは、明示的に選んだ掲載可能な写真があるときだけ。
  const cover=value?.cover;
  if(Array.isArray(cover)&&(cover.length===9||cover.length===11)&&
      [4,9,5,4,7,7,10,13,12].every((n,i)=>index(cover[i],n))&&
      cover.slice(9).every(n=>index(n,2147483648)&&n>0))data.cover=cover.slice();
  // [記録番号, 写真番号] / [バッジ番号, 段階] / [分野, 種類, 比較, 正解]
  const list=(key,limit,test)=>{
    const values=value?.[key];
    if(!Array.isArray(values) || values.length>limit)return;
    const found=new Set(), out=[];
    for(const pair of values)if(Array.isArray(pair) && test(pair) && !found.has(pair[0])){
      found.add(pair[0]);out.push(pair.slice());
    }
    if(out.length)data[key]=out;
  };
  list("photos",3,a=>a.length===2 && a.every(n=>index(n,2147483648) && n>0));
  list("pins",3,a=>a.length===2 && index(a[0],9) && index(a[1],6) && a[1]>0);
  list("skills",11,a=>a.length===4 && index(a[0],11) && a.slice(1).every(n=>index(n,10001)));
  return data;
}
export const RECRUIT=["","一緒に鳥探し","観察ビンゴに集合","記念撮影しよう","鬼ごっこ仲間募集","争奪戦仲間募集"];
export const CALL_TIME=300000;
export const ACTIVITIES=["",...AWAY,"通常鬼・待機中","増え鬼・待機中","生き物争奪戦・待機中","観戦中"];
