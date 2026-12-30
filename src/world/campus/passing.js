import * as THREE from 'three';

function schedule({hour,weather,season,touch,area}){
  const n=touch?2:4;
  const day=hour>=6&&hour<20;
  const peak=(hour>=7&&hour<9)||(hour>=11.5&&hour<13.35);
  const wet=weather==='rain'||weather==='snow';
  let people=day?Math.max(1,Math.round(n*(peak?1:hour>=17?.54:.75)*(wet?.65:1))):0;
  if(area==='forest')people=day&&hour>=8&&hour<17?1:0;
  const bikes=area==='birches'&&!wet&&season!=='winter'&&people>0&&hour>=7&&hour<18?(people>=5?2:1):0;
  return {people,bikes};
}

// 景観だけの小さな模型。人物名、会話、当たり判定、記録や進行の条件には使わない。
// 手足、服、車輪、陰を同じ形ごとにまとめ、描画は最大4回。地面から高さを取る。
function figures(scene){
  const group=new THREE.Group();group.name='通学風景';scene.add(group);
  const matte=new THREE.MeshLambertMaterial();
  function pool(geo,count,material=matte){
    const m=new THREE.InstancedMesh(geo,material,count);
    m.count=0;m.frustumCulled=false;m.userData.shadowSet=true;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);return m;
  }
  const round=pool(new THREE.SphereGeometry(1,8,6),112);
  const joint=pool(new THREE.CylinderGeometry(1,.92,1,6),212);
  const rim=pool(new THREE.TorusGeometry(.328,.027,5,19),8);
  const shadow=pool(new THREE.CircleGeometry(1,12).rotateX(-Math.PI/2),9,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.26}));
  const temp=new THREE.Object3D(),world=new THREE.Matrix4(),col=new THREE.Color();
  const q=new THREE.Vector3(),r=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const fill=(mesh,color)=>{
    temp.updateMatrix();temp.matrix.premultiply(world);
    mesh.setMatrixAt(mesh.count,temp.matrix);mesh.setColorAt(mesh.count,col.set(color));mesh.count++;
  };
  function oval(x,y,z,w,t,d,color,lean=0){
    temp.position.set(x,y,z);temp.scale.set(w,t,d);temp.rotation.set(lean,0,0);fill(round,color);
  }
  function rod(x,y,z,x2,y2,z2,w,color){
    q.set(x,y,z);r.set(x2,y2,z2).sub(q);
    temp.position.copy(q).addScaledVector(r,.5);
    temp.scale.set(w,r.length(),w);temp.quaternion.setFromUnitVectors(up,r.normalize());fill(joint,color);
  }
  const coats=[0x536c6a,0x946247,0x536086,0x889265,0xac8952,0x556b8a,0x9f8064];
  function draw(pos,slot,bike,phase,cold,wet){
    const {x,y,z,yaw,slope}=pos;
    const h=1+(slot%3-1)*.035;
    world.makeRotationY(yaw).setPosition(x,y,z);
    temp.position.set(0,.044,0);temp.rotation.set(-slope,0,0);temp.scale.set(.32,1,bike?.86:.42);
    fill(shadow,0x242b24);
    const coat=coats[slot%coats.length],short=0x394047,skin=0xd6a487,hair=slot%3?0x382f27:0x514035;
    const hips=(bike?.889:.828+.024*Math.cos(phase*2))*h;
    const chest=hips+.292*h;
    const head=hips+.676*h;
    const lean=bike?-.33:-.025;
    const tilt=bike?-.113:0;
    const base=bike?.18:0;
    oval(0,chest,base+tilt,cold?.222:.203,.349*h,cold?.158:.135,coat,lean);
    oval(0,chest,base+tilt+.149,.156,.214,.094,slot%2?0x493829:0x4a4c43,lean);
    oval(0,head,base+tilt*2,.161,.18,.155,skin);
    oval(0,head+.069,base+tilt*2+.021,.173,.147,.162,hair);
    if(bike||cold)oval(0,head+.143,base+tilt*2,.19,.126,.194,bike?0xd6dec8:0x79504a);
    if(cold)oval(0,head-.178,base+tilt*1.7,.165,.067,.163,0xb98158);
    if(wet&&!cold){
      rod(.244,hips+.35,-.086,.244,head+.4,-.086,.012,short);
      oval(.046,head+.329,-.04,.53,.112,.53,0x567582);
    }
    if(bike){
      for(const k of [-1,1]){
        const a=.53*k;
        temp.position.set(0,.358+a*slope,a);
        temp.rotation.set(0,Math.PI/2,0);temp.scale.set(1,1,1);fill(rim,0x303338);
        for(let i=0;i<3;i++){
          const delta=phase+i*Math.PI/3,ty=Math.sin(delta)*.31,tz=Math.cos(delta)*.31;
          rod(0,.358+a*slope+ty,a+tz,0,.358+a*slope-ty,a-tz,.006,0xa1aaa9);
        }
        rod(0,.358+a*slope,a,0,.39,0,.023,coat);
        rod(0,.358+a*slope,a,0,.838,a*.51,.023,coat);
      }
      rod(0,.8,.22,0,.77,-.36,.025,coat);rod(0,.388,.026,0,.8,.22,.031,short);
      rod(0,.376,-.54,0,1.033,-.36,.022,short);
      rod(-.224,1.033,-.36,.224,1.033,-.36,.018,short);
    }
    for(const k of [-1,1]){
      const f=k*Math.sin(phase),lift=.095*Math.max(0,k*Math.cos(phase));
      const ankleY=bike?.35+.155*f:.088+lift,ankleZ=bike?.029+.156*k*Math.cos(phase):.266*f;
      const kneeY=(hips+ankleY)*.5;
      const kneeZ=bike?-.126-.08*f:ankleZ*.47-.053-lift*.8;
      rod(k*.098,hips,base,k*.096,kneeY,kneeZ,.084,short);
      rod(k*.096,kneeY,kneeZ,k*.103,ankleY,ankleZ,.064,short);
      oval(k*.103,ankleY-.032,ankleZ-.045,.073,.055,.129,0xede3d1);
      const handZ=bike?-.357:-f*.24-.047,handY=bike?1.044:hips+.01;
      const elbow=bike?-.128:-.1*f+.02;
      rod(k*.147,chest+.135,base+tilt,k*.227,chest-.108,elbow,.072,coat);
      rod(k*.227,chest-.108,elbow,k*.21,handY,handZ,.059,coat);
      oval(k*.21,handY,handZ,.058,.067,.052,cold?short:skin);
    }
  }
  function clear(){for(const m of group.children)m.count=0}
  function commit(){
    group.visible=true;
    for(const m of group.children){
      m.visible=!!m.count;
      if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
    }
  }
  return {draw,clear,commit,group};
}

