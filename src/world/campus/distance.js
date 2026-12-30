// 右奥の歩道に沿う刈り込み。位置と枝張りは推定。横断道路の先の畑は空ける。
export default function build(k) {
  const {THREE:T,scene,section,add,osm,toXZ,heightAt,woodland}=k
  const vec=(...a)=>new T.Vector3(...a)
  const line=id=>osm.roads[id].pts.map(p=>toXZ(...p))
  const road=line(94),walk=line(662).reverse()
  // 道の折れに合わせ、道の端からの距離を一定に保つ。
  function along(points,d,side){
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,w]=points[i]
      const len=Math.hypot(u-x,w-z)
      if(d<=len){
        const dx=(u-x)/len,dz=(w-z)/len
        return [x+dx*d-dz*side,z+dz*d+dx*side]
      }
      d-=len
    }
  }
  const [x0,z0]=along(road,54,3)
  const roots=[]
  woodland?.forEachTree?.((x,z)=>{
    if(Math.abs(x-x0)<66&&Math.abs(z-z0)<66)roots.push([x,z])
  })
  const here=(x,z)=>vec(x-x0,heightAt(x,z),z-z0)
  const part=(name,seasons)=>{
    const g=section('坂道・'+name,x0,z0)
    g.mode='plain'
    if(seasons)g.seasons=seasons
    return g
  }
  const wood=part('並木と刈り込みの枝')
  const leaf=part('並木と刈り込みの葉',['spring','summer','autumn'])
  const snow=part('刈り込みの雪',['winter'])
  snow.cast=false
  const pos=[],col=[],idx=[]
  const twigMat=scene.getObjectByName('冬の枝先')?.material
  const tips=[],uv=[],faces=[]
  let state=84205
  const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
  const drift=n=>(rand()*2-1)*n

  // 断面の頂点を共有し、大枝を途中で折りながら先に向かって細くする。
  function limb(pts,rs,color,sides){
    const c=new T.Color(color)
    let u=vec(1,0,0)
    for(let i=0;i<pts.length;i++){
      const p=pts[i]
      const dir=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]).normalize()
      if(Math.abs(dir.dot(u))>.94)u=vec(0,0,1)
      const v=vec().crossVectors(dir,u).normalize()
      u=vec().crossVectors(v,dir)
      const start=pos.length/3
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides
        const q=p.clone().addScaledVector(u,rs[i]*Math.cos(a)).addScaledVector(v,rs[i]*Math.sin(a))
        const tone=.92+drift(.19)
        pos.push(q.x,q.y,q.z)
        col.push(c.r*tone,c.g*tone,c.b*tone)
        if(i){
          const l=start+j,r=start+(j+1)%sides
          idx.push(l-sides,r-sides,r,l-sides,r,l)
        }
      }
      if(i===pts.length-1)for(let j=2;j<sides;j++)idx.push(start,start+j-1,start+j)
    }
  }
  // grove の細枝材質を共有。各房を別方向に広げ、根元を枝の節に合わせる。
  function spray(p,d,size,count){
    if(!twigMat)return
    const start=rand()*6.28
    for(let j=0;j<count;j++){
      const t=start+j*2.4, r=.18+.57*rand()
      const arm=d.clone().normalize().add(vec(r*Math.cos(t),.29+drift(.24),r*Math.sin(t))).normalize()
      const across=arm.clone().cross(vec(Math.sin(t),drift(.32),-Math.cos(t))).normalize()
      const tile=Math.floor(rand()*4),base=tips.length/3,l=size*(1+drift(.2))
      for(const v of [.014,.985])for(const u of [.014,.986]){
        const q=p.clone().addScaledVector(arm,(v-.03125)*l).addScaledVector(across,(u-.5)*l*1.08)
        tips.push(q.x,q.y,q.z)
        uv.push(((tile%2)+u)/2,((tile>>1)+v)/2)
      }
      faces.push(base,base+1,base+3,base,base+3,base+2)
    }
  }
  // 葉の形は一組だけ作る。季節変更時にこの部分の頂点色だけを変更する。
  const palette=[
    ['#9eba68','#aec66d','#92b35d'],
    ['#527c42','#668a46','#487248'],
    ['#b47d38','#c9a449','#ad6434']
  ].map(row=>row.map(c=>new T.Color(c)))
  const hues=[]
  function crown(p,w,h,d,i){
    k.ball(leaf,p.x,p.y,p.z,w,h,d,palette[1][i])
    hues.push([leaf.p.length/3,i,.93+drift(.14)])
  }
  k.season(s=>{
    if(s==='winter')return
    const colors=scene.getObjectByName(leaf.name)?.geometry.attributes.color
    if(!colors)return
    const row=palette[s==='spring'?0:s==='autumn'?2:1]
    let i=0
    for(const [end,hue,f] of hues){
      const c=row[hue]
      while(i<end)colors.setXYZ(i++,c.r*f,c.g*f,c.b*f)
    }
    colors.needsUpdate=true
  })

  // 左側では街灯の後ろに直立する一本、その先で校舎脇に続く枝。
  // 右側では白っぽい幹から低く枝分かれする並木へ移る。歩道の出入口は空ける。
  const locations=[
    [26.1,-4.53,13.3,.208,0x63564e],
    [50.35,-3.73,11.8,.17,0x62574f],
    [58.5,-4.45,10.6,.183,0x6b5f56],
    [72.5,-4.86,8.2,.147,0x695f59],
    [79.4,-4.54,8.7,.152,0x766a60],
    [31.5,5.42,11.2,.17,0xb5afa8],
    [38.2,5.38,10.6,.193,0x736862],
    [44.5,4.49,8.6,.163,0x665b56],
    [50.4,4.74,9.3,.178,0x66594f],
    [59.7,4.6,8.8,.16,0x6b5e52],
    [80.1,6.12,6.3,.137,0x72665a]
  ]
  for(const [j,[d,side,h,r,color]] of locations.entries()){
    const [x,z]=along(road,d,side)
    if(roots.some(([u,v])=>(x-u)**2+(z-v)**2<3.35**2))continue
    roots.push([x,z])
    const p=here(x,z), slant=j===0?.14:.69
    const pt=(y,u,v)=>p.clone().add(vec(u,y,v))
    const stem=[pt(-.24,0,0),pt(h*.29,drift(.13),drift(.13)),
      pt(h*.51,drift(slant*.6),drift(slant*.6)),pt(h*.77,drift(slant),drift(slant)),pt(h*.92,drift(slant),drift(slant))]
    limb(stem,[r*1.25,r*.91,r*.66,r*.29,.018],color,5)
    const top=stem.at(-1), span=h*(j===0?.20:.302)
    spray(top,vec(0,1,0),span*.8,5)
    crown(top,span*.62,span*.63,span*.57,j%3)
    const n=j===0?8:6
    for(let i=0;i<n;i++){
      const s=i/n,t=i*2.399+j*.86+drift(.29)
      const w=span*(1-.44*s*s+drift(.15))
      const joint=stem[1+Math.floor(3*s)].clone()
      const next=stem[2+Math.floor(3*s)]
      joint.lerp(next,(3*s)%1)
      const lift=h*(j===0?.045+drift(.035):.286-.165*s+drift(.05))
      const elbow=joint.clone().add(vec(.52*w*Math.cos(t),lift*.35,.52*w*Math.sin(t)))
      const tip=joint.clone().add(vec(w*Math.cos(t+.16),lift,w*Math.sin(t+.16)))
      limb([joint,elbow,tip],[r*(.61-.32*s),r*.263,.014],0x71645c,3)
      spray(tip,tip.clone().sub(elbow),span*.89,4)
      spray(elbow,vec(Math.cos(t+.93),.72,Math.sin(t+.93)),span*.8,1)
      const center=tip.clone().lerp(elbow,.31)
      center.y+=.39
      crown(center,span*.66,span*(j===0?.42:.59),span*.68,(j+i%2)%3)
    }
  }

  // 歩道の下手に、切りそろえた細い株が間を空けて続く。冬だけ上に薄い雪。
  for(let i=0;i<27;i++){
    const d=8.7+i*1.24+drift(.13)
    const [x,z]=along(walk,d,-2.95+drift(.09))
    const p=here(x,z),height=1.03+drift(.14),w=.41+drift(.052)
    const tip=p.clone().add(vec(drift(.08),height,drift(.06)))
    limb([p.clone().add(vec(0,-.17,0)),tip],[.072,.036],0x695d50,3)
    spray(p.clone().lerp(tip,.17),vec(0,1,0),height*1.26,4)
    crown(tip.clone().add(vec(0,-.31,0)),w*1.34,.66,w*1.42,2)
    k.cyl(snow,tip.x,tip.y+.038,tip.z,0,w,.122,0xdfe9f2,5,i*.89)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(col,3))
  geometry.setIndex(idx)
  geometry.computeVertexNormals()
  add(wood,geometry,null)
  if(faces.length){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(tips,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(faces)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const mesh=new T.Mesh(g,twigMat)
    mesh.name='坂道・冬の細枝'
    mesh.position.set(x0,0,z0)
    mesh.updateMatrix()
    mesh.matrixAutoUpdate=false
    mesh.userData.campusScenery=true
    mesh.raycast=()=>{}
    scene.add(mesh)
    k.season(s=>{mesh.visible=s==='winter'})
  }
}
