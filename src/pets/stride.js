import {v,clamp,mix,ease,ramp} from './sculpt.js'

// 距離で進む足運び。接地中の肉球は世界座標に残し、離地してから次の着地点へ送る。
// 前脚の肘は後ろ、後脚の膝は前に折れる。つま先と手首を先に決めてから二つの節を解く。
const tau=2*Math.PI
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const pulse=(t,a,b,c,d)=>ramp(a,b,t)*ramp(d,c,t)
const walk=[0,.5,.23,.73],trot=[0,.5,.5,1],bound=[0,.16,.54,.70]

function limb(leg){
  const {points,bones,front}=leg
  const [a,b,c,d]=points.map(p=>p.clone())
  const axes=points.slice(1).map((p,i)=>p.clone().sub(points[i]))
  const [upper,shin,wrist]=axes.map(t=>t.length())
  axes.forEach(t=>t.normalize())
  const aim=v(),hinge=v(),normal=v()
  function part(index,start,end){
    const bone=bones[index]
    bone.position.copy(start)
    bone.quaternion.setFromUnitVectors(axes[index],aim.subVectors(end,start).normalize())
  }
  function solve(body,x,y,z,lift,pitch,back,shoulder){
    a.copy(points[0]).sub(body.bindPoint).applyQuaternion(body.quaternion).add(body.position)
    a.z+=shoulder
    d.set(x,y+points[3].y+lift,z)
    // 犬の後ろ足は足先より上の飛節が後方に張り出す。
    normal.subVectors(a,d).normalize()
    normal.z+=front?-.14+back*.17:.63+back*.21
    c.copy(d).addScaledVector(normal.normalize(),wrist)
    let len=Math.max(.001,hinge.subVectors(c,a).length())
    if(len>upper+shin-.001){
      // 踏み込みの深い一歩は、肩甲骨も動かして膝だけが伸び切るのを避ける。
      a.addScaledVector(hinge,(len-upper-shin+.001)/len)
      len=Math.max(.001,hinge.subVectors(c,a).length())
    }
    hinge.multiplyScalar(1/len)
    const f=(upper*upper-shin*shin+len*len)/(2*len)
    const bend=Math.sqrt(Math.max(.000008,upper*upper-f*f))
    normal.set(0,hinge.z,-hinge.y).normalize()
    b.copy(a).addScaledVector(hinge,f).addScaledVector(normal,front?bend:-bend)
    part(0,a,b);part(1,b,c);part(2,c,d)
    bones[3].position.copy(d)
    bones[3].rotation.x=pitch
  }
  return {leg,solve,worldX:0,worldZ:0,phase:0,stand:false,lift:0,ground:0,settle:0,
    planted:false,restX:0,restZ:0,restLift:0,restPitch:0,lx:points[3].x,lz:points[3].z,pitch:0}
}

