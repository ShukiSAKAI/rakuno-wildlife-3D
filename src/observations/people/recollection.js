import {clueSource,credit,esc} from "../../exploration/elements.js";
import {monthOf,mediaOf} from "../../exploration/records.js";
import {readProgress,writeProgress} from "../../progress/write.js";

const DAY=86400000, KEY="recall1";

// 復習するのは、以前その人に報告して、今も野帳で開ける一枚だけ。
// 写真の番号が残っていないときに、同じ名前の別の写真を当てはめない。
export function recallPhoto({book,leaves,visible,masked,history,npc,now,force,letters=[]}) {
  if(!force && now-(history._last?.[npc]||0)<3*DAY)return null;
  // 原簿には最初の相手と最後の写真が残る。複数回報告した種は、同じ相手に渡した控えを使う。
  const reports=new Map();
  for(const l of letters) {
    if(l.who!==npc || !["thanks","reply"].includes(l.kind) || reports.has(l.name))continue;
    reports.set(l.name,l);
  }
  const ready=[];
  for(const [name,b] of Object.entries(book)) {
    if(b.shown)continue;
    const letter=reports.get(name);
    if(!letter && !force && (b.npc!==npc || b.n!==1))continue;
    const at=letter?.at??b.t;
    if(!force && (!(at>0) || now-at<2*DAY || now-(history[name]||0)<3*DAY))continue;
    ready.push({name,at:history[name]||at,record:letter?letter.record:b.o,media:letter?.part});
  }
  if(!ready.length)return null;
  const hidden=masked();
  if(!force)ready.sort((a,b)=>a.at-b.at);
  for(const {name,record,media} of ready) {
    if(hidden.has(name))continue;
    const o=leaves.collected(name).find(o=>o.id===record && visible(o));
    if(o && (media==null || media===mediaOf(o)))return o;
  }
  return null;
}

function loadHistory() {
  try {
    const data=JSON.parse(readProgress(KEY));
    if(data && typeof data==="object" && !Array.isArray(data))return data;
  } catch { /* 復習の履歴だけを最初から始める */ }
  return {};
}

export function recollections({book,leaves,field,letters,masked,visible,label,windowFor,next,noticed,photoAttrs,preview}) {
  let history=loadHistory();
  let force=null;
  const due=n=>{
    const once=force===n.def.id;
    if(once)force=null;
    if(preview() && !once)return null;
    return recallPhoto({book:book(),leaves:leaves(),letters:letters(),masked,visible,history,npc:n.def.id,now:Date.now(),force:once});
  };
  function show(n,o) {
    const name=o.name, answer=label(name), month=monthOf(o);
    const write=()=>{
      if(preview())return;
      const t=Date.now();
      history[name]=t;
      history._last={...history._last,[n.def.id]:t};
      writeProgress({[KEY]:JSON.stringify(history)});
    };
    const page=(heading,body,buttons,solved=false)=>{
      const paper=`<div class="q-recall">
        <img ${photoAttrs(o.photo,"156px","medium")} alt="${solved?esc(answer):"野帳の一枚"}">
        <div>${month?`<small>学内の${month}月の記録</small>`:""}<p>${body}</p>
        ${solved?credit(o):clueSource(o)}</div></div>`;
      windowFor(n,`<p>${heading}</p>${paper}`,buttons);
    };
    const finish=ok=>{
      write();
      const detail=noticed(name);
      const note=detail ? `野帳には「${esc(detail)}」って書いてあるね。` :
        "次に見かけたら、どこで見つけたかも教えてね。";
      page(ok?"そう、よく覚えてたね！":"また一緒に探してみようね。",
        `<b>${esc(answer)}</b><br>${note}`,[["つづける",()=>next(n)]],true);
    };
    const reveal=()=>page("思い浮かべた名前と合ってたかな？",`答えは<br><b>${esc(answer)}</b>`,
      [["合ってた",()=>finish(true)],["ちがった",()=>finish(false)]],true);
    const choose=()=>{
      const hidden=masked();
      const choices=new Set([answer]);
      // 野帳にある同じ仲間を優先する。翻訳で同じ名前になる選択肢は重ねない。
      const names=new Set(field.list.filter(p=>p.iconic===o.iconic && !hidden.has(p.name) && visible(p)).map(p=>p.name));
      const mine=book(), pool=[...names];
      for(let i=pool.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [pool[i],pool[j]]=[pool[j],pool[i]];
      }
      for(const k of pool.sort((a,b)=>Number(!!mine[b])-Number(!!mine[a]))) {
        choices.add(label(k));
        if(choices.size===3)break;
      }
      if(choices.size===1)return reveal();
      const options=[...choices].slice(1);
      options.splice(Math.floor(Math.random()*choices.size),0,answer);
      page("どの名前だと思う？","写真をもう一度よく見てみよう。",options.map(k=>[esc(k),()=>finish(k===answer)]));
    };
    const letters=Array.from(answer);
    page("前に見せてくれたこの一枚、名前を覚えてる？",
      `「${esc(letters[0])}」で始まる <b>${letters.length}文字</b>だよ。`,
      [["思い出した",reveal],["選択肢を見る",choose],["今はやめる",()=>{write();next(n);}]]);
  }
  function reset(){
    history={};force=null;
    if(!preview())writeProgress({[KEY]:"{}"});
  }
  return {due,show,reset,force:id=>{force=id;}};
}
