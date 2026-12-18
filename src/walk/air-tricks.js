// 散歩中だけ使う技。残り回数は「着地」で戻し、窓の開閉や他の技に切り替えただけでは増やさない。
export const skyKeys={KeyC:"dive", KeyZ:"glide",KeyX:"dash",KeyI:"lift",Digit0:"hold"};
export const skyNames={dive:"急降下",glide:"滑空",dash:"ダッシュ",lift:"上昇",hold:"静止",leap:"大跳び"};
const minStep=(a,b,t)=>a+(b-a)*(1-Math.exp(-t));
export function airTricks() {
  let mode="",used=0,still=0,up=false,remaining=0;
  const cancel=()=>{mode="";remaining=0;};
  const land=()=>{cancel();used=still=0;up=false;};
  function activate(what,power,grounded,vy) {
    if(what==="lift"&&grounded)what="leap";
    if(!power[what]||grounded!==(what==="leap"))return null;
    if(what===mode&&what!=="dash"){cancel();return vy;}
    switch(what) {
      case "leap": cancel();return 11.8;
      case "dive": mode="dive";return Math.min(-6,vy);
      case "glide": mode="glide";return vy;
      case "lift":
        if(up)return null;
        up=true;cancel();return 12.3;
      case "hold":
        if(still>=4)return null;
        mode="hold";return 0;
      case "dash":
        if(used>=power.dash||mode==="dash"&&remaining>.22)return null;
        used++;mode="dash";remaining=.34;
        return 0;
      default:return null;
    }
  }
  // 先に水平速度を決め、建物の衝突判定には歩行と同じ関数を使う。
  function velocity(dt,power,forward) {
    if(mode==="glide")return power.fast&&forward ? 22 : 13.5;
    if(mode==="dash")return 26*Math.min(1,remaining/dt);
    return 0;
  }
  function vertical(dt,vy,gravity){
    if(mode==="dive")return minStep(vy,-24,dt*11);
    if(mode==="hold"){
      still=Math.min(4,still+dt);
      if(still>=4)cancel();
      return 0;
    }
    if(mode==="dash") {
      remaining-=dt;
      if(remaining<=0)cancel();
      return 0;
    }
    const fall=vy-dt*14*(vy<0?gravity:1);
    if(mode!=="glide"||fall>=-2.1)return fall;
    return Math.max(-5,minStep(Math.min(vy,-2.1),-2.1,dt*14));
  }
  return {activate,velocity,vertical,land,cancel,get current(){return mode;},get left(){return {dash:used,hold:4-still,lift:!up};}};
}

// 遠くから個体名や正確な場所は明かさない。絞り込み、伏せた課題、位置を動かした目印を優先する。
export function scanDirection(records,info,player) {
  let distance=180,dir;
  for(const o of records){
    if(o.moved)continue;
    const dx=o.x-player.x,dz=o.z-player.z;
    const d=Math.hypot(dx,dz);
    if(!(d<distance))continue;
    const s=info(o);
    if(!s?.eligible||s.owns||s.hidden||s.goal&&!s.active)continue;
    distance=d;dir=Math.atan2(-dx,-dz);
  }
  return dir==null?null:{yaw:dir,close:distance<30};
}
