// 高さは毎段同じ。ジャンプ回数と着地の判定は糸と共通の移動処理が担う。
export function walkJumpSpeed(air, jump) {
  return air.leap ? 11.8 : 5 * jump;
}

// 鳥類のごほうびで落下だけをゆるやかにする。
export function walkFall(dt, vy, gravity) {
  return vy - dt * 14 * (vy < 0 ? gravity : 1);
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
