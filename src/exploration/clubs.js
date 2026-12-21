import { askConfirm } from "../ui/confirm.js";
import { icon, illustratedIcon } from "../ui/icons.js";
import { t } from "../locale/i18n.js";
import { confirmCopy } from "../ui/confirm-copy.js";
import {button,attr,back,row,heading,actions,help,esc,figure,choose,empty,dateLabel,photo,photoSource,credits,when} from "./elements.js";
import {FOCUS} from "./party.js";
import {approvedPhoto,dateInJapan,mediaOf,validDay,savedPhoto} from "./records.js";
import {reviewedGroups,example,edition} from "./organizations.js";
import {scenePrint,pictureSteps} from "../ui/trail-guide.js";
const home=()=>back("go","学内の掲示板","clubs");
const caption=g=>g.demo?"ゲームの見本 ・ 実在する団体の告知ではありません":g.name;
const nextEvent=g=>g.event?.day>=dateInJapan(Date.now())?dateLabel(g.event.day)+"　"+g.event.title:"次の予定はまだありません";
function dateBox(value) {
  const today=dateInJapan(Date.now()),last=dateInJapan(Date.now()+30*86400000);
  return when("展示の最終日","until",value||dateInJapan(Date.now()+6*86400000),today,last);
}

export function createClubs(ctx) {
  const {archive,state,send,notice,read,save,go,refresh}=ctx;
  let entries=null,waiting=false,error=false,expireTimer,candidates=[];
  const groups=()=>reviewedGroups(entries,archive.item);
  function sample(){
    return {...example,feature:example.feature.items.every(i=>approvedPhoto(archive.item(i.id),i.media))?example.feature:null,
      question:approvedPhoto(archive.item(example.question.id),example.question.media)?example.question:null};
  }
  const lookup=id=>id===example.id?sample():groups().find(g=>g.id===id);
  function progress(g){
    const item=state.read[g.id];
    if(g.feature && item?.edition===edition(g.feature))return item;
  }
  async function load(){
    if (waiting || entries)return;
    waiting=true;error=false;
    try {
      const r=await fetch("./data/walk-organizations.json",{cache:"no-cache"});
      if (!r.ok)throw Error("list");
      const data=await r.json();
      if (!Array.isArray(data))throw Error("list");
      entries=data;
    }catch{error=true;}
    finally{
      waiting=false;
      if(ctx.route.startsWith("clubs"))refresh(true);
    }
  }
  function prepare(path) {
    if (path.startsWith("clubs"))load();
    if (path==="clubs/gallery" && ctx.net()?.supportsWalk && !ctx.preview())send("gallery");
  }
  const collection=g=>[
    g.feature ? row("cl-feature",g.id,g.feature.title,g.name+" ・ 三枚の特集","photo",progress(g)?.count===3?"読了":""):"",
    g.question ? row("cl-question",g.id,g.question.prompt,g.name+" ・ 一問","telescope"):"",
  ].join("");
  function room(g) {
    return home()+heading(g.name,"here")+help(caption(g))+(g.demo?"":figure(archive.item(g.photo)))+
      help(g.activity)+(g.demo?"":heading("見学と活動日","clock")+help(nextEvent(g))+help(g.visit)+
        `<a target="_blank" rel="noopener noreferrer" href="${esc(g.contact)}">団体の公式連絡先</a><small>掲載確認　${dateLabel(g.confirmed)}</small>`)+
      collection(g);
  }
  function feature(g) {
    const f=g.feature,s=progress(g);
    const count=s?.count||0;
    const o=archive.item(f.items[Math.min(2,count)].id);
    const photos=f.items.map(i=>archive.item(i.id));
    return home()+heading(f.title,"photo")+help(caption(g))+
      '<div class="wx-triptych">'+photos.map((r,i)=>`<button ${attr("zoom",r.id)} type="button" aria-current="${count===i?"step":"false"}">${photo(r)}<small>${count>i?"済 ・ ":""}${i+1}枚目</small></button>`).join("")+'</div>'+
      credits(photos)+
      (count<3?help("写真を開くだけでも読めます。散歩では順に目印の35m以内で写真を開くと次の一枚に進みます。")+
        '<div class="wx-letter"><b>'+esc(f.items[count].look)+'</b>'+figure(o)+
        (s?.active?actions(button("map",o.id,"地図で探す","primary"),button("cl-stop",g.id,"ひと休み")):
          button("cl-start",g.id,count?"続きから歩く":"三枚を探しに行く","primary"))+"</div>":
        heading("三枚の散歩を終えて","check")+help(g.activity)+row("cl-room",g.id,g.name+"へ","活動をもう少し見る","here"))+
      `<details><summary>三つの着眼点を読む</summary>${f.items.map((p,i)=>help((i+1)+"　"+p.look)).join("")}</details>`;
  }
  function question(g) {
    const q=g.question,choice=state.read["q."+g.id];
    const pick=choice?.edition===edition(q)?choice.pick:-1;
    return home()+heading(q.prompt,"telescope")+help(caption(g))+figure(archive.item(q.id))+
      actions(...q.choices.map((word,i)=>button("cl-answer",i,word,i===pick?"primary":"")))+
      (q.choices[pick]?`<div class="wx-letter"><b>${esc(q.author)}の見方</b><p>${esc(q.answer)}</p>
        <b>${g.demo?"次の散歩で":"研究紹介"}</b><p>${esc(q.research)}</p></div>`+row("cl-room",g.id,g.name,"活動を見る","here"):"");
  }

  function selectable() {
    const group=ctx.live,r=group?.round;
    const current=r && !["race","pair"].includes(r.mode) && group.host===ctx.net()?.myId
      ? r.card.photos.filter((id,i)=>savedPhoto(archive,id,r.card.media?.[i])) : [];
    const previous=candidates.filter(([id,media])=>approvedPhoto(archive.item(id),media)).map(([id])=>id);
    return [...new Set([...current,...previous])].map(archive.item).filter(Boolean);
  }
  function gallery() {
    const now=Date.now(),net=ctx.net();
    const open=net?.supportsWalk && !ctx.preview();
    const choices=open?selectable():[];
    const canSubmit=choices.length>0;
    const list=ctx.gallery.filter(o=>o.expiry>now && approvedPhoto(archive.item(o.photo),o.media));
    const mine=list.find(x=>x.mine);
    const path = pictureSteps([
      [scenePrint("team"),"班を作る","仲間を誘う"],
      [scenePrint("walk"),"一枚を選ぶ","班のビンゴから"],
      [scenePrint("board"),"展示する","確認が済んだら公開"],
    ]);
    if(!open)return home()+heading("散歩の一枚展","photo")+path+empty("オンラインで班を作り、ビンゴで選んだ写真を一枚、展示に出せます。");
    const choosePhoto=()=>button("go","clubs/submit",mine?"別の一枚に替える":"すべての候補を見る","primary");
    const exhibit=x=>{
      const title=x.ok?"公開中":"確認待ち";
      return `<article class="wx-article cl-exhibit">
        <header><b class="cl-state${x.ok?" public":""}">${icon(x.ok?"check":"clock")}${title}</b>
        ${x.mine?"<strong>自分の展示</strong>":""}<small>${t("{day}まで",{day:dateLabel(dateInJapan(x.expiry-1))})}</small></header>
        ${figure(archive.item(x.photo))}
        <p class="cl-focus">${illustratedIcon("search")} 注目点 <b>${esc(FOCUS[x.focus])}</b></p>
        ${actions(x.mine&&canSubmit?choosePhoto():"",
          x.mine?button("cl-edit",x.key,"期限を変更"):"",
          !x.ok && net.isDev?button("cl-publish",x.key,"内容を確認して公開","primary"):"",
          x.mine||net.isDev?button("cl-withdraw",x.key,"展示を取り下げる","quiet"):"")}</article>`;
    };
    const guide=`<details class="cl-guide"><summary>${icon("info")} 展示の条件と公開範囲</summary>`+
      help("確認を終えた作品だけを、指定した最終日まで公開します。本人の実地メモや班の名前は出ません。")+
      help("班の共有盤から主催者が一枚を選べます。班を抜けた後も同じタブなら24時間、直近の盤から選べます。")+"</details>";
    return home()+heading("散歩の一枚展","photo")+
      (mine?exhibit(mine):"")+
      (!canSubmit&&!list.length?path+empty("今、一般公開中の写真はありません。"):"")+
      (!mine && canSubmit ? heading("班の写真から一枚を選ぶ","together")+galleryChoices(choices.slice(0,3)):"")+
      actions(!mine && choices.length>3 ? choosePhoto():"",button("cl-refresh","","更新する"))+
      guide+list.filter(x=>!x.mine).map(exhibit).join("")+
      groups().filter(g=>g.event?.day>=dateInJapan(now)).map(g=>row("cl-room",g.id,g.name,nextEvent(g),"clock")).join("");
  }
  function galleryChoices(pics){
    return `<div class="cl-candidates">${pics.map((o,i)=>`
      <button type="button" ${attr("cl-photo",o.id)}>
        ${photo(o,{large:i<3})}<span>${esc(o.name)}${icon("back")}</span>
      </button>`).join("")}</div>`+credits(pics);
  }
  function submit(path) {
    const top=back("go","一枚展","clubs/gallery");
    const pics=selectable();
    if (path==="submit") return top+heading("班から一枚","photo")+
      help("みんなで選んだ一枚を押してください。主催者が展示できるのは一枚です。")+
      (pics.length?galleryChoices(pics):empty("班の盤にまだ写真がありません。"));
    const editing=path==="expiry",x=ctx.gallery.find(x=>x.key===ctx.value && x.mine);
    const o=editing?(approvedPhoto(archive.item(x?.photo),x?.media)?archive.item(x.photo):null):pics.find(o=>o.id===ctx.value);
    if (!o)return top+empty("この写真は選べません。");
    return top+heading(editing?"展示期間の変更":"この写真を展示する","photo")+figure(o)+
      (editing?"":choose("注目点","focus",FOCUS.map((f,i)=>[i,f]),0))+
      dateBox(editing?dateInJapan(x.expiry-1):null)+
      (editing?help("変更すると、再び確認待ちになります。"):ctx.gallery.some(x=>x.mine)?help("前の一枚は取り下げ、新しい写真に入れ替えます。"):"")+
      help("この端末の同じブラウザで、あとから取り下げられます。保存データを消すと管理できなくなります。")+
      button(editing?"cl-expiry":"cl-submit",ctx.value,"確認を依頼する","primary");
  }
  function page(path) {
    if (path==="gallery")return gallery();
    if (["submit","expiry","photo"].includes(path))return submit(path);
    const group=lookup(ctx.value);
    if(group && path==="room")return room(group);
    if(group?.feature && path==="feature")return feature(group);
    if(group?.question && path==="question")return question(group);
    const list=groups(),demo=sample();
    const first=demo.feature?.items[0]??demo.question;
    const picture=first&&archive.item(first.id);
    return `<div class="trail-greeting">${scenePrint("board")}<h3>観察会と一枚展</h3></div>`+
      row("go","bingo/new/event","観察会のビンゴ","主催者が三つのお題を選ぶ","star")+
      row("go","clubs/gallery","散歩の一枚展","班で選んだ写真と注目点","photo")+
      (list.length ? heading("サークル・研究室","here") : "")+
      (list.map(g=>row("cl-room",g.id,g.name,nextEvent(g),"here")+collection(g)).join("")||
        (error?button("cl-load","","団体の案内を読み直す"):waiting ? empty("団体の案内を読み込んでいます") : ""))+
      (picture?heading("シオリさんと試してみる","book")+
        `<div class="wx-sample">
          <button type="button" ${attr("zoom",picture.id)} aria-label="見本の写真を拡大">${photo(picture,{large:true})}${icon("search")}</button>
          <div><b>${esc(first.look||first.prompt)}</b><small>学内の観察　${dateLabel(picture.date)}</small>
          <small>${photoSource(picture)}</small><small>ここからはゲームの見本です。</small></div>
        </div>`+collection(demo):"");
  }
  function action(cmd,v,b) {
    if(cmd==="cl-load")return load().then(refresh);
    if(cmd==="cl-room")return go("clubs/room",v);
    if(cmd==="cl-feature")return go("clubs/feature",v);
    if(cmd==="cl-question")return go("clubs/question",v);
    if(cmd==="cl-answer") {
      const q=lookup(ctx.value)?.question,pick=Number(v);
      if(!q?.choices[pick])return;
      state.read["q."+ctx.value]={pick,edition:edition(q)};
      save();return refresh();
    }
    if(cmd==="cl-start" || cmd==="cl-stop"){
      const g=lookup(v);
      if (!g?.feature)return;
      for (const r of Object.values(state.read)) if(r?.active)r.active=false;
      state.read[v]={active:cmd==="cl-start",count:progress(g)?.count||0,edition:edition(g.feature),ids:g.feature.items.map(i=>i.id)};
      save();return refresh();
    }
    if (cmd==="cl-photo")return go("clubs/photo",Number(v));
    if (cmd==="cl-edit")return go("clubs/expiry",v);
    if (cmd==="cl-refresh")return send("gallery");
    if (cmd==="cl-publish"||cmd==="cl-withdraw"){
      const publish=cmd==="cl-publish";
      return askConfirm(confirmCopy(publish?"publish":"withdraw")).then(yes=>{
        if(yes && ctx.gallery.some(x=>x.key===v))send(publish?"publish":"withdraw",{key:v});
      });
    }
    if(cmd==="cl-expiry"||cmd==="cl-submit"){
      const day=read("until"),now=Date.now();
      if(!validDay(day,now+30*86400000)||day<dateInJapan(now))return notice("今日から30日先までの日付を指定してください。");
      const until=Date.parse(day+"T00:00:00+09:00")+86400000;
      const editing=cmd==="cl-expiry";
      const current=()=>ctx.gallery.find(x=>x.mine&&x.expiry>Date.now());
      const own=current(), target=editing?archive.item(own?.photo):selectable().find(o=>o.id===Number(v));
      const focus=Number(read("focus"));
      if(!target || (editing && (own?.key!==v || !approvedPhoto(target,own.media))))return notice("この写真は選べません。");
      const check=editing?confirmCopy("changeExpiry",{name:target.name,day:dateLabel(day),published:own.ok}):
        confirmCopy("submitPhoto",{name:target.name,day:dateLabel(day),focus:t(FOCUS[focus]),replace:!!own});
      return askConfirm(check).then(yes=>{
        if(!yes || !b.isConnected || !ctx.bookOpen())return;
        const next=current();
        if(next?.key!==own?.key || next?.ok!==own?.ok || next?.expiry!==own?.expiry ||
            (!editing && !selectable().some(o=>o.id===target.id && mediaOf(o)===mediaOf(target)))){
          go("clubs/gallery");
          return notice("展示が更新されました。写真と期限をもう一度確認してください。");
        }
        if(editing)send("expiry",{key:v,until});
        else send("submit",{id:target.id,media:mediaOf(target),focus,until});
      });
    }
  }
  function receive({list,action,event,key,candidates:previous}){
    if(event==="withdrawn") {
      if (!ctx.gallery.some(o=>o.key===key))return;
      ctx.gallery=ctx.gallery.filter(o=>o.key!==key);
    } else {
      candidates=previous||[];
      ctx.gallery=list.filter(o=>approvedPhoto(archive.item(o.photo),o.media));
    }
    clearTimeout(expireTimer);
    function expire(){
      const now=Date.now(),n=ctx.gallery.length;
      ctx.gallery=ctx.gallery.filter(o=>o.expiry>now);
      if(n!==ctx.gallery.length && ctx.route==="clubs/gallery")refresh(true);
      if(ctx.gallery.length)expireTimer=setTimeout(expire,Math.min(2147483000,Math.min(...ctx.gallery.map(o=>o.expiry))-now+1));
    }
    expire();
    if (ctx.bookOpen() && (action==="submit" && ctx.route==="clubs/photo" || action==="expiry" && ctx.route==="clubs/expiry")) {
      go("clubs/gallery");notice("確認を依頼しました。公開前の作品は主催者と確認担当だけに見えます。");
    } else if (ctx.route==="clubs/gallery")refresh(true);
  }
  function observe(o){
    for (const [id,r] of Object.entries(state.read)) {
      if(!r?.active || r.ids?.[r.count]!==o.id)continue;
      const g=lookup(id);
      if(!g || !progress(g))continue;
      r.count++;if(r.count>=3)r.active=false;
      ctx.ui.showToast("三枚の特集　"+r.count+"/3 ・ "+(r.active?"次の写真は学内の掲示板へ":"団体の活動紹介へ"),3000);
    }
  }
  if(Object.values(state.read).some(r=>r?.active))load();
  return {prepare,action,page,receive,observe};
}