export function makeStride(rig,ground){
  const {cat,mesh,body,head,neck,tail,ears,lids,legs}=rig
  const feet=legs.map(limb)
  let phase=0,clock=0,lastYaw=0,initialized=false,idle=0,speed=0,turn=0
  let roll=0,slope=0,attention=0,sniff=0
  const rate=cat?.76:1
  function reset(){
    initialized=false;idle=0;speed=0;turn=0;phase=0;roll=0;slope=0;sniff=0;attention=0
    for(const p of feet){
      p.stand=false;p.planted=false;p.release=false;p.settle=0;p.lift=0;p.pitch=0
      // 走行や騎乗から戻った最初の一歩に、待機前の脚の開きを持ち越さない。
      p.lx=p.leg.points[3].x;p.lz=p.leg.points[3].z
    }
  }
  function height(x,z,y){
    const n=ground(x,z,y)
    return Number.isFinite(n)?clamp(n-y,-.21,.21):0
  }
  function pose(dt,state,reduced=false){
    const {x,y,z,yaw,side}=state
    const sn=Math.sin(yaw),cs=Math.cos(yaw)
    const advance=!initialized?0:Math.hypot(x-mesh.position.x,z-mesh.position.z)
    const pivot=initialized?angle(yaw-lastYaw):0
    const seconds=Math.max(dt,1e-4)
    lastYaw=yaw
    mesh.position.set(x,y,z)
    mesh.rotation.y=yaw
    const stopped=advance<.00008&&Math.abs(pivot)<.0005
    const travelled=advance+Math.abs(pivot)*.105*rate
    const gain=1-Math.exp(-22*seconds)
    speed=mix(speed,clamp(travelled/seconds,0,6.3),gain)
    turn=mix(turn,clamp(pivot/seconds,-5,5),gain)
    const dash=ramp(2.15*rate,4.25*rate,speed)
    const jog=ramp(.63*rate,1.96*rate,speed)
    const move=ramp(.008,.42*rate,speed)
    const stride=rate*(.40+.34*jog)+(.60+.22*(1-rate))*dash
    const duty=.615-.197*jog-.187*dash
    const reach=stride*duty*.5*move
    phase=(phase+travelled/stride)%1
    const wave=tau*phase
    clock+=dt
    idle=stopped?idle+dt:0
    for(let i=0;i<4;i++){
      const foot=feet[i],leg=foot.leg,home=leg.points[3]
      const offset=mix(mix(walk[i],trot[i],jog),bound[i],dash)
      const ph=(phase+offset)%1
      const stance=ph<duty
      const sign=leg.side
      let lx=home.x,lz=home.z,rise=0,pitch=0
      if(stopped){
        if(!foot.settle){
          foot.restX=foot.lx;foot.restZ=foot.lz;foot.restLift=foot.lift;foot.restPitch=foot.pitch
          foot.settle=1
        }
        const settle=ease((idle-(i===1||i===2?.095:0))/.184)
        const shift=Math.min(.036*rate,Math.hypot(foot.restZ-lz,foot.restX-lx)*.46)
        lx=mix(foot.restX,lx,settle);lz=mix(foot.restZ,lz,settle)
        rise=foot.restLift*(1-settle)+Math.sin(Math.PI*settle)*shift
        pitch=foot.restPitch*(1-settle)
        foot.stand=false;foot.release=false
      }else{
        foot.settle=0
        if(stance){
          if(foot.planted){
            const dx=foot.worldX-x,dz=foot.worldZ-z
            lx=cs*dx-sn*dz;lz=sn*dx+cs*dz
            // 加速や旋回で体が先へ進んだときは、足先を地面上で引きずらず少し早く離す。
            if(Math.abs(lx-home.x)>.053*rate||Math.abs(lz-home.z)>.172*rate)foot.release=true
          }else lz+=reach*(2*ph/duty-1)
          if(foot.release){
            lx=home.x;lz=home.z+reach
            rise=.018*rate;pitch=-.25
          }
          foot.stand=!foot.release
        }else{
          foot.release=false
          const f=(ph-duty)/(1-duty),swing=Math.sin(Math.PI*f)
          const exit=.38*(1-duty)/duty*f*(1-f)*(1-2*f)
          lz+=reach*(1-2*ease(f)+exit)
          lx+=sign*.012*rate*swing*move
          rise=rate*(.052+.019*jog+.042*dash)*swing*move
          pitch=(-.66+.76*f)*swing*move
          foot.stand=false
        }
      }
      foot.lx=lx;foot.lz=lz;foot.lift=rise;foot.pitch=pitch;foot.phase=ph
      foot.planted=foot.stand||stopped&&rise<.0001
      foot.worldX=x+cs*lx+sn*lz;foot.worldZ=z-sn*lx+cs*lz
      foot.ground=height(foot.worldX,foot.worldZ,y)
      // 指先や肉球の後ろだけ段に触れているとき、平らな部分まで足を載せる。
      const pad=cat?.023:.034
      const front=height(foot.worldX-sn*pad*2.04,foot.worldZ-cs*pad*2.04,y)
      const rear=height(foot.worldX+sn*pad*1.03,foot.worldZ+cs*pad*1.03,y)
      foot.edge=Math.max(front,rear)>foot.ground+.033
      if(foot.edge){
        let shift=0
        if(rear>front)shift=pad*1.43
        else if(height(foot.worldX-sn*pad*1.41,foot.worldZ-cs*pad*1.41,y)<front-.033)shift=-pad*.64
        foot.lz+=shift
        foot.worldX+=sn*shift;foot.worldZ+=cs*shift
        foot.ground=Math.max(front,rear)
      }
    }
    const [lf,rf,lr,rr]=feet
    const average=(lf.ground+rf.ground+lr.ground+rr.ground)*.25
    const tilt=(lf.ground+rf.ground-lr.ground-rr.ground)*.5
    const lean=(rf.ground+rr.ground-lf.ground-lr.ground)*.5
    const sep=(lf.lz+rf.lz-lr.lz-rr.lz)*-.5
    const along=clamp(Math.atan2(tilt,Math.max(sep,.21*rate)),-.48,.48)
    // 四つの足の高低差から、地面の前後と左右の傾きを分ける。
    // 前脚と後脚で歩幅の違うときにも、横向きの傾きに前後の差を混ぜない。
    const frontX=(lf.lx+rf.lx-lr.lx-rr.lx)*.5
    const sideX=(rf.lx+rr.lx-lf.lx-lr.lx)*.5
    const sideZ=(rf.lz+rr.lz-lf.lz-lr.lz)*.5
    const area=sideX*sep+sideZ*frontX
    const gx=area>.004?(lean*sep+tilt*sideZ)/area:0
    const gz=area>.004?(lean*frontX-tilt*sideX)/area:0
    const residual=lf.ground-rf.ground-gx*(lf.lx-rf.lx)-gz*(lf.lz-rf.lz)
    const flat=!lf.edge&&!rf.edge&&!lr.edge&&!rr.edge&&Math.abs(residual)<.012&&Math.hypot(gx,gz)<.32
    const padPitch=flat?-Math.atan(gz):0
    const padRoll=flat?Math.atan(gx*Math.cos(padPitch)):0
    const padRise=flat?Math.hypot(1,gx,gz)-1:0
    const across=clamp(Math.atan2(lean,cat?.091:.143),-.33,.33)
    slope=mix(slope,along,initialized?gain:1);roll=mix(roll,across,initialized?gain:1)
    const life=reduced?0:1
    const bounce=mix(.008*Math.sin(2*wave-.34),.019*Math.sin(wave-.98),dash)
    const pitch=mix(.014*Math.cos(2*wave),.095*Math.cos(wave-.75),dash)
    const breathing=(1-move)*.0024*Math.sin(clock*3.1)*life
    body.position.copy(body.bindPoint)
    body.position.y+=average+rate*(breathing+(bounce-.009-.025*dash)*move)
    body.rotation.set(slope+pitch*move,Math.sin(wave)*move*.022,roll+Math.sin(wave)*move*.025-turn*.019)
    for(const p of feet){
      const normalized=(p.lz-p.leg.points[3].z)/(.153*rate)
      const lift=p.lift
      const paw=p.leg.points[3]
      p.solve(body,p.lx,p.ground+paw.y*padRise,p.lz,lift,p.pitch+padPitch,normalized,normalized*(.010+.034*dash)*rate)
      p.leg.bones[3].rotation.z=padRoll
    }
    // 止まった直後に頭まで静止させず、少し遅れて地面のにおいを嗅ぐか飼い主を見上げる。
    const moment=idle%11
    const pause=ramp(.20,.60,idle)
    const look=(cat?pulse(moment,.38,.94,2.23,2.91):pulse(moment,2.15,2.84,4.64,5.18))*life
    const nose=(cat?pulse(moment,3.07,3.62,4.25,4.80):pulse(moment,.63,1.10,1.76,2.32))*life
    attention=mix(attention,look,1-Math.exp(-10*dt))
    sniff=mix(sniff,nose,1-Math.exp(-12*dt))
    const toHand=side*attention*(cat?1.03:.89)
    const drift=pause*life*Math.sin(clock*1.93)*.08
    neck.rotation.set(-.2*slope-.48*sniff+.125*attention-.12*move-.54*pitch*move,toHand*.4+turn*.045,0)
    head.rotation.set(-.32*slope-.29*sniff+.27*attention-.30*pitch*move+.035*sniff*Math.sin(clock*16),toHand*.6+drift+turn*.043,-toHand*.103)
    for(let i=0;i<2;i++) {
      const s=i?1:-1
      const swivel=pulse((clock+i*2.7)%5.91,.15,.28,.42,.63)*life
      ears[i].rotation.set(-.073*move*Math.cos(wave-.8)-.17*swivel,-s*(.12+.47*swivel),-s*.12*swivel)
      const blink=pulse((clock+.62)%4.78,1.53,1.594,1.624,1.713)*life
      lids[i].scale.y=1-blink*.91
    }
    const wag=(.27*move*Math.sin(wave-.86)+life*(.12+.26*attention)*Math.sin(clock*(cat?2.5:4.3)))
    tail[0].rotation.set((cat?.38:.08)*move-.05*sniff,-turn*.053,cat?wag*.66:wag*.63)
    tail[1].rotation.set((cat?.30:.025)*move,cat?0:wag*.53,cat?wag*.72:wag*.09)
    tail[2].rotation.set((cat?.17:.016)*move,.24*drift,(cat?.39:.05)*Math.sin(clock*3.6-.9)*life)
    initialized=true
  }
  return {pose,reset,feet,get idle(){return idle},get phase(){return phase}}
}
