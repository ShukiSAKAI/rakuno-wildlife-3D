import {icon} from "../../ui/icons.js";
import {illustration} from "../../ui/field-art.js";
import {photo,credit,esc} from "../../exploration/elements.js";
import {dateInJapan} from "../../exploration/records.js";
import {clueImage,clueCredit} from "../request-pages.js";
import {photoSize} from "../../walk/walk-photos.js";
import {profiles} from "./profiles.js";
import {portrait} from "./photographs.js";
import {noteTitle} from "./correspondence.js";

const tones={Aves:"sky",Plantae:"fern",Mammalia:"clay",Insecta:"ochre",
  Amphibia:"pond",Reptilia:"pond",Fungi:"clay",Arachnida:"ochre"};
export const hue=n=>n.isDog?"clay":n.def.game?"fern":tones[n.def.groups?.[0]]||"plum";
export const sign=n=>icon(n.def.face)||icon("leaf");
export const envelope=(open=false)=>`<i aria-hidden="true" class="pp-envelope${open?" pp-open":""}"></i>`;
export const action=(key,value="")=>`data-pp="${key}" data-who="${esc(value)}"`;
export const arrow=`<i class="pp-arrow" aria-hidden="true"></i>`;
export const row=(key,id,label,hint,glyph="book",more="")=>`<button type="button" class="pp-row" ${action(key,id)}>
    ${glyph==="mail"?envelope():icon(glyph)}<span><b>${esc(label)}</b>${hint?`<small>${esc(hint)}</small>`:""}</span>${more}${arrow}</button>`;
export const button=(key,label,glyph,id="",primary=false)=>`<button type="button" class="pp-tool${primary?" pp-primary":""}" ${action(key,id)}>${glyph==="mail"?envelope():icon(glyph)}${esc(label)}</button>`;
export const banner=(label,glyph)=>`<h3 class="pp-marker">${icon(glyph)}${esc(label)}</h3>`;
export const intro=text=>`<p class="pp-help">${esc(text)}</p>`;
const blank='草木の観察';
// 会うまで名前も顔も伏せる。得意な分野を示す絵だけを手掛かりにする。
const clueArt={bird:"songbird",eagle:"fly",leaf:"leaf",tree:"tree",pine:"tree",sakura:"season",flower:"season",
  photo:"photo",cow:"buddy",grad:"notes",here:"sign",book:"book",telescope:"compare",chart:"chart",
  medal:"medal",quest:"quest",search:"lens",run:"boot"};
const mystery=n=>`<span class="pp-unknown" aria-hidden="true">
  ${Object.hasOwn(clueArt,n.def.face)?illustration(clueArt[n.def.face]):sign(n)}
</span>`;
export function arrival(n,ctx){
  const here=ctx.here(n),report=ctx.state(n)==="found";
  return `<small class="pp-present${here?" pp-here":""}">${report?"報告できる":here?"今、会える":"留守"}</small>`;
}
export function personRow(n,ctx) {
  const d=n.def,known=ctx.known(n),r=ctx.relation(n),where=ctx.where(n);
  const first=known?d.name:profiles[d.id]?.focus||blank;
  const second=profiles[d.id]?.focus;
  const active=ctx.state(n)==="active",hint=active?"お願いを受けています":where;
  return `<button type="button" class="pp-resident pp-row" ${action("profile",d.id)} data-hue="${hue(n)}">
    ${known?portrait(n):mystery(n)}
    <span><b>${esc(first)}</b>${known&&second?`<small>${esc(second)}</small>`:""}<small>${esc(hint)}</small></span>
    <span class="pp-point">${arrival(n,ctx)}${known&&r.k?`<small>${icon("heart")} ${esc(r.label)}</small>`:""}</span>${arrow}</button>`;
}

