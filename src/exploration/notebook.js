import { askConfirm } from "../ui/confirm.js";
import { confirmCopy } from "../ui/confirm-copy.js";
import { openPhotoZoom } from "../observations/photo-zoom.js";
import { photoSize } from "../walk/walk-photos.js";
import { makeArchive,bingoPhoto,mediaOf } from "./records.js";
import { MOODS, isIndex, NEAR,mergeWalk } from "./party.js";
import {rangeFor,searchAreas,completed} from "./bingo.js";
import { loadNotes, saveNotes } from "./storage.js";
import { createPlay } from "./play.js";
import { renderBingo, souvenirs } from "./bingo-page.js";
import { teamAction, teamPage, notifyLetters, confirmShare, shareAction } from "./group-page.js";
import { row, button, empty, setWhen } from "./elements.js";
import { createStudy } from "./study.js";
import { createSeasons } from "./seasons.js";
import { createVisits } from "./visits.js";
import { createClubs } from "./clubs.js";
import { createOutfit } from "./outfit.js";

const ERROR = {
  last:"三列目の一枚です。仲間が置き終えるまで少し待ってね。",
  missing:"班の写真の一覧に、まだこの一枚がありません。ほかの写真を選んでね。",
  capacity:"今いる仲間の人数以上で班の定員を選んでください。",
  group:"先に班へ入ってください。", full:"満員か、すでに埋まったマスです。", invalid:"お題や写真を選び直してください。",
  duplicate:"この写真はもう届いています。", used:"この一枚はもう使いました。", host:"班の主催者が操作できます。",
  leave:"今の班を抜けてから合流してください。", ticket:"合言葉と有効期限を確かめてね。", flag:"場所と時刻を選び直してください。",
  changed:"盤が変わりました。開き直してみよう。", other:"手がかりと違う一枚みたい。", wait:"少し待ってからもう一度試してください。",
  exhibit:"班の写真と公開終了日を確かめてね。", near:"写真の目印の近くまで歩いてみよう。", inbox:"手紙がいっぱいです。", finished:"三列勝負が終わりました。",
};
const sections = {bingo:"bingo",team:"group",study:"study",clubs:"group",visit:"study",souvenirs:"study",letters:"study"};
const groupCommands = new Set(["ticket","copyCode","join","leave","flag","clearFlag","showFlag","note","cardNote","reply","reveal","compareNote","forget"]);
const playCommands = new Set(["mode","autoPlace","slot","hold","recall","discard","hint","aim","nextGoal","question","clue","compareSlot"]);

