// 案内役の表情と髪、ケープの縁取り。体形・衣装の識別子・他の人物の顔や髪は変えない。
import * as THREE from 'three';
import {sharedPart} from './model-resources.js';
import {motionPreference} from '../ui/motion.js';
import { drawGuideFace } from './portrait-eyes.js';

export const GUIDE_DETAIL=Symbol('案内役の髪と表情');
const faceCache=new Map();
const capCache=new WeakMap();
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const pulse=(s,start,end,rise,fall)=>ease((s-start)/rise)*ease((end-s)/fall);
const openMoods=new Set(['normal','blink','happy','focus']);

// もとの顔の面と縦横256の大きさを保つ。目の上の縁と頬を半透明でなじませる。
function expression(mood){
 if(faceCache.has(mood))return faceCache.get(mood);
 const canvas=document.createElement('canvas');
 canvas.width=256;canvas.height=256;
 const g=canvas.getContext('2d');
 drawGuideFace(g,mood);
 const texture=sharedPart(new THREE.CanvasTexture(canvas));
 texture.colorSpace=THREE.SRGBColorSpace;
 texture.name='並木・'+mood;
 faceCache.set(mood,texture);return texture;
}

// 手の動きと会釈は元のまま。相手に気づいた少しあと、首と口元で返事をする。
export function fitGuide(rig,faceMesh,ordinary,style){
 const paint=mood=>{
   if(mood==='blink' && motionPreference.matches)mood='normal';
   const map=openMoods.has(mood)?expression(mood):ordinary(mood,style);
   if(faceMesh.material.map!==map)faceMesh.material.map=map;
 };
 rig.setFace=paint;paint('normal');
 rig.answer=(seconds,photo)=>{
   if(motionPreference.matches)return;
   const tip=pulse(seconds,.10,1.37,.48,.61);
   if(tip<=0)return;
   rig.head.rotation.z+=(photo ? .022 : -.037)*tip;
   rig.head.rotation.x+=(photo ? -.032 : .027)*tip;
   if(!photo&&seconds>=.48&&seconds<=.79)paint('happy');
 };
}

// 毛先を一束ずつ分ける。共有する他の人の髪の頂点は書き換えない。
export function guideCap(original){
 if(capCache.has(original))return capCache.get(original);
 const cap=original.clone(),p=cap.attributes.position,c=cap.attributes.color;
 for(let j=0;j<p.count;j++){
    let x=p.getX(j),y=p.getY(j),z=p.getZ(j);
    const a=Math.atan2(x,-z),az=Math.abs(a);
    const q=1-cap.attributes.uv.getY(j);
    const weight=(1-ease((az-.62)/.42))*ease((q-.32)/.68);
    if(weight>0){
      const r=Math.hypot(x,y,z);
      const part=Math.exp(-(((a+.28)/.162)**2));
      const th=Math.acos(clamp(y/r,-1,1))-weight*(.117+.12*part+.05*Math.sin(4.7*a-.38));
      const rr=r*(1+.041*Math.sin(q*Math.PI)*weight);
      const phi=a+.072*weight*Math.sin(q*Math.PI);
      const radial=rr*Math.sin(th);
      x=radial*Math.sin(phi);z=-radial*Math.cos(phi);y=rr*Math.cos(th);
      p.setXYZ(j,x,y,z);
    }
    const streak=Math.cos(9*a+q*3)*.055+Math.sin(16*a+q*2)*.044;
    const sheen=Math.exp(-(((q-.64+.047*Math.sin(a*4))/.102)**2));
    const warm=.98+(.232*sheen+streak)*ease(q*2);
    c.setXYZ(j,c.getX(j)*warm*1.085,c.getY(j)*warm*1.03,c.getZ(j)*warm);
 }
 cap.computeVertexNormals();cap.computeBoundingSphere();cap.computeBoundingBox();
 capCache.set(original,sharedPart(cap));return cap;
}

// 折り目のあるリボン状の面。仕上げに頭またはケープの縫い合わせに含める。
function needle(){
 const xyz=[],colors=[],indices=[];
 const triangle=(i,j,k,front)=>{
   const a=new THREE.Vector3().fromArray(xyz,3*i),b=new THREE.Vector3().fromArray(xyz,3*j),c=new THREE.Vector3().fromArray(xyz,3*k);
   if(b.sub(a).cross(c.sub(a)).dot(front)>0)indices.push(i,j,k);
   else indices.push(k,j,i);
 };
 const stitch=(length,width,at,dyed,axis)=>{
   const start=xyz.length/3;
   for(let j=0;j<=length;j++)for(let i=0;i<=width;i++){
     const t=j/length,s=2*i/width-1;
     const v=at(t,s),color=dyed(t,s);
     xyz.push(...v);colors.push(color.r,color.g,color.b);
     if(i&&j){
       const a=start+j*(width+1)+i,b=a-width-1,front=axis(v);
       triangle(a-1,b-1,a,front);triangle(a,b-1,b,front);
     }
   }
 };
 const finish=(model,height)=>{
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
    const mat=new THREE.MeshLambertMaterial({vertexColors:true});
    const mesh=new THREE.Mesh(g,mat);
    mesh.position.y=height;
    model.add(mesh);
 };
 return {stitch,finish};
}

