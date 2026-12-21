// 端末の測位を一つだけ受け取る。停止後の成功・失敗は次の測位に影響させない。
export function locationWatch() {
  let current=null;
  function stop(){
    const pending=current;
    current=null;
    if(pending?.id!=null) {
      try { pending.geo.clearWatch(pending.id); } catch { /* 解除済み */ }
    }
  }
  function start(geo,found,failed){
    stop();
    const request=current={geo};
    const error=e=>{
      if (request!==current) return;
      stop();
      failed(e);
    };
    try {
      request.id=geo.watchPosition(p=>{
        if(request===current)found(p);
      },error,{enableHighAccuracy:true,maximumAge:5000,timeout:15000});
      // 許可の拒否が同期的に返った端末でも監視を残さない。
      if (request!==current && request.id!=null) geo.clearWatch(request.id);
    } catch(e) { error(e); }
  }
  return {start,stop,get active(){return current!==null;}};
}
