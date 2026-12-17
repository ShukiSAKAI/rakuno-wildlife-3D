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
    if(stage && (!last || (!reduced.matches && now-last>=90)) && stage.getBoundingClientRect().bottom>root.getBoundingClientRect().top) {
      last=now;
      cast.forEach(model=>{if(!reduced.matches)model.userData.animate(0,0);scene.add(model);});
      try{draw(stage,stage.width,stage.height,1.53,1.06);}
      finally{cast.forEach(model=>scene.remove(model));}
    }
    if(pending.length || stage && !reduced.matches)frame=requestAnimationFrame(animate);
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
    const key=stage?.dataset.cast||"";
    if(key!==signature){
      release();signature=key;
      if(stage) {
        const styles=key.split(",").slice(0,4);
        cast=styles.map((style,i)=>{
          const actor=makePerson(style);
          actor.position.x=(i-(styles.length-1)/2)*.69;
          actor.rotation.y=Math.PI+(i%2?-.22:.24);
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
