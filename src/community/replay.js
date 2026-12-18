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
    if(frames[i].t<=t)a=i;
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
  if(!tape || (!final && elapsed<(tape.frames.at(-1)?.t??-100)+100))return;
  const ms=elapsed-g.times.prep;
  const rows=g.round.members.map(p=>{
    const result=final?.find(r=>r.id===p.id);
    // 対戦相手の通常札は端末に届かないので、確定前の点数を推測しない。
    const score=result?.points??(!tape.partial||p===g.me?(p.score||g.round.row(p,at)).points:null);
    return [p.name,Math.round(p.x*10)/10,Math.round(p.z*10)/10,+p.it,score,p.catches,p.id,
      Math.round(p.y*10)/10,p.yaw||0,Math.round(elapsed),p.f||0,p===g.me?tape.outfit:null,p.h?1:0,
      p===g.me?visual:p.visual||null];
  });
  const left=final?0:Math.ceil(Math.max(0,tape.duration-ms/1000));
  addFrame(tape,{ms,left,gather:ms<g.times.gather},rows,elapsed);
}
