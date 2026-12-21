import {chartFrame,chartPaint} from "./chart-paint.js";
import {districts} from "./districts.js";

const ink="#304e42";
const gold="#bb7621";
const cream="#fffcf0";
function drawPin(g,x,y,color,size=5,label=""){
  g.beginPath();g.arc(x,y,size,0,Math.PI*2);
  g.fillStyle=color;g.fill();g.lineWidth=1.4;g.strokeStyle=cream;g.stroke();
  if(label){
    g.fillStyle=cream;g.font="bold 12px sans-serif";g.textAlign="center";g.textBaseline="middle";
    g.fillText(label,x,y+.7);
  }
}
function north(g,v){
  g.save();g.translate(21,29);g.rotate(v.angle);
  g.fillStyle=ink;g.strokeStyle=cream;g.font="bold 12px sans-serif";g.textAlign="center";
  g.lineWidth=2.8;g.strokeText("N",0,-11);g.fillText("N",0,-11);
  g.beginPath();g.moveTo(0,-9);g.lineTo(5,6);g.lineTo(0,3);g.lineTo(-5,6);g.closePath();g.stroke();g.fill();
  g.restore();
  const step=[10,20,50,100,200,500].find(n=>n*v.scale>39)||500;
  g.save();g.translate(10,v.h-11);
  g.strokeStyle=ink;g.lineWidth=1.25;
  g.beginPath();g.moveTo(0,-3);g.lineTo(0,0);g.lineTo(step*v.scale,0);g.lineTo(step*v.scale,-3);g.stroke();
  g.textBaseline="bottom";g.font="bold 11px sans-serif";g.textAlign="left";
  g.fillStyle=ink;g.fillText(step+"m",0,-2);g.restore();
}
const shown=(x,y,v)=>x>=-12&&y>=-12&&x<v.w+12&&y<v.h+12;
function drawFocus(g,x,y,rotation){
  g.save();
  g.translate(x,y);
  g.rotate(rotation);
  g.beginPath();g.moveTo(0,-12);g.lineTo(8,9);g.lineTo(0,5);g.lineTo(-8,9);g.closePath();
  g.lineJoin="round";g.lineWidth=4;g.strokeStyle=cream;g.stroke();
  g.lineWidth=1;g.strokeStyle="#923726";g.stroke();g.fillStyle="#dc5643";g.fill();g.restore();
}
function drawLabel(g,box,text,hit){
  g.save();
  g.beginPath();g.roundRect(box.l,box.t,box.w,box.h,4);
  g.fillStyle=hit?ink:cream;g.fill();g.strokeStyle=hit?cream:"#6e855c";g.lineWidth=1;g.stroke();
  g.fillStyle=hit?cream:ink;
  g.textAlign="center";g.textBaseline="middle";g.fillText(text,box.l+box.w/2,box.t+box.h/2+.5);
  g.restore();
}
function badge(g,view,boxes,u,v,text,hit,person=false){
  g.font="bold 12px sans-serif";
  const w=Math.ceil(g.measureText(text).width+14),h=22;
  const slots=[[0,-21],[0,22],[-w/2-10,0],[w/2+10,0]];
  if(person){
    for(const dy of [-38,38,-66,66]){
      slots.push([0,dy],[-w/2,dy],[w/2,dy]);
    }
  }else{
    // 地区の中心を札の内側に残したまま、ボタンや縁の手前までずらす。
    slots.push([0,0],[-w/2+7,0],[w/2-7,0],[-w/2+7,-21],[w/2-7,22]);
  }
  for(const [a,b] of slots){
    const l=Math.round(u+a-w/2),t=Math.round(v+b-h/2);
    if(l<=1||l+w>=view.w-2||t<=3||t+h>=view.h-9)continue;
    if(boxes.some(o=>l<o.l+o.w+4&&l+w+4>o.l&&t<o.t+o.h+4&&t+h+4>o.t))continue;
    const box={l,t,w,h};
    if(person&&Math.abs(b)>22){
      const x=Math.max(l+9,Math.min(l+w-9,u+a*.45)),y=b<0?t+h:t;
      // 離して書くときだけ線を引く。他の名札や印は横切らない。
      const length=Math.hypot(x-u,y-v);
      const overlap=boxes.some(o=>{
        for(let d=9;d<length;d+=4)
          if(labelContains(o,u+(x-u)*d/length,v+(y-v)*d/length))return true;
        return false;
      });
      if(overlap)continue;
      g.save();g.beginPath();g.moveTo(x,y);g.lineTo(u+(x-u)*8/length,v+(y-v)*8/length);
      g.lineWidth=3;g.strokeStyle=cream;g.stroke();
      g.lineWidth=1.25;g.strokeStyle=ink;g.stroke();g.restore();
    }
    drawLabel(g,box,text,hit);
    boxes.push(box);
    return box;
  }
}
function labelContains(box,x,y){
  return x>=box.l&&x<=box.l+box.w&&y>=box.t&&y<=box.t+box.h;
}

