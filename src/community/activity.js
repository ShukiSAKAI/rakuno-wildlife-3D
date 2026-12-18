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
export const PROFILE_FIELDS={
  outings:"交流記録（対戦・観戦・切手などの件数だけ）",
  activity:"今遊んでいるゲーム",look:"アバターと相棒",title:"肩書き",favorite:"自分で選んだ写真（3枚まで）",
  badges:"バッジの数と選んだバッジ",count:"野帳の登録種数",skills:"分野別の成長",since:"野帳を始めた年月",
};
export const CARD_GREETINGS=["","鳥を探しながら、のんびり歩いています。","小さな虫に目がありません。","季節の花を探しています。","森の足もとが気になります。","写真を見比べるのが好きです。","いっしょに野帳を埋めませんか？","初めての散歩です。よろしくね。","遊び相手を探しています。"];
export const PURPOSES=["班で散歩","記念撮影","観察ビンゴ","対戦"];
export function shareOptions(values){
  const defaults={activity:true,look:true,title:true,badges:false,count:false,favorite:false,skills:false,since:false,outings:false};
  return Object.fromEntries(Object.keys(defaults).map(key=>[key,typeof values?.[key]==="boolean"?values[key]:defaults[key]]));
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
  const since=value?.since;
  if(Number.isInteger(since) && since>=202601 && since<=209912 && since%100>=1 && since%100<=12)data.since=since;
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
