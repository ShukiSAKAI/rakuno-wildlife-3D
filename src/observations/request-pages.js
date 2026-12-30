import {esc,photo,credit,dateLabel,clueSource} from "../exploration/elements.js";
import {AREA_NAMES,areaIndex,photoLicense,FIELD_NAMES} from "../exploration/records.js";
import {volumes,volumeOf,searchWord} from "../progress/field-index.js";
import {icon,illustratedIcon} from "../ui/icons.js";
import {seasonStart} from "../exploration/annual-calendar.js";
import {LINEAGE} from "../games/hunt/hunt-layout.js";
import {photoClue,maskedTask,makeTrail,purpose,regularKinds,specialKinds} from "./assignments.js";

export function clueFor(o,mode,kind="") {
  const partial=kind==="piece" || mode==="expert"&&kind!=="riddle";
  const rank=(LINEAGE[o.taxonId] || LINEAGE[o.spId] || []).filter(Boolean);
  const group=rank.slice(0,2).join("・") || volumes[volumeOf(o)];
  const hidden=maskedTask(mode,kind);
  const piece=partial && photoLicense(o)?.label==="CC0";
  const show=!hidden && photoClue(mode);
  const chars=[...o.name];
  // 体色・生態を未確認のまま書かない。照合済みの分類、名前の形、記録上の共通点だけを手掛かりに。
  const last=hidden && !piece && chars.length>1 && mode!=="expert" ? chars.at(-1) : "";
  const hint=piece ? group+"　写真の一部" :
    hidden ? group+"　"+chars.length+"文字"+(last?"・最後は「"+last+"」":"") :
    (mode==="normal" ? AREA_NAMES[areaIndex(o)]+"の記録" : "");
  return {hidden,piece,show,hint,group,last,letters:hidden && !piece ? chars.length : 0,title:hidden ? group+"の一種" : o.name};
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
    const full=ctx.full(o);
    const report=active && ctx.found(person);
    const call=person ? ctx.who(person)+"　"+ctx.where(person) : "";
    const text=report?"報告できるよ。" : active?"このお願いは受けています。":
      full?"いまは5件を探索中です。":busy?"いまは担当の人が別の依頼を出しています。":"";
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
        const {person,busy,active,paused}=ctx.desk(o);
        const who=person?ctx.who(person)+"　"+ctx.where(person):"";
        const status=active?(ctx.found(person)?"報告へ":"受注中"):paused?"中断・休止":busy?"担当が依頼中":ctx.full(o)?"5件探索中":"";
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

export function requestBenefit(hidden,records,registered,owned){
  if(hidden)return "初登録なら調査ポイント10点、同じ種類の新しい写真は1件4点";
  if(!registered(records[0].name))return "野帳に初登録で調査ポイント10点";
  return records.some(r=>!owned(r))?"新しい写真1件につき調査ポイント4点":"登録済みの写真。報告すると依頼主と仲よくなれます";
}

export function wireOffers(panel,{options,choose,mode,specify,canTake,who,walkTo,study,owned=()=>false,registered=()=>false,
  t,speciesName,hiddenHint,difficultyName}) {
  const {cards,special,entries}=options();
  if(study===3)special.sort((a,b)=>Number(b.kind==="riddle")-Number(a.kind==="riddle"));
  if(!cards.length){panel.innerHTML="<p>この季節のお願いは、いまのところありません。</p>";return;}
  const byId=new Map(entries.flatMap(e=>e.records.map(o=>[o.id,o])));
  const list=[];
  function row(plan,free=false) {
    const records=plan.refs.map(ref=>byId.get(ref.id)),o=records[0],i=list.push(plan)-1;
    const clue=clueFor(o,free?"easy":mode,plan.kind);
    const special=specialKinds[plan.kind];
    const description=purpose(plan,records,t);
    const title=free?speciesName(o):special?t("特別なお願い ・ {kind}",{kind:t(special)}):t(regularKinds[plan.kind]);
    const subtitle=free?esc(t(AREA_NAMES[areaIndex(o)])):clue.hidden?hiddenHint(clue):esc(speciesName(o));
    const steps=t("{difficulty}　目印を{count}か所で開いて報告",{difficulty:difficultyName(free?"easy":mode),count:records.length});
    return `<div class="rq-row">
      <button type="button" class="rq-check" data-offer="${i}" aria-expanded="false">
      ${clueImage(o,clue)}<span><b>${esc(title)}</b><small>${subtitle}</small></span>${icon("right")}</button>
      <div hidden>${description?`<p>${esc(description)}</p>`:""}${clueCredit(o,clue)}
        <p class="rq-benefit">${esc(steps)}<br>${esc(t(requestBenefit(clue.hidden,records,registered,owned)))}</p>
        ${canTake?`<button type="button" class="rq-start" data-take="${i}">このお願いを受ける</button>`:
        `<button type="button" class="rq-next" data-visit="${i}">${icon("here")} ${esc(t("{name}に会いに行く",{name:who}))}</button>`}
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
      const word=searchWord(search.value);
      target.innerHTML=entries.filter(r=>searchWord(r.name).includes(word)||searchWord(speciesName(r.records[0])).includes(word))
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
    if(b.hasAttribute("data-visit"))return walkTo(list[Number(b.dataset.visit)]);
    if(canTake && b.hasAttribute("data-take")){
      clear(panel);
      choose(list[Number(b.dataset.take)]);
    }
  };
}

export function weeklyPicks({choices,regions,month},week,canFind,saved,focus){
  const pick=({o,subject})=>{
    const added=saved(o.name);
    const info=week.range?.get(o.name);
    const start=info&&seasonStart(info.rows,subject,week.today);
    const period=subject.group==="鳥"?"この渡来期":"今年";
    const when=start?`<p>${esc(o.name)}　${period}の初記録 <b>${dateLabel(start.first)}</b>
      <small>対象期間　${dateLabel(start.from)}〜${dateLabel(start.until)}</small></p>`:"";
    if(when)firsts.push(when);
    const line=`${photo(o)}<span><b>${esc(o.name)}</b>
      <small>${esc(subject.theme)}</small><small>${dateLabel(o.date)} 観察</small></span>`;
    return `<div class="rq-observe">
      <div class="rq-row">
      ${subject.broad?`<div class="rq-check">${line}</div>`:`<button type="button" class="rq-check" data-row-view="${o.id}">${line}</button>`}
      <button class="rq-next" type="button" data-row-keep="${o.id}" aria-label="${esc(o.name)}を${added?"追加済み":"見に行くリストに追加"}" ${added?"disabled":""}>${added?"追加済み":"見に行く<br>に追加"}</button>
      </div>
      <p>${esc(subject.tip)}</p>
      <small>${subject.broad?"詳しい場所の案内は控えています。":canFind(o)?"今のゲームの季節で探せます。":"この写真はゲームの別の季節に出ます。"}</small>
      ${subject.broad?clueSource(o):credit(o)}</div>`;
  };
  const firsts=[];
  const date=d=>Number(d.slice(5,7))+"月"+Number(d.slice(8))+"日";
  const links=[["go","見に行くリスト"],["season",month+"月の生き物"],["field","今週の学内観察"],["added","今週の新着"],["previous","前年の同じころ"]];
  return `<h4>${date(week.from)}〜${date(week.until)}　今週の${choices.length?choices.length+"種":"観察"}</h4>
    <p>${choices.length?"実際のキャンパスで探すヒントです。見られる時期は年によって変わります。":"今週の候補はありません。学内の観察記録から次の一種を探せます。"}</p>
    ${choices.map(pick).join("")}
    ${firsts.length?`<details class="rq-firsts"><summary>学内での最初の観察を振り返る</summary>
      <small>${dateLabel(week.asOf)}までに収録した公開記録での最初の日です。後から記録が加わると変わります。開花や繁殖を確認した日とは限りません。</small>
      ${firsts.join("")}</details>`:""}
    ${links.map(([id,title])=>`<button class="rq-check rq-week" data-visit-week="${id}" type="button">${illustratedIcon(({go:"walk",season:"leaf",field:"book",added:"photo",previous:"history"})[id])} ${title}
      <span>${Array.isArray(week[id])?week[id].length+"件":""}</span></button>`).join("")}
    <button type="button" class="rq-check rq-week" data-visit-week="focus">${illustratedIcon("compass")} ゲームで深める分野 <span>${esc(FIELD_NAMES[focus]||"おまかせ")}</span></button>
    ${regions.length?`<p>${icon("map")} 野帳で写真が少ない場所　<b>${esc(regions[0].name)}</b>　${regions[0].got} / ${regions[0].total}件</p>`:""}`;
}
