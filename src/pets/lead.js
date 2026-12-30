import {BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  DynamicDrawUsage,DoubleSide} from 'three'
import {v,clamp,color} from './sculpt.js'
import {colors} from './animal.js'

const tau=Math.PI*2
function dynamic(geo,key,n,dimensions=3){
  const attribute=new Float32BufferAttribute(new Float32Array(n*dimensions),dimensions)
  attribute.setUsage(DynamicDrawUsage)
  geo.setAttribute(key,attribute)
  return attribute
}
function liveMesh(geometry,name,material){
  const mesh=new Mesh(geometry,material)
  mesh.name=name
  mesh.frustumCulled=false
  mesh.userData.walkPet=true
  return mesh
}
export function hand(person,side,target){
  const elbow=person.userData.rig?.arms?.[side>0?1:0]?.userData.elbow
  if(elbow)elbow.localToWorld(target.set(0,-.308,0))
  else person.localToWorld(target.set(.24*side,.86,0))
  return !!elbow
}
export function makeLeash(kind,npc=false){
  const geo=new BufferGeometry(),rings=15,sides=6,n=rings*sides
  const positions=dynamic(geo,'position',n),normals=dynamic(geo,'normal',n)
  const indices=[],dye=[]
  const tones=colors[kind]
  for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){
    const a=i*sides+j,b=i*sides+(j+1)%sides
    if(i+1<rings)indices.push(a,b,a+sides,a+sides,b,b+sides)
    const hue=color(i===rings-1?0xc39b61:npc?0xb2493b:tones[j%3===0?0:1])
    dye.push(hue.r,hue.g,hue.b)
  }
  geo.setIndex(indices)
  geo.setAttribute('color',new Float32BufferAttribute(dye,3))
  const mesh=liveMesh(geo,'手からつながるリード',new MeshLambertMaterial({vertexColors:true}))
  const a=v(),b=v(),along=v(),across=v(),normal=v(),direction=v(),center=v()
  let joined=false,length=0,sag=0
  mesh.visible=false
  function attach(owner,side,clip,speed=0,namedTip=null){
    joined=hand(owner,side,a)
    if(!joined&&!npc){mesh.visible=false;return false}
    if(namedTip)clip.localToWorld(b.copy(namedTip))
    else clip.getWorldPosition(b)
    length=a.distanceTo(b)
    if(!Number.isFinite(length)||length<.04||length>(npc?3.5:2.1)){
      mesh.visible=false
      return false
    }
    sag=clamp((1.57-length)*.27-.014*speed,.022,.201)
    along.subVectors(b,a)
    across.set(-along.z,0,along.x).normalize()
    if(across.lengthSq()<.1)across.set(1,0,0)
    for(let i=0;i<rings;i++){
      const t=i/(rings-1),r=(npc?.0105:.0134)*(i<2?1.24:1)
      // たるみは手の側へ寄せ、背中の金具の上から入る。
      const y=6.75*t*(1-t)*(1-t)*sag
      center.lerpVectors(a,b,t);center.y-=y
      direction.copy(along);direction.y-=6.75*(1-t)*(1-3*t)*sag
      normal.crossVectors(direction,across).normalize()
      for(let j=0;j<sides;j++){
        const k=i*sides+j,u=Math.cos(tau*j/sides),h=Math.sin(tau*j/sides)
        const x=u*across.x+h*normal.x,z=u*across.z+h*normal.z
        normals.setXYZ(k,x,h*normal.y,z)
        positions.setXYZ(k,center.x+r*x,center.y+r*h*normal.y,center.z+r*z)
      }
    }
    positions.needsUpdate=normals.needsUpdate=true
    mesh.visible=true
    return true
  }
  return {mesh,attach,get state(){return {shown:mesh.visible,hand:mesh.visible&&joined,length:mesh.visible?length:0,sag:mesh.visible?sag:0}}}
}

// 既存の犬連れの人物は、犬の首輪の上端から同じ人物番号の手へつなぐ。
export function walkingPairs(scene,dogs){
  const tmp=v()
  const pairs=dogs.map(dog=>{
    const leash=makeLeash('dog',true)
    scene.add(leash.mesh)
    const collar=dog.children.find(o=>o.geometry?.type==='TorusGeometry')
    const tip=collar?v(0,-collar.geometry.parameters.radius,0):v(0,.42,-.11)
    return {dog,leash,collar:collar||dog,tip,owner:null}
  })
  function update(hidden=false){
    for(const pair of pairs){
      const {dog,leash,collar,tip}=pair
      leash.mesh.visible=false
      const index=dog.userData.npcIndex
      if(hidden||index==null||!dog.visible||dog.parent!==scene)continue
      if(!pair.owner||pair.owner.parent!==scene)
        pair.owner=scene.children.find(o=>o!==dog&&o.userData.npcIndex===index)
      const holder=pair.owner
      if(!holder?.visible)continue
      // 遠い報告先では印だけが残り、飼い主の姿は読み込み前のことがある。
      const owner=holder.userData.rig?holder:holder.children.find(c=>c.userData.rig)
      if(!owner?.visible)continue
      const side=holder.worldToLocal(tmp.copy(dog.position)).x>=0?1:-1
      leash.attach(owner,side,collar,0,tip)
    }
  }
  return {update,forPhoto(hide){for(const p of pairs)hide(p.leash.mesh)},get summary(){return pairs.map(p=>p.leash.state)}}
}

// 接地影を四肢と胴体で一枚にまとめる。地面の傾きに合わせ、離れた足の影は薄く。
export function contactShadow(rig,feet){
  const geo=new BufferGeometry(),sides=14,count=5*(sides+1)
  const points=dynamic(geo,'position',count),tones=dynamic(geo,'color',count,4)
  const indices=[]
  for(let i=0;i<5;i++)for(let j=0;j<sides;j++){
    const start=i*(sides+1)
    indices.push(start,start+1+j,start+1+(j+1)%sides)
  }
  geo.setIndex(indices)
  const mesh=liveMesh(geo,'足元の影',new MeshBasicMaterial({vertexColors:true,side:DoubleSide,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
  rig.mesh.add(mesh)
  const scale=rig.cat?.70:1
  function update(){
    const uphill=Math.tan(rig.body.rotation.x),across=Math.tan(rig.body.rotation.z)
    for(let i=0;i<5;i++){
      const p=feet[i]
      // 舗装面は地形より12mm高い。足跡を舗装の下へ潜らせない。
      const x=p?p.lx:0,y=p?p.ground+.018:.017,z=p?p.lz-scale*.025:0
      const w=scale*(p?.065:.225),h=scale*(p?.087:.396)
      const alpha=p?.41*clamp(1-p.lift/(.112*scale)):.21
      const k=i*(sides+1)
      points.setXYZ(k,x,y,z)
      tones.setXYZW(k,.035,.024,.018,alpha)
      for(let j=0;j<sides;j++){
        const dx=w*Math.cos(tau*j/sides),dz=h*Math.sin(tau*j/sides)
        points.setXYZ(k+j+1,x+dx,y+across*dx-uphill*dz,z+dz)
        tones.setXYZW(k+j+1,.035,.024,.018,0)
      }
    }
    points.needsUpdate=tones.needsUpdate=true
  }
  return {mesh,update}
}
