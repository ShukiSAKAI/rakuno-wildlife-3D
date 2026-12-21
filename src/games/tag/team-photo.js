import {askConfirm} from "../../ui/confirm.js";
import {confirmCopy} from "../../ui/confirm-copy.js";
import {illustration} from "../../ui/field-art.js";
import * as THREE from "three";
import {makePerson} from "../../characters/models.js";
import {disposeModel} from "../../characters/model-resources.js";
import {cleanStyle} from "../../community/activity.js";
import {setupImageSave} from "../../observations/photo.js";
import {readProgress,writeProgress} from "../../progress/write.js";


const defaults={cast:1,pose:1,line:0,delay:0,angle:0,height:0,zoom:38,blur:0,light:100,grid:false,border:true,hd:true,time:0,weather:0};
const key="walk-team-camera-v1";
export const studioRoot='<div class="team-studio" tabindex="-1"></div>';

// 写真のために別の描画装置を作らず、シャッターと設定変更時だけ描く。
function renderGroup(renderer,models,w,h,o,g){
  const scene=new THREE.Scene(),sun=new THREE.DirectionalLight("#fff4dd",2.25);
  sun.position.set(3,6,5);
  scene.add(sun,new THREE.HemisphereLight("#fffcfa","#dccaa4",1.85));
  const n=models.length,cols=o.line===2||n<=6?n:Math.ceil(n/Math.ceil(Math.sqrt(n/3)));
  const rows=Math.ceil(n/cols),step=2.26,span=Math.max(2.66,2.6+(rows-1)*step,cols*1.32*h/w);
  const risers=[];
  for(let r=1;r<rows;r++){
    const board=new THREE.Mesh(new THREE.BoxGeometry(Math.min(cols,n-r*cols)*1.22,step*r,.84),
      new THREE.MeshLambertMaterial({color:r%2?"#aa794d":"#c99d69"}));
    board.position.set(0,step*r/2,-r*1.06);
    scene.add(board);risers.push(board);
  }
  models.forEach((model,i)=>{
    const r=Math.floor(i/cols),x=i%cols-(Math.min(cols,n-r*cols)-1)/2;
    model.position.set(x*1.22,r*step,-r*1.06+(o.line===1?x*x*.24/cols:0));
    model.rotation.y=Math.PI-x*.35/cols;
    scene.add(model);
  });
  const camera=new THREE.PerspectiveCamera(o.zoom,w/h,.1,150);
  const center=new THREE.Vector3(0,1+(rows-1)*step/2,-(rows-1)*.53);
  const distance=span*1.48+(rows-1)*.51;
  camera.position.setFromSphericalCoords(distance,Math.PI/2-o.height*.01745,o.angle*.01745).add(center);
  camera.lookAt(center);camera.updateMatrixWorld();
  g.fillStyle="#19270955";
  for(const model of models.slice(0,cols)){
    const p=model.position.clone().project(camera);
    g.beginPath();g.ellipse((1+p.x)*w/2,(1-p.y)*h/2,h*.46/span,h*.093/span,0,0,2*Math.PI);g.fill();
  }
  const target=new THREE.WebGLRenderTarget(w,h,{colorSpace:THREE.SRGBColorSpace});
  const prev=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),color=renderer.getClearColor(new THREE.Color());
  const image=new ImageData(w,h);
  try{
    renderer.setRenderTarget(target);renderer.setClearColor(0,0);
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(target,0,0,w,h,new Uint8Array(image.data.buffer));
  }finally{
    renderer.setRenderTarget(prev);renderer.setClearColor(color,alpha);
    target.dispose();scene.clear();
    for(const board of risers){board.geometry.dispose();board.material.dispose();}
  }
  const layer=document.createElement("canvas");
  layer.width=w;layer.height=h;
  layer.getContext("2d").putImageData(image,0,0);
  return layer;
}

