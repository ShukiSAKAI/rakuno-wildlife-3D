import { chapters, byId, requests, oldIds } from "./request-chapters.js";
import { validCelebrations } from "./celebrations.js";
import { REQUESTS as originals, isDone, startRequest, rewardsFor, rewardLines } from "./shiori-requests.js";

const obj=o=>!!o&&typeof o==="object"&&!Array.isArray(o);
const own=(o,k)=>Object.hasOwn(o,k);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const stamp=t=>count(t)&&t<=8.64e15;
const safe=s=>typeof s==="string"&&s.length<160&&!/[<>\x00-\x1f]/u.test(s);
const keyed=(v,test)=>obj(v)&&Object.entries(v).every(([k,x])=>byId.has(k)&&test(x,k));
const target=s=>typeof s==="string"&&/^[a-z][a-zA-Z0-9_]{0,60}$/.test(s);
const validPlan=p=>obj(p)&&stamp(p.t)&&(p.done==null||count(p.done))&&
  (p.target==null||target(p.target)&&safe(p.call))&&(p.found==null||typeof p.found==="boolean");
const validSight=s=>obj(s)&&stamp(s.t)&&Array.isArray(s.places)&&s.places.every(safe)&&safe(s.group);
export function validTrail(t){
  return obj(t)&&t.version===1&&keyed(t.done,stamp)&&keyed(t.plans,(p,id)=>validPlan(p)&&!own(t.done,id))&&
    (t.active===""||own(t.plans,t.active))&&(t.read===-1||count(t.read)&&t.read<=requests.length)&&
    keyed(t.answers,(a,k)=>count(a)&&a<byId.get(k).talk?.options.length&&own(t.done,k));
}
export function validRequestSave(s){
  return obj(s)&&(s.seen==null||Array.isArray(s.seen)&&s.seen.length<=200&&s.seen.every(validSight))&&
    (s.reqN==null||count(s.reqN))&&(s.trail==null||validTrail(s.trail))&&
    (s.celebrations==null||validCelebrations(s.celebrations))&&
    (s.req==null||obj(s.req)&&count(s.req.i)&&validPlan(s.req.st));
}
function inherited(s){
  const n=count(s.reqN)?Math.min(oldIds.length,s.reqN):0;
  const done=Object.fromEntries(oldIds.slice(0,n).map(id=>[id,0]));
  const log={version:1,done,active:"",plans:{},answers:{},read:-1};
  if(oldIds[n]&&s.req?.i===n&&validPlan(s.req.st)){
    const id=oldIds[n];
    const plan=log.plans[id]={...s.req.st};
    if(byId.get(id).fresh&&id!=="quest1"){
      const seen=Array.isArray(s.seen)?s.seen.filter(validSight):[];
      if(isDone(n,plan,{seen}))plan.found=true;
    }
    log.active=id;
    if(s.req.shown)log.read=n;
  }
  return log;
}
function legacyPrefix(t){
  const n=oldIds.findIndex(k=>!own(t.done,k));
  return n<0?oldIds.length:n;
}

// お願いは登録済みの野帳を振り返る課題。依頼を代わりに受注したり、写真を代わりに登録したりしない。
// 先輩に話す途中で別の項目に替えても、最初に頼まれた日、相手、見てきた場所を残す。
export function preserveRequests(s,{enabled,context,save,grant,clock=Date.now}) {
  const log=validTrail(s.trail)?s.trail:inherited(s);
  const done=id=>own(log.done,id);
  const total=()=>Object.keys(log.done).length;
  const originalsEarned=()=>originals.filter(r=>s.veteran||done(r.id));
  const rewards=()=>rewardsFor(originalsEarned());
  function gifts(){
    const max=rewards().posters;
    return originalsEarned().flatMap(({reward:r})=>rewardLines({...r,posters:r?.posters===max?max:0}));
  }
  function keep(){
    s.trail=log;
    s.req=null;s.seen=[];s.reqN=legacyPrefix(log);
    save();
  }
  function allow(id,ctx){
    const r=byId.get(id);
    return !!r&&(done(id)||own(log.plans,id)||ctx.bookCount>=chapters[r.chapter-1].min&&(!r.previous||done(r.previous)));
  }
  function assess(id,ctx=context()){
    const r=byId.get(id);
    if(!r)return null;
    const plan=log.plans[id],completed=done(id),unlocked=allow(id,ctx);
    const start=plan||(!completed&&r.old!=null&&originals[r.old].friend?startRequest(r.old,ctx,clock()):null);
    const {value,goal,unit}=r.measure(ctx,start);
    const ready=!completed&&unlocked&&value>=goal;
    return {r,start,completed,unlocked,ready,active:log.active===id,started:!!plan,
      progress:!unit?"":Math.min(value,goal)+" / "+goal+unit};
  }
  function suggested(ctx){
    if(log.active)return log.active;
    const can=r=>!done(r.id)&&allow(r.id,ctx);
    return requests.find(r=>r.main&&can(r))?.id||requests.find(can)?.id||"";
  }
  function read(){
    if(!enabled())return;
    if(log.read!==total()||!s.trail){log.read=total();keep();}
  }
  function focus(id){
    if(!enabled()||done(id))return false;
    const ctx=context();
    if(!allow(id,ctx))return false;
    const r=byId.get(id);
    if(!own(log.plans,id))log.plans[id]=r.old!=null?startRequest(r.old,ctx,clock()):{t:clock()};
    log.read=total();
    log.active=id;
    keep();
    return true;
  }
  function noteSeen(entry){
    if(!enabled()||!validSight(entry))return;
    let change=false;
    for(const [id,st] of Object.entries(log.plans)){
      const r=byId.get(id);
      if(r?.fresh&&id!=="quest1"&&!st.found&&isDone(r.old,st,{seen:[entry]})){
        st.found=true;
        change=true;
      }
    }
    if(change)keep();
  }
  function finish(id,answer){
    const r=byId.get(id);
    if(r.talk){
      if(!count(answer)||answer>=r.talk.options.length)return false;
      log.answers[id]=answer;
    }
    log.done[id]=clock();
    delete log.plans[id];
    if(log.active===id)log.active="";
    keep();
    grant?.(r);
    return true;
  }
  function report(id,answer){
    if(!enabled()||!assess(id)?.ready)return false;
    return finish(id,answer);
  }
  function firstPage(){
    if(enabled()&&!done("see1"))return finish("see1");
    return false;
  }
  function mark(){
    if(!enabled())return null;
    if(log.active)return assess(log.active).ready?"?":null;
    if(total()===requests.length||log.read===total()&&s.trail)return null;
    return suggested(context())?"!":null;
  }
  // 新形式の台帳に移行した後は、写真を開くたびに過去200件を書き直す必要がない。
  function restore(){
    if(!enabled())return;
    if(!s.trail||s.trail!==log)keep();
    for(const id of Object.keys(log.done))grant?.(byId.get(id));
  }
  const received=()=>requests.filter(r=>done(r.id)).flatMap(r=>{
    const label=rewardLines(r.reward)[0]||(r.points?"調査ポイント　＋"+r.points+"点":"");
    return label?[{id:r.id,title:r.title,label}]:[];
  });
  return {log,total,done,received,assess,suggested,read,focus,noteSeen,report,firstPage,mark,rewards,gifts,restore};
}
