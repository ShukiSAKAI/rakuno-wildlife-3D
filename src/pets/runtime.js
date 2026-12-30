import {makeAnimal} from './animal.js'
import {validPet} from './choice.js'
import {beside} from './beside.js'
import {makeStride} from './stride.js'
import {makeLeash,walkingPairs,contactShadow} from './lead.js'

function companion(kind,api){
  const rig=makeAnimal(kind)
  const trail=beside({cat:rig.cat,ground:api.ground,blocked:api.blocked})
  const gait=makeStride(rig,api.ground)
  const shadow=contactShadow(rig,gait.feet)
  const leash=makeLeash(kind)
  api.scene.add(rig.mesh,leash.mesh)
  rig.mesh.visible=false
  function hide(){
    rig.mesh.visible=leash.mesh.visible=false
    trail.reset()
    gait.reset()
  }
  let hand=1
  function update(dt,frame,narrow){
    const {avatar,bodyYaw,speed,riding,isAir,locked,view,still}=frame
    const pause=riding?'騎乗中':isAir?'空中':locked?'ほかの遊び中':view===0||!avatar.visible?'手元が見えない視点':
      !api.onRoad()?'建物や牧場の近く':''
    const s=trail.step(dt,{x:api.player.x,y:avatar.position.y,z:api.player.z,yaw:bodyYaw,
      narrow,speed,pause,still})
    if(!s.visible){
      rig.mesh.visible=leash.mesh.visible=false
      gait.reset()
      return
    }
    gait.pose(dt,s,still)
    // 胴輪ごと舗装の上へ。影と進路の基準は元の地形のままにする。
    const cover=api.cover?.(s.x,s.z,s.y)||0
    rig.mesh.position.y+=cover
    shadow.mesh.position.y=-cover
    shadow.update()
    const lateral=(s.x-api.player.x)*Math.cos(bodyYaw)-(s.z-api.player.z)*Math.sin(bodyYaw)
    if(Math.abs(lateral)>.15)hand=Math.sign(lateral)
    // 道具が描けないときも、犬猫だけが離れて見えないようにする。
    rig.mesh.visible=leash.attach(avatar,hand,rig.clasp,s.speed)
    return rig.mesh.visible
  }
  return {update,hide,forPhoto(hide){hide(rig.mesh);hide(leash.mesh)}}
}

export function createRuntime(api){
  const pairs=walkingPairs(api.scene,api.npcDogs)
  // 同じ散歩中の切り替えで作り直さず、最初に選んだときだけ作る。
  const stock=new Map()
  let current='solo',active=null
  function choose(kind){
    if(kind===current)return
    if(!validPet(kind))return
    if(kind!=='solo'&&!stock.has(kind))stock.set(kind,companion(kind,api))
    active?.hide()
    current=kind
    active=stock.get(kind)||null
  }
  function update(dt,frame,narrow=false){
    pairs.update(frame.hidePeople)
    return !!active?.update(dt,frame,narrow)
  }
  const names={solo:'今はひとり',dog:'むぎと一緒',cat:'すずと一緒'}
  return {update,choose,read:()=>current,label:()=>names[current],
    forPhoto(hide,opts){
      if(opts.a===false||opts.p===false||opts.scenery||opts.line)active?.forPhoto(hide)
      if(opts.u===false)pairs.forPhoto(hide)
    }}
}