// 同じ全体図の中に、通信を使わず読めるキャンパスの見取り図を置く。
export function paperChart(options){
  const canvas=options.canvas;
  const g=canvas.getContext("2d");
  const frame=chartFrame(options.campus.flat());
  const {view,project,inverse}=frame;
  const layers=new Set(),labels=[],pins=[],pointers=new Map();
  const tools=canvas.closest(".bm-wrap")?.querySelector(".bm-tools");
  const controls=[];
  let paint,background,visible=false,openAll=true,picking=null,popup=null,update=0,frameId=0;
  let holdTimer=0,gesture=false,pressed=null,prior=null;
  const popupEl=options.popup;
  function closePopup(){
    if(!popup)return false;
    popup=null;popupEl.hidden=true;popupEl.replaceChildren();
    return true;
  }
  popupEl.onclick=closePopup;
  function show(text){
    popup=text;popupEl.textContent=text+"　×";popupEl.hidden=false;
  }
  function resize(){
    if(!visible||!canvas.clientWidth||!canvas.clientHeight)return;
    const ratio=Math.min(2,window.devicePixelRatio||1);
    view.w=canvas.clientWidth;view.h=canvas.clientHeight;
    // 小さい画面では道具が二列になる。地名や人名をボタンの下に置かない。
    controls.length=0;
    if(tools) {
      const base=canvas.getBoundingClientRect();
      for(const button of tools.children) {
        const rect=button.getBoundingClientRect();
        if(rect.width && rect.height) controls.push({l:rect.left-base.left,t:rect.top-base.top,w:rect.width,h:rect.height});
      }
    }
    const w=Math.round(view.w*ratio),h=Math.round(view.h*ratio);
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h;
      if(openAll)frame.frame();
      else frame.limit();
    }
    g.setTransform(w/view.w,0,0,h/view.h,0,0);
    queue();
  }
  // 幅が変わったときだけ組み直し、同じ縮尺・位置では線や木を描き直さない。
  function terrain(){
    const key=[canvas.width,canvas.height,view.x,view.z,view.scale,view.angle].join();
    if(background.key!==key){
      const b=background.getContext("2d");
      background.width=canvas.width;background.height=canvas.height;
      b.setTransform(canvas.width/view.w,0,0,canvas.height/view.h,0,0);
      paint??=chartPaint(b,options);
      paint.paint(view);
      background.key=key;
    }
    g.drawImage(background,0,0,view.w,view.h);
  }
  function line(points,color){
    if(points.length<2)return;
    g.beginPath();
    for(let i=0;i<points.length;i++){
      const [u,v]=project(...points[i]);
      if(i)g.lineTo(u,v);else g.moveTo(u,v);
    }
    g.lineWidth=4;g.strokeStyle="#fffcea";g.stroke();
    g.lineWidth=2.1;g.strokeStyle=color;g.stroke();
  }
  function draw(){
    frameId=0;
    if(!visible||!canvas.clientWidth||!canvas.clientHeight)return;
    terrain();
    const v=view,s=options.state();
    labels.length=0;pins.length=0;
    g.save();
    const [mx,my]=project(s.player.x,s.player.z);
    const boxes=[{l:mx-16,t:my-17,w:32,h:34},...controls,{l:0,t:0,w:44,h:43},
      {l:0,t:v.h-28,w:v.w,h:30},{l:v.w-44,t:v.h-48,w:44,h:46}];
    const overview=v.scale<.62;
    const {ranges,counts}=s.distribution;
    const stamp={l:v.w-164,t:v.h-87,w:110,h:49};
    const showStamp=openAll&&v.w>284&&v.h>305&&!s.species&&!picking&&
      !controls.some(o=>o.t+o.h>=stamp.t-3&&o.l<stamp.l+stamp.w+3)&&
      (mx<stamp.l-20||my<stamp.t-22||my>stamp.t+stamp.h+20);
    if(showStamp)boxes.push(stamp);
    const pin=(x,z,color,size,name,mark,record,person)=>{
      const [u,v]=project(x,z);
      if(!shown(u,v,view))return;
      drawPin(g,u,v,color,size,mark);
      if(person&&!overview)boxes.push({l:u-5,t:v-5,w:10,h:10});
      if(name||record||person)pins.push({u,v,name,record,person});
    };
    if(!layers.has("obs")){
      for(const a of ranges){
        const [u,h]=project(a.x,a.z);
        const r=v.scale*61;
        if(u<-r||u>v.w+r||h<-r||h>v.h+r)continue;
        const gradient=g.createRadialGradient(u,h,0,u,h,r);
        gradient.addColorStop(0,a.color+"77");gradient.addColorStop(1,a.color+"00");
        g.fillStyle=gradient;g.fillRect(u-r,h-r,r*2,r*2);
      }
      for(const o of s.obs)pin(o.x,o.z,o.color,overview?3.5:5,"","",o.id);
    }
    for(const t of s.targets) {
      const [x,y]=project(t.x,t.z);
      g.beginPath();g.arc(x,y,Math.max(6,t.r*v.scale),0,Math.PI*2);
      g.fillStyle="#f0b74152";g.strokeStyle=gold;g.lineWidth=1.8;g.fill();g.stroke();
    }
    for(const segment of s.trail)line(segment,"#776192");
    if(s.route?.length){
      line(s.route,"#a95725");
      const [u,h]=project(...s.route.at(-1));
      drawPin(g,u,h,"#a95725",8);
      boxes.push({l:u-11,t:h-11,w:22,h:22});
    }

    if(!layers.has("sign"))for(const o of options.signs){
      pin(o.x,o.z,ink,overview?4:8,o.short||o.title||"案内板",overview?"":"≡");
    }
    if(!layers.has("npc"))for(const [x,z,m,name,kind,label,person] of s.npcs){
      const c=kind==="guide"?"#45805d":kind==="game"?"#45677c":m==="?"?"#2c844b":gold;
      const mark=m||label?.[0]||(kind==="guide"?"i":"");
      if(overview&&!m&&kind!=="guide"&&kind!=="game")continue;
      if(s.route?.length&&!m&&kind!=="guide")continue;
      pin(x,z,c,overview?5:8,name||label,overview?"":mark,null,person);
    }
    if(!layers.has("peer"))for(const o of s.peers)pin(o.x,o.z,"#3a71aa",6,o.name);
    for(const o of s.pins){
      const [x,y]=project(o.x,o.z);
      options.drawPinMark(g,x,y,o.color,1,o.label||"");
    }
    if(s.gps)pin(s.gps.x,s.gps.z,"#4779df",7,"現在地");
    for(const o of s.species?.recs||[]){
      const [u,h]=project(o.x,o.z);
      boxes.push({l:u-12,t:h-12,w:24,h:24});
      pin(o.x,o.z,"#20794a",8,s.species.name,"",o.id);
    }
    const active=s.selected;
    const order=active?districts.slice().sort((a,b)=>(b.id===active)-(a.id===active)):districts;
    for(const d of order){
      if(s.filtered&&!counts[d.id]&&!layers.has("obs")&&active!==d.id)continue;
      const [u,h]=project(d.x,d.z);
      if(!shown(u,h,view)||v.scale>1.9&&active!==d.id)continue;
      const visited=!!s.visits[d.id];
      const label=d.short+(!layers.has("obs")&&s.filtered?" "+(counts[d.id]||0):"");
      const box=badge(g,view,boxes,u,h,label,active===d.id||visited);
      if(box)labels.push({box,d});
    }
    if(!overview){
      for(const p of pins)if(p.person&&p.name){
        const short=p.name.split("（")[0];
        const box=badge(g,view,boxes,p.u,p.v,short,false,true);
        if(box)labels.push({box,person:p.person});
      }
      for(const p of pins)if(!p.person&&p.name)badge(g,view,boxes,p.u,p.v,p.name,false);
    }
    drawFocus(g,mx,my,v.angle-s.player.yaw);
    if(showStamp){
      const n=Object.keys(s.visits).length;
      g.font="bold 12px sans-serif";
      drawLabel(g,stamp,"",false);
      g.beginPath();
      g.textAlign="center";g.textBaseline="middle";g.fillStyle=ink;
      g.fillText("歩いた場所 "+n+"/"+districts.length,stamp.l+stamp.w/2,stamp.t+15);
      districts.forEach((d,i)=>{
        g.fillStyle=s.visits[d.id]?ink:"#d9dac8";
        g.fillRect(stamp.l+9+i*8,stamp.t+30,6,8);
      });
      labels.push({box:stamp});
    }
    north(g,v);
    g.restore();
  }
  const queue=()=>{if(visible&&!frameId)frameId=requestAnimationFrame(draw);};
  function point(e){
    const b=canvas.getBoundingClientRect();
    return [e.clientX-b.left,e.clientY-b.top];
  }
  function tap(u,v){
    const [x,z]=inverse(u,v);
    if(picking){
      const cb=picking;picking=null;
      cb(x,z,paint?.building(x,z)||"");
      return;
    }
    const target=labels.find(({box})=>labelContains(box,u,v));
    if(target?.person){options.person?.(target.person);return;}
    if(target){closePopup();options.area(target.d?.id);return;}
    const candidates=pins.slice().reverse().map(p=>[Math.hypot(p.u-u,p.v-v),p]).filter(([d])=>d<14).sort(([a],[b])=>a-b);
    const p=candidates[0]?.[1];
    if(p?.person&&options.person?.(p.person))return;
    if(p?.record&&options.observation(p.record))return;
    const name=p?.name||paint?.building(x,z);
    if(name)show(name);
    else closePopup();
  }
  function zoom(factor,center=[view.w/2,view.h/2]){
    frame.anchor(center,center,factor);
    openAll=false;closePopup();queue();
  }
  const gestureInfo=()=>{
    const [p,q]=pointers.values();
    if(!q)return {center:p,distance:0};
    return {center:[(p[0]+q[0])/2,(p[1]+q[1])/2],distance:Math.max(8,Math.hypot(q[0]-p[0],q[1]-p[1]))};
  };
  function forget(){clearTimeout(holdTimer);pointers.clear();pressed=prior=null;gesture=false;}
  function addFlag(at){options.onPin(...inverse(...at),Math.min(45,16/view.scale));}
  // タップは下の pointerup で処理する。地図を閉じた後に同じ位置のボタンまで押させない。
  canvas.addEventListener("touchstart",e=>{if(e.cancelable)e.preventDefault();},{passive:false});
  canvas.addEventListener("pointerdown",e=>{
    if(!visible||e.button===1)return;
    if(e.isTrusted)try{canvas.setPointerCapture(e.pointerId);}catch{}
    const p=point(e);
    clearTimeout(holdTimer);
    pointers.set(e.pointerId,p);
    prior=gestureInfo();
    if(pointers.size>1){gesture=true;return;}
    pressed={point:p,rotate:e.button===2||e.ctrlKey};
    gesture=false;
    if(e.pointerType==="touch"&&!picking)holdTimer=setTimeout(()=>{
      gesture=true;addFlag(p);
    },560);
  });
  canvas.addEventListener("pointermove",e=>{
    if(!visible||!pointers.has(e.pointerId)||!pressed)return;
    const p=point(e);
    if(!gesture&&Math.hypot(p[0]-pressed.point[0],p[1]-pressed.point[1])<5)return;
    gesture=true;clearTimeout(holdTimer);
    pointers.set(e.pointerId,p);
    const next=gestureInfo();
    if(prior.distance&&next.distance)frame.anchor(prior.center,next.center,next.distance/prior.distance);
    else if(pressed.rotate) {
      const center=[view.w/2,view.h/2];
      frame.anchor(center,center,1,(p[0]-prior.center[0])*.009);
    }
    else frame.anchor(prior.center,next.center);
    prior=next;openAll=false;closePopup();queue();
  });
  canvas.addEventListener("pointerup",e=>{
    if(!pointers.delete(e.pointerId))return;
    clearTimeout(holdTimer);
    if(pointers.size){prior=gestureInfo();return;}
    const click=!gesture&&!!pressed;
    forget();
    if(click){if(e.button===2)addFlag(point(e));else tap(...point(e));}
  });
  canvas.addEventListener("pointercancel",forget);
  canvas.addEventListener("contextmenu",e=>e.preventDefault());
  canvas.addEventListener("wheel",e=>{
    e.preventDefault();
    zoom(Math.exp(Math.max(-.7,Math.min(.7,-e.deltaY*(e.deltaMode?32:1)*.003))),point(e));
  },{passive:false});
  const listener=new ResizeObserver(resize);
  listener.observe(canvas);
  if(tools)listener.observe(tools);
  return {
    async open(){
      if(!visible){
        visible=true;background??=document.createElement("canvas");resize();
        update=setInterval(queue,350);
      }
      return true;
    },
    close(){
      visible=false;clearInterval(update);closePopup();forget();
      cancelAnimationFrame(frameId);frameId=0;
      // 縮尺を保ったまま裏の画布だけ解放する。
      if(background){background.width=1;background.height=1;background.key=null;}
    },
    closePopup,showLayer(k,on){if(on)layers.delete(k);else layers.add(k);queue();},
    showAll(){frame.frame();openAll=true;closePopup();queue();},
    location(){return {x:view.x,z:view.z,scale:view.scale,angle:view.angle,all:openAll};},
    restore({x,z,scale,angle}){
      Object.assign(view,{x,z,scale,angle});frame.limit();openAll=false;closePopup();queue();
    },
    centerOn(x,z,level=18){view.x=x;view.z=z;view.angle=0;view.scale=Math.max(view.scale,level>=18?1.6:.86);frame.limit();openAll=false;queue();},
    fit(points){
      if(!points.length)return;
      const xs=points.map(o=>o.x),zs=points.map(o=>o.z);
      const right=view.h<262?110:64;
      const dx=Math.min(...xs),dz=Math.min(...zs),maxX=Math.max(...xs),maxZ=Math.max(...zs);
      frame.frame(dx,maxX,dz,maxZ,30);
      view.scale=Math.min(view.scale,(view.w-right-54)/Math.max(60,maxX-dx));
      view.x+=right/(2*view.scale);frame.limit();
      openAll=false;queue();
    },
    zoomIn:()=>zoom(1.45),zoomOut:()=>zoom(1/1.45),
    pick(cb){picking=cb;},cancelPick(){picking=null;},
    get picking(){return !!picking;},refresh:queue,
  };
}