export function heading(n,ctx,known=true){
  const d=n.def,r=ctx.relation(n),bio=profiles[d.id];
  return `<div class="pp-id" data-hue="${hue(n)}">
      ${known?portrait(n):mystery(n)}
      <div><small>${sign(n)} ${esc(bio?.focus||blank)}</small><strong>${known?esc(d.name):"まだ会っていない人"}</strong>
      <small>${esc(known?d.role:"近くで名前の札を選んでみよう")}</small>
      ${known&&(!d.game||ctx.count(n))?`<span class="pp-heart">${icon("heart")} ${esc(r.label)} <small>報告 ${ctx.count(n)}回</small></span>`:""}</div></div>`;
}
// 読めなかった写真が白い点として残るのを防ぐ。切り抜きは再試行しても全体を開かない。
export function photoFailures(main){
  main.addEventListener("error",event=>{
    const img=event.target;
    if(!img.matches?.("img.wx-pic")||!main.contains(img))return;
    const frame=img.closest(".pp-subject,.pp-picture");
    if(!frame)return;
    const alternate=photoSize(img.src,"medium");
    if(!img.dataset.retried&&alternate!==img.src){
      img.dataset.retried="1";
      img.hidden=false;
      img.src=alternate;
      return;
    }
    const zoom=img.closest("button"),target=zoom||img.closest(".rq-fragment");
    if(!target||target.hidden)return;
    const retry=document.createElement("button");
    retry.type="button";
    retry.className="pp-retry";
    retry.innerHTML=icon("photo")+"<span>写真を<br>読み直す</span>";
    target.hidden=true;
    target.after(retry);
    retry.onclick=e=>{
      e.stopPropagation();
      retry.remove();
      target.hidden=false;
      img.hidden=false;
      delete img.dataset.retried;
      img.src=photoSize(img.src,"small");
    };
  },true);
}
export function picture(o){
  if(!o)return "";
  return `<div class="pp-picture"><button type="button" ${action("zoom",o.id)} aria-label="${esc(o.name)}の写真を拡大する">${photo(o)}</button>
    <div><b>${esc(o.name)}</b>${o.date?`<small>学内での観察日　${esc(o.date)}</small>`:""}${credit(o)}</div></div>`;
}
export function scenePhoto(n,ctx,card,record){
  if(!card)return "";
  const image=!record||!card.url?"":card.piece?clueImage(record,card):
    `<button type="button" ${action("zoom",record.id)} aria-label="写真を拡大する">${photo(record,{urgent:true})}</button>`;
  return `<div class="pp-subject">
    ${image}
    <div><small>${esc(card.label)}</small><b>${esc(card.name)}</b><small>${esc(card.caption)}</small>
    ${image?clueCredit(record,{piece:card.piece,show:true}):""}</div></div>`;
}

const stamp=l=>`<time class="pp-stamp">${esc(dateInJapan(l.at).replaceAll("-","."))}</time>`;
export function mailRow(l,n,ctx) {
  return `<button type="button" class="pp-row pp-mail" ${action("read",l.n)} data-hue="${hue(n)}">
    ${envelope(l.read)}<span><b>${esc(noteTitle(l))}</b><small>${esc(ctx.call(n))}から</small></span>
    <span class="pp-point">${!l.read?'<small class="pp-unread">未読</small>':""}${stamp(l)}</span>${arrow}</button>`;
}
export function letter(l,n,ctx,content){
  const {lines:[title,...lines],picture:o}=content;
  return `<div class="pp-memo" data-hue="${hue(n)}"><div>${portrait(n)}
      <span><b>${esc(title)}</b><small>${esc(ctx.call(n))}より</small></span>${stamp(l)}</div>
      ${lines.filter(Boolean).map(t=>`<p>${esc(t)}</p>`).join("")}${o?picture(o):""}</div>`;
}
export function receipt(n,ctx,page,reply,body) {
  const story=page?.storyEntry;
  const details=reply?`<div class="q-body pp-response">${body}</div>`:
    `${page?.warning||""}${page?.card?`<details class="npc-more pp-expand"><summary>${esc(page.more)}</summary>
      <div class="q-body">${body}</div></details>`:""}`;
  return `${reply?letter(reply,n,ctx,ctx.read(reply,n)):`${heading(n,ctx)}
      <p class="pp-chat">${esc(page.line)}</p>${scenePhoto(n,ctx,page.card,page.record)}`}
    ${!reply&&(page.gift||page.points>0)?`<div class="pp-thanks">${icon("gift")}
      ${page.points>0?`<b>調査ポイント ＋${page.points}点</b>`:""}
      ${page.gift?`<span>おみやげ「${esc(page.gift)}」</span>`:""}</div>`:""}
    ${page.benefit?`<p class="rq-benefit">${esc(page.benefit)}</p>`:""}
    ${details}
    ${story?row("story",n.def.id,story.title,story.label,"book"):""}
    ${reply?row("profile",n.def.id,ctx.call(n),"紹介とお礼","person"):
      `<div class="pp-pair">${button("talk","雑談する","chat",n.def.id)}
        ${button("profile","紹介とお礼","person",n.def.id)}</div>`}`;
}
