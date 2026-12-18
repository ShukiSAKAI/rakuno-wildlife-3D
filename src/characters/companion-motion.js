// 距離は m、時刻は一歩を 0〜1 とした値。順番は後右・後左・前右・前左。
// Muybridge の連続写真 626（馬）、672（牛）、689（シカ類）から、接地と回収の形を参照。
// ゲームでの移動速度に合わせて、歩幅と着地時刻を種類別に調整する。
export const sizes = {
  cow:   {saddleY:1.565,seatZ:.01,halfWidth:.395, hz:2.04,span:1.04,lift:.375,bound:.067,land:[0,.15,.347,.506]},
  horse: {saddleY:1.64,seatZ:.035,halfWidth:.376, hz:2.38,span:1.26,lift:.526,bound:.098,land:[0,.153,.324,.49]},
  bear:  {saddleY:1.406,seatZ:.084,halfWidth:.43, hz:2.33,span:.91,lift:.294,bound:.081,land:[0,.188,.235,.418]},
  deer:  {saddleY:1.458,seatZ:.04,halfWidth:.31, hz:2.13,span:1.06,lift:.467,bound:.149,land:[0,.071,.357,.448]},
  ojiro:   {saddleY:1.555,seatZ:.576,halfWidth:.378},
  oowashi: {saddleY:1.555,seatZ:.576,halfWidth:.378},
};

const {sin,cos,PI,hypot,atan2,acos,exp} = Math;
const TAU = 2*PI;
const clamp = x => Math.max(0,Math.min(1,x));
const mix = (a,b,t) => a+(b-a)*t;
const ease = t => t*t*(3-2*t);
const smooth = (a,b,t) => ease(clamp((t-a)/(b-a)));
const bend = x => acos(Math.max(-1,Math.min(1,x)));

// 離地から次の接地まで。前脚は手根を畳んでから前へ伸ばす。
// 後脚は後ろへ蹴り切ってから腹の下へ運ぶ。足先の仰角も別に動かす。
function stridePoint(p, duty, span, fore, dst) {
  if (p<=duty) {
    dst.z = (p/duty-.5)*span;
    dst.y = dst.toe = dst.curl = 0;
    return;
  }
  const u = (p-duty)/(1-duty);
  const arc = sin(PI*u);
  const sweep = smooth(fore ? .12:.19,fore ? .81:.86,u);
  // 接地の速度を引き継ぐ。地面から離れたら足首を引き上げてから脚を畳む。
  const speed = (1-duty)/duty;
  const push = 12+speed*1.35;
  const lift = arc*(.57+.43*arc);
  dst.z = span*(.5-sweep+speed*(u*exp(-push*u)-(1-u)*exp(-push*(1-u))));
  dst.y = lift*(fore ? 1+.17*sin(TAU*u) : .91-.16*sin(TAU*u));
  dst.toe = -arc*(fore ? .87+.55*sin(TAU*u) : .68+.26*sin(TAU*u));
  dst.curl = arc*arc*(fore ? 1.07 : -.49);
}

const walkOrder = [0,.5,.229,.729];
const trotOrder = [0,.5,.5,0];
const point = () => ({z:0,y:0,toe:0,curl:0});

