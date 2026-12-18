// Blender で仕立てた形は使い回し、色だけを着る人に合わせる。部品は最後に関節別に縫い合わせる。
import * as THREE from "three";
import {patterns,later} from "./studio-patterns.js";
import {readPattern} from "./pattern-code.js";
import {sharedPart} from "./model-resources.js";
import {lambert} from "./parts.js";

const boxed=new Set(later);
let loading,failed=false,retries=0;
export function allPatterns(){return !boxed.size;}
export function needsPattern(key){return boxed.has(key);}
// 同じ部屋の人が一斉に現れても通信は一度だけ。失敗時の再試行は着替え画面で行う。
export function openTrunk(retry=false){
  if(allPatterns())return Promise.resolve(true);
  if(failed&&retry){loading=null;failed=false;retries++;}
  if(loading)return loading;
  const read=()=>{
    if(!retries)return import("./studio-trunk.js");
    const url=new URL("./studio-trunk.js",import.meta.url);
    url.search=new URL(import.meta.url).search;
    url.searchParams.set("attempt",retries);
    return import(url.href);
  };
  loading=read().then(extra=>{
    if(!later.every(key=>typeof extra.patterns[key]==="string"))throw Error("型紙がそろいませんでした");
    Object.assign(patterns,extra.patterns);
    boxed.clear();
    return true;
  }).catch(()=>{failed=true;return false;});
  return loading;
}

const cloth=new Map();
const woven=new Map();
const paper=new THREE.Color("#fffaea");
export const dye=(base,shade)=>{
  const z=new THREE.Color(base);
  return shade<1 ? z.multiplyScalar(shade):z.lerp(paper,Math.min(1,shade-1));
};
export function tint(top,bottom,shoe,skin,hair,trim="#b66a36",art="#974245",band="#356d66"){
  return [top,dye(top,.54),dye(top,1.27),trim,"#272e32","#f3e7ce","#785033","#edb85b",skin,bottom,shoe,hair,art,band,"#e0bf83","#fffbef"]
    .map(color=>color?.isColor ? color : new THREE.Color(color));
}
function shape(key,side){
  const token=key+(side===-1?"-":"");
  if(cloth.has(token))return cloth.get(token);
  const src=patterns[key];
  if(typeof src!=="string")throw Error("型紙がありません "+key);
  const {coords,faces,color,shade}=readPattern(src);
  const geo=new THREE.BufferGeometry();
  const xyz=new Float32Array(coords.length),value=new Float32Array(color.length);
  for(let i=0;i<color.length;i++){
    xyz[i*3]=side*coords[i*3]*.0001;
    xyz[i*3+1]=coords[i*3+1]*.0001;
    xyz[i*3+2]=coords[i*3+2]*.0001;
    value[i]=shade[i]/150;
  }
  const length=faces.length;
  if(side===-1)for(let i=0;i<length;i+=3){
    const a=faces[i];faces[i]=faces[i+1];faces[i+1]=a;
  }
  geo.setAttribute("position",new THREE.BufferAttribute(xyz,3));
  geo.setIndex(new THREE.BufferAttribute(faces,1));
  geo.computeVertexNormals();
  const entry={position:geo.attributes.position,normal:geo.attributes.normal,index:geo.index,color,value};
  cloth.set(token,entry);return entry;
}

// ひとつの部品。左右反転した場合も面が表を向き、肩や靴が裏返らない。
export function sew(joint,key,palette,side=1,weave=""){
  const {position,normal,index,color,value}=shape(key,side);
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",position);g.setAttribute("normal",normal);g.setIndex(index);
  const colors=new Float32Array(color.length*3);
  for(let i=0;i<color.length;i++) {
    const c=palette[color[i]],v=value[i];
    colors[i*3]=c.r*v;colors[i*3+1]=c.g*v;colors[i*3+2]=c.b*v;
  }
  g.setAttribute("color",new THREE.BufferAttribute(colors,3));
  const m=new THREE.Mesh(g,lambert("#ffffff",{vertexColors:true}));
  m.name=key;
  if(weave)m.userData.weave=weave;
  joint.add(m);return m;
}

// 64角の織り目。近くで布地が見え、遠くでは平均色になる。布以外は模様のない隅の一画素を読む。
export function fabricMap(type){
  if(woven.has(type))return woven.get(type);
  const raw=new Uint8Array(64*64*4);
  let grain=251;
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    grain=(Math.imul(grain,1664525)+1013904223)>>>0;
    const fibre=(grain>>>27)/31;
    const rib=(x%8<4?x%4:7-x%8);
    const amount=type==="knit" ? (Math.cos((y-rib*1.4)*Math.PI/4)+1)*28+(3-rib)*6 :
      type==="denim" ? ((x+y*2)%7<2?34:4)+fibre*27 :
      type==="wax" ? (x%16===0||y%16===0?26:0)+fibre*7 :
      type==="wool" ? fibre*58+(y%3===0?11:0):
      ((x+y)%4===0?17:1)+fibre*14;
    const v=(!x&&!y)?255:255-Math.round(amount);
    raw.set([v,v,v,255],(x+y*64)*4);
  }
  const t=sharedPart(new THREE.DataTexture(raw,64,64));
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.minFilter=THREE.LinearMipMapLinearFilter;t.magFilter=THREE.LinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;
  woven.set(type,t);
  return t;
}
