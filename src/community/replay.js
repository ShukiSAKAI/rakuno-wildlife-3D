// 観戦に使う情報だけを残す。部屋番号、合言葉、会話は受け取らない。
export function addFrame(tape,m,rows,now){
  const {left,ms,gather,caught,prize,gold}=m;
  tape.start??=now;
  const first=tape.frames[0];
  const stamp=first && Number.isFinite(first.ms) && Number.isFinite(ms)?ms-first.ms:now-tape.start;
  const frame={t:Math.max(tape.frames.at(-1)?.t??0,Math.round(stamp)),rows,left,ms,gather,caught,prize,gold,n:tape.picks.length};
  tape.frames.push(frame);
  return frame;
}
export function frameIndex(frames,t){
  let a=0,b=frames.length;
  while(a+1<b){
    const i=(a+b)>>1;
    if((frames[i].t??frames[i][0])<=t)a=i;
    else b=i;
  }
  return a;
}
export function archive(op,value){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open("walkSpectator",1);
    request.onupgradeneeded=()=>{
      request.result.createObjectStore("index");
      request.result.createObjectStore("tapes");
    };
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      try{
        const tx=db.transaction(["index","tapes"],op==="read"||op==="list"?"readonly":"readwrite");
        const index=tx.objectStore("index"), tapes=tx.objectStore("tapes");
        let query;
        tx.oncomplete=()=>resolve(query?.result);
        tx.onabort=()=>reject(tx.error);
        if(op==="list")query=index.getAll();
        if(op==="read")query=tapes.get(value);
        if(op==="remove"){index.delete(value);tapes.delete(value);}
        if(op==="save"){
          const {id,rule,area,frames}=value;
          const blob=new Blob([JSON.stringify(value)],{type:"application/json"});
          tapes.put(blob,id);
          index.put({id,rule,area,length:frames.at(-1).t,count:frames[0].rows.length,bytes:blob.size},id);
        }
      }catch(e){reject(e);}
      finally{db.close();}
    };
  });
}

export function recordRound(g,elapsed,at,visual,final){
  const tape=g.replay;
  if(!tape)return;
  g.sampleTime=elapsed;
  if(!final && tape.frames.length && elapsed-tape.start<tape.frames.at(-1).t+100)return;
  const ms=elapsed-g.times.prep;
  const rows=g.round.members.map(p=>{
    const result=final?.find(r=>r.id===p.id);
    // 対戦相手の通常札は端末に届かないので、確定前の点数を推測しない。
    const score=result?.points??(!tape.partial||p===g.me?(p.score||g.round.row(p,at)).points:null);
    return [p.name,mm(p.x),mm(p.z),+p.it,score,p.catches,p.id,
      mm(p.y),p.yaw||0,Math.round(elapsed),p.f||0,p===g.me?tape.outfit:null,p.h?1:0,
      p===g.me?visual:p.visual||null];
  });
  const left=final?0:Math.ceil(Math.max(0,tape.duration-ms/1000));
  addFrame(tape,{ms,left,gather:ms<g.times.gather},rows,elapsed);
}

const mm=x=>Math.round(x*1000)/1000;
const fine=x=>Math.round(x*100000)/100000;

// 自分の描画だけを端末に残す。対戦相手や中継の更新頻度には依存しない。
// 時刻、足元xyz、体の向き、歩幅の位相・強さ、空中・上下速度・急襲、
// ワシ、足元からカメラへのxyz、カメラの回転xyzw、画角、視点、跳躍・着地・視線・呼吸、飛行姿勢。
export function recordView(g,camera,yaw,phase,pose,air,swoop,mode){
  const {replay:tape,me,mount,sampleTime}=g;
  if(!tape || !Number.isFinite(tape.start) || !Number.isFinite(sampleTime))return;
  const track=tape.track??=[], t=Math.round(sampleTime-tape.start);
  if(track.length && t-track.at(-1)[0]<16)return;
  const c=camera.position,q=camera.quaternion;
  const row=[t,mm(me.x),mm(me.y),mm(me.z),fine(mount?me.yaw:yaw),mm(phase),mm(pose.amp),+air,
    mm(me.vy),mm(swoop),me.f||0,mm(c.x-me.x),mm(c.y-me.y),mm(c.z-me.z),
    fine(q.x),fine(q.y),fine(q.z),fine(q.w),mm(camera.fov),mode,
    mm(pose.jump),mm(pose.landing),mm(pose.lookX),mm(pose.lookY),mm(pose.breath)];
  if(mount){
    const {phase,wingState}=mount.userData;
    row.push(fine(mount.rotation.x),fine(mount.rotation.z),mm(phase));
    if(wingState)row.push(mm(wingState.open),mm(wingState.flap),mm(wingState.wingTime));
  }
  track.push(row);
}

export function sampleView(track,time,out){
  if(!track?.length)return null;
  const i=frameIndex(track,time),a=track[i],b=track[i+1]||a,dt=b[0]-a[0];
  // 移動先へのワープや、長く中断した区間は、間に存在しない動きを作らない。
  const t=dt>0 && dt<=450 && Math.hypot(b[1]-a[1],b[2]-a[2],b[3]-a[3])<=dt*.09+.2
    ?Math.max(0,(time-a[0])/dt):0;
  const lerp=(j,k=t)=>a[j]+(b[j]-a[j])*k;
  const body=a[10]===b[10]?t:0;
  const turn=b[4]-a[4];
  out.x=lerp(1);out.y=lerp(2);out.z=lerp(3);
  out.yaw=a[4]+Math.atan2(Math.sin(turn),Math.cos(turn))*body;
  out.phase=lerp(5,body);out.amp=lerp(6,body);out.air=!!a[7];
  out.vy=lerp(8,body);out.swoopPose=lerp(9,body);out.f=a[10];
  out.jump=lerp(20,body);out.landing=lerp(21,body);
  out.lookX=lerp(22);out.lookY=lerp(23);out.breath=lerp(24);
  if(out.f){
    const flight=j=>body && b[j]!=null && a[j]!=null?lerp(j):a[j];
    out.tilt=flight(25);out.bank=flight(26);out.wing=flight(27);
    out.open=flight(28);out.flap=flight(29);out.wingTime=flight(30);
  }
  // 同じ向きの回転でも符号が反転することがある。短い側を通り、描画時に正規化する。
  const k=a[19]===b[19]?t:0;
  const sign=a[14]*b[14]+a[15]*b[15]+a[16]*b[16]+a[17]*b[17]<0?-1:1;
  const rotation=j=>a[j]*(1-k)+b[j]*sign*k;
  out.cx=lerp(11,k);out.cy=lerp(12,k);out.cz=lerp(13,k);
  out.qx=rotation(14);out.qy=rotation(15);out.qz=rotation(16);out.qw=rotation(17);
  out.fov=lerp(18,k);out.mode=a[19];
  return out;
}
