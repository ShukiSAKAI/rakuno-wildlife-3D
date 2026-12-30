import * as THREE from 'three';
import {gust,leaves,addGroundSeason} from './gust.js';
import {powderVertex,powderFragment} from './powder.js';
import {addSnowpack} from './snowpack.js';
const clip=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const mod=(x,n)=>(x%n+n)%n;
const mix=(a,b,t)=>a+(b-a)*t;
const settings={
  low:[3300,840,26],mid:[5100,1250,38],high:[7600,1850,56],
};
const maxCount=[10000,2500,80];
const volume=38;
const shader=`
 uniform vec3 fieldWind;
 uniform vec2 fieldDrift;
 uniform vec4 skyLayer;
 uniform vec4 lamp;
 uniform vec2 density;
 attribute float phase;
 varying vec3 tint;
 varying float opacity;
 varying vec2 slope;
 void main(){
  float clock=skyLayer.x;
  vec3 pos=position;
  #ifdef RAIN
   pos.xz+=fieldDrift*.54;
   pos.y-=clock*17.;
  #else
   pos.xz+=fieldDrift+vec2(sin(phase*18.+clock*.83),cos(phase*19.+clock*.72))*.58;
   pos.y-=clock*(1.25+phase*.8);
  #endif
  vec3 span=vec3(38.,21.,38.);
  pos=mod(pos-cameraPosition+span*.5,span)-span*.5+cameraPosition;
  vec2 axis=fieldWind.xy;
  #ifdef RAIN
   float evenPoint=mod(float(gl_VertexID),2.);
   pos+=vec3(axis.x*fieldWind.z*.20,-.53,axis.y*fieldWind.z*.20)*evenPoint;
  #endif
  vec4 view=viewMatrix*vec4(pos,1.);
  float farFade=1.-smoothstep(12.,18.5,-view.z);
  float nearFade=smoothstep(skyLayer.y,skyLayer.y+2.5,-view.z);
  float street=1.-smoothstep(.6,6.,distance(pos,lamp.xyz));
  vec3 nightTint=mix(vec3(.44,.52,.71),vec3(1.,.80,.53),street*lamp.w);
  tint=mix(vec3(.91,.945,1.),nightTint,skyLayer.w);
  opacity=farFade*nearFade*density.x*(.7+.3*phase);
  #ifndef RAIN
   vec3 streak=mat3(viewMatrix)*vec3(axis.x*fieldWind.z,-.35,axis.y*fieldWind.z);
   slope=normalize(streak.xy+vec2(0.,-.001));
   gl_PointSize=clamp((.043+.066*phase)*skyLayer.z/max(1.,-view.z),2.6,8.8);
  #endif
  gl_Position=projectionMatrix*view;
 }
`;
const color=`
 varying vec3 tint;
 varying float opacity;
 varying vec2 slope;
 uniform vec2 density;
 void main(){
  float alpha=opacity;
  #ifndef RAIN
   vec2 coord=vec2(gl_PointCoord.x,1.-gl_PointCoord.y)-.5;
   vec2 q=vec2(dot(coord,slope),dot(coord,vec2(-slope.y,slope.x)));
   q.y*=1.+density.y*1.55;
   alpha*=1.-smoothstep(.16,.5,length(q));
  #endif
  if(alpha<.008)discard;
  gl_FragColor=vec4(tint,alpha);
  #include <colorspace_fragment>
 }
`;
function skyParticles(random,rain,shared){
 const n=maxCount[rain?1:0],stride=rain?2:1;
 const positions=new Float32Array(n*3*stride),phases=new Float32Array(n*stride);
 for(let i=0;i<n;++i){
   const x=random()*volume,y=random()*21,z=random()*volume,f=random();
   for(let j=0;j<stride;++j){
     positions.set([x,y,z],(i*stride+j)*3);phases[i*stride+j]=f;
   }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geo.setAttribute('phase',new THREE.BufferAttribute(phases,1));
 const mat=new THREE.ShaderMaterial({defines:rain?{RAIN:1}:{},uniforms:{...shared,density:{value:new THREE.Vector2()}},
   vertexShader:shader,fragmentShader:color,depthWrite:false,transparent:true,toneMapped:false});
 const object=rain?new THREE.LineSegments(geo,mat):new THREE.Points(geo,mat);
 object.name=rain?'風に流れる雨':'風に流れる雪';
 object.frustumCulled=false;object.renderOrder=3;object.visible=false;
 function set(n,alpha,w){
   geo.setDrawRange(0,n*stride);
   mat.uniforms.density.value.set(alpha,w);
   object.visible=n>0&&alpha>.01;
 }
 return {object,set};
}
// 吹雪は雪の粒の数より、頭上の重い雲から白くかすむ地平までのつながりを手掛かりにする。
// 空の元の絵を使う。既存の空と水面の色は毎フレーム env.update が先に戻す。
function stormCanopy(scene,env){
 const u=env.skyLight;
 const sheet=u.uSnowVeil;
 const highDay=new THREE.Color('#69747a'),highNight=new THREE.Color('#151f2f');
 const horizonDay=new THREE.Color('#d6dcdd'),horizonNight=new THREE.Color('#42516b');
 const top=new THREE.Color(),bottom=new THREE.Color();
 return function tint(storm,reducedFog,dx,dz){
   const weight=clip(storm*1.12);
   sheet.value.set(weight,dx*.0001376,dz*.000272);
   if(weight<.002)return;
   top.copy(highDay).lerp(highNight,env.night);
   bottom.copy(horizonDay).lerp(horizonNight,env.night);
   if(reducedFog)top.lerp(bottom,.3);
   u.uHorizon.value.lerp(bottom,weight);
   u.uZenith.value.lerp(top,weight);
   u.uSun.value*=1-weight;
   u.uDusk.value*=1-weight;
   u.uMoon.value.w*=1-weight;
   u.uOvercast.value=mix(u.uOvercast.value,1,weight);
   scene.fog.color.copy(u.uHorizon.value);
   scene.background.copy(u.uHorizon.value);
 };
}
export function createStorm(api){
 const {scene,camera,renderer,lamps,heightAt,insideBuilding,underLeaves,groundMesh,env,touch}=api;
 let seed=8612;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const drift=new THREE.Vector2(),skyLayer=new THREE.Vector4(),lamp=new THREE.Vector4();
 const shared={fieldWind:gust,fieldDrift:{value:drift},skyLayer:{value:skyLayer},lamp:{value:lamp}};
 const snow=skyParticles(random,false,shared),rain=skyParticles(random,true,shared),dust=powder(random,heightAt,shared);
 const tint=stormCanopy(scene,env);
 scene.add(snow.object,rain.object,dust.object);addGroundSeason(groundMesh.material);
 const updateSnowpack=addSnowpack(api);
 let elapsed=0,storm=0,flake=0,drop=0,haze=0,wind=0,theta=null,exposed=1,cover='open',nextSample=0;
 let lastDraw=performance.now();
 const summary={cover:'open'};
 function draw(dt,s,graphics,still,settle=false){
   const {position:eye}=camera;
   const reduced=still;
   const now=performance.now();
   // 本体の移動は1回0.05秒が上限。空の色だけ、重い画面でも数秒で目標に近づける。
   const skyDt=dt>0?clip((now-lastDraw)/1000,dt,.28):0;
   lastDraw=now;
   const fast=settle?1:1-Math.exp(-skyDt*2.05);
   const weather=s.match?'clear':s.sky;
   const safety=s.clearView||reduced;
   const value=s.strength;
   flake=mix(flake,value*(['snow','blizzard'].includes(weather)?1:weather==='sleet'?.46:0),fast);
   drop=mix(drop,value*(weather==='rain'?1:weather==='sleet'?.57:0),fast);
   storm=mix(storm,weather==='blizzard'?value:0,fast);
   haze=mix(haze,weather==='fog'?value:0,fast);
   // 気象の変化はゆっくり。季節の切り替えだけは新しい地面と同時に雪を止める。
   if (s.season!=='winter') flake=storm=0;
   const direction=s.heading*Math.PI/180;
   if(theta===null||settle)theta=direction;
   else theta+=Math.atan2(Math.sin(direction-theta),Math.cos(direction-theta))*fast;
   const x=Math.sin(theta),z=-Math.cos(theta);
   if(settle||nextSample<=0){
     const roof=insideBuilding(eye.x-x*8,eye.z-z*8)||insideBuilding(eye.x-x*16,eye.z-z*16);
     const trees=underLeaves(eye.x,eye.z)&&underLeaves(eye.x-x*3,eye.z-z*3);
     cover=roof?'wall':trees?'trees':'open';nextSample=.32;
     let best=22**2;
     lamp.w=0;
     for(const [a,b] of lamps.spots){
       const d=(a-eye.x)**2+(b-eye.z)**2;
       if(d<best){best=d;lamp.set(a,heightAt(a,b)+4,b,1)}
     }
   }
   nextSample-=dt;
   exposed=mix(exposed,cover==='wall'?.54:cover==='trees'?.66:1,fast);
   wind=mix(wind,s.wind*exposed,fast);
   const wave=1+.17*Math.sin(elapsed*.77)+.11*Math.cos(elapsed*1.38);
   const v=wind*(reduced?0:wave);
   gust.value.set(x,z,v);
   leaves.value.set(s.leaf,s.rust,s.snow);
   updateSnowpack(s,storm,x,z);
   if(!reduced&&!settle){
     elapsed+=dt;
     drift.x+=x*dt*v*11.6;
     drift.y+=z*dt*v*11.6;
   }
   const count=graphics.settings?.target60 || graphics.scale<=65 ? settings.low : settings[graphics.level]||settings.mid;
   const density=(touch?.8:1)*(safety?.56:1);
   const ns=Math.round(Math.min(maxCount[0],count[0]*density*flake*(.75+storm*.55)));
   const nr=Math.round(Math.min(maxCount[1],count[1]*density*drop));
   const nd=reduced?0:Math.round(Math.min(maxCount[2],count[2]*density*storm*wind));
   const size=renderer.domElement.height*(.75+(safety?.14:.64)*storm);
   skyLayer.set(elapsed,safety?5.8:1.38,size,env.night);
   snow.set(ns,safety?.45:.84,v);rain.set(nr,safety?.21:.46,v);dust.set(nd,(safety?.15:.48)*v,eye);
   const fog=scene.fog;
   tint(storm,safety,drift.x,drift.y);
   // 風が強まったときも視界を急に遮らない。
   if(storm>.001){
     const w=reduced?1:wave;
     const thick=clip(storm*(safety?.58:1));
     fog.near=mix(fog.near,6,thick);
     fog.far=mix(fog.far,clip(48-35*(w-1),36,62),thick);
   }
   if(haze>.001){
     fog.near=mix(fog.near,38-(safety?16:32)*haze,clip(haze*8));
     fog.far=mix(fog.far,345-(safety?156:256)*haze,clip(haze*8));
   }
   summary.cover=cover;
 }
 return {draw,summary};
}
// 視線を遮る板にせず、地表に沿って雪煙の細い帯を送る。光を重ねても白飛びしないようにする。
function powder(random,heightAt,shared){
 const n=maxCount[2],seeds=[];
 const geo=new THREE.BufferGeometry(),pos=new THREE.BufferAttribute(new Float32Array(n*12),3).setUsage(THREE.DynamicDrawUsage);
 const uv=new Float32Array(n*8),index=[];
 for(let i=0;i<n;++i){
   const j=i*4;
   index.push(j,j+1,j+2,j,j+2,j+3);
   uv.set([0,0,1,0,1,1,0,1],i*8);
   seeds.push([random()*30,random()*30,random(),random()]);
 }
 geo.setAttribute('position',pos);geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));geo.setIndex(index);
 const power={value:0};
 const mat=new THREE.ShaderMaterial({
  uniforms:{...shared,power},transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,
  vertexShader:powderVertex,fragmentShader:powderFragment,
 });
 mat.forceSinglePass=true;
 const object=new THREE.Mesh(geo,mat);
 object.name='路面の雪煙';object.frustumCulled=false;object.renderOrder=2;object.visible=false;
 function set(count,alpha,camera) {
   object.visible=alpha>.01&&count>0&&camera.y-heightAt(camera.x,camera.z)<12;
   if(!object.visible)return;
   power.value=alpha;
   const {x:wx,y:wz}=gust.value,{x:dx,y:dz}=shared.fieldDrift.value,t=shared.skyLayer.value.x;
   for(let i=0;i<count;++i){
     const [a,b,c,d]=seeds[i],rate=.57+c*.3;
     const x=mod(a+dx*rate-camera.x+12,24)-12+camera.x;
     const z=mod(b+dz*rate-camera.z+12,24)-12+camera.z;
     const len=1.65+1.53*c;
     const ax=x-len*wx,az=z-len*wz,bx=x+len*wx,bz=z+len*wz;
     const low=heightAt(ax,az)+.02,high=heightAt(bx,bz)+.035;
     const rise=(.28+.72*d)*(.82+.18*Math.sin(8*d+t*1.4));
     pos.setXYZ(4*i,ax,low,az);pos.setXYZ(4*i+1,bx,high,bz);
     pos.setXYZ(4*i+2,bx-wz*.46,high+rise*1.37,bz+wx*.46);
     pos.setXYZ(4*i+3,ax-wz*.33,low+rise*.45,az+wx*.33);
   }
   geo.setDrawRange(0,count*6);pos.needsUpdate=true;
 }
 return {object,set};
}
