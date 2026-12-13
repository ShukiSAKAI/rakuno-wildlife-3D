import * as THREE from "three";

// 一筆ずつ、中心線の両側に太さと濃淡を付ける。すべての風を一度の描画にまとめる。
const STEPS = 24, WINGS = 10, RINGS = 3, ARCS = 3;
const white = new THREE.Color(0xf6f7f3), sage = new THREE.Color(0x659679);
const smooth = THREE.MathUtils.smoothstep;

export function createTagWind(root,reduced) {
  const trails = Array.from({length:RINGS},()=>({age:1}));
  const count = (WINGS+RINGS*ARCS)*(STEPS+1)*2;
  const points = new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(count*4),4).setUsage(THREE.DynamicDrawUsage);
  const indices = [];
  for (let i=0;i<count;i+=2) {
    if ((i/2)%(STEPS+1)!==STEPS) indices.push(i,i+1,i+2, i+1,i+3,i+2);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",points);
  geometry.setAttribute("color",colors);
  geometry.setIndex(indices);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide, vertexColors:true, toneMapped:false,
  }));
  mesh.material.forceSinglePass=true;
  mesh.frustumCulled=false;
  mesh.visible=false;
  mesh.name="tag-wind";
  root.add(mesh);
  let cursor=0, next=0, fade=0, yaw=0;
  function stroke(x,y,z,dx,dy,dz,alpha,tint) {
    points.setXYZ(cursor,x-dx,y-dy,z-dz);
    colors.setXYZW(cursor++,tint.r,tint.g,tint.b,alpha*.42);
    points.setXYZ(cursor,x+dx,y+dy,z+dz);
    colors.setXYZW(cursor++,white.r,white.g,white.b,alpha);
  }
  function wings(p,t,opening) {
    const c=Math.cos(yaw), s=Math.sin(yaw);
    for (const side of [-1,1]) for (let k=0;k<WINGS/2;k++) {
      const outer=k<3, phase=t*9+k*1.35;
      for (let i=0;i<=STEPS;i++) {
        const u=i/STEPS, bow=Math.sin(Math.PI*u);
        // 肩を包んでから外へ開く三筋と、腰の横を抜ける二筋。先端は遅れてほどける。
        const x=side*(.24 + opening*(outer ? (1.24-k*.18)*u : (.55+.19*(k-3))*bow) + .08*Math.sin(phase+u*5));
        const y=(outer ? 1.15-.16*k+.41*bow+.25*u : .65-.16*(k-3)+.12*bow) + .11*Math.sin(phase-u*5);
        const z=-.46 + (.48+opening)*u*(1.35+.17*k) + (1-fade)*1.2;
        const w=bow*(k===0 ? .087 : k===1 ? .056 : .037)*(1+.24*Math.cos(phase*2-u*10));
        stroke(p.x+x*c+z*s,p.y+y,p.z+z*c-x*s,-side*w*.45*c,w,side*w*.45*s,
          fade*Math.sqrt(bow)*(outer ? 1 : .8),sage);
      }
    }
  }
  function ripple(r,p) {
    const t=r.age/.34, radius=.19+(1-(1-t)**3)*(.66+r.stage*.09);
    // 前進しながら跳んでも、輪の内側に一瞬だけ靴が見えるようにする。
    const follow=1-.42*t;
    const cx=r.x+(p.x-r.x)*follow, cy=r.y+(p.y-r.y)*follow, cz=r.z+(p.z-r.z)*follow;
    for (let k=0;k<ARCS;k++) for (let i=0;i<=STEPS;i++) {
      const u=i/STEPS, a=t*.86+(k+u*.94)*2*Math.PI/ARCS;
      const x=Math.cos(a),z=Math.sin(a), tip=Math.sin(u*Math.PI);
      const w=.13*tip*(1-t);
      stroke(cx+x*radius,cy+.1*t+.06*tip,cz+z*radius,x*w,w*.48,z*w,tip*(1-t*t),sage);
    }
  }
  return function wind(p,state,dt) {
    cursor=0;
    if (reduced.matches || state.flying) {
      mesh.visible=false;
      fade=0;
      for (const r of trails) r.age=1;
      return 0;
    }
    if (state.swooping) {
      yaw=state.swoopYaw;
      fade=smooth(state.swoopProgress,0,.19);
    } else fade=Math.max(0,fade-dt/.15);
    if (fade) wings(p,state.swoopProgress,fade);
    if (state.airJump) {
      Object.assign(trails[next],{age:0,x:p.x,y:p.y,z:p.z,stage:state.airJump});
      next=(next+1)%RINGS;
    }
    for (const r of trails) if (r.age<.34) {
      ripple(r,p);
      r.age+=dt;
    }
    mesh.visible=cursor>0;
    if (mesh.visible) {
      geometry.setDrawRange(0,cursor/(2*(STEPS+1))*STEPS*6);
      points.needsUpdate=colors.needsUpdate=true;
    }
    return fade;
  };
}
