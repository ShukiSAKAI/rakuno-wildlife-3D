// 犬猫の輪郭を断面で作る。単位は m。鼻先が -Z、上が +Y。
// 部位を一つの色付きメッシュにまとめ、関節の境だけ二つの骨を滑らかに混ぜる。
import { Bone, BufferGeometry, Color, Euler, Float32BufferAttribute, MeshLambertMaterial,
  Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3 } from 'three'

export const v = (x=0,y=0,z=0) => new Vector3(x,y,z)
export const clamp = (n,min=0,max=1) => Math.min(max,Math.max(min,n))
export const ease = t => { const x=clamp(t); return x*x*(3-2*x) }
export const ramp = (from,to,num) => ease((num-from)/(to-from))
export const mix = (a,b,t) => a+(b-a)*t
const X=v(1),Z=v(0,0,1)
const palette = new Map()
export function color(a) {
  if (a.isColor) return a
  if (!palette.has(a)) palette.set(a,new Color(a))
  return palette.get(a)
}
export const tint = (a,b,t) => color(a).clone().lerp(color(b),clamp(t))

export function sculpt(){
  const positions=[],colors=[],indices=[],weights=[],slots=[],bones=[],roots=[]
  function joint(name,at,parent=null) {
    const node=new Bone()
    node.name=name
    node.position.copy(at)
    if(parent){ parent.add(node); node.position.sub(parent.bindPoint) }
    else roots.push(node)
    node.slot=bones.length
    node.bindPoint=at.clone()
    node.rest=node.position.clone()
    bones.push(node)
    return node
  }
  function vertex(p,dye,skin){
    const n=positions.length/3
    positions.push(p.x,p.y,p.z)
    const c=color(dye)
    colors.push(c.r,c.g,c.b)
    const pair=Array.isArray(skin)
    const a=pair?skin[0]:skin,b=pair?skin[1]:skin,t=pair?skin[2]:0
    slots.push(a.slot,b.slot,0,0)
    weights.push(1-t,t,0,0)
    return n
  }
  // 各断面 [中心x,y,z, 横半径,縦半径,任意の骨]。軸を指定しなければ曲線の接線に沿う。
  function loft(rings,skin,dye,count=12,axis=null,shape=null) {
    const points=rings.map(a=>v(...a))
    const rows=[]
    let right=X.clone()
    for(let i=0;i<rings.length;i++) {
      const p=points[i]
      const dir=axis||points[Math.min(i+1,rings.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize()
      if(Math.abs(right.dot(dir))>.999)right.copy(Math.abs(dir.x)<.8?X:Z)
      right.addScaledVector(dir,-right.dot(dir)).normalize()
      const across=v().crossVectors(dir,right)
      const [,,,rx,ry,bone]=rings[i]
      const row=[],t=i/(rings.length-1)
      for(let j=0;j<count;j++){
        const angle=j*2*Math.PI/count,u=Math.cos(angle),h=Math.sin(angle)
        const pt=p.clone().addScaledVector(right,rx*u).addScaledVector(across,ry*h)
        if(shape)shape(pt,u,h,t,i,j)
        const pigment=typeof dye==='function'?dye(pt,u,h,t,i,j):dye
        row.push(vertex(pt,pigment,bone||skin))
      }
      rows.push(row)
    }
    for(let i=1;i<rows.length;i++) {
      const lo=rows[i-1],hi=rows[i]
      for(let j=0;j<count;j++){
        const k=(j+1)%count
        indices.push(lo[j],lo[k],hi[j],hi[j],lo[k],hi[k])
      }
    }
    for(const i of [0,rows.length-1]){
      const end=rows[i]
      const center=points[i].clone()
      if(shape)shape(center,0,0,i?1:0,i,0)
      const c=vertex(center,typeof dye==='function'?dye(center,0,0,i?1:0,i,0):dye,rings[i][5]||skin)
      for(let j=0;j<count;j++){
        const k=(j+1)%count
        indices.push(c,end[i?j:k],end[i?k:j])
      }
    }
  }
  function oval(skin,dye,xyz,radii,tilt=null,n=10,levels=6,warp=null) {
    const mid=v(...xyz),turn=tilt?new Euler(...tilt):null
    const rows=[]
    for(let i=0;i<=levels;i++){
      const a=Math.PI*(.009+.982*i/levels),r=Math.sin(a)
      rows.push([0,0,-radii[2]*Math.cos(a),radii[0]*r,radii[1]*r])
    }
    loft(rows,skin,dye,n,Z,(p,u,h,t,i,j)=>{
      if(warp)warp(p,u,h,t,i,j)
      if(turn)p.applyEuler(turn)
      p.add(mid)
    })
  }
  function tube(skin,dye,points,r=.005,n=7){
    loft(points.map(([x,y,z,k=1])=>[x,y,z,r*k,r*k]),skin,dye,n)
  }
  function finish(name){
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(positions,3))
    geo.setAttribute('color',new Float32BufferAttribute(colors,3))
    geo.setAttribute('skinIndex',new Uint16BufferAttribute(slots,4))
    geo.setAttribute('skinWeight',new Float32BufferAttribute(weights,4))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    const coat=new MeshLambertMaterial({vertexColors:true})
    const mesh=new SkinnedMesh(geo,coat)
    mesh.name=name
    mesh.add(...roots)
    mesh.bind(new Skeleton(bones))
    // 鼻や尾を動かしても縁で消えないよう、一度だけ余裕をとる。
    mesh.boundingSphere=geo.boundingSphere.clone()
    mesh.boundingSphere.radius+=.41
    mesh.castShadow=true
    mesh.receiveShadow=true
    mesh.userData.walkPet=true
    return mesh
  }
  return {joint,loft,tube,oval,finish}
}
