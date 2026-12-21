import { icon, illustratedIcon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { district } from "../map/districts.js";
import { dateInJapan } from "../exploration/records.js";
import { rewardLines } from "./shiori-requests.js";
import { chapters, requests, shortcuts, fieldFacts } from "./request-chapters.js";
import { preserveRequests } from "./request-log.js";
import {product,giftNote,owns} from "../progress/keepsakes.js";
import { LENS_UNLOCK } from "../walk/binoculars.js";

const caption=({completed,ready,active,started,unlocked,progress})=>
  completed?"報告済み":!unlocked?"これから":ready?"報告できる":active?"今ここ":started?"途中":progress;
const picture=land=>`<img loading="lazy" decoding="async" alt="" width="192" height="120" src="assets/ui/land-${land}.webp">`;
const tip={
  pond:"木々のすき間に水面が見えたら、少し離れて立ってみよう。水に映った枝と、手前の枝。動いたのはどっちかな。",
  central:"中央館の横に野外礼拝堂があるでしょう。私はあの木立を、まず少し離れたところから眺めるの。枝の先まで見える場所を探してみてね。",
};
// 足元の散歩から、調査員として一冊を書き上げるまでの八つの扉。
const chapterArt=["boot","map","songbird","season","friends","watch","card","book"];
const group=n=>requests.filter(r=>r.chapter===n);
const click=(attr,label,special="")=>`<button type="button" class="rq-button ${special}" ${attr}>${label}</button>`;
const bar=(list,trail)=>`<span class="rq-bar" aria-hidden="true">${list.map(r=>
  `<i class="${trail.done(r.id)?"done":trail.log.active===r.id?"here":""}"></i>`).join("")}</span>`;
const areaRow=(r,note)=>`<button type="button" class="rq-region" data-rq-place="${r.zone}">
    ${picture(r.zone)}<span>${district(r.zone).name}<small>${note}</small></span>${icon("map")}</button>`;

// 会話を戻すたびに進み具合だけ読み直す。同じ話を開き直しても、受けた日を更新しない。
export function requestPages({el,api,s,enabled,save,paint,wire,esc,follow,elsewhere,back,changed}){
  let latest=null;
  function context(){
    const ctx=api.reqCtx();
    const facts=()=>{
      const {leaves,atlas}=api.honours().metrics;
      if(leaves!==latest?.leaves||leaves.revision!==latest?.revision)
        latest={leaves,revision:leaves.revision,facts:fieldFacts(leaves,atlas)};
      return latest.facts;
    };
    return {...ctx,seen:[],get facts(){return facts();},get showable(){return facts().showable;}};
  }
  const trail=preserveRequests(s,{context,enabled,save,
    grant:r=>{if(r.points)api.honours().special("shiori."+r.id,r.points);}});
  function row(a,count){
    const {r,unlocked,ready,active,completed}=a;
    const min=chapters[r.chapter-1].min;
    const note=unlocked?r.rule:count<min?`野帳にあと${min-count}種で開く`:"前のお願いを報告すると開く";
    const glyph=completed?"check":!unlocked?"lock":ready?"gift":shortcuts[r.link][0];
    return `<button type="button" class="rq-row ${ready?"ready":active?"active":completed?"done":""}" data-rq="${r.id}">
      <i>${illustratedIcon(glyph)}</i><span>${r.title}<small>${note}</small></span>
      <strong>${caption(a)}</strong></button>`;
  }
  function card(a){
    const {r}=a;
    return `<button type="button" class="rq-feature" data-rq="${r.id}">
      ${picture(r.zone||chapters[r.chapter-1].land)}
      <span><small>第${r.chapter}章　${a.ready?"報告しよう":a.active?"進めているお願い":"次のおすすめ"}</small>
      <b>${r.title}</b><small>${r.rule}</small></span>${icon(a.ready?"check":"quest")}</button>`;
  }
  function book(ctx){
    trail.read();
    const id=trail.suggested(ctx),shelf=chapters.map(c=>{
      const items=group(c.n);
      const got=items.filter(r=>trail.done(r.id)).length;
      const open=got||items.some(r=>trail.assess(r.id,ctx).unlocked);
      return `<button type="button" class="rq-section" data-rq-chapter="${c.n}">
        <i class="rq-emblem">${illustration(chapterArt[c.n-1])}<b>${got===items.length?icon("check"):open?c.n:icon("lock")}</b></i>
        <span>${c.title}${open?bar(items,trail):`<small>野帳に${c.min}種で開く</small>`}</span>
        <strong>${got} / ${items.length}</strong></button>`;
    }).join("");
    return `<div class="rq-heading"><h3>シオリさんのお願い</h3><b>${trail.total()} / ${requests.length}</b></div>
      ${id?card(trail.assess(id,ctx)):`<p class="rq-message">どのページにも、あなたと歩いた記憶が残ってるよ。ここまで一緒に歩いてくれて、ありがとう。</p>`}
      <p class="rq-note">章は野帳の種数で開くよ。寄り道は好きな順に。報告したお話も読み返せるよ。</p>
      <div class="rq-list">${shelf}</div>`;
  }
  function chapter(n,ctx){
    const c=chapters[n-1],list=group(n),got=list.filter(r=>trail.done(r.id)).length;
    const tasks=list.map(r=>trail.assess(r.id,ctx));
    const part=main=>`<div class="rq-list">${tasks.filter(a=>a.r.main===main).map(a=>row(a,ctx.bookCount)).join("")}</div>`;
    return `<div class="rq-overview">${picture(c.land)}
      <div><small>第${n}章　${got} / ${list.length}</small><h3>${c.title}</h3>${bar(list,trail)}</div></div>
      <p class="rq-message">${c.hello}</p>
      ${ctx.bookCount<c.min?`<p class="rq-note">野帳にあと${c.min-ctx.bookCount}種。前から進めているお願いは、そのまま続けられるよ。</p>`:""}
      <h4>一緒に進めよう</h4>${part(true)}
      <h4>寄り道 <small>好きな順でどうぞ</small></h4>${part(false)}`;
  }
  function reward(r,done){
    const items=rewardLines(r.reward);
    if(r.points)items.push("調査ポイント　＋"+r.points+"点");
    const gifts={pond:["boots.bank","paper.fabric-pond"],stamps:["pin.senpai"]}[r.id]||[];
    const other={central:"outfit.tit",birdPages:"hat.birder",forest:"neck.ivy"}[r.id];
    const related=product(other);
    const look=key=>click(`data-rq-look="${key}"`,icon(key.startsWith("paper.")?"book":"hanger")+" "+esc(product(key).name)+(key.startsWith("paper.")?"の表紙を見る":"を試着"));
    let html=items.length?`<div class="rq-gift"><strong>${illustratedIcon("gift")} ${done?"受け取ったお礼":"報告のお礼"}</strong>
      ${items.map(l=>`<span>${esc(l)}</span>`).join("")}</div>`:"";
    html+=gifts.map(look).join("");
    if(r.reward?.gesture&&done)html+='<p class="rq-note">道具の「記念撮影」でポーズを選べます。</p>';
    if(r.id==="birdPages")html+=`<p class="rq-note">野帳に${LENS_UNLOCK}種登録すると、道具の双眼鏡で遠くを見られます。PCでは B キーでも開けます。</p>`;
    if(related){
      const a=api.honours();
      const note=owns(a,related)?"受け取り済み":related.price?"調査ポイント"+related.price+"点と交換":giftNote(a,related.gift);
      html+=`<p class="rq-note">関連する装い　${esc(note)}</p>`+look(other);
    }
    return html;
  }
  function thank(r){
    const time=trail.log.done[r.id];
    const answer=r.talk?.options[trail.log.answers[r.id]];
    return `<p class="rq-accepted">${icon("check")} 報告済み ${time?dateInJapan(time).replaceAll("-","/"):""}</p>
      ${answer?`<b>${r.talk.question}</b><p class="rq-answer">${answer[0]}</p>`:""}
      <p class="rq-message">${answer?answer[1]+"<br>":""}${esc(r.thanks)}</p>
      ${reward(r,true)}
      ${r.reward?.story?`<h4>${district(r.zone).short}の話</h4><p>${tip[r.id]}</p>${areaRow(r,"地図を開く")}`:""}
      ${r.reward?.intro?click('data-rq-who="sora"',icon("person")+" 鳥にくわしいソラさん"):""}
      <p class="rq-note">${r.rule}</p>`;
  }
  function destination(a){
    const {r,start}=a;
    if(r.zone)return areaRow(r,"地図でこのあたりを見る");
    if(start?.target&&api.person(start.target))return click(`data-rq-who="${esc(start.target)}"`,icon("person")+" "+esc(start.call)+"の紹介");
    const [glyph,word]=shortcuts[r.link];
    return click(`data-rq-to="${r.link}"`,icon(glyph)+" "+word+"を開く");
  }
  function details(id,ctx){
    const a=trail.assess(id,ctx);
    const {r,completed,progress,start,ready,active,unlocked}=a;
    const head=`<small>第${r.chapter}章　${r.main?"一緒に進めよう":"寄り道"}</small><h3>${r.title}</h3>`;
    const project={siblings:"family",genus:"genus"}[id]||
      (completed&&({beyond:"campus",stamps:"campus",goldLeaf:"thesis",nextSpring:"thesis"})[id]);
    const label={campus:"キャンパス生物相調査へ",thesis:"卒業研究へ"}[project]||"野帳の仲間を比べる";
    const compare=project?click(`data-rq-project="${project}"`,icon("telescope")+" "+label):"";
    if(completed)return head+thank(r)+compare;
    if(!unlocked){
      const need=chapters[r.chapter-1].min;
      return head+`<p class="rq-message">${need>ctx.bookCount?`野帳に${need}種登録すると、この章に進めるよ。`:"この章の「一緒に進めよう」を上から順に進めてね。"}</p>
        ${r.previous&&need<=ctx.bookCount?click(`data-rq="${r.previous}"`,"前のお願いを見る"):click('data-rq-to="zukan"',"写真図鑑へ")}`;
    }
    const act=ready?(r.talk?
      `<h4>${r.talk.question}</h4>${r.talk.options.map(([label],i)=>click(`data-rq-report="${id}" data-choice="${i}"`,label)).join("")}`:
      click(`data-rq-report="${id}"`,icon("check")+" シオリさんに報告","main")):
      active?"":click(`data-rq-focus="${id}"`,a.started?"このお願いに戻る":"このお願いを進める","main");
    const available=active||a.started||!r.fresh;
    return head+`<p class="rq-message">${esc(r.ask(start))}</p>
      <div class="rq-condition"><b>${r.rule}</b><small>${ready?"報告できるよ":active?"進めているお願い":a.started?"途中から再開できるよ":r.fresh?"引き受けてから数えるよ":"これまでの分も数えるよ"}${progress?"　"+progress:""}</small></div>
      ${act}
      ${!active&&!ready&&trail.log.active?'<p class="rq-note">今のお願いの続きも、後でできるよ。</p>':""}
      ${compare||(!ready&&available?destination(a):"")}
      ${reward(r,false)}`;
  }

  function visit(key){
    if(key==="map")return elsewhere(back=>api.showPlace(null,back));
    if(key==="mail")return elsewhere(back=>api.openPeople(back,"mail"));
    if(key==="people")return elsewhere(api.openPeople);
    if(shortcuts[key])elsewhere(back=>api.openBook(key,back));
  }
  function page(n=0,id=""){
    const again=()=>page(n,id);
    if(!enabled()){
      paint(`<p class="sh-line">${api.local()? "まずは先輩に最初の一枚を見せよう。":"お願いは、ふだんの散歩で進められます。"}</p>${back}`);
      wire(null,again);
      return;
    }
    const ctx=context();
    const body=id?details(id,ctx):n?chapter(n,ctx):book(ctx);
    paint(`<section class="rq">${body}</section>${back}`);
    wire(null,again);
    const root=el.querySelector(".rq");
    root.onclick=e=>{
      const b=e.target.closest("button");
      if(!b||!root.contains(b)||!enabled())return;
      const k=b.dataset;
      if(k.rqChapter)return follow(()=>page(+k.rqChapter));
      if(k.rq)return follow(()=>page(n,k.rq));
      if(k.rqTo)return visit(k.rqTo);
      if(k.rqProject)return elsewhere(back=>api.openStudy("study/projects/"+k.rqProject,back));
      if(k.rqWho&&api.person(k.rqWho))return elsewhere(back=>api.showPerson(k.rqWho,back));
      if(k.rqLook)return elsewhere(back=>api.tryLook(k.rqLook,back));
      if(k.rqPlace)return elsewhere(back=>api.showPlace(k.rqPlace,back));
      if(k.rqFocus||k.rqReport){
        const ok=k.rqFocus?trail.focus(id):trail.report(id,Number(k.choice));
        if(ok)changed(!!k.rqReport);
        again();
      }
    };
  }
  return {page,trail};
}
