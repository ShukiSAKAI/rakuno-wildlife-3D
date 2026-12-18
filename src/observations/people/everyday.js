import * as T from "three";
import {sew,tint} from "../../characters/studio.js";

// 手の位置からひじを求める。両手で支える道具は手を別々に振らず、道具の動きに合わせる。
const direction=new T.Vector3(), elbow=new T.Vector3(), right=new T.Vector3(), up=new T.Vector3(), back=new T.Vector3();
const matrix=new T.Matrix4(), point=new T.Vector3(), pivot=new T.Vector3();
const {clamp,smoothstep}=T.MathUtils;
function reach(arm,target) {
  const a=.270,b=.296;
  direction.copy(target).sub(arm.position);
  const length=clamp(direction.length(),Math.abs(b-a)+.00001,a+b-.00001);
  direction.normalize();
  const along=(a*a+length*length-b*b)/(2*length);
  // 肘は横へ少し開き、手より低く保つ。上着が胴まで入り込むのを避ける。
  elbow.set(.67*Math.sign(arm.position.x),-1,.23);
  elbow.addScaledVector(direction,-elbow.dot(direction)).setLength(Math.sqrt(Math.max(0,a*a-along*along)));
  elbow.addScaledVector(direction,along);
  right.crossVectors(elbow,direction).normalize();
  up.copy(elbow).normalize().negate();
  back.crossVectors(right,up);
  arm.quaternion.setFromRotationMatrix(matrix.makeBasis(right,up,back));
  arm.userData.elbow.rotation.set(Math.acos(clamp((length*length-a*a-b*b)/(2*a*b),-1,1)),0,0);
}

const materials=tint("#34564c","#4a5245","#72432b","#d59a62","#4a4b4a","#98603a","#be4336","#418797");
const tools={note:"openLedger",scope:"watchGlass",photo:"watchCamera",bench:"restBench"};
function tool(model,kind) {
  const {rig,npcIndex}=model.userData;
  const obj=sew(kind==="bench"?model:rig.upper,tools[kind],materials);
  obj.userData.npcIndex=npcIndex;
  obj.castShadow=true;
  if(kind==="note"){
    const pen=sew(obj,"writingPoint",materials);
    pen.userData.npcIndex=npcIndex;
    pen.rotation.set(-.34,0,-.57);
  }
  return obj;
}
function held(rig,obj,side,x,y,z) {
  point.set(x,y,z).applyQuaternion(obj.quaternion).add(obj.position);
  reach(rig.arms[side],point);
}

function sit(rig,t,amount) {
  // 座面は地上46.6 cm、腰はそこから9 cm上。靴底を地面に合わせる。
  rig.body.position.y=-.325;
  for(const leg of rig.legs){
    const end=leg.position.x>0?.22:.06;
    const hip=Math.acos((.555-.12-.39*Math.cos(end))/.37);
    leg.rotation.set(hip,0,0);
    leg.userData.knee.rotation.x=-hip+end;
    leg.userData.ankle.rotation.x=-end;
  }
  rig.upper.rotation.x=-.082;
  rig.head.rotation.x+=amount*(.06+.045*Math.sin(t*.81));
  for(const arm of rig.arms)reach(arm,point.set(Math.sign(arm.position.x)*.146,.04,-.25));
}
function writing(rig,book,t,amount) {
  rig.upper.rotation.x=-.06*amount;
  rig.head.rotation.x=rig.head.rotation.x*(1-amount)-amount*(.58+.04*Math.sin(t*1.42));
  book.position.set(0,.309+amount*.047,-.364);
  book.rotation.set(.38+.22*amount,-.085,0);
  held(rig,book,0,-.151,-.04,.028);
  const pen=book.children[0];
  pen.position.set(.076+amount*(.036*Math.sin(t*1.48)+.005*Math.cos(t*7.3)),.021,.012*amount*Math.sin(t*9)+.015);
  pen.rotation.z=-.57+.039*amount*Math.sin(t*4.4);
  point.set(0,.089,0).applyQuaternion(pen.quaternion).add(pen.position);
  point.applyQuaternion(book.quaternion).add(book.position);
  reach(rig.arms[1],point);
}
function observe(rig,obj,photo,t,amount) {
  const {head}=rig;
  head.rotation.x=head.rotation.x*(1-amount)+amount*(.108+.044*Math.sin(t*1.1));
  head.rotation.y=head.rotation.y*(1-amount)+amount*.112*Math.sin(t*.81);
  // 顔を上げると筒も傾く。胸から眼前へ上げる間は少し外を回す。
  pivot.set(photo ? .064 : 0, photo ? .124 : .174, photo ? -.251 : -.236)
    .applyQuaternion(head.quaternion).add(head.position);
  obj.position.set(0,.32,-.294).lerp(pivot,amount);
  obj.position.z-=.076*Math.sin(Math.PI*amount);
  obj.quaternion.setFromAxisAngle(right.set(1,0,0),-.29).slerp(head.quaternion,amount);
  if(photo){
    held(rig,obj,0,-.065,-.066,-.086);
    held(rig,obj,1,.127,.004,-.018);
  }else{
    for(let i=0;i<2;i++)held(rig,obj,i,i?.116:-.116,-.012,-.027);
  }
}
function inspect(rig,t,k) {
  const angle=.59*k;
  rig.body.position.y=-.76*(1-Math.cos(angle));
  rig.body.position.z=.111*k;
  for(const leg of rig.legs) {
    leg.rotation.x=angle;
    leg.userData.knee.rotation.x=-2*angle;
    leg.userData.ankle.rotation.x=angle;
  }
  rig.upper.rotation.x=-.54*k;
  rig.head.rotation.x-=.43*k;
  rig.head.rotation.y+=.14*k*Math.sin(t);
  for(const [i,arm] of rig.arms.entries()){
    arm.rotation.x+=k*(i?.21:.53);
    arm.userData.elbow.rotation.x+=k*(i?.67:.22);
  }
}

// 近づくと顔を上げて話を聞く。カメラから遠い人は姿勢を固定したまま描く。
export function everyday(model,kind,t,weight=1) {
  const {rig}=model.userData;
  if(!rig||!kind)return;
  const k=(t%14+14)%14;
  const amount=smoothstep(k,.2,2)*(1-smoothstep(k,8,10))*weight;
  if(kind==="root")return inspect(rig,t,amount);
  if(kind==="chat"){
    rig.head.rotation.x-=weight*.058*Math.sin(t*2.83);
    rig.head.rotation.y+=weight*.085;
    rig.arms[0].rotation.x+=amount*.24;
    rig.arms[0].userData.elbow.rotation.x+=amount*(.67+.14*Math.sin(t*2.4));
    return;
  }
  if(!tools[kind])return;
  const obj=model.userData.workingTool??=tool(model,kind);
  if(kind==="bench")sit(rig,t,weight);
  if(kind==="note")writing(rig,obj,t,weight);
  if(kind==="photo"||kind==="scope")observe(rig,obj,kind==="photo",t,amount);
}

export function dailyPose(model,{habit,clock,weight}) {
  everyday(model,habit,clock,weight);
}
