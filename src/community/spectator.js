import * as THREE from "three";
import { makePerson } from "../characters/models.js";
import { disposeModel } from "../characters/model-resources.js";

// 選手の位置だけを受け取り、手元の構内を使う。散歩中のカメラや当たり判定には触れない。
export function createSpectator({scene,renderer,heightAt,blockedAt,prepare}) {
  const view=new THREE.PerspectiveCamera(54,1,.1,1400);
  const group=new THREE.Group(), people=new Map(), point=new THREE.Vector3();
  let looking, yaw=0;
  function render(tracking,dt) {
    if(!tracking){
      if(people.size) {
        disposeModel(group);
        group.clear();
        people.clear();
        looking=null;
      }
      return false;
    }
    const {canvas,focus,rows}=tracking, source=renderer.domElement;
    const id=focus[6], snap=looking!==id;
    const blend=snap ? 1 : 1-Math.exp(-dt*20);
    const near=rows.filter(p=>p===focus || Math.hypot(p[1]-focus[1],p[2]-focus[2])<90);
    const present=new Set(near.map(p=>p[6]));
    for(const [key,m] of people)if(!present.has(key)){
      group.remove(m.body);disposeModel(m.body);people.delete(key);
    }
    for(const p of near){
      const [,x,z,,,,key,y,angle]=p;
      let m=people.get(key);
      point.set(x,Math.max(heightAt(x,z),y??-100),z);
      if(!m){
        const body=makePerson(["kankyo","joho","jui","junkan"][rows.indexOf(p)%4]);
        group.add(body);
        body.position.copy(point);body.rotation.y=angle;
        m={body,phase:0};people.set(key,m);
      }
      const {body}=m;
      const step=body.position.distanceTo(point)*blend;
      body.position.lerp(point,blend);
      const turn=angle-body.rotation.y;
      body.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
      m.phase+=Math.min(dt*16,step*1.4);
      body.userData.animate(m.phase,Math.min(.7,step*.1/Math.max(.001,dt)));
    }
    const pos=people.get(id).body.position;
    const turn=focus[8]-yaw;
    yaw=snap?focus[8]:yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*6));
    looking=id;
    const ratio=source.width/source.height;
    const zoom=canvas.width/canvas.height;
    view.aspect=ratio;
    view.fov=2*Math.atan(.51*Math.max(1,zoom/ratio))*180/Math.PI;
    view.updateProjectionMatrix();
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    let rise=0;
    for(let d=1;d<=9;d++){
      const x=pos.x+d*dx,z=pos.z+d*dz;
      if(blockedAt(x,z,pos.y+1+d*.55))rise=6;
    }
    view.position.set(pos.x+dx*9,pos.y+6.5+rise,pos.z+dz*9);
    view.lookAt(pos.x,pos.y+1.35,pos.z);
    const restore=prepare({a:false,p:false,h:false,u:false,k:false,q:false,n:true});
    scene.add(group);
    try {
      renderer.render(scene,view);
      const g=canvas.getContext("2d");
      const w=Math.min(source.width,source.height*zoom),h=w/zoom;
      g.drawImage(source,(source.width-w)/2,(source.height-h)/2,w,h,0,0,canvas.width,canvas.height);
      g.font="bold 18px sans-serif";g.textAlign="center";g.textBaseline="middle";
      for(const p of near){
        const loc=people.get(p[6]).body.position;
        point.copy(loc);point.y+=2.55;point.project(view);
        if(point.z>1 || point.z<0)continue;
        const x=(1+point.x*source.width/w)*canvas.width/2;
        const y=(1-point.y*source.height/h)*canvas.height/2;
        if(p!==focus) {
          g.fillStyle=p[3]?"#d36943":"#216b57";
          g.strokeStyle="#fff";g.lineWidth=2;
          g.beginPath();g.arc(x,y,6,0,2*Math.PI);g.fill();g.stroke();
          continue;
        }
        const text=(p[3]?"鬼　":"")+p[0];
        const width=g.measureText(text).width+24;
        g.fillStyle=p[3]?"#903d22":"#204738";g.fillRect(x-width/2,y-15,width,30);
        g.fillStyle="#fff";g.fillText(text,x,y);
      }
    } finally {
      group.removeFromParent();
      restore();
    }
    return true;
  }
  return render;
}
