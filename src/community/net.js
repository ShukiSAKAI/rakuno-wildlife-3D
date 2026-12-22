// オンライン: 中継サーバー（server/）に WebSocket でつなぎ、他の人のアバターを表示する。
// 送るもの: 自分の位置・向き・歩く速さ・乗っているか（1 秒に最大 8 回）、ジェスチャー、表示名と見た目。
import * as THREE from "three";
import { makePerson, seatRider, outfitArrived } from "../characters/models.js";
import { disposeModel } from "../characters/model-resources.js";
import { cleanTitle, TITLES } from "../exploration/records.js";
import {publishCards} from "./card-publication.js";
import { GROUP_TEXT_MAX, groupText, groupAudience } from "./group-text.js";

import { MOODS } from "../exploration/party.js";
import { createContacts } from "./contacts.js";
import { ACTIVITIES, AWAY, RECRUIT, PURPOSES, CALL_TIME, shareOptions,limitSharing,profileExtras as cleanExtras, receiveGesture } from "./activity.js";
const SEND_HZ = 8;
const LABEL_UNIT = 1 / 110;

// 名前の札（アバターの頭の上）
export function nameLabel(text, title = "", below = "") {
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  g.font = "bold 32px system-ui, sans-serif";
  const nameWidth = g.measureText(text).width;
  g.font = "bold 22px system-ui, sans-serif";
  const w = Math.ceil(Math.max(nameWidth,g.measureText(title).width,g.measureText(below).width)) + 28;
  const dy = title ? 28 : 0, by = below ? 27 : 0;
  c.width = w; c.height = 48 + dy + by;
  g.fillStyle = "rgba(20,40,70,.78)"; g.beginPath(); g.roundRect(0, 0, w, c.height, 14); g.fill();
  g.textAlign="center";g.textBaseline="middle";
  if (title) {
    g.font = "bold 22px system-ui, sans-serif";
    g.fillStyle="#ffe6ac";g.fillText(title,w/2,20);
  }
  g.font = "bold 32px system-ui, sans-serif";
  g.fillStyle = "#fff"; g.fillText(text,w/2,26 + dy);
  if(below){
    g.font = "bold 21px system-ui, sans-serif";
    g.fillStyle="#ffecbe";g.fillText(below,w/2,56+dy);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(w * LABEL_UNIT, c.height * LABEL_UNIT, 1);
  s.position.y = 2.35 + (dy+by)/220;
  s.userData.nameTag = true; // 名前のタグ（写真で消せるように）
  return s;
}

// url: 中継サーバーの wss://.../ws。getMe(): 自分の { x, y, z, yaw, sp, ride }。onCount(n): 人数が変わったとき
// makeMount(kind): 乗れる動物の 3D モデルを作る（他の人が乗っている動物を出すため）
// グループ: onInvite(id, name) 誘われた、onDecline(name) 断られた、onGroup(ids) 顔ぶれが変わった（[] で解散・抜けた）
// onTeamFound(探していた生き物, x, z, 見つけた人の名前): グループの人が、自分の探している生き物を見つけたとき
// onTeam(知らせ, 送った人の名前): グループの人からの知らせ（仲間の報告・協力クエストなど）
// タブごとの合言葉。つなぎ直しても中継サーバーで同じ番号になる（誘いの途中で画面が消えても、誘いを受けられるように）
// fresh: 作り直す（複製したタブなど、同じ合言葉の別の画面に追い出されたとき）
function peerKey(fresh = false) {
  try {
    let k = fresh ? "" : sessionStorage.getItem("rakuno-peer-key");
    if (!/^[0-9a-f]{32}$/.test(k || "")) {
      k = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
      sessionStorage.setItem("rakuno-peer-key", k);
    }
    return k;
  } catch { return null; }
}

// 展示を管理する鍵は中継ごとに別にする。散歩の名札や班の識別には使わない。
function galleryKey(url) {
  try {
    const name="walk-gallery:"+new URL(url).origin;
    let key=localStorage.getItem(name);
    if (!/^[a-f0-9]{32}$/.test(key)) {
      key=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
      localStorage.setItem(name,key);
    }
    return key;
  } catch { return null; }
}

export function createNet({ url, scene, getMe, onCount, onStatus, onChat, onGroupChat, makeMount, crowded=()=>false, showNames=()=>true, onInvite, onInviteSent, onInviteFailed, profileExtras=()=>({}), awardLabel=()=>"", hideTitle=()=>false, onNotice, onFields, onDecline, onGroup, onGroupBook, onMeetings, onTeamFound, onTeam, onGroups, onKicked, devPass, onWalk, mood = () => 0 }) {
  const peers = new Map(); // id → { mesh, label, name, style, s, cur, phase }
  let isDev = false; // 中継サーバーが開発者の合言葉を確かめた
  let ws = null, myId = null, profile = { name: "ゲスト", style: "junkan" };
  let key = peerKey(); // この画面の合言葉（同じタブの別の画面が書きかえても、この画面では変えない）
  // 複製したタブには合言葉もコピーされる。同じ合言葉の画面がほかにあれば（返事が来たら）、つなぐ前にこちらの合言葉を作り直す
  try {
    const bc = new BroadcastChannel("rakuno-peer-key");
    bc.onmessage = (e) => {
      if (e.data?.ask === key) bc.postMessage({ have: key });
      else if (e.data?.have === key && !myId) key = peerKey(true);
    };
    bc.postMessage({ ask: key });
  } catch { /* 使えないブラウザでは、つないだときに追い出された側が作り直す */ }
  let group = new Set();        // 同じグループの人の id（自分は入れない）
  let groupKey = null;
  let lastActivity="",walking=true;
  const fieldsKey="online-fields";
  let options=shareOptions();
  try{ options=shareOptions(JSON.parse(localStorage.getItem(fieldsKey))); }catch{}
  const visibleLook=()=>options.look?profile.style:"junkan";
  const visibleState=()=>{
    const p=getMe();
    return options.look?p:{x:p.x,y:p.y,z:p.z,yaw:p.yaw,sp:p.sp,ride:null};
  };
  const publisher=publishCards(raw=>ws.send(raw));
  let refreshTimer=null;
  let groupCards=false;
  function publish(newMember=false){
    if(!myId || ws?.readyState!==1)return true;
    return publisher.publish({profile,fields:options,hide:hideTitle(),
      raw:options.access==="self"?{}:profileExtras(options),
      group:group.size?groupKey:null,hasGroupCards:groupCards},newMember);
  }
  function titleOf(id){
    const p=peers.get(id),card=p?.card||p;
    const award=card?.extras?.award;
    return award!=null?awardLabel(award):TITLES[cleanTitle(card?.title)]||"";
  }
  const calls=new Map(),recent=new Map(), muted=new Set(), blocked=new Set();
  let cards=false, labelsAt=-1e4;
  const foot=new THREE.Vector3(), top=new THREE.Vector3();
  function peerAt(camera,x,y,touch=false){
    let best, distance=Infinity;
    for(const [id,p] of peers){
      if(!p.mesh.visible || !p.cur || p.away || blocked.has(id))continue;
      foot.copy(p.mesh.position);
      if(foot.distanceToSquared(camera.position)>50**2)continue;
      top.copy(foot);top.y+=2.05;
      foot.project(camera);top.project(camera);
      if(foot.z< -1 || foot.z>1 || top.z>1 || top.z< -1)continue;
      const w=innerWidth/2,h=innerHeight/2;
      const dy=h*(foot.y-top.y),dx=w*(top.x-foot.x);
      const u=x-w*(1+foot.x),v=y-h*(1-foot.y);
      const t=Math.min(1,Math.max(0,(u*dx+v*dy)/(dx*dx+dy*dy||1)));
      const d=Math.hypot(u-t*dx,v-t*dy);
      if(d<Math.max(touch?24:14,Math.min(70,Math.abs(dy)*.22)) && d<distance){
        distance=d;best=id;
      }
    }
    return best;
  }
  const contacts=createContacts({url,send:m=>send(m),nameOf:id=>peers.get(id)?.name,notice:(text,slot)=>onNotice?.(text,slot),refresh:()=>onGroups?.()});
  function updateLabel(id){
    const p=peers.get(id);
    if(!p)return;
    const band=p.band??0;
    const line=band===2 ? (RECRUIT[calls.get(id)?.value] || p.activity || MOODS[p.mood]) : "";
    const name=band===3?"班":p.name;
    const below=band===2?titleOf(id):"";
    if(p.printed===name+"|"+line+"|"+below)return;
    p.printed=name+"|"+line+"|"+below;
    p.mesh.remove(p.label);
    p.label.material.map.dispose();p.label.material.dispose();
    p.label=nameLabel(name,line,below);
    p.label.visible=band>0;
    if(band===3)p.label.scale.multiplyScalar(1.4);
    p.mesh.add(p.label);
  }
  // 距離で名札を間引く。毎フレーム全員分の文字を描かない。
  function updateLabels(now){
    if(now-labelsAt<220 || !peers.size)return;
    labelsAt=now;
    const here=getMe(), names=showNames(), near=[];
    for(const [id,p] of peers){
      if(!p.cur)continue;
      const d=(p.cur.x-here.x)**2+(p.cur.z-here.z)**2;
      const mate=group.has(id);
      if(names && !p.away && !blocked.has(id) && (d<32**2 || mate && d<85**2)){
        near.push({id,p,d,mate});
      }else {p.band=0;p.label.visible=false;}
    }
    near.sort((a,b)=>a.d-b.d);
    near.forEach(({id,p,d,mate},i)=>{
      const band=d<10**2 && i<5 ? 2 : d<32**2 && i<10 ? 1 : mate ? 3 : 0;
      if(band && band!==p.band){p.band=band;updateLabel(id);}
      p.band=band;p.label.visible=!!band;
    });
  }
  let groupChat = false;
  let meetings = [];
  let supportsWalk = false, parts = "";
  const groupBook = new Map();  // 種名 → 記録した人の id と表示名
  const pins = new Map();        // id → { x, z }（グループの人の目印）
  const teamQuests = new Map();  // id → [{ n: 生き物, r: 頼んだ人 }]（グループの人が受けているクエスト）
  let myQuests = [];             // 自分が受けているクエスト（つなぎ直したときに送り直す）
  let myPin = null;              // 自分の目印 { x, z }
  let want = false, retry = 0, retryTimer = 0, pingTimer = 0, lastSend = 0, lastSent = "";

  const status = (s) => onStatus?.(s);
  const count = () => onCount?.(ws && ws.readyState === 1 ? peers.size + 1 : 0);

  function addPeer({ id, name, style, s, g = null, mood = 0, title = "", activity="", extras }) {
    removePeer(id);
    const mesh = makePerson(style);
    const label = nameLabel(name,activity);
    mesh.add(label);
    mesh.visible = !!s;
    scene.add(mesh);
    const p = { mesh, label, name, style, s, cur: s ? { ...s } : null, phase: 0, g }; // g: 入っているグループ（ほかの人のグループも見えるように）
    peers.set(id, {...p,mood,title,extras:cleanExtras(extras),activity,away:AWAY.includes(activity)});
    labelsAt=-1e4;
    count();
  }
  function removePeer(id) {
    const p = peers.get(id);
    if (!p) return;
    scene.remove(p.mesh);
    disposeModel(p.mesh);
    setMount(p, null);
    peers.delete(id);
    count();
  }
  function clearPeers() { calls.clear(); for (const id of [...peers.keys()]) removePeer(id); setGroup([]); }
  function setGroup(ids, key = null) {
    for(const id of ids)if(id!==myId && !group.has(id)){
      recent.delete(id);recent.set(id,peers.get(id)?.name||"");
      if(recent.size>12)recent.delete(recent.keys().next().value);
    }
    const previous=group;
    group = new Set(ids.filter((id) => id !== myId));
    for(const id of previous)if(key!==groupKey||!group.has(id)){
      const p=peers.get(id);
      if(p?.card){p.card=null;updateLabel(id);}
    }
    if (key !== groupKey) {
      const old=groupKey;
      groupKey=key;
      groupBook.clear();
      meetings = [];
      onWalk?.({event:"group",g:key,old});
    }
    for (const id of [...pins.keys()]) if (!group.has(id)) pins.delete(id);
    for (const id of [...teamQuests.keys()]) if (!group.has(id)) teamQuests.delete(id);
    onGroup?.([...group]);
  }
  // 乗っている動物（種類が変わったら作り直す）
  function setMount(p, kind) {
    if (p.mount?.kind === kind) return;
    if (p.mount) { scene.remove(p.mount.mesh); disposeModel(p.mount.mesh); p.mount = null; }
    if (kind && makeMount) {
      const mesh = makeMount(kind);
      if (mesh) { scene.add(mesh); p.mount = { kind, mesh }; }
    }
  }

  function movePeer(m) {
    const p = peers.get(m.id);
    if (!p) return;
    p.s = m;
    if (!p.cur) p.cur = { ...m };
    p.mesh.visible = true;
  }

  // 散歩の中継の自動応答を計測。応答のない接続やタブを離れた間の値は表示しない。
  let pingAt = null, lastPing = -Infinity, roundTrip = null;
  function ping() {
    const now = performance.now();
    if (now - lastPing < 9000 || ws?.readyState !== 1) return;
    pingAt = lastPing = now;
    ws.send("ping");
  }
  function onMessage(ev) {
    if (ev.data === "pong") {
      if (pingAt !== null) {
        const ms = performance.now() - pingAt;
        roundTrip = !document.hidden && ms < 9000 ? Math.max(1, Math.round(ms)) : null;
        pingAt = null;
      }
      return;
    }
    let m;
    try { m = JSON.parse(ev.data); } catch { return; }
    if(blocked.has(m.from) && m.t==="inv" ||
      blocked.has(m.id) && (["g","c","gc","inv","sr","cs","sa","qf","cf","gp","gs","dec"].includes(m.t) || m.t==="friend" && m.state==="incoming") ||
      muted.has(m.id) && ["g","c","gc"].includes(m.t))return;
    if (m.t === "walkPart") {
      if (typeof m.part!=="string" || m.part.length>420) { parts=""; return; }
      parts=(m.first ? "" : parts)+m.part;
      if (parts.length>32000) { parts=""; return; }
      if (!m.last) return;
      const data=parts; parts="";
      try { m={...JSON.parse(data),t:"walk"}; } catch { return; }
    }
    if(m.t==="refreshProfile"){
      // 上限を超えた操作は繰り返さない。公開先や班が変わっていても最新の状態だけを送り直す。
      if(refreshTimer===null)refreshTimer=setTimeout(()=>{
        refreshTimer=null;
        if(!myId||ws?.readyState!==1)return;
        publisher.reset();
        publish();
        send({t:"activity",value:lastActivity});
        sendState();
      },1100);
    } else if (m.t === "walk") {
      if (!["state","change"].includes(m.event) || (groupKey && m.g===groupKey)) onWalk?.(m);
    } else if(["friend","friendsReady","friendInfo"].includes(m.t))contacts.message(m);
    else if(m.t==="recruit" && Number.isInteger(m.value) && RECRUIT[m.value]!==undefined){
      if (m.value) calls.set(m.id,{value:m.value,end:performance.now()+Math.min(CALL_TIME,m.left)});
      else calls.delete(m.id);
      updateLabel(m.id);onGroups?.();
    } else if(m.t==="recruitWait"){
      onNotice?.("募集札の変更は15秒あけてください。");
    } else if(m.t==="activity"){
      const p=peers.get(m.id);
      if(p && ACTIVITIES.includes(m.value) && p.activity!==m.value){
        p.activity=m.value;
        p.away=AWAY.includes(m.value);
        updateLabel(m.id);onGroups?.();
      }
    } else if (m.t === "mood") {
      if (peers.has(m.id)) { peers.get(m.id).mood=m.value; updateLabel(m.id);onGroups?.(); }
    } else if (m.t === "welcome") {
      supportsWalk=m.walks===1;
      groupChat=m.groupChat===1;cards=m.cards===1;
      myId = m.id; retry = 0;lastActivity="";groupCards=m.groupCards===1;
      publisher.reset();
      clearPeers();
      for (const p of m.peers) addPeer(p);
      status("online"); count();contacts.connected();publish();
      const dp = devPass?.();
      if (dp) send({ t: "dev", p: dp });
      if (myPin) send({ t: "pin", ...myPin });
      if (myQuests.length) send({ t: "qs", list: myQuests });
      sendState(); // つないだらすぐ自分の位置を知らせる（画面が止まっている裏のタブでも見えるように）
    } else if (m.t === "join") addPeer(m);
    else if (m.t === "leave") {calls.delete(m.id);contacts.left(m.id);removePeer(m.id);}
    else if (m.t === "s") movePeer(m);
    else if (m.t === "moves" && Array.isArray(m.list) && m.list.length <= 6) {
      for (const move of m.list) if (move?.t === "s") movePeer(move);
    } else if (m.t === "g") {
      const pose=receiveGesture(m);
      if(pose)peers.get(m.id)?.mesh.userData.playGesture(pose);
    }
    else if (m.t === "c") { const p = peers.get(m.id); if (p) onChat?.(p.name, m.c, p.mesh); }
    else if (m.t === "gc" || m.t === "gcError") {
      if (!groupChat || !groupKey || m.g !== groupKey) return;
      if (m.t === "gcError") onGroupChat?.(m);
      else if ((m.id === myId || group.has(m.id)) && groupText(m.text) && [...m.text].length <= GROUP_TEXT_MAX) {
        onGroupChat?.({...m, mine:m.id === myId});
      }
    }
    else if(m.t==="invited" && peers.has(m.id) && Number.isInteger(m.purpose) && PURPOSES[m.purpose])
      onInviteSent?.(m.id,m.purpose);
    else if(m.t==="inviteWait")onNotice?.("お誘いは3秒以上あけてください。同じ相手には1分後に送れます。");
    else if (m.t === "inv") {
      const purpose=m.purpose??0;
      if(mood()!==2 && peers.has(m.from) && Number.isInteger(purpose) && PURPOSES[purpose])
        onInvite?.(m.from, peers.get(m.from).name,purpose,m.same===true,m.room,m.game);
    }
    else if (m.t === "gm" && typeof m.g === "string" && Array.isArray(m.members)) {
      // だれとだれがグループか（自分のグループ以外も）
      for (const [id, p] of peers) {
        if (m.members.includes(id)) p.g = m.g; else if (p.g === m.g) p.g = null;
      }
      onGroups?.();
    } else if (m.t === "devok") { isDev = true; onGroups?.(); }
    else if (m.t === "ivx") onInviteFailed?.(peers.get(m.from)?.name || "", !!m.full, !!m.busy);
    else if (m.t === "dec") onDecline?.(peers.get(m.id)?.name || "相手");
    else if (m.t === "grp") {
      setGroup(m.members || [], m.g || null);
      if(groupCards&&group.size&&options.access==="group")publish(true);
      for (const p of m.pins || []) if (p.id !== myId && group.has(p.id)) pins.set(p.id, { x: p.x, z: p.z });
      for (const q of m.quests || []) if (q.id !== myId && group.has(q.id)) teamQuests.set(q.id, q.list || []);
      if (group.size && myQuests.length) send({ t: "qs", list: myQuests }); // グループに入ったら、受けているクエストを知らせる
    } else if (m.t === "meeting" && groupKey && m.g === groupKey && Array.isArray(m.list)) {
      meetings = m.list;
      onMeetings?.();
    } else if (m.t === "pin") {
      if (!group.has(m.id)) return;
      if (Number.isFinite(m.x)) pins.set(m.id, { x: m.x, z: m.z }); else pins.delete(m.id);
    } else if (m.t === "qs") {
      if (group.has(m.id)) teamQuests.set(m.id, m.list || []);
    } else if (m.t === "gb" && groupKey && m.g === groupKey && Array.isArray(m.list)) {
      for (const r of m.list) {
        if (!r || typeof r.n !== "string" || typeof r.id !== "string" || typeof r.name !== "string") continue;
        if (!groupBook.has(r.n)) groupBook.set(r.n, new Map());
        groupBook.get(r.n).set(r.id, r.name);
      }
      onGroupBook?.();
    } else if (m.t === "qf") {
      if (group.has(m.id)) onTeamFound?.(m.n, m.x, m.z, peers.get(m.id)?.name || "グループの人");
    } else if (["gp", "gs", "sr", "sa", "cs", "cf"].includes(m.t)) {
      if (m.to && m.to !== myId) return; // 宛先のある知らせ（sr・sa）は、自分あてのときだけ
      if (group.has(m.id)) onTeam?.(m, peers.get(m.id)?.name || "グループの人");
    }
    else if(m.t==="pg"){
      if(!groupCards||!groupKey||groupKey!==m.g||!group.has(m.id))return;
      const p=peers.get(m.id);
      if(!p)return;
      const card={title:cleanTitle(m.title),extras:cleanExtras(m.extras)};
      p.card=card.title||Object.keys(card.extras).length?card:null;
      updateLabel(m.id);onGroups?.();
    }
    else if (m.t === "p") {
      const p = peers.get(m.id);
      if(!p)return;
      const title=cleanTitle(m.title);
      if(p.style!==m.style)
        addPeer({id:m.id, name:m.name,style:m.style,s:p.s,g:p.g,mood:p.mood,title,activity:p.activity,extras:m.extras});
      else {
        Object.assign(p,{name:m.name,title,extras:cleanExtras(m.extras),card:null});
        updateLabel(m.id);
      }
      onGroups?.();
    }
  }

  function connect() {
    if (!want || !url) return;
    // 再試行のたびに散歩中の表示を「接続中」に戻さない。
    if (!retry) status("connecting");
    const q = new URLSearchParams({ name: profile.name, style: visibleLook(), batch: "1" });
    q.set("mood",String(mood()));
    if (key) q.set("k", key);
    try { ws = new WebSocket(`${url}?${q}`); } catch { scheduleRetry(); return; }
    ws.onmessage = onMessage;
    ws.onclose = (e) => {
      clearTimeout(refreshTimer);refreshTimer=null;
      supportsWalk=false; groupChat=false; groupCards=false; parts="";
      isDev = false;
      if (e.reason === "kicked") { want = false; onKicked?.(); } // 開発者に外された: つなぎ直さない
      if (e.reason === "replaced") key = peerKey(true); // 同じ合言葉の別の画面がつないだ: こちらは新しい合言葉でつなぎ直す
      clearInterval(pingTimer);contacts.reset(); clearPeers(); myId = null; ws = null; count();
      if (want) scheduleRetry(); else status("off");
    };
    ws.onerror = () => { /* onclose で扱う */ };
    ws.onopen = () => {
      lastSent = "";
      pingAt = roundTrip = null;
      lastPing = -Infinity;
      ping();
      clearInterval(pingTimer);
      // つながりを保つ。位置をしばらく送っていなければ（裏のタブで画面が止まっているときなど）、ping の代わりに位置を送る
      pingTimer = setInterval(() => {
        if (ws?.readyState !== 1) return;
        if (myId && walking && performance.now() - lastSend > 20000) sendState(); else ping();
      }, 25000);
    };
  }
  // つながらないときは、間を空けながらつなぎ直す（最長 30 秒）
  function scheduleRetry() {
    status("retrying");
    clearTimeout(retryTimer);
    retryTimer = setTimeout(connect, Math.min(30000, 1000 * 2 ** retry++));
  }
  const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  function sendState() {
    if (!myId || !walking) return;
    try { send({ t: "s", ...visibleState() }); lastSend = performance.now(); } catch { /* まだ準備ができていない */ }
  }
  function applyFields(next){
    const lookChanged=options.look!==next.look;
    options=next;
    if(!myId||ws?.readyState!==1)return true;
    if(!options.activity&&lastActivity){
      const value=AWAY.includes(lastActivity)?"離席中":"";
      if(value!==lastActivity){lastActivity=value;send({t:"activity",value});}
    }
    const ok=publish();
    if(lookChanged)sendState();
    return ok;
  }
  window.addEventListener("storage",e=>{
    if(e.key!==fieldsKey&&e.key!==null)return;
    let other;
    try{
      if(e.storageArea!==localStorage)return;
      other=JSON.parse(e.newValue);
    }catch{} // 削除や読み取り失敗のときも共有を止める。
    const next=limitSharing(options,other);
    const narrowed=Object.keys(next).some(k=>next[k]!==options[k]);
    if(narrowed)applyFields(next);
    onFields?.(narrowed);
  });

  return {
    get enabled() { return want; },
    setEnabled(on) {
      want = !!on && !!url;
      clearTimeout(retryTimer);
      if (want && !ws) connect();
      if (!want && ws) ws.close();
      if (!want) { retry = 0; status(url ? "off" : "unavailable"); }
    },
    setProfile(name, style, title = profile.title) {
      profile = { name, style, title:cleanTitle(title) };
      publish();
    },
    sendGesture(id) { send({ t: "g", id }); },
    sendChat(id) { send({ t: "c", id }); },
    get supportsGroupChat() { return groupChat; },
    sendGroupChat(value, seq) {
      const text = groupText(value);
      if (!text || [...text].length > GROUP_TEXT_MAX || !groupChat || !groupKey || !myId ||
          !group.size || !want || ws?.readyState !== 1) return false;
      const body = JSON.stringify({t:"gc", g:groupKey, seq, text, to:groupAudience([myId, ...group])});
      if (new TextEncoder().encode(body).length > 1024) return false;
      try { ws.send(body); return true; } catch { return false; }
    },
    samplePing() {
      if (!this.online || document.hidden) return null;
      const now = performance.now();
      if (now - lastPing > 15000 || (pingAt !== null && now - pingAt > 3000)) roundTrip = null;
      ping();
      return roundTrip;
    },
    get online() { return ws?.readyState === 1 && !!myId; },
    // 毎フレーム呼ぶ。自分の位置を送り、他の人のアバターを目標の位置へなめらかに近づける
    get fields(){return options;},
    get style(){return profile.style;},
    get supportsGroupCards(){return groupCards&&this.online;},
    get ownTitle(){return TITLES[profile.title]||"";},
    get supportsCards(){return cards && this.online;},
    peerAt, publish,
    isMuted:id=>muted.has(id), isBlocked:id=>blocked.has(id),
    silence(id,block=false){
      if(!peers.has(id))return;
      const set=block?blocked:muted;
      if(set.has(id))set.delete(id);else set.add(id);
      if(block && set.has(id) && contacts.request(id)==="incoming")contacts.act("decline",id);
      labelsAt=-1e4;onGroups?.();
    },
    get publicStyle(){return visibleLook();},
    extrasOf(id){const p=peers.get(id);return p?.card?.extras||p?.extras||{};},
    cardInGroup(id){return !!peers.get(id)?.card;},
    setFields(next){
      const nextFields=shareOptions(next);
      let written=true;
      try{localStorage.setItem(fieldsKey,JSON.stringify(nextFields));}
      catch{written=false;try{localStorage.removeItem(fieldsKey);}catch{}}
      return applyFields(written?nextFields:{...options,access:"self",look:false,activity:false})&&written;
    },
    activity(value){
      if(!options.activity)value=AWAY.includes(value)?"離席中":"";
      for(const [id,v] of calls)if(performance.now()>=v.end){
        calls.delete(id);updateLabel(id);onGroups?.();
      }
      if(this.online && lastActivity!==value && ACTIVITIES.includes(value)) {
        lastActivity=value;send({t:"activity",value});
      }
    },
    update(dt, showPeers = true, camera = null) {
      const now = performance.now();
      const eye = camera?.position;
      const focal = camera ? innerHeight * camera.projectionMatrix.elements[5] / 2 : 0;
      walking=showPeers;
      if(showPeers)updateLabels(now);
      if (showPeers && ws?.readyState === 1 && myId && now - lastSend > 1000 / SEND_HZ) {
        const me = visibleState();
        const key = [me.x.toFixed(1), me.y.toFixed(1), me.z.toFixed(1), me.yaw.toFixed(2), me.sp > 0.3, me.ride, me.fly, (me.rx || 0).toFixed(2)].join();
        // 動いていないときは 2 秒に 1 回だけ送る
        if (key !== lastSent || now - lastSend > 2000) {
          send({ t: "s", ...me });
          lastSent = key; lastSend = now;
        }
      }
      const k = 1 - Math.exp(-dt * 10);
      for (const [id,p] of peers) {
        if (!p.s || !p.cur) continue;
        // 名前や班、移動中の位置を保つため、今もいる人の体だけを着せ替える。
        if(outfitArrived(p.mesh)){
          const old=p.mesh;
          p.mesh=makePerson(p.style);
          p.mesh.add(p.label);
          p.mesh.userData.gesture=old.userData.gesture;
          scene.remove(old);disposeModel(old);scene.add(p.mesh);
        }
        const visible=showPeers && !p.away && !blocked.has(id) && !crowded(p.s.x,p.s.z);
        p.mesh.visible = visible;
        if (p.mount) p.mount.mesh.visible = visible;
        if (!visible) continue;
        const c = p.cur, s = p.s;
        // 遠くへ一気に動いた（ワープ）ときは補間しない
        if (Math.hypot(s.x - c.x, s.z - c.z) > 30) Object.assign(c, s);
        const prevX = c.x, prevZ = c.z;
        c.x += (s.x - c.x) * k; c.y += (s.y - c.y) * k; c.z += (s.z - c.z) * k;
        let dy = s.yaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        c.yaw += dy * k;
        c.rx = (c.rx || 0) + ((s.rx || 0) - (c.rx || 0)) * k; c.rz = (c.rz || 0) + ((s.rz || 0) - (c.rz || 0)) * k;
        p.phase += (s.sp || 0) * dt * 2.2;
        setMount(p, s.ride || null);
        if (p.mount) {
          // 動物を置き、その背中に座らせる（自分が乗っているときと同じ置き方）
          const m = p.mount.mesh;
          m.position.set(c.x, c.y, c.z);
          m.rotation.set(c.rx, c.yaw, c.rz, "YXZ");
          m.userData.flying = !!s.fly;
          const flap = s.fly && c.rx > .06;
          const advance = s.fly ? dt * (flap ? 9 : 2.5) : 1.6 * Math.hypot(c.x - prevX, c.z - prevZ);
          p.mount.phase = (p.mount.phase ?? 0) + advance;
          m.userData.animate?.(p.mount.phase, s.fly ? (flap ? .45 : .05) : Math.min(.5, (s.sp || 0) * .06), now / 1000, dt);
          seatRider(p.mesh, m);
        } else {
          p.mesh.position.set(c.x, c.y, c.z);
          p.mesh.rotation.set(0, c.yaw, 0);
          p.mesh.userData.animate(p.phase, Math.min(0.7, (s.sp || 0) * 0.12));
        }
        // 合流した人の頭や背中がカメラをふさぐ間も、移動の補間は止めない。
        if (eye && eye.y > c.y-.5 && eye.y < p.mesh.position.y+2.7 &&
            (eye.x-c.x)**2 + (eye.z-c.z)**2 < (p.mount ? 1.6 : 1.15)**2) {
          p.mesh.visible = false;
          if (p.mount) p.mount.mesh.visible = false;
        } else if (p.label.visible && p.band !== 3) {
          // 並木で合流したときも、名前が画面幅を超えたり、道案内を隠したりしないようにする。
          // 32px で描いた文字は画面上で最大 19px。遠景と撮影時は元の大きさを使う。
          const {width, height} = p.label.material.map.image;
          let unit = LABEL_UNIT;
          if (focal > 0) {
            top.copy(p.mesh.position).add(p.label.position).applyMatrix4(camera.matrixWorldInverse);
            const limit = Math.min(19 / 32, Math.max(1, innerWidth - 28) / width);
            unit = Math.min(unit, limit * Math.max(0, -top.z) / focal);
          }
          p.label.scale.set(width * unit, height * unit, 1);
        }
      }
    },
    hideLabels(hide){
      for(const p of peers.values()){
        hide(p.label);
        hide(p.mesh.userData.chatBubble?.sprite);
      }
    },
    hidePeople(hide,ids){for(const [id,p] of peers)if(!ids?.includes(id)){hide(p.mesh);hide(p.mount?.mesh);}},
    portraitBody(id){return peers.get(id)?.mesh;},
    portraitPlace(id){
      const s=peers.get(id)?.s;
      return s && {x:s.x,z:s.z};
    },
    roster() { return [...peers].map(([id,p])=>[p.cur?.x,p.cur?.z,p.name,p.style,id,group.has(id)]); },
    titleOf,
    activityOf(id) {return peers.get(id)?.activity||"";},
    // ミニマップなどに使う他の人の位置（[x, z, 名前, 見た目, id, 同じグループか]）
    positions() { return [...peers.entries()].filter(([id, p]) => p.cur && !p.away && !blocked.has(id)).map(([id, p]) => [p.cur.x, p.cur.z, p.name, p.style, id, group.has(id)]); },
    // グループ
    get supportsWalk() { return supportsWalk && this.online; },
    contacts,
    recruit(value){send({t:"recruit",value});},
    callOf(id=myId){return calls.get(id);},
    recent(){return Array.from(recent).reverse().filter(([id])=>!group.has(id));},
    get groupKey() { return groupKey; },
    walk(cmd) {
      if (!this.supportsWalk) return false;
      const body={...cmd,t:"walk",g:groupKey};
      if (["gallery","publish","submit","withdraw","expiry"].includes(cmd.action)) {
        const owner=galleryKey(url);
        if (!owner && cmd.action==="submit") return false;
        if (owner) body.owner=owner;
      }
      if (new TextEncoder().encode(JSON.stringify(body)).length>1024) return false;
      if (["find","note","reserve"].includes(cmd.action)) sendState();
      send(body);
      return true;
    },
    moodOf(id) { return id===myId ? mood() : peers.get(id)?.mood || 0; },
    nameOf(id) { return id===myId ? profile.name : peers.get(id)?.name || ""; },
    invite(id,purpose=0,room) {
      if(blocked.has(id) || !peers.has(id) || !this.online || purpose && !cards)return false;
      if(purpose===3 && !room?.id)return false;
      send({t:"inv",to:id,purpose,...(purpose===3?{room:room.id,game:room.game}:{})});return true;
    },
    accept(id) { send({ t: "acc", from: id }); },
    decline(id) { send({ t: "dec", from: id }); },
    leaveGroup() { send({ t: "lg" }); },
    groupOf(id) { return peers.get(id)?.g || null; }, // ほかの人が入っているグループ
    get isDev() { return isDev; },
    kick(id) { if (isDev) send({ t: "kick", id }); },
    get groupSize() { return group.size; },
    get groupIds() { return [...group]; }, // 今グループにいる人（自分以外）の id
    get groupBookReady() { return groupKey !== null; },
    groupBook() { return groupBook; },
    meetings() { return meetings; },
    setAttendance(key, state) { if (groupKey) send({ t: "attendance", key, state }); },
    addGroupBook(n) { if (groupKey && group.size) send({ t: "gb", n }); },
    inGroup(id) { return group.has(id); },
    // 目印（1 人 1 つ）。null で消す。グループの人には、その人の目印が見える
    setPin(p) { myPin = p ? { x: p.x, z: p.z } : null; send({ t: "pin", ...(myPin || { x: null, z: null }) }); },
    groupPins() { return [...pins.entries()].filter(([id]) => !blocked.has(id)).map(([id, p]) => ({ ...p, id, name: peers.get(id)?.name || "?" })); },
    // グループで一緒にクエスト: 自分が受けているクエストを知らせる／グループの人のクエスト／見つけた場所を知らせる
    setQuests(list) { myQuests = list.slice(0, 5); send({ t: "qs", list: myQuests }); },
    teamQuests() { return [...teamQuests.entries()].filter(([, l]) => l.length).map(([id, list]) => ({ id, name: peers.get(id)?.name || "?", list })); },
    sendFound(n, x, z) { send({ t: "qf", n, x, z }); },
    // グループの人への知らせ（仲間の報告・協力クエストなど）
    sendTeam(m) { send(m); },
    get myId() { return myId; },
  };
}
