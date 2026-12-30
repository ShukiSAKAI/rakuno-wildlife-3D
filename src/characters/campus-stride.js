// 通常の散歩では、肘を曲げて歩幅に合わせて腕を振る。走りや騎乗の姿勢は元の処理に任せる。
const {abs, sin, cos, atan2, atan, sqrt, hypot, min, max, PI} = Math
const ease = (v, lo, hi) => {
  const t=min(1,max(0,(v-lo)/(hi-lo)))
  return t*t*(3-2*t)
}
const blend=(a,b,t)=>a+(b-a)*t
const beat=2.68
const settle=.14, restart=.135

// 靴底のかかとからつま先へ、地面を押す点を移す。
function swing(f,q,amount){
  const t=abs(q), lift=(1-cos(q))*.5
  const heel=ease(-q,.16,1.36)*(1-ease(-q,1.86,2.91))
  const toe=ease(q,.16,1.83)*(1-ease(q,2.13,3.09))
  // 早足で膝が伸び切る前にかかとからつま先へ移る。接地点と歩く速さを保つ。
  const brisk=ease(amount,.72,1)
  const angle=amount*(blend(.43,.64,brisk)*heel-blend(.98,1.21,brisk)*toe-.23*ease(t,2.54,PI))
  const reach=q>0?q-.34*max(0,t-1.18)**2:q+.64*max(0,t-1.08)**2
  const arc=blend(reach/beat,.388*sin(q)+.066*lift*lift,ease(t,q>0?1.93:1.4,3.12))
  const edge=angle>=0 ? .094 : -.187
  f.z=arc*amount-edge*(cos(angle)-1)+.119*sin(angle)
  f.pitch=angle
  f.lift=amount*1.18*(.078+.036*sin(q))*(q>0?ease(q,1.91,2.80):ease(-q,1.22,2.83))
}
function putDown(f,elapsed,first,quiet){
  const duration=quiet ? .062 : settle
  const from=first ? 0 : duration
  const t=ease(elapsed,from,from+duration)
  f.z=f.restZ*(1-t)
  f.pitch=f.restPitch*(1-t)
  f.lift=f.restLift*(1-t)+min(.012,abs(f.restZ)*.20)*sin(PI*t)
}

// 前後の高低差が大きいときは段板の上面、小さいときは傾斜に靴を合わせる。
function surface(f,actor,leg,ground){
  const x=leg.position.x,y=actor.position.y,a=sin(actor.rotation.y),b=cos(actor.rotation.y)
  const sample=z=>{
    const h=ground(actor.position.x+b*x+a*z,actor.position.z-a*x+b*z,y)-y
    return Number.isFinite(h)&&abs(h)<.39?h:0
  }
  const c=cos(f.pitch),s=sin(f.pitch)
  const heel=max(.152,.152*c-.098*s,.095*c-.119*s)
  const toe=min(-.198,-.198*c-.111*s,-.187*c-.119*s)
  const back=sample(f.z+heel),front=sample(f.z+toe)
  const step=abs(back-front)>.25*(heel-toe)
  f.slope=step?0:(back-front)/(heel-toe)
  // 縁だけが段板に触れたら靴を水平にして、靴底の平らな所まで段に載せる。
  if(step){
    const edgeBack=sample(f.z+.152),edgeFront=sample(f.z-.198)
    if(edgeBack>sample(f.z+.094)+.06)f.z+=.059
    else if(edgeFront>sample(f.z-.186)+.06)f.z-=.013
    f.ground=max(edgeFront,edgeBack)
  }else f.ground=back-f.slope*heel
  f.step=step
}
function ankle(f,cross,shoes){
  const pitch=f.step?0:f.pitch
  const normal=hypot(1,f.slope),along=normal*cos(pitch),edge=normal*sin(pitch)
  const down=hypot(along,cross)
  // 足首から見た靴底の断面を地面に投影する。草履は角に丸みがあり、ふつうの靴だけかかとが張り出す。
  const bottom=shoes==="zori"
    ? .0945*down+max(.0765*edge,-.1565*edge)+.020*hypot(down,edge)
    : !shoes||shoes==="shoes"
    ? max(.119*down+max(.094*edge,-.186*edge),.112*down-.196*edge,.110*down-.197*edge,.098*down+.152*edge)
    : max(.119*down+max(.095*edge,-.187*edge),.107*down-.198*edge)
  f.height=f.ground+bottom+f.lift+.0008
  f.roll=atan2(cross,along)
  f.angle=pitch-atan(f.slope)
  return f.height+sqrt(max(.001,.7599**2-f.z*f.z))
}
function bend(leg,f,hipY,weight){
  const y=hipY-f.height
  const knee=Math.acos(max(-1,min(1,(y*y+f.z*f.z-.37**2-.39**2)/(2*.37*.39))))
  const hip=atan2(-f.z,y)+atan2(.39*sin(knee),.37+.39*cos(knee))
  leg.rotation.x=blend(leg.rotation.x,hip,weight)
  leg.userData.knee.rotation.x=blend(leg.userData.knee.rotation.x,-knee,weight)
  leg.userData.ankle.rotation.set((f.angle+knee-hip)*weight,0,f.roll*weight)
}

