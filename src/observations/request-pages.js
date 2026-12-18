import {esc,photo,credit,dateLabel,clueSource} from "../exploration/elements.js";
import {AREA_NAMES,areaIndex,photoLicense} from "../exploration/records.js";
import {volumes,volumeOf,searchWord} from "../progress/field-index.js";
import {icon} from "../ui/icons.js";
import {LINEAGE} from "../games/hunt/hunt-layout.js";
import {photoClue,hidesName,makeTrail,purpose,regularKinds,specialKinds} from "./assignments.js";

export function clueFor(o,mode,kind="") {
  const partial=mode==="expert" || kind==="piece";
  const rank=(LINEAGE[o.taxonId] || LINEAGE[o.spId] || []).filter(Boolean);
  const group=rank.slice(0,2).join("・") || volumes[volumeOf(o)];
  const hidden=hidesName(mode) || kind==="piece";
  const piece=partial && photoLicense(o)?.label==="CC0";
  const show=!partial && photoClue(mode);
  const chars=[...o.name];
  // 体色・生態を未確認のまま書かない。照合済みの分類、名前の形、記録上の共通点だけを手掛かりに。
  const hint=piece ? group+"　写真の一部" :
    hidden ? group+"　"+chars.length+"文字"+(chars.length>1&&mode!=="expert"?"・最後は「"+chars.at(-1)+"」":"") :
    (mode==="normal" ? AREA_NAMES[areaIndex(o)]+"の記録" : "");
  return {hidden,piece,show,hint,group,title:hidden ? group+"の一種" : o.name};
}

export const clueCredit=(o,clue)=>clue.piece?clueSource(o,true):clue.show?credit(o):"";
export function clueImage(o,clue) {
  if(clue.piece)return `<span class="rq-fragment">${photo(o,{mask:true})}</span>`;
  if(clue.show)return photo(o);
  return `<span class="rq-placeholder" aria-hidden="true">${icon("search")}</span>`;
}
export function comparison(records) {
  if(records.length!==2)return "";
  return `<section class="rq-compare"><b>二枚を見比べよう</b><div>${records.map(o=>`<figure>${photo(o)}<figcaption>${dateLabel(o.date)}<br>${AREA_NAMES[areaIndex(o)]}${credit(o)}</figcaption></figure>`).join("")}</div></section>`;
}
const clear=(root)=>root.querySelectorAll(".rq-start").forEach(b=>b.disabled=true);

