// 服と同じ資料を使用。写真を更新する時にだけプレビュー環境で呼ぶ。
import * as T from "three";
import {makePerson,makeDog,makeShiori} from "../../src/characters/models.js";
import {paperCamera} from "../../src/characters/stills.js";
import {disposeModel} from "../../src/characters/model-resources.js";
import {fittings,residentLook} from "../../src/observations/people/wardrobe.js";
import {everyday} from "../../src/observations/people/everyday.js";
import {portraitIds,columns,rows} from "../../src/observations/people/photographs.js";

const canvas=(width,height)=>Object.assign(document.createElement("canvas"),{width,height});
export function photograph(renderer,people,season){
  const scene=new T.Scene(), lens=paperCamera(renderer,scene,4);
  const sun=new T.DirectionalLight(0xfff9e2,1.67),rim=new T.DirectionalLight(0xfff8e4,.8);
  sun.position.set(3.4,4.8,3.7);
  rim.position.set(-1,1,-3);
  scene.add(sun,rim,new T.HemisphereLight(0xfffcfa,0xddcab2,2.15));
  const w=176,h=200,sheet=canvas(columns*w,rows*h);
  const g=sheet.getContext("2d"), raw=canvas(w*2,h*2);
  g.translate(0,h);g.scale(1,-1);
  g.imageSmoothingQuality="high";
  const weather=season==="rain"?"rain":"clear";
  try{
    for(const [i,id] of portraitIds.entries()){
      const d=people.find(o=>o.id===id);
      const dog=d.kind==="dog";
      const actor=dog?makeDog(d.breed):id==="shiori"?makeShiori():makePerson(residentLook(d,season,weather));
      const habit=fittings[id]?.habit;
      scene.add(actor);
      try{
        if(!dog){
          actor.userData.animate(0,0,0,{still:true},{amp:0,breath:0,lookX:0,lookY:0,jump:0,landing:0});
          actor.userData.rig.setFace("normal");
          if(["photo","scope","note"].includes(habit))everyday(actor,habit,6,0);
          actor.rotation.y=Math.PI+.22;
          actor.userData.rig.head.rotation.y=-.12;
          actor.userData.rig.head.rotation.z=[.012,-.015,-.045,0,-.033][i%5];
          lens.draw(raw,w*2,h*2,1.431,1.30);
        }else{
          actor.rotation.y=Math.PI+.24;
          const short=d.breed==="corgi";
          lens.draw(raw,w*2,h*2,short?.315:.578,short?.576:.62,short?.089:.113);
        }
        g.drawImage(raw,i%columns*w+1,-Math.floor(i/columns)*h+1,w-2,h-2);
      }finally{
        scene.remove(actor);disposeModel(actor);
      }
    }
    return sheet.toDataURL("image/webp",.91);
  }finally{lens.release()}
}

// 練習が進んだときに出す顔。最初の散歩を描くときに、別の場面を描き直さない。
export function practicePortrait(renderer) {
  const scene=new T.Scene(),lens=paperCamera(renderer,scene,4),actor=makeShiori();
  const key=new T.DirectionalLight(0xfff0d8,2.15),rim=new T.DirectionalLight(0xfffaea,1.3);
  key.position.set(2,3,4);
  rim.position.set(-3,4,-2);
  scene.add(key,rim,new T.HemisphereLight(0xfffef8,0xdbdac2,1.8),actor);
  actor.rotation.y=Math.PI;
  actor.userData.rig.setFace("happy");
  actor.updateMatrixWorld(true);
  const top=new T.Box3().setFromObject(actor.userData.rig.head).max.y;
  const raw=canvas(336,336),image=canvas(112,112),g=image.getContext("2d");
  try {
    lens.draw(raw,336,336,top-.25,.54);
    g.translate(0,112);g.scale(1,-1);
    g.imageSmoothingQuality="high";
    g.drawImage(raw,0,0,112,112);
    return image.toDataURL("image/webp",.94);
  } finally { disposeModel(actor);lens.release(); }
}