export function createCampusStride(ground,cover=()=>0){
  const feet=[{},{}]
  let actor=null,phase=0,elapsed=1,power=0,span=1,lead=0,quiet=false
  let resume=1,arrival=1
  function pose(p){
    const {legs,body,arms,head,upper,shoes}=p.userData.rig
    const wave=sin(phase),cross=cos(phase)
    const weight=ease(arrival,0,.14)
    const drive=ease(power,0,1)
    const effort=drive*span
    const [left,right]=feet
    for(let i=0;i<2;i++){
      const side=i?1:-1,foot=feet[i]
      if(!elapsed){
        swing(foot,atan2(side*wave,side*cross),effort)
        if(resume<restart){
          const t=ease(resume,0,restart)
          foot.z=blend(foot.oldZ,foot.z,t)
          foot.pitch=blend(foot.oldPitch,foot.pitch,t)
          foot.lift=blend(foot.oldLift,foot.lift,t)
        }
      }
      else if(elapsed<settle*2)putDown(foot,elapsed,i===lead,quiet)
      else foot.z=foot.pitch=foot.lift=0
      surface(foot,p,legs[i],ground)
    }
    const grade=(right.ground-left.ground-(right.z-left.z)*(left.slope+right.slope)*.5)/.21
    const across=left.step||right.step||abs(grade)>.25?0:grade
    // 停止直後に再び歩き出したときも、少なくとも片方の足は地面を支える。
    const lift=min(left.lift,right.lift)
    left.lift-=lift
    right.lift-=lift
    const high=min(ankle(left,across,shoes),ankle(right,across,shoes))
    // 足の届く範囲で腰だけを下げる。体型・脚の長さ・主人公の位置はそのまま。
    const hipY=min(high,.88-(.026+.063*wave*wave)*effort+max(0,min(left.ground,right.ground)))
    const {x,y,z}=p.position
    body.position.y=blend(body.position.y,hipY-.88+cover(x,z,y),weight)
    bend(legs[0],left,hipY,weight);bend(legs[1],right,hipY,weight)
    const swingWeight=drive*sqrt(span)*(quiet ? .62 : 1)
    const roll=quiet?0:-.037*cross*swingWeight
    function turn(part,x,y,z){
      const r=part.rotation
      r.set(blend(r.x,x,weight),blend(r.y,y,weight),blend(r.z,z,weight))
    }
    turn(upper,-.012*swingWeight,-.078*wave*swingWeight,roll)
    const rest=p.userData.walkPose
    turn(head,rest.lookX+.014*swingWeight,rest.lookY+.055*wave*swingWeight,-roll*.62)
    for(let i=0;i<2;i++){
      const side=i?1:-1,arm=arms[i],reach=side*sin(phase-.143)
      turn(arm,(.51*reach-.23)*swingWeight,0,
        side*blend(.045+rest.breath*.012,.179,swingWeight))
      turn(arm.userData.elbow,blend(.08,.58+.095*max(0,reach)+.02*side*cross,swingWeight),
        side*.125*swingWeight,-side*.052*swingWeight)
    }
  }
  return function prepare(p,standardPhase,dt,distance,speed,allowed,reduced){
    // 本編は足首の前後だけをリセットするため、前に付けた横の傾きを乗り物などに渡さない。
    if(actor===p)for(const leg of p.userData.rig.legs)leg.userData.ankle.rotation.z=0
    if(!allowed||speed>4.5+.001||p.userData.gesture||!p.userData.rig){
      actor=null
      return
    }
    if(actor!==p){
      const prior=p.userData.walkPose
      actor=p;phase=standardPhase-distance*1.95;elapsed=1;span=1;resume=1
      power=prior?.amp>.45?1:0
      arrival=power||prior?.jump>.02||prior?.landing>.02?0:1
    }
    arrival+=dt
    quiet=reduced
    if(distance>.000005){
      const target=min(1,.38+.62*speed/4.5)
      if(elapsed>=settle*2)span=target
      else if(elapsed>0){
        for(const f of feet){f.oldZ=f.z;f.oldPitch=f.pitch;f.oldLift=f.lift}
        resume=0
      }
      resume+=dt
      elapsed=0
      span+=max(-dt*3.2,min(dt*4.8,target-span))
      phase=(phase+distance*beat/span)%(2*PI)
      power=min(1,power+dt/.165)
    }else{
      if(!elapsed){
        lead=feet[1].lift>feet[0].lift?1:0
        for(const f of feet){f.restZ=f.z;f.restPitch=f.pitch;f.restLift=f.lift}
      }
      elapsed+=dt
      power=max(0,power-dt/(quiet ? .124 : settle*2))
    }
    pose.phase=phase
    return pose
  }
}
