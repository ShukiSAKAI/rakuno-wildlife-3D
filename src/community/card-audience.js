import {CARD_ACCESS,BOOK_FIELDS,WALK_FIELDS,shareOptions} from "./activity.js";
import {illustration} from "../ui/field-art.js";

const art={self:"card",group:"friends",all:"meet"};
const audience=["self","group","all"];
const look={title:"medal",rank:"card",count:"book",records:"chart",cover:"palette",favorite:"photo",
  badges:"stamp",skills:"lens",volumes:"album",outings:"flag",activity:"play",look:"buddy"};
// 班の全員へ新たに見せる場合も、散歩中のアバターだけを表示する場合も先に見本を出す。
export function showsMore(current,next) {
  if (Object.keys(WALK_FIELDS).some(k=>next[k] && !current[k])) return true;
  if (next.access==="self") return false;
  return audience.indexOf(next.access)>audience.indexOf(current.access)
    || Object.keys(BOOK_FIELDS).some(k=>next[k] && !current[k]);
}
export function walkVisibility(s) {
  return `<div class="oc-walk-summary"><b>全員に見えるもの</b><span>表示名・気分札・現在地</span>${Object.entries(WALK_FIELDS).map(([key,label])=>s[key]?`<span>${label}</span>`:"").join("")}</div>`;
}
export function audienceSettings({net,root,btn,book,changed,showToast}){
  let draft=null;
  const choices=()=>draft||net().fields;
  // チェックの変更はその場で反映する。毎秒の人数更新で入力中の欄を入れ替えない。
  let rendered;
  const layout=()=>[choices().access,net().online,net().enabled,net().supportsGroupCards,book.honours.data.hide].join("/");
  const canKeep=()=>!!root.querySelector(".oc-access") && rendered===layout();
  function start(){draft=shareOptions(net().fields);rendered=null;}
  function stop(){draft=null;}
  const footer=()=>showsMore(net().fields,choices())
    ?btn("access:preview","公開前に確認","view","ol-main")
    :btn("access:preview","見え方を確認","view")+btn("access:save","設定を保存","check","ol-main");
  function view(){
    const conn=net(),s=choices(),scope=s.access;
    rendered=layout();
    const gate=scope==="group"&&conn.online&&!conn.supportsGroupCards;
    const detail=scope==="self"?"野帳と調査員証は相手に届きません。":
      scope==="group"?gate?"今の中継では班限定の表示ができません。自分だけに表示します。":
        "班にいる間だけ。後から入った班員にも見えます。":
        "オンラインで散歩する人に見えます。";
    const option=([key,label])=>`<button type="button" data-ol="access:${key}" aria-pressed="${key===scope}">${illustration(art[key])}<span>${label}</span></button>`;
    const boxes=items=>Object.entries(items).map(([k,label])=>{
      const hidden=k==="title"&&book.honours.data.hide;
      return `<label><input type="checkbox" data-field="${k}" ${s[k]?"checked":""} ${hidden?"disabled":""}>${illustration(look[k])}<span>${label}${hidden?"（実績で非表示）":""}</span></label>`;
    }).join("");
    const body=`<section class="oc-access">
      <h3>野帳と調査員証の公開先</h3>
      <div class="oc-audiences">${Object.entries(CARD_ACCESS).map(option).join("")}</div>
      <p class="oc-intro oc-c1" role="status">${detail}</p>
      ${scope==="self"?"":`<h3>見せるもの</h3>
        <p>証のデザインと選んだひとことに、チェックした項目を添えます。</p>
        <div class="ol-fields">${boxes(BOOK_FIELDS)}</div>`}
      <p class="oc-hint">登録日、メモ、自分で付けた野帳の名前は送りません。</p>
      <section class="oc-walk-info"><h3>オンラインの散歩</h3>
        <p>表示名、気分札、歩いている位置は全員に見えます。次の2つも全員に見せるか選べます。</p>
        <div class="ol-fields">${boxes(WALK_FIELDS)}</div>
      </section>
      ${conn.enabled?btn("offline","オフラインにする","close","ol-choice"):""}
      </section>`;
    return {heading:"公開設定",body,foot:footer()};
  }
  function act(op,{refresh,back,preview,reviewed}){
    if(!draft)return;
    if(Object.hasOwn(CARD_ACCESS,op)){
      draft.access=op;return refresh(true);
    }
    if(op==="preview")return preview();
    if(op==="save"){
      if (!reviewed && showsMore(net().fields,draft)) return preview();
      const ok=net().setFields(draft);
      stop();changed();back();
      showToast(ok?"公開設定を保存しました":"保存できませんでした。今は調査員証を非公開にしています。",3000);
    }
  }
  root.addEventListener("change",e=>{
    const key=e.target.dataset.field;
    if(draft&&(Object.hasOwn(WALK_FIELDS,key)||Object.hasOwn(BOOK_FIELDS,key))){
      const more=showsMore(net().fields,draft);
      draft[key]=e.target.checked;
      const foot=root.querySelector("footer");
      if (foot && more!==showsMore(net().fields,draft)) foot.innerHTML=footer();
    }
  });
  return {start,stop,view,act,choices,canKeep};
}
