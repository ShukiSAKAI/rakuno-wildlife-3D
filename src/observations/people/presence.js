// 散歩で声をかける前だけ。足元、会話のカメラ、名札、道具と人の配置は変えない。
import {greet} from '../../characters/conversation-gesture.js';
const memory=new WeakMap();
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const soft=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const pulse=(t,start,sustain,release)=>soft((t-start)/.9)*(1-soft((t-sustain)/release));
export const resident=id=>id==='shiori'||id==='sora'||id==='saki';

// 時間帯はゲーム内の目安。星空や生物の出現を断言しない。
export function stance(sky,hour){
 if(sky==='snow')return 'snow';
 if(['rain','sleet','blizzard'].includes(sky))return 'shelter';
 if(sky==='fog'||hour>=19||hour<5)return 'quiet';
 return hour<10?'early':hour<16?'day':'late';
}

// 上を見上げるシオリさん、枝の方を振り返るソラ、スケッチを見直すサキ。
// 後の二人は、道具を持つ元の動きが優先。頭の向きだけをごく小さく足す。
export function gaze(id,t,mode){
 const k=(t%12+12)%12,a=pulse(k,.2,3.6,1.3),b=pulse(k,5,7.5,1.5);
 const side=id==='saki'?-1:1;
 let turn=0,nod=0,roll=0,lean=0;
 if(mode==='shelter'){
   turn=.08*b;nod=-.11-.07*a;roll=.072*a;lean=-.042-.019*b;
 }else if(mode==='snow'){
   turn=.19*(.8*b-a);nod=.18*a+.1*b;roll=.043*b;lean=.015*a;
 }else if(mode==='early'){
   turn=.27*(a-.8*b);nod=.125*a+.04*b;roll=-.035*a;
 }else if(mode==='late'){
   turn=-.28*a+.08*b;nod=.025*a-.1*b;roll=.046*a;
 }else if(mode==='quiet'){
   turn=.105*(a-b);nod=-.087*a-.043*b;lean=-.02*a;
 }else{
   turn=.2*b-.16*a;nod=-.124*a+.092*b;roll=.038*b;
 }
 if(id==='sora')nod+=.045*a;
 if(id==='saki')nod-=.06*b;
 return {turn:turn*side,nod,roll:roll*side,lean};
}

export function passBy(n,dt,d,blocked,ui,met){
 const rig=n.figure?.userData?.rig,id=n.def.id;
 if(!resident(id))return;
 if(blocked||!rig||d>30||!Number.isFinite(d)||!Number.isFinite(dt)||dt<=0||
    n.greetAt!=null){
   // 会話・撮影・動きを減らす設定を解除した直後に、新しい挨拶を繰り返さない。
   if(d>9)memory.delete(n);
   else if(!memory.has(n))memory.set(n,{inside:true,arrival:3,clock:0,turn:0,nod:0,roll:0,lean:0});
   else Object.assign(memory.get(n),{inside:true,arrival:3,turn:0,nod:0,roll:0,lean:0});
   return;
 }
 let q=memory.get(n);
 if(!q){
    q={inside:false,arrival:3,clock:n.offset||0,turn:0,nod:0,roll:0,lean:0};
    memory.set(n,q);
 }
 if(d>9)q.inside=false;
 if(!q.inside&&d<6.5){
   q.inside=true;q.arrival=0;q.again=!!met;
 }
 const step=Math.min(dt,.08);
 q.clock+=step;
 q.arrival+=step;
 const owner=id==='shiori';
 const weight=(1-soft((d-19)/9))*(owner?soft((d-3)/3.2):.36*soft((d-2)/2)*(1-soft((n.idle.weight||0)/.15)));
 const sky=ui.weather?.(),hour=ui.hour?.()??12;
 const pose=gaze(id,q.clock,stance(sky,hour));
 const follow=1-Math.exp(-step*4.1);
 for(const key of ['turn','nod','roll','lean'])q[key]+=(pose[key]*weight-q[key])*follow;
 const head=rig.head.rotation;
 if(!owner&&(n.idle.weight||0)>.15)return;
 head.x+=q.nod;
 head.y+=q.turn;
 head.z+=q.roll;
 if(!owner)return;
 head.x=clamp(head.x,-.51,.36);head.y=clamp(head.y,-.70,.70);
 rig.upper.rotation.x+=q.lean;
 rig.upper.rotation.y+=q.turn*.17;
 const nearby=1-soft((d-6.5)/1.7);
 if(q.arrival<=1.65&&nearby>0){
   if(q.again){
     // 既存のケープ専用の挨拶を再利用。上腕を広げない。
     greet(rig,q.arrival,true);
     head.z-=.04*Math.sin(Math.PI*q.arrival/1.65)*nearby;
   }else{
     const bow=soft(q.arrival/.49)*(1-soft((q.arrival-.59)/.86))*nearby;
     head.x-=.112*bow;
     rig.upper.rotation.x-=.064*bow;
   }
 }
}
