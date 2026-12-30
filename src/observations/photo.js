import {writeProgress} from "../progress/write.js";
import { motionPreference } from "../ui/motion.js";
// 集合写真は班で招待に応じた人だけが参加。画像は各端末で描き、送るのは構図と設定だけ。
import * as THREE from "three";
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { poseArt } from "../ui/pose-art.js";
import { photoRatios, portraitDistance, portraitPositions, portraitLabels } from "./group-photo.js";
import { choiceKey } from "../ui/choice-focus.js";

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
  return true;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// 選べるしぐさ（gestures.js の名前）
export const PHOTO_POSES = [["", "そのまま"], ["wave", "手を振る"], ["joy", "喜ぶ"], ["point", "指を指す"], ["come", "一緒に行こう"], ["bow", "お辞儀"]];

// 写すもの（撮る人が選ぶ。ほかの人の画面で撮り直すときも同じにする）: b 建物の名前 / m 生き物の目印 / n 名前のタグ / s 自分の名前のタグ
const SHOW_OPTS = [["a","自分"],["p","相棒"],["h","ほかの人"],["u","NPC"],["k","掲示板・案内板"],["m","観察写真と支柱"],["b","建物名"],["n","みんなの名札"],["s","自分の名札"],["q","依頼の案内"],["w","野生動物"],["d","日付と場所"]];
const PRESETS=[["ひとり","apwd"],["集合","aphnswd"],["風景","d"],["野生動物","wd"]];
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
  const poseChoices=()=>`<div class="ph-poses" id="ph-poses">${poses().map(([id,name])=>
    `<button type="button" data-pose="${id}">${poseArt(id)}<span>${esc(name)}</span></button>`).join("")}</div>`;
  const panel = document.createElement("div");
  panel.id = "photo-panel"; panel.hidden = true; panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-labelledby","ph-title");
  panel.addEventListener("keydown",e=>choiceKey(panel,e));
  document.body.append(panel);
  const count = document.createElement("dialog");
  count.id = "photo-count"; count.hidden = true;
  count.innerHTML=`<output aria-label="撮影までの秒数"></output>
    <button type="button"></button>`;
  const second=count.querySelector("output"), cancel=count.querySelector("button");
  cancel.onclick=e=>{e.stopPropagation();cancelShot();};
  count.setAttribute("aria-label","撮影までのカウント");
  count.oncancel=e=>{e.preventDefault();cancelShot();};
  count.addEventListener("keydown",e=>{
    e.stopPropagation();
    if(e.repeat&&(e.code==="Enter"||e.code==="Space"))e.preventDefault();
  });
  document.body.append(count);
  function hideCount(){
    clearTimeout(countingTimer);
    if(!count.open)return;
    const controlled=count.matches(":modal");
    count.close(); count.hidden=true;
    if(controlled)ctx.panelClosed?.();
  }
  // ほかの人が操作中のときの帯（画面の上）
  const busyEl = document.createElement("div");
  busyEl.id = "photo-busy"; busyEl.hidden = true;
  busyEl.innerHTML=`<span>${illustration("camera")} 集合写真の待機中</span><button type="button">参加をやめる</button>`;
  busyEl.querySelector("button").onclick=e=>{
    e.stopPropagation();
    if(!remote?.accepted||remote.go)return;
    send({t:"gp",s:"no",shot:remote.shot,to:remote.id});
    clearGuest();
    ctx.showToast("集合写真への参加を取り消しました。");
  };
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
  // 撮影者の姿は混雑中などに描画を休む。直近の移動先か、位置が未着なら自分の足元を使う。
  // 飛行中・騎乗中でも、カメラと並ぶ人は同じ地面を基準にする。
  function portraitOrigin(ids){
    const net=ctx.net();
    const place=ids[0]===net.myId?null:net.portraitPlace?.(ids[0]);
    const {x,z}=place||ctx.avatar().position;
    return {x,y:ctx.heightAt(x,z),z};
  }
  function layout(ids,alignment,cam,shape=format){
    const mid=new THREE.Vector3();
    cam.getWorldDirection(mid);
    const angle=Math.atan2(-mid.x,-mid.z);
    const center=portraitOrigin(ids);
    const view=cam.clone();
    const dist=portraitDistance(portraitPositions(ids.length,alignment),view,shape);
    view.position.set(center.x+Math.sin(angle)*dist,center.y+2+dist*.14,center.z+Math.cos(angle)*dist);
    view.lookAt(center.x,center.y+1,center.z);
    return view;
  }
  function arrange(ids,alignment,cam){
    if(!ids||!alignment)return ()=>{};
    const origin=portraitOrigin(ids),restore=[];
    const direction=cam.getWorldDirection(new THREE.Vector3()),angle=Math.atan2(-direction.x,-direction.z);
    const positions=portraitPositions(ids.length,alignment);
    for(const [i,id] of ids.entries()){
      const body=id===ctx.net().myId?ctx.avatar():ctx.net().portraitBody(id);
      if(!body)continue;
      const at=body.position.clone(),q=body.quaternion.clone(),visible=body.visible;
      restore.push(()=>{body.position.copy(at);body.quaternion.copy(q);body.visible=visible;});
      const {x:offset,z:dz,lift}=positions[i];
      const x=origin.x+offset*Math.cos(angle)+dz*Math.sin(angle),z=origin.z-offset*Math.sin(angle)+dz*Math.cos(angle);
      body.position.set(x,ctx.heightAt(x,z)+lift,z);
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
  function photoAction(){
    const prompt=panel.querySelector(".ph-action");
    if(!prompt||!mine)return;
    const reason=!shotId?"":(!showOpts.h||!showOpts.a)?"「集合」を選んで自分と仲間を写そう":
      !guests.size?"参加を待っています":"";
    prompt.textContent=reason||`ポーズを選ぶと${delay}秒後に撮影`;
    for(const b of panel.querySelectorAll("[data-pose]"))b.setAttribute("aria-disabled",String(!!reason));
  }
  // 同じ班へ続けて誘いを出せない10秒間は、撮影者の窓で残り時間を示す。
  function inviteCooldown(button){
    if(!button.isConnected||panel.hidden||button.hidden)return;
    const rest=Math.ceil((lastAsk+10000-performance.now())/1000);
    button.disabled=rest>0;
    button.textContent=rest>0?`あと${rest}秒で班を誘えます`:"班を集合写真に誘う";
    if(rest>0)setTimeout(()=>inviteCooldown(button),1000);
  }
  function refreshPreview(){
    const current=++revision;
    const checked=SHOW_OPTS.filter(([k])=>showOpts[k]);
    const label=panel.querySelector(".ph-subjects summary span");
    if(!label)return;
    photoAction();
    const preset=PRESETS.find(([,keys])=>SHOW_OPTS.every(([k])=>showOpts[k]===keys.includes(k)));
    label.textContent=(preset?"":"個別　")+checked.length+"項目";
    panel.querySelector(".ph-help").hidden=!!shotId||!showOpts.a||ctx.avatar().visible;
    panel.querySelectorAll("[data-preset]").forEach(b=>b.setAttribute("aria-pressed",String(PRESETS[b.dataset.preset]===preset)));
    requestAnimationFrame(()=>{
      if(current!==revision || panel.hidden || !mine)return;
      const preview=panel.querySelector(".ph-sample");
      if(!preview)return;
      const {cam,opts}=composition();
      capture(cam,false,opts,(canvas,names)=>{
        const d=crop(canvas.width,canvas.height);
        // 構図を変えたときにも枠・場所・日付を撮影前に確認できるようにする。
        const layout=printLayout(d,frame,opts.d,names);
        const scale=Math.min(1,760/Math.max(layout.w,layout.h+layout.band));
        preview.width=Math.round(layout.w*scale);
        preview.height=Math.round((layout.h+layout.band)*scale);
        const g=preview.getContext("2d");
        g.scale(scale,scale);
        drawPrint(g,canvas,{...d,frame,date:opts.d,place:opts.d?ctx.place(cam.position,!opts.ids):""},layout);
      });
    });
  }

  const inGroup = () => { try { return ctx.net().groupSize > 0; } catch { return false; } };
  const send = (m) => { if (inGroup()) try { ctx.net().sendTeam(m); } catch { /* つながっていないときは自分だけ */ } };
  let returnTo=null;
  // 折り返しや横向きでポーズが画面の外にある時にだけ、直接移る近道を出す。
  const jumpObserver=typeof IntersectionObserver==="undefined"?null:new IntersectionObserver(entries=>{
    const current=entries.at(-1),jump=panel.querySelector(".ph-next");
    if(jump&&current.target.isConnected)jump.hidden=current.isIntersecting;
  },{root:panel,rootMargin:"0px 0px -22px 0px"});
  addEventListener("resize",()=>{
    if(mine&&!panel.hidden&&panel.querySelector(".ph-sample"))refreshPreview();
  });
  function previous() {
    const back=returnTo;
    close();
    back?.();
  }
  function show(html) {
    jumpObserver?.disconnect();
    panel.innerHTML = html;
    const head=panel.querySelector(".ph-head");
    head.querySelector("b").id="ph-title";
    head.insertAdjacentHTML("afterbegin",`<button type="button" class="paper-prev">${icon("back")} 戻る</button>`);
    if(!head.querySelector(".ph-close"))head.insertAdjacentHTML("beforeend",`<button type="button" class="ph-close" aria-label="閉じる">${icon("close")}</button>`);
    head.querySelector(".paper-prev").onclick=previous;
    panel.querySelectorAll(".ph-close").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); close(); }));
    if (panel.hidden) { panel.hidden = false; ctx.panelOpened?.(); }
    panel.scrollTop=0;
    head.querySelector(".paper-prev").focus({preventScroll:true});
  }
  // 窓を閉じる。撮る前にやめたら、ほかの人にも知らせる
  function close() {
    if (panel.hidden) return;
    returnTo=null;
    jumpObserver?.disconnect();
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
    const subjects=["face","friends","tree","songbird"];
    show(`<div class="ph-head"><b>${illustration("camera")} ${g ? "集合写真" : "記念撮影"}</b>
        <button type="button" class="ph-close" aria-label="閉じる">${icon("close")}</button></div>
      <div class="ph-page">
        ${g?`<div class="ph-invite"><button type="button" data-ask>班を集合写真に誘う</button><span data-guests role="status">応じた人だけが写ります</span>
          <label hidden>並び方<select name="line"><option value="row">横一列</option><option value="pair">二列</option><option value="arc">半円</option><option value="">そのまま</option></select></label></div>`:""}
        <div class="ph-layout">
          <div class="ph-finder"><canvas class="ph-sample" aria-label="撮影範囲の見本"></canvas></div>
          <div class="ph-preset" role="group" aria-label="写すものの組み合わせ">${PRESETS.map(([name],i)=>
            `<button data-preset="${i}" type="button">${illustration(subjects[i])}<span>${name}</span>${icon("check")}</button>`).join("")}</div>
        </div>
        <p class="ph-note ph-help" hidden>自分を写すには、視点を三人称に切り替えてね。</p>
        <details class="ph-subjects"><summary>写すもの<span></span></summary>
          <div class="ph-opts">${SHOW_OPTS.map(([k,name]) => `<label><input type="checkbox" data-opt="${k}"${showOpts[k]?" checked":""}>${name}</label>`).join("")}</div>
        </details>
        <div class="ph-choices">
          <label>構図<select name="format">${[["original","画面のまま"],["wide","横長"],["tall","縦長"],["square","正方形"]].map(([v,n])=>`<option value="${v}" ${v===format?"selected":""}>${n}</option>`).join("")}</select></label>
          <label>タイマー<select name="delay">${[3,5,10].map(n=>`<option value="${n}" ${n===delay?"selected":""}>${n}秒</option>`).join("")}</select></label>
          <label><input type="checkbox" name="frame" ${frame?"checked":""}>野帳の枠</label>
        </div>
        <div class="ph-next" hidden><button type="button" aria-controls="ph-poses">ポーズ選びへ</button></div>
        <h3 class="ph-action" role="status"></h3>
        ${poseChoices()}
      </div>`);
    refreshPreview();
    if(g){
      const align=panel.querySelector("[name=line]");
      align.value=line;
      align.onchange=()=>{line=align.value;refreshPreview();};
      inviteCooldown(panel.querySelector("[data-ask]"));
      panel.querySelector("[data-ask]").onclick=e=>{
        if(!inGroup() || performance.now()-lastAsk<10000)return ctx.showToast("少し待ってから誘ってください。");
        lastAsk=performance.now();
        shotId=crypto.randomUUID().slice(0,8);
        send({t:"gp",s:"open",shot:shotId});
        e.currentTarget.hidden=true;align.closest("label").hidden=false;
        panel.querySelector("[data-guests]").textContent="班に声をかけました。参加を待っています。";
        panel.querySelector('[data-preset="1"]').click();
      };
    }
    jumpObserver?.observe(panel.querySelector(".ph-poses"));
    panel.querySelector(".ph-next button").onclick=()=>{
      panel.querySelector(".ph-action").scrollIntoView({block:"start",behavior:"instant"});
      panel.querySelector("[data-pose]").focus({preventScroll:true});
    };
    panel.querySelector("[name=delay]").onchange=e=>{delay=Number(e.target.value);photoAction();};
    panel.querySelector("[name=frame]").onchange=e=>{frame=e.target.checked;refreshPreview();};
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
      if(shotId && (!showOpts.h || !showOpts.a || !guests.size)){
        const label=panel.querySelector(".ph-action");
        label.scrollIntoView({block:"nearest",behavior:"instant"});
        return;
      }
      counting = true;
      jumpObserver?.disconnect();
      panel.hidden = true; ctx.panelClosed?.();
      if(shotId)send({ t:"gp",s:"go",shot:shotId,delay });
      countdown(b.dataset.pose,()=>{
        try{
          const {cam,opts}=composition();
          const shot=shoot(cam,false,opts);
          ctx.taken?.();
          if(shotId && opts.ids) sendShot(cam,opts);
          preview(shot,null);
        }catch{
          if(shotId)send({t:"gp",s:"end",shot:shotId});
          ctx.showToast("撮影できませんでした。もう一度、記念撮影を開いてください。");
        }finally{
          shotId="";guests.clear();mine=false;counting=false;
        }
      });
    }));
  }

  // 「やり直す」で撮影を中断し、同じ設定の構図へ戻す。班の場合は参加者の時計も止める。
  function cancelShot(empty=false){
    if(!counting||!mine)return false;
    hideCount();counting=false;
    const group=!!shotId;
    if(group)send({t:"gp",s:"end",shot:shotId});
    shotId="";guests.clear();mine=false;
    openMenu(returnTo);
    if(group){
      const reason=empty?"参加者がいなくなったので撮影を中止しました。":"集合写真を取り消しました。";
      const status=panel.querySelector("[data-guests]");
      if(status)status.textContent=reason+" 撮り直すときは、もう一度班を誘ってね。";
      else ctx.showToast(reason);
    }
    return true;
  }
  function countdown(pose, done,wait=delay) {
    cancel.hidden=!mine;
    cancel.innerHTML=`${icon("back")} ${shotId?"全員の撮影をやめる":"やり直す"}<kbd>Esc</kbd>`;
    cancel.setAttribute("aria-label",shotId?"全員の撮影を取り消してやり直す":"撮影をやり直す");
    // 自分で撮るときは、数え終わる前に背後の野帳やメニューを開かない。
    // 招待を受けた側では、読みかけの窓の操作を奪わない。
    count.hidden=false;
    if(mine){ count.showModal();ctx.panelOpened?.(); }
    else if(!ctx.otherPanel?.())count.show();
    else count.hidden=true;
    let n = wait;
    const step = () => {
      second.value=String(n);
      if(!motionPreference.matches)second.animate?.([{transform:"scale(.85)",opacity:.6},{transform:"none",opacity:1}],{duration:180,easing:"ease-out"});
      if (n === 2 && pose) ctx.playGesture(pose); // ポーズの途中で撮れるよう、少し前から始める
      if (n === 0) { hideCount();done();return; }
      n--;
      countingTimer=setTimeout(step, 1000);
    };
    step();
  }

  // 撮る: 指定したカメラで1枚描いて、画像にする。withMe: 自分の姿も写す（ほかの人のカメラで撮り直すとき）
  function crop(w,h,shape=format){
    const ratio=photoRatios[shape] || w/h;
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
      const canvas=ctx.renderer.domElement,names=[];
      if(opts.line&&opts.ids){
        const net=ctx.net();
        for(const [i,id] of opts.ids.entries()){
          if(i===0 ? !opts.s : !opts.n)continue;
          const body=id===net.myId?av:net.portraitBody(id),name=net.nameOf?.(id);
          if(!body?.visible || !name)continue;
          const head=body.getWorldPosition(new THREE.Vector3());
          head.y+=2.1;
          head.project(cam);
          if(head.z<-1 || head.z>1)continue;
          names.push({name,x:(head.x+1)*canvas.width/2,y:(1-head.y)*canvas.height/2});
        }
      }
      return copy(canvas,names);
    } finally {
      restore?.();undo?.();
      av.visible=wasVisible;
    }
  }
  function shoot(cam, withMe=false, opts=showOpts, shape=format, border=frame) {
    return capture(cam,withMe,opts,(canvas,names)=>({
      names,
      url:canvas.toDataURL("image/jpeg",.94),...crop(canvas.width,canvas.height,shape),date:opts.d,frame:border,
      place:opts.d ? ctx.place(cam.position,!withMe && !opts.ids) : ""
    }));
  }
  function sendShot(cam, opts) {
    const p = cam.position, q = cam.quaternion;
    send({ t: "gs", shot:shotId,ids:opts.ids,line:opts.line,c: [p.x, p.y, p.z, q.x, q.y, q.z, q.w].map((v) => Math.round(v * 1000) / 1000), f: cam.fov, format,frame,o: SHOW_OPTS.map(([k]) => (opts[k] ? k : "")).join("") });
  }
  function printLayout(crop,frame,date,names=[]) {
    const w=Math.min(2048,Math.max(1000,crop.w)),h=Math.round(w*crop.h/crop.w);
    let badges={labels:[],extra:0};
    if(names.length){
      const g=document.createElement("canvas").getContext("2d");
      g.font='700 100px "Zen Maru Gothic",sans-serif';
      const points=names.map(({x,y,name})=>({
        name,x:(x-crop.x)*w/crop.w,y:(y-crop.y)*h/crop.h,em:g.measureText(name).width/100
      }));
      badges=portraitLabels(points,w,h);
    }
    return {w,h,band:(frame||date?70:0)+badges.extra,...badges};
  }
  function drawPrint(g,source,shot,{w,h,band,extra,labels}) {
    g.drawImage(source,shot.x,shot.y,shot.w,shot.h,0,0,w,h);
    if(labels.length){
      g.save();
      if(extra){g.fillStyle="#fff9e9";g.fillRect(0,h,w,extra);}
      for(const {name,x,y,width,height,font} of labels){
        g.fillStyle=extra?"#e6edda":"#183e33e8";g.beginPath();g.roundRect(x,y,width,height,extra?font*.26:height/2);g.fill();
        g.fillStyle=extra?"#254f42":"#fff9e9";g.font=`700 ${font}px "Zen Maru Gothic",sans-serif`;
        g.textAlign="center";g.textBaseline="middle";
        g.fillText(name,x+width/2,y+height/2,width-font*.55);
      }
      g.restore();
      h+=extra;band-=extra;
    }
    if(!band)return;
    g.fillStyle="#254f42";g.fillRect(0,h,w,band);
    g.fillStyle="#fff9e9";g.textBaseline="middle";
    g.font='700 30px "Zen Maru Gothic",sans-serif';
    if(shot.frame)g.fillText("酪農学園大学 いきもの散歩",24,h+band/2,w*.45);
    const d=new Date();
    g.font='500 24px "Zen Kaku Gothic New",sans-serif';g.textAlign="right";
    if(shot.date)g.fillText(`${shot.place}　${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()}`,w-24,h+band/2,w*(shot.frame ? .46 : .94));
  }
  // 下に帯を付け、タイトルと日付を入れて見せる
  function preview(shot, fromName) {
    const img = new Image();
    img.onerror=()=>ctx.showToast("写真を開けませんでした。もう一度撮影してね。");
    img.onload = () => {
      const reveal=()=>showPrint(img,shot,fromName);
      if(fromName&&ctx.otherPanel?.())pending=reveal;
      else reveal();
    };
    img.src = shot.url;
  }
  // 班の写真が届いたときに、入力中の窓や対戦を覆わない。
  let pending=null;
  function resumePreview(){
    if(!pending||ctx.otherPanel?.())return;
    const reveal=pending;
    pending=null;
    reveal();
  }
  function showPrint(img,shot,fromName){
    const layout=printLayout(shot,shot.frame,shot.date,shot.names);
    const c=document.createElement("canvas");c.width=layout.w;c.height=layout.h+layout.band;
    drawPrint(c.getContext("2d"),img,shot,layout);
    const url = c.toDataURL("image/jpeg", 0.9);
    const origin=returnTo;
    returnTo=fromName?null:()=>openMenu(origin);
    show(`<div class="ph-head"><b>${illustration("photo")} ${fromName?"集合写真":"撮れたよ！"}</b></div>
      <div class="ph-page ph-print">
        ${fromName?`<p class="ph-from">${esc(ctx.withSan(fromName))}が撮った写真</p>`:""}
        <img class="ph-img" src="${url}" alt="撮った写真" />
        ${layout.labels.length?`<details class="ph-names">
          <summary><span>写真の名札</span><b>${layout.labels.length}</b></summary>
          <ul data-keep-original>${layout.labels.map(l=>`<li>${esc(l.name)}</li>`).join("")}</ul>
        </details>`:""}
        <div class="ph-buttons">
          ${fromName?"":`<button type="button" data-retake>${icon("back")} 撮り直す</button>`}
          <a class="ph-save" href="${url}" download="ikimono-sanpo-${Date.now()}.jpg">${icon("photo")} 画像を保存</a>
        </div>
      </div>`);
    const names=panel.querySelector(".ph-names");
    if(names)names.ontoggle=()=>{if(names.open)names.scrollIntoView({block:"nearest",behavior:"instant"});};
    const retake=panel.querySelector("[data-retake]");
    if(retake)retake.onclick=previous;
    if(setupImageSave(panel.querySelector(".ph-save")))panel.querySelector(".ph-buttons")
      .insertAdjacentHTML("beforebegin",`<p class="ph-note">保存先の一覧で「画像を保存」を選べます。</p>`);
    // 撮れた手応え（142）: 画面が一瞬白く光り、写真が少し傾いて置かれる
    if (!fromName && !motionPreference.matches) {
      const flash = Object.assign(document.createElement("div"), { className: "ph-flash" });
      document.body.append(flash);
      setTimeout(() => flash.remove(), 450);
      panel.querySelector(".ph-img")?.classList.add("ph-snap");
    }
  }

  // ---- ほかの人が撮る人のとき ----
  function clearGuest(){
    clearTimeout(remote?.timer);
    if(remote?.go)hideCount();
    remote=null;busyEl.hidden=true;
    if(asking){asking=false;close();}
    ctx.invited?.();
  }
  function reply(yes){
    if(!remote || remote.accepted)return;
    if(!yes){send({t:"gp",s:"no",shot:remote.shot,to:remote.id});clearGuest();return;}
    asking=true;
    show(`<div class="ph-head"><b>${illustration("friends")} 集合写真</b>
        <button type="button" class="ph-close">見送る</button></div>
      <div class="ph-page"><p class="ph-from">${esc(ctx.withSan(remote.name))}からのお誘い</p><h3 class="ph-action">ポーズを選ぶと参加します</h3>
        <p>写真は参加者がそれぞれの端末に保存できます。</p>
        ${poseChoices()}
      </div>`);
    for(const b of panel.querySelectorAll("[data-pose]"))b.onclick=()=>{
      if(!remote)return;
      remote.accepted=true;remote.pose=b.dataset.pose;
      send({t:"gp",s:"yes",to:remote.id,shot:remote.shot});
      asking=false;close();ctx.invited?.();
      busyEl.hidden=false;
    };
  }
  function updateGuests(){
    if(!mine||!shotId)return;
    // 撮影開始の直前に届いた辞退は、最後に描く構図にも反映する。
    if(counting){
      if(!guests.size)cancelShot(true);
      return;
    }
    const status=panel.querySelector("[data-guests]");
    if(status)status.textContent=guests.size?"参加　"+members().length+"人（自分を含む）":"参加を待っています";
    refreshPreview();
  }
  function groupChanged(ids){
    if(remote && !ids.includes(remote.id))clearGuest();
    const previous=guests.size;
    for(const id of guests)if(!ids.includes(id))guests.delete(id);
    if(!mine||!shotId)return;
    if(!ids.length){
      if(counting)return cancelShot(true);
      shotId="";close();
    }else if(previous!==guests.size)updateGuests();
  }
  function onTeam(m,fromName){
    if(!m.shot || !ctx.net().inGroup(m.id))return;
    if(m.t==="gp"){
      if(m.s==="open"){
        if(mine || counting || remote || pending || !panel.hidden || ctx.net().moodOf(ctx.net().myId)===2)return;
        remote={name:fromName,id:m.id,shot:m.shot,timer:setTimeout(clearGuest,90000)};
        if(!ctx.invited?.())ctx.showToast(ctx.withSan(fromName)+"から集合写真のお誘いです。「オンライン」のお知らせを見てね。",4200,"offers");
      }else if(m.s==="yes"||m.s==="no"){
        if(!mine||m.shot!==shotId||counting&&m.s==="yes")return;
        if(m.s==="yes")guests.add(m.id);else guests.delete(m.id);
        updateGuests();
      }else if(remote?.id===m.id && remote.shot===m.shot){
        if(m.s==="end"){
          const joined=remote.accepted;
          clearGuest();
          if(joined)ctx.showToast("集合写真の撮影が取り消されました。");
          return;
        }
        if(!remote.accepted)return clearGuest();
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
      // 撮影者と縦横比が異なる端末でも、整列した全員が入る距離で描き直す。
      const shape=m.format||"original";
      const view=m.line ? layout(m.ids,m.line,cam,shape) : cam;
      preview(shoot(view,true,opts,shape,m.frame!==false),fromName);
    }
  }

  return { openMenu, onTeam, close, previous, cancelShot, reply,groupChanged,resumePreview,get invitation(){return remote&&!remote.accepted?remote:null;},get panelOpen() { return !panel.hidden; } };
}
