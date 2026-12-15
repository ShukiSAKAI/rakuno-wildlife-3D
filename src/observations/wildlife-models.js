import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { disposeModel } from "../characters/model-resources.js";

// 同じ種類の形と色を共有し、姿勢だけを一羽ずつ変える。近くの種類から読み込む。
const cached = new Map();
const retryAfter = new Map();
const loader = new GLTFLoader();
const plumage = new THREE.MeshLambertMaterial({vertexColors:true});
let loading = 0;

function request(id) {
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
        mesh.material = map ? new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide}) : plumage;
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
  let open,prev;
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
      const strokes=Math.max(0,Math.cos(t*2.2+seed))**2;
      const lift=.08+.39*strokes*Math.sin(27*t+seed);
      for(const {side,hinge} of joints) hinge.rotation.z=side*lift;
      tail.rotation.x=.049*Math.sin(time*1.75);
      return;
    }
    const wingbeat=Math.sin(t*(root.name==="crow"?21:39)+seed);
    for(const {wing,hinge,side} of joints){
      wing.rotation.set(0,side*1.33*open,side*1.35*open,"YZX");
      wing.scale.z=1+open*.46;
      hinge.rotation.z=side*open*(.06+.84*wingbeat);
    }
    if(feet) feet.visible=open<.5;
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
  let started=false;
  wrapper.userData.animate=fallback.userData.animate;
  wrapper.userData.detail = distance => {
    if (started || (move==="soar" && distance>165 && !cached.has(asset))) return;
    const pending=request(asset);
    if (!pending) return;
    started=true;
    pending.then(source=>{
      if(!source) { started=false; return; }
      const model=source.clone();
      model.scale.setScalar(scale);
      wrapper.userData.animate=articulate(model,move,seed);
      // シオリさんの回想は、散歩とは別の描画レイヤー。
      model.traverse(obj=>{obj.layers.mask=wrapper.layers.mask;});
      wrapper.remove(fallback);
      disposeModel(fallback);
      fallback=null;
      wrapper.add(model);
    });
  };
  return wrapper;
}
