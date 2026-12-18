import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ICONS,iconsReady,monoMask } from "../ui/icons.js";
import { disposeModel } from "./model-resources.js";

const colors=["#28596c","#7a3e25","#3a624d","#6a4363","#594724","#30466b"];
function cloth({key,word,glyph,tone,bits}) {
  const c=document.createElement("canvas");
  c.width=256;c.height=208;
  const g=c.getContext("2d");
  const index=Array.from(String(key)).reduce((n,char)=>n+char.codePointAt(0),0);
  g.fillStyle=tone||colors[index%colors.length];
  g.strokeStyle="#f8edd4";g.lineWidth=8;
  g.beginPath();g.roundRect(5,5,246,198,35);g.fill();g.stroke();
  g.lineWidth=3;g.setLineDash([6,5]);g.strokeStyle="#f7d090";
  g.beginPath();g.roundRect(16,16,224,176,25);g.stroke();
  g.font="bold 34px system-ui, sans-serif";
  g.textAlign="center";g.fillStyle="#fff6dc";g.fillText(word,128,173,202);
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;
  function stitch(image){
    if(bits===undefined)g.drawImage(image,75,25,106,106);
    else{
      g.drawImage(image,84,19,88,88);
      for(let i=0;i<5;i++){
        g.fillStyle=(bits&(1<<i))?"#ffe4a3":"#ffffff55";
        g.beginPath();g.arc(84+i*22,120,7,0,2*Math.PI);g.fill();
      }
    }
    for(let y=14;y<195;y+=4){g.fillStyle="#36271934";g.fillRect(13,y,230,1);}
    texture.needsUpdate=true;
  }
  iconsReady.then(()=>{
    const mask=monoMask(glyph);
    if (mask){
      const patch=document.createElement("canvas");
      patch.width=patch.height=106;
      const ink=patch.getContext("2d");
      ink.drawImage(mask,0,0,106,106);
      ink.globalCompositeOperation="source-in";
      ink.fillStyle="#ffe8b5";ink.fillRect(0,0,106,106);
      stitch(patch);
      return;
    }
    const [w,h,svg]=ICONS[glyph]||ICONS.leaf;
    const image=new Image();
    image.onload=()=>stitch(image);
    image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="128" height="128" color="#ffe8b5">${svg}</svg>`);
  });
  return new THREE.MeshLambertMaterial({map:texture,alphaTest:.4});
}

function backpack(person,thread) {
  const holder=new THREE.Group();
  holder.name="walk-stitch";
  const daypack=person.userData.daypack;
  const tab=person.userData.stitchTab;
  if(!daypack&&!tab){
    const bag=new THREE.MeshLambertMaterial({color:0x975d36});
    const strap=new THREE.MeshLambertMaterial({color:0x79553a});
    const pouch=new THREE.Mesh(new RoundedBoxGeometry(.29,.233,.097,2,.033),bag);
    pouch.position.set(0,.26,.214);
    holder.add(pouch);
    for(const s of [-1,1]){
      const loop=new THREE.Mesh(new RoundedBoxGeometry(.031,.34,.035,1,.012),strap);
      loop.position.set(.122*s,.438,.164);
      loop.rotation.x=-.22;loop.rotation.z=-.18*s;holder.add(loop);
    }
  }
  const label=new THREE.Mesh(new THREE.PlaneGeometry(.177,.144),cloth(thread));
  if(tab){
    const [x,y,z,size,roll=0,tilt=0]=tab;
    label.position.set(x,y-.86,z);
    label.rotation.set(tilt,0,roll);
    label.scale.setScalar(size);
  }else label.position.set(0,daypack ? .391 : .263,daypack ? .314 : .265);
  holder.add(label);
  person.userData.rig.upper.add(holder);
  return holder;
}

// 鞍に沿う小さな布。相棒の種類を替えたときにだけ、各頂点で上面の高さを求める。
export function saddleCloth(pad,kind) {
  const divisions=10, stride=divisions+1, rear=kind==="deer" ? .485 : .53;
  const geo=pad.geometry,index=geo.index,position=geo.attributes.position;
  const positions=[],uv=[],faces=[];
  const ray=new THREE.Ray(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),hit=new THREE.Vector3();
  const vertex=(v,i)=>v.fromBufferAttribute(position,index?index.getX(i):i);
  for(let j=0;j<=divisions;j++) for(let i=0;i<=divisions;i++){
    const u=i/divisions,v=j/divisions,x=(u-.5)*.246,z=rear+(v-.5)*.2;
    ray.origin.set(x,1,z);
    let y=-Infinity;
    const count=index?.count??position.count;
    for(let t=0;t<count;t+=3) {
      if(ray.intersectTriangle(vertex(a,t),vertex(b,t+1),vertex(c,t+2),false,hit))y=Math.max(y,hit.y);
    }
    if(!Number.isFinite(y))return null;
    positions.push(x,y+.006,z);
    uv.push(u,1-v);
    const k=j*stride+i;
    if(i<divisions && j<divisions)faces.push(k,k+stride,k+1,k+1,k+stride,k+stride+1);
  }
  const patch=new THREE.BufferGeometry();
  patch.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  patch.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  patch.setIndex(faces);
  patch.computeVertexNormals();
  return patch;
}

function detach(object){
  if (!object)return;
  object.removeFromParent();
  disposeModel(object);
}

export function createStitching() {
  let lastPerson=null,lastMount=null,lastThread=null,bag=null,saddle=null;
  return {update(person,mount,thread){
    const loaded=mount?.userData.companion ? mount : null;
    if (lastPerson===person && lastMount===loaded && lastThread===thread)return;
    if (lastPerson!==person || lastThread!==thread){
      detach(bag);
      bag=thread && person?.userData.rig ? backpack(person,thread) : null;
    }
    detach(saddle);saddle=null;
    lastPerson=person;lastMount=loaded;lastThread=thread;
    if (!thread || !loaded)return;
    const kind=loaded.userData.companion, pad=loaded.getObjectByName(kind+"_pad");
    const geo=pad?.geometry && saddleCloth(pad,kind);
    if (geo) {
      saddle=new THREE.Mesh(geo,cloth(thread));saddle.name="saddle-stitch";
      pad.add(saddle);
    }
  }};
}