function segment(a,b,area,shift=0){
  const length=Math.hypot(b.x-a.x,b.z-a.z)||1;
  const ux=(b.x-a.x)/length,uz=(b.z-a.z)/length;
  return {x:a.x+shift*ux,z:a.z+shift*uz,ux,uz,length,area};
}
export function makeLife(ctx,state){
  const {scene,env,walkCourses,toXZ,camera,heightAt,TOUCH:touch}=ctx;
  const avenue=walkCourses.birches.path;
  const road=walkCourses.campus.path;
  const path=walkCourses.forest.path;
  const door=[toXZ(141.5091361,43.073496),toXZ(141.5102858,43.0741791)].map(([x,z])=>({x,z}));
  const segments=[
    segment(avenue[0],avenue.at(-1),'birches'),segment(road[1],road[2],'campus'),
    segment(door[0],door[1],'front'),segment(path[4],path[5],'forest')
  ];
  const people=figures(scene),screen=new THREE.Vector3();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let clock=0,prev=0,visible=0,area=null,amount;
  function update(cam){
    const now=performance.now(),dt=Math.min(.075,(now-prev)/1000);prev=now;
    people.group.visible=false;area=null;visible=0;
    if(state.blocked||cam!==camera||!ctx.lifeVisible())return;
    let active=null,best=touch?38:58,axis=0;
    for(const seg of segments){
      const x=cam.position.x-seg.x,z=cam.position.z-seg.z;
      const along=THREE.MathUtils.clamp(x*seg.ux+z*seg.uz,0,seg.length);
      const dist=Math.hypot(x-along*seg.ux,z-along*seg.uz);
      if(dist<best){active=seg;best=dist;axis=along}
    }
    if(!active)return;
    area=active.area;
    amount=schedule({hour:env.hour,weather:env.weather,season:env.season,touch,area});
    if(!amount.people)return;
    const pause=motion.matches||ctx.reduce();
    if(!pause)clock+=dt;
    people.clear();
    const {x,z,ux,uz,length}=active;
    const lo=2,span=Math.max(length-4,1);
    for(let i=0;i<amount.people;i++){
      const bike=i<amount.bikes;
      const speed=bike?3.64:1.17+(i%4)*.069;
      // 並木では片側を歩行と自転車が追い越し続けないよう、手前と奥に分けてすれ違わせる。
      const roadOffset=[9.5,21.5,14.2,31.2,57,86][i]??42;
      const along0=area==='birches'?.5*span+roadOffset:area==='front'?14.5+i*9.5:area==='forest'?10:9.5+i*7.6;
      const origin=area==='birches' && i%2===1?2*span-along0:along0;
      const t=origin+clock*speed;
      const group=i%2===0?1:-1;
      const repeat=t%(2*span);
      const sign=repeat<span?1:-1;
      const along=lo+(sign>0?repeat:2*span-repeat);
      if(Math.abs(axis-along)>(touch?47:69)) continue;
      const side=(area==='birches'?(bike?1.14:1.78):area==='forest'?.48:.56)*group;
      const a=x+ux*along+uz*side,b=z+uz*along-ux*side;
      if(ctx.insideBuilding(a,b)||!ctx.inCampus(a,b)||Math.hypot(a-cam.position.x,b-cam.position.z)<3.8)continue;
      const y=heightAt(a,b);
      if(Math.abs(cam.position.y-y)>12)continue;
      // 会話や観察の中心を横切るときは景観の人物だけを省略する。
      screen.set(a,y+1,b).project(cam);
      if(screen.z>1||screen.z<0||Math.abs(screen.x)>1.16||Math.abs(screen.y)>1.16||(Math.abs(screen.x)<(touch?.075:.043) && Math.abs(screen.y)<.16))continue;
      const yaw=Math.atan2(-ux*sign,-uz*sign),slope=sign*(heightAt(a-ux*.53,b-uz*.53)-heightAt(a+ux*.53,b+uz*.53))/1.06;
      const phase=pause?0:t*(bike?3.03:4.47);
      people.draw({x:a,y,z:b,yaw,slope},i,bike,phase,env.season==='winter',env.weather==='rain');
      visible++;
    }
    if(visible)people.commit();
  }
  return {update};
}
