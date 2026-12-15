import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { animalCoat } from "../characters/animal-coat.js";
import { disposeModel, sharedPart } from "../characters/model-resources.js";
import { rigLegs } from "../characters/companion-rig.js";
import { mammalMotion } from "./wildlife-motion.js";

// 同じ種類の形と色を共有し、姿勢だけを個体ごとに変える。
const cached = new Map();
const retryAfter = new Map();
const loader = new GLTFLoader();
const plumage = sharedPart(new THREE.MeshLambertMaterial({vertexColors:true}));
const brushed = new WeakSet();
let loading = 0;

// 毛と羽の流れを各部のローカル座標に一度だけ描く。姿勢を変えても模様が滑らず、
// 冬毛も含めて同じ種類の個体間で頂点を共有できる。区画は companion_fibres.py と共通。
function coatPart(mesh, id, move) {
  const mammal = move==="walk";
  const part = mesh.name.slice(id.length).replace(/^Winter/, "");
  const head = mammal && part==="Head";
  const leg = mammal && /^[FB][LR]$/.test(part);
  const tail = mammal && part==="Tail" && id!=="yachinezumi";
  const wing = part==="WingL" || part==="WingR";
  if (move==="flutter" || !(leg || head || tail || wing || part==="Body")) return false;

  const g = mesh.geometry, p = g.getAttribute("position");
  // 最初から独自の絵がある部品は上書きしない。
  if (g.hasAttribute("uv")) return brushed.has(g);
  if (!g.boundingBox) g.computeBoundingBox();
  const {min,max} = g.boundingBox;
  const width=max.x-min.x || 1, height=max.y-min.y || 1, depth=max.z-min.z || 1;
  const short = leg || head || id==="yachinezumi";
  const left = mammal && !short ? 384 : 0, top = mammal ? 0 : 384;
  const uv = new THREE.BufferAttribute(new Uint16Array(p.count*2), 2, true);
  const unit = value => THREE.MathUtils.clamp(value,0,1);
  for (let i=0; i<p.count; i++) {
    const x=(p.getX(i)-min.x)/width;
    const y=(p.getY(i)-min.y)/height;
    const z=(p.getZ(i)-min.z)/depth;
    let u=.78*(1-y)+.22*Math.abs(2*x-1), v=z;
    if (head) {
      u=.52*(1-y)+.48*Math.abs(2*x-1);
      v=.87*z+.13*(1-y);
    } else if (leg) {
      u=.55*z+.45*x;
      v=1-y;
    } else if (tail && id==="squirrel") {
      // 背中へ反る尾は弧に沿って毛先までなぞる。
      const dy=y-.43, dz=z-.23;
      u=.75*(Math.hypot(dy,dz)-.15)+.35*x;
      v=(Math.atan2(dy,dz)+2.26)/4.6;
    } else if (tail) {
      const drop = id==="yukiusagi" ? 0 : id==="tanuki" ? .72*z : .82*THREE.MathUtils.smoothstep(z,0,.76);
      const center = id==="yukiusagi" ? .5 : .88-drop+.16*THREE.MathUtils.smoothstep(z,.85,1);
      u=.5+.8*(center-y)+.41*(x-.5);
    } else if (wing && move==="soar") {
      u=z;
      v=mesh.name.endsWith("L")?1-x:x;
    } else if (move==="perch" || (!wing && (move==="hop" || move==="swim"))) {
      u=wing ? .45*x+.55*z : .5*x+.5*z;
      v=move==="swim" ? .52*(1-y)+.48*z : .85*(1-y)+.15*z;
    } else if (mammal) {
      v=.8*z+.2*(1-y);
      u-=.13*z;
    }
    uv.setXY(i,(left+6+372*unit(u))/768,(top+6+372*unit(v))/768);
  }
  g.setAttribute("uv",uv);
  brushed.add(g);
  return true;
}

function request(id,move) {
  if (!cached.has(id)) {
    if (loading >= 2 || performance.now() < (retryAfter.get(id) || 0)) return;
    retryAfter.delete(id);
    loading++;
    const url = new URL("../../assets/models/wildlife/"+id+".glb",import.meta.url);
    const task = loader.loadAsync(url.href).then(({scene}) => {
      const root = scene.getObjectByName(id);
      if (!root) throw Error(id);
      root.traverse(mesh => {
        if (!mesh.isMesh) return;
        const {map} = mesh.material;
        sharedPart(mesh.geometry);
        if (map) mesh.material = sharedPart(new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide}));
        else mesh.material = coatPart(mesh,id,move) ? animalCoat() : plumage;
      });
      return root;
    }).catch(() => {
      cached.delete(id);
      retryAfter.set(id,performance.now()+30000);
      return null;
    }).finally(()=>{loading--;});
    cached.set(id,task);
  }
  return cached.get(id);
}