// 各脚の三つの節の長さを維持。最初と最後の節の角度差を決めると、
// その合成と中央の節で作る三角形から、足首を置くのに必要な角度が求まる。
export function legSolver(leg,fore,unit=1) {
  const [,top,mid,low,foot] = leg.skeleton.bones;
  const a = mid.position, b = low.position, c = foot.position;
  const l1 = hypot(a.y,a.z), l2 = hypot(b.y,b.z), l3 = hypot(c.y,c.z);
  const alpha = atan2(a.z,-a.y), beta = atan2(b.z,-b.y), gamma = atan2(c.z,-c.y);
  const hipY = leg.position.y, hipZ = leg.position.z;
  const ankleY = hipY+a.y+b.y+c.y, ankleZ = hipZ+a.z+b.z+c.z;
  const sign = fore ? 1 : -1;
  return (rise,step,pedal,fold,bounce,pitch,moving,toeLength) => {
    // 足首が下を向くときは爪先の長さを考慮して持ち上げる。
    const y=ankleY+rise-bounce-sin(pedal)*exp(-rise*4.5/unit)*toeLength;
    const z=ankleZ+step;
    const height=hipY-(y*cos(pitch)+z*sin(pitch));
    const dz=z*cos(pitch)-y*sin(pitch)-hipZ;
    const curl=gamma-alpha+fold;
    const ac=hypot(l1+l3*cos(curl),l3*sin(curl));
    const target=hypot(height,dz);
    const max=ac+l2;
    // 肩甲骨の滑りを使い、伸び切る前から体に沿って脚の付け根を移動させる。
    const gap=max-target;
    const slide=(Math.sqrt(gap*gap+.004*unit*unit*moving)-gap)*.5;
    const d=Math.max(Math.abs(ac-l2)+.001*unit,target-slide);
    const angle=atan2(dz,height);
    const upper=angle+sign*bend((ac*ac+d*d-l2*l2)/(2*ac*d))-atan2(l3*sin(curl),l1+l3*cos(curl));
    const lower=angle-sign*bend((l2*l2+d*d-ac*ac)/(2*l2*d));
    top.position.y=(d-target)*cos(angle);
    top.position.z=(target-d)*sin(angle);
    const x1=alpha-upper,x2=beta-lower,x3=gamma-upper-curl;
    top.rotation.x=x1;
    mid.rotation.x=x2-x1;
    low.rotation.x=x3-x2;
    foot.rotation.x=pedal-x3-pitch;
  };
}

function legPose(leg,index,kind,cfg) {
  const fore = index>=2;
  const solve = legSolver(leg,fore);
  const toeLength = kind==="bear" ? .314 : kind==="horse" ? .19 : .172;
  const walk=point(),trot=point(),dash=point();
  const trotAt = kind==="bear" ? [0,.5,.113,.613][index] : trotOrder[index];
  return (phase,moving,jog,run,distance,bounce,pitch) => {
    const span=cfg.span*(fore?.84:1);
    const duty = Math.min(.31,span/distance);
    const walkDuty = Math.min(.59,Math.min(.85,span*.91)/distance);
    const trotDuty = Math.min(.365,Math.min(1.12,span)/distance);
    stridePoint((phase+1-walkOrder[index])%1,walkDuty,walkDuty*distance,fore,walk);
    stridePoint((phase+1-trotAt)%1,trotDuty,trotDuty*distance,fore,trot);
    stridePoint((phase+1-cfg.land[index])%1,duty,duty*distance,fore,dash);
    const w=moving*(1-jog)*(1-run), t=moving*jog*(1-run), r=moving*run;
    const step=walk.z*w+trot.z*t+dash.z*r;
    const rise=cfg.lift*(.25*walk.y*w+.46*trot.y*t+.7*dash.y*r);
    const pedal=(.38*walk.toe*w+.59*trot.toe*t+.9*dash.toe*r)*(kind==="bear" ? .56:1);
    const fold=.4*walk.curl*w+.79*trot.curl*t+dash.curl*r;
    solve(rise,step,pedal,fold,bounce,pitch,moving,toeLength);
  };
}