export function mountStudio(root,renderer,{rows,channel,local,attach}){
  const bots=rows.filter(p=>/^npc\d+$/.test(p.id));
  const settings={...defaults},bg=new Image();
  const lifetime=new AbortController();
  let roster=[],cast=[],signature="",timer,frame,disposed=false;
  const choice=(id,name,items)=>'<label>'+name+'<select name="'+id+'">'+items.map((v,i)=>'<option value="'+i+'">'+v+'</option>').join("")+'</select></label>';
  const range=(id,name,min,max)=>'<label>'+name+'<input name="'+id+'" type="range" min="'+min+'" max="'+max+'"></label>';
  const check=(id,name)=>'<label><input name="'+id+'" type="checkbox">'+name+'</label>';
  root.innerHTML=`
    <div class="team-top">
      <div class="team-preview"><canvas width="768" height="432" aria-label="集合写真の構図"></canvas></div>
      <div class="team-actions"><small role="status"></small>
        <button type="button" data-shoot>${illustration("camera")}<b>撮影する</b></button>
        <button type="button" data-retry-scene hidden>背景を再読み込み</button>
        <span class="team-output"></span></div>
    </div>
    ${channel?'<div class="team-consent"><button data-opt>集合写真に入る</button><small>参加すると、同じ試合の選手と観戦者があなたの姿を写真に保存できます。次の試合まで有効です。</small></div>':""}
    <div class="team-controls"><div class="team-options">
      ${choice("cast","写す人",["人だけ","人＋入賞CPU","全員"])}
      ${choice("line","並び方",["ひな壇","半円","横一列"])}
      ${choice("pose","ポーズ",["自然体","おまかせ","手を振る","ばんざい"])}
      ${choice("delay","タイマー",["すぐ","3秒","5秒","10秒"])}
      ${range("angle","向き",-28,28)}${range("height","高さ",-10,22)}
      ${range("zoom","画角",26,62)}${range("blur","背景ぼかし",0,8)}${range("light","明るさ",65,140)}
      ${channel?"":choice("time","光",["そのまま","夕暮れ","夜"])+choice("weather","天気",["そのまま","雪","雨"])}
      ${check("grid","三分割線")}${check("border","白い枠")}${check("hd","高画質")}
    </div>
    <div class="team-actions"><button data-store>設定を記憶</button><button data-default>初期設定に戻す</button></div>
      <div class="team-memory" role="status"></div></div>`;
  const $=s=>root.querySelector(s),canvas=$("canvas"),shoot=$("[data-shoot]"),status=$('[role="status"]'),save=$(".team-output"),retry=$("[data-retry-scene]");
  const fields=[...root.querySelectorAll("[name]")];
  function apply(o){
    for(const el of fields){
      const k=el.name,v=o?.[k];
      if(el.type==="checkbox")el.checked=typeof v==="boolean"?v:defaults[k];
      else{
        el.value=Number.isInteger(v)?v:defaults[k];
        if(el.value==="")el.value=defaults[k];
      }
    }
    update();
  }
  function clear(){cast.forEach(model=>disposeModel(model));cast=[];}
  function draw(out,w){
    const o=settings,h=w*9/16;
    out.width=w;out.height=h;
    const g=out.getContext("2d");
    g.fillStyle="#a1c2ba";g.fillRect(0,0,w,h);
    if(bg.naturalWidth){
      const scale=Math.max(w/bg.naturalWidth,h/bg.naturalHeight)*1.06;
      const bw=bg.naturalWidth*scale,bh=bg.naturalHeight*scale;
      g.filter="blur("+o.blur*w/768+"px)";
      g.drawImage(bg,(w-bw)/2,(h-bh)/2,bw,bh);
    }
    g.filter="none";
    if(o.time){g.fillStyle=o.time===1?"#ff83275c":"#0f214ca8";g.fillRect(0,0,w,h);}
    if(o.weather){
      g.fillStyle="#ffffffaf";
      for(let i=1;i<180;i++){
        const x=w*(i*.618%1),y=h*(i*i*.1273%1);
        if(o.weather===1){g.beginPath();g.arc(x,y,w*.002,0,Math.PI*2);g.fill();}
        else g.fillRect(x,y,w*.001,h*.024);
      }
    }
    if(cast.length){
      const layer=renderGroup(renderer,cast,w,h,o,g);
      g.save();g.translate(0,h);g.scale(1,-1);g.drawImage(layer,0,0);g.restore();
    }
    if(o.light!==100){
      g.globalAlpha=Math.abs(o.light-100)/100;
      g.fillStyle=o.light>100?"white":"black";g.fillRect(0,0,w,h);g.globalAlpha=1;
    }
    if(o.border){g.strokeStyle="#fffcf2";g.lineWidth=w*.028;g.strokeRect(0,0,w,h);}
  }
  function idle(){
    clearInterval(timer);timer=null;
    shoot.querySelector("b").textContent="撮影する";
    shoot.classList.remove("counting");
    status.textContent=cast.length?cast.length+"人":"写す人を選んでください";
    shoot.disabled=!cast.length||!bg.naturalWidth;
    if(!retry.hidden)status.textContent="背景を読み込めませんでした";
    else if(cast.some(actor=>actor.userData.dressing)){
      status.textContent="服を用意しています…";shoot.disabled=true;
    }
  }
  function update(){
    if(disposed)return;
    for(const el of fields)settings[el.name]=el.type==="checkbox"?el.checked:Number(el.value);
    const selected=bots.filter(p=>settings.cast===2||settings.cast===1&&p.rank<=3);
    const styles=roster.concat(selected.map(p=>p.style||["kankyo","joho","jui","junkan"][Number(p.id.slice(3))%4])).map(cleanStyle);
    const next=JSON.stringify([styles,settings.pose]);
    if(next!==signature){
      clear();signature=next;
      cast=styles.map((style,i)=>{
        const actor=makePerson(style);
        const pose=settings.pose===1?i%3:Math.max(0,settings.pose-1);
        if(pose){
          actor.userData.playGesture(pose===1?"wave":"joy",performance.now()/1000-.38);
          actor.userData.animate(0,0);
        }
        return actor;
      });
      const group=cast;
      const task=group.find(actor=>actor.userData.dressing)?.userData.dressing;
      if(task)task.then(ok=>{
        if(disposed||group!==cast)return;
        if(ok){signature="";update();}
        else status.textContent="服を読み込めませんでした。通信を確認してください。";
      });
    }
    $(".team-preview").classList.toggle("thirds",settings.grid);
    save.replaceChildren();idle();
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>draw(canvas,768));
  }
  const memory=$(".team-memory");
  fields.forEach(el=>el.oninput=()=>{memory.textContent="";update();});
  $("[data-store]").onclick=()=>{
    memory.textContent=writeProgress({[key]:JSON.stringify(settings)})?"設定を保存しました":
      "端末に保存できません。「散歩のデータ」から保存し直せます。";
    memory.scrollIntoView({block:"nearest"});
  };
  $("[data-default]").onclick=()=>{
    apply(defaults);
    memory.textContent="初期設定を表示中です。記憶した設定は変わりません。";
    memory.scrollIntoView({block:"nearest"});
  };
  function capture(){
    idle();
    const output=document.createElement("canvas"),a=document.createElement("a");
    draw(output,settings.hd?1920:1280);
    a.href=output.toDataURL("image/jpeg",.94);a.download="campus-"+Date.now()+".jpg";
    a.textContent="画像を保存";setupImageSave(a);save.replaceChildren(a);
    if(attach){
      const pin=document.createElement("button");
      pin.textContent="切手に貼る";
      pin.onclick=async()=>{
        pin.disabled=true;
        try{
          const ok=await attach(a.href,()=>askConfirm({...confirmCopy("replaceMatchPhoto"),signal:lifetime.signal}));
          if(ok===false){pin.disabled=false;pin.focus({preventScroll:true});return;}
          pin.textContent="貼りました";
        }
        catch{pin.disabled=false;pin.textContent="保存失敗・再試行";}
      };
      save.append(pin);
    }
    status.textContent="撮影しました";
    const top=$(".team-top");
    if(top.offsetHeight<root.closest(".tag-page,.ol-body")?.clientHeight)top.scrollIntoView({block:"nearest"});
    else save.scrollIntoView({block:"nearest"});
  }
  shoot.onclick=()=>{
    if(timer)return idle();
    let seconds=[0,3,5,10][settings.delay];
    if(!seconds)return capture();
    shoot.querySelector("b").textContent="中止";shoot.classList.add("counting");
    status.textContent="あと"+seconds+"秒";
    timer=setInterval(()=>{
      if(--seconds===0)capture();
      else status.textContent="あと"+seconds+"秒";
    },1000);
  };
  let saved;
  try{saved=JSON.parse(readProgress(key));}catch{}
  apply(saved);
  bg.onload=()=>{
    if(disposed)return;
    retry.hidden=true;shoot.hidden=false;update();
  };
  bg.onerror=()=>{
    if(disposed)return;
    retry.hidden=false;retry.disabled=false;shoot.hidden=true;idle();
  };
  const loadScene=()=>{
    retry.disabled=true;status.textContent="背景を読み込み中…";
    bg.src="assets/ui/observer-meadow.webp";
  };
  retry.onclick=loadScene;
  loadScene();
  const off=channel?.subscribe(({joined,styles,active,key:albumKey})=>{
    roster=styles;
    const opt=$("[data-opt]");
    opt.disabled=!active;opt.textContent=!active?"参加受付終了":joined?"参加を取り消す":"集合写真に入る";
    opt.setAttribute("aria-pressed",String(joined));
    const toggle=async()=>{
      if(joined){channel.set(false,albumKey);return;}
      if(!await askConfirm({...confirmCopy("joinTeamPhoto"),signal:lifetime.signal}))return;
      // 確認している間に次の試合へ移ったときは、別の集合写真に参加しない。
      if(!disposed&&opt.isConnected&&!opt.disabled&&opt.getAttribute("aria-pressed")==="false")channel.set(true,albumKey);
    };
    opt.onclick=toggle;
    update();
  });
  if(!channel){roster=[local];update();}
  return ()=>{disposed=true;lifetime.abort();off?.();clearInterval(timer);cancelAnimationFrame(frame);clear();};
}
