import {Group,MathUtils} from "three";
import {disposeModel} from "../../characters/model-resources.js";
import {motionPreference} from "../../ui/motion.js";
import {residentLook,fittings} from "./wardrobe.js";
import {dailyPose} from "./everyday.js";
import {portraitSheet} from "./photographs.js";

const {smoothstep}=MathUtils;

// 足元は固定したまま、姿だけを出し入れする。会話先、名札や光の柱は足元につく。
export function figureAnchor(i) {
  const root=new Group();
  root.userData.npcIndex=i;
  return root;
}

function dress(n,makePerson){
  const anchor=n.isDog?n.buddy:n.mesh;
  if(n.figure) {
    anchor.remove(n.figure);
    disposeModel(n.figure);
  }
  n.figure=null;
  n.wearing="";
  n.posed=false;
  if(!makePerson)return;
  const figure=makePerson(n.style);
  figure.traverse(o=>{o.userData.npcIndex=anchor.userData.npcIndex});
  anchor.add(figure);
  n.figure=figure;
  n.wearing=n.style;
}

export function residents(npcs,makePerson){
  for(const n of npcs){
    const i=n.mesh.userData.npcIndex;
    const habit=fittings[n.def.id]?.habit;
    n.idle={habit,pose:habit?dailyPose:null,clock:0,weight:0,seated:habit==="bench",lookYaw:0};
    n.offset=(i*3.729)%14;
    if(n.idle.seated){
      n.markY-=.32;
      n.label.position.y-=.32;
    }
    // 最初に会う先輩だけは散歩が始まる前から見える。
    if(n.style==="shiori")dress(n,makePerson);
  }
  function season(wear,weather){
    for(const n of npcs){
      n.style=residentLook(n.def,wear,weather);
      n.outfitKind=portraitSheet(wear,weather);
    }
  }
  function prepare(px,pz,lens,shown){
    // 遠くから近づく順番が違っても、手前の人を優先する。毎フレーム全員の服を作らない。
    const reach=lens?420:168,limit=(reach+103)**2;
    let nearest=null,min=reach**2;
    for(const n of npcs){
      const p=n.mesh.position,d2=(p.x-px)**2+(p.z-pz)**2;
      if(n.figure && d2>limit && n.style!=="shiori"){dress(n,null);continue}
      if(n.style===n.wearing||d2>min||!shown(n))continue;
      nearest=n;min=d2;
    }
    if(nearest)dress(nearest,makePerson);
  }
  return {season,prepare};
}

// 立ち話をする二人。道の反対側や池の中へ移さず、人一人分は通れる距離を空ける。
export function neighbours(npcs,free,heightAt){
  for(const [a,b] of [["hatano","komaki"],["shizuku","mizuki"]]){
    const host=npcs.find(n=>n.def.id===a),guest=npcs.find(n=>n.def.id===b);
    if(!host||!guest)continue;
    const p=host.mesh.position;
    for(let k=0;k<16;k++){
      const angle=k*Math.PI*.625;
      const x=p.x+4.15*Math.cos(angle),z=p.z+4.15*Math.sin(angle);
      if(!free(x,z)||!free(.5*(x+p.x),.5*(z+p.z)))continue;
      if(npcs.some(n=>n!==host&&n!==guest&&Math.hypot(n.mesh.position.x-x,n.mesh.position.z-z)<4))continue;
      guest.mesh.position.set(x,heightAt(x,z),z);
      guest.where=host.where;
      guest.yaw=Math.atan2(x-p.x,z-p.z);
      host.yaw=guest.yaw+Math.PI;
      guest.peer=a;host.peer=b;
      break;
    }
  }
  for(const n of npcs)n.mesh.rotation.y=n.yaw;
}

// 近づくと双眼鏡を胸元へ下ろす。遠くの人は一度だけ服と仕草を整える。
export function posture(n,t,dt,d,relYaw,moving,talking){
  const figure=n.figure;
  if(!figure||d>=74&&n.posed&&!moving&&!n.buddy)return;
  const pose=n.idle,still=motionPreference.matches;
  const target=(!talking&&!moving?smoothstep(d,4,10):0);
  pose.weight+=((still||!n.posed)?1:Math.min(1,dt*5))*(target-pose.weight);
  if(Math.abs(target-pose.weight)<.002)pose.weight=target;
  pose.clock=(still||d>=74?4:t+n.offset);
  pose.lookYaw=d<15?relYaw:0;
  pose.still=still&&!moving;
  if(moving&&figure.userData.workingTool)figure.userData.workingTool.visible=false;
  if(!moving&&figure.userData.workingTool)figure.userData.workingTool.visible=true;
  figure.userData.animate(n.isDog?n.bphase:n.phase,moving?.26:0,0,moving?{lookYaw:pose.lookYaw}:pose);
  n.posed=true;
}

// 道幅・駐車場・校舎・水辺・林を除いた草地から、足元がほぼ平らな場所を探す。
export function positionBenches(npcs,blocked,occupied,heightAt){
  if(!blocked)return;
  for(const n of npcs){
    if(!n.idle.seated)continue;
    const p=n.mesh.position;
    let found=false;
    for(let r=0;r<=18&&!found;r+=1.25){
      for(let k=0;k<(r?24:1);k++){
        const a=k*Math.PI/12+n.yaw;
        const x=p.x+r*Math.sin(a),z=p.z+r*Math.cos(a);
        if(blocked(x,z)||occupied.some(([u,v])=>Math.hypot(u-x,v-z)<3))continue;
        if(npcs.some(o=>o!==n&&Math.hypot(o.mesh.position.x-x,o.mesh.position.z-z)<5))continue;
        const y=heightAt(x,z),yaw=r>=2?a:n.yaw,s=Math.sin(yaw),c=Math.cos(yaw);
        const unsuitable=([w,l])=>{
          const u=x+w*c-l*s,v=z-w*s-l*c;
          return blocked(u,v)||Math.abs(heightAt(u,v)-y)>.041;
        };
        if([[1,0],[-1,0],[0,.84],[0,-.51]].some(unsuitable))continue;
        p.set(x,y,z);
        n.mesh.rotation.y=n.yaw=yaw;
        found=true;break;
      }
    }
    if(!found){
      n.idle.seated=false;n.idle.habit="";
      n.label.position.y+=.32;n.markY+=.32;
    }
  }
}
