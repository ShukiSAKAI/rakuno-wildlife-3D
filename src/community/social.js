// オンラインの人まわり: 人数のボタン、オンラインの人の一覧（どこにいるか・誘う）、グループへの誘い、
// 地図の目印（1人1つ。グループの人にも見える）と、3D の景色に立てる光の柱。
// main.js から分けたもの。あとで作られるもの（net・player）は関数で受け取る
import * as THREE from "three";
import { closeSheet, resetSheet, swipeToClose } from "../ui/sheet.js";
import { icon } from "../ui/icons.js";
import { withSan } from "../observations/quests.js";
import { decodeLook, HAIR_COLORS, SKIN_COLORS, CLOTH_COLORS } from "../characters/models.js";
import { RECRUIT, PROFILE_FIELDS } from "./activity.js";
import { createHall } from "./hall.js";
import { MOODS } from "../exploration/party.js";
import { t } from "../locale/i18n.js";

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// 一覧の小さな似顔絵はゲーム内の色だけで描く。人数ぶんの3D描画を増やさない。
function portrait(style){
  const {look}=decodeLook(style);
  const skin=SKIN_COLORS[look.skin].c, hair=HAIR_COLORS[look.hairC].c, shirt=CLOTH_COLORS[look.top].c;
  return `<svg aria-hidden="true" viewBox="0 0 48 48">
    <path fill="${shirt}" d="M6 49Q8 35 24 35T42 49Z"/>
    <circle cx="24" cy="21" r="17" fill="${hair}"/>
    <ellipse cx="24" cy="24" rx="15" ry="14" fill="${skin}"/>
    <path fill="${hair}" d="M8 23C7 1 38 -4 40 23L31 15Q24 20 13 18Z"/>
    <g fill="#3b2c21"><circle cx="18" cy="24" r="1.6"/><circle cx="30" cy="24" r="1.6"/></g>
    <path d="M21 30Q24 33 27 30" fill="none" stroke="#884a38" stroke-width="1.5" stroke-linecap="round"/>
    ${look.glasses?'<path d="M12 22h10v4q-5 6-10 0zm10 1h4m0-1h10v4q-5 6-10 0z" fill="none" stroke="#48342a"/>':""}
    ${look.hat?`<path fill="${shirt}" d="M7 16Q8 2 24 2T41 16L45 19H7Z"/>`:""}
    </svg>`;
}

