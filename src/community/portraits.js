import { motionPreference } from "../ui/motion.js";
import * as THREE from "three";
import {makePerson} from "../characters/models.js";
import {disposeModel} from "../characters/model-resources.js";
import {cleanStyle} from "./activity.js";

export function face(style) {
  return '<span class="ol-face"><canvas width="112" height="112" data-look="'+cleanStyle(style)+'" aria-hidden="true"></canvas></span>';
}

// 一覧の顔写真は同じ着替えごとに1枚。集合風景は最大4人を1回の描画にまとめる。
// 散歩と同じ描画装置を使い、アバターごとに新しいWebGLコンテキストを作らない。
export function createPortraits(renderer, root) {
  const scene=new THREE.Scene(), sun=new THREE.DirectionalLight("#fff4dd",2.25);
  sun.position.set(3,6,5);
  scene.add(sun,new THREE.HemisphereLight("#fffcfa","#dccaa4",1.85));
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,20);
  const cache=new Map(), reduced=motionPreference;
  const color=new THREE.Color(), outputs=new Map();
  let podium,started;
  let frame, pending=[], cast=[], stage, last=0, signature="", ready=new Set();
  function draw(canvas, width, height, y, span) {
    const aspect=width/height;
    const buffer=outputs.get(width) || {
      target:new THREE.WebGLRenderTarget(width,height,{colorSpace:THREE.SRGBColorSpace}),
      image:new ImageData(width,height)
    };
    outputs.set(width,buffer);
    camera.position.set(0,y,5);
    camera.top=span/2;camera.bottom=-span/2; // 画素は下から並ぶので、表示時に上下を戻す。
    camera.left=-span*aspect/2;camera.right=span*aspect/2;
    camera.updateProjectionMatrix();
    const prev=renderer.getRenderTarget(), alpha=renderer.getClearAlpha();
    renderer.getClearColor(color);
    try {
      renderer.setRenderTarget(buffer.target);
      renderer.setClearColor(0,0);
      renderer.render(scene,camera);
      renderer.readRenderTargetPixels(buffer.target,0,0,width,height,new Uint8Array(buffer.image.data.buffer));
    } finally {
      renderer.setRenderTarget(prev);
      renderer.setClearColor(color,alpha);
    }
    canvas.getContext("2d").putImageData(buffer.image,0,0);
  }
  function portrait(key) {
    const [style,pose]=key.split(":");
    const model=makePerson(style), result=document.createElement("canvas");
    const full=pose!==undefined;
    result.width=result.height=full?280:112;
    model.rotation.y=Math.PI+(full?[.30,-.32,.04][+pose]:.26);
    if(full && +pose>0) {
      const time=performance.now()/1000;
      model.userData.playGesture(+pose===1?"wave":"joy",time-.38);
      model.userData.animate(0,0);
    }
    scene.add(model);
    try{if(full)draw(result,280,280,1.20,1.68);else draw(result,112,112,1.64,.86);}
    finally{scene.remove(model);disposeModel(model);}
    if(cache.size>=64)cache.delete(cache.keys().next().value);
    cache.set(key,result);
    return result;
  }
  function release(){
    if(podium)disposeModel(podium);
    podium=null;
    cast.forEach(disposeModel);
    cast=[];signature="";
  }
  function animate(now) {
    frame=null;
    if(root.hidden || root.classList.contains("closing"))return stop();
    if(pending.length){
      const [style,slots]=pending.shift();
      const picture=cache.get(style)||portrait(style);
      for(const c of slots)c.getContext("2d").drawImage(picture,0,0);
    }
    const moving=stage && !reduced.matches && (!podium||now-started<2900);
    if(stage && (!last || (moving && now-last>=(podium?55:90))) && stage.getBoundingClientRect().bottom>root.getBoundingClientRect().top) {
      last=now;
      cast.forEach(model=>{if(!reduced.matches)model.userData.animate(0,0);scene.add(model);});
      if(podium)scene.add(podium);
      try{draw(stage,stage.width,stage.height,podium?1.62:1.53,podium?3.4:1.06);}
      finally{if(podium)scene.remove(podium);cast.forEach(model=>scene.remove(model));}
    }
    if(pending.length || moving)frame=requestAnimationFrame(animate);
  }
  function refresh(){
    cancelAnimationFrame(frame);
    const groups=new Map();
    for(const c of root.querySelectorAll("canvas[data-look]")){
      const key=c.dataset.look;
      if(cache.has(key))c.getContext("2d").drawImage(cache.get(key),0,0);
      else {
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(c);
      }
    }
    pending=[...groups];last=0;
    stage=root.querySelector("[data-cast]");
    if(!stage)ready.clear();
    const ranks=stage?.dataset.podium;
    const key=stage?stage.dataset.cast+":"+(ranks||""):"";
    if(key!==signature){
      release();signature=key;
      if(stage) {
        const styles=stage.dataset.cast.split(",").slice(0,4);
        if(ranks){podium=new THREE.Group();started=performance.now();}
        cast=styles.map((style,i)=>{
          const actor=makePerson(style);
          actor.position.x=(i-(styles.length-1)/2)*.69;
          actor.rotation.y=Math.PI+(i%2?-.22:.24);
          if(podium){
            const rank=Number(ranks.split(",")[i]),height=[0,.78,.5,.32][rank]||.32;
            const plinth=new THREE.Mesh(new THREE.CylinderGeometry(.93,.99,height,32),new THREE.MeshStandardMaterial({color:["","#dfad4b","#9bbacf","#ce8d62"][rank]||"#ce8d62"}));
            plinth.position.set((i-(styles.length-1)/2)*2.32,height/2,0);
            podium.add(plinth);
            actor.position.set(plinth.position.x,height,0);
            actor.rotation.y=Math.PI+plinth.position.x*.09;
            if(!reduced.matches)actor.userData.playGesture(rank===1?"joy":"wave",started/1000+i*.09);
          }
          return actor;
        });
      }
    }
    if(stage){
      const ids=stage.dataset.ready?.split(",")||[];
      ids.forEach((id,i)=>{if(id && !ready.has(id) && !reduced.matches)cast[i]?.userData.playGesture("wave");});
      ready=new Set(ids);
    }
    if(stage || pending.length)frame=requestAnimationFrame(animate);
  }
  function stop(){
    cancelAnimationFrame(frame);pending=[];stage=null;release();ready.clear();
    for(const {target} of outputs.values())target.dispose();
    outputs.clear();
  }
  return {refresh,stop};
}
