import {clamp,mix,ramp} from './sculpt.js'

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const dist=Math.hypot
const detours=[0,.38,-.38,.76,-.76,1.23,-1.23,1.55,-1.55]
const lanes=[1,.78,1.25,-1,-.78,-1.25]

// 同行する個体だけの進路。主人公の座標、速さ、操作や野生個体の目標は変えない。
export function beside({cat,ground,blocked}){
  const state={x:0,y:0,z:0,yaw:0,speed:0,side:1,visible:false,reason:'',sweeps:0}
  let px=0,pz=0,guide=0,travel=0,rest=0,delay=0,braking=false,ready=false,delayReason=''
  const nose=cat?.302:.425,breech=cat?.182:.247,half=cat?.092:.129
  const maxSpeed=cat?5.69:6.1
  function pass(x,z,y,ownerY){
    const h=ground(x,z,y)
    return Number.isFinite(h)&&Math.abs(h-y)<.207&&Math.abs(h-ownerY)<.46&&!blocked(x,z,h)
  }
  function safe(x,z,yaw,base,owner) {
    const dx=x-owner.x,dz=z-owner.z
    const space=dist(dx,dz)
    if(space<.47||space>1.57)return false
    const y=ground(x,z,base)
    if(!Number.isFinite(y)||Math.abs(y-base)>.24||Math.abs(y-owner.y)>.46||blocked(x,z,y))return false
    const s=Math.sin(yaw),c=Math.cos(yaw)
    if(!pass(x-s*nose,z-c*nose,y,owner.y)||!pass(x+s*breech,z+c*breech,y,owner.y)||
      !pass(x+c*half,z-s*half,y,owner.y)||!pass(x-c*half,z+s*half,y,owner.y))return false
    // 胴とリードの間を建物や木で分断しない。高さは足元から各点へ補間する。
    const pad=cat?.109:.143
    for(const side of [-pad,pad]){
      if(blocked(x+c*side-s*nose*.73,z-s*side-c*nose*.73,y)||
         blocked(x+c*side+s*breech,z-s*side+c*breech,y))return false
    }
    const sections=Math.ceil(space/.39)
    for(let i=1;i<sections;i++){
      const t=i/sections
      if(blocked(owner.x+t*dx,owner.z+t*dz,mix(owner.y,y,t)))return false
    }
    return true
  }
  function suspend(reason){
    state.visible=false;state.reason=reason;state.speed=0;ready=false
    return state
  }
  function reset(){
    delay=0;state.side=1;state.sweeps=0;travel=0
    return suspend('')
  }
  function step(dt,owner){
    const {x,y,z,yaw,narrow=false}=owner
    const time=clamp(dt,.0001,.05)
    const vx=ready?(x-px)/time:0,vz=ready?(z-pz)/time:0
    const walk=dist(vx,vz)
    px=x;pz=z
    if(owner.pause)return suspend(owner.pause)
    if(!Number.isFinite(x+y+z+yaw))return suspend('準備中')
    if(walk>6.5||owner.speed>6.5){delay=walk>24?.68:.36;delayReason='速い移動中'}
    else delay=Math.max(0,delay-time)
    if(delay>0)return suspend(delayReason)
    if(!ready)guide=yaw
    else if(walk>.08)guide=Math.atan2(-vx,-vz)
    const s=Math.sin(guide),c=Math.cos(guide)
    const longitudinal=ready?-(state.x-x)*s-(state.z-z)*c:0
    const lateral=ready?(state.x-x)*c-(state.z-z)*s:0
    // 折り返しは人を横切らず、近い手へつなぐ。
    if(state.side*lateral<-.19)state.side*=-1
    const margin=narrow?(cat?.645:.713):(cat?.721:.861)
    const wander=owner.still?0:Math.sin(travel*(cat?1.13:.83))*(cat?.044:.073)
    const offset=margin+wander
    const forward=(cat?-.055:.057)+(owner.still?0:Math.sin(travel*.69)*.064)
    let aimX,aimZ,found=false
    const atRest=walk<.015
    if(atRest&&ready&&dist(state.x-x,state.z-z)<1.21&&Math.abs(lateral)>.50&&Math.abs(longitudinal)<.67){
      // 停止したら「定位置」へ吸い寄せない。並べる所に足を着けて待つ。
      aimX=state.x;aimZ=state.z;found=true
    }else{
      for(const lane of lanes){
        const side=state.side*lane
        const ax=x+c*offset*side-s*forward,az=z-s*offset*side-c*forward
        if(!safe(ax,az,guide,y,owner))continue
        aimX=ax;aimZ=az;found=true
        if(!ready)state.side=Math.sign(side)
        break
      }
    }
    if(!ready){
      if(!found)return suspend('足場を確認中')
      state.x=aimX;state.z=aimZ;state.y=ground(aimX,aimZ,y)
      state.yaw=guide+state.side*(cat?.19:.102)
      state.speed=0;state.visible=true;state.reason=''
      braking=false;rest=0;ready=true
      return state
    }
    if(!found){aimX=state.x;aimZ=state.z}
    const ex=aimX-state.x,ez=aimZ-state.z
    const error=dist(ex,ez)
    const vxGoal=vx+(ex-vx*time)*5.35,vzGoal=vz+(ez-vz*time)*5.35
    const desired=found?Math.min(maxSpeed,dist(vxGoal,vzGoal)):0
    const face=desired>.04?Math.atan2(-vxGoal,-vzGoal):state.yaw
    const delta=wrap(face-state.yaw)
    const movingAway=Math.cos(delta)<-.24
    if(!atRest){rest=0;braking=false}
    else{
      rest+=time
      if(error<.09||movingAway||rest>.42)braking=true
    }
    // その場で反転した主人公と同じ方向に、小さく弧を描いて折り返す。
    const reverse=ramp(2.45,2.97,Math.abs(delta))*ramp(.08,1.7,walk)
    const inside=(state.x-x)*Math.cos(state.yaw)-(state.z-z)*Math.sin(state.yaw)
    const steer=reverse>.73?Math.abs(delta)*(Math.sign(inside)||1):delta
    const yawStep=((cat?10.2:8.5)+11.8*ramp(.42,1.57,Math.abs(steer))*ramp(.13,2.6,walk))*time
    const yawNext=state.yaw+(braking?0:clamp(steer,-yawStep,yawStep))
    const pace=braking?0:Math.max(desired*ramp(-.42,.68,Math.cos(delta)),Math.min(3.5,walk*.8,state.speed))
    const accel=pace<state.speed?(cat?24.3:21.5):(cat?17.4:19.2)
    const speed=state.speed+clamp(pace-state.speed,-accel*time,accel*time)
    const stride=speed*time
    const startYaw=state.yaw
    let distance=0
    if(stride>.00005){
      // 前方が塞がった場合のみ短い扇状の候補を調べる。高速でも一度に障害物を越えない。
      for(const turn of detours){
        const heading=yawNext+turn*state.side
        const stepLength=stride*(1-.23*Math.abs(turn))
        const dx=-Math.sin(heading)*stepLength,dz=-Math.cos(heading)*stepLength
        const nx=state.x+dx,nz=state.z+dz
        const nextYaw=startYaw+clamp(wrap(heading-startYaw),-yawStep,yawStep)
        if(!safe(nx,nz,nextYaw,state.y,owner))continue
        const slices=Math.ceil(stepLength/.087)
        let free=true
        for(let k=1;k<slices;k++)if(!pass(state.x+dx*k/slices,state.z+dz*k/slices,state.y,y)){free=false;break}
        if(!free)continue
        state.x=nx;state.z=nz;state.y=ground(nx,nz,state.y);state.yaw=nextYaw
        distance=stepLength
        if(turn)state.sweeps++
        break
      }
    }
    if(!distance){
      if(safe(state.x,state.z,yawNext,state.y,owner))state.yaw=yawNext
      else if(!safe(state.x,state.z,state.yaw,state.y,owner)){
        delay=.16;delayReason='足場を確認中'
        return suspend(delayReason)
      }
    }
    state.speed=distance/time
    travel+=distance
    return state
  }
  return {step,reset,state}
}