function quadruped(node,kind,cfg,rider) {
  const legs = ["BR","BL","FR","FL"].map((k,i) => legPose(node[k],i,kind,cfg));
  const {body,head,neck,earL,earR,tail,brush}=node;
  let phase=0,moving=0,speed=0,previous=null;
  return (distancePhase,amp,time,dt) => {
    // 呼び出し側の位相は移動 1 m あたり 1.6。最高速で頭打ちになる振幅に依存しない。
    const ds=previous==null ? 0 : Math.abs(distancePhase-previous)/1.6;
    previous=distancePhase;
    const raw=dt>0 && amp>0 ? Math.min(24,ds/dt) : 0;
    speed=mix(speed,raw,1-exp(-dt*13));
    moving=mix(moving,smooth(0,.95,raw),1-exp(-dt*14));
    const jog=smooth(1.75,3.9,speed),run=smooth(7.1,11.2,speed);
    const cadence=mix(mix(1.06,1.82,jog),cfg.hz,run);
    const metres=Math.max(.65,speed/cadence);
    phase=(phase+dt*cadence*smooth(0,1,speed))%1;
    const u=TAU*phase;
    const look=(1-moving)*Math.max(0,sin(.79*time))**4;
    const easyBob=-.009+mix(.016,.035,jog)*cos(2*u+.245);
    // 後肢が体を押し上げ、前肢に体重が移り、四肢を集めて宙に浮く。
    const push=-.049-.036*sin(u-.32)+cfg.bound*cos(u+1.13)*.48;
    const bounce=moving*mix(easyBob,push,run);
    const pitch=moving*mix(.014*sin(u),.071*cos(u-.21),run);
    body.position.y=1+bounce;
    body.rotation.x=pitch;
    for(const leg of legs)leg(phase,moving,jog,run,metres,bounce,pitch);
    const nod=moving*mix(.028*sin(2*u),.083*sin(u-.35),run);
    const stretch=kind==="horse" ? .365:kind==="deer" ? .283:kind==="cow" ? .105:.094;
    neck.rotation.set(.021*sin(time*2.2)-.115*look-stretch*run+nod,
      .04*sin(u)*moving,(kind==="bear" ? .103:.02)*sin(u)*moving);
    head.rotation.set(.011*cos(time*2)-.086*look+stretch*run*.79-nod*.48,
      .31*look*sin(time*.39),.041*look);
    earL.rotation.z=.32*Math.max(0,cos(time*1.57))**28;
    earR.rotation.z=-.21*Math.max(0,cos(time*1.57+.42))**28;
    earL.rotation.x=earR.rotation.x=.24*run;
    tail.rotation.z=(.062+.22*Math.max(0,sin(time*1.12))**4)*sin(time*3.2)+.092*moving*sin(u);
    tail.rotation.x=-moving*(.116+run*(kind==="deer" ? .91:kind==="bear" ? .17:.685))-.05*cos(time*2.94)+.103*run*sin(u-.86);
    if(brush)brush.rotation.x=-.087*moving+.176*run*sin(u-1.88);
    rider.lean=.088*moving+run*(.234+.049*sin(u-.53));
    rider.sway=.024*moving*sin(u);
    rider.forward=.072*run;
    rider.press=run*(.83+.17*cos(2*u-.86));
    return bounce-(cfg.seatZ*sin(pitch)+(cfg.saddleY-1)*(1-cos(pitch)));
  };
}