// 畳んだ翼の向きと、翼を広げたときの長さ。フクロウは肩が高く、風切羽が足元まで届く。
const folded = {
  ezofukuro:[.56,1.21,17], shimafukuro:[.56,1.70,13], tsugumi:[1.17,1.53,32],
};
function articulate(root,move,seed) {
  const insect = move==="flutter", water = move==="swim", soaring = move==="soar";
  const find = key => root.children.find(c=>c.name.endsWith(key));
  const head=find("Head"), tail=find("Tail"), feet=find("Feet");
  const joints=[-1,1].map(side=>{
    const wing = find(side<0?"WingL":"WingR");
    // 脇に畳んだ小鳥の翼は、肩から開いた上で羽ばたかせる。
    const hinge = new THREE.Group();
    hinge.position.copy(wing.position);
    wing.position.set(0,0,0);
    hinge.add(wing);
    root.add(hinge);
    return {wing,hinge,side};
  });
  const owl=move==="perch", thrush=root.name==="tsugumi", gull=root.name==="kamome";
  const legs=thrush ? [find("LegL"),find("LegR")] : [];
  const wingShape=folded[root.name];
  let open,prev,run=0;
  return (phase,amp,t,flying,perched) => {
    const dt=prev==null ? 1 : THREE.MathUtils.clamp(t-prev,0,.15);
    prev=t;
    const target=flying?1:0;
    open=THREE.MathUtils.damp(open??target,target,22,dt);
    const time = t+seed;
    const glance = Math.max(0,Math.cos(time*1.94))**4;
    if(insect){
      const beat = .58+.65*Math.sin(phase)+.095*Math.sin(phase*2);
      for (const {side,hinge} of joints) hinge.rotation.z=side*beat;
      root.rotation.x=.14+.08*Math.cos(phase-.4);
      return;
    }
    head.rotation.y = (water ? .44 : .65)*(1-open)*Math.sin(time*1.56);
    head.rotation.z = (perched ? .36 : .15)*glance*(1-open);
    head.rotation.x = -.115*glance*(1-open);
    if(water){
      tail.rotation.x=.05*Math.sin(time*3);
      root.rotation.x=.029*Math.sin(time*2.8);
      return;
    }
    if(soaring) {
      const strokes=Math.max(0,Math.cos(t*(gull?1.15:2.2)+seed))**2;
      const lift=.08+(gull?.54:.39)*strokes*Math.sin((gull?17:27)*t+seed);
      for(const {side,hinge} of joints) hinge.rotation.z=side*lift;
      tail.rotation.x=.049*Math.sin(time*1.75);
      return;
    }
    const wingbeat=Math.sin(t*(wingShape?.[2]??(root.name==="crow"?21:39))+seed);
    for(const {wing,hinge,side} of joints){
      wing.rotation.set(0,side*(wingShape?.[0]??1.33)*open,side*(wingShape?Math.PI/2:1.35)*open,"YZX");
      wing.scale.z=1+open*((wingShape?.[1]??1.46)-1);
      if(wingShape) wing.scale.y=wing.scale.z;
      // 止まり木から前傾しても、両翼の前縁はほぼ水平に保つ。
      hinge.rotation.x=(owl ? .72 : thrush ? .23 : 0)*open;
      hinge.rotation.z=side*open*(.06+.84*wingbeat);
    }
    if(feet) feet.visible=open<.5;
    if(owl) {
      // 止まっている間は視線をしばらく固定してから、首だけで向きを変える。
      const scan=THREE.MathUtils.smootherstep(Math.sin(.96*time),-.21,.21)-.5;
      head.rotation.y=(1-open)*(1.38*scan+.105*Math.sin(1.63*time));
      head.rotation.z=.19*glance*(1-open);
      head.rotation.x=.58*open-(.095+.09*glance)*(1-open);
      root.rotation.x=-.85*open;
      tail.rotation.x=.16*open;
      return;
    }
    if(thrush) {
      // 地上を小走りに進んだあと、止まって胸を張る。
      run=THREE.MathUtils.damp(run,amp>.01&&!flying?1:0,18,dt);
      root.rotation.x=(.06-.27*run)*(1-open)-.38*open;
      root.position.y=run*.004*(1-Math.cos(phase*2))*(1-open);
      for (let i=0;i<legs.length;i++) {
        const leg=legs[i], step=phase+i*Math.PI;
        leg.visible=open<.5;
        leg.rotation.x=-root.rotation.x-.34*run*Math.sin(step);
        leg.position.y=.05+run*(.003+.011*Math.max(0,-Math.cos(step))-root.position.y);
      }
      head.rotation.x+=.15*run+.18*open;
      tail.rotation.x=.21*run-.1*open;
      return;
    }
    const step = amp>.01 ? Math.abs(Math.sin(phase))*(1-open) : 0;
    root.position.y = step*.022;
    root.rotation.x = -open*.26+.064*step;
    tail.rotation.x = .13*glance-.17*open;
  };
}

// 遠くの空を飛ぶ鳥は近づくまで簡略表示。一度読み込んだら、離れても輪郭を変えない。
export function fieldModel(type, fallback, seed=Math.random()*9) {
  const wrapper = new THREE.Group();
  wrapper.add(fallback);
  const {asset,move,scale=1}=type;
  let started=false,season="summer";
  wrapper.userData.animate=fallback.userData.animate;
  wrapper.userData.setSeason=value=>{
    season=value;
    fallback.userData.setSeason?.(value);
  };
  wrapper.userData.detail = distance => {
    if (started || (move==="soar" && distance>165 && !cached.has(asset))) return;
    const pending=request(asset,move);
    if (!pending) return;
    started=true;
    pending.then(source=>{
      if(!source) { started=false; return; }
      const model=source.clone();
      model.scale.setScalar(scale);
      if(move==="walk"){
        rigLegs(model,true);
        const motion=mammalMotion(model,seed);
        motion.setSeason(season);
        wrapper.userData.setSeason=motion.setSeason;
        wrapper.userData.animate=motion.animate;
      }else{
        delete wrapper.userData.setSeason;
        wrapper.userData.animate=articulate(model,move,seed);
      }
      // シオリさんの回想は、散歩とは別の描画レイヤー。
      model.traverse(obj=>{
        obj.layers.mask=wrapper.layers.mask;
        if (obj.isMesh && (move==="walk" || move==="perch")) obj.castShadow=true;
      });
      wrapper.remove(fallback);
      disposeModel(fallback);
      fallback=null;
      wrapper.add(model);
    });
  };
  return wrapper;
}
