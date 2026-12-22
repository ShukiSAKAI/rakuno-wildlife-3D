// オンラインの人まわり: 人数のボタン、オンラインの人の一覧（どこにいるか・誘う）、グループへの誘い、
// 地図の目印（1人1つ。グループの人にも見える）と、3D の景色に立てる光の柱。
// main.js から分けたもの。あとで作られるもの（net・player）は関数で受け取る
import {guideRibbon} from "../ui/walk-manual.js";
import * as THREE from "three";
import { closeSheet, resetSheet, swipeToClose } from "../ui/sheet.js";
import { illustration } from "../ui/field-art.js";
import { icon } from "../ui/icons.js";
import { confirmLeaveGroup } from "../exploration/group-page.js";
import { askConfirm } from "../ui/confirm.js";
import { confirmCopy } from "../ui/confirm-copy.js";
import { withSan } from "../observations/quests.js";
import {drawJourney} from "../games/tag/podium.js";
import { face, createPortraits } from "./portraits.js";
import {playCards} from "../ui/play-guide.js";
import {createObserverCard} from "./observer-card.js";
import { RECRUIT, PURPOSES } from "./activity.js";
import {audienceSettings} from "./card-audience.js";
import { createHall } from "./hall.js";
import { MOODS } from "../exploration/party.js";
import { t } from "../locale/i18n.js";

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function createSocial(ctx) {
  const { scene, camera, heightAt, buildingFootprints, net, player, myName, showToast, onPinsChanged } = ctx;
  const onlineEl = document.getElementById("online");
  // 人数と募集数を含むので、読み上げ用の文も含めてここでまとめて訳す。
  onlineEl.translate=false;
  let onlineCount = 0, onlineStatus = "off";
  const inbox=new Map();
  onlineEl.addEventListener("click", (e) => { e.stopPropagation(); toggleOnlineList(); });
  const onlineListEl = document.getElementById("online-list");
  const portraits=createPortraits(ctx.renderer,onlineListEl);
  const campusNamed = buildingFootprints.filter((f) => f.name && f.campus);
  const DIRS = ["北", "北東", "東", "南東", "南", "南西", "西", "北西"];
  // 自分から見た方角（x が東、z が南）と、いちばん近い名前のある建物
  function whereIs(x, z) {
    const dx = x - player().x, dz = z - player().z, d = Math.hypot(dx, dz);
    const dir = DIRS[Math.round(((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360 / 45) % 8];
    const b = campusNamed.reduce((m, f) => { const e = Math.hypot(f.cx - x, f.cz - z); return e < m.e ? { f, e } : m; }, { f: null, e: Infinity });
    return { near: b.f && b.e < 120 ? `${b.f.name}付近` : "キャンパスの外れ", far: d < 8 ? "すぐそば" : `${dir} ${Math.round(d)}m` };
  }
  // オンラインのボタンの表示（人数・グループの人数・つないでいる最中）
  function renderOnlineBtn() {
    const wait = !onlineCount && (onlineStatus === "connecting" || onlineStatus === "retrying");
    onlineEl.classList.toggle("wait", wait);
    const group = net()?.groupKey;
    const all=t("オンライン {all}人",{all:onlineCount});
    const label=group?t("オンライン {all}人・班 {n}人",{all:onlineCount,n:net().groupSize+1}):all;
    const text=hall.here?t("オンライン・待機室"):onlineCount?label:t(wait?"オンライン　接続中":"オンライン");
    const rooms=net()?.online && !hall.here && hall.count ? t("対戦募集中 {count}部屋",{count:hall.count}):"";
    const together=ctx.touch && group && onlineCount && !hall.here;
    const shortcut=t(ctx.touch?(hall.here?"開く":together||rooms?"一覧":"一覧を開く"):"O キー");
    const team=together?t("班 {n}人",{n:net().groupSize+1}):"";
    const games=ctx.touch && rooms ? t("募集 {count}室",{count:hall.count}) : rooms;
    const sub=[team,games].filter(Boolean).map((v,i)=>`<small class="${team&&!i?"ol-team":""}">${escapeHtml(v)}</small>`).join("");
    onlineEl.innerHTML=`${icon("online")}<span class="ol-count">${escapeHtml(together?all:text)}${sub?`<span class="ol-presence">${sub}</span>`:""}</span><kbd>${escapeHtml(shortcut)}</kbd>`;
    onlineEl.title=t(ctx.touch?"オンライン一覧を開く":"オンライン一覧を開く（英字の O キー）");
    const waiting=inbox.size+Number(!!ctx.photoNotice?.())+Number(!!ctx.photoInvite?.());
    if (waiting) onlineEl.dataset.offers=String(waiting);
    else delete onlineEl.dataset.offers;
    const offers=waiting?t("お誘い {n}件",{n:waiting}):"";
    onlineEl.setAttribute("aria-label",[text,rooms,offers,onlineEl.title].filter(Boolean).join("　"));
  }
  // オンラインの人の一覧
  document.addEventListener("languagechange",renderOnlineBtn);
  // 方向の矢印を出さない人（オンラインの一覧のチェックを外した人）
  const arrowOff = new Set();
  const attendanceLabels = { going: "向かっている", arrived: "着いた", clear: "取り消す" };
  function meetingList() {
    const places = net().meetings();
    if (!places.length) return "";
    return `<section class="ol-meetings" aria-label="集合場所"><h3>${illustration("flag")}集合場所</h3>
      ${places.map((place) => {
        const own = place.replies.find((reply) => reply.id === net().myId)?.state;
        const actions = ["going", "arrived", ...(own ? ["clear"] : [])];
        const names=place.replies.map(reply=>`<li><span translate="no">${escapeHtml(reply.name)}</span><b>${attendanceLabels[reply.state]}</b></li>`);
        return `<div class="ol-stop"><p><b>${escapeHtml(whereIs(place.x,place.z).near)}</b>
          <small><span translate="no">${escapeHtml(place.name)}</span>の目印</small></p>
          <div class="ol-reply">${actions.map(state=>`<button type="button" data-meeting="${escapeHtml(place.key)}" data-attendance="${state}"
            ${state!=="clear"?`aria-pressed="${own===state}"`:""}>${own===state?icon("check"):""}${attendanceLabels[state]}</button>`).join("")}</div>
          ${names.length?`<ul>${names.join("")}</ul>`:""}</div>`;
      }).join("")}</section>`;
  }
  let tab=0, detail="", last="", fromHome=false, listOrigin=null;
  let publishedRevision=ctx.book.cardRevision,normal=ctx.book.localProgress;
  function refreshCard(){
    const conn=net();
    if(publishedRevision===ctx.book.cardRevision&&normal===ctx.book.localProgress)return;
    publishedRevision=ctx.book.cardRevision;normal=ctx.book.localProgress;
    if(conn.online&&conn.fields.access!=="self")conn.publish();
  }
  const scrolls=new Map(),roomFocus=new Map();
  const moods=["散歩や撮影に誘ってください","まずはみんなの様子を見たい","班への招待を止めます","一緒に生き物を探したい","対戦の仲間を募集中","気ままに歩いています"];
  const symbols=["smile","view","person","leaf","run","sun"];
  const btn=(key,label,ic="",cls="",pressed)=>`<button type="button" class="${cls}" data-ol="${key}"${pressed==null?"":` aria-pressed="${pressed}"`}>${ic?icon(ic):""}${label}</button>`;
  const shade=document.getElementById("online-shade");
  const hall=createHall({ctx,btn,invitedRecently:id=>performance.now()-(invited.get("room:"+id)??-1e9)<60000,esc:escapeHtml,root:onlineListEl,
    refresh(){renderOnlineBtn();renderOnlineList();},
    open:()=>toggleOnlineList(true,2),close:()=>toggleOnlineList(false)});
  const card=createObserverCard(ctx,onlineListEl,btn,portraits.print);
  const access=audienceSettings({net,root:onlineListEl,btn,book:ctx.book,showToast,changed:()=>hall.syncLook()});
  const past=[];
  function refresh(top=false){
    renderOnlineList();
    if(top)onlineListEl.querySelector(".ol-body")?.scrollTo(0,0);
  }
  card.bind(refresh);
  function step(next,nextTab=tab){
    if(next===detail && nextTab===tab)return;
    past.push({tab,detail,source:optionKey(document.activeElement)});
    if(past.length>48)past.shift();
    tab=nextTab;detail=next;
    if(tab===2 && net().online)hall.connect();
    renderOnlineList();
  }
  function openPerson(id){
    if(!net().nameOf(id))return;
    if(onlineListEl.hidden || onlineListEl.classList.contains("closing"))toggleOnlineList(true,0,"card:"+id);
    else step("card:"+id);
  }
  async function askDiscard(exit) {
    const page=detail;
    if (!card.edited || await askConfirm(confirmCopy("discardCard")) && page===detail && !onlineListEl.hidden) exit();
  }
  const closeList=()=>askDiscard(()=>toggleOnlineList(false));
  function back(confirmed=false){
    if (detail==="card:self:edit" && card.edited && !confirmed) return askDiscard(()=>back(true));
    if(!detail && tab===2 && fromHome && !hall.here && hall.detail){tab=0;fromHome=false;hall.back();return;}
    if(!detail && tab===2 && hall.back())return;
    const prior=past.pop();
    if(detail==="fields")access.stop();
    if(prior){
      if(detail.endsWith(":edit"))card.release();
      detail=prior.detail;tab=prior.tab;
      renderOnlineList();
      restoreOption(prior.source);
    }else {
      const resume=listOrigin;
      toggleOnlineList(false);
      resume?.();
    }
  }
  function cardAction(cmd){
    card.action(cmd,{
      move:(id,sub)=>step("card:"+id+":"+sub),
      reset:()=>{
        while(past.length && past.at(-1).detail.startsWith("card:self"))past.pop();
        detail="card:self";renderOnlineList();
      },refresh,
    });
  }
  function peerActions(id){
    if(id==="self")return {};
    const conn=net(),safe=escapeHtml(id), mate=conn.inGroup(id), blocked=conn.isBlocked(id);
    const label=escapeHtml(conn.nameOf(id)), req=conn.contacts.request(id), friend=conn.contacts.key(id);
    const stop=blocked || conn.moodOf(id)===2 || ctx.mood()===2;
    const waiting=performance.now()-(invited.get(id)??-1e9)<60000;
    const invite=(purpose,text,cls="")=>`<button type="button" data-invite="${safe}" data-kind="${purpose}" data-name="${label}" class="${cls}" ${waiting?"disabled":""}>${icon(["online","camera","leaf","play"][purpose])}${text}</button>`;
    const request=friend?btn("unfriend:"+friend,"フレンドを解除"):stop?"":req==="sent"?btn("cancel:"+id,"申請を取り消す"):
      req==="incoming"?btn("accept:"+id,"フレンドになる","heart","ol-main")+btn("decline:"+id,"見送る"):btn("ask:"+id,"フレンド申請","heart");
    const direction=mate && !blocked?`<label class="oc-direction"><input type="checkbox" data-arrow="${safe}" ${arrowOff.has(id)?"":"checked"}> 方向を表示</label>`:"";
    const play=stop?`<p>${blocked?"この散歩でブロック中です。":"気分札が「今はひとりで」のときは招待を休みます。"}</p>`:!conn.supportsCards?
      "<p>この中継では班へのお誘いが使えます。</p>":
      `<h3>一緒に遊ぶ</h3><div class="oc-meet">${invite(1,"記念撮影")}${invite(2,"観察ビンゴ")}${hall.invitable?invite(3,"対戦に誘う"):btn("tab2","対戦部屋を探す","play")}</div>
      <p class="oc-hint">${waiting?"誘いました。もう一度誘えるのは1分後です。":!mate?"記念撮影とビンゴは、誘いを受けると同じ班になります。":""}${hall.invitable?"対戦のお誘いには遊びと部屋番号を送ります。合言葉は別に伝えてね。":"対戦部屋に入ると、この人を誘えます。"}</p>`;
    const controls=`<div class="hr-row">${btn("mute:"+id,conn.isMuted(id)?"ミュートを解除":"ミュート")}${btn("block:"+id,blocked?"ブロックを解除":"ブロック")}</div>`;
    const kick=conn.isDev?`<button data-kick="${safe}" data-name="${label}" class="ol-kick">外す</button>`:"";
    const gestures=!blocked?`<div class="hr-row">${btn("gesture:wave","手を振る","gesture")}${btn("gesture:bow","お辞儀","person")}</div>`:"";
    const relation=friend?"フレンド":stop?"":req==="incoming"?"フレンド申請が届いています":req==="sent"?"フレンド申請中":"";
    return {
      gestures,
      status:relation?`<div class="ol-relation">${illustration("heart")}${relation}</div>`:"",
      foot:request+(mate?direction:stop?"":invite(0,waiting?"誘いました":"班に誘う","ol-main")),
      actions:play+`<p class="oc-hint">フレンドは次の散歩でも「仲間」に表示されます。申請は一度に1人、5分間有効です。</p>
        <h3>この散歩でのやりとり</h3>${controls}<p class="oc-hint">ミュートで相手の会話としぐさを隠します。ブロックすると姿と招待も隠れます。相手の画面には引き続き自分の姿が見えます。</p>${kick}`
    };
  }
  function init(){
    const sel=document.getElementById("online-mood");
    for(const n of [0,3,4,5,1,2])sel.add(new Option(MOODS[n],n));
    sel.value=String(ctx.mood());
    sel.onchange=()=>ctx.setMood(Number(sel.value));
    renderOnlineBtn();
    swipeToClose(onlineListEl,".ol-head",closeList);
  }
  // 人や集合場所が増えても、同じ宛先の同じ操作にだけ選択を戻す。
  function optionKey(el) {
    if (!el || !onlineListEl.contains(el)) return "";
    const d=el.dataset;
    if (d.ocKey) return "card:"+d.ocKey;
    if (d.field) return "field:"+d.field;
    if (d.meeting) return `stop:${d.meeting}:${d.attendance}`;
    if (d.arrow) return "arrow:"+d.arrow;
    if (d.invite) return `invite:${d.invite}:${d.kind}`;
    if (d.teamTalk!=null) return "group-chat";
    if (d.leave) return "leave";
    if (d.joinPage) return "team";
    const sender=el.closest("[data-sender]")?.dataset.sender;
    return sender ? `${d.ol}:${sender}` : d.ol;
  }
  function restoreOption(source) {
    if (!source) return;
    const choices=Array.from(onlineListEl.querySelectorAll("button:enabled,input:enabled,select:enabled"));
    let next=choices.find(b=>optionKey(b)===source);
    if (!next && source.startsWith("stop:")) {
      const at=source.split(":")[1];
      next=choices.find(b=>b.dataset.meeting===at);
    }
    (next||onlineListEl.querySelector(".ol-tabs [aria-pressed=true],[data-ol=back]"))?.focus({preventScroll:true});
  }
  function key(e){
    if(e.defaultPrevented || e.isComposing || e.altKey || e.metaKey || e.ctrlKey)return;
    if (e.target.closest?.("input,textarea,select") && !["Escape","Tab"].includes(e.code)) return;
    if (e.target.closest?.(".ol-tabs") && ["ArrowRight","ArrowLeft","ArrowUp","ArrowDown","Home","End"].includes(e.key)) {
      e.preventDefault();
      const target=e.key==="Home"?0:e.key==="End"?3:(tab+(e.key==="ArrowRight"||e.key==="ArrowDown"?1:3))%4;
      action("tab"+target);
      return;
    }
    if (["Escape","Backspace","KeyO"].includes(e.code)){
      e.preventDefault();
      if (!e.repeat) e.code==="KeyO"?closeList():back();
    }else if(e.key==="Tab"){
      const nodes=[...onlineListEl.querySelectorAll("button:enabled,input:enabled,select:enabled,summary,a[href]")].filter(el=>el.getClientRects().length);
      const i=nodes.indexOf(document.activeElement);
      if(!nodes.length)return;
      e.preventDefault();nodes[(i+(e.shiftKey?-1:1)+nodes.length)%nodes.length]?.focus();
    }
  }
  function noticeGuide(quiet,online) {
    if(quiet)return `<div class="ol-empty-letter">
      ${illustration("tree")}<b>今はひとりで</b><p>気分札でお誘いを止めています。</p>
      ${btn("mood","気分札を変える","","ol-choice")}</div>`;
    return `<div class="ol-empty-letter">
      <b>${online?"今はお知らせがありません":"オンラインで届くもの"}</b>
      <ul><li>${illustration("friends")}班の招待</li><li>${illustration("camera")}集合写真</li><li>${illustration("flag")}集合場所</li></ul>
    </div>`;
  }
  function renderOnlineList() {
    if (onlineListEl.hidden||onlineListEl.classList.contains("closing")) return;
    if (detail==="fields" && last && access.canKeep()) return;
    const conn=net(), mine=ctx.mood();
    const nameRow=()=>btn("rename",`<span>自分の名前</span><b translate="no">${escapeHtml(ctx.myName())}</b><span>変更</span>`,"person","ol-rename");
    const moodButton=btn("mood",`${face(conn.style)}<span>気分札<b>${MOODS[mine]}</b></span><em>変更</em>`,"","ol-mood");
    const callText=id=>{
      const ad=conn.callOf(id);
      return ad ? RECRUIT[ad.value]+"・残り"+Math.max(1,Math.ceil((ad.end-performance.now())/60000))+"分" : "";
    };
    const notices=conn.online && mine!==2 ? conn.roster().filter(p=>!conn.isBlocked(p[4]) && conn.callOf(p[4])) : [];
    const contacts=conn.contacts;
    const incoming=conn.roster().filter(p=>!conn.isBlocked(p[4]) && contacts.request(p[4])==="incoming" && mine!==2 && conn.moodOf(p[4])!==2);
    const pending=waitingInvites(conn),guest=ctx.photoInvite(),record=ctx.photoNotice?.();
    const tabs=["みんな","仲間","遊び","お知らせ"];
    const counts=[0,incoming.length,0,notices.length+pending.length+(guest?1:0)+(record?1:0)];
    const nav=tabs.map((s,i)=>`<button type="button" data-ol="tab${i}" aria-pressed="${i===tab}">
      ${illustration(["friends","heart","play","bell"][i])}<span>${s}</span>${counts[i]?`<b>${counts[i]}</b>`:""}</button>`).join("");
    let heading=detail==="mood"?"今日の気分は？":detail?"プロフィール":"オンライン";
    let body="", foot=btn("photo","記念撮影","camera")+btn("tab2",hall.here?"待機室に戻る":"対戦の部屋","play","ol-main");
    const peers=conn.roster().sort((a,b)=>Number(b[5])-Number(a[5]));
    const teamKeys=[...new Set(peers.map(p=>conn.groupOf(p[4])).filter(Boolean))];
    function row([x,z,name,style,id,mate]) {
      const safe=escapeHtml(id), label=escapeHtml(name), w=x==null?null:whereIs(x,z), mood=conn.moodOf(id), g=conn.groupOf(id);
      const byline=conn.titleOf(id);
      const team=mate?"同じ班":g?"班"+String.fromCharCode(65+teamKeys.indexOf(g)%26):"";
      if(conn.isBlocked(id))return btn("peer:"+safe,label+" ・ ブロック中","","ol-choice");
      const line=`<span class="ol-name"><span translate="no">${label}</span>${byline?`<small class="oc-byline">${escapeHtml(byline)}</small>`:""}<small>${team} ${escapeHtml(callText(id)||conn.activityOf(id)||(w?w.near+"・"+w.far:"散歩を準備中"))}</small></span><em class="ol-badge ol-m${mood}">${icon(symbols[mood])}${MOODS[mood]||MOODS[0]}</em>`;
      return btn("peer:"+safe,face(style)+line,"","ol-person");
    }
    const callBtn=conn.online && mine!==2 ? btn("recruit",callText()||"仲間を募集","online","ol-recruit") : "";
    if(detail==="rename"){
      heading="名前を変える";
      body=`<form class="ol-edit-name">
        <label for="ol-nick">自分の名前</label>
        <input id="ol-nick" maxlength="16" autocomplete="off" enterkeyhint="done" aria-describedby="ol-name-help">
        <p id="ol-name-help">オンラインでもこの名前を使います。空欄なら「ゲスト」と表示します。</p>
        ${hall.here?"<p>対戦中の名前は、今の部屋を出たあとに変わります。</p>":""}
        <div class="hr-row">${btn("back","戻る","back")}${btn("saveName","保存","check","ol-main")}</div>
      </form>`;
      foot="";
    }else if(detail.startsWith("card:")){
      const [,id,sub=""]=detail.split(":");
      ({body,foot,heading}=card.view(id,sub,()=>peerActions(id),access.choices()));
      if(id==="self"&&!sub)body=nameRow()+body;
    }else if(detail==="fields"){
      ({heading,body,foot}=access.view());
    }else if(detail==="recruit"){
      heading="募集札";
      const art=["sign","songbird","leaf","camera","play","flag"];
      const posted=conn.callOf()?.value;
      body=`<p>頭上とオンライン一覧に5分間表示します。名前を選んだ人が班に誘えます。</p>
        <div class="ol-moods ol-posts">${RECRUIT.map((s,i)=>i||posted?
          `<button type="button" class="ol-choice" data-ol="ad${i}" ${i?`aria-pressed="${posted===i}"`:""}>
            ${illustration(art[i])}<span>${s||"募集を終了"}</span>${posted===i?icon("check"):""}
          </button>`:"").join("")}</div>`;
      foot="";
    }else if(detail==="mood"){
      const art=["glove","watch","book","leaf","flag","tree"];
      body=`<div class="ol-moods">${[0,3,4,5,1,2].map(n=>`<button type="button" class="ol-choice" data-ol="m${n}" aria-pressed="${mine===n}">
        ${illustration(art[n])}<span>${MOODS[n]}<small>${moods[n]}</small></span>${mine===n?icon("check"):""}</button>`).join("")}</div>`;
      foot="";
    }else{
      if(tab===0)body=nameRow();
      if(!conn.online && tab!==2)body+=`<div class="ol-note">${conn.enabled?"接続を待っています。散歩はそのまま続けられます。":"今はオフラインです。"}${!conn.enabled&&ctx.canConnect()?"<p>オンライン中は表示名、気分札、散歩中の位置を共有します。</p>"+btn("enable","オンラインで歩く","online","ol-main"):""}</div>`;
      if (tab===0 && pending.length) body+=invitationHTML(pending[0]);
      if (tab===3) body+=pending.map(call=>invitationHTML(call)).join("");
      if(record && (tab===0 || tab===3))body+=`<div class="ol-note ol-letter ol-record-call">${record}</div>`;
      if(guest && (tab===0 || tab===3))body+=`<div class="ol-note ol-letter ol-camera-call">
        <div class="ol-from">${illustration("camera")}<div><b translate="no">${escapeHtml(withSan(guest.name))}</b>
          <strong>${escapeHtml(t("{what}のお誘い",{what:t("集合写真")}))}</strong></div></div>
        <div class="hr-row">${btn("declinePhoto","見送る")}${btn("pose","参加してポーズを選ぶ","","ol-main")}</div>
      </div>`;
      if(tab===0)body+=`<div class="oc-self">${moodButton}
        ${btn("self",illustration("card")+"調査員証")}
        ${ctx.touch && conn.online?`<button type="button" data-team-talk aria-label="会話を開く">${illustration("chat")}会話</button>`:""}</div>`+
        (conn.online?hall.featured():"")+`<div class="ol-between"><h3>ほかの人<span>${peers.length}人</span></h3>${callBtn}</div>`+peers.map(p=>row(p)).join("")+
        (!peers.length ? (conn.online?"<p>今はあなたひとりです。ほかの人が来ると、ここに名前が並びます。</p>":"")+
          guideRibbon("team",ctx.touch,"meeting") : "");
      if(tab===1 && incoming.length)body+=`<h3 class="ol-requests">${illustration("heart")}フレンド申請<span>${incoming.length}人</span></h3>`+incoming.map(p=>row(p)).join("");
      if(tab===1)body+=`<div class="ol-places"><button data-join-page="1">${icon("online")} 班のしおり</button>${conn.groupSize&&conn.supportsGroupChat?`<button data-team-talk>${icon("chat")} 班の会話</button>`:""}</div>`+
        (conn.groupKey?peers.filter(p=>p[5]).map(p=>row(p)).join("")+'<button class="ol-leave" data-leave="1">班を抜ける</button>':"<p>「みんな」で名前を選ぶと、班に誘えます。</p>")+meetingList();
      if(tab===1 && contacts.friends.size)body+="<h3>フレンド</h3>"+[...contacts.friends].map(([key,f])=>{
        const p=peers.find(p=>p[4]===f.id);
        return p?row(p):`<div class="hr-row"><span><span translate="no">${escapeHtml(f.name)}</span><small>オフライン</small></span>${btn("unfriend:"+key,"解除")}</div>`;
      }).join("");
      if(tab===1 && conn.recent().length)body+="<h3>この散歩で同じ班になった人</h3>"+conn.recent().map(([id,name])=>{
        const p=peers.find(p=>p[4]===id);
        return p?row(p):"<p>"+escapeHtml(name)+"　散歩を終えました</p>";
      }).join("");
      if(tab===1)body+=btn("fields",illustration("card")+"調査員証の公開設定","", "ol-choice ol-privacy")+guideRibbon("team",ctx.touch);
      if(tab===2){
        const view=hall.view();
        body=view.body;
        foot=view.foot;
        if (view.heading) heading=view.heading;
        if(!hall.detail&&!hall.here)body=nameRow()+body+playCards(ctx.access);
      }
      if(tab===3){
        const places=meetingList();
        body+=callBtn+notices.map(p=>row(p)).join("")+places;
        if(!places && !counts[3])body+=noticeGuide(mine===2,conn.online);
      }
    }
    const nested=detail || tab===2&&hall.detail;
    const badge=detail==="mood"?"glove":detail==="recruit"?"sign":detail?"card":tab===2?"hall":"meet";
    const html=`<header class="ol-head">
      <button type="button" data-ol="back" aria-label="戻る">${icon("back")}<span>戻る</span></button>
      <h2>${illustration(badge)}<span>${heading}</span></h2>
      ${!nested && conn.online && !hall.here?`<small>自分を含めて${onlineCount}人</small>`:""}
      <button type="button" data-ol="close" aria-label="閉じる">${icon("close")}</button>
      </header>${nested?"":'<nav class="ol-tabs">'+nav+"</nav>"}<div class="ol-body">${body}</div>${foot?"<footer>"+foot+"</footer>":""}`;
    if(html===last)return;
    // 人数などの更新で入力欄を作り直すと、合言葉や日本語の変換中の文字が消える。
    const join=onlineListEl.querySelector(".hr-form[data-room]");
    if(last && !detail && join && tab===2 && hall.detail){
      const next=document.createElement("template");
      next.innerHTML=html;
      const form=next.content.querySelector(".hr-form[data-room]");
      if(form?.dataset.room===join.dataset.room){
        if(join.dataset.room){
          join.querySelector(".hr-spectate")?.remove();
          join.querySelector(".hr-card").replaceWith(...form.querySelectorAll(".hr-card,.hr-spectate"));
        }
        const foot=onlineListEl.querySelector("footer"), updated=next.content.querySelector("footer");
        if(foot.innerHTML!==updated.innerHTML) foot.replaceWith(updated);
        last=html;
        return;
      }
    }
    const before=onlineListEl.querySelector(".ol-body"), y=before?.scrollTop||0;
    const focus=optionKey(document.activeElement);
    const chat=onlineListEl.querySelector('input[name="message"]');
    const opened=[...onlineListEl.querySelectorAll("details")].map(el=>el.open);
    const prev=onlineListEl.dataset.detail;
    const typing=chat && document.activeElement===chat;

    const view=tab+":"+(detail || (tab===2?hall.section:""));
    if(prev)scrolls.set(prev,y);
    if(prev && prev!==view && focus?.startsWith("hall:"))roomFocus.set(prev,focus);
    const seats=onlineListEl.querySelector(".hr-seats")?.scrollTop||0;
    onlineListEl.dataset.detail=view;
    onlineListEl.classList.toggle("oc-open",detail.startsWith("card:"));
    onlineListEl.innerHTML=last=html;
    if(detail==="rename"){
      const input=onlineListEl.querySelector("#ol-nick");
      input.value=ctx.displayName();
      input.form.onsubmit=e=>{e.preventDefault();action("saveName");};
    }
    const picture=onlineListEl.querySelector(".ol-record-call img");
    if(picture){
      picture.onerror=()=>picture.hidden=true;
      if(picture.complete&&!picture.naturalWidth)picture.hidden=true;
    }
    portraits.refresh();card.mount();drawJourney(onlineListEl);hall.mount();
    const list=onlineListEl.querySelector(".hr-seats");
    if(list && view===prev)list.scrollTop=seats;
    const input=onlineListEl.querySelector('input[name="message"]');
    if(input && chat) {input.value=chat.value;if(typing)input.focus({preventScroll:true});}
    onlineListEl.querySelectorAll("details").forEach((el,i)=>{if(view===prev && i<opened.length) el.open=opened[i];});
    onlineListEl.querySelector(".ol-body").scrollTop=scrolls.get(view)||0;
    const log=onlineListEl.querySelector(".hr-log");
    if(log)log.scrollTop=log.scrollHeight;
    if(detail==="rename")onlineListEl.querySelector("#ol-nick").select();
    else if(view===prev) restoreOption(focus);
    else if(!typing){
      const target=roomFocus.get(view);
      roomFocus.delete(view);
      restoreOption(target||(nested?"back":"tab"+tab));
    }
  }
  function toggleOnlineList(open=onlineListEl.hidden,initial,first="",origin=null) {
    listOrigin=open?origin:null;
    onlineEl.setAttribute("aria-expanded",String(open));
    // 招待を優先するのは一覧そのものを開いたときだけ。指定したタブや戻り先は守る。
    if(open && initial==null)initial=hall.here&&!waitingInvites(net()).length?2:0;
    if(!open){
      if(onlineListEl.hidden)return;
      hall.hide();portraits.stop();card.release();access.stop();
      closeSheet(onlineListEl,()=>{shade.hidden=true;ctx.panelClosed();});
      return;
    }
    inviteEl.hidden=true;
    resetSheet(onlineListEl);
    last="";past.length=0;detail=first;tab=initial;fromHome=false;scrolls.clear();roomFocus.clear();if(net()?.online)hall.connect();onlineListEl.dataset.detail="";
    shade.hidden=false;onlineListEl.hidden=false;
    renderOnlineList();ctx.panelOpened();
  }
  // 番号入力・招待先の文字は履歴に残さず、表示していたページと行の位置を復元する。
  function leaveList() {
    const before={tab, detail, fromHome, origin:listOrigin, top:onlineListEl.querySelector(".ol-body")?.scrollTop || 0};
    const history=past.slice(), saved=new Map(scrolls);
    toggleOnlineList(false);
    return () => {
      toggleOnlineList(true,before.tab,before.detail,before.origin);
      past.push(...history);
      fromHome=before.fromHome;
      saved.forEach((value,k)=>scrolls.set(k,value));
      onlineListEl.querySelector(".ol-body").scrollTop=before.top;
    };
  }
  function action(a,replyTo){
    if(a.startsWith("hall:")){
      if(tab===0){fromHome=true;tab=2;detail="";}
      return hall.act(a.slice(5));
    }
    if(a==="close")return closeList();
    if(a==="joinInvite" || a==="skipInvite")return answer(a==="joinInvite",replyTo);
    if(a.startsWith("replyRecord:")){
      const [,key,answer]=a.split(":");
      ctx.replyRecord(Number(key),answer==="yes");
      return;
    }
    if(a==="pose"||a==="declinePhoto"){
      if(a==="pose")toggleOnlineList(false);
      return ctx.replyPhoto(a==="pose");
    }
    if(/^(ask|cancel|accept|decline|unfriend|remove):/.test(a)){
      const [op,id]=a.split(":");
      if(op==="unfriend"){
        const name=net().contacts.friends.get(id)?.name||"";
        askConfirm(confirmCopy("unfriend",{name})).then(yes=>{if(yes){net().contacts.act("remove",undefined,id);refresh();}});
      }else if(op==="remove")net().contacts.act("remove",undefined,id);
      else net().contacts.act(op,id);
      return;
    }
    if(a==="back")return back();
    if(a.startsWith("oc:"))return cardAction(a.slice(3));
    if(a.startsWith("gesture:")){toggleOnlineList(false);return ctx.gesture(a.slice(8));}
    if(a.startsWith("mute:") || a.startsWith("block:")){
      const [kind,id]=a.split(":");
      if(kind==="block" && !net().isBlocked(id)){
        askConfirm(confirmCopy("block",{name:net().nameOf(id)})).then(yes=>{if(yes){net().silence(id,true);arrowOff.add(id);if(afterGroup?.id===id)afterGroup=null;refreshInvites();refresh();}});
        return;
      }
      net().silence(id,kind==="block");
      if (net().isBlocked(id)) {
        arrowOff.add(id);
        if (afterGroup?.id === id) afterGroup = null;
        refreshInvites();
      }
      return refresh();
    }
    if(a==="self")return step("card:self");
    if(a==="rename")return step("rename");
    if(a==="saveName" && detail==="rename"){
      ctx.rename(onlineListEl.querySelector("#ol-nick").value);
      return back();
    }
    if(a==="titles")return ctx.book.chooseTitle(leaveList());
    if(a==="fields"){access.start();return step("fields");}
    if(a.startsWith("access:"))return access.act(a.slice(7),{
      refresh,back(){if(detail==="card:self:share")past.pop();back();},
      reviewed:detail==="card:self:share",
      preview:()=>step("card:self:share")
    });
    if(a==="offline"){
      if(hall.here)return showToast("先に待機室から退出してください。");
      hall.disconnect();ctx.offline();return back();
    }
    if(a==="enable"){ctx.enable();hall.connect();}
    if(a==="mood" || a==="recruit")return step(a);
    if(/^ad\d$/.test(a)){net().recruit(+a.slice(2));return back();}
    if(a.startsWith("peer:"))return openPerson(a.slice(5));
    if(/^m\d$/.test(a)){ctx.setMood(+a[1]);return back();}
    if(a.startsWith("tab")){fromHome=false;return step("",+a[3]);}
    if(a==="lineStamps")return ctx.groupPage("souvenirs",leaveList());
    if(["photo","tag","hunt","stamps"].includes(a)){
      const resume=leaveList();
      return a==="photo"?ctx.photo(resume):ctx.game(a,resume);
    }
    renderOnlineList();
  }
  shade.onclick=closeList;
  // ---- 目印（全体図で右クリック・長押し）。1 人 1 つ。グループの人にも見える ----
  let myPin = null; // { x, z }
  const PIN_ME = "#d9a521", PIN_GROUP = "#2c7fc4";
  // tol: 同じ所とみなす距離 (m)。地図の拡大率で変わる
  function placePin(x, z, tol = 20) {
    if (myPin && Math.hypot(myPin.x - x, myPin.z - z) < tol) {
      myPin = null; showToast("目印を消しました");
    } else {
      showToast(myPin ? "目印を置き直しました" : net().groupSize ? "目印を置きました（班の人にも見えます）" : "目印を置きました（同じ所をもう一度で消えます）", 2200);
      myPin = { x, z };
    }
    net().setPin(myPin);
    onPinsChanged();
  }
  const allPins = () => [
    ...(ctx.meetingFlag?.() ? [{...ctx.meetingFlag(),color:"#ae5534",key:"flag",label:"班の集合旗"}] : []),
    ...(myPin ? [{ ...myPin, color: PIN_ME, label: "", key: "me" }] : []),
    ...net().groupPins().map((p) => ({ ...p, color: PIN_GROUP, label: p.name, key: p.id })),
  ];
  // 3D の景色: 目印の場所に光の柱を立てる（遠くからでも見えるように、霧に消えない）
  const beacons = new Map(); // key → { mesh, color }
  const beaconGeo = new THREE.CylinderGeometry(0.5, 0.5, 60, 12, 1, true).translate(0, 30, 0);
  function updateBeacons() {
    const pins = allPins(), keep = new Set();
    for (const p of pins) {
      keep.add(p.key);
      let b = beacons.get(p.key);
      if (!b || b.color !== p.color) {
        if (b) scene.remove(b.mesh);
        const mesh = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.45, depthWrite: false, fog: false, side: THREE.DoubleSide }));
        mesh.renderOrder = 5;
        b = { mesh, color: p.color }; beacons.set(p.key, b); scene.add(mesh);
      }
      b.mesh.position.set(p.x, heightAt(p.x, p.z), p.z);
      // 遠いほど太くする（画面の上でおよそ同じ太さに見えるように）
      const w = Math.max(1, Math.hypot(p.x - camera.position.x, p.z - camera.position.z) / 120);
      b.mesh.scale.set(w, 1 + (w - 1) * 0.3, w);
      b.mesh.material.opacity = 0.35 + 0.15 * Math.sin(performance.now() / 400);
    }
    for (const [k, b] of beacons) if (!keep.has(k)) { scene.remove(b.mesh); b.mesh.material.dispose(); beacons.delete(k); }
  }
  const invited = new Map(); // 誘った相手の id → 誘った時刻（60 秒は「誘いました」と出す）
  // ---- グループ: オンラインの一覧で誘う。誘われたら、参加するか断るかを選ぶ ----
  onlineListEl.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    e.stopPropagation();
    if(b.dataset.ol)return action(b.dataset.ol,b.closest("[data-sender]")?.dataset.sender);
    if (b.dataset.invite) {
      const id=b.dataset.invite,kind=Number(b.dataset.kind)||0;
      const name=net().nameOf(id), room=hall.invitable;
      if(!name || !await askConfirm(confirmCopy("sendInvitation",{name:withSan(name),what:t(PURPOSES[kind])})))return;
      if(net().nameOf(id)!==name || net().isBlocked(id) || net().moodOf(id)===2 || ctx.mood()===2)return showToast("相手の接続と気分札を確認してください。");
      if(kind===3 && (!hall.invitable || hall.invitable.id!==room?.id || hall.invitable.game!==room?.game))return showToast("募集状況が変わりました。空席を確認してください。");
      if(b.hasAttribute("data-mate")&&!net().inGroup(id))return showToast("班の顔ぶれが変わりました。");
      if(!net().invite(id,kind,hall.invitable))return showToast("相手の接続と気分札を確認してください。");
      if(!net().supportsCards)inviteSent(id,kind);
    }
    if (b.dataset.joinPage) ctx.groupPage("team",leaveList());
    if (b.hasAttribute("data-team-talk")) ctx.groupChat(leaveList());
    if (b.dataset.leave) confirmLeaveGroup(net(),refresh);
    if (b.dataset.kick) {
      const { kick, name } = b.dataset; // 開発者の「外す」: 確認の窓で選んでから外す
      askConfirm(confirmCopy("devKick", { name })).then((yes) => { if (yes) { net().kick(kick); showToast(`${withSan(name)}をオンラインから外しました`); renderOnlineList(); } });
    }
    if (b.dataset.meeting) net().setAttendance(b.dataset.meeting, b.dataset.attendance);
  });
  onlineListEl.addEventListener("change", (e) => {
    const c = e.target.closest?.("input[data-arrow]");
    if (!c) return;
    if (c.checked) arrowOff.delete(c.dataset.arrow); else arrowOff.add(c.dataset.arrow);
  });
  const inviteEl = document.createElement("div");
  inviteEl.id = "invite"; inviteEl.hidden = true; inviteEl.setAttribute("role", "dialog");
  document.body.append(inviteEl);
  let inviteTimer=0, afterGroup=null, banner="";
  function inviteSent(id,kind){
    const now=performance.now();
    for(const [key,at] of invited)if(now-at>=60000)invited.delete(key);
    invited.set(id,now);
    if(kind===3)invited.set("room:"+id,now);
    renderOnlineList();
    const name=net().nameOf(id);
    if(name)showToast(`${withSan(name)}を${PURPOSES[kind]}に誘いました`);
  }
  // 読んでいる間に別の人の招待が来ても、返事の宛先を取り替えない。
  function waitingInvites(conn){
    const now=performance.now();
    for(const [id,call] of inbox){
      if(now>=call.until || !conn.nameOf(id) || conn.isBlocked(id) || ctx.mood()===2 ||
        conn.moodOf(id)===2 || (call.same && !conn.inGroup(id)) || (!call.kind && conn.inGroup(id))) inbox.delete(id);
    }
    return [...inbox.values()];
  }
  function invitationHTML(invitation,brief=false){
    if(!invitation)return "";
    const {name,kind,same}=invitation;
    const note=kind===3?`${invitation.game==="hunt"?"生き物争奪戦":"鬼ごっこ"}の部屋を確認してから参加できます。`:same?"同じ班からのお誘いです。":
      net().groupSize && net().groupOf(invitation.id)?"参加すると今の班を抜け、この端末の班の会話履歴が消えます。":"参加すると同じ班になります。";
    const art=["friends","camera","leaf","play"][kind];
    const later=brief?`<button type="button" data-ol="later" aria-label="あとで返事をする">${icon("close")}</button>`:"";
    const kindText=t("{what}のお誘い",{what:t(PURPOSES[kind])});
    return `<div class="ol-note ol-letter" data-sender="${escapeHtml(invitation.id)}">
      <div class="ol-from">${illustration(art)}<div><b translate="no">${escapeHtml(withSan(name))}</b><strong>${escapeHtml(kindText)}</strong></div>${later}</div>
      <p>${note}</p>
      <div class="hr-row">${btn("skipInvite","見送る")}${btn("joinInvite",kind===3?"部屋を確認":"参加する","","ol-main")}</div>
    </div>`;
  }
  function refreshInvites(notify=false){
    clearTimeout(inviteTimer);
    const [first]=waitingInvites(net());
    if(inbox.size)inviteTimer=setTimeout(refreshInvites,Math.max(1,Math.min(...[...inbox.values()].map(c=>c.until))-performance.now()+1));
    if(!first || !onlineListEl.hidden || ctx.busy())inviteEl.hidden=true;
    else if(notify || !inviteEl.hidden){
      const html=invitationHTML(first,true);
      if (inviteEl.hidden || banner!==html) {
        if(inviteEl.hidden)ctx.beforeInvite();
        banner=html;
        inviteEl.innerHTML=html;
      }
      inviteEl.hidden=false;
    }
    renderOnlineBtn();
    renderOnlineList();
  }
  function together(kind){
    if(kind!==1 && kind!==2)return;
    toggleOnlineList(false);
    if(kind===2)ctx.groupPage("bingo");
    else ctx.photo();
  }
  async function answer(yes,sender){
    const call=waitingInvites(net()).find(c=>c.id===sender);
    if(!call)return refreshInvites();
    const nextGroup=net().groupOf(sender), currentGroup=net().groupKey;
    if (yes && call.kind!==3 && !call.same && currentGroup && nextGroup && nextGroup!==currentGroup) {
      const confirmed=await askConfirm(confirmCopy("changeGroup",{name:withSan(call.name)}));
      if (!confirmed) return;
      if (!waitingInvites(net()).includes(call) || net().groupKey!==currentGroup || net().groupOf(sender)!==nextGroup) {
        refreshInvites();
        return showToast("班の顔ぶれが変わりました。");
      }
    }
    inbox.delete(sender);
    if(yes)inviteEl.hidden=true;
    refreshInvites();
    const {id,kind,same,room,game}=call,conn=net();
    if(!conn.nameOf(id) || conn.isBlocked(id) || ctx.mood()===2)return;
    if(!yes){
      if(!same && kind!==3)conn.decline(id);
      return;
    }
    if(kind===3){
      if(hall.here)return showToast("すでに対戦部屋にいます。");
      if(onlineListEl.hidden)toggleOnlineList(true,2);
      else step("",2);
      hall.invitation(room,game);
    }else if(same){
      if(conn.inGroup(id))together(kind);
      else showToast("班の顔ぶれが変わりました。");
    }else{
      afterGroup={id,kind,until:performance.now()+8000};
      conn.accept(id);
    }
  }
  function showInvite(id,name,kind=0,same=false,room,game){
    if(kind===3 && !/^[1-9]\d{5}$/.test(room))return;
    if(net().isBlocked(id) || ctx.mood()===2)return;
    if(inbox.size>=8 || inbox.has(id))return;
    inbox.set(id,{id,name,kind,same,room,game,until:performance.now()+60000});
    refreshInvites(true);
    const listed=!onlineListEl.hidden && !detail && (tab===0 || tab===3);
    if(inviteEl.hidden && !listed)showToast("オンラインに"+PURPOSES[kind]+"のお誘いが届きました",2100,"offers");
  }
  inviteEl.addEventListener("click",e=>{
    e.stopPropagation();
    const op=e.target.closest("button")?.dataset.ol;
    if(op==="later"){
      inviteEl.hidden=true;
      showToast("お誘いはオンラインの「お知らせ」で確認できます。",2400,"offers");
      return;
    }
    if(op)answer(op==="joinInvite",e.target.closest("[data-sender]")?.dataset.sender);
  });
  let lastGroupSize = 0, lastGroup = null;
  function groupChanged(ids) {
    if(afterGroup && ids.includes(afterGroup.id)){
      const {kind,until}=afterGroup;afterGroup=null;
      if(performance.now()<until && !ctx.busy())queueMicrotask(()=>together(kind));
    }
    const n = ids.length;
    const group=net().groupKey;
    if (group && n && (group!==lastGroup || !lastGroupSize) && net().supportsGroupChat) {
      showToast(ctx.touch ? "吹き出しから班の仲間と話せます" : "Enter キーで班の仲間と話せます", 3000, "members");
    } else if (group && group!==lastGroup) showToast(t("班に入りました（{n}人）",{n:n+1}), 2400, "members");
    else if (!group && lastGroup) showToast("班を抜けました", 2000, "members");
    else if (n !== lastGroupSize) showToast(t("班は{n}人になりました",{n:n+1}), 2000, "members");
    lastGroup = group;
    lastGroupSize = n;
    if(inbox.size)refreshInvites();
    else {renderOnlineBtn();renderOnlineList();}
  }

  return {
    init,key,hall,refreshCard,
    fieldsChanged(narrowed){
      const editing=detail==="fields"||detail==="card:self:share";
      if(editing){access.start();last="";}
      if(!editing&&!narrowed)return;
      hall.syncLook();
      renderOnlineList();
      showToast(narrowed?"別の画面に合わせて、公開する範囲を狭めました":"別の画面で設定が変わりました。公開する内容をもう一度選んでください。",3600);
    },
    drawOwner:portraits.drawOwner,
    openHall(rule,want,bird,invited,origin){
      hall.configure(rule,want,bird,invited);
      toggleOnlineList(true,2,"",origin);
    },
    listEl: onlineListEl, whereIs, renderOnlineBtn, renderOnlineList, toggleOnlineList,
    placePin, allPins, updateBeacons, showInvite, inviteSent, openPerson, extras:card.extras, awardLabel:card.awardLabel, groupChanged,
    arrowOn: (id) => !arrowOff.has(id),
    // オンラインの人数と、つながり具合（net から知らせを受けたとき）
    get inviteVisible(){return !inviteEl.hidden;},
    deferInvite(){inviteEl.hidden=true;},
    updatePeople(){if(inbox.size)refreshInvites();else renderOnlineList();},
    setCount(n) {
      onlineCount = n;
      if(inbox.size)refreshInvites();
      else {renderOnlineBtn();renderOnlineList();}
    },
    setStatus(st) {
      onlineStatus = st;
      if (st !== "online") {
        onlineCount = 0;
        // 前の接続で受けた誘いに返事をしたり、自動で参加画面に移ったりしない。
        clearTimeout(inviteTimer);
        inbox.clear();
        afterGroup = null;
        inviteEl.hidden = true;
      }
      renderOnlineBtn();
      renderOnlineList();
    },
  };
}