export function createNotebook(env) {
  const {el,ui}=env;
  let store=null;
  try { store=localStorage; } catch { /* 端末側で保存を許可していない */ }
  const state=loadNotes(store);
  let real=null, warned=false;
  const archive=makeArchive(env.obs,env.allowed);
  function save() {
    if (env.preview()) return;
    if (!saveNotes(store,state) && !warned) { warned=true;ui.showToast("この端末に記録を保存できませんでした。今の画面では続けられます。",4500); }
  }
  function notice(msg) {
    const label=el.querySelector("[data-wx-status]");
    if (!el.hidden && label) {label.textContent=msg;label.hidden=false;label.scrollIntoView({block:"nearest"});}
    else ui.showToast(msg,3000);
  }
  function send(action,data={}) {
    if (env.preview()) return notice("見本を開いている間は、仲間に送信しません。");
    if (["reserve","find","note","route"].includes(action))data={...data,media:mediaOf(archive.item(data.id))};
    if(!ui.net()?.walk({action,...data})) return notice("班の機能を使うには、対応した中継への接続が必要です。");
    if(action==="find")env.stampAction?.("coop");
    return true;
  }
  function person(id) {
    if (id==="me" || id===ui.net()?.myId) return "自分";
    if (id==="shiori") return "シオリさん";
    return ui.net()?.nameOf(id) || "班の仲間";
  }
  const read=key=>el.querySelector('[data-wx-input="'+key+'"]:is(:not([type=radio]),:checked)')?.value || "";
  const bookOpen=()=>!el.hidden;
  const ctx={...env,ui,state,archive,save,send,notice,go,finish,refresh,person,read,bookOpen,
    net:ui.net,place:p=>ui.place?.(p.x,p.z)?.near || "学内", canOpen:()=>!env.preview() && ui.canShowWalk(),
    route:"",value:null,live:null,level:0,hint:false,gallery:[],detailId:0,revealed:new Set(),peeked:new Set(),
    openMap:range=>ui.openMap(range,env.putBookAside()),
    showOnMap:(species,items)=>ui.showOnMap(species,items,env.putBookAside())};
  const play=ctx.play=createPlay(ctx);
  const study=ctx.study=createStudy(ctx);
  const outfit=ctx.outfit=createOutfit(ctx);
  const seasons=ctx.seasons=createSeasons(ctx);
  const visits=ctx.visits=createVisits(ctx);
  const clubs=ctx.clubs=createClubs(ctx);
  function currentSection() { return sections[ctx.route.split("/")[0]]; }
  // 参加や旗の編集が済んだら、入力画面を履歴に残さず元の一覧に戻す。
  function finish(path) {
    if (!env.goBack?.(path,true)) go(path,undefined,true);
    if (path==="team") el.querySelector(".fb-page")?.scrollTo({top:0,behavior:"instant"});
  }
  function go(path,v,replace=false) {
    if (env.canOpen && !env.canOpen(sections[path.split("/")[0]],path)) return;
    if(path!=="study/ten")ctx.replace=null;
    if (ctx.route==="bingo/collision" && path!=="bingo/collision") play.resetCollision();
    if (!replace) env.beforeRoute?.(path,v);
    ctx.noteDay=null;
    ctx.route=path;
    ctx.value=path==="letters" && v===undefined ? ui.season() : v;
    clubs.prepare(path);
    env.open(currentSection());
    const first=el.querySelector(".wx [data-wx]");
    if (first?.matches(":focus-visible") || el.matches(":focus-within")) first?.focus({preventScroll:true});
  }
  function keepBingoCell(cell) {
    if(!cell?.matches(".wx-board .wx-tile"))return;
    const index=[...cell.parentElement.children].indexOf(cell);
    const page=cell.closest(".fb-page");
    const r=cell.getBoundingClientRect(),area=page.getBoundingClientRect();
    // 画面外まで自分でスクロールしたときは、遠くのマスまで引き戻さない。
    const inView=r.bottom>area.top && r.top<area.bottom;
    return ()=>{
      const target=el.querySelector(".wx-board")?.children[index];
      if(!target || target.dataset.theme!==cell.dataset.theme)return;
      target.focus({preventScroll:true});
      if(!inView)return;
      const frame=target.closest(".fb-page").getBoundingClientRect(),box=target.getBoundingClientRect();
      if(box.top<frame.top+2||box.bottom>frame.bottom-2)
        target.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
    };
  }
  function refresh(sync=false) {
    if (el.hidden || !el.querySelector(".wx")) return;
    if (sync && ["clubs/submit","clubs/expiry","clubs/photo","team/flag","team/join"].includes(ctx.route)) return;
    const active=document.activeElement;
    if (sync && el.contains(active) && active.matches("input,textarea,select")) return;
    const pos=el.scrollTop,focus=el.contains(active) ? active.dataset.wx : null;
    const keepCell=sync && focus==="place" ? keepBingoCell(active) : null;
    const page=el.querySelector(".fb-page"), y=page?.scrollTop;
    // 新着の手紙のたびに、読んでいる説明や出典を閉じない。
    const expanded=sync?[...el.querySelectorAll(".wx details[open]")].map(d=>d.querySelector("summary")?.textContent):[];
    env.refresh();
    if (expanded.length) for(const d of el.querySelectorAll(".wx details")){
      const i=expanded.indexOf(d.querySelector("summary")?.textContent);
      if(i>=0){d.open=true;expanded.splice(i,1);}
    }
    el.scrollTop=pos;
    const next=el.querySelector(".fb-page");
    if (y && next) next.scrollTop=y;
    if(keepCell)keepCell();
    else if (focus) [...el.querySelectorAll("[data-wx]")].find(b=>b.dataset.wx===focus && b.dataset.v===active.dataset.v)?.focus({preventScroll:true});
  }
  function content(section) {
    const route=section===currentSection()?ctx.route:({group:"team",bingo:"bingo",study:"study"})[section];
    const [key,...parts]=route.split("/");
    const path=parts.join("/");
    let body;
    if (key==="bingo") body=renderBingo(ctx,path);
    if (key==="team") body=teamPage(ctx,path);
    if (key==="souvenirs") body=souvenirs(ctx);
    if (key==="study") body=study.view(path);
    if (key==="letters") body=seasons.page(path);
    if (key==="visit") body=visits.page(path);
    if (key==="clubs") body=clubs.page(path);
    return '<section class="wx" data-walk-page="'+key+'"><p role="status" data-wx-status hidden></p>'+(body||empty("ここにはまだ記録がありません。"))+"</section>";
  }

  function showRange() {
    const round=play.current();
    const rec=archive.item(state.mine?.goal);
    const zone=round?.zone || (rec && !play.team() && ctx.hint ? rangeFor(rec) : null);
    if (!zone) return;
    ctx.openMap({x:zone[0],z:zone[1],r:115});
  }
  // 確認中に新しい遊びが始まったら、古いボタンの決定を持ち越さない。
  async function confirmBingo(b,kind,team=false) {
    const key=ui.net()?.groupKey;
    const round=()=>team?ctx.live?.round:state.mine;
    const current=round(),id=current?.id,edition=current?.edition;
    if(!await askConfirm(confirmCopy(kind,{team})))return false;
    if(el.hidden || env.section()!=="bingo")return false;
    if(!el.contains(b) || round()?.id!==id || round()?.edition!==edition ||
       team && (!key || key!==ui.net()?.groupKey)){
      notice("盤かお題が変わりました。今の内容を確かめてください。");
      return false;
    }
    return true;
  }
  async function click(b,e) {
    const {wx:cmd,v}=b.dataset;
    // 紙面の「戻る」は、たどってきた道か開いた窓へ戻せるときはそちらを優先する。
    if (b.classList.contains("wx-back") && env.goBack?.(cmd==="go" ? v : null)) return;
    if (cmd==="go") return go(v);
    if (cmd==="rank") return env.open("rank");
    if (cmd==="groupChat") {
      if (!ctx.net()?.groupSize) return notice("班に仲間が加わると、会話を始められます。");
      if (!ctx.net()?.supportsGroupChat) return notice("班の会話は中継の更新後に使えます。");
      return ui.openGroupChat(env.putBookAside());
    }
    if (cmd==="close") return env.close();
    if (cmd==="onlineSettings") {
      if (env.preview()) return notice("見本を閉じてから、散歩のメニューで設定できます。");
      return ui.openOnlineSettings(env.putBookAside());
    }
    if(cmd==="retryBingo"){
      const img=b.parentElement.querySelector("img.wx-pic");
      if(!img)return;
      b.disabled=true;
      b.setAttribute("aria-busy","true");
      delete img.dataset.retry;
      img.src=photoSize(img.src,"medium");
      return;
    }
    if (cmd==="zoom" || cmd==="enlarge") {
      const o=archive.item(Number(v));
      const img=(cmd==="enlarge"?b.closest(".wx-frame"):b)?.querySelector("img");
      if(cmd==="zoom" && img && b.classList.contains("wx-retry")){
        delete img.dataset.retry;
        b.disabled=true;
        b.setAttribute("aria-busy","true");
        b.classList.remove("wx-retry");
        b.querySelector(".wx-retry-text").textContent=b.closest(".wx-postcard")?"読込中":"写真を読み込み中";
        img.src=photoSize(img.src,"medium");
      } else if(cmd==="enlarge" && img?.closest(".wx-missing")){
        // 読み込み直す一枚だけを差し替える。もう一方の印や書きかけの返事は残す。
        delete img.dataset.retry;
        showMarkState(img,"loading");
        img.src=photoSize(img.src,"medium");
      } else if(o)openPhotoZoom(img,o.name);
      return;
    }
    if (cmd==="diary") return env.open("diary");
    if (cmd==="map" || cmd==="saveGo") {
      const o=archive.item(Number(v));
      if (!o) return;
      if (cmd==="saveGo") return env.addGo(o.name);
      ctx.showOnMap(o.name,[o]);return;
    }
    if (cmd==="range") return showRange();
    if (cmd==="areaHint") {
      const area=searchAreas(play.current(),ctx.value,archive.visible().filter(ctx.available))[Number(v)];
      if (area)ctx.openMap(area);
      return;
    }
    if (cmd==="start" || cmd==="startTeam") {
      const fixed=v==="event"?[0,1,2].map(i=>read("fixed"+i)):[];
      if (new Set(fixed).size!==fixed.length) return notice("三つのお題はそれぞれ違うものにしてね。");
      const online=cmd==="startTeam",area=Number(read("area"));
      if(online){
        if(!await confirmBingo(b,ctx.live?.round?"resetTeamBingo":"teamBingo",true))return;
        if(ctx.live && ctx.live.host!==ui.net()?.myId)return notice("班の新しい盤は主催者が用意します。");
      }else if(state.mine && !await confirmBingo(b,"resetBingo"))return;
      play.start(v,online,fixed,area);
      return;
    }
    if (cmd==="inherit") return go("bingo/inherit");
    if (cmd==="copy") {
      if(state.mine && !await confirmBingo(b,"resetBingo"))return;
      return play.inherit();
    }
    if(cmd==="question" && !await confirmBingo(b,"markBingo",!!play.team()))return;
    if(cmd==="nextGoal" && play.team() && !await confirmBingo(b,"teamGoal",true))return;
    if(cmd==="place"){
      const keepCell=keepBingoCell(b);
      play.act(cmd,v);
      keepCell?.();
      return;
    }
    if (playCommands.has(cmd)) return play.act(cmd,v);
    if (groupCommands.has(cmd)) return teamAction(ctx,cmd,v);
    if (cmd.startsWith("se-")) return seasons.action(cmd,v);
    if (cmd.startsWith("vi-")) return visits.action(cmd,v);
    if (cmd.startsWith("cl-")) return clubs.action(cmd,v,b);
    if (cmd.startsWith("wear-")) return outfit.action(cmd);
    return study.action(cmd,v,b,e);
  }
  el.addEventListener("click",e=>{
    const b=e.target.closest("button[data-wx]");
    if (!b) return;
    e.stopPropagation();
    click(b,e);
  });
  el.addEventListener("input",e=>{
    if (e.target.dataset.wxInput==="pageQuery" && !e.isComposing)study.input(e.target);
    if (e.target.dataset.wxInput==="answer")ctx.answerDraft=e.target.value;
  });
  el.addEventListener("compositionend",e=>{
    if(e.target.dataset.wxInput==="pageQuery")study.input(e.target);
  });
  el.addEventListener("focusin",e=>{
    const date=e.target.closest?.(".wx-when");
    if(date)setWhen(date);
  });
  el.addEventListener("change",e=>{
    const date=e.target.closest?.(".wx-when");
    if(date)return setWhen(date);
    const key=e.target.dataset.wxInput;
    if (ctx.route==="bingo/new/event" && /^fixed[012]$/.test(key||"")) {
      const label=el.querySelector("[data-wx-status]");
      if(label && new Set([0,1,2].map(n=>read("fixed"+n))).size===3)label.hidden=true;
    }
    if (["pattern","spine","clasp"].includes(key))outfit.preview(el);
    if (["pageField","pageSpecies","pageRecord"].includes(key))study.input(e.target);
    if (key==="capacity") {
      const hint=el.querySelector("[data-split-help]");
      if (hint) hint.hidden=!Number(e.target.value);
    }
    if (key==="mood" || key==="filter") {
      if (key==="mood") setMood(Number(e.target.value));
      else {
        state.filter=Number(e.target.value); save();
        refresh();
        el.querySelector('[data-wx-input="filter"]')?.focus({preventScroll:true});
      }
      const field=el.querySelector(`[data-wx-input="${key}"]`);
      const feedback=el.querySelector("[data-wx-status]");
      if (field && feedback) field.closest("label")?.after(feedback);
      notice("設定を保存しました。");
    }
  });
  function setMood(value) {
    if (!isIndex(value, MOODS)) return;
    state.mood=value;
    save();
    if (ui.net()?.supportsWalk) send("mood",{value});
    document.getElementById("online-mood").value=String(value);
  }
  function showMarkState(img,state){
    const mark=img.closest(".wx-mark");
    if(!mark)return;
    const ready=state==="ready", missing=state==="missing";
    if(ready)img.hidden=false;
    mark.classList.toggle("wx-missing",missing);
    if(mark.matches("button"))mark.disabled=!ready;
    const frame=mark.closest(".wx-frame");
    if(!frame)return;
    const zoom=frame.querySelector('[data-wx="enlarge"]');
    zoom.disabled=!ready&&!missing;
    zoom.textContent=missing?"読み直す":"拡大";
    frame.querySelector(".wx-load-note").hidden=!missing;
    const page=frame.closest(".wx");
    if(!page)return;
    const retry=page.querySelector("[data-mark-retry]");
    if(!retry)return;
    const failed=!!page.querySelector(".wx-mark.wx-missing");
    retry.hidden=!failed;
    const instructions=page.querySelector("[data-mark-help]");
    if(instructions)instructions.hidden=failed;
    const save=page.querySelector('[data-wx="savePair"]');
    if(save)save.disabled=!!page.querySelector(".wx-mark:disabled");
  }
  el.addEventListener("load",e=>{
    if (e.target?.matches?.("img.wx-pic")) {
      // 全画面共通のエラー処理が隠した一枚を、別サイズで読み直したときに戻す。
      if(e.target.dataset.retry||e.target.parentElement?.querySelector(".wx-retry-bingo"))e.target.hidden=false;
      e.target.parentElement?.querySelector(".wx-retry-bingo")?.remove();
      e.target.classList.add("wx-ready");
      const holder=e.target.closest('[data-wx="zoom"]');
      if(holder?.querySelector(".wx-retry-text")){
        e.target.hidden=false;
        holder.querySelector(".wx-retry-text").remove();
        holder.classList.remove("wx-retry");
        holder.disabled=false;
        holder.removeAttribute("aria-busy");
      }
    }
    if(e.target.naturalWidth)showMarkState(e.target,"ready");
  },true);
  el.addEventListener("error",e=>{
    const img=e.target;
    // アルバムは読み直し用のボタンに作り替えるので、親子で二度処理しない。
    if (img.matches?.("img.wx-pic") && !img.closest(".lf-page")) {
      if (!img.dataset.retry) {
        img.dataset.retry="1";
        img.src=photoSize(img.src,img.src.includes("/small.")?"medium":"small");
        return;
      }
      img.hidden=true;
      if(img.closest(".wx-mark"))return showMarkState(img,"missing");
      // 盤の小さなマスに長い文を入れると、隣の「取り置く」に重なる。
      if(img.closest(".bingo-paper .wx-tile")){
        const missing=document.createElement("span");
        missing.className="bingo-missing";
        missing.textContent="写真なし";
        img.after(missing);
        return;
      }
      const area=img.closest(".bingo-partner .wx-crop,.bingo-paper .wx-chance>span");
      if(area){
        const retry=area.querySelector(".wx-retry-bingo")||document.createElement("button");
        retry.type="button";retry.className="wx-retry-bingo";retry.dataset.wx="retryBingo";
        retry.disabled=false;retry.removeAttribute("aria-busy");
        retry.setAttribute("aria-label","写真を読み直す");
        retry.textContent="再試行";
        if(!retry.isConnected)area.append(retry);
        return;
      }
      const holder=img.closest('.wx-figure [data-wx="zoom"],.wx-specimen [data-wx="zoom"],.wx-postcard [data-wx="zoom"]');
      if(holder){
        const label=holder.querySelector(".wx-retry-text")||document.createElement("span");
        label.className="wx-retry-text";
        label.textContent=holder.closest(".wx-postcard")?"再試行":"写真を読み直す";
        holder.append(label);
        holder.classList.add("wx-retry");
        holder.removeAttribute("aria-busy");
        holder.disabled=false;
        return;
      }
      if(img.closest(".wx-study-thumb")) {
        img.insertAdjacentHTML("afterend",'<span class="wx-no-photo" aria-label="写真を読み込めませんでした">写真なし</span>');
      } else img.insertAdjacentText("afterend","写真を読み込めませんでした");
    }
  },true);

  // 最後の選択待ちだけ一度問い合わせる。主催者が離席中でも他の人が結果を受け取れる。
  let finishTimer;
  function scheduleFinish(r){
    clearTimeout(finishTimer);
    if(!Number.isFinite(r?.waitMs) || r.mode!=="race")return;
    const i=Math.max(0,r.scores.findIndex(([who])=>who===ui.net()?.myId));
    finishTimer=setTimeout(()=>{
      if(ctx.live?.round===r && !env.preview()) ui.net()?.walk({action:"settle",round:r.id,id:r.recent});
    },r.waitMs+250+i*300);
  }
  function receive(m) {
    if (m.event==="group") {
      clearTimeout(finishTimer);
      ctx.live=null;ctx.hint=false;ctx.level=0;ctx.revealed.clear();ctx.peeked.clear();play.resetCollision();
      ui.refreshPins();paintShare();
      if (!m.g && bookOpen() && ["group","bingo"].includes(env.section())) {
        if (ctx.route==="team/flag") return finish("team");
        refresh(true);
        if (env.section()==="group" && (!ctx.route || ctx.route==="team")) el.querySelector(".fb-page")?.scrollTo({top:0,behavior:"instant"});
      }
      return;
    }
    if (m.event==="error") {
      play.failure(m);
      if (ctx.detailId) paintShare();
      if (m.why!=="choose") notice(ERROR[m.why]||"もう一度試してください。");
      return;
    }
    if (m.event==="gallery" || m.event==="withdrawn") { clubs.receive(m);return; }
    const prev=ctx.live;
    m=mergeWalk(prev,m);
    if (!m) return;
    ctx.live=m;
    if (prev?.round?.turn!==m.round?.turn) ctx.hint=false;
    if (!env.preview()) {
      notifyLetters(ctx,prev,m);
      if (prev?.route!==m.route)visits.sync(prev,m);
      if (prev?.round!==m.round){play.receive(prev,m);scheduleFinish(m.round);}
    }
    if (prev?.flag!==m.flag)ui.refreshPins();
    if (ctx.detailId && prev?.notes!==m.notes) paintShare();
    if (!bookOpen()) return;
    if (ctx.route==="team/join") return finish("team");
    if (ctx.route.startsWith("bingo/new/") && m.round?.id!==prev?.round?.id && m.round) return go("bingo");
    if (ctx.route==="team/invite" && prev?.ticket?.code!==m.ticket?.code) return go("team/invite",undefined,true);
    const letterArrived=(prev?.notes.length||0)!==m.notes.length;
    if (env.section()==="group" && !ctx.route.startsWith("clubs/") ||
        env.section()==="bingo" && (prev?.round!==m.round || letterArrived && !ctx.route.startsWith("bingo/new/")) ||
        letterArrived && ctx.route==="souvenirs") refresh(true);
  }

  const share=document.getElementById("d-share");
  function paintShare() {
    const target=archive.item(ctx.detailId);
    share.innerHTML=target && !env.preview() ? shareAction(ctx,target) : "";
    share.hidden=!share.innerHTML;
  }
  share.addEventListener("click",async e=>{
    const b=e.target.closest('[data-wx="share"]');
    if (!b) return;
    e.stopPropagation();
    if (await confirmShare(ctx,ctx.detailId,Number(b.dataset.parent))) {
      const pending=share.querySelector('[data-wx="share"]');
      if (pending) {pending.textContent="送信中";pending.disabled=true;}
    }
  });
  function observe(o) {
    if (!archive.item(o.id) || env.preview()) return false;
    state.seen[o.id] ||= Date.now();
    if(ctx.live)ctx.revealed.add(o.id);
    seasons.offer(o);
    clubs.observe(o);
    save();
    return play.offer(o);
  }
  return {
    setMood, get mood(){return state.mood;},
    get route(){return ctx.route;},
    get fieldDates(){return state.dates;},
    get projectReports(){return state.projects;},
    earned(key) {
      if(key.startsWith("season."))return !!state.seasonal[key.slice(7)]?.sent;
      if(key.startsWith("project."))return !!state.projects[key.slice(8)];
      return false;
    },
    snapshot:()=>({route:ctx.route,value:ctx.value}),
    restore(saved) {
      ctx.route=saved.route;
      ctx.value=saved.value;
      if (ctx.route) clubs.prepare(ctx.route);
    },
    progressLinks: () => '<section class="wx">'+
      row("go","study/growth","分野別の成長帳","集めた・比べた・見分けた","chart")+
      row("go","study/outfit","野帳と旅の装い","表紙の柄・肩書き・刺繍","outfit")+
      row("go","souvenirs","散歩の記念切手","ビンゴの一列と試合の寄り道","gift")+"</section>",
    get flag(){return ctx.live?.flag;},
    get expanded(){return !!play.current() || ctx.route.startsWith("bingo/");},
    get groupExtra(){return currentSection()==="group" && ctx.route!=="team";},
    get sharedReady(){return !!ctx.live;},
    show(path,value){go(path,value);},
    reset(){const previous=ctx.route;ctx.route="";ctx.value=null;return !!previous;},
    content,receive,observe,study,seasons,visits,outfit,
    report(o){visits.report(o);outfit.report(o);outfit.milestone(o);},
    get bingoStamps(){return state.souvenirs.length;},
    bingoSummary() {
      const r=play.current();
      return r?.card && r.mode!=="pair" ? { done:r.card.photos.filter(Boolean).length,size:r.card.photos.length,lines:completed(r.card).length } : null;
    },
    bingoRecord:saved=>bingoPhoto(saved,archive.item(saved?.o)),
    diary:()=>state.souvenirs.length || state.stamps.length ? '<section class="wx">'+row("go","souvenirs","散歩の記念切手","ビンゴと試合のあとに集めた写真","gift",state.souvenirs.length+state.stamps.length+"枚")+"</section>":"",
    detail(o,walking,dist) { ctx.detailId=walking&&dist<=NEAR ? o.id : 0; paintShare(); },
    detailClosed(){ctx.detailId=0;play.afterClose();},
    preview(enabled) {
      if (enabled && !real) real=structuredClone(state);
      if (!enabled && real) {Object.assign(state,real);real=null;}
    },
  };
}
