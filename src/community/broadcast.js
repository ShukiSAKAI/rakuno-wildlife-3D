import {frameIndex} from "./replay.js";
import {TIMES} from "../games/tag/tag-match.js";

// 小さな名札は選手の真上だけに出す。追跡中は近くの空きも探す。
// 順位表などで隠れるときに、離れた別の選手に名前が付かないようにする。
const offsets=[0,-12,12,-24,24];
export function labelSpot(rect, occupied, x, y, w, h, tracking=false) {
  const fits=(cx,cy)=>cx-w/2>=2 && cy-h/2>=2 && cx+w/2<=rect.width-2 && cy+h/2<=rect.height-2 &&
    !occupied.some(b=>Math.abs(b.x-cx)*2<b.w+w+4 && Math.abs(b.y-cy)*2<b.h+h+4);
  if(fits(x,y))return {x,y,w,h};
  if(!tracking)return null;
  let spot=null,distance=Infinity;
  for(const dy of offsets)for(const dx of offsets){
    const d=dx*dx+dy*dy;
    if(d<distance && fits(x+dx,y+dy)){
      spot={x:x+dx,y:y+dy,w,h};
      distance=d;
    }
  }
  return spot;
}

// 受信時刻で位置を進めると100ms更新の選手が150msの配信ごとに加減速する。
// 全員を同じ試合時計で描く。通信が遅れたときだけ短く予測し、長い途絶では止める。
const BUFFER=220, COAST=85;
export function liveTime(clock,frame,now){
  const offset=frame.t-now;
  if(clock.frame!==frame){
    if(clock.offset==null || Math.abs(offset-clock.offset)>450)clock.offset=offset;
    else clock.offset+=Math.max(-1,Math.min(1,offset-clock.offset));
    clock.frame=frame;
  }
  return Math.max(0,now+clock.offset-BUFFER);
}

export function timeline(tape,time){
  const frames=tape.frames;
  const index=frameIndex(frames,time);
  const center=frames[index];
  // 選手自身の記録は端末時刻、観客席の記録は準備時間込みの中継時刻。
  const at=tape.self ? time+(frames[0].rows[0]?.[9]??0)
    : Number.isFinite(center.ms)?center.ms+TIMES.prep+time-center.t:time;
  return {frames,index,at};
}

function continuous(a,b){
  if(!a || !b)return false;
  const span=b[9]-a[9];
  return span>0 && span<=450 && Math.hypot(b[1]-a[1],b[2]-a[2])<=span*.09;
}

// 記録間の速度もつなぐ。折り返しでは速度をゼロにし、記録を越えて進まない。
function slope(a,b){
  return a*b>0 ? 2*a*b/(a+b) : 0;
}
function curved(a,b,before,after,key,f,span,out){
  const d=b[key]-a[key];
  const start=before?.[key]!=null?slope(d,(a[key]-before[key])*span/(a[9]-before[9])):d;
  const end=after?.[key]!=null?slope(d,(after[key]-b[key])*span/(after[9]-b[9])):d;
  const k=3*d-2*start-end, l=start+end-2*d;
  if(key===7)out.vy=(start+f*(2*k+3*f*l))*1000/span;
  return a[key]+f*(start+f*(k+f*l));
}

export function poseAt({frames,index,at},slot,row,out,live){
  let left,right,previous,next;
  for(let i=Math.max(0,index-3);i<=Math.min(index+4,frames.length-1);i++){
    const rows=frames[i].rows;
    const r=rows[slot]?.[6]===row[6]?rows[slot]:rows.find(q=>q[6]===row[6]);
    if(!r||!Number.isFinite(r[9]))continue;
    if(r[9]>at){
      if(!right){right=r;if(live)break;}
      else if(r[9]>right[9]){next=r;break;}
      continue;
    }
    if(left && r[9]>left[9])previous=left;
    left=r;
  }
  let a=left||right||row,b=right;
  if(!b && previous && live){b=a;a=previous;}
  const span=b?b[9]-a[9]:0;
  const smooth=continuous(a,b);
  if(!smooth)a=left||right||row;
  const f=smooth?Math.max(0,Math.min(at-a[9],span+(live?COAST:0))/span):0;
  out.x=a[1];out.z=a[2];out.y=a[7]??-100;out.yaw=a[8];out.vy=0;
  if(smooth){
    if(live){
      out.x+=(b[1]-a[1])*f;
      out.z+=(b[2]-a[2])*f;
      if(a[7]!=null && b[7]!=null){
        out.y+=(b[7]-a[7])*f;
        out.vy=(b[7]-a[7])*1000/span;
      }
    }else{
      const before=continuous(previous,a)?previous:null,after=continuous(b,next)?next:null;
      out.x=curved(a,b,before,after,1,f,span,out);
      out.z=curved(a,b,before,after,2,f,span,out);
      if(a[7]!=null && b[7]!=null)out.y=curved(a,b,before,after,7,f,span,out);
    }
    const turn=b[8]-a[8];
    out.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,f);
  }
  return a;
}

// 追いかけっこは二人を一緒に映す。遠い相手しかいなければ首位を追う。
export function highlights(rows,rule,live){
  const lead=rows.reduce((best,p)=>p[4]>best[4]?p:best);
  const runners=rows.filter(p=>!p[3]);
  let gap=32, pair;
  if(!live.gather)for(const hunter of rows){
    if(!hunter[3])continue;
    for(const runner of runners){
      const d=Math.hypot(hunter[1]-runner[1],hunter[2]-runner[2]);
      if(d<gap){gap=d;pair={subject:runner,other:hunter};}
    }
  }
  if(!live.gather && rule==="grow" && runners.length===1)return {...pair,subject:runners[0],last:true};
  if(pair && gap<10)return pair;
  for(const [x,z] of live.gold||[]){
    const crowd=rows.filter(p=>!p[3] && Math.hypot(p[1]-x,p[2]-z)<22);
    if(crowd.length>=2)return {subject:crowd[0],other:crowd[1],crowd:crowd.length};
  }
  return pair||{subject:rows.find(p=>p[10])||lead};
}

export function report(state,rows,rule,live,now){
  const lead=rows.reduce((best,p)=>p[4]>best[4]?p:best);
  const event=live.caught, prize=live.prize;
  let text="";
  if(event && event.at!==state.catchAt){
    const by=rows.find(p=>p[6]===event.by),to=rows.find(p=>p[6]===event.target);
    if(by && to)text=by[0]+" が "+to[0]+" を捕まえた！";
    state.catchAt=event.at;
  }
  if(prize && prize.at!==state.prizeAt){
    const winner=rows.find(p=>p[6]===prize.id);
    if(winner && !text)text=winner[0]+(prize.red?" が鬼専用札を獲得！":" が金札を獲得！");
    state.prizeAt=prize.at;
  }
  if(!live.gather && rule==="grow" && !state.last && rows.filter(p=>!p[3]).length===1){
    state.last=true;text="最後の逃走者は "+rows.find(p=>!p[3])[0]+"！";
  }
  if(!text && state.lead && state.lead!==lead[6] && now>=state.quiet &&
    !rows.some(p=>p!==lead && p[4]===lead[4]))text=lead[0]+" が首位に！";
  state.lead=lead[6];
  if(text){state.text=text;state.until=now+2900;state.quiet=now+8500;}
  return text;
}
