import {profiles} from "./profiles.js";
import {message,moment} from "./correspondence.js";
import {approvedPhoto} from "../../exploration/records.js";

export const tiers=[[0,"はじめまして"],[1,"顔見知り"],[3,"なかよし"],[6,"親友"],[10,"大の仲よし"]];
export const tierOf=reports=>tiers.findLastIndex(([at])=>reports>=at);
export const privileges=["","お願いを下見できる","手紙で報告できる","手紙で引き受けられる","名前でお願いを選べる"];
export function relations(reports){
  const k=tierOf(reports),step=tiers[k+1];
  const more=step?step[0]-reports:0;
  return {k,label:tiers[k][1],more,benefit:privileges[k],
    next:step?`あと${more}回で「${step[1]}」。${privileges[k+1]}よ。`:""};
}

export function openingHint(n,doneCount,available,appearance=""){
  const {unlockAfter,hours,chance}=n.def;
  if(!available&&unlockAfter>doneCount)return `あと${unlockAfter-doneCount}件、お願いを報告すると会えるよ。`;
  if(hours)return `散歩の時刻が${hours[0]}時から${hours[0]>hours[1]?"翌朝":""}${hours[1]}時までの間に会えるよ。`;
  if(chance)return available?"ときどき遊びに来るよ。今日は会える日。":"ときどき遊びに来るよ。次の散歩で探そう。";
  if(!available)return "別の時間にのぞいてみよう。";
  if(appearance)return "目印は"+appearance;
  return n.isDog?"飼い主と散歩中。近くで声をかけよう。":"近くで名前の札を選んで声をかけよう。";
}

// 確認できた報告だけをたどる。既存の進行には写真も時刻も残っていないことがある。
export function memories({id,inSeason,saves,book,papers,allow}) {
  const sent=papers.find(l=>l.who===id&&(l.kind==="thanks"||l.kind==="reply")&&
    saves[l.season]?.[id]?.done?.includes(l.name)&&allow(l.name));
  if(sent)return sent.name;
  const last=saves[inSeason]?.[id]?.done?.findLast(allow);
  if(last)return last;
  return Object.keys(book).reverse().find(name=>book[name].npc===id&&!book[name].shown&&allow(name));
}

export function smallTalk(n,ctx){
  const previous=ctx.remembered(n);
  return moment(n.def,{hour:ctx.hour(),weather:ctx.weather(),reports:ctx.count(n),previous,
    notice:previous?ctx.notice(previous):null});
}

// 受けたときの季節と番号も見る。同名の次のお願いとは別の封筒として扱う。
const sameRequest=(l,s,season,name)=>l.kind==="notice"&&season===l.season&&!!name&&s.at===l.reference&&
  (!l.name||name===l.name);
export const stillOpen=(l,s,season)=>sameRequest(l,s,season,s.active);

export function readLetter(l,n,ctx) {
  const s=ctx.st(n),season=ctx.season(),open=stillOpen(l,s,season);
  const paused=!open&&sameRequest(l,s,season,s.paused);
  const reported=l.kind==="reply"||l.kind==="thanks";
  const saved=reported&&ctx.reported(n,l.season,l.name);
  const peer=l.kind==="introduce"&&l.recipient===profiles[n.def.id]?.friend?ctx.get(l.recipient):null;
  const study=l.kind==="study"&&[3,4].includes(l.degree)&&ctx.relation(n).k>=l.degree;
  const available=peer ? ctx.here(peer) : study ? ctx.offers(n)&&!ctx.busy() : open;
  const named=saved||open&&ctx.visible(n);
  const species=named&&l.name&&ctx.allow(l.name)?l.name:"";
  const item=saved&&l.degree&&ctx.gifts(n).find(g=>g.tier===l.degree);
  const record=species&&saved&&ctx.byId(l.record);
  const picture=record&&record.name===species&&ctx.visibleRecord(record)&&approvedPhoto(record,l.part)?record:null;
  const relation=item&&tiers[l.degree]?.[1];
  const lines=message(l,{species,available,relation,gift:item?.item,
    subject:peer&&ctx.known(peer)?ctx.call(peer):null,where:peer?ctx.where(peer):null,
    focus:peer&&profiles[peer.def.id]?.focus});
  return {open,paused,available,lines,picture,peer,study,item};
}
