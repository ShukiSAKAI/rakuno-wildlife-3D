import * as THREE from "three";
import { makePerson } from "./models.js";
import { disposeModel } from "./model-resources.js";

// 散歩の描画装置から1枚だけ取り出す。顔写真と全身で同じ処理を使う。
export function paperCamera(renderer, scene, samples=0) {
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,20);
  const color=new THREE.Color(), outputs=new Map();
  function output(width,height) {
    const key=width+"x"+height;
    const buffer=outputs.get(key) || {
      target:new THREE.WebGLRenderTarget(width,height,{samples,colorSpace:THREE.SRGBColorSpace}),
      image:new ImageData(width,height)
    };
    outputs.set(key,buffer);
    return buffer;
  }
  // 先に顔写真用の光と色で描画の準備を始め、待つ間は散歩に描画先を戻す。
  function prepare(model,width,height) {
    const prev=renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(output(width,height).target);
      return renderer.compileAsync(model,camera,scene);
    } finally { renderer.setRenderTarget(prev); }
  }
  function draw(canvas, width, height, y, span, x=0) {
    const aspect=width/height;
    const buffer=output(width,height);
    camera.position.set(x,y,5);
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
  function release(){
    for(const {target} of outputs.values())target.dispose();
    outputs.clear();
  }
  return {draw,prepare,release};
}

export function makeStills(renderer, width=336, height=480) {
  const scene=new THREE.Scene(),sun=new THREE.DirectionalLight(0xfff9e5,1.84),rim=new THREE.DirectionalLight(0xfffff4,.8);
  sun.position.set(3.4,4.8,3.7);
  rim.position.set(-1,2,-2.4);
  scene.add(sun,rim,new THREE.HemisphereLight(0xfffef8,0xc8ba9a,2));
  const lens=paperCamera(renderer,scene,4),cache=new Map();
  const canvas=()=>Object.assign(document.createElement("canvas"),{width,height});
  const raw=canvas();
  function take(code,angle=0,crop=null) {
    const key=code+":"+angle+":"+(crop||"");
    if(cache.has(key))return cache.get(key);
    const actor=makePerson(code);
    scene.add(actor);
    try {
      actor.rotation.y=Math.PI+[-.12,Math.PI/2,Math.PI+.08,-Math.PI/2][angle];
      actor.userData.animate(0,0,0,{still:true},{amp:0,breath:0,lookX:0,lookY:0,jump:0,landing:0});
      actor.userData.rig.setFace("normal");
      if(crop)lens.draw(raw,width,height,crop[1],crop[2],crop[0]);
      else {
        const {min,max}=new THREE.Box3().setFromObject(actor);
        const h=Math.max(2.22,max.y+.14,(Math.max(-min.x,max.x)+.04)*2*height/width);
        lens.draw(raw,width,height,h*.5-.10,h);
      }
    } finally {
      scene.remove(actor);
      disposeModel(actor);
    }
    const shot=canvas(),ctx=shot.getContext("2d");
    ctx.translate(0,height);
    ctx.scale(1,-1);
    ctx.drawImage(raw,0,0);
    if(cache.size>=8)cache.delete(cache.keys().next().value);
    cache.set(key,shot);
    return shot;
  }
  return { take, release(){lens.release();cache.clear();} };
}
