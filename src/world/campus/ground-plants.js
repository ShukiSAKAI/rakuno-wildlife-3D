import * as THREE from "three";
function toPoint(id,toXZ){
  const [start,end] = id==="lawn"
    ? [[141.508063,43.0753192],[141.507348,43.074829]]
    : [[141.512286,43.074793],[141.512967,43.075061]];
  const [x,z]=toXZ(...start),[tx,tz]=toXZ(...end);
  return {x,z,yaw:Math.atan2(x-tx,z-tz)};
}

const TAU=2*Math.PI;
export function randomFrom(seed) {
  let s=seed>>>0;
  return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
}
function batch(){
  const xyz=[],colors=[],indices=[];
  const c=new THREE.Color();
  const add=(p,hex,gain)=>{
    c.set(hex);xyz.push(...p);colors.push(c.r*gain,c.g*gain,c.b*gain);
    return xyz.length/3-1;
  };
  function leaf(root,width,bend,length,angle,tone,light=1,lift=1){
    const u=Math.cos(angle), v=Math.sin(angle);
    const [x,y,z]=root;
    const x1=x+u*bend*.45,z1=z+v*bend*.45;
    const a=add(root,tone,.43*light);
    const b=add([x1+width*v,y+length*.61,z1-width*u],tone,.82*light);
    const d=add([x1-width*v,y+length*.60,z1+width*u],tone,light);
    const e=add([x+u*bend,y+length*lift,z+v*bend],tone,1.28*light);
    indices.push(a,b,d,d,b,e);
  }
  function bar(a,b,w,tone,light=1,taper=1,sides=5){
    const axis=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const left=new THREE.Vector3().crossVectors(axis,Math.abs(axis.y)>.84?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).normalize();
    const up=new THREE.Vector3().crossVectors(axis,left);
    const v=new THREE.Vector3();
    const start=xyz.length/3;
    for(let k=0;k<sides;k++){
      const t=k*TAU/sides;
      v.copy(up).multiplyScalar(Math.cos(t)*w).addScaledVector(left,Math.sin(t)*w);
      const gain=(.76+.19*Math.cos(t))*light;
      add([a[0]+v.x,a[1]+v.y,a[2]+v.z],tone,gain);
      add([b[0]+v.x*taper,b[1]+v.y*taper,b[2]+v.z*taper],tone,gain);
      const i=start+k*2,j=start+(k+1)%sides*2;
      indices.push(i,j,i+1,j,j+1,i+1);
    }
    for(let k=1;k<sides-1;k++){
      const i=start+k*2;
      indices.push(start,i,i+2,start+1,i+3,i+1);
    }
  }
  function finish(material,name){
    if(!indices.length)return null;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(indices); g.computeVertexNormals(); g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,material); mesh.name='学内の草木・'+name;mesh.userData.shadowSet=true;
    mesh.matrixAutoUpdate=false;mesh.updateMatrix();mesh.visible=false;return mesh;
  }
  return {leaf,bar,finish};
}

const palette={
 spring:{light:'#92b24d',fern:'#698a4c',sasa:'#4f7535',soil:'#ac7941',reed:'#a78f4e',cut:'#947739',flower:'#f5f2e9'},
 summer:{light:'#84a544',fern:'#42813a',sasa:'#4b6b32',soil:'#72532c',reed:'#699250',cut:'#a18a41',flower:'#fff2ac'},
 autumn:{light:'#c09a48',fern:'#96602a',sasa:'#576a32',soil:'#c76529',reed:'#b88946',cut:'#ae914c',flower:'#e3c172'},
 winter:{light:'#ceb684',fern:'#af925d',sasa:'#80785e',soil:'#ccc5b6',reed:'#a99163',cut:'#c0ad89',flower:'#f6f5ef'},
};
const valid=(opts,x,z,margin=.25)=>!opts.nearRoad(x,z,margin)&&!opts.insideBuilding(x,z)&&opts.inCampus(x,z);

