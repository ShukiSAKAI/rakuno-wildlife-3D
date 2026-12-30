// 本館から同窓生会館へ。地図の辺に合わせ、どちらも正面を手前（局所座標の -z）とする。
// 建物の床と通りの勾配は別に扱う。高さの衝突判定は本編のまま。
export default function build(k) {
  const {THREE:T,parts,section,add,box,ball,cyl,beam,block,offset,local,heightAt,scene}=k
  const building=parts.get(1351), alumnus=k.sites.find(s=>s.model==='alumniHall')
  if(building?.pts.length!==23 || !alumnus || parts.get(1666)?.b.kind!=='roof')
    throw Error('本館と同窓生会館の配置を確認してください')
  const [a,b]=building.pts.slice(12,14), [u,v]=[building.pts[0],building.pts[11]]
  const main=section('本館の外壁と窓',(u[0]+v[0])*.5,(u[1]+v[1])*.5,
    Math.atan2(b[0]-a[0],b[1]-a[1]),building.base)
  function group(ref,title,near=0,seasons){
    const g=section(title,ref.x,ref.z,ref.angle,ref.base)
    if(near)g.near=near
    if(seasons)g.seasons=seasons
    return g
  }
  const detail=group(main,'本館の目地と玄関の金物',92)
  const outside=group(main,'車寄せの生け垣と東の街灯',126)
  const winter=group(main,'本館のひさしと路肩の雪',127,['winter'])
  const hall=group(alumnus,'同窓生会館の階段と窓枠',117)
  const stone=group(alumnus,'会館前の石碑と木立')
  const twigs=group(alumnus,'会館前の細い枝',96)
  const snow=group(alumnus,'会館の屋根と植え込みの雪',158,['winter'])
  const foliage=group(alumnus,'会館と生け垣の葉',135,['spring','summer','autumn'])
  const tips=group(alumnus,'会館前の梢と生け垣の細枝',90,['winter'])
  const needles=group(alumnus,'碑の後ろの常緑の枝葉',132)
  tips.mode=needles.mode='plain'
  tips.double=needles.double=true
  tips.cast=needles.cast=false
  for(const g of [outside,winter,stone,twigs,snow,foliage])g.mode='plain'
  detail.cast=twigs.cast=false
  detail.warm=hall.warm=true
  const ground=(g,x,z)=>heightAt(...offset(g,x,z))-g.base
  const average=(a,b)=>(a+b)*.5
  const mix=(a,b,t)=>a+(b-a)*t
  const jitter=n=>{const value=Math.sin(n*373.653+3.376)*43121.33;return value-Math.floor(value)}
  const colors=new Map()
  function ink(c){
    if(c.isColor)return c
    if(!colors.has(c))colors.set(c,new T.Color(c))
    return colors.get(c)
  }
  const shade=(c,t)=>ink(c).clone().multiplyScalar(t)
  const frame=0xd7dcda, deep=0x373b42, grey=0x868583
  const white=0xd5d3ca, darkBrick=0x51363a, fresh=0xe3ecf4, blueSnow=0xc5d5e4
  // ほぼ平面の見切りやガラスは四隅だけを持ち、近くで見える断面に厚みを持たせる。
  const sheets=new Map()
  const texCoords=new Map()
  function face(g,points,c,l=0,uv=null){
    let o=sheets.get(g)
    if(!o)sheets.set(g,o={p:[],rgb:[],light:[],idx:[],uv:[]})
    const n=o.p.length/3
    for(let i=0;i<points.length;i++){
      const q=ink(Array.isArray(c)?c[i]:c)
      o.p.push(...points[i]);o.rgb.push(q.r,q.g,q.b);o.light.push(l)
      if(uv)o.uv.push(...uv[i])
      if(i>=2)o.idx.push(n,n+i-1,n+i)
    }
  }
  // 枝の接合部は幹の内側に入る。端面を重ねず、先端を細く絞る。
  const axis3=new T.Vector3(),dir1=new T.Vector3(),dir2=new T.Vector3()
  function twig(g,a,b,r,c,count,tip){
    axis3.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    if(Math.abs(axis3.y)>.999)dir1.set(1,0,0)
    else dir1.set(axis3.z,0,-axis3.x).normalize()
    dir2.crossVectors(axis3,dir1).normalize()
    dir1.crossVectors(dir2,axis3)
    let last
    for(let i=0;i<=count;i++){
      const t=i*2*Math.PI/count,cos=Math.cos(t),sin=Math.sin(t)
      const dx=cos*dir1.x+sin*dir2.x,dy=cos*dir1.y+sin*dir2.y,dz=cos*dir1.z+sin*dir2.z
      const A=[a[0]+dx*r-axis3.x*r*.56,a[1]+dy*r-axis3.y*r*.56,a[2]+dz*r-axis3.z*r*.56]
      const B=[b[0]+dx*tip+axis3.x*tip*.56,b[1]+dy*tip+axis3.y*tip*.56,b[2]+dz*tip+axis3.z*tip*.56]
      if(last)face(g,[last.A,A,B,last.B],c)
      last={A,B}
    }
  }
  // 近くで見える幹は節ごとに断面を共有する。曲がり角で円筒を突き合わせると
  // 足元の高さから見たときに背景が筋になって見えるため、側面を連続させる。
  function stem(g,line,radii,n,c,seed){
    const curve=new T.CatmullRomCurve3(line.map(p=>new T.Vector3(...p)))
    const pts=curve.getPoints((line.length-1)*2)
    const p=[],rgb=[],idx=[]
    const side=new T.Vector3(1,0,0),radial=new T.Vector3()
    let previous=-1
    for(let k=0;k<pts.length;k++){
      const i=Math.floor(k/2),center=pts[k]
      const r=k%2===0?radii[i]:average(radii[i],radii[i+1])
      const dir=pts[Math.min(k+1,pts.length-1)].clone().sub(pts[Math.max(k-1,0)]).normalize()
      if(Math.abs(side.dot(dir))>.91)side.set(0,0,1)
      radial.crossVectors(dir,side).normalize()
      side.crossVectors(radial,dir).normalize()
      const start=p.length/3
      for(let j=0;j<n;j++){
        const phi=j*2*Math.PI/n
        const width=r*(.946+.118*jitter(seed+43*j+19*k))
        const q=center.clone().addScaledVector(side,width*Math.cos(phi)).addScaledVector(radial,width*Math.sin(phi))
        const tone=(.81+.32*jitter(seed+j*53))*(.87+.23*jitter(k*113+seed+j))
        const col=shade(c,tone)
        p.push(q.x,q.y,q.z);rgb.push(col.r,col.g,col.b)
        if(previous!==-1){
          const next=(j+1)%n
          idx.push(previous+j,previous+next,start+next,previous+j,start+next,start+j)
        }
      }
      previous=start
    }
    for(let i=2;i<n;i++)idx.push(previous,previous+i-1,previous+i)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    add(g,geo,null)
    return pts
  }
  function onStem(pts,y){
    const i=pts.findIndex(q=>q.y>=y)
    if(i<0)return pts.at(-1).toArray()
    if(i===0)return pts[0].toArray()
    const a=pts[i-1],b=pts[i]
    return a.clone().lerp(b,(y-a.y)/(b.y-a.y)).toArray()
  }
  // 各房の根元を枝の芯に置き、向き・広がり・分かれ方を変える。
  // 絵柄は渡り廊下付近の4種類の小枝と校舎沿いの針葉樹を共有する。
  function spray(g,base,tip,w,seed,count=2){
    const origin=new T.Vector3(...base),run=new T.Vector3(...tip).sub(origin)
    const len=run.length(),evergreen=g===needles
    const tile=evergreen?1:Math.floor(jitter(seed+74)*4)
    const uv=(s,t)=>[(tile%2+.017+.966*s)*.5,((tile>>1)+.017+.966*t)*.5]
    for(let j=0;j<count;j++){
      const spin=seed*1.729+j*2.4,amp=.13+.39*jitter(seed+43*j)
      const to=run.clone().addScaledVector(new T.Vector3(Math.cos(spin),.23+Math.sin(spin+seed)*.45,Math.sin(spin)),len*amp)
      const side=to.clone().cross(new T.Vector3(Math.sin(spin),evergreen ? .4+.67*jitter(seed+j) : .31,-Math.cos(spin)))
      side.normalize()
      const point=(x,y)=>{
        const p=origin.clone().addScaledVector(to,y-.018).addScaledVector(side,(x-.5)*w)
        p.y+=evergreen?-.154*Math.abs(x-.5)*w:0
        return p.toArray()
      }
      const col=evergreen?[0x64846a,0x607b58,0x729068,0x55785b][Math.floor(jitter(seed+j*6)*4)]:white
      const spans=evergreen?2:1
      for(let m=0;m<spans;m++){
        const L=m/spans,R=(m+1)/spans
        face(g,[point(L,0),point(R,0),point(R,1),point(L,1)],col,0,[uv(L,0),uv(R,0),uv(R,1),uv(L,1)])
      }
    }
  }
  // レンガの半枚ずらしは一枚の小さな繰り返し模様で表す。
  // 遠いときに白い線がちらつかないように縮小用の画像も使う。
  function mortarMap(){
    const w=512,h=256,buf=new Uint8Array(w*h*4)
    for(let y=0;y<h;y++){
      const row=Math.floor(y/12.8),py=y-12.8*row
      for(let x=0;x<w;x++){
        const q=x+(row%2)*16,i=Math.floor(q/32)%16,px=q%32
        const tone=jitter(i*541+row)*19-9+jitter(x*351+y)*8-4
        const d=Math.min(px+.5,32-px-.5,py+.5,12.8-py-.5)
        const seam=Math.max(0,Math.min(1,1.53-d))
        const n=(y*w+x)*4
        buf[n]=mix(142+tone,205,seam)
        buf[n+1]=mix(88+tone,198,seam)
        buf[n+2]=mix(88+tone,191,seam)
        buf[n+3]=255
      }
    }
    const map=new T.DataTexture(buf,w,h)
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
    map.generateMipmaps=true;map.needsUpdate=true
    return map
  }
  const brick={...main,name:'本館の赤れんが',map:mortarMap}
  const lettering={...alumnus,name:'本館・会館の建物名と碑文',map:printMap}
  function finish(){
    for(const [g,o] of sheets){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(o.p,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(o.rgb,3))
      geo.setIndex(o.idx)
      geo.computeVertexNormals()
      if(!g.map){
        if(o.uv.length)texCoords.set(g,new T.Float32BufferAttribute(o.uv,2))
        geo.setAttribute('roomLight',new T.Uint8BufferAttribute(o.light,1))
        add(g,geo,null)
        continue
      }
      geo.setAttribute('uv',new T.Float32BufferAttribute(o.uv,2))
      const map=g.map()
      if(!map){geo.dispose();continue}
      const mat=new T.MeshLambertMaterial({map,vertexColors:true})
      if(g===lettering){
        // 斜めや遠くからも文字の細い横線が欠けないよう、輪郭の濃淡を残す。
        mat.transparent=true;mat.alphaTest=.038;mat.depthWrite=false
      }
      const mesh=new T.Mesh(geo,mat)
      mesh.name=g.name;mesh.position.set(g.x,g.base,g.z);mesh.rotation.y=g.angle
      mesh.castShadow=g!==lettering;mesh.receiveShadow=true
      mesh.userData.campusScenery=mesh.userData.shadowSet=true
      mesh.updateMatrix();mesh.matrixAutoUpdate=false
      scene.add(mesh)
    }
    sheets.clear()
    k.season(()=>{
      for(const [g,uv] of texCoords){
        const part=scene.getObjectByName(g.name)
        if(!part||part.geometry.attributes.position.count!==uv.count)continue
        const source=scene.getObjectByName(g===tips?'冬の枝先':'校舎沿いの針葉樹')
        if(!source?.material?.map){
          part.geometry.setDrawRange(0,0)
          continue
        }
        part.geometry.setAttribute('uv',uv)
        part.geometry.setDrawRange(0,part.geometry.index.count)
        part.material=source.material
        part.raycast=()=>{}
        texCoords.delete(g)
      }
    })
  }
  // 外周の辺を基準にした座標。s は始点からの距離、d は外への張り出し。
  function edge(A,B,side=1){
    const length=Math.hypot(B[0]-A[0],B[1]-A[1])
    const dx=(B[0]-A[0])/length,dz=(B[1]-A[1])/length
    const yaw=Math.atan2(-dz,dx)
    const p=(s,y,d=0)=>[A[0]+dx*s+side*dz*d,y,A[1]+dz*s-side*dx*d]
    function plate(g,s0,s1,lo,hi,d,c,l=0,scale=1){
      if(s1-s0<.001||hi-lo<.001)return
      const ring=[p(s0,lo,d),p(s0,hi,d),p(s1,hi,d),p(s1,lo,d)]
      const uv=g===brick?[[s0,lo],[s0,hi],[s1,hi],[s1,lo]].map(([x,y])=>[x/3.456/scale,y/1.56/scale]):null
      if(side<0){ring.reverse();uv?.reverse()}
      face(g,ring,c,l,uv)
    }
    const trim=(g,x,y,d,w,h,t,c)=>box(g,...p(x,y,d),w,h,t,c,yaw)
    // 窓枠は壁に埋まる裏と隣の枠に合わさる端を省き、正面と見込みの3面だけを描く。
    function strip(g,x,y,d,w,h,t,c){
      const L=x-w*.5,R=x+w*.5,B=y-h*.5,A=y+h*.5,n=d+t*.5,m=d-t*.5
      const facet=(q,col)=>face(g,side>0?q:q.reverse(),col)
      plate(g,L,R,B,A,n,c)
      if(h>w){
        facet([p(L,B,m),p(L,A,m),p(L,A,n),p(L,B,n)],c)
        facet([p(R,B,n),p(R,A,n),p(R,A,m),p(R,B,m)],c)
      }else{
        facet([p(L,A,n),p(L,A,m),p(R,A,m),p(R,A,n)],c)
        facet([p(L,B,m),p(L,B,n),p(R,B,n),p(R,B,m)],c)
      }
    }
    return {length,p,yaw,plate,trim,strip}
  }
  function points(id){
    return parts.get(id).pts.slice(0,-1).map(([x,z])=>local(main,x,z))
  }
  function winding(ps){
    return Math.sign(ps.reduce((s,p,i)=>{const q=ps[(i+1)%ps.length];return s+p[0]*q[1]-p[1]*q[0]},0))
  }
  function lid(g,ps,y,color){
    const v=ps.map(([x,z])=>new T.Vector2(x,z))
    for(const tri of T.ShapeUtils.triangulateShape(v,[])){
      const ring=tri.map(i=>ps[i])
      if(winding(ring)>0)ring.reverse()
      face(g,ring.map(([x,z])=>[x,y,z]),color)
    }
  }
  function walls(id,start,process){
    const part=parts.get(id),ps=points(id),side=winding(ps)
    const top=part.base+part.h-main.base
    const edges=ps.map((p,i)=>edge(p,ps[(i+1)%ps.length],side))
    for(let i=0;i<ps.length;i++){
      const e=edges[i],w=e.length
      const opts=process?.(i,e)||{}
      if(opts.skip)continue
      const lo=opts.low??start
      if(opts.pale)e.plate(main,0,w,lo,top,0,0xc6c9c8)
      else e.plate(brick,0,w,lo,top,0,opts.tint??0xfffafa)
      if(w>.4)e.trim(main,w/2,top-.024,.018,w+.027,.068,.115,0x47383a)
      if(lo<0)e.plate(main,0,w,lo,.21,.012,0x817a72)
    }
    lid(main,ps,top,0x77777b)
    return edges
  }
  const panes=[0x485969,0x798991,0x4b5864,0x617987,0x879597,0x505960]
  const occupancy=[91,162,114,44,194,79,138,85,66,212,99,58]
  function sash(e,x,y,w,h,n,seed,opt={}){
    const {plate,strip}=e,lo=y-h*.5,hi=y+h*.5,left=x-w*.5,right=x+w*.5
    const d=opt.d??.018, color=opt.frame??frame, light=opt.light??occupancy[seed%occupancy.length]
    plate(main,left-.038,right+.038,lo-.045,hi+.038,d,deep)
    plate(main,left,right,lo,hi,d+.014,color)
    const divisions=opt.ratios??Array.from({length:n+1},(_,i)=>i/n)
    for(let j=0;j<n;j++){
      const s0=left+w*divisions[j],s1=left+w*divisions[j+1]
      const c=opt.glass??panes[(seed+(j%2===0?0:2))%panes.length]
      plate(main,s0+.034,s1-.034,lo+.055,hi-.055,d+.03,[shade(c,.72),c,c,shade(c,.72)],light)
      if(j)strip(detail,s0,y,d+.05,.034,h,.054,color)
      if(opt.transom)plate(main,s0,s1,lo+h*.64,lo+h*.64+.048,d+.042,color)
    }
    strip(detail,x,lo-.018,d+.041,w+.09,.067,.122,0x9c9c99)
    strip(detail,x,hi-.023,d+.045,w+.045,.046,.082,0x919392)
    for(const s of [left,right])strip(detail,s,y,d+.04,.046,h,.074,color)
  }
  const p=walls(1351,-.27,(i)=>({pale:i>=15&&i<20,low:i<11?7.93:undefined,skip:i===5}))
  const apron=walls(1673,.56,i=>({skip:i>=5}))
  const roof=parts.get(1351).h
  // 塔屋と奥の壁は別々の屋根高を保つ。隠れる内壁は省く。
  const upperLeft=walls(1350,roof-.05,i=>({skip:i===11}))
  const upperRight=walls(1671,roof-.05,i=>({skip:i===11}))
  const upper=walls(1672,7.89,i=>({skip:i===0||i===2}))
  for(const e of [upperLeft[8],upperRight[8]]){
    for(const y of [15.3,17.17])sash(e,e.length*.5,y,.64,1.12,1,46)
  }
  for(const y of [9.26,12.12])for(const x of [1.53,4.62])
    sash(upper[3],x,y,2.54,1.21,3,37+Math.round(x),{ratios:[0,.21,.79,1]})
  for(const [i,x] of [-5.8,5.7].entries()){
    const part=parts.get(i?1671:1350),y=part.base+part.h-main.base
    cyl(main,x,y-.69,9.75,1,1,1.7,deep,12,0,Math.PI/2)
  }
  // 角の両面で窓の高さをそろえ、東の妻側は中央の二組だけを広くする。
  const floors=[2.39,5.51,8.64,11.76]
  for(const [j,y] of floors.entries()){
    for(const i of [11,21]){
      const e=p[i],d=i===11 ? .52 : -.2
      for(const s of [-1,1])sash(e,e.length*.5+s*1.23-d,y,1.77,1.23,2,j*5+i+s,
        {ratios:[0,s===1 ? .40 : .60,1]})
    }
    for(const [t,[x,w,n]] of [[3.59,1.83,2],[7.24,3.88,4],[11.75,3.88,4],[15.4,1.83,2]].entries())
      sash(p[12],x,y,w,1.23,n,14+j*11+t*5)
    p[12].trim(detail,10.82,y+1.14,.113,1.29,.34,.23,0xabaeb0)
    p[12].trim(detail,10.82,y+.98,.13,1.13,.051,.23,deep)
    for(const x of [2.63,6.91,11.02,15.11,19.2,23.42,27.18]){
      const w=x>26?2.67:3.74
      sash(p[13],x,y,w,1.24,w<3?3:4,j*5+Math.round(x))
    }
    sash(p[20],3.19,y,3.49,1.22,4,22+j*7)
    if(j>=2){
      for(const e of [p[0],p[10]])
        for(const x of [1.17,4.43])sash(e,x,y,.54,1.22,1,32+j)
    }
  }
  // 縦の伸縮目地と横の切り替え。壁の出隅には濃い赤を一筋だけ残す。
  for(const i of [11,12,13,14,20,21]){
    const e=p[i],n=Math.max(2,Math.round(e.length/4))
    for(let j=0;j<=n;j++){
      const x=mix(.53,e.length-.53,j/n)
      e.plate(detail,x-.012,x+.012,.25,13.96,.006,0xbc9f98)
    }
    for(const y of [4.02,7.16,10.18])e.plate(detail,0,e.length,y-.009,y+.009,.004,0x75504f)
    e.plate(detail,.003,.066,.26,13.97,.007,darkBrick)
  }
  // 南西の白い階段室。渡り廊下側の接続面（17番）は白壁のまま。
  const west=p[19],ww=west.length
  west.trim(main,1.98,7.03,.114,3.65,13.99,.23,0xced2d1)
  for(const [j,y] of floors.entries()){
    if(!j){
      sash(west,1.96,1.95,3.18,2.43,4,31,{d:.25,glass:0x4b626b})
    }else{
      sash(west,1.96,y,3.24,1.27,4,j*13,{d:.25})
      sash(west,1.96,y-1.16,3.24,.72,3,j*17,{d:.25})
    }
    sash(west,ww-1.05,y-.49,1.47,1.80,2,j*23,{transom:true})
    sash(p[18],2.85,y,2.36,1.28,2,j*3+8)
  }
  for(const x of [.06,3.89,ww-.14])west.trim(main,x,6.9,.04,.16,14,.19,0x9ca1a4)
  // 車寄せの角窓、風除室、ひさし
  for(let i=0;i<5;i++){
    const e=apron[i],w=e.length
    e.trim(main,w*.5,4.18,.047,w+.054,.13,.28,0x827267)
    e.trim(main,w*.5,5.76,.056,w+.054,.129,.28,darkBrick)
    sash(e,w*.5,4.95,w-.045,1.36,i===2?4:2,i+14,{d:.072})
    if(i!==2){
      sash(e,w*.5,2.14,w-.09,2,i===4?1:2,i+73,{light:i%2===0?123:183,glass:0x8c988d})
    }
  }
  const door=apron[2],dw=door.length,threshold=ground(main,-.5,-1.45)+.076
  sash(door,dw/2,threshold+1.124,dw-.04,2.23,4,17,{light:201,d:.13,frame:0xc3b799,glass:0x827969})
  door.trim(detail,dw/2,threshold+.934,.226,dw-.04,.039,.027,0xe9d8b3)
  door.trim(detail,dw/2,threshold+.086,.214,dw-.04,.086,.044,0x737067)
  for(const x of [dw*.5-.115,dw*.5+.115])door.trim(detail,x,threshold+.93,.248,.038,.58,.054,0xc8bc9f)
  for(const [x,z] of [[-2.51,-1.67],[1.56,-1.72]])box(main,x,2.26,z,.18,2.54,.22,0x938c7b)
  const stepZ=-1.98
  box(main,-.50,threshold-.14,stepZ,4.38,.28,.92,0xc8beaf)
  block(main,-.50,stepZ,4.38,.92,threshold-.28,threshold)
  box(detail,-.5,threshold+.012,stepZ,3.34,.022,.53,0x665747)
  // ひさしの高さは建物1666の下面・上面に合わせる。柱の間には車道667がある。
  const shelter=parts.get(1666),base=shelter.base-main.base,top=base+shelter.h,soffit=base+shelter.minH
  const [s0,s1,s2,s3]=points(1666)
  const nose=edge(s1,s2),front=average(s1[1],s2[1]),rear=average(s0[1],s3[1])
  const length=rear-front,mid=average(front,rear),cx=average(s1[0],s2[0]),width=nose.length
  // 屋根の辺の小さな振れに合わせ、先端、両脇、天井を同じ四隅から組む。
  const deck=height=>[s0,s1,s2,s3].map(([x,z])=>[x,height,z])
  face(main,deck(top).reverse(),0x67656a)
  face(main,deck(soffit),0xcbbfa8)
  for(const f of [nose,edge(s0,s1),edge(s2,s3)]){
    f.plate(brick,0,f.length,soffit+.04,top,0,0xd4beb5,0,1.27)
    f.trim(main,f.length/2,top-.023,.018,f.length+.046,.075,.098,deep)
    f.trim(main,f.length/2,soffit+.022,.012,f.length+.026,.087,.091,0xb7afa2)
  }
  nose.trim(main,width*.5,soffit-.17,-.751,width-.51,.33,.34,0xbcb8aa)
  for(const x of [.36,width-.36]){
    const [a,,b]=nose.p(x,0,-.79),floor=ground(main,a,b)-.14
    box(main,a,average(floor,soffit),b,.45,soffit-floor,.54,0xbdb9b2,nose.yaw)
    box(main,a,soffit-.129,b,.54,.26,.67,0xc7c3b7,nose.yaw)
    box(main,a,floor+.21,b,.48,.42,.57,0x99938b,nose.yaw)
    block(main,a,b,.45,.54,floor,soffit,nose.yaw)
    nose.trim(main,x,soffit-.084,-length/2,.212,.18,length-.15,0xb5a992)
  }
  for(const dist of [1.75,4.42,7.13,8.88]){
    for(const x of [1.03,width-1.03]){
      const [a,,b]=nose.p(x,0,-dist)
      cyl(main,a,soffit-.021,b,.127,.127,.048,0x857763,10)
      cyl(main,a,soffit-.053,b,.107,.107,.027,0xffedbf,10,0,0,0,224)
      // 暖色は天井付近だけに置く。周囲の環境光や地面の材質には触れない。
      const center=[a,soffit-.006,b]
      for(let i=0;i<8;i++){
        const ring=j=>[a+.62*Math.cos(j*Math.PI/4),soffit-.006,b+.79*Math.sin(j*Math.PI/4)]
        face(detail,[center,ring(i),ring(i+1)],[0xffdda0,0xcbbfa8,0xcbbfa8])
      }
    }
  }
  for(const dist of [1.13,4.9,8.6])nose.trim(detail,width/2,soffit-.013,-dist,width-.84,.026,.047,0xa19885)
  // 柔らかく角を落とした積雪。切り口の縦面と天面を別の色にする。
  function cap(g,x,y,z,w,d,h,seed){
    const ring=(scale,lift)=>Array.from({length:16},(_,i)=>{
      const phi=i*Math.PI/8
      const waver=t=>Math.sign(t)*Math.abs(t)**.43
      return [x+w*.5*scale*waver(Math.cos(phi)),y+lift*h+h*.11*jitter(i+seed),z+d*.5*scale*waver(Math.sin(phi))]
    })
    const elongated=d>5
    const a=ring(1,-.12),b=ring(elongated ? .996 : .976,.62),top=ring(elongated ? .953 : .874,.95)
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      face(g,[a[i],b[i],b[j],a[j]],[blueSnow,fresh,fresh,blueSnow])
      face(g,[b[i],top[i],top[j],b[j]],fresh)
      face(g,[[x,y+h*1.15,z],top[j],top[i]],fresh)
    }
  }
  cap(winter,cx+.063,top,mid,width+.056,length+.01,.35,15)
  // v方向ではなく等高線に沿って除雪の残りをつなぐ。開口部に雪壁を置かない。
  function drift(g,X,Z,span,depth,high,seed,steps=12){
    const pts=[],indices=[],rgb=[]
    for(let i=0;i<=steps;i++){
      const t=i/steps,swell=Math.sin(Math.PI*t)**.44,x=X+span*(t-.5)
      const ridge=Z+depth*(.076*jitter(seed*3+i)-.038)
      const h=high*(.875+.22*jitter(seed+i)+.06*Math.sin(5*t+seed))*swell
      const slope=[[-.5,0],[-.38,.43],[-.19,.86],[.04,1],[.37,.39],[.5,0]]
      for(const [j,[d,scale]] of slope.entries()){
        const z=ridge+depth*d*(.8+.2*swell)+depth*(jitter(17*i+j+seed)-.5)*.031
        const yy=ground(g,x,z)+(j===0||j===5||!i||i===steps?-.082:h*scale)
        const c=ink(blueSnow).clone().lerp(ink(fresh),.31+scale*.69)
        const k=pts.length/3
        pts.push(x,yy,z);rgb.push(c.r,c.g,c.b)
        if(i&&j)indices.push(k-7,k-6,k,k-7,k,k-1)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setIndex(indices);geo.computeVertexNormals()
    add(g,geo,null)
  }
  // 斜めからも枝の間に玄関が見えるよう、株ごとに枝を分けて伸ばす。
  const relative=(g,point)=>{
    const [x,z]=local(foliage,...offset(g,point[0],point[2]))
    return [x,g.base+point[1]-foliage.base,z]
  }
  function bush(x,z,height,seed,r){
    const y=ground(main,x,z),lean=(jitter(seed+2)-.5)*.4
    for(let i=0;i<4;i++){
      const a=i*2.33+.52*seed
      const start=[x+.05*Math.sin(a),y-.052,z+.04*Math.cos(a)]
      const p=[x+lean*.64+.16*Math.cos(a),y+height*(.43+jitter(seed+i)*.36),z+.125*Math.sin(a)]
      const end=[x+lean+r*.7*Math.cos(a),y+height*(.8+jitter(seed-i)*.22),z+r*.63*Math.sin(a)]
      twig(outside,start,p,.027,0x645044,4,.017)
      twig(outside,p,end,.019,0x614b40,4,.004)
      const branch=[end[0]+.19*Math.cos(a+.83),end[1]-.03,end[2]+.14*Math.sin(a+.83)]
      twig(outside,p,branch,.014,0x625343,3,.002)
      const base=relative(main,start.map((q,j)=>mix(q,p[j],.72)))
      const target=relative(main,end.map((q,j)=>mix(p[j],q,1.23)))
      spray(tips,base,target,.71+jitter(seed+i)*.23,i+seed*9,3)
      spray(tips,relative(main,p),relative(main,branch),.55,seed*6+i,2)
      if(i%2===0)ball(foliage,...relative(main,[p[0],end[1]-.158,p[2]]),r*.98,height*.34,r,
        i===0?0x688047:0x506c3c)
      if((seed+i)%3===1)ball(winter,end[0],end[1]-.045,end[2],.193+.075*jitter(i+seed),.083+.042*jitter(seed),.173+.067*jitter(seed+5),fresh)
    }
  }
  for(let i=0;i<24;i++){
    const x=-5.48+i*.434,z=-12.11+.029*x*x
    bush(x,z,1.08+jitter(i)*.26,64+i,.34)
  }
  for(const x of [-3.83,-.46,2.92]){
    const z=-12.1+.029*x*x,y=ground(main,x,z)
    block(main,x,z,3.20,.46,y-.11,y+1.09,-.058*x)
    drift(winter,x,z,4.08,1.6,.48,41+x,10)
  }
  for(const [i,x] of [-13.53,-11.09,-8.51,-6.19,-4.10,3.93,5.57,7.35,9.98,12.16].entries()){
    const z=Math.abs(x)<4.3?-1.85:-.79
    bush(x,z,.94+jitter(i)*.22,34+i,.456)
  }
  drift(winter,8.6,-.56,9.67,1.23,.35,92)
  drift(winter,-9.87,-.59,10.14,1.29,.42,201)
  // 東側の角の標識は輪郭だけ。赤白の細い目印は冬の除雪時だけ見せる。
  function snowPole(g,x,z,h){
    const y=ground(g,x,z)-.063
    for(let i=0;i<6;i++)cyl(g,x,y+(i+.5)*h/6,z,.034,.036,h/6,i%2?0xab3239:0xe5e2d3,6)
  }
  function globe(g,x,z,height){
    const y=ground(g,x,z),dark=0x3e4547
    cyl(g,x,y+height/2-.17,z,.055,.079,height-.21,dark,8)
    cyl(g,x,y+.28,z,.098,.126,.71,0x464d50,8)
    cyl(g,x,y+height-.23,z,.155,.11,.14,deep,8)
    cyl(g,x,y+height-.102,z,.28,.16,.193,0xbbc8c9,12,0,0,0,232)
    cyl(g,x,y+height+.076,z,.22,.28,.163,0xe8ebdd,12,0,0,0,235)
    cyl(g,x,y+height+.19,z,.07,.22,.085,0xa5b1b1,12)
    cyl(g,x,y+height-.019,z,.287,.287,.054,0x76797a,12)
    block(g,x,z,.179,.179,y-.07,y+height)
  }
  globe(detail,28.69,-1.61,4.801)
  snowPole(winter,26.02,-3.22,1.94)
  snowPole(winter,17.43,-11.77,1.947)
  drift(winter,27.08,-2.43,8.1,1.78,.41,54)
  drift(winter,17.23,-11.21,4.7,1.8,.32,94)
  for(const x of [27.49,29.12])box(detail,x,ground(main,x,1.99)+.742,1.99,.068,1.82,.061,deep)
  const mount=ground(main,28.30,1.99)+1.128
  box(detail,28.30,mount,1.99,1.74,.98,.082,0x35404a)
  box(detail,27.94,mount,1.929,.85,.87,.057,0x8e3431)
  box(detail,28.78,mount-.06,1.929,.72,.62,.05,white)
  box(detail,28.78,mount+.342,1.929,.72,.15,.05,0x943733)
  drift(winter,27.11,1.38,4.02,2.55,.411,217,10)
  // 会館の低い両翼と玄関
  // 既存模型の金属屋根に薄く重ねる。冬以外は赤い屋根がそのまま現れる。
  function roofSnow(x,y,z,w,d,rise,hip=0){
    const corners=(h,span,depth)=>[
      [x-span,h,z-depth],[x+span,h,z-depth],[x+span,h,z+depth],[x-span,h,z+depth]
    ]
    const foot=corners(y+.004,w/2+.027,d/2+.046)
    const lip=corners(y+.137,w/2-.004,d/2-.031)
    const ridge=corners(y+rise+.158,w/2-hip,.108)
    for(let j=0;j<4;j++){
      const n=(j+1)%4
      face(snow,[foot[j],lip[j],lip[n],foot[n]],[blueSnow,fresh,fresh,blueSnow])
      face(snow,[lip[j],ridge[j],ridge[n],lip[n]],[fresh,0xf3f6fb,0xf3f6fb,fresh])
    }
    face(snow,ridge.reverse(),fresh)
  }
  roofSnow(-.82,6.84,0,17.63,10.37,3.17,4.56)
  roofSnow(-15.255,3.39,0,12.85,10.04,2.14)
  roofSnow(14.445,3.39,0,14.53,10.04,2.14)
  for(const s of [-1,1]){
    const x=-1.35
    const q=[[x+2.98*s,7.065,-6],[x+2.98*s,7.065,-4.05],[x,8.734,-4.05],[x,8.734,-6]]
    face(snow,s===1?q.slice().reverse():q,fresh)
    const [A,,,D]=q
    const down=([x,y,z])=>[x,y-.195,z]
    const lip=[A,D,down(D),down(A)]
    face(snow,s===1?lip.reverse():lip,blueSnow)
  }
  // 写真で白く覆われた左棟。雪がない時期は元の窓を残す。
  for(let i=0;i<8;i++){
    const x=7.84+(i+.5)*1.67
    box(snow,x,1.975,-4.891,1.659,2.092,.054,i%3===0?0xc8ccce:0xd1d3d2)
    box(snow,x-.831,2.01,-4.924,.027,2.15,.044,0x9da3a6)
    box(snow,x,2.098,-4.928,1.654,.023,.023,0xaeb5b6)
  }
  // 右棟は一つ置きに外枠を太くし、縦長の引き戸と上段の欄間を描き分ける。
  for(let i=0;i<=10;i++){
    const x=-20.915+i*1.132
    box(hall,x,2.08,-4.883,i%2===0 ? .114 : .034,2.24,.064,0xd8d7cf)
    if(i%2===0&&i<10)box(hall,x+1.132,2.99,-4.884,2.12,.047,.072,0xc1bfb8)
  }
  box(hall,-15.255,.924,-4.925,11.63,.073,.096,0x5b4f4c)
  for(const x of [-15.47,15.01]){
    box(hall,x,5.81,-1.59,.746,3.59,.732,0x884b40)
    for(let i=0;i<11;i++)box(hall,x,6.05+.132*i,-1.965,.721,.014,.029,0xbc8a78)
  }
  const axis=-1.35
  for(const s of [-1,1]){
    const x=axis+s*2.21
    box(hall,x,1.52,-6.86,.453,3.246,.442,0xb6b5b1)
    const post=axis+s*1.917
    box(hall,post,1.41,-5.947,.326,2.913,.299,0xb4b4b1)
    box(hall,post,1.30,-6.12,.28,1.19,.055,s===-1?0xb08154:0x794836)
    box(hall,post,2.32,-6.135,.143,.426,.079,deep)
    box(hall,post,2.32,-6.181,.086,.362,.042,0xe2e0d8,0,0,0,185)
    box(hall,axis+s*1.385,1.41,-5.955,.067,2.934,.077,frame)
    box(hall,axis+s*.045,1.168,-5.962,.043,2.332,.072,0xc1c1b9)
    for(const x of [axis+s*1.62,axis+s*1.02,axis+s*.36]){
      box(hall,x,3.901,-7.193,.03,.781,.031,grey)
    }
    beam(hall,[axis+s*1.62,4.29,-7.20],[axis+s*1.62,4.29,-5.787],.027,grey)
  }
  box(hall,axis,4.29,-7.197,3.31,.044,.046,frame)
  box(hall,axis,1.096,-5.943,3.475,.097,.072,0xbcb9ae)
  box(hall,axis,2.32,-5.949,3.475,.055,.062,0xc6c3bb)
  box(hall,axis,2.89,-6.82,4.481,.227,.459,0xacada9)
  box(hall,axis,3.259,-6.44,5.573,.362,2.20,0xb5b7b8)
  box(hall,axis,3.47,-6.44,5.625,.117,2.228,0x586268)
  cap(snow,axis,3.51,-6.44,5.671,2.25,.24,28)
  // 玄関の階段は既存の3段に合わせる。踊り場手前で手すりを止め、左右を空ける。
  for(let i=0;i<3;i++){
    const z=-7.24-.29*i,top=-.105-.14*i,w=4.8+i*.12
    box(hall,axis,top-.027,z-.339,w,.059,.049,0x706961)
    block(hall,axis,z,w,.66,top-.47,top)
    // 踏み面の上は薄く残し、段の縁から不揃いに雪がのぞく。
    let prev
    for(let j=0;j<=8;j++){
      const x=axis+(j-4)*.49,seed=17*i+j
      const end=j===0||j===8
      const edge=z-(end?.35:.365+.035*jitter(seed)),y=top+(end?-.025:.014+.026*jitter(seed+9))
      const row=[[x,top-.034-.024*jitter(seed+1),z-.359],[x,y,edge],[x,y+.015,z+(i?-.037:.073)]]
      if(prev){
        face(snow,[prev[0],prev[1],row[1],row[0]],[blueSnow,fresh,fresh,blueSnow])
        face(snow,[prev[1],prev[2],row[2],row[1]],fresh)
      }
      prev=row
    }
  }
  const rail=0x989f9f
  for(let i=0;i<4;i++){
    const z=-7.06-i*.345,y=-.058-i*.139
    cyl(hall,axis,y+.396,z,.024,.024,.938,rail,8)
  }
  beam(hall,[axis,.824,-7.03],[axis,.404,-8.13],.032,rail,8)
  beam(hall,[axis,.824,-7.03],[axis,.824,-6.69],.032,rail,8)
  for(const x of [6.91,-6.18])snowPole(snow,x,-11.58,1.98)
  drift(snow,13.27,-9.61,18.85,6.15,1.23,91,25)
  drift(snow,12.03,-9.74,7.88,5.75,1.85,176,15)
  drift(snow,2.55,-9.91,5.62,5.9,.89,59,15)
  drift(snow,-12.06,-9.58,20.821,6.252,.77,217,26)
  drift(snow,-18.09,-10.28,9.08,4.5,1.26,23,14)
  // 雪かきで左右に寄せた雪。中央の手すりと左右の通り道は空ける。
  drift(snow,axis+2.51,-8.07,3.50,3.84,.78,71,10)
  drift(snow,axis-2.69,-8.20,3.55,3.92,.65,56,10)
  // 会館前の幹。枝先は隣の枝より上で二つに分かれ、幹の向きに反って伸びる。
  // 落葉樹の細い枝は近くでだけ表示する。樹種や夏の枝張りは確定していない。
  function trunk(x,z,scale,lean,seed,pale=false,bend=0){
    const y=ground(stone,x,z),sw=scale,shade=pale?0xbdb8ae:0x65574d
    // 小塔の西の二本は、根元から離れるにつれ玄関の外側へ枝を伸ばす。
    const pt=(a,b,c)=>{
      const t=bend*Math.max(0,Math.min(1,(b-1.3)/3.2))
      return [x+(a*(1-.33*t)-1.4*t)*sw,y+b*sw,z+c*sw]
    }
    const root=pt(0,-.22,0),joint=pt(.089*lean,1.09,-.013),fork=pt(-.11*lean,2.61+.24*jitter(seed),.11)
    const mid=pt(.032*lean,1.768,.077)
    const line=stem(stone,[root,pt(.035*lean,.37,.021),joint,mid,fork],
      [.281,.249,.204,.192,.162].map(r=>r*sw),9,shade,seed)
    for(let i=0;i<5;i++){
      const r=1.3*i
      twig(stone,pt(0,.34,0),pt(.68*Math.cos(r),-.166,.54*Math.sin(r)),.135*sw,shade,5,.047*sw)
    }
    if(pale)for(let j=0;j<12;j++){
      const h=.26+j*.19
      const [xx,yy,zz]=onStem(line,y+h*sw)
      const r=h<=1.09?mix(.261,.204,h/1.09):mix(.204,.162,(h-1.09)/1.63)
      box(twigs,xx+.077*sw*Math.sin(j*2.19),yy,zz-(r-.016)*sw,(.073+jitter(j)*.144)*sw,
        .018*sw,.069*sw,0x746c68,.18*Math.cos(j),0,.18*Math.sin(j))
    }
    for(let i=0;i<5;i++){
      const phi=1.215*i+seed+.19*jitter(i*seed)
      const d=1+jitter(i+seed)*1.148,ax=Math.cos(phi),az=Math.sin(phi)
      const q=pt(ax*d*.68+lean*.22,4.52+jitter(seed+i)*1.1,az*d*.71)
      const r=pt(ax*d-.28*lean,6.33+jitter(seed-2*i)*2.14,az*d-.43)
      const tip=pt(ax*d*1.33+.43,8.54+jitter(seed+3*i)*2.91,az*d*1.24)
      const join=onStem(line,mix(fork[1],mid[1],.63*jitter(seed*7+i)))
      const arm=stem(stone,[join,q,r],[.10*sw,.071*sw,.039*sw],5,shade,seed+i)
      twig(twigs,r,tip,.043*sw,shade,5,.009*sw)
      spray(tips,r,tip,2.14*sw,seed+i,3)
      for(let j=0;j<4;j++){
        const t=.16*(j+1)
        const P=j<2?onStem(arm,mix(q[1],r[1],t)):r.map((v,k)=>mix(v,tip[k],t))
        const psi=phi+(j%2===0?1.16:-.94)+.415*Math.sin(seed+j),a=Math.cos(psi),b=Math.sin(psi)
        const Q=[P[0]+a*1.21*sw,P[1]+(.66+.3*jitter(seed+j))*sw,P[2]+b*1.38*sw]
        const R=[Q[0]+a*.73*sw,Q[1]+(1.08+jitter(i-j+seed))*sw,Q[2]+b*.8*sw]
        twig(twigs,P,Q,.032*sw,shade,4,.014*sw)
        twig(twigs,Q,R,.016*sw,shade,4,.003*sw)
        spray(tips,Q,R,1.87*sw,seed+i*11+j,3)
        const end=[Q[0]+b*.81*sw,Q[1]+.97*sw,Q[2]-a*.89*sw]
        spray(tips,Q,end,1.458*sw,seed+i*13+j,2)
      }
      const color=[0x62783c,0x718549,0x72874e,0x546d42,0x617641][i]
      ball(foliage,...r,1.74*sw,1.52*sw,1.66*sw,color)
      ball(foliage,...tip,1.36*sw,1.81*sw,1.44*sw,color)
    }
    block(stone,x,z,.38*sw,.38*sw,y-.12,y+2.47)
  }
  const moved=local(hall,-459.70,18.88)
  trunk(...moved,1.18,-1,15)
  trunk(9.24,-8.74,1.06,.76,12,true)
  trunk(10.06,-8.29,.95,-1.32,18)
  trunk(17.43,-10.40,1.28,-1.52,23)
  trunk(-6.26,-10.04,1.12,.81,42,false,1)
  trunk(-6.99,-9.42,1.17,.68,34,true,.45)
  trunk(-8.64,-11.31,.85,1.72,5)
  // 健土健民の碑
  // 駐車場の北縁がくぼむ場所。目の前の道路と並木へ渡る車道は空ける。
  const mx=.76,mz=-27.76,my=ground(stone,mx,mz)
  const point=(x,y,z)=>[mx+x,my+y,mz+z]
  function grain(){
    const size=128,pixels=new Uint8Array(size*size*4)
    for(let i=0;i<size*size;i++){
      const a=jitter(i*4+17),b=jitter(i*7+853)
      const t=Math.round(161+(a-.45)*72+(b<.09?-53:b>.89?38:0))
      pixels.set([t-4,t-1,t+4,255],4*i)
    }
    const map=new T.DataTexture(pixels,size,size)
    map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
    map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
    map.needsUpdate=true
    return map
  }
  const granite={...alumnus,name:'会館前の石碑の石組み',map:grain}
  function slab(x,y,z,w,h,d,c){
    const [X,Y,Z]=point(x,y,z)
    const ring=t=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([a,b])=>[X+a/2,Y+t*h/2,Z+b/2])
    const a=ring(-1),b=ring(1)
    for(let i=0;i<4;i++){
      const j=(i+1)%4,width=i%2?d:w
      face(granite,[a[i],b[i],b[j],a[j]],c,0,[[0,0],[0,h],[width,h],[width,0]])
    }
    face(granite,b.reverse(),c,0,[[0,0],[w,0],[w,d],[0,d]])
  }
  slab(0,.037,.008,4.59,.26,2.77,0xb6b9bb)
  slab(0,.187,0,3.68,.111,1.766,0xd3d5d6)
  slab(0,.378,0,3.418,.284,1.347,0xf3f4f5)
  // 石板中央の黒い面は、下ほど幅が狭くなる。周囲の石との段差と面取りを残す。
  slab(0,1.281,0,2.996,1.543,.489,0xf2f5f8)
  for(const s of [-1,1]){
    slab(s*1.28,2.19,0,.436,.315,.489,0xeeeff2)
    box(stone,...point(s*1.28,2.049,.24),.437,.019,.031,0x696e73)
    box(stone,...point(s*1.194,1.24,.242),.589,.016,.02,0x63686d)
  }
  let last
  for(let i=0;i<=16;i++){
    const t=i/16,y=.527+1.504*t,x=1.053-.674*(1-t)**2.43
    const s=shade(0x283442,.72+.23*Math.sin(t*Math.PI)+.12*t)
    if(last){
      const {w,h,c}=last
      face(stone,[point(-w,h,.264),point(w,h,.264),point(x,y,.264),point(-x,y,.264)],[c,c,s,s])
      for(const side of [-1,1]){
        const p=[point(side*w,h,.264),point(side*(w+.021),h,.243),
                 point(side*(x+.021),y,.243),point(side*x,y,.264)]
        face(stone,side===1?p:p.reverse(),0x49505d)
      }
    }
    last={w:x,h:y,c:s}
  }
  box(stone,...point(0,2.032,.251),2.087,.012,.021,0x626d78)
  block(stone,mx,mz,4.59,2.77,my-.12,my+.167)
  block(stone,mx,mz,3.416,1.347,my+.167,my+.52)
  block(stone,mx,mz,2.99,.49,my+.517,my+2.346)
  cap(snow,mx,my+.519,mz+.413,3.02,.462,.088,6)
  cap(snow,mx-.13,my+.169,mz+1.03,3.684,.62,.141,8)
  cap(snow,mx,my+2.046,mz,2.07,.458,.027,4)
  // 石碑の背後は左右の木の間から並木が見える。既存の針葉樹はそのまま残す。
  for(const [i,[x,z]] of [[-.98,-29.88],[2.06,-30.34]].entries()){
    const y=ground(stone,x,z),s=i?1:-1
    const line=stem(stone,[[x,y-.13,z],[x+s*.143,y+2.96,z+.11],[x+s*.41,y+7.28,z-.358]],
      [.292,.217,.058],8,0x594a3d,i*53+9)
    block(stone,x,z,.453,.465,y-.15,y+3.74)
    for(let j=0;j<11;j++){
      const angle=j*2.37+i*3.27,dy=2.43+j*.399
      const dist=2.31+.78*jitter(121+i+j)-.13*j
      const a=x+s*.239+dist*Math.cos(angle),b=z+dist*Math.sin(angle)
      const m=y+dy+.78+.41*jitter(j*73)
      const anchor=onStem(line,y+dy),end=[a,m,b]
      beam(stone,anchor,end,.08,0x645140,6,.027)
      for(let step=0;step<6;step++){
        const start=anchor.map((v,k)=>mix(v,end[k],.26+.113*step))
        const angle2=angle+(step%2===0?1:-1)*(.12+.85*jitter(j*17+step))
        const length=1.24+.67*jitter(j+step)
        spray(needles,start,[start[0]+length*Math.cos(angle2),start[1]+.32+.93*jitter(j*11+step),start[2]+length*Math.sin(angle2)],
          1.63+.56*jitter(j+step*7),step*37+j*11+i,2)
      }
    }
    spray(needles,[x+s*.41,y+7.26,z-.358],[x+s*.53,y+8.99,z-.39],2.64,i*19+58,7)
  }
  // 会館の西側に続く駐車場。標識の記号や読めない文字は転記しない。
  const sx=-3.82,sz=-26.938,sy=ground(hall,sx,sz)
  cyl(hall,sx,sy+.99,sz,.035,.044,2.12,0x827d76,8)
  box(hall,sx,sy+1.752,sz,.675,.49,.052,0xd3cdb8,.74)
  snowPole(snow,sx-.502,sz+.228,2.13)
  drift(snow,-3.568,-26.51,2.314,1.36,.347,63)
  drift(snow,-10.38,-32.344,12.619,1.436,.382,76)
  globe(hall,-9.59,-32.824,4.426)
  // 文字は確認できた建物名と碑だけ。写真の筆跡や署名は写さず、端末の活字を使う。
  const alphabet=[...new Set('酪農学園本館同窓生会健土民の建精神')]
  function printMap(){
    if(typeof document==='undefined')return null
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=512
    const ctx=canvas.getContext('2d')
    if(!ctx)return null
    ctx.fillStyle='white'
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='bold 107px "Yu Gothic","Hiragino Kaku Gothic ProN",sans-serif'
    for(let i=0;i<alphabet.length;i++)ctx.fillText(alphabet[i],(i%8)*128+64,Math.floor(i/8)*128+68,120)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    return map
  }
  function name(g,chars,x,y,z,size,pitch,side,c,vertical=false,angle=0){
    const X=Math.cos(angle)*side,Z=-Math.sin(angle)*side
    const coord=(dx,dy)=>{
      const a=local(lettering,...offset(g,x+X*dx,z+Z*dx))
      return [a[0],g.base-lettering.base+y+dy,a[1]]
    }
    for(const [j,char] of [...chars].entries()){
      const index=alphabet.indexOf(char)
      if(index<0)throw Error('碑と建物名の活字を確認してください')
      const d=(j-(chars.length-1)/2)*pitch,r=size/2
      const s=vertical?0:d,t=vertical?-d:0
      const ux=(index%8)/8,uy=1-Math.floor(index/8)/4
      const ring=[coord(s-r,t-r),coord(s+r,t-r),coord(s+r,t+r),coord(s-r,t+r)]
      face(lettering,ring,c,0,[[ux,uy-.25],[ux+.125,uy-.25],[ux+.125,uy],[ux,uy]])
    }
  }
  name(main,'酪農学園本館',cx,average(soffit,top),front-.032,.304,.315,-1,0xfff7ec,false,nose.yaw)
  name(hall,'同窓生会館',axis-1.917,1.30,-6.153,.22,.206,-1,0x302421,true)
  name(stone,'健土',mx+.298,my+1.57,mz+.271,.484,.462,1,0xedeee9,true)
  name(stone,'健民',mx-.276,my+1.159,mz+.271,.488,.47,1,0xedeee9,true)
  name(stone,'酪農学園の建学の精神',mx,my+.378,mz+.681,.23,.273,1,0x262529)
  finish()
  // 冬に葉は残さない。色は必ず初夏の元の値から求め、季節を往復してもずれないようにする。
  let summer
  k.season(s=>{
    if(s==='winter')return
    const data=scene.getObjectByName(foliage.name)?.geometry.attributes.color
    if(!data)return
    if(!summer)summer=data.array.slice()
    for(let i=0;i<summer.length;i+=3){
      const r=summer[i],g=summer[i+1],b=summer[i+2]
      if(s==='autumn')data.setXYZ(i/3,r*2.93,g*.781,b*.63)
      else if(s==='spring')data.setXYZ(i/3,r*1.19,g*1.242,b*1.1)
      else data.setXYZ(i/3,r,g,b)
    }
    data.needsUpdate=true
  })
}