export function photoRequest(root,o,ctx) {
  const section=document.createElement("div");
  section.className="rq-pick";
  root.append(section);
  function draw() {
    const {person,busy,active}=ctx.desk(o);
    const held=ctx.held(o);
    const full=ctx.full();
    const report=active && ctx.found(person);
    const call=person ? ctx.who(person)+"　"+ctx.where(person) : "";
    const text=report?"報告できるよ。" : active?"このお願いは受けています。":
      full?"いまは5件受けています。":busy?"いまは担当の人が別の依頼を出しています。":"";
    section.innerHTML=`<small>${icon("person")} ${esc(call)}</small>
      ${text ? `<p role="status">${text}${!active?"空いたらここから始められるよ。":""}</p>`:""}
      <div>${full||busy||active?"":`<button type="button" class="rq-start">この一枚で受ける</button>`}
      ${active?"":held ? `<small>${icon("check")} クエストに控えました</small>`:`<button type="button" class="rq-keep">写真を控える</button>`}</div>
      ${!active&&!ctx.touch&&document.pointerLockElement?`<small class="rq-key"><kbd>Ctrl</kbd> を押しながらマウスで選ぶ</small>`:""}
      ${active?"":`<small>${held?"クエストの「控えた写真」から受けられます。":"一度控えれば、もう一度ここに来なくて大丈夫。"}正式な登録は報告のあとです。</small>`}`;
    section.querySelector(".rq-keep")?.addEventListener("click",e=>{e.stopPropagation();ctx.hold(o);draw();});
    section.querySelector(".rq-start")?.addEventListener("click",e=>{
      e.stopPropagation();clear(section);ctx.take(o);draw();
    });
  }
  draw();
}
export function parkedPhotos(ctx) {
  const held=ctx.list("held"),shared=ctx.list("shared");
  if(!held.length&&!shared.length)return "";
  const pane=(items,isShared)=>{
    if(!items.length)return "";
    const title=isShared?"教えてもらった生き物":"控えた写真";
    const text=isShared?"仲間から届いた写真です。自分で現地の目印を開き、お願いを報告すると野帳に残ります。":
      "見つけた場所に戻らなくても、この一枚でお願いを受けられます。";
    return `<details class="rq-park" data-saved="${isShared?"shared":"held"}"><summary>${icon(isShared?"online":"book")} ${title}　${items.length}件</summary>
      <p>${text}</p><div class="rq-rows"></div></details>`;
  };
  return pane(held,false)+pane(shared,true);
}
export function connectParked(root,ctx,preview) {
  for(const pane of root.querySelectorAll(".rq-park[data-saved]")) {
    const shared=pane.dataset.saved==="shared";
    const body=pane.querySelector(".rq-rows");
    let limit=6;
    const draw=()=>{
      const list=ctx.list(pane.dataset.saved);
      body.innerHTML=list.slice(0,limit).map(o=>{
        const {person,busy,active}=ctx.desk(o);
        const who=person?ctx.who(person)+"　"+ctx.where(person):"";
        const status=active?(ctx.found(person)?"報告へ":"受注中"):busy?"担当が依頼中":ctx.full()?"5件受注中":"";
        const accept=!shared&&!status;
        return `<div class="rq-row" data-oid="${o.id}">
          <button type="button" class="rq-check">${photo(o)}<span><b>${esc(o.name)}</b>
          <small>${dateLabel(o.date)}　${AREA_NAMES[areaIndex(o)]}</small><small>${esc(who)}</small></span></button>
          ${accept?`<button type="button" class="rq-start">受ける</button>`:`<small>${shared&&!active?"写真を見る":status}</small>`}
          </div>`;
      }).join("")+(list.length>limit?`<button type="button" class="rq-next">次の6件</button>`:"");
      for(const row of body.querySelectorAll("[data-oid]")){
        const o=list.find(o=>o.id===Number(row.dataset.oid));
        row.querySelector(".rq-check").onclick=e=>{e.stopPropagation();preview(o);};
        const b=row.querySelector(".rq-start");
        if(b)b.onclick=e=>{e.stopPropagation();clear(body);ctx.take(o);};
      }
      const next=body.querySelector(".rq-next");
      if(next)next.onclick=()=>{limit+=6;draw();};
    };
    pane.ontoggle=()=>{if(pane.open)draw();};
    if(pane.open)draw();
  }
}

