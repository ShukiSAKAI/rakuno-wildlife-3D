// 手紙は端末内だけ。表示する本文も観察写真も保存せず、本人が進めた依頼に結びつける。
export const postKey="walkPostbag1";
export const postKinds=["notice","reply","thanks","introduce","study","season","invitation"];
const dated=["spring","summer","autumn","winter"];
const seasons=[...dated,"all"];
const cap=192;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==="string"&&/^[a-z][a-z0-9_]{0,31}$/.test(s)&&!Object.hasOwn(Object.prototype,s);
const object=o=>o&&typeof o==="object"&&!Array.isArray(o);
const fields=["n","at","who","kind","season","read"];
const reportKeys=["name","record","part","reference","degree"];
const perKind={
  notice:["name","reference"],reply:reportKeys,thanks:reportKeys,introduce:["recipient"],
  study:["degree"],season:[],invitation:["reference"],
};
function validLetter(l){
  if(!object(l)||!natural(l.n)||!l.n||!natural(l.at)||l.at>8.64e15||!id(l.who)||
    !postKinds.includes(l.kind)||!seasons.includes(l.season)||typeof l.read!=="boolean"||
    !Object.keys(l).every(k=>fields.includes(k)||perKind[l.kind].includes(k)))return false;
  const named=typeof l.name==="string"&&l.name.length>0&&l.name.length<170&&!/[<>\u0000-\u001f]/.test(l.name);
  switch(l.kind){
    case "season":return dated.includes(l.season);
    case "study":return l.degree===3||l.degree===4;
    case "introduce":return id(l.recipient)&&l.recipient!==l.who;
    case "invitation":return natural(l.reference)&&l.season==="all";
    case "notice":return natural(l.reference)&&(l.name===undefined||named);
    default:return named&&natural(l.reference)&&natural(l.degree)&&l.degree<=4&&
      (l.record===undefined||natural(l.record))&&(l.part===undefined||natural(l.part)&&natural(l.record));
  }
}

export function validPost(o){
  return !!(object(o)&&Object.keys(o).every(k=>["last","letters","seasons"].includes(k))&&
    natural(o.last)&&o.last<Number.MAX_SAFE_INTEGER-50&&Array.isArray(o.letters)&&
    o.letters.length<=cap&&o.letters.every((l,i)=>validLetter(l)&&l.n<=o.last&&(!i||l.n<o.letters[i-1].n))&&
    object(o.seasons)&&Object.entries(o.seasons).every(([s,b])=>dated.includes(s)&&b===true));
}
export function readPost(storage){
  try{
    const obj=JSON.parse((storage??localStorage).getItem(postKey));
    if(validPost(obj))return obj;
  }catch{}
  return {last:0,letters:[],seasons:{}};
}

export function postbag(initial,write,allowed=()=>true,now=Date.now){
  const data=validPost(initial)?initial:readPost({getItem:()=>null});
  function commit(){write(data)}
  function add(who,kind,season,extra={}){
    const l={n:data.last+1,at:now(),who,kind,season,read:false,...extra};
    if(!validLetter(l))return false;
    data.last=l.n;
    data.letters.unshift(l);
    // 修了の知らせは一通だけ。古い手紙の整理で消えてまた未読になることを防ぐ。
    if(data.letters.length>cap){
      const i=data.letters.findLastIndex(l=>l.kind!=="invitation");
      data.letters.splice(i<0?cap:i,1);
    }
    return l;
  }
  function request(who,season,s,hidden){
    if(!allowed()||!s?.active||!s.at||data.letters.some(l=>
      l.kind==="notice"&&l.who===who&&l.reference===s.at&&l.season===season))return;
    // 名前が伏せてあるお願いは、封筒にも名前を残さない。
    const extra=hidden?{}:{name:s.active};
    if(add(who,"notice",season,{reference:s.at,...extra}))commit();
  }
  function report({who,season,reference,name,record,part,degree,friend,remote,known}){
    if(!allowed()||!reference||!name||data.letters.some(l=>
      (l.kind==="thanks"||l.kind==="reply")&&l.who===who&&l.reference===reference&&l.name===name&&l.season===season))return;
    const params={name,reference};
    if(record!=null)params.record=record;
    if(part!=null)params.part=part;
    const kind=remote?"reply":"thanks";
    const extra={...params,degree:degree||0};
    if(!validLetter({who,season,n:1,at:0,read:false,kind,...extra}))return;
    const notice=data.letters.find(l=>l.kind==="notice"&&l.who===who&&l.season===season&&l.reference===reference);
    if(notice)notice.read=true;
    if(degree===1&&friend&&!known)add(who,"introduce",season,{recipient:friend});
    if(degree===3||degree===4)add(who,"study",season,{degree});
    const reply=add(who,kind,season,extra);
    if(!reply)return;
    commit();
    return reply;
  }
  function seasonal(who,season){
    if(!allowed()||!dated.includes(season)||data.seasons[season])return;
    if(add(who,"season",season)){
      data.seasons[season]=true;
      commit();
    }
  }
  function invitation(who,stage){
    if(!allowed()||data.letters.some(l=>l.kind==="invitation"&&l.who===who&&l.reference===stage))return;
    if(add(who,"invitation","all",{reference:stage}))commit();
  }
  function read(n) {
    if(!allowed())return;
    const l=data.letters.find(o=>o.n===n);
    if(!l||l.read)return;
    l.read=true;commit();
  }
  // 連続操作や端末時計の巻き戻りでも、同じ人の前の封筒と重ならない受付番号を使う。
  function nextReference(who,season) {
    const used=new Set(data.letters.filter(l=>l.who===who&&l.season===season).map(l=>l.reference));
    let at=now();
    while(used.has(at))at++;
    return at;
  }
  function reset(){
    if(!allowed())return;
    Object.assign(data,{last:0,letters:[],seasons:{}});
    commit();
  }
  return {data,request,report,seasonal,invitation,read,reset,nextReference,
    get unread(){return data.letters.reduce((n,l)=>n+(!l.read?1:0),0)}};
}
