import {liveTime,timeline,poseAt,labelSpot} from "./broadcast.js";
import {sampleView} from "./replay.js";
import {seatRider} from "../characters/companion-motion.js";
import * as THREE from "three";
import { makePerson, outfitArrived } from "../characters/models.js";
import { disposeModel } from "../characters/model-resources.js";

// 選手の位置だけを受け取り、手元の構内を使う。散歩中のカメラや当たり判定には触れない。
export function createSpectator({scene,renderer,heightAt,blockedAt,field,prepare}) {
  const view=new THREE.PerspectiveCamera(54,1,.1,1400);
  const group=new THREE.Group(), people=new Map(), point=new THREE.Vector3();
  let labelCanvas, controls;
  let looking, lift=0, distance=11;
  let tape,world,lastTime,clock;
  const pose={},localPose={},present=new Set(),near=[];
  function render(tracking,dt) {
    if(tape!==tracking?.tape){
      world?.dispose();world=null;tape=tracking?.tape;
      looking=null;clock={};lastTime=undefined;
      if(tape?.seed && field){
        const current=tape;
        Promise.all([import("./watch-field.js"),current.rule==="hunt"?import("../games/hunt/hunt-match.js"):null]).then(([{watchField},huntRules])=>{
          if(current===tape&&!world)world=watchField({...field,scene:group,camera:view,player:view.position,blockedAt,area:tracking.area},current,tracking.rows,huntRules);
        }).catch(e=>console.warn("観戦の札を読み込めませんでした",e));
      }
    }
    if(!tracking){
      labelCanvas=controls=null;
      if(people.size) {
        disposeModel(group);
        group.clear();
        people.clear();
        looking=null;
      }
      return false;
    }
    if(!tracking.focus){looking=null;return false;}
    const {canvas,focus,rows,camera,area}=tracking, source=renderer.domElement;
    const live=tracking.clock==null;
    const now=live?liveTime(clock,tracking.frame,performance.now()):tracking.clock;
    const path=timeline(tape,now);
    const seek=now<lastTime || now-lastTime>450;
    const id=focus[6], snap=looking!==id || seek;
    const own=live?null:sampleView(tape.track,now,localPose);
    const recorded=own && camera.recorded && id===tape.self && !camera.auto && !camera.free;
    const elapsed=Math.min(.12,Math.max(0,(now-lastTime||0)/1000));
    const blend=snap || !live ? 1 : 1-Math.exp(-elapsed*32);
    lastTime=now;
    const center=camera.free?.x!=null?camera.free:{x:focus[1],z:focus[2]};
    const radius=Math.max(100,camera.distance+65);
    near.length=0;
    present.clear();
    for(const p of rows)present.add(p[6]);
    for(const [key,m] of people)if(!present.has(key)){
      world?.remove(key);
      group.remove(m.body,m.line);disposeModel(m.body);disposeModel(m.line);people.delete(key);
    }
    for(const m of people.values())m.line.visible=m.body.visible=false;
    for(let slot=0;slot<rows.length;slot++){
      const p=rows[slot],key=p[6];
      if(p!==focus && (p[1]-center.x)**2+(p[2]-center.z)**2>=radius*radius){
        if(people.has(key))world?.remove(key);
        continue;
      }
      near.push(p);
      let m=people.get(key);
      const exact=key===tape.self?own:null;
      const state=poseAt(path,slot,p,pose,live), angle=exact?.yaw??pose.yaw;
      if(exact)point.set(exact.x,exact.y,exact.z);
      else point.set(pose.x,Math.max(heightAt(pose.x,pose.z),pose.y),pose.z);
      const style=p[11]||["kankyo","joho","jui","junkan"][slot%4];
      if(!m||m.style!==style||outfitArrived(m.body)){
        if(m){group.remove(m.body);disposeModel(m.body);}
        const body=makePerson(style);
        const line=m?.line||new THREE.Line(new THREE.BufferGeometry().setFromPoints([point,point]),new THREE.LineBasicMaterial({color:0xfff1ce}));
        line.frustumCulled=false;
        group.add(body,line);
        m={body,line,style,phase:m?.phase||0,pos:point.clone(),yaw:angle};people.set(key,m);
      }
      const {body,line,pos}=m;
      if(seek||now-m.last>450)pos.copy(point);
      body.visible=!(recorded && exact && !exact.mode);
      m.last=now;
      const step=Math.hypot(point.x-pos.x,point.z-pos.z)*blend;
      pos.lerp(point,blend);
      const turn=angle-m.yaw;
      m.yaw=snap||!live?angle:m.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-elapsed*14));
      m.actor={x:pos.x,y:pos.y,z:pos.z,id:key,yaw:m.yaw,vy:exact?.vy??pose.vy,f:exact?.f??state[10],it:!!state[3],visual:state[13],free:camera.free};
      const bird=world?.placeMount(m.actor,elapsed,exact);
      if(bird)seatRider(body,bird,exact);
      else{
        body.position.copy(pos);body.rotation.set(0,m.yaw,0);
        if(exact)body.userData.animate(exact.phase,exact.amp,0,exact,exact);
        else if(elapsed || snap){
          m.phase+=Math.min(elapsed*16,step*1.4);
          body.userData.animate(m.phase,Math.min(.7,step*.1/Math.max(.001,elapsed)),0,{air:pos.y-heightAt(pos.x,pos.z)>.4,vy:m.actor.vy});
        }
      }
      if(state[13]?.length===6){
        line.visible=true;
        const a=line.geometry.attributes.position;
        a.setXYZ(0,pos.x,pos.y+1.25,pos.z);a.setXYZ(1,...state[13].slice(3));a.needsUpdate=true;
      }
    }
    const pos=people.get(id).pos;
    if(snap||camera.yaw==null)camera.yaw=people.get(id).yaw;
    const opponent=camera.auto && people.get(camera.pair)?.body;
    let wanted=camera.distance;
    if(camera.auto){
      let angle=people.get(id).yaw;
      if(opponent?.visible && pos.distanceTo(opponent.position)<38){
        angle=Math.atan2(opponent.position.x-pos.x,opponent.position.z-pos.z)+1.06;
        wanted=Math.min(86,Math.max(11,pos.distanceTo(opponent.position)*1.8*Math.max(1,innerHeight/innerWidth)+5));
      }
      const delta=angle-camera.yaw;
      camera.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(snap?1:1-Math.exp(-dt*2.6));
    }
    distance+=(wanted-distance)*(snap?1:1-Math.exp(-dt*8));
    looking=id;
    const rect=canvas.getBoundingClientRect();
    const k=Math.min(1.5,devicePixelRatio,1440/Math.max(1,rect.width));
    const width=Math.max(1,Math.round(rect.width*k)),height=Math.max(1,Math.round(rect.height*k));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const ratio=source.width/source.height;
    const zoom=width/height;
    const previous=view.fov;
    view.fov=recorded?own.fov:2*Math.atan(.55*Math.max(1,zoom/ratio))*180/Math.PI;
    if(camera.free)view.fov=THREE.MathUtils.clamp(view.fov*Math.sqrt(camera.distance/11),20,115);
    if(view.aspect!==ratio||previous!==view.fov){view.aspect=ratio;view.updateProjectionMatrix();}
    const dx=Math.sin(camera.yaw),dz=Math.cos(camera.yaw),flat=Math.cos(camera.pitch),rise=Math.sin(camera.pitch);
    const free=camera.free, keys=camera.held;
    if(recorded){
      view.position.set(pos.x+own.cx,pos.y+own.cy,pos.z+own.cz);
      view.quaternion.set(own.qx,own.qy,own.qz,own.qw).normalize();
      // 手動に切り替えたときも、直前のカメラの方向・距離を引き継ぐ。
      const flatDistance=Math.hypot(own.cx,own.cz);
      camera.yaw=flatDistance<.01?own.yaw:Math.atan2(own.cx,own.cz);
      camera.pitch=flatDistance<.01 ? .1 : Math.atan2(own.cy-1.35,flatDistance);
      distance=camera.distance=THREE.MathUtils.clamp(Math.hypot(flatDistance,own.cy-1.35),1.6,150);
      lift=0;
    }else if(free){
      if(free.x==null)Object.assign(free,{x:pos.x+dx*10,y:pos.y+7,z:pos.z+dz*10});
      const step=Math.min(.1,dt)*(keys.has("ShiftLeft")||keys.has("ShiftRight")?65:16);
      const side=camera.stick?.x??(keys.has("KeyD")-keys.has("KeyA")),back=camera.stick?.y??(keys.has("KeyS")-keys.has("KeyW"));
      const clamp=(x,c)=>THREE.MathUtils.clamp(x,c-area.radius,c+area.radius);
      free.x=clamp(free.x+step*(dx*back+dz*side),area.x);
      free.z=clamp(free.z+step*(dz*back-dx*side),area.z);
      free.y=THREE.MathUtils.clamp(free.y+step*(keys.has("KeyE")-keys.has("KeyQ")),heightAt(free.x,free.z)+1,pos.y+200);
      view.position.set(free.x,free.y,free.z);
      view.lookAt(free.x-dx*flat,free.y-rise,free.z-dz*flat);
    }else{
      let obstruction=0;
      const d=distance,x=pos.x+dx*flat*d,z=pos.z+dz*flat*d;
      let y=Math.max(heightAt(x,z)+.5,pos.y+1.35+d*rise);
      for(let i=1;i<=12;i++){
        const t=i/12;
        if(blockedAt(pos.x+(x-pos.x)*t,pos.z+(z-pos.z)*t,pos.y+1.35+(y-pos.y-1.35)*t)){obstruction=Math.min(6,d*.48);break;}
      }
      lift+=(obstruction-lift)*(snap?1:1-Math.exp(-dt*(obstruction?9:4)));
      view.position.set(x,y+lift,z);
      view.lookAt(pos.x,pos.y+1.35,pos.z);
    }
    world?.show(people.get(id).actor,tracking.frame,elapsed);
    const restore=prepare({a:false,p:false,h:false,u:false,k:false,q:false,n:true});
    scene.add(group);
    try {
      renderer.render(scene,view);
      const g=canvas.getContext("2d");
      const w=Math.min(source.width,source.height*zoom),h=w/zoom;
      g.resetTransform();
      g.clearRect(0,0,width,height);
      camera.picks=[];
      if(camera.clean)return true;
      g.setTransform(k,0,0,k,0,0);
      g.textAlign="center";g.textBaseline="middle";
      // 順位は得点の高い順。同点は同じ順位。得点がまだ届かない練習の観戦では順位を付けない。
      const scored=rows.every(p=>p[4]!=null);
      const rankOf=p=>scored?1+rows.reduce((n,q)=>n+(q[4]>p[4]),0):0;
      // 大きな札（追っている選手と自動観戦の相手）を先に置き、ほかの選手は近い順に小さな札を置く。
      // 札どうしが重なる選手と、数の上限を超えた選手は丸印だけにする。
      const big=p=>p===focus || p[6]===camera.pair;
      const viewer=view.position;
      const order=near.map(p=>({p,d:p===focus?-2:big(p)?-1:people.get(p[6]).body.position.distanceToSquared(viewer)})).sort((a,b)=>a.d-b.d);
      const placed=[], limit=rect.width<600?6:12;
      // 名札は3Dの上、操作はその手前。名札を描く前にボタンなどの場所を除く。
      if(labelCanvas!==canvas){
        labelCanvas=canvas;
        controls=canvas.closest("#online-list")?.querySelectorAll(
          ".ol-head,footer,.cast-line,.cast-buttons,.cast-news,.cast-top,.cast-tip,.cast-flight,.cast-replay,.hr-rank"
        ) || [];
      }
      for(const el of controls){
        const b=el.getBoundingClientRect();
        if(b.width && b.height)placed.push({x:b.left-rect.left+b.width/2,y:b.top-rect.top+b.height/2,w:b.width,h:b.height});
      }
      let small=0;
      for(const {p,d} of order){
        if(recorded && p===focus)continue;
        const loc=people.get(p[6]).body.position;
        point.copy(loc);point.y+=2.55;point.project(view);
        if(point.z>1 || point.z<0)continue;
        const x=(1+point.x*source.width/w)*rect.width/2;
        const y=(1-point.y*source.height/h)*rect.height/2;
        if(x<0 || x>rect.width || y<0 || y>rect.height)continue;
        const pick={x,y,id:p[6]};
        camera.picks.push(pick);
        const rank=rankOf(p);
        if(!big(p)) {
          g.font="bold 12px sans-serif";
          const text=(rank?rank+"位 ":"")+p[0]+(p[12]?" 隠密":"");
          const wd=g.measureText(text).width+12, ht=20;
          const spot=small<limit && d<120*120 && labelSpot(rect,placed,x,y-14,wd,ht);
          if(spot){
            small++;placed.push(spot);
            g.globalAlpha=p[12]?.55:.9;
            g.fillStyle=p[3]?"#903d22":"#204738";g.fillRect(x-wd/2,y-24,wd,ht);
            g.fillStyle="#fff";g.fillText(text,x,y-14);
            g.globalAlpha=1;
          }
          g.fillStyle=p[3]?"#d36943":"#216b57";
          g.strokeStyle="#fff";g.lineWidth=2;
          g.beginPath();g.arc(x,y,6,0,2*Math.PI);g.fill();g.stroke();
          continue;
        }
        g.font="bold 14px sans-serif";
        const text=(rank?rank+"位　":"")+(p[3]?"鬼　":"")+p[0]+(p[12]?"　隠密":"");
        const width=g.measureText(text).width+24;
        const bar=p===focus && p[13]?5:0;
        const spot=labelSpot(rect,placed,x,y+bar/2,width,30+bar,true);
        if(!spot)continue;
        placed.push(spot);
        pick.x=spot.x;pick.y=spot.y-bar/2;
        g.fillStyle=p[3]?"#903d22":"#204738";g.fillRect(pick.x-width/2,pick.y-15,width,30);
        g.fillStyle="#fff";g.fillText(text,pick.x,pick.y);
        if(bar){
          g.fillStyle="#233429";g.fillRect(pick.x-width/2,pick.y+15,width,5);
          g.fillStyle="#f5d679";g.fillRect(pick.x-width/2,pick.y+15,width*p[13][0]/100,4);
        }
      }
    } finally {
      group.removeFromParent();
      restore();
    }
    return true;
  }
  return render;
}
