import {CARD_ACCESS,BOOK_FIELDS,WALK_FIELDS,shareOptions} from "./activity.js";
import {icon} from "../ui/icons.js";

const art={self:"lock",group:"online",all:"view"};
export function audienceSettings({net,root,btn,book,changed,showToast}){
  let draft=null;
  const choices=()=>draft||net().fields;
  function start(){draft=shareOptions(net().fields);}
  function stop(){draft=null;}
  function view(){
    const conn=net(),s=choices(),scope=s.access;
    const gate=scope==="group"&&conn.online&&!conn.supportsGroupCards;
    const detail=scope==="self"?"野帳と調査員証は相手に届きません。":
      scope==="group"?gate?"今の中継では班限定の表示ができません。自分だけに表示します。":
        "班にいる間だけ。後から入った班員にも見えます。":
        "オンラインで散歩する人に見えます。";
    const option=([key,label])=>`<button type="button" data-ol="access:${key}" aria-pressed="${key===scope}">${icon(art[key])}${label}</button>`;
    const boxes=items=>Object.entries(items).map(([k,label])=>{
      const hidden=k==="title"&&book.honours.data.hide;
      return `<label><input type="checkbox" data-field="${k}" ${s[k]?"checked":""} ${hidden?"disabled":""}><span>${label}${hidden?"（実績で非表示）":""}</span></label>`;
    }).join("");
    const body=`<section class="oc-access">
      <h3>調査員証と野帳を見せる相手</h3>
      <div class="oc-audiences">${Object.entries(CARD_ACCESS).map(option).join("")}</div>
      <p class="oc-intro oc-c1" role="status">${detail}</p>
      ${scope==="self"?"":`<h3>見せるもの</h3>
        <p>証のデザインと選んだひとことに、チェックした項目を添えます。</p>
        <div class="ol-fields">${boxes(BOOK_FIELDS)}</div>`}
      <p class="oc-hint">登録日、メモ、自分で付けた野帳の名前は送りません。</p>
      <h3>オンラインの散歩</h3>
      <p>表示名、気分札、歩いている位置は全員に見えます。次の2つも全員に見せるか選べます。</p>
      <div class="ol-fields">${boxes(WALK_FIELDS)}</div>
      ${conn.enabled?btn("offline","オフラインにする","close","ol-choice"):""}
      </section>`;
    return {heading:"公開設定",body,foot:btn("access:preview","見え方を確認","view")+btn("access:save","設定を保存","check","ol-main")};
  }
  function act(op,{refresh,back,preview}){
    if(!draft)return;
    if(Object.hasOwn(CARD_ACCESS,op)){
      draft.access=op;return refresh(true);
    }
    if(op==="preview")return preview();
    if(op==="save"){
      const ok=net().setFields(draft);
      stop();changed();back();
      showToast(ok?"公開設定を保存しました":"保存できませんでした。今は調査員証を非公開にしています。",3000);
    }
  }
  root.addEventListener("change",e=>{
    const key=e.target.dataset.field;
    if(draft&&(Object.hasOwn(WALK_FIELDS,key)||Object.hasOwn(BOOK_FIELDS,key)))draft[key]=e.target.checked;
  });
  return {start,stop,view,act,choices};
}