export function guideFringe(model){
 const thread=needle(),front=v=>new THREE.Vector3(...v);
 // 頭に合わせて毛先の角度を変え、額で浮かないようにする。
 const surface=(a,th,r)=>{
    const w=r*Math.sin(th);
    return [1.03*w*Math.sin(a),1.04*r*Math.cos(th),-w*Math.cos(a)];
 };
 const base=new THREE.Color('#473024');
 function lock(start,end,latitude,tip,width,bend,body,tone){
   const side=Math.abs(end)>.95;
   const point=(t,s)=>{
      const thickness=.035+Math.pow(Math.sin(t*Math.PI),.72);
      const a=start+(end-start)*t+bend*Math.sin(t*Math.PI)+s*width*thickness;
      const th=latitude+(tip-latitude)*t;
      const r=.14+.004*ease(4*t)+body*(1-s*s)*thickness-(side ? .0078*ease((th-1.15)/.76):0);
      const v=surface(a,th,r);
      if(v[1]<0){
        const k=-v[1]/(1.04*.135),chin=k**1.5;
        v[0]*=1+.03*Math.sin(k*Math.PI)-.11*chin;
        v[2]*=1-.07*chin;
      }
      return v;
   };
   thread.stitch(10,4,point,(t,s)=>base.clone().multiplyScalar(tone*(.9+.46*Math.sin(t*Math.PI)-s*.19-.21*s*s)),front);
   // 横から見て薄い一枚の板にならないよう、左右の縁を頬の輪郭の内側へ折る。
   if(side)for(const edge of [-1,1]){
     thread.stitch(10,1,(t,s)=>point(t,edge).map(x=>s>0?x:x*.924),
       (t,s)=>base.clone().multiplyScalar(s>0 ? .74:.5),
       v=>new THREE.Vector3(-edge*v[2],0,edge*v[0]));
   }
 }
 // こめかみの後れ毛は目尻の外を通す。
 for(const sign of [-1,1])lock(sign*.89,sign*1.02,.65,1.96,.143,.096*sign,.012,.86);
 lock(-.17,.62,.55,1.298,.225,.122,.012,1.0);
 lock(-.25,.18,.65,1.33,.137,.028,.009,.97);
 lock(-.27,-.80,.69,1.39,.175,-.065,.011,.98);
 // 留め具はケープの葉と同じ色。左右非対称の二枚をこめかみに沿わせる。
 const leaf=(a0,t0,a1,t1,w,tint)=>{
    const dx=a1-a0,dy=t1-t0,k=w/Math.hypot(dx,dy);
    thread.stitch(7,2,(t,s)=>{
      const bulge=.04+Math.sin(t*Math.PI)**.84;
      return surface(a0+dx*t-s*dy*k*bulge,t0+dy*t+s*dx*k*bulge,.149+.004*bulge+.005*bulge*(1-s*s));
    },(t,s)=>new THREE.Color(tint).multiplyScalar(1.04+.29*s-.13*t),front);
 };
 leaf(-.858,1.20,-1.03,.908,.077,'#efbe56');
 leaf(-.846,1.197,-.60,1.033,.082,'#f8e6ae');
 leaf(-.826,1.175,-.91,1.34,.045,'#64a888');
 thread.finish(model,1.652);
}

// 元のケープのひだに沿わせる。刺繍は光源を追加せず、縁取りの金と生成りを使う。
export function guideSeam(gear,oy){
 const cloth=gear.children[0]?.geometry?.attributes?.position;
 if(!cloth||cloth.count!==56*18)return;
 const thread=needle();
 const front=()=>new THREE.Vector3(0,.4,-1);
 const seam=(sign,high,color)=>{
    thread.stitch(11,2,(t,s)=>{
      const index=28+sign*(.32+t*10.68);
      const i=Math.floor(index),mix=index-i;
      const dy=.45+1.65*ease(t)+high+s*.088-.56*(1-ease(t/.265));
      const j=13+Math.floor(dy),u=dy-Math.floor(dy);
      const read=coord=>{
        const pos=r=>cloth[coord](r*56+i)*(1-mix)+cloth[coord](r*56+i+1)*mix;
        return (1-u)*pos(j)+u*pos(j+1);
      };
      return [read('getX')*1.011,read('getY')+.002,read('getZ')*1.011];
    },(t,s)=>new THREE.Color(color).multiplyScalar(1.02-.13*s-.10*t),front);
 };
 for(const sign of [-1,1]){
   seam(sign,0,'#eac57f');
   seam(sign,.25,'#feefcb');
 }
 thread.finish(gear,oy);
}
