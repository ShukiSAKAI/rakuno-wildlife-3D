// 歩幅はモデル原寸の m。接地の順は後ろ右・後ろ左・前右・前左。
// 足跡の並びから歩容を分け、歩調・跳躍高は散歩中の移動速度に合わせた。
import { legSolver } from "../characters/companion-motion.js";
const walk = [0,.5,.24,.74], trot = [0,.5,.5,0], gallop = [0,.105,.34,.45];
const profiles = {
  fox:         {length:.65, rate:2.1, span:.37, lift:.077, toe:.058, tail:.12, carry:.175, steps:trot},
  tanuki:      {length:.55, rate:2.4, span:.25, lift:.052, toe:.05, tail:.085, steps:walk},
  araiguma:    {length:.55, rate:2.25,span:.25, lift:.055, toe:.072,tail:.095, carry:.22, steps:[0,.5,.44,.94]},
  yachinezumi: {length:.12, rate:4.6, span:.033,lift:.008, toe:.012,tail:.085, carry:.29, steps:trot},
  squirrel:    {length:.23, rate:3.2, span:.12, lift:.038, toe:.034,tail:.27, steps:[0,.02,.64,.67], jump:.043},
  yukiusagi:   {length:.53, rate:2.35,span:.248,lift:.076, toe:.071,tail:.11, steps:[0,0,.55,.64], jump:.077},
};

const {sin,cos,PI,exp,min,max}=Math;
const tau=2*PI;
function ease(t) {
  t=min(1,max(0,t));
  return t*t*(3-2*t);
}

// 接地中の足先は進行方向と反対に同じ速度で送る。離地したら弧を描いて前へ。
function paw(node,i,profile) {
  const fore=i>=2;
  const solve=legSolver(node,fore,profile.length);
  const top=node.skeleton.bones[1];
  const {span,lift,toe,steps,jump}=profile;
  return (phase, stride, moving, fast, bob, pitch, air) => {
    const at=jump ? steps[i] : steps[i]+(gallop[i]-steps[i])*fast;
    const duty=min(jump ? .22 : .55-.3*fast,span/stride,1.22*node.position.y/stride);
    const p=(phase+1-at)%1, reach=duty*stride;
    let dz=(p-.5*duty)*stride, dy=0, rotate=0, fold=0;
    if(p>duty) {
      const u=(p-duty)/(1-duty);
      const arc=sin(PI*u)**2;
      const backswing = u*exp(-20*u)-(1-u)*exp(-20*(1-u));
      dz=(.5-ease(u))+min(3,(1-duty)/duty)*backswing;
      dz*=reach;
      dy=lift*arc*(.63+.37*fast)*(1+(fore?.14:-.16)*sin(tau*u));
      rotate=-arc*(fore?.38:.33)*(1+.74*sin(tau*u));
      fold=arc*(fore?.46:-.32);
    }
    solve(dy*moving+air,dz*moving,rotate*moving,fold*moving,bob,pitch,moving,toe);
    // キツネはゆっくり進むときに左右の足を体の中心近くに置く。
    if(profile===profiles.fox) top.rotation.z=-node.position.x*.68*moving*(1-fast)/node.position.y;
  };
}

function coat(root,prefix,profile) {
  const part=name=>root.getObjectByName(root.name+prefix+name);
  const head=part("Head"), tail=part("Tail");
  const ears=[part("EarL"),part("EarR")].filter(Boolean);
  const legs=["BR","BL","FR","FL"].map((key,i)=>paw(part(key),i,profile));
  const pieces=root.children.filter(o=>o.name.startsWith(root.name+"Winter")===!!prefix);
  return {head,tail,ears,legs,show:value=>{ for (const p of pieces) p.visible=value; }};
}

export function mammalMotion(root,seed) {
  const profile=profiles[root.name];
  const {rate,length,tail,jump,carry=0}=profile;
  const summer=coat(root,"",profile);
  const winter=root.getObjectByName(root.name+"WinterBody") ? coat(root,"Winter",profile) : null;
  let current=summer;
  const setSeason=season=>{
    const snowy=!!winter && season==="winter";
    summer.show(!snowy);
    winter?.show(snowy);
    current=snowy?winter:summer;
  };
  let phase=seed%1, moving=0, speed=0, last;
  const animate=(_phase,amp,t,_flying,_perched,velocity)=>{
    const dt=last==null?0:min(.1,max(0,t-last));
    last=t;
    const v=(velocity??amp*6.67)/root.scale.y;
    speed+=(v-speed)*(1-exp(-dt*18));
    moving+=(ease(v/(length*.6))-moving)*(1-exp(-dt*20));
    const fast=ease((speed/length-2.6)/3);
    const cadence=rate*(1+.57*fast)*ease(speed/(length*.88));
    const stride=max(.16*length,speed/max(.01,cadence));
    phase=(phase+dt*cadence)%1;
    const u=tau*phase, time=t+seed;
    // ウサギとリスは後脚で蹴ったあと、前脚が着くまでの間だけ体ごと浮かせる。
    const air=jump ? jump*(.7+.55*fast)*moving*sin(PI*ease((phase-.22)/(profile.steps[2]-.22)))**2 : 0;
    const bob=air+length*moving*(jump ? -.027*cos(u-.6) : .013*cos(2*u)-fast*.026*cos(u-.46));
    const pitch=moving*(jump ? .145*sin(u+.15) : .024*sin(2*u)+.094*fast*sin(u));
    root.position.y=bob*root.scale.y;
    root.rotation.x=pitch;
    for(const leg of current.legs) leg(phase,stride,moving,fast,bob,pitch,air);

    const sniff=(1-moving)*max(0,sin(1.43*time))**6;
    current.head.rotation.set(-.66*pitch-.17*sniff+.017*sin(10*time)*sniff,
      .42*(1-moving)*sin(time*1.16),.09*sniff*sin(3*time));
    current.tail.rotation.set(moving*(tail*cos(u-.56)-carry)-pitch,tail*(sin(2.5*time)+.45*moving*sin(u)),0);
    for(let i=0;i<current.ears.length;i++){
      const twitch=max(0,cos(2*time+i*.6))**26;
      current.ears[i].rotation.x=(root.name==="yukiusagi"?.48:.095)*moving+.18*twitch;
    }
  };
  return {animate,setSeason};
}
