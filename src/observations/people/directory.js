import {icon} from "../../ui/icons.js";
import {illustration} from "../../ui/field-art.js";
import {esc} from "../../exploration/elements.js";
import {readingPlace} from "../../ui/sheet.js";
import {openPhotoZoom} from "../photo-zoom.js";
import {searchWord} from "../../progress/field-index.js";
import {profiles} from "./profiles.js";
import {timeName} from "./correspondence.js";
import {smallTalk,readLetter} from "./connections.js";
import {action,row,button,banner,intro,heading,arrival,personRow,mailRow,picture,letter,receipt,photoFailures} from "./stationery.js";

// 名簿・人物・封筒に同じ画面と戻り方を使う。過去の画面は表示だけを復元し、受注・報告を実行しない。
export function peopleDirectory(ctx){
  const {post,call,get,st,known,here,where,hint,relation,state}=ctx;
  const paper={...ctx,read:(l,n)=>readLetter(l,n,ctx)};
  const noticeCount=()=>post.unread?`<em class="pp-count">${post.unread}通</em>`:"";
  function accessible(){
    return ctx.persist() ? post.data.letters.filter(l=>get(l.who)) : [];
  }
  function sendSeason(){
    const season=ctx.wear();
    if(!ctx.persist()||post.data.seasons[season])return;
    const list=ctx.people.filter(n=>known(n)&&!n.def.game&&ctx.count(n)>0).sort((a,b)=>ctx.count(b)-ctx.count(a));
    const who=list[0]||ctx.people.find(n=>known(n)&&n.def.game==="guide");
    if(who)post.seasonal(who.def.id,season);
  }
  function root(back=null,tab="met",search="",restore=null){
    sendSeason();
    const all=ctx.people;
    const met=all.filter(known),others=all.filter(n=>!known(n)),mail=tab==="mail";
    const index=mail?accessible():[...(tab==="met"?met:others)];
    if(!mail){
      const priority=n=>state(n)==="found"?0:state(n)==="active"?1:here(n)?2:3;
      index.sort((a,b)=>priority(a)-priority(b)||ctx.distance(a)-ctx.distance(b));
    }
    const tabs=[["met","会った人",met.length],["new","これから",others.length],["mail","手紙",post.unread||""]];
    const rail=`<div class="pp-tabs" role="group" aria-label="目次">${tabs.map(([id,label,total])=>
      `<button type="button" ${action("tab",id)} aria-pressed="${id===tab}">${label}${total!==""?`<small>${total}</small>`:""}</button>`).join("")}</div>`;
    const placeholder=mail?"差出人で絞り込む":tab==="met"?"名前・得意分野・場所":"興味のある分野・場所";
    const body=`<div class="pp-search" ${index.length?"":"hidden"}><label class="pp-find">${icon("search")}<input type="search" placeholder="${placeholder}" aria-label="${placeholder}" value="${esc(search)}" maxlength="30" autocomplete="off"></label>
      <button type="button" data-clear-search aria-label="検索を解除" hidden>${icon("close")}</button></div>
      <div class="pp-directory"></div>`;
    const main=ctx.panel({title:"出会った人たち",back,rail,body,large:true});
    const input=main.querySelector("input"), list=main.querySelector(".pp-directory");
    function draw(){
      const text=searchWord(input.value);
      const hits=index.filter(item=>{
        if(!text)return true;
        const n=mail?get(item.who):item;
        const hidden=!known(n)&&!mail;
        const names=hidden?"":n.def.name+call(n)+n.def.role;
        return searchWord(names+(mail?"":where(n)+profiles[n.def.id]?.focus)).includes(text);
      });
      clear.hidden=!input.value;
      if(hits.length){
        list.innerHTML=hits.map(item=>mail?mailRow(item,get(item.who),ctx):personRow(item,ctx)).join("");
        return;
      }
      const empty=text?["lens","見つかりません","別の言葉で探してみよう。"]:
        mail?["notes","手紙はまだ届いていません","お願いを引き受けたり報告したりすると、ここに手紙が届くよ。"]:
        tab==="met"?["friends","最初のひとりに会いに行こう","話した人の顔と名前が、ここに残るよ。"]:
        ["medal","全員と出会いました","「会った人」から、もう一度会いたい人を選ぼう。"];
      list.innerHTML=`<div class="pp-empty">${illustration(empty[0])}<h3>${empty[1]}</h3>${intro(empty[2])}
        ${!text&&!mail&&others.length?`<button type="button" class="pp-start">これから会う人を探す${icon("search")}</button>`:""}</div>`;
      const start=list.querySelector(".pp-start");
      if(start)start.onclick=()=>root(back,"new");
    }
    const clear=main.querySelector("[data-clear-search]");
    clear.onclick=()=>{input.value="";draw();input.focus({preventScroll:true});};
    draw();
    input.oninput=draw;
    main.parentElement.querySelectorAll(".pp-tabs [data-pp]").forEach(b=>b.onclick=e=>{
      e.stopPropagation();
      if(b.dataset.who!==tab)root(back,b.dataset.who);
    });
    bind(main,place=>root(back,tab,input.value,place));
    restore?.(main);
  }

  function inbox(n,back,restore){
    const letters=accessible().filter(l=>l.who===n.def.id);
    const body=letters.map(l=>mailRow(l,n,ctx)).join("")||intro("この人からの手紙はまだ届いていません。");
    const main=ctx.panel({n,title:call(n)+"からの手紙",body,back});
    bind(main,place=>inbox(n,back,place));
    restore?.(main);
  }
  function read(nr,back,restore){
    const l=accessible().find(item=>item.n===nr);
    if(!l)return inboxFallback(back);
    const n=get(l.who),id=n.def.id;
    post.read(nr);
    const content=paper.read(l,n),{open,peer,study,available}=content;
    let body=letter(l,n,ctx,content);
    if(l.kind==="notice"){
      if(open){
        const canSend=ctx.canReport(n);
        if(canSend)body+=`<div class="pp-send">${button("report","手紙で報告する","mail",id,true)}</div>`;
      }
      if(open||content.paused)body+=row("journal",id,ctx.label(n),"クエストで確認する","quest");
      else if(l.season!==ctx.season())body+=intro(`記録の設定が「${timeName[l.season]}」のときに受けたお願いです。`);
    }else if(peer){
      body+=personRow(peer,ctx);
    }else if(study&&available){
      body+='<div class="rq-options pp-study"></div>';
    }else if(l.kind==="invitation"){
      body+=visits(n);
    }
    body+=row("profile",id,call(n),"人物紹介を見る","person");
    const main=ctx.panel({n,title:"手紙",body,back});
    const again=place=>read(nr,back,place);
    bind(main,again);
    const options=main.querySelector(".rq-options");
    if(options)choices(options,n,()=>again(),l.degree);
    restore?.(main);
  }
  function inboxFallback(back){
    if(back)back();else root(null,"mail");
  }
  function talk(n,back){
    if(!n)return;
    const list=smallTalk(n,ctx);
    const body=heading(n,ctx)+list.map(item=>`<p class="pp-topic">${esc(item.subject)}</p><p class="pp-chat">${esc(item.text)}</p>`).join("");
    const more=n.def.game?row("profile",n.def.id,"人物紹介","好きなことや知り合い","person"):"";
    const main=ctx.panel({n,title:"立ち話",body:body+more,back,face:true});
    bind(main,()=>talk(n,back),true);
  }
  function bind(main,again,face=false){
    photoFailures(main);
    const person=main.querySelector('[data-pp="report"]');
    const receiptFor=person?st(get(person.dataset.who)).at||0:0;
    main.addEventListener("click",e=>{
      const b=e.target.closest("button[data-pp]");
      if(!b||!main.isConnected||!main.contains(b)||main.closest(".closing,[hidden]"))return;
      e.stopPropagation();
      const {pp,who}=b.dataset,n=get(who);
      const place=readingPlace(main);
      const back=()=>again(place);
      if(pp==="zoom"){
        const img=b.querySelector("img");
        if(img)openPhotoZoom(img,img.alt);
        return;
      }
      if(pp==="read")return read(Number(who),back);
      if(pp==="journal")return ctx.journal(back,n);
      if(!n)return;
      if(pp==="profile")return profile(n,back,null,face&&ctx.present(n));
      if(pp==="inbox")return inbox(n,back);
      if(pp==="report")return ctx.report(n,receiptFor,back);
      if(pp==="map"||pp==="go"){
        if(!here(n))return again(place);
        if(pp==="map")return ctx.map(n,back);
        return ctx.go(n);
      }
      if(!face||!ctx.present(n))return;
      if(pp==="talk")return talk(n,back);
      if(pp==="story")return ctx.begin(n,back);
    });
  }
  function greeting(n,page,reply,body,actions,back,restore){
    if(reply)post.read(reply.n);
    const title=reply?"届いた返事":page?.beat==="found"?"一緒に野帳へ":page?.beat==="active"?"お願いのつづき":"今日のお願い";
    const main=ctx.panel({n,title,body:receipt(n,paper,page,reply,body),actions,back,face:!reply});
    const before=st(n).at;
    bind(main,place=>{
      // 物語から別の依頼を受けて戻った場合は、元の依頼を再び勧めない。
      if(!reply&&state(n)==="active"&&st(n).at!==before)return ctx.resume(n,back);
      if(page.storyEntry)page.storyEntry=ctx.storyEntry(n);
      greeting(n,page,reply,body,actions,back,place);
    },!reply);
    const options=main.querySelector(".rq-options");
    if(options)ctx.faceOptions(options,n);
    restore?.(main);
  }
  function visits(n) {
    const available=here(n),goal=ctx.heading()===n.def.id;
    const name=known(n)?"いつもの場所":"出会うヒント";
    return `<div class="pp-spot"><span>${icon("here")} ${name}${arrival(n,ctx)}</span>
      <b>${esc(where(n))}</b>${!known(n)||!available||n.def.hours||n.def.chance?intro(hint(n)):""}
      ${available?`<div class="pp-pair">${button("map","地図で見る","map",n.def.id)}
      ${button("go",goal?"案内を終了":"会いに行く","compass",n.def.id,true)}</div>`:""}</div>`;
  }
  function requests(n,face) {
    const k=relation(n).k,s=st(n);
    if(s.paused)return row("journal","","お休み中のお願い","クエストで確認する","quest");
    if(s.active){
      const ready=state(n)==="found";
      const name=ctx.label(n);
      const report=ready&&ctx.canReport(n);
      const hint=report?"手紙で報告できるよ":ready?call(n)+"に会いに行こう":"手がかりを確認する";
      return row("journal","",name,hint,ready?"check":"quest")+(report?
        `<div class="pp-send">${button("report","手紙で報告する","mail",n.def.id,true)}</div>`:"");
    }
    if(n.def.game)return "";
    if(!here(n))return intro("次に会えるときに、お願いを見てみよう。");
    if(!ctx.canRequest())return intro("最初の一枚をシオリさんに見せてから、お願いを聞こう。");
    if(k<1)return intro(face?"左上の「戻る」で、今日のお願いに戻れるよ。":"会いに行くと、お願いを聞けるよ。");
    if(!ctx.offers(n))return intro("この季節は今のところお願いがありません。");
    const text=k<3?"次のお願いを下見する":"手紙でお願いを受ける";
    return `<details class="pp-expand" data-requests><summary>${text}</summary><div class="rq-options"></div></details>`;
  }
  function choices(panel,n,accepted,study){
    const fill=()=>{
      if(!panel.childElementCount&&panel.isConnected){
        ctx.options(panel,n,{study,accepted});
        if(!panel.childElementCount)panel.innerHTML=intro("今はお願いを受けられません。");
      }
    };
    const fold=panel.closest("[data-requests]");
    if(!fold)return fill();
    fold.ontoggle=()=>{if(fold.open)fill();};
    if(fold.open)fill();
  }
  function profile(n,back,restore,face=false){
    if(!n)return;
    const id=n.def.id,met=known(n),bio=profiles[id],r=relation(n);
    const story=ctx.story(n),items=ctx.gifts(n);
    const mail=accessible().filter(l=>l.who===id),pending=mail.filter(l=>!l.read).length;
    let body=heading(n,ctx,met);
    if(!met)body+=visits(n);
    else{
      if(!face)body+=visits(n);
      if(!n.def.game||st(n).active){
        body+=banner("お願いと報告","quest");
        if(r.benefit&&!st(n).active)body+=`<b class="pp-benefit">${icon("check")} ${esc(r.benefit)}</b>`;
        if(r.next)body+=intro(r.next);
        body+=requests(n,face);
      }
      if(story){
        const label=`${story.read} / ${story.total}話　${story.status}`;
        const how=story.read===story.total?"会うと読み返せるよ":story.read?"会って続きを読む":"会って話を聞こう";
        body+=face?row("story",id,story.title,label,"book"):`<div class="pp-story"><b>${icon("book")} ${esc(story.title)}</b><small>${esc(label)}　${how}</small></div>`;
      }
      body+=banner(face?"もう少し話す":"好きなこと","person");
      if(face)body+=row("talk",id,"雑談する","今日のひとこと・思い出","chat");
      body+=intro(bio.hobby);
      const like=ctx.like(n);
      if(like){
        body+=`<b class="pp-favourite">${icon("heart")} 好きな生き物　${esc(like.name)}</b>`;
        if(like.record)body+=picture(like.record);
      }
      const peer=get(bio.friend);
      if(peer)body+=row("profile",peer.def.id,known(peer)?call(peer):"知り合いを紹介してもらう",profiles[peer.def.id]?.focus,"online");
      if(items.length){
        body+=banner("これまでのお礼","gift");
        body+=items.map(g=>`<div class="pp-keepsake">${ctx.gift(g.item)} ${esc(g.item)}</div>`).join("");
      }
      if(mail.length)body+=row("inbox",id,call(n)+"からの手紙",mail.length+"通","mail",pending?`<em class="pp-count">未読 ${pending}</em>`:"");
      if(face)body+=visits(n);
    }
    const main=ctx.panel({n,title:met?"人物紹介":"出会うヒント",body,back,face});
    const again=place=>profile(n,back,place,face);
    bind(main,again,face);
    const options=main.querySelector(".rq-options");
    if(options)choices(options,n,()=>again());
    restore?.(main);
  }
  return {open:root,profile:(id,back)=>profile(get(id),back),greeting,talk,noticeCount};
}