function forestPatch(b,opts,s,rand) {
  const {heightAt:h,TOUCH:small,groundLight,walkCourses}=opts;
  const p=palette[s],trail=walkCourses.forest.path;
  const winter=s==='winter',summer=s==='summer';
  // 道沿いのみ、葉先が通路にはみ出さないよう間隔をとる。
  for(let i=1;i<trail.length;i++){
    const {x,z}=trail[i-1],dx=trail[i].x-x,dz=trail[i].z-z;
    const len=Math.hypot(dx,dz)||1, u=dx/len,v=dz/len;
    for(let along=rand()*.95;along<len;along+=.8+rand()*1.28){
      const seed=Math.floor(rand()*4294967296),r=randomFrom(seed);
      const side=r()>.5?1:-1;
      const reach=1.7+Math.pow(r(),1.7)*3.86;
      const cx=x+along*u+v*reach*side,cz=z+along*v-u*reach*side;
      if(small&&r()<.33||!valid(opts,cx,cz,.43))continue;
      const shade=groundLight.underLeaves(cx,cz);
      const fern=shade&&r()<.43;
      const scale=(.64+r()*.76)*(summer?1.15:s==='spring'?.79:1)*(reach>2.8?1.17:.91);
      const tall=(fern?.29:.23)*scale;
      const clusters=2+Math.floor(r()*(small?2:4));
      const sun=(shade?.78:.96)*(.82+r()*.29);
      for(let j=0;j<clusters;j++){
        const a=cx+(r()-.5)*1.26,d=cz+(r()-.5)*1.26;
        if(!valid(opts,a,d,.37))continue;
        const y=h(a,d),root=[a,y-.017,d];
        if(!winter){
          const n=(small?4:7);
          for(let k=0;k<n;k++){
            const angle=r()*TAU;
            b.leaf(root,(fern?.039:.024)*scale,.07+r()*.23,tall*(.78+r()*.53),angle,fern?p.fern:r()<.28?p.light:p.sasa,sun,.72+r()*.42);
          }
          if(r()<.19&&(s==='spring'||summer)){
            const mid=[a,y+tall*1.01,d];
            b.bar(root,mid,.0045,p.fern,sun,1,3);
            for(let k=0;k<5;k++)b.leaf(mid,.0155,.034,.027,k*TAU/5,p.flower,sun,1.2);

          }

        }else if(reach>2.9&&r()<.28){
          for(let k=0;k<3;k++)b.leaf(root,.014,.072,.12+.11*r(),r()*TAU,p.light,.82);

        }
      }
      if(!winter){
        const n=small?2:s==='autumn'?10:4;
        for(let j=0;j<n;j++){
          const k=1.3+r()*1.18,q=along+(r()-.5)*1.8;
          const a=x+u*q+side*v*k,d=z+v*q-side*u*k;
          // 落ち葉は根から最大14.7cmまで伸びるので、道路との間に19cmをあける。
          if(!valid(opts,a,d,.19))continue;
          const a0=r()*TAU,length=.054+r()*.093;
          b.leaf([a,h(a,d)+.021,d],.022+r()*.017,length,.017,a0,p.soil,.67+r()*.41,.29);
        }
      }
      if(i%3===2 && reach>3.3 && r()<.38 && !opts.nearRoad(cx,cz,1.18)){
        const end=[cx+.81*u,h(cx+.81*u,cz+.81*v)+.035,cz+.81*v];
        b.bar([cx,h(cx,cz)+.038,cz],end,.06,'#6a4d36',sun,.72);
        if(winter)b.bar([cx,h(cx,cz)+.095,cz],[end[0],end[1]+.047,end[2]],.039,'#e3ecf0',1,.78);

      }
    }
  }
}

function pondPatch(b,opts,s,r) {
  const {campusPond:pool,heightAt:h,pointInPoly,TOUCH:small}=opts;
  if(!pool || !Number.isFinite(pool.level))return;
  const pts=pool.pts,p=palette[s],ice=s==='winter',surface=pool.level+.022;
  // 水面は world/water.js と同じ標高。ポリゴンからはみ出す物や、斜面の下で浮く物は作らない。
  const cx=pts.reduce((a,k)=>a+k[0],0)/pts.length,cz=pts.reduce((a,k)=>a+k[1],0)/pts.length;
  for(let i=1;i<pts.length;i++){
    const [ax,az]=pts[i-1],dx=pts[i][0]-ax,dz=pts[i][1]-az,len=Math.hypot(dx,dz);
    for(let j=r()*.95;j<len;j+=1.3+r()*2.9){
      const u=ax+dx*j/len,v=az+dz*j/len,L=Math.hypot(cx-u,cz-v)||1;
      const a=(cx-u)/L,t=(cz-v)/L;
      let q=.035;
      while(q<9 && (h(u+q*a,v+q*t)>surface+.004 || !pointInPoly(u+q*a,v+q*t,pts)))q+=.117;
      if(q>=9)continue;
      const x=u+q*a,z=v+q*t;
      const height=.13+.19*r(),light=.7+.32*r();
      for(let k=0;k<(small?5:9);k++){
        const X=x+(r()-.5)*1.37,Z=z+(r()-.5)*1.37,y=h(X,Z);
        if(y>surface+.25||!valid(opts,X,Z))continue;
        const base=[X,y-.026,Z],size=(.74+.59*r())*(ice?.79:1);
        if(y>surface+.015 && r()<.58){
          b.bar([X,y-.025,Z],[X,y+.021,Z],.07+r()*.105,ice?'#e5eef7':'#73573f',light,.58,5);
         continue;
        }
        for(let n=0;n<(small?4:7);n++){
          const angle=n*2.39+.06*r();
          b.leaf(base,.013*size,.08+r()*.112,size*height+(n%3)*.052,angle,p.reed,light);
        }
        if(!small && !ice && r()<.26){
          const high=y+height*1.31+.16;
          b.bar(base,[X,high,Z],.005,p.sasa,light,1,3);
          b.bar([X,high-.044,Z],[X,high+.034,Z],.013,'#92623e',light,.81,4);
        }

      }
      if(!ice){
        for(let n=0;n<(s==='autumn'?10:3);n++){
          const f=.14+r()*2.8,d=r()-.5;
          const X=x+f*a+d*t,Z=z+f*t-d*a;
          if(h(X,Z)>surface||!pointInPoly(X,Z,pts))continue;
          b.leaf([X,surface+.013,Z],.032+r()*.047,.123+r()*.113,.012,r()*TAU,s==='autumn'?p.soil:p.reed,light);

        }
      }
    }
  }
}

