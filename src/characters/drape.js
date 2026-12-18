import * as THREE from "three";
import {sew} from "./studio.js";
import {stitchParts} from "./tailoring.js";

// 腰から下で一枚につながった服。ひざの位置に合わせて布とその上の模様を一緒に動かす。
// 各自の服に焼き込んだ頂点だけを動かし、共有中の型紙やほかの人には触れない。
export function dressHem({body,upper,legs},patterns,colors,weave){
  if(!patterns?.length)return;
  const skirt=new THREE.Group();
  for(const key of patterns)sew(skirt,key,colors,1,weave);
  stitchParts(skirt);
  const mesh=skirt.children[0];
  mesh.name="draped";
  // 走ったときに持ち上がる裾の内側。外面だけを描くと裏から空が透ける。
  mesh.material.side=THREE.DoubleSide;
  mesh.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <color_fragment>",
      "#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb *= 0.45;");
  };
  body.add(mesh);
  const geo=mesh.geometry, position=geo.attributes.position;
  position.setUsage(THREE.DynamicDrawUsage);
  const base=position.array.slice(), target=position.array;
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=.4;
  // 型紙の各点がどちらの脚にどれくらい近いか。着たときに一度だけ計算する。
  const influence=new Float32Array(base.length);
  const foldPoints=new Float32Array(base.length);
  const {clamp,smoothstep}=THREE.MathUtils;
  for(let i=0;i<base.length;i+=3){
    const x=base[i],y=base[i+1],z=base[i+2];
    influence[i]=smoothstep(x,-.15,.15);
    influence[i+1]=smoothstep(y,.788,.953);
    influence[i+2]=smoothstep(Math.abs(z),.008,.092);
    const r=Math.max(0,.88-y);
    // ひざを中心に緩い丸みをつける。角のように跳ね上がらないよう、着たときに曲線を決めておく。
    foldPoints[i]=r<=.22 ? 0 : r>=.52 ? r-.37 : (r-.22)**2/.60;
    foldPoints[i+1]=smoothstep(r,.23,.655)*smoothstep(z,-.13,.09);
    foldPoints[i+2]=smoothstep(y,.53,.823)*(1-smoothstep(y,.855,.941));
  }
  const atHip=new THREE.Vector3();
  let oldA=0,oldB=0,oldSpread=0,oldPitch=0,oldMode=0,oldYaw=0,oldLeft=0,oldRight=0;
  return (riding,cycle=false)=>{
    const a=legs[0].rotation.x,b=legs[1].rotation.x,mode=cycle?2:riding?1:0;
    const left=riding?0:a+legs[0].userData.knee.rotation.x;
    const right=riding?0:b+legs[1].userData.knee.rotation.x;
    const spread=riding?Math.abs(legs[1].rotation.z):0;
    if(mode===oldMode&&Math.abs(oldA-a)+Math.abs(oldB-b)+Math.abs(oldSpread-spread)+
       Math.abs(left-oldLeft)+Math.abs(right-oldRight)+
       Math.abs(oldPitch-upper.rotation.x)+Math.abs(oldYaw-upper.rotation.y)<.001)return;
    oldLeft=left;oldRight=right;
    oldA=a;oldB=b;oldSpread=spread;oldPitch=upper.rotation.x;oldMode=mode;oldYaw=upper.rotation.y;
    const sa=Math.sin(a),sb=Math.sin(b),ca=Math.cos(a),cb=Math.cos(b);
    const sc=Math.sin(spread),cc=Math.cos(spread);
    const front=Math.max(0,sa,sb);
    const sl=Math.sin(left),sr=Math.sin(right),cl=Math.cos(left),cr=Math.cos(right);
    const stride=Math.min(1,Math.max(Math.abs(a),Math.abs(b),Math.abs(left),Math.abs(right))*1.34);
    const kick=Math.max(0,-sl*(sa-sl),-sr*(sb-sr));
    for(let j=0;j<base.length;j+=3){
      const x=base[j],y=base[j+1],z=base[j+2];
      const u=influence[j],follow=influence[j+1],outside=influence[j+2];
      const r=Math.max(0,.88-y), bend=sa+u*(sb-sa),stretch=ca+u*(cb-ca);
      let px=x,py=y,pz=z;
      if(riding){
        // 鞍の両側へ、太ももと同じ角度で開く。自転車は左右別にひざの高さを取る。
        const side=clamp(x*6,-1,1),drop=Math.min(.33,r*.88)+r*.045;
        const offset=Math.min(.115,(Math.abs(x)-.105*Math.abs(side))*(Math.abs(side)*.93));
        const spreadLift=offset*sc+drop*(1-cc);
        const forward=drop*cc-offset*sc;
        const progress=smoothstep(r,-.06,.09);
        const amount=cycle?Math.max(.8*bend+.2*front,bend):bend;
        const fold=smoothstep(r,.29,.565)*Math.abs(side);
        px+=side*(drop*sc+offset*(cc-1)*.81);
        px-=side*sc*Math.max(0,Math.abs(x)-.235)*.79;
        py+=r-drop+spreadLift+forward*(1-stretch)-z*amount*progress*(cycle ? .58 : .36);
        py-=fold*(cycle ? .055 : .119);
        py+=sc*Math.abs(side)*smoothstep(y,.58,.82)*.023;
        pz+=-forward*amount-z*(1-stretch)*progress*.28;
      }else{
        // ひざ下の布はすねと踵に沿わせる。太ももが前を向いても、蹴り出した足の踵は後ろに残る。
        const shin=foldPoints[j],thigh=r-shin;
        const da=thigh*sa+shin*sl,db=thigh*sb+shin*sr;
        const center=da+u*(db-da);
        const next=z<0?Math.max(0,da,db):Math.min(0,da,db);
        const same=z<0?Math.max(0,center):Math.min(0,center);
        const push=center*(1-outside)+outside*(.72*next+.28*same);
        const raised=thigh*(1-stretch)+shin*(1-cl-u*(cr-cl));
        const ease=stride*smoothstep(r,.016,.191),hip=stride*foldPoints[j+2];
        const turn=kick*foldPoints[j+1];
        px+=x*(ease*.053+hip*.068);
        py+=raised*.81-z*push*.31/Math.max(.16,r)+turn*.103;
        pz+=-push*1.024+z*(.146*ease+hip*.137)+turn*.076;
      }
      if(follow>0){
        atHip.set(x,y-.86,z).applyQuaternion(upper.quaternion).add(upper.position);
        const amount=riding?follow*follow:follow;
        px+=(atHip.x-px)*amount;
        py+=(atHip.y-py)*amount;
        pz+=(atHip.z-pz)*amount;
      }
      target[j]=px;target[j+1]=py;target[j+2]=pz;
    }
    position.needsUpdate=true;
  };
}
