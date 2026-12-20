import {writeProgress} from "../progress/write.js";
import { motionPreference } from "../ui/motion.js";
// 集合写真は班で招待に応じた人だけが参加。画像は各端末で描き、送るのは構図と設定だけ。
import * as THREE from "three";
import { icon } from "../ui/icons.js";

// 画像の保存: スマホでは共有の画面を開き、「画像を保存」でカメラロールに入れられるようにする。
// PC や共有できないブラウザーでは、これまでどおりダウンロードする。a: 保存のリンク（href に data URL、download にファイル名）
export function setupImageSave(a) {
  if (!a || !matchMedia("(pointer: coarse)").matches || !navigator.canShare) return;
  let file = null;
  try {
    const [head, b64] = a.href.split(",");
    const type = head.match(/data:([^;]+)/)?.[1] || "image/jpeg";
    const bin = atob(b64), buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    file = new File([buf], a.getAttribute("download") || "photo.jpg", { type });
    if (!navigator.canShare({ files: [file] })) return;
  } catch { return; }
  a.innerHTML = a.innerHTML.replace("画像を保存", "写真に保存");
  a.addEventListener("click", (e) => {
    e.preventDefault(); e.stopPropagation();
    navigator.share({ files: [file] }).catch(() => { /* やめたときは何もしない */ });
  });
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// 選べるしぐさ（gestures.js の名前）
export const PHOTO_POSES = [["", "そのまま"], ["wave", "手を振る"], ["joy", "喜ぶ"], ["point", "指を指す"], ["come", "一緒に行こう"], ["bow", "お辞儀"]];

// 写すもの（撮る人が選ぶ。ほかの人の画面で撮り直すときも同じにする）: b 建物の名前 / m 生き物の目印 / n 名前のタグ / s 自分の名前のタグ
const SHOW_OPTS = [["a","自分"],["p","相棒"],["h","ほかの人"],["u","NPC"],["k","掲示板・案内板"],["m","観察写真と支柱"],["b","建物名"],["n","みんなの名札"],["s","自分の名札"],["q","依頼の案内"],["w","野生動物"],["d","日付と場所"]];
const PRESETS=[["ひとり","apwd"],["集合","aphnswd"],["風景","d"],["野生の生き物","wd"]];
const defaults={a:true,p:true,h:true,u:true,k:true,m:true,b:false,n:true,s:true,q:false,w:true,d:true};
let showOpts=(()=>{try{return {...defaults,...JSON.parse(localStorage.getItem("photoShow")||"{}")};}catch{return {...defaults};}})();
// 選んだ要素だけを描画し、見本や撮影が終わるたびに元の表示へ戻す。
export function createPhoto(ctx) {
  function poses(){
    const earned=ctx.extraPoses?.()||[];
    return [...PHOTO_POSES,...(earned.includes(1)?[["wings","翼を広げる"]]:[]),
      ...(earned.includes(2)?[["branch","枝を見上げる"]]:[]),
      ...(earned.includes(3)?[["listen","耳をすます"]]:[])];
  }
  const panel = document.createElement("div");
  panel.id = "photo-panel"; panel.hidden = true; panel.setAttribute("role", "dialog");
  document.body.append(panel);
  const count = document.createElement("div");
  count.id = "photo-count"; count.hidden = true;
  document.body.append(count);
  // ほかの人が操作中のときの帯（画面の上）
  const busyEl = document.createElement("div");
  busyEl.id = "photo-busy"; busyEl.hidden = true;
  document.body.append(busyEl);

  let mine = false;      // 自分が撮る人として操作中
  let remote = null;     // ほかの人が操作中: { name, timer }
  let counting = false, delay=3, format="original", frame=true;
  let revision=0, shotId="", line="row", asking=false, lastAsk=-Infinity, countingTimer;
  const guests=new Set();
  function members(){
    const n=ctx.net();
    return [n.myId,...[...guests].filter(id=>n.inGroup(id))].slice(0,8);
  }
  function layout(ids,alignment,cam){
    const mid=new THREE.Vector3();
    cam.getWorldDirection(mid);
    const angle=Math.atan2(-mid.x,-mid.z);
    const center=ctx.avatar().position;
    const view=cam.clone();
    const across=alignment==="pair"?Math.ceil(ids.length/2):ids.length;
    const dist=Math.max(4.2,(across*.64+.8)/(Math.tan(view.fov*Math.PI/360)*Math.min(.94,view.aspect)));
    view.position.set(center.x+Math.sin(angle)*dist,center.y+2+dist*.14,center.z+Math.cos(angle)*dist);
    view.lookAt(center.x,center.y+1,center.z);
    return view;
  }
  function arrange(ids,alignment,cam){
    if(!ids||!alignment)return ()=>{};
    const root=ctx.net().myId===ids[0]?ctx.avatar():ctx.net().portraitBody(ids[0]);
    if(!root)return ()=>{};
    const origin=root.position.clone(),restore=[];
    const direction=cam.getWorldDirection(new THREE.Vector3()),angle=Math.atan2(-direction.x,-direction.z);
    const across=alignment==="pair"?Math.ceil(ids.length/2):ids.length;
    for(const [i,id] of ids.entries()){
      const body=id===ctx.net().myId?ctx.avatar():ctx.net().portraitBody(id);
      if(!body)continue;
      const at=body.position.clone(),q=body.quaternion.clone(),visible=body.visible;
      restore.push(()=>{body.position.copy(at);body.quaternion.copy(q);body.visible=visible;});
      const second=i>=across;
      const offset=(i%across-(second?ids.length-across-1:across-1)/2)*1.18;
      const dz=second?-1.25:alignment==="arc"?offset*offset*.13:0;
      const x=origin.x+offset*Math.cos(angle)+dz*Math.sin(angle),z=origin.z-offset*Math.sin(angle)+dz*Math.cos(angle);
      body.position.set(x,ctx.heightAt(x,z)+(second ? .45 : 0),z);
      body.rotation.set(0,angle+Math.PI-(alignment==="arc"?offset*.22:0),0);
      body.visible=true;
    }
    return ()=>restore.forEach(f=>f());
  }
  function composition(){
    if(!shotId || !showOpts.h || !inGroup())return {cam:ctx.camera,opts:{...showOpts,h:false}};
    const ids=members();
    return {cam:line?layout(ids,line,ctx.camera):ctx.camera,opts:{...showOpts,ids,line,a:true,p:false}};
  }
  // 小さな見本は設定を変えたときだけ描く。
  function refreshPreview(){
    const current=++revision;
    panel.querySelectorAll("[data-preset]").forEach(b=>b.setAttribute("aria-pressed",String(SHOW_OPTS.every(([k])=>showOpts[k]===PRESETS[b.dataset.preset][1].includes(k)))));
    requestAnimationFrame(()=>{
      if(current!==revision || panel.hidden || !mine)return;
      const preview=panel.querySelector(".ph-sample");
      if(!preview)return;
      const {cam,opts}=composition();
      capture(cam,false,opts,canvas=>{
        const d=crop(canvas.width,canvas.height);
        preview.width=360;preview.height=Math.round(360*d.h/d.w);
        preview.getContext("2d").drawImage(canvas,d.x,d.y,d.w,d.h,0,0,preview.width,preview.height);
      });
    });
  }

  const inGroup = () => { try { return ctx.net().groupSize > 0; } catch { return false; } };
  const send = (m) => { if (inGroup()) try { ctx.net().sendTeam(m); } catch { /* つながっていないときは自分だけ */ } };
  let returnTo=null;
  function previous() {
    const back=returnTo;
    close();
    back?.();
  }
  function show(html) {
    panel.innerHTML = html;
    const head=panel.querySelector(".ph-head");
    head.insertAdjacentHTML("afterbegin",`<button type="button" class="paper-prev">${icon("back")} 戻る</button>`);
    if(!head.querySelector(".ph-close"))head.insertAdjacentHTML("beforeend",`<button type="button" class="ph-close" aria-label="閉じる">${icon("close")}</button>`);
    head.querySelector(".paper-prev").onclick=previous;
    panel.scrollTop=0;
    panel.querySelectorAll(".ph-close").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); close(); }));
    if (panel.hidden) { panel.hidden = false; ctx.panelOpened?.(); }
  }
  // 窓を閉じる。撮る前にやめたら、ほかの人にも知らせる
  function close() {
    if (panel.hidden) return;
    returnTo=null;
    panel.hidden = true; ctx.panelClosed?.();
    if (asking){asking=false;reply(false);}
    if (mine && !counting) {mine=false;if(shotId)send({t:"gp",s:"end",shot:shotId});shotId="";guests.clear();}
  }

  // しぐさを選ぶ窓（撮る人）
  function openMenu(back) {
    if(remote?.accepted){ctx.showToast("集合写真の撮影中です。",2400);return;}
    if(remote)return reply(true);
    if (counting) return;
    returnTo=typeof back==="function" ? back : null;
    const g = inGroup() && ctx.net().moodOf(ctx.net().myId)!==2;
    mine=true;shotId="";guests.clear();
    show(`<div class="ph-head">${icon("camera")} <b>${g ? "集合写真を撮る" : "記念写真を撮る"}</b><button type="button" class="ph-close">閉じる</button></div>
      <p>${g?"誘いに応じた人だけが写ります。ポーズは一人ずつ選べます。":"自分も写したいときは、三人称の視点で撮ってみよう。"}</p>
      ${g?`<div class="ph-invite"><button type="button" data-ask>班を集合写真に誘う</button><span data-guests></span>
        <label hidden>並び方<select name="line"><option value="row">横一列</option><option value="pair">二列</option><option value="arc">半円</option><option value="">そのまま</option></select></label></div>`:""}
      <canvas class="ph-sample" aria-label="撮影範囲の見本"></canvas>
      <div class="ph-preset">${PRESETS.map(([name],i)=>`<button data-preset="${i}" type="button">${name}</button>`).join("")}</div>
      <details><summary>写すものを選ぶ</summary><div class="ph-opts">${SHOW_OPTS.map(([k, name]) => `<label><input type="checkbox" data-opt="${k}"${showOpts[k] ? " checked" : ""} /> ${esc(name)}</label>`).join("")}</div>
      </details>
      <div class="ph-choices"><label>タイマー<select name="delay">${[3,5,10].map(n=>`<option value="${n}" ${n===delay?"selected":""}>${n}秒</option>`).join("")}</select></label>
      <label>構図<select name="format">${[["original","画面のまま"],["wide","横長"],["tall","縦長"],["square","正方形"]].map(([v,n])=>`<option value="${v}" ${format===v?"selected":""}>${n}</option>`).join("")}</select></label>
      <label><input type="checkbox" name="frame" ${frame?"checked":""}>野帳の枠</label></div>
      <p class="ph-note">ポーズを選ぶと撮影が始まります。</p>
      <div class="ph-poses">${poses().map(([id, name]) => `<button type="button" data-pose="${id}">${esc(name)}</button>`).join("")}</div>
    `);
    refreshPreview();
    if(g){
      const align=panel.querySelector("[name=line]");
      align.value=line;
      align.onchange=()=>{line=align.value;refreshPreview();};
      panel.querySelector("[data-ask]").onclick=e=>{
        if(!inGroup() || performance.now()-lastAsk<10000)return ctx.showToast("少し待ってから誘ってください。");
        lastAsk=performance.now();
        shotId=crypto.randomUUID().slice(0,8);
        send({t:"gp",s:"open",shot:shotId});
        e.target.hidden=true;align.closest("label").hidden=false;
        panel.querySelector("[data-guests]").textContent="班に声をかけました。参加を待っています。";
        panel.querySelector('[data-preset="1"]').click();
      };
    }
    panel.querySelector("[name=delay]").onchange=e=>{delay=Number(e.target.value);};
    panel.querySelector("[name=frame]").onchange=e=>{frame=e.target.checked;};
    panel.querySelector("[name=format]").onchange=e=>{format=e.target.value;refreshPreview();};
    for(const b of panel.querySelectorAll("[data-preset]")) b.onclick=()=>{
      const keys=PRESETS[b.dataset.preset][1];
      for(const c of panel.querySelectorAll("[data-opt]")) c.checked=showOpts[c.dataset.opt]=keys.includes(c.dataset.opt);
      writeProgress({photoShow:JSON.stringify(showOpts)});
      refreshPreview();
    };
    panel.querySelectorAll("[data-opt]").forEach((c) => c.addEventListener("change", () => {
      showOpts[c.dataset.opt] = c.checked;
      refreshPreview();
      writeProgress({photoShow:JSON.stringify(showOpts)});
    }));
    panel.querySelectorAll("[data-pose]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      if(shotId && (!showOpts.h || !showOpts.a))return ctx.showToast("集合写真では「自分」と「ほかの人」を選んでください。");
      if(shotId && !guests.size)return ctx.showToast("参加した人がまだいません。撮影をやめるときは「閉じる」を押してください。");
      counting = true;
      panel.hidden = true; ctx.panelClosed?.();
      if(shotId)send({ t:"gp",s:"go",shot:shotId,delay });
      countdown(b.dataset.pose,()=>{
        try{
          const {cam,opts}=composition();
          const shot=shoot(cam,false,opts);
          ctx.taken?.();
          if(shotId && opts.ids) sendShot(cam,opts);
          preview(shot,null);
        }finally{
          shotId="";guests.clear();mine=false;counting=false;
        }
      });
    }));
  }

  function countdown(pose, done,wait=delay) {
    let n = wait;
    const step = () => {
      count.textContent = String(n); count.hidden = false;
      count.classList.remove("pop"); void count.offsetWidth; count.classList.add("pop");
      if (n === 2 && pose) ctx.playGesture(pose); // ポーズの途中で撮れるよう、少し前から始める
      if (n === 0) { count.hidden = true; done(); return; }
      n--;
      countingTimer=setTimeout(step, 1000);
    };
    step();
  }

  // 撮る: 指定したカメラで1枚描いて、画像にする。withMe: 自分の姿も写す（ほかの人のカメラで撮り直すとき）
  function crop(w,h,shape=format){
    const ratio=({wide:16/9,tall:3/4,square:1})[shape] || w/h;
    const width=Math.round(Math.min(w,h*ratio)),height=Math.round(Math.min(h,w/ratio));
    return {w:width,h:height,x:(w-width)/2,y:(h-height)/2};
  }
  function capture(cam,withMe,opts,copy){
    const av=ctx.avatar(), wasVisible=av.visible;
    let restore,undo;
    try {
      undo=arrange(opts.ids,opts.line,cam);
      if(withMe)av.visible=true;
      restore=ctx.prepare?.({...opts,s:opts.s&&av.visible});
      ctx.renderer.render(ctx.scene,cam);
      return copy(ctx.renderer.domElement);
    } finally {
      restore?.();undo?.();
      av.visible=wasVisible;
    }
  }
  function shoot(cam, withMe=false, opts=showOpts, shape=format, border=frame) {
    return capture(cam,withMe,opts,canvas=>({
      url:canvas.toDataURL("image/jpeg",.94),...crop(canvas.width,canvas.height,shape),date:opts.d,frame:border,
      place:opts.d ? ctx.place(cam.position) : ""
    }));
  }
  function sendShot(cam, opts) {
    const p = cam.position, q = cam.quaternion;
    send({ t: "gs", shot:shotId,ids:opts.ids,line:opts.line,c: [p.x, p.y, p.z, q.x, q.y, q.z, q.w].map((v) => Math.round(v * 1000) / 1000), f: cam.fov, format,frame,o: SHOW_OPTS.map(([k]) => (opts[k] ? k : "")).join("") });
  }
  // 下に帯を付け、タイトルと日付を入れて見せる
  function preview(shot, fromName) {
    const img = new Image();
    img.onload = () => {
      const W = Math.min(2048,Math.max(1000,shot.w)), H = Math.round((W * shot.h) / shot.w), band = shot.frame || shot.date ? 70 : 0;
      const c = document.createElement("canvas"); c.width = W; c.height = H + band;
      const g = c.getContext("2d");
      g.drawImage(img, shot.x, shot.y, shot.w, shot.h, 0, 0, W, H);
      g.fillStyle = "#23392a"; g.fillRect(0, H, W, band);
      g.fillStyle = "#fff"; g.font = "bold 30px sans-serif"; g.textBaseline = "middle";
      if(shot.frame) g.fillText("酪農学園大学 いきもの散歩", 24, H + band / 2);
      const d = new Date();
      g.font = "24px sans-serif"; g.textAlign = "right";
      if(shot.date) g.fillText(`${shot.place}　${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`, W - 24, H + band / 2,W*.50);
      const url = c.toDataURL("image/jpeg", 0.9);
      const origin=returnTo;
      returnTo=fromName?null:()=>openMenu(origin);
      show(`<div class="ph-head">${icon("camera")} <b>${fromName ? `${esc(ctx.withSan(fromName))}が撮った写真` : "写真が撮れたよ！"}</b></div>
        <img class="ph-img" src="${url}" alt="撮った写真" />
        <p class="ph-note">${fromName ? "この写真を保存できます。" : ""}スマホは「写真に保存」を押し、出てきた画面で「画像を保存」を選ぶと、カメラロールに入ります。</p>
        <div class="ph-buttons"><button type="button" class="ph-close">閉じる</button><a class="ph-save" href="${url}" download="ikimono-sanpo-${Date.now()}.jpg">${icon("photo")} 画像を保存</a></div>`);
      setupImageSave(panel.querySelector(".ph-save"));
      // 撮れた手応え（142）: 画面が一瞬白く光り、写真が少し傾いて置かれる
      if (!fromName && !motionPreference.matches) {
        const flash = Object.assign(document.createElement("div"), { className: "ph-flash" });
        document.body.append(flash);
        setTimeout(() => flash.remove(), 450);
        panel.querySelector(".ph-img")?.classList.add("ph-snap");
      }
    };
    img.src = shot.url;
  }

  // ---- ほかの人が撮る人のとき ----
  function clearGuest(){
    clearTimeout(remote?.timer);
    if(remote?.go){clearTimeout(countingTimer);count.hidden=true;}
    remote=null;busyEl.hidden=true;
    if(asking){asking=false;close();}
    ctx.invited?.();
  }
  function reply(yes){
    if(!remote || remote.accepted)return;
    if(!yes){send({t:"gp",s:"no",shot:remote.shot,to:remote.id});clearGuest();return;}
    asking=true;
    show(`<div class="ph-head"><b>${esc(remote.name)}さんと集合写真</b><button type="button" class="ph-close">見送る</button></div>
     <p>ポーズを選ぶと参加します。写真は参加者がそれぞれの端末に保存できます。</p>
     <div class="ph-poses">${poses().map(([id,name])=>`<button type="button" data-pose="${id}">${name}</button>`).join("")}</div>`);
    for(const b of panel.querySelectorAll("[data-pose]"))b.onclick=()=>{
      if(!remote)return;
      remote.accepted=true;remote.pose=b.dataset.pose;
      send({t:"gp",s:"yes",to:remote.id,shot:remote.shot});
      asking=false;close();ctx.invited?.();
      busyEl.textContent="集合写真に参加しました。撮影までお待ちください。";busyEl.hidden=false;
    };
  }
  function groupChanged(ids){
    if(remote && !ids.includes(remote.id))clearGuest();
    for(const id of guests)if(!ids.includes(id))guests.delete(id);
    if(mine && shotId && !ids.length){shotId="";if(!counting)close();}
  }
  function onTeam(m,fromName){
    if(!m.shot || !ctx.net().inGroup(m.id))return;
    if(m.t==="gp"){
      if(m.s==="open"){
        if(mine || counting || remote || !panel.hidden || ctx.net().moodOf(ctx.net().myId)===2)return;
        remote={name:fromName,id:m.id,shot:m.shot,timer:setTimeout(clearGuest,90000)};
        ctx.showToast(fromName+"さんから集合写真のお誘いです。左上の「オンライン」を開いてね。",4500);
        ctx.invited?.();
      }else if(m.s==="yes"||m.s==="no"){
        if(!mine || m.shot!==shotId || counting)return;
        if(m.s==="yes")guests.add(m.id);else guests.delete(m.id);
        panel.querySelector("[data-guests]").textContent="参加　"+members().length+"人（自分を含む）";
        refreshPreview();
      }else if(remote?.id===m.id && remote.shot===m.shot){
        if(m.s==="end" || !remote.accepted)return clearGuest();
        if(m.s!=="go" || remote.go)return;
        remote.go=true;clearTimeout(remote.timer);remote.timer=setTimeout(clearGuest,18000);
        busyEl.hidden=true;countdown(remote.pose,()=>{},m.delay);
      }
    } else if (m.t==="gs" && remote?.id===m.id && remote.go && remote.shot===m.shot &&
        m.ids?.[0]===m.id && m.ids.includes(ctx.net().myId) && Array.isArray(m.c) && m.c.length===7) {
      // 撮る人と同じカメラで撮る
      const canvas = ctx.renderer.domElement;
      const cam = new THREE.PerspectiveCamera(Number.isFinite(m.f) ? m.f : ctx.camera.fov, canvas.width / canvas.height, 0.1, ctx.camera.far);
      cam.position.set(m.c[0], m.c[1], m.c[2]);
      cam.quaternion.set(m.c[3], m.c[4], m.c[5], m.c[6]);
      cam.updateMatrixWorld();
      clearGuest();
      const o = typeof m.o === "string" ? m.o : "bmns";
      const opts=Object.fromEntries(SHOW_OPTS.map(([k])=>[k,!m.format && !"bmns".includes(k)?defaults[k]:o.includes(k)]));
      // 集合写真では撮影者が「自分」、受け手は「ほかの人」に当たる。
      opts.a=opts.h;opts.ids=m.ids;opts.line=m.line;
      preview(shoot(cam,true,opts,m.format||"original",m.frame!==false),fromName);
    }
  }

  return { openMenu, onTeam, close, previous, reply,groupChanged,get invitation(){return remote&&!remote.accepted?remote:null;},get panelOpen() { return !panel.hidden; } };
}