export function wireOffers(panel,{options,choose,mode,specify,canTake,who,walkTo,study}) {
  const {cards,special,entries}=options();
  if(!cards.length){panel.innerHTML="<p>この季節のお願いは、いまのところありません。</p>";return;}
  const byId=new Map(entries.flatMap(e=>e.records.map(o=>[o.id,o])));
  const list=[];
  function row(plan,free=false) {
    const records=plan.refs.map(ref=>byId.get(ref.id)),o=records[0],i=list.push(plan)-1;
    const clue=clueFor(o,free?"easy":mode,plan.kind);
    const special=specialKinds[plan.kind];
    const description=purpose(plan,records);
    const title=free?o.name:special?"特別なお願い ・ "+special:regularKinds[plan.kind];
    return `<div class="rq-row">
      <button type="button" class="rq-check" data-offer="${i}" aria-expanded="false">
      ${clueImage(o,clue)}<span><b>${esc(title)}</b><small>${esc(free ? AREA_NAMES[areaIndex(o)] : clue.hidden?clue.hint:clue.title)}</small></span>${icon("right")}</button>
      <div hidden>${description?`<p>${esc(description)}</p>`:""}${clueCredit(o,clue)}
        ${canTake?`<button type="button" class="rq-start" data-take="${i}">このお願いを受ける</button>`:
        `<button type="button" class="rq-next" data-visit>${icon("here")} ${esc(who)}に会いに行く</button>`}
      </div></div>`;
  }
  panel.innerHTML=`<p>${canTake?"一つ選んで、内容を確かめよう。":"今は下見ができるよ。受けるときは会いに来てね。"}</p>
    ${!study?cards.map(p=>row(p)).join(""):""}
    ${special.length && (!specify || study!==4)?`<details${study===3?" open":""}><summary>特別なお願いから選ぶ　${special.length}件</summary>${special.map(p=>row(p)).join("")}</details>`:""}
    ${specify&&study!==3?`<details${study===4?" open":""}><summary>自由テーマ ・ 名前で選ぶ</summary>
    <p>この人の専門から一種を選べます。名前を指定した場合は難しさの追加点が付きません。</p>
    <input type="search" aria-label="生き物の名前" placeholder="名前で絞り込む" maxlength="40" autocomplete="off">
    <div class="rq-free"></div></details>`:""}`;
  const search=panel.querySelector("input");
  if(search) {
    const target=panel.querySelector(".rq-free");
    const initial=list.length;
    const draw=()=>{
      list.length=initial;
      target.innerHTML=entries.filter(r=>searchWord(r.name).includes(searchWord(search.value)))
        .map(({records})=>row(makeTrail("free",[records[0]]),true))
        .join("")||"<p>この季節は見つかりません。別の名前を試してみてね。</p>";
    };
    search.oninput=draw;
    const page=search.closest("details");
    page.ontoggle=()=>{if(page.open&&!target.childElementCount)draw();};
    if(page.open)draw();
  }
  const original=panel.closest("#quest")?.querySelector(".q-buttons .primary");
  const reset=()=>{if(original)original.disabled=false;};
  panel.closest(".npc-more")?.addEventListener("toggle",e=>{
    if(original)original.disabled=e.currentTarget.open && !!panel.querySelector("[aria-expanded=true]");
  });
  search?.addEventListener("input",reset);
  panel.onclick=e=>{
    const b=e.target.closest("button");
    if(!b||!panel.contains(b))return;
    e.stopPropagation();
    if(b.hasAttribute("data-offer")) {
      const closed=b.nextElementSibling.hidden;
      for(const other of panel.querySelectorAll("[aria-expanded=true]")){
        other.setAttribute("aria-expanded","false");other.nextElementSibling.hidden=true;
      }
      b.nextElementSibling.hidden=!closed;
      b.setAttribute("aria-expanded",String(closed));
      if(original)original.disabled=closed;
      if(closed)b.nextElementSibling.scrollIntoView({block:"nearest"});
      return;
    }
    if(b.hasAttribute("data-visit"))return walkTo();
    if(canTake && b.hasAttribute("data-take")){
      clear(panel);
      choose(list[Number(b.dataset.take)]);
    }
  };
}

export function weeklyPicks({choices,regions,month},theme,week,canFind) {
  return `<p>今週は「${esc(theme.title)}」。${esc(theme.tip)}</p>
    <b>本日の3種</b><p>大学の暦で、今の季節に近い記録から選んだよ。同じ場所で今も出会えるとは限りません。</p>
    ${choices.map(o=>`<div class="rq-row">
      <button class="rq-check" type="button" data-row-view="${o.id}">${photo(o)}<span><b>${esc(o.name)}</b>
      <small>${dateLabel(o.date)}の観察　${AREA_NAMES[areaIndex(o)]}</small>
      <small>${canFind(o)?"この季節で探せます":"散歩の季節を変えると探せます"}</small></span></button>
      <button class="rq-next" type="button" data-row-keep="${o.id}">見に行く<br>に追加</button></div>`).join("")}
    ${regions.length?`<p>${icon("map")} ${regions[0].got?"記録が少ない場所":"まだ記録がない場所"}　
      <b>${esc(regions[0].name)}</b>　${regions[0].got} / ${regions[0].total}件</p>`:""}
    ${[["season",month+"月の観察カレンダー"],["field","今週の学内観察"],["previous","前年の同じころ"],["added","今週の新着（追加日順）"]].map(([id,title])=>
    `<button class="rq-check rq-week" data-visit-week="${id}" type="button">${icon("book")} ${title}
      <span>${week[id]?week[id].length+"件":""}</span></button>`).join("")}`;
}
