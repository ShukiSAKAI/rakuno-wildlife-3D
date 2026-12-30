import {trimViews} from './weight-cull.js'
// 建物・植生・季節ごとに頂点と面を一度だけ結合する。
import * as THREE from 'three'
import {terrainFaces} from '../road-surface.js'
const {BoxGeometry,CylinderGeometry,IcosahedronGeometry,BufferGeometry,BufferAttribute,Vector3,Mesh,MeshLambertMaterial,Euler,Matrix4,Matrix3,Quaternion,Color}=THREE
const sortKey=(a,b)=>a*100000+b
const cell=x=>Math.floor(x/10)
function coverSight(THREE,meshes) {
  const span=meshes.filter(m=>m.name==='渡り廊下')
  if(!span.length)return
  const target={value:new THREE.Vector4(0,0,0,0)},point=new THREE.Vector3()
  const colours=new Map()
  for(const m of span) {
    const src=m.material
    let mat=colours.get(src)
    if(!mat){
      mat=src.clone()
      mat.customProgramCacheKey=()=>src.customProgramCacheKey()+'-span-sight-v1'
      mat.onBeforeCompile=(shader,renderer)=>{
        src.onBeforeCompile(shader,renderer)
        shader.uniforms.n4Gate=target
        const a='#include <project_vertex>',b='#include <clipping_planes_fragment>'
        if(!shader.vertexShader.includes(a)||!shader.fragmentShader.includes(b))throw Error('見下ろす位置を確認')
        shader.vertexShader='varying vec3 n4Eye;\n'+shader.vertexShader.replace(a,a+'\nn4Eye=mvPosition.xyz;\n')
        shader.fragmentShader='varying vec3 n4Eye;\nuniform vec4 n4Gate;\n'+shader.fragmentShader.replace(b,b+[
          '',
          'if(n4Gate.w>0. && n4Eye.z>n4Gate.z+.18){',
          '  vec2 q=n4Eye.xy*(n4Gate.z/n4Eye.z)-n4Gate.xy;',
          '  float r=length(q*vec2(1.,.66));',
          '  float density=n4Gate.w*(1.-smoothstep(.63,1.27,r));',
          '  float pick=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));',
          '  if(pick<density)discard;',
          '}',''
        ].join('\n'))
      }
      colours.set(src,mat)
    }
    m.material=mat
  }
  const trail=(camera,position,floor,range)=>{
    target.value.w=0
    if(range<10||camera.position.y<floor+3.2)return
    point.set(position.x,floor+1.04,position.z).applyMatrix4(camera.matrixWorldInverse)
    if(point.z>=-3.2)return
    const intensity=THREE.MathUtils.smoothstep(range,10,12)
    target.value.set(point.x,point.y,point.z,intensity)
  }
  return {trail,focus:target.value,meshes:span}
}
export function sectionSurvey(input,builders){
 const {scene,osm,toXZ,heightAt,sites,parts,architecture,landLook}=input
 let currentSeason=landLook()
 const closeDetails=[];
 const all=[],meshList=[],obstacles=[],byCell=new Map(),hooks=[]
 const route=osm.roads[103].pts.map(a=>toXZ(...a)).slice(0,13).reverse()
 let d=0
 const segments=route.slice(1).map(([xx,zz],i)=>{
   const [x,z]=route[i],l=Math.hypot(xx-x,zz-z),u=(xx-x)/l,v=(zz-z)/l
   const seg={x,z,l,d,u,v};d+=l;return seg
 })
 const origin=segments[2].d
 function path(t,v=0){
   t+=origin
   const q=segments.find(q=>q.d+q.l>=t)??segments.at(-1)
   return [q.x+q.u*(t-q.d)-q.v*v,q.z+q.v*(t-q.d)+q.u*v]
 }
 function section(name,x=0,z=0,angle=0,base=0){
   if(![x,z,angle,base].every(Number.isFinite))throw Error(name+' 座標')
   const g={name,x,z,angle,base,c:Math.cos(angle),s:Math.sin(angle),p:[],n:[],col:[],light:[],idx:[]}
   all.push(g);return g
 }
 const local=(g,x,z)=>[(x-g.x)*g.c-(z-g.z)*g.s,(z-g.z)*g.c+(x-g.x)*g.s]
 const offset=(g,u,v)=>[g.x+g.c*u+g.s*v,g.z-g.s*u+g.c*v]
 function block(g,u,v,w,d,bottom,top,ry=0){
   if(![u,v,w,d,bottom,top,ry].every(Number.isFinite)||w<=0||d<=0||top<=bottom)throw Error(g.name+' 当たりの形 '+[u,v,w,d,bottom,top])
   const [x,z]=offset(g,u,v),angle=g.angle+ry
   const c=Math.cos(angle),s=Math.sin(angle),r=Math.hypot(w,d)*.5+.5
   const b={x,z,c,s,hx:w*.5,hz:d*.5,low:g.base+bottom,high:g.base+top,name:g.name,seasons:g.seasons}
   obstacles.push(b)
   for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
     const k=sortKey(i,j)
     if(!byCell.has(k))byCell.set(k,[])
     byCell.get(k).push(b)
   }
 }
 function inside(b,x,z,pad=0){
   const u=x-b.x,v=z-b.z
   return Math.abs(u*b.c-v*b.s)<b.hx+pad&&Math.abs(u*b.s+v*b.c)<b.hz+pad
 }
 function blocked(x,z,y){
   const group=byCell.get(sortKey(cell(x),cell(z)))
   return !!group?.some(b=>(!b.seasons||b.seasons.includes(currentSeason))&&b.low<y+1.58&&b.high>y+.55&&inside(b,x,z,.08))
 }
 function surface(x,z,y,h){
   const group=byCell.get(sortKey(cell(x),cell(z)))
   if(group)for(const b of group)if((!b.seasons||b.seasons.includes(currentSeason))&&b.high>h&&b.high<=y+.55&&inside(b,x,z))h=b.high
   return h
 }

 const colors=new Map(),va=new Vector3(),vn=new Vector3(),norm=new Matrix3(),rot=new Euler(0,0,0,'YXZ'),q=new Quaternion(),tr=new Vector3(),scale=new Vector3(),mt=new Matrix4(),unitY=new Vector3(0,1,0)
 const cube=new BoxGeometry(),ico=[],cylinders=new Map()
 const palette=c=>{if(c?.isColor)return c;if(!colors.has(c))colors.set(c,new Color(c));return colors.get(c)}
 function put(g,geo,color,light,matrix){
   let {position:p,normal:n,color:orig,roomLight:lit}=geo.attributes
   if(!n){geo.computeVertexNormals();n=geo.attributes.normal}
   const ink=color==null?null:palette(color),shift=g.p.length/3
   if(matrix)norm.getNormalMatrix(matrix)
   for(let i=0;i<p.count;i++){
     va.fromBufferAttribute(p,i);vn.fromBufferAttribute(n,i)
     if(matrix){va.applyMatrix4(matrix);vn.applyNormalMatrix(norm)}
     if(!Number.isFinite(va.x+va.y+va.z+vn.x+vn.y+vn.z))throw Error('座標を確認 '+g.name)
     g.p.push(va.x,va.y,va.z);g.n.push(vn.x,vn.y,vn.z)
     if(ink)g.col.push(ink.r,ink.g,ink.b)
     else if(orig)g.col.push(orig.getX(i),orig.getY(i),orig.getZ(i))
     else g.col.push(1,1,1)
     g.light.push(light??(lit?Math.round(lit.getX(i)*(lit.normalized?255:1)):0))
   }
   const idx=geo.index
   for(let i=0;i<(idx?.count??p.count);i++)g.idx.push(shift+(idx?idx.getX(i):i))
 }
 function putAt(g,geo,x,y,z,sx,sy,sz,c,ry=0,rx=0,rz=0,l=0){
   put(g,geo,c,l,mt.compose(tr.set(x,y,z),q.setFromEuler(rot.set(rx,ry,rz,'YXZ')),scale.set(sx,sy,sz)))
 }
 const box=(g,x,y,z,w,h,d,c,ry,rx,rz,l)=>putAt(g,cube,x,y,z,w,h,d,c,ry,rx,rz,l)
 const broadLeaves=scene.getObjectByName('plane:leaves')?.material
 const leafyGroups=new Set(['会館と生け垣の葉','坂道・並木と刈り込みの葉','Bゲート・並木の葉','正門B・落葉樹の葉'])
 const ball=(g,x,y,z,rx,ry,rz,c,di=0)=>{
   if(!leafyGroups.has(g.name)||!broadLeaves?.map||broadLeaves.transparent||!(broadLeaves.alphaTest>0)){
     return putAt(g,ico[di]??=new IcosahedronGeometry(1,di),x,y,z,rx,ry,rz,c)
   }
   const uv=g.broadUV??=[],ink=palette(c),phase=x*.94+y*1.71-z*1.22
   // 低木は縦二面、高木は縦三面。斜め上から見える一面をどちらにも足す。
   const sides=Math.max(rx,ry,rz)<.8?2:3
   for(let j=0;j<=sides;j++){
     const cap=j===sides,a=phase+j*Math.PI/sides+(cap?.59:0)
     const tilt=cap?1.39+.13*Math.sin(phase):.35*Math.sin(phase+j*2.12)
     const delta=rot.set(tilt,a,.37*Math.cos(phase*1.9+j*2.35),'YXZ')
     const u=.146*Math.cos(phase+j*2.4),v=cap?.126:.17*Math.sin(phase+j*2.29),w=.142*Math.sin(phase+j*2.4)
     const size=cap?.93:1+.058*Math.sin(phase*2.7+j)
     const start=g.p.length/3
     for(const dy of [-1,1])for(const dx of [-1,1]){
       va.set(dx*size,dy*.989,0).applyEuler(delta)
       const xx=va.x+u,yy=va.y+v,zz=va.z+w
       g.p.push(x+rx*xx,y+ry*yy,z+rz*zz)
       // 板の向きによる陰影の段差をなくし、房の外側に向けて光を受ける。
       vn.set(xx,yy+.44,zz).normalize()
       g.n.push(vn.x,vn.y,vn.z)
       g.col.push(ink.r,ink.g,ink.b);g.light.push(0)
       uv.push((dx+1)*.5,(dy+1)*.5)
     }
     g.idx.push(start,start+1,start+3,start,start+3,start+2)
   }
 }
 function cylinder(rt,rb,s){
  const m=Math.max(rt,rb)
  const rt1=rt/m,rb1=rb/m,key=s+':'+rt1.toFixed(4)+':'+rb1.toFixed(4)
  if(!cylinders.has(key))cylinders.set(key,new CylinderGeometry(rt1,rb1,1,s))
  return cylinders.get(key)
 }
 function cyl(g,x,y,z,rt,rb,h,c,s=10,ry,rx,rz,l){
   const r=Math.max(rt,rb)
   if(r>0&&h>0)putAt(g,cylinder(rt,rb,s),x,y,z,r,h,r,c,ry,rx,rz,l)
 }
 function beam(g,a,b,r,c,s=6,rt=r){
   va.set(b[0]-a[0],b[1]-a[1],b[2]-a[2])
   const h=va.length(),m=Math.max(rt,r)
   if(h<.00005||m<=0)return
   q.setFromUnitVectors(unitY,va.normalize())
   tr.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
   put(g,cylinder(rt,r,s),c,0,mt.compose(tr,q,scale.set(m,h,m)))
 }
 function add(g,geo,c,l){put(g,geo,c,l,null);geo.dispose()}
 const k={...input,THREE,terrainFaces,section,local,path,offset,box,ball,cyl,beam,add,block,season:fn=>hooks.push(fn)}
 for(const build of builders)build(k)
 const flat=new MeshLambertMaterial({vertexColors:true}),two=flat.clone();two.side=THREE.DoubleSide

 // 光源や影の再描画を増やさず、元の窓に入る空の映り込みも保つ。
 const warm=architecture.landmarks.clone?.()??architecture.landmarks
 if(warm!==architecture.landmarks){
  warm.customProgramCacheKey=()=>'campusWestDusk'
  warm.onBeforeCompile=function(shader,renderer){
    architecture.landmarks.onBeforeCompile(shader,renderer)
    const mixPane='outgoingLight = mix(outgoingLight,pane,glass);'
    if(!shader.fragmentShader.includes(mixPane))throw Error('窓の照明の合成先を確認してください')
    shader.fragmentShader=shader.fragmentShader.replace(mixPane,`
      float lampOn=1.-smoothstep(.05,.135,uSunDir.y);
      float hallFloor=1.-step(.003,abs(occupancy-223./255.));
      float pathLamp=step(.91,occupancy);
      pane+=lampOn*(hallFloor*vec3(1.22,.90,.44)+pathLamp*vec3(1.66,1.27,.67));
      ${mixPane}`)
  }
 }
 for(const g of all){
    if(!g.p.length)continue
    const geom=new BufferGeometry()
    for(const [key,a]of [['position',g.p],['normal',g.n],['color',g.col]])geom.setAttribute(key,new BufferAttribute(Float32Array.from(a),3))
    geom.setAttribute('roomLight',new BufferAttribute(Uint8Array.from(g.light),1,true))
    geom.setIndex(g.idx);geom.computeBoundingSphere()
    const mat=g.mode==='plain'?(g.double?two:flat):(g.warm||['A2号館・窓と外壁','街灯と路肩の目印'].includes(g.name))?warm:architecture.landmarks
    const mesh=new Mesh(geom,mat)
    if(g.broadUV){
      if(g.broadUV.length!==geom.attributes.position.count*2)throw Error('葉の座標 '+g.name)
      geom.setAttribute('uv',new BufferAttribute(Float32Array.from(g.broadUV),2))
      g.broadUV=null
      mesh.material=broadLeaves
      // 標高を含む区画では、風で揺らす高さを地面からの距離に戻す。
      if(g.base===0){
        g.base=heightAt(g.x,g.z)
        geom.translate(0,-g.base,0)
      }
    }
    mesh.position.set(g.x,g.base,g.z);mesh.rotation.y=g.angle;mesh.name=g.name;mesh.userData.campusScenery=true;mesh.userData.shadowSet=true
    mesh.castShadow=g.cast!==false;mesh.receiveShadow=g.receive!==false
    mesh.updateMatrix();mesh.matrixAutoUpdate=false;scene.add(mesh);meshList.push(mesh)
    const seas=g.seasons
    if(g.near>0){
     const sphere=geom.boundingSphere.clone().applyMatrix4(mesh.matrix)
     closeDetails.push({mesh,sphere,near:g.near,seas,inside:false})
    } else if(seas)hooks.push(s=>mesh.visible=seas.includes(s))
    g.p=g.n=g.col=g.light=g.idx=null
 }
 const update=s=>{currentSeason=s;for(const fn of hooks)fn(s)}
 update(landLook())
 const deckCover=coverSight(THREE,meshList)
 trimViews(THREE,scene,{sunShadow:input.sunShadow})
 cube.dispose();ico.forEach(v=>v.dispose());cylinders.forEach(v=>v.dispose());all.length=0
 // 細部が建物の裏で切り替わらないよう、大きさと視野角を含め、境界付近で往復しても点滅させない。
 function updateDistance(camera){
   const zoom=camera.isPerspectiveCamera?Math.max(1,.7*camera.zoom/Math.tan(camera.fov*Math.PI/360)):1
   for(const d of closeDetails){
    const t=d.sphere.radius+d.near*zoom+(d.inside?8:0)
    d.inside=d.sphere.center.distanceToSquared(camera.position)<t*t
    d.mesh.visible=d.inside&&(!d.seas||d.seas.includes(currentSeason))
   }
 }
 return {update,deckCover,updateDistance,blocked,surface,obstacles}
}
