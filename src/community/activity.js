// 散歩の相手に送れる状態。部屋番号、募集文、合言葉や練習場の座標は含めない。
// 散歩と対戦部屋で同じ部位だけを受け付ける。非公開時は共通の服。
const STYLES=["junkan","shoku","kankyo","joho","jui","kango"];
export function cleanStyle(value) {
  if(typeof value!=="string")return STYLES[0];
  const [base,code]=value.split("~");
  if(!STYLES.includes(base))return STYLES[0];
  return code && /^[0-9a-z]{9,12}$/.test(code) && value===base+"~"+code ? value : base;
}
export const AWAY=["離席中","練習場","通常鬼中","増え鬼中","争奪戦中"];
export const PROFILE_FIELDS={activity:"今遊んでいるゲーム",look:"アバターと相棒",title:"称号",badges:"バッジの数",count:"野帳の登録種数",favorite:"自分で選んだ野帳の表紙の生き物"};
export function shareOptions(values){
  const defaults={activity:true,look:true,title:true,badges:false,count:false,favorite:false};
  return Object.fromEntries(Object.keys(defaults).map(key=>[key,typeof values?.[key]==="boolean"?values[key]:defaults[key]]));
}
export function profileExtras(value){
  const data={};
  for(const k of ["favorite","count","badges"]){
    if(Number.isSafeInteger(value?.[k]) && value[k]>=0 && value[k]<=(k==="favorite"?2147483647:10000))data[k]=value[k];
  }
  return data;
}
export const RECRUIT=["","一緒に鳥探し","観察ビンゴに集合","記念撮影しよう","鬼ごっこ仲間募集","争奪戦仲間募集"];
export const CALL_TIME=300000;
export const ACTIVITIES=["",...AWAY,"通常鬼・待機中","増え鬼・待機中","生き物争奪戦・待機中","観戦中"];
