// 観戦中だけ入力を受け、散歩の視点や移動キーには渡さない。
export function watchControls(root, act, resumeWatch) {
  const held=new Set(), fingers=new Map();
  let tap=0, restorePending=false;
  const cam={held, reset(){
    held.clear();fingers.clear();this.picks=[];this.stick=null;
    tap=0;restorePending=false;
    Object.assign(cam,{yaw:null,pitch:.48,distance:11,free:null,clean:false,recorded:false,auto:false,pair:null,left:null,news:{quiet:performance.now()+5000}});
  }};
  cam.reset();
  const active=()=>!root.hidden && root.querySelector(".hr-map");
  function manual(){
    if(cam.recorded)root.querySelector('[data-ol="hall:original"]')?.setAttribute("aria-pressed","false");
    cam.recorded=false;cam.auto=false;cam.pair=null;
  }
  function turn(dx,dy){
    if(cam.yaw==null)return;
    manual();
    cam.yaw-=dx*.005;
    cam.pitch=Math.min(1.54,Math.max(-.65,cam.pitch+dy*.005));
  }
  function zoom(k){manual();cam.distance=Math.max(1.6,Math.min(150,cam.distance*k));}
  const down=e=>{
    if(!active() || e.ctrlKey || e.metaKey || e.altKey)return;
    const op={KeyC:"auto",KeyR:"center",KeyM:"sky",Space:"fly",Tab:"rank",KeyH:"clean",ArrowLeft:"prev",ArrowRight:"next"}[e.code];
    if(!op&&!["KeyW","KeyA","KeyS","KeyD","KeyQ","KeyE","ShiftLeft","ShiftRight"].includes(e.code))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(op){if(!e.repeat)act(op);}else held.add(e.code);
  };
  addEventListener("keydown",down,true);
  addEventListener("keyup",e=>held.delete(e.code),true);
  function leaveWindow(){
    held.clear();
    fingers.clear();
    cam.stick=null;
    tap=0;
    root.classList.remove("cast-cursor");
  }
  addEventListener("blur",leaveWindow);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)leaveWindow();});
  document.addEventListener("pointerlockchange",()=>{
    restorePending=!document.pointerLockElement && !!active();
  });
  addEventListener("keydown",e=>{if(e.key==="Control" && active())root.classList.add("cast-cursor");},true);
  addEventListener("keyup",e=>{if(e.key==="Control")root.classList.remove("cast-cursor");},true);
  const field=e=>{
    if(root.hidden || e.ctrlKey || root.classList.contains("show-table") || root.classList.contains("cast-cursor"))return false;
    const map=active();
    return map && !map.classList.contains("overhead") && (document.pointerLockElement || e.target===map);
  };
  addEventListener("wheel",e=>{
    if(!field(e))return;
    e.preventDefault();e.stopImmediatePropagation();
    zoom(Math.exp(Math.max(-.45,Math.min(.45,e.deltaY*(e.deltaMode ? .04 : .002)))));
  },{capture:true,passive:false});
  addEventListener("mousemove",e=>{
    if(!field(e)||fingers.size||e.sourceCapabilities?.firesTouchEvents)return;
    if(document.pointerLockElement)e.stopImmediatePropagation();
    if(e.movementX||e.movementY)turn(e.movementX,e.movementY);
  },true);
  addEventListener("mousedown",e=>{
    if(!field(e)||e.ctrlKey||e.sourceCapabilities?.firesTouchEvents)return;
    if(e.button!==0&&e.button!==2)return;
    e.preventDefault();
    e.stopImmediatePropagation();
    // 復帰の最初のクリックはカメラを戻す。固定が使えない環境でも次から選手を切り替えられる。
    if(restorePending && !document.pointerLockElement && resumeWatch){
      restorePending=false;
      resumeWatch();
      return;
    }
    act(e.button===0?"next":"prev");
  },true);
  addEventListener("contextmenu",e=>{if(field(e))e.preventDefault();},true);
  root.addEventListener("pointerdown",e=>{
    if(e.target.matches("[data-lift],[data-stick]")){
      e.target.setPointerCapture(e.pointerId);
      if(e.target.dataset.lift)held.add(e.target.dataset.lift);
      e.target.onlostpointercapture=()=>{held.delete(e.target.dataset.lift);if(e.target.hasAttribute("data-stick"))cam.stick=null;};
      return;
    }
    if(!e.target.matches(".hr-map")||e.pointerType==="mouse")return;
    e.target.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:false});
    if(fingers.size>1)for(const f of fingers.values())f.moved=true;
  });
  root.addEventListener("pointermove",e=>{
    if(e.target.matches("[data-stick]")&&e.target.hasPointerCapture(e.pointerId)){
      const rect=e.target.getBoundingClientRect();
      const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
      const d=Math.max(40,Math.hypot(x,y));
      cam.stick={x:x/d,y:y/d};
      return;
    }
    const f=fingers.get(e.pointerId);if(!f)return;
    const dx=e.clientX-f.x,dy=e.clientY-f.y;
    if(!f.moved && Math.hypot(dx,dy)<4)return;
    f.moved=true;
    const other=[...fingers.values()].find(p=>p!==f);
    if(other){
      const dist=(x,y)=>Math.max(12,Math.hypot(x-other.x,y-other.y));
      zoom(dist(f.x,f.y)/dist(e.clientX,e.clientY));
    }else turn(dx,dy);
    f.x=e.clientX;f.y=e.clientY;
  });
  root.addEventListener("pointercancel",e=>fingers.delete(e.pointerId));
  root.addEventListener("pointerup",e=>{
    const f=fingers.get(e.pointerId);fingers.delete(e.pointerId);
    if(!f||f.moved)return;
    const now=performance.now();
    if(cam.clean)act("clean");
    else if(tap && now-tap<340)act("center");
    else {
      const r=e.target.getBoundingClientRect();
      const pick=cam.picks?.find(p=>Math.hypot(p.x+r.left-f.x,p.y+r.top-f.y)<28);
      if(pick)act("follow-"+pick.id);
    }
    tap=now;
  });
  return cam;
}