export function createSocial(ctx) {
  const { scene, camera, heightAt, buildingFootprints, net, player, myName, showToast, onPinsChanged } = ctx;
  const onlineEl = document.getElementById("online");
  if(ctx.touch) onlineEl.title="オンライン一覧を開く";
  let onlineCount = 0, onlineStatus = "off";
  onlineEl.addEventListener("click", (e) => { e.stopPropagation(); toggleOnlineList(); });
  const onlineListEl = document.getElementById("online-list");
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
    const label = group ? t("オンライン {all}人・班 {n}人",{all:onlineCount,n:net().groupSize+1}) : t("オンライン {all}人",{all:onlineCount});
    const text=hall.here?"オンライン・待機室":onlineCount?label:wait?"オンライン　接続中":"オンライン";
    onlineEl.innerHTML=`${icon("online")}<span class="ol-count">${text}</span><kbd>${ctx.touch?(hall.here?"開く":"一覧を開く"):"O キー"}</kbd>`;
    onlineEl.setAttribute("aria-label",text+"の一覧を開く"+(ctx.touch?"":"（英字の O キー）"));
  }
  // オンラインの人の一覧
  document.addEventListener("languagechange",renderOnlineBtn);
  // 方向の矢印を出さない人（オンラインの一覧のチェックを外した人）
  const arrowOff = new Set();
  const attendanceLabels = { going: "向かっている", arrived: "着いた", clear: "取り消す" };
  function meetingList() {
    const places = net().meetings();
    if (!places.length) return "";
    return `<section class="ol-meetings" aria-label="集合場所"><b>集合場所</b>
      ${places.map((place) => {
        const own = place.replies.find((reply) => reply.id === net().myId)?.state;
        const actions = ["going", "arrived", ...(own ? ["clear"] : [])];
        const names = place.replies.map((reply) => `<li>${escapeHtml(reply.name)}・${attendanceLabels[reply.state]}</li>`);
        return `<div><p>${escapeHtml(place.name)}の目印・${escapeHtml(whereIs(place.x, place.z).near)}</p>
          ${actions.map((state) => `<button type="button" data-meeting="${escapeHtml(place.key)}" data-attendance="${state}"
            ${state !== "clear" ? `aria-pressed="${own === state}"` : ""}>${attendanceLabels[state]}</button>`).join("")}
          ${names.length ? `<ul>${names.join("")}</ul>` : ""}</div>`;
      }).join("")}</section>`;
  }
  let tab=0, detail="", last="", scroll=0;
  const moods=["散歩や撮影に誘ってください","まずはみんなの様子を見たい","班への招待を止めます","一緒に生き物を探したい","対戦の仲間を募集中","気ままに歩いています"];
  const symbols=["smile","view","person","leaf","run","sun"];
  const btn=(key,label,ic="",cls="")=>`<button type="button" class="${cls}" data-ol="${key}">${ic?icon(ic):""}${label}</button>`;
  const shade=document.getElementById("online-shade");
  const hall=createHall({ctx,btn,esc:escapeHtml,root:onlineListEl,
    refresh(){renderOnlineBtn();renderOnlineList();},
    open:()=>toggleOnlineList(true,2),close:()=>toggleOnlineList(false)});
  const back=()=>{ if(tab===2 && hall.back())return; if(detail){detail="";renderOnlineList();}else toggleOnlineList(false); };
  function init(){
    const sel=document.getElementById("online-mood");
    for(const n of [0,3,4,5,1,2])sel.add(new Option(MOODS[n],n));
    sel.value=String(ctx.mood());
    sel.onchange=()=>ctx.setMood(Number(sel.value));
    renderOnlineBtn();
    swipeToClose(onlineListEl,".ol-head",()=>toggleOnlineList(false));
  }
  function key(e){
    if(e.defaultPrevented || e.isComposing || e.altKey || e.metaKey || e.ctrlKey)return;
    if (e.target.closest?.("input,textarea,select") && !["Escape","Tab"].includes(e.code)) return;
    if (["Escape","Backspace","KeyO"].includes(e.code)){
      e.preventDefault();
      if (!e.repeat) e.code==="KeyO"?toggleOnlineList(false):back();
    }else if(e.key==="Tab"){
      const nodes=[...onlineListEl.querySelectorAll("button:enabled,input:enabled,select:enabled,summary,a[href]")].filter(el=>el.getClientRects().length);
      const i=nodes.indexOf(document.activeElement);
      if(!nodes.length)return;
      e.preventDefault();nodes[(i+(e.shiftKey?-1:1)+nodes.length)%nodes.length]?.focus();
    }
  }
  function renderOnlineList() {
    if (onlineListEl.hidden||onlineListEl.classList.contains("closing")) return;
    const conn=net(), mine=ctx.mood();
    const moodButton=btn("mood",`<span>自分の気分札<b>${MOODS[mine]}</b></span><em>変更</em>`,symbols[mine],"ol-mood");
    const callText=id=>{
      const ad=conn.callOf(id);
      return ad ? RECRUIT[ad.value]+"・残り"+Math.max(1,Math.ceil((ad.end-performance.now())/60000))+"分" : "";
    };
    const notices=conn.online && mine!==2 ? conn.roster().filter(p=>conn.callOf(p[4])) : [];
    const contacts=conn.contacts;
    const incoming=conn.roster().filter(p=>contacts.request(p[4])==="incoming" && mine!==2 && conn.moodOf(p[4])!==2);
    const tabs=["みんな","仲間"+(incoming.length?" "+incoming.length:""),"遊び","お知らせ"+(notices.length?" "+notices.length:"")];
    const nav=tabs.map((s,i)=>`<button type="button" data-ol="tab${i}" aria-pressed="${i===tab}">${icon(["online","heart","play","info"][i])}${s}</button>`).join("");
    let heading=detail==="mood"?"今日の気分は？":detail?"プロフィール":"オンライン";
    let body="", foot=btn("photo","記念撮影","camera")+btn("tab2",hall.here?"待機室に戻る":"部屋をさがす","play","ol-main");
    const peers=conn.roster().sort((a,b)=>Number(b[5])-Number(a[5]));
    const teamKeys=[...new Set(peers.map(p=>conn.groupOf(p[4])).filter(Boolean))];
    function row([x,z,name,style,id,mate],full=false) {
      const safe=escapeHtml(id), label=escapeHtml(name), w=x==null?null:whereIs(x,z), mood=conn.moodOf(id), g=conn.groupOf(id);
      const team=mate?"同じ班":g?"班"+String.fromCharCode(65+teamKeys.indexOf(g)%26):"";
      const invite=mate?`<label><input type="checkbox" data-arrow="${safe}" ${arrowOff.has(id)?"":"checked"}> 方向を表示</label>`:
        mood===2||mine===2?"":performance.now()-(invited.get(id)??-1e9)<60000?"誘いました":`<button data-invite="${safe}" data-name="${label}" class="ol-main">班に誘う</button>`;
      const kick=conn.isDev?`<button class="ol-kick" data-kick="${safe}" data-name="${label}">${kickArmed===id?"本当に外す":"外す"}</button>`:"";
      const line=`<span class="ol-face">${portrait(style)}</span><span class="ol-name">${label}<small>${team} ${escapeHtml(callText(id)||conn.activityOf(id)||(w?w.near+"・"+w.far:"散歩を準備中"))}</small></span><em class="ol-badge ol-m${mood}">${icon(symbols[mood])}${MOODS[mood]||MOODS[0]}</em>`;
      if(full){
        const extra=conn.extrasOf(id);
        const favorite=extra.favorite && ctx.records.find(o=>o.id===extra.favorite && !o.obscured)?.name;
        const facts=[conn.titleOf(id),extra.count!=null?"野帳 "+extra.count+"種類":"",extra.badges!=null?"バッジ "+extra.badges+"個":"",favorite?"表紙は"+favorite:""].filter(Boolean);
        const req=contacts.request(id), friend=contacts.key(id);
        const control=friend ? btn("unfriend:"+friend,"フレンドを解除") : mine===2||mood===2?"":req==="sent"?
          btn("cancel:"+id,"申請を取り消す"):req==="incoming"?btn("accept:"+id,"フレンドになる","heart","ol-main")+btn("decline:"+id,"見送る"):btn("ask:"+id,"フレンド申請","heart");
        return `<div class="ol-id">${line}</div><p>${escapeHtml(facts.join(" ・ "))}</p><div class="ol-actions">${invite}${kick}</div>
          ${control?`<div class="ol-friend"><b>${friend?"フレンド":req==="incoming"?"フレンド申請が届いています":"フレンドになると次回も「仲間」に表示されます"}</b>
          <p>端末のデータを消すと、フレンドのつながりも失われます。申請は一度に1人、5分間有効です。</p><div class="hr-row">${control}</div></div>`:""}`;
      }
      return btn("peer:"+safe,line,"","ol-person");
    }
    const callBtn=conn.online && mine!==2 ? btn("recruit",callText()||"仲間を募集する（5分）","online","ol-choice") : "";
    if(detail==="fields"){
      heading="みんなに見せるもの";
      body=`<p>チェックした項目をオンラインの人に見せます。気分札を「今はひとりで」にすると、班やフレンドへの招待も止められます。</p>
        <form class="ol-fields">${Object.entries(PROFILE_FIELDS).map(([k,label])=>`<label><input type="checkbox" data-field="${k}" ${conn.fields[k]?"checked":""}>${label}</label>`).join("")}</form>
        <p>オンライン中は表示名、気分札、散歩中の位置を共有します。</p>`;
      foot=(conn.enabled?btn("offline","オフラインにする"):"")+btn("back","戻る","back","ol-main");
    }else if(detail==="recruit"){
      heading="募集札";
      body="<p>頭上とオンライン一覧に5分間表示します。名前を選んだ人が班に誘えます。</p>"+
        RECRUIT.map((s,i)=>i||conn.callOf()?btn("ad"+i,s||"募集を終了","",conn.callOf()?.value===i?"ol-choice ol-main":"ol-choice"):"").join("");
      foot="";
    }else if(detail==="mood"){
      body=[0,3,4,5,1,2].map(n=>btn("m"+n,`<span>${MOODS[n]}<small>${moods[n]}</small></span>${mine===n?icon("check"):""}`,symbols[n],"ol-choice ol-m"+n)).join("");
      foot="";
    }else if(detail){
      const found=peers.find(p=>p[4]===detail);
      body=found?row(found,true):"<p>この人は散歩を終えました。</p>";
    }else{
      if(!conn.online && tab!==2)body=`<div class="ol-note">${conn.enabled?"接続を待っています。散歩はそのまま続けられます。":"今はオフラインです。"}${!conn.enabled&&ctx.canConnect()?btn("enable","オンラインで歩く","online","ol-main"):""}</div>`;
      const guest=ctx.photoInvite();
      if(guest && tab===0)body+=`<div class="ol-note">${escapeHtml(guest.name)}さんと集合写真を撮りますか？<div class="hr-row">${btn("pose","参加してポーズを選ぶ","camera","ol-main")}${btn("declinePhoto","見送る")}</div></div>`;
      if(tab===0)body+=moodButton+callBtn+`<h3>ほかの人　${peers.length}人</h3>`+peers.map(p=>row(p)).join("")+
        (!peers.length&&conn.online?"<p>今はあなたひとりです。ほかの人が来ると、ここに名前が並びます。</p>":"");
      if(tab===1)body+=btn("fields","みんなに見せるもの","view","ol-choice")+`<div class="ol-places"><button data-join-page="1">${icon("online")} 班のしおり</button>${conn.groupSize&&conn.supportsGroupChat?`<button data-team-talk>${icon("chat")} 班の会話</button>`:""}</div>`+
        (conn.groupKey?peers.filter(p=>p[5]).map(p=>row(p)).join("")+'<button class="ol-leave" data-leave="1">班を抜ける</button>':"<p>「みんな」で名前を選ぶと、班に誘えます。</p>")+meetingList();
      if(tab===1 && incoming.length)body+="<h3>フレンド申請</h3>"+incoming.map(p=>row(p)).join("");
      if(tab===1 && contacts.friends.size)body+="<h3>フレンド</h3>"+[...contacts.friends].map(([key,f])=>{
        const p=peers.find(p=>p[4]===f.id);
        return p?row(p):`<div class="hr-row"><span>${escapeHtml(f.name)}<small>オフライン</small></span>${btn("unfriend:"+key,"解除")}</div>`;
      }).join("");
      if(tab===1 && conn.recent().length)body+="<h3>この散歩で同じ班になった人</h3>"+conn.recent().map(([id,name])=>{
        const p=peers.find(p=>p[4]===id);
        return p?row(p):"<p>"+escapeHtml(name)+"　散歩を終えました</p>";
      }).join("");
      if(tab===2){
        const view=hall.view();
        body=view.body;
        foot=view.foot;
        if (view.heading) heading=view.heading;
        if(!hall.detail&&!hall.here) body+='<h3>受付・ひとりで練習</h3>'+btn("tag","生物収集鬼ごっこ","run","ol-choice")+btn("hunt","生き物争奪戦","leaf","ol-choice");
      }
      if(tab===3)body+=callBtn+notices.map(p=>row(p)).join("")+(meetingList()||(!notices.length?"<p>今は集合のお知らせがありません。</p>":""));
    }
    const nested=detail || tab===2&&hall.detail;
    const html=`<header class="ol-head">${nested?btn("back","戻る","back"):icon("online")}<h2>${heading}</h2>${btn("close","閉じる","close")}</header>${nested?"":"<nav>"+nav+"</nav>"}<div class="ol-body">${body}</div>${foot?"<footer>"+foot+"</footer>":""}`;
    if(html===last)return;
    // 人数などの更新で入力欄を作り直すと、合言葉や日本語の変換中の文字が消える。
    const join=onlineListEl.querySelector(".hr-form[data-room]");
    if(last && join?.dataset.room && tab===2 && hall.detail){
      const next=document.createElement("template");
      next.innerHTML=html;
      const form=next.content.querySelector(".hr-form[data-room]");
      if(form?.dataset.room===join.dataset.room){
        join.querySelector(".hr-card").replaceWith(form.querySelector(".hr-card"));
        onlineListEl.querySelector("footer button").textContent=next.content.querySelector("footer button").textContent;
        last=html;
        return;
      }
    }
    const before=onlineListEl.querySelector(".ol-body"), y=before?.scrollTop||0;
    const focus=document.activeElement?.dataset?.ol;
    const chat=onlineListEl.querySelector('input[name="message"]');
    const opened=[...onlineListEl.querySelectorAll("details")].map(el=>el.open);
    const prev=onlineListEl.dataset.detail;
    const typing=chat && document.activeElement===chat;

    const view=detail || (nested?"room":"");
    if(!prev&&view)scroll=y;
    onlineListEl.dataset.detail=view;
    onlineListEl.innerHTML=last=html;
    onlineListEl.querySelector(".ol-body").scrollTop=prev===view?y:view?0:scroll;
    const input=onlineListEl.querySelector('input[name="message"]');
    if(input && chat) {input.value=chat.value;if(typing)input.focus({preventScroll:true});}
    onlineListEl.querySelectorAll("details").forEach((el,i)=>{el.open=!!opened[i];});
    if(focus) [...onlineListEl.querySelectorAll("[data-ol]")].find(el=>el.dataset.ol===focus)?.focus({preventScroll:true});
  }
  function toggleOnlineList(open=onlineListEl.hidden,initial=hall.here?2:0) {
    onlineEl.setAttribute("aria-expanded",String(open));
    if(!open){
      if(onlineListEl.hidden)return;
      hall.hide();
      closeSheet(onlineListEl,()=>{shade.hidden=true;ctx.panelClosed();});
      return;
    }
    resetSheet(onlineListEl);
    last="";detail="";tab=initial;scroll=0;onlineListEl.dataset.detail="";
    shade.hidden=false;onlineListEl.hidden=false;
    renderOnlineList();ctx.panelOpened();
  }
  function action(a){
    if(a.startsWith("hall:"))return hall.act(a.slice(5));
    if(a==="close")return toggleOnlineList(false);
    if(a==="pose"||a==="declinePhoto"){
      if(a==="pose")toggleOnlineList(false);
      return ctx.replyPhoto(a==="pose");
    }
    if(/^(ask|cancel|accept|decline|unfriend|remove):/.test(a)){
      const [op,id]=a.split(":");
      if(op==="unfriend"){
        const b=[...onlineListEl.querySelectorAll("[data-ol]")].find(b=>b.dataset.ol===a);
        b.textContent="もう一度押して解除";b.dataset.ol="remove:"+id;
      }else if(op==="remove")net().contacts.act("remove",undefined,id);
      else net().contacts.act(op,id);
      return;
    }
    if(a==="back")return back();
    if(a==="fields")detail="fields";
    if(a==="offline"){
      if(hall.here)return showToast("先に待機室から退出してください。");
      hall.disconnect();ctx.offline();return back();
    }
    if(a==="enable")ctx.enable();
    if(a==="mood" || a==="recruit")detail=a;
    if(/^ad\d$/.test(a)){net().recruit(+a.slice(2));return back();}
    if(a.startsWith("peer:"))detail=a.slice(5);
    if(/^m\d$/.test(a)){ctx.setMood(+a[1]);return back();}
    if(a.startsWith("tab")){tab=+a[3];if(tab===2&&net().online)hall.connect();detail="";scroll=0;onlineListEl.querySelector(".ol-body").scrollTop=0;}
    if(["photo","tag","hunt"].includes(a)){
      toggleOnlineList(false);
      return a==="photo"?ctx.photo():ctx.game(a);
    }
    renderOnlineList();
  }
  shade.onclick=()=>toggleOnlineList(false);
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
  let kickArmed = null, kickTimer = 0; // 開発者の「外す」: 押しまちがえないよう、2 回目で外す
  const invited = new Map(); // 誘った相手の id → 誘った時刻（60 秒は「誘いました」と出す）
  // ---- グループ: オンラインの一覧で誘う。誘われたら、参加するか断るかを選ぶ ----
  onlineListEl.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    e.stopPropagation();
    if(b.dataset.ol)return action(b.dataset.ol);
    if (b.dataset.invite) { net().invite(b.dataset.invite); invited.set(b.dataset.invite, performance.now()); renderOnlineList(); showToast(`${withSan(b.dataset.name)}を誘いました`); }
    if (b.dataset.joinPage) { toggleOnlineList(false);ctx.groupPage(); }
    if (b.hasAttribute("data-team-talk")) { toggleOnlineList(false);ctx.groupChat(); }
    if (b.dataset.leave) { toggleOnlineList(false); ctx.groupPage("team/leave"); }
    if (b.dataset.kick) {
      clearTimeout(kickTimer);
      if (kickArmed === b.dataset.kick) { net().kick(kickArmed); kickArmed = null; showToast(`${withSan(b.dataset.name)}をオンラインから外しました`); }
      else { kickArmed = b.dataset.kick; kickTimer = setTimeout(() => { kickArmed = null; renderOnlineList(); }, 3000); }
      renderOnlineList();
    }
    if (b.dataset.meeting) net().setAttendance(b.dataset.meeting, b.dataset.attendance);
  });
  onlineListEl.addEventListener("change", (e) => {
    const field=e.target.dataset.field;
    if(field && Object.hasOwn(PROFILE_FIELDS,field)){
      net().setFields({...net().fields,[field]:e.target.checked});
      renderOnlineList();return;
    }
    const c = e.target.closest?.("input[data-arrow]");
    if (!c) return;
    if (c.checked) arrowOff.delete(c.dataset.arrow); else arrowOff.add(c.dataset.arrow);
  });
  const inviteEl = document.createElement("div");
  inviteEl.id = "invite"; inviteEl.hidden = true; inviteEl.setAttribute("role", "dialog");
  document.body.append(inviteEl);
  let inviteTimer = 0;
  function showInvite(id, name) {
    // 自分がグループにいるとき: 誘った人がほかのグループなら、今のグループを抜けて移る。そうでなければ、誘った人が今のグループに入る
    const theirs = net().groupOf(id);
    const note = !net().groupSize ? "一緒に歩くと、地図の目印を見せ合えます。"
      : theirs ? "移ると今の班を抜け、この端末の会話履歴が消えます。" : "参加すると、今の班に入ってもらいます。";
    inviteEl.innerHTML = `<p><b>${escapeHtml(withSan(name))}</b>から、班に誘われました。${note}</p>
      <div class="iv-buttons"><button type="button" class="iv-no">断る</button><button type="button" class="iv-yes">参加する</button></div>`;
    inviteEl.hidden = false;
    clearTimeout(inviteTimer);
    const close = () => { inviteEl.hidden = true; clearTimeout(inviteTimer); };
    inviteEl.querySelector(".iv-yes").onclick = (e) => { e.stopPropagation(); net().accept(id); close(); };
    inviteEl.querySelector(".iv-no").onclick = (e) => { e.stopPropagation(); net().decline(id); close(); };
    inviteTimer = setTimeout(close, 60000);
  }
  // 近くの人をタップしたとき: 誘うか、誘わないかを選ぶ
  function askInvite(id, name) {
    if (net().moodOf(net().myId)===2) {showToast("左上の「オンライン」で気分札を変えると誘えます");return;}
    if (net().moodOf(id)===2) {showToast("今はひとりで散歩中です");return;}
    inviteEl.innerHTML = `<p><b>${escapeHtml(withSan(name))}</b>を班に誘いますか？一緒に歩くと、地図の目印やクエストを見せ合えます。</p>
      <div class="iv-buttons"><button type="button" class="iv-no">誘わない</button><button type="button" class="iv-yes">誘う</button></div>`;
    inviteEl.hidden = false;
    clearTimeout(inviteTimer);
    const close = () => { inviteEl.hidden = true; clearTimeout(inviteTimer); };
    inviteEl.querySelector(".iv-yes").onclick = (e) => {
      e.stopPropagation(); close();
      net().invite(id); invited.set(id, performance.now()); renderOnlineList();
      showToast(`${withSan(name)}を誘いました`);
    };
    inviteEl.querySelector(".iv-no").onclick = (e) => { e.stopPropagation(); close(); };
    inviteTimer = setTimeout(close, 30000);
  }
  let lastGroupSize = 0, lastGroup = null;
  function groupChanged(ids) {
    const n = ids.length;
    const group=net().groupKey;
    if (group && n && (group!==lastGroup || !lastGroupSize) && net().supportsGroupChat) {
      showToast(ctx.touch ? "吹き出しから班の仲間と話せます" : "Enter キーで班の仲間と話せます", 3000, "members");
    } else if (group && group!==lastGroup) showToast(t("班に入りました（{n}人）",{n:n+1}), 2400, "members");
    else if (!group && lastGroup) showToast("班を抜けました", 2000, "members");
    else if (n !== lastGroupSize) showToast(t("班は{n}人になりました",{n:n+1}), 2000, "members");
    lastGroup = group;
    lastGroupSize = n;
    renderOnlineBtn();
    renderOnlineList();
  }

  return {
    init,key,hall,
    openHall(...args){hall.configure(...args);toggleOnlineList(true,2);},
    listEl: onlineListEl, whereIs, renderOnlineBtn, renderOnlineList, toggleOnlineList,
    placePin, allPins, updateBeacons, showInvite, askInvite, groupChanged,
    arrowOn: (id) => !arrowOff.has(id),
    // オンラインの人数と、つながり具合（net から知らせを受けたとき）
    setCount(n) { onlineCount = n; renderOnlineBtn(); renderOnlineList(); },
    setStatus(st) { onlineStatus = st; if (st !== "online") onlineCount = 0; renderOnlineBtn();renderOnlineList(); },
  };
}