function farmPatch(b,opts,s,r){
  const {land,toXZ,pointInPoly,heightAt:h}=opts;
  const viewer=toPoint('lawn',toXZ),p=palette[s];
  const fields=land.polys.filter(f=>['pasture','field','corn'].includes(f.kind))
    .map(f=>({kind:f.kind,poly:f.pts.map(k=>toXZ(...k))}))
    .filter(f=>f.poly.some(([x,z])=>Math.hypot(x-viewer.x,z-viewer.z)<205));
  // 既存の区画だけを使う。手前から見て畑の縁に凹凸が残り、隣り合う区画の作業時期がずれる演出。
  const az=viewer.yaw, vx=-Math.sin(az),vz=-Math.cos(az);
  for(let j=0;j<22;j++){
    const start=10+j*3.22;
    let plot;
    for(let k=-36;k<36;k++){
      const along=k*1.48+r()*.65;
      const X=viewer.x+vx*start+vz*along, Z=viewer.z+vz*start-vx*along;
      if(!valid(opts,X,Z,.8))continue;
      if(!plot||!pointInPoly(X,Z,plot.poly))plot=fields.find(f=>pointInPoly(X,Z,f.poly));
      if(!plot)continue;
      const summer=s==='summer',autumn=s==='autumn',snow=s==='winter';
      const cut=autumn?(j%6>1 || plot.kind!=='corn'):summer?j%6===1:s==='spring';
      if(snow)continue;
      const hBase=plot.kind==='corn'&&!cut?.72:cut?.117:.29;
      const height=hBase*(.81+.34*r());
      const c=cut?p.cut:summer?p.light:p.reed;
      if((opts.TOUCH && k%3===0)||r()<.18)continue;
      for(let n=0;n<4;n++){
        const ox=X+.49*(r()-.5),oz=Z+.49*(r()-.5);
        if(!pointInPoly(ox,oz,plot.poly))continue;
        b.leaf([ox,h(ox,oz)-.017,oz],.041+r()*.045,.122+r()*.087,height,r()*TAU,c,.83+.41*r());
      }

    }
  }

}
const builders={wood:forestPatch,water:pondPatch,lawn:farmPatch};
export function makePatches(opts,state){
  const {scene,TOUCH:small,env,toXZ}=opts;
  const ranges={
    wood:{path:opts.walkCourses.forest.path,reach:small?33:56},
    water:{path:[toPoint('water',toXZ)],reach:small?115:130},
    lawn:{path:[toPoint('lawn',toXZ)],reach:small?82:132},
  };
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true});
  const zones=Object.entries(builders).map(([id,build],i)=>({id,build,index:i,...ranges[id]}));
  function update(camera){
    const s=env.season;
    material.color.setRGB(1.-.79*env.night,1.-.75*env.night,1.-.67*env.night).multiplyScalar(1.-env.rain*.21);
    for(const zone of zones){
      const visible=!!palette[s]&&!state.blocked&&
        zone.path.some(k=>(k.x-camera.position.x)**2+(k.z-camera.position.z)**2<zone.reach**2)&&
        camera.position.y-opts.heightAt(camera.position.x,camera.position.z)<20;
      if(!visible){if(zone.mesh)zone.mesh.visible=false;continue;}
      if(zone.season!==s){
        const b=batch();
        zone.build(b,opts,s,randomFrom(771+zone.index));
        zone.season=s;
        const fresh=b.finish(material,zone.id);
        if(zone.mesh){zone.mesh.removeFromParent();zone.mesh.geometry.dispose();}
        zone.mesh=fresh;
        if(fresh) scene.add(fresh);
      }
      if(zone.mesh)zone.mesh.visible=true;
    }
  }
  return {update};
}