function wings(node,cfg,rider,state) {
  const {body,head,neck,tail}=node;
  let open=0,flap=0;
  const sides=[-1,1].map(s=>{
    const side=s<0?"L":"R";
    return {s,wing:node["wing"+side],tip:node["tip"+side],foot:node["talon"+side],ankle:node["ankle"+side]};
  });
  return (phase,amp,t,dt,air,recorded)=>{
    // 再生位置を飛ばしたときも、その時点の翼と座面を同時に戻す。
    open=recorded?.open ?? clamp(open+(air?2.08:-1.72)*dt);
    const f=ease(open);
    flap=recorded?.flap ?? mix(flap,clamp((amp-.05)*2.5),1-exp(-6*dt));
    t=recorded?.wingTime ?? t;
    state.open=open;state.flap=flap;state.wingTime=t;
    const stroke=sin(phase-.125*cos(phase));
    const recover=.5+.5*cos(phase);
    // 翼端が靴の下を抜けるまで、羽ばたきの位相を肩にも手首にも伝えない。
    const sweep=smooth(.27,.91,f);
    const lift=.083+sweep*(.04*sin(phase)+(.477+.06*stroke)*stroke*flap);
    // 翼を広げ始めるときだけ先に手首を下げ、地面と靴の間を抜く。
    const arc=PI*Math.sqrt(f);
    const tuck=.218*sin(arc)-.034*sin(2*arc);
    const bounce=.139*(1-f)+f*(.017*sin(t*2.1)-.061*sin(phase-.48)*flap);
    body.position.y=1+bounce;
    body.rotation.x=.398*(1-f);
    for (const {s,wing,tip,foot,ankle} of sides) {
      // 翼を畳む間は下側を通す。打ち下ろしで伸ばし、振り上げで手首を引く。
      wing.rotation.set(1.268*(1-f),-s*1.624*(1-f),
        s*(mix(-.025,lift,f)-tuck),"YZX");
      wing.scale.x=.735+.265*f;
      wing.scale.z=.489+.511*f;
      // 肩にかぶせた羽を広げてから手首を伸ばす。
      const rest = 1-smooth(.068,.68,f);
      wing.morphTargetInfluences[0]=rest;
      tip.morphTargetInfluences[0]=rest;
      tip.rotation.z=s*sweep*(.097+.311*flap*sin(phase-1.105));
      tip.rotation.y=-s*sweep*(.046+.292*flap*recover);
      tip.rotation.x=.145*flap*recover*sweep;
      // 飛び立つときは太腿を上げてから爪を尾の方へ引く。降りるときは逆順。
      foot.rotation.x=-1.27*f-body.rotation.x;
      foot.position.y=-.042-.11*(1-f)+.167*sin(PI*f);
      ankle.rotation.x=-.533*smooth(.19,.86,f);
      foot.rotation.z=s*.091*f;
    }
    tail.rotation.x=.076*(1-f)+.098*sin(phase-.73)*f*flap;
    tail.scale.x=1+f*(.193+.201*flap);
    head.rotation.y=(.048+.41*(1-f))*sin(t*.987);
    head.rotation.x=.049*sin(t*1.83)+f*.114-.29*(1-f);
    neck.rotation.x=.02*sin(t*2)-.441*f-.086*(1-f);
    rider.boarding=1-smooth(.15,.63,f);
    rider.forward=-.186*(1-smooth(.14,.64,f));
    rider.lean=.154+f*(.154+.044*flap*sin(phase-.316));
    rider.sway=0;
    const pitch=body.rotation.x;
    // 肩から離して座り、飛び立つにつれて前へ。背の傾きに合わせて腰の高さを補正。
    return bounce+((cfg.saddleY-1)*(1-cos(pitch))-(cfg.seatZ-rider.forward)*sin(pitch))/cos(pitch);
  };
}

export function bindCompanion(data,kind,nodes,delay) {
  const cfg = sizes[kind];
  const rider = {lean:0,sway:0,forward:0,bird:!cfg.hz};
  if(!cfg.hz)data.wingState={};
  const pose = cfg.hz ? quadruped(nodes,kind,cfg,rider) : wings(nodes,cfg,rider,data.wingState);
  Object.assign(data,{rider,companion:kind,saddleY:cfg.saddleY,seatZ:cfg.seatZ,halfWidth:cfg.halfWidth});
  const {body,pad} = nodes;
  if (pad) {
    // 鞍敷きの原点は持ち手。背と同じ揺れを適用し、乗り手を基準にして腕へ渡す。
    data.mountSeat=(height,offset)=>{
      pad.visible=true;
      const a=body.rotation.x, {y,z}=pad.position;
      rider.gripY=body.position.y+y*cos(a)-z*sin(a)-height;
      rider.gripZ=body.position.z+y*sin(a)+z*cos(a)-offset;
    };
  }
  let lastTime;
  data.animate = (phase,amp,t=performance.now()/1000,dt,recorded) => {
    const delta = Math.max(0,Math.min(.1,dt ?? (lastTime == null ? 0 : t-lastTime)));
    lastTime = t;
    if (pad) pad.visible=false;
    data.seatBob=pose(phase,amp,t+delay,delta,data.flying,recorded);
  };
}

export function seatRider(person,mount,recorded) {
  const {cycle,seatZ,seatBob,saddleY,halfWidth,rider}=mount.userData;
  const height=saddleY+(seatBob??0)-person.userData.seatOffset+.05;
  const offset=cycle?.seatZ ?? ((seatZ??0)-(rider?.forward??0));
  person.position.set(0,height,offset).applyQuaternion(mount.quaternion).add(mount.position);
  person.rotation.copy(mount.rotation);
  mount.userData.mountSeat?.(height,offset);
  person.userData.animate(0,0,halfWidth,cycle??rider,recorded);
}
