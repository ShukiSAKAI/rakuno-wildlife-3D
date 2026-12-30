// 南縁緑地。既存の林道と林の範囲から作る推定景観。
// 地図・観察記録・元の地面・道・立木には触らない。
export default function build(k) {
  const {THREE:T,osm,toXZ,heightAt:h,section,add,woodland,groundLight}=k
  const vertices=r=>r.pts.map(p=>toXZ(...p))
  const route=id=>vertices(osm.roads[id])
  const paths=new Map([143,142,157,102,148,168].map(id=>[id,route(id)]))
  function mask(o){
    const poly=vertices(o),xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1])
    const w=Math.min(...xs),e=Math.max(...xs),n=Math.min(...zs),s=Math.max(...zs)
    return (x,z)=>{
      if(x<w||x>e||z<n||z>s)return false
      let inside=false
      for(let j=0,i=poly.length-1;j<poly.length;i=j++){
        const [a,b]=poly[i],[c,d]=poly[j]
        if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
      }
      return inside
    }
  }
  const woods=[83,4].map(id=>mask(osm.woods[id]))
  // 西端は地図の林と草地が一部重なる。建物沿いと草地は先に除外する。
  const skip=[osm.fields[24],osm.fields[28],osm.buildings[15],osm.buildings[689],osm.buildings[1339]].map(mask)
  const inForest=(x,z)=>woods.some(f=>f(x,z))&&!skip.some(f=>f(x,z))
  // 交差部では反対側の道も避ける。自動散歩の案内線が地図の折れを
  // 省いている所は、案内線が角の内側を横切る分も空けておく。
  const clear=[]
  function protect([x,z],[a,b],radius){
    const u=a-x,v=b-z
    clear.push({x,z,u,v,r:radius*radius,l:u*u+v*v||1,
      w:Math.min(x,a)-radius,e:Math.max(x,a)+radius,n:Math.min(z,b)-radius,s:Math.max(z,b)+radius})
  }
  for(const [id,p] of paths){
    const r=(osm.roads[id].width??(osm.roads[id].kind==='service'?4.5:2.2))*.52
    for(let j=1;j<p.length;j++)protect(p[j-1],p[j],r+.27)
  }
  for(const [id,indices] of [[143,[2,8,10,12,14,16,18]],[142,[2]],[168,[9]]]){
    const p=paths.get(id)
    for(const i of indices)protect(p[i],p[i+2],1.64)
  }
  function fits(x,z){
    for(const a of clear){
      if(x<a.w||x>a.e||z<a.n||z>a.s)continue
      const t=Math.max(0,Math.min(1,((x-a.x)*a.u+(z-a.z)*a.v)/a.l))
      if((x-a.x-t*a.u)**2+(z-a.z-t*a.v)**2<a.r)return false
    }
    return inForest(x,z)
  }
  const axes=new Map()
  for(const id of [143,142,157]){
    const p=paths.get(id)
    axes.set(id,p.slice(1).map(([a,b],i)=>{
      const [x,z]=p[i],length=Math.hypot(a-x,b-z)
      return {x,z,length,angle:Math.atan2(b-z,a-x)}
    }))
  }
  // 法線は進行方向に対する右向き。外側の裾だけを角度に沿って扇形に回す。
  function sample(seg,d,angle=seg.angle){
    return {x:seg.x+d*Math.cos(seg.angle),z:seg.z+d*Math.sin(seg.angle),
      u:Math.cos(angle),v:Math.sin(angle)}
  }
  const at=(a,t,w)=>[a.x+t*a.u-w*a.v,a.z+t*a.v+w*a.u]
  let seed=73013
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const between=(a,b)=>a+(b-a)*rand()
  const tau=Math.PI*2
  const tone=new Map()
  function shade(rgb,light){
    if(!tone.has(rgb))tone.set(rgb,new T.Color(rgb))
    const c=tone.get(rgb)
    return [c.r*light,c.g*light,c.b*light]
  }

  // 春は雪の下に残った古い葉、夏は苔色の混じった林床、秋は黄褐色の葉。
  // 背景の色やライトは変えず、雪のない時期の頂点と面は使い回す。
  const colors=[
    [0x91764e,0x6d7045,0xa9713f], [0x8e8358,0x707948,0x99723d],
    [0x8a754f,0x75613e,0x96613a], [0xaa865e,0x88764b,0xc88537],
    [0x927049,0x76613e,0xb25a2d], [0xaf9162,0x978052,0xdba64b],
    [0x8a733d,0x78633f,0x996038], [0x79834a,0x52713b,0x76723e],
    [0xa2ab62,0x72944e,0xa99850], [0x6b5946,0x615342,0x65503e],
    [0x897158,0x78664d,0x835f42], [0xd8e6ee], [0xe6eff5], [0xb6cbdc]
  ]
  const bins=[],updates=[],snowNames=[]
  function layer(name,id,node,snow,winterWood=false){
    const [x,z]=paths.get(id)[node]
    // 地面と同じ材質では陰の位置を頂点の座標から求める。雪は地面と原点をそろえる。
    const g=section('南縁・'+name+(snow?'の雪':winterWood?'':'の林床'),snow?0:x,snow?0:z)
    g.mode='plain'
    g.double=!snow
    g.cast=false
    g.near=snow?86:66
    g.seasons=snow||winterWood?['winter']:['spring','summer','autumn']
    const pos=[],idx=[],col=[],tints=[]
    function vertex(x,z,y,color,light=1){
      const i=pos.length/3
      pos.push(x-g.x,h(x,z)+y,z-g.z)
      const row=colors[color]
      light=Math.fround(light)
      col.push(...shade(row[snow?0:1],light))
      if(!snow&&!winterWood)tints.push(color,light)
      return i
    }
    function face(a,b,c){
      const area=(pos[3*b+2]-pos[3*a+2])*(pos[3*c]-pos[3*a])-(pos[3*b]-pos[3*a])*(pos[3*c+2]-pos[3*a+2])
      if(Math.abs(area)>1e-8)idx.push(a,area>0?b:c,area>0?c:b)
    }
    function finish(){
      if(!idx.length)return
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geom.setAttribute('color',new T.Float32BufferAttribute(col,3))
      geom.setIndex(idx)
      geom.computeVertexNormals()
      add(g,geom,null)
      if(snow)snowNames.push(g.name)
      else if(!winterWood)updates.push({name:g.name,tints:Float32Array.from(tints)})
      pos.length=idx.length=col.length=tints.length=0
    }
    return {vertex,face,finish}
  }
  for(const [name,id,i] of [['森の入口',143,4],['南の下り',143,10],['奥の曲がり角',143,19],
    ['東の分岐',157,1],['北の小径',142,2],['西の斜面',142,7]]){
    bins.push({green:layer(name,id,i,false),snow:layer(name,id,i,true)})
  }
  const bin=(id,i)=>bins[id===157?3:id===142?i<5?4:5:i<6?0:i<14?1:i<24?2:3]
  // 路肩の雪にも地面と同じ雪の粒、木陰、夕方の陰影をその位置で描く。
  // 元の地面や共有材質には書き込まない。雪の縁の法線だけ地形に近づける。
  function snowSurface(){
    if(!k.groundMesh?.material?.isMaterial||!snowNames.length)return
    const {x0,z0,dx,dz,nx,nz}=k.terrain
    const norm=k.groundMesh.geometry?.attributes.normal
    const up=new T.Vector3(),slope=new T.Vector3()
    for(const name of snowNames){
      const mesh=k.scene.getObjectByName(name)
      if(!mesh)continue
      const geom=mesh.geometry,{position:p,normal:n}=geom.attributes
      const uv=new Float32Array(p.count*2),micro=new Float32Array(uv.length)
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),u=(x-x0)/dx,v=(z-z0)/dz
        uv[i*2]=u/nx;uv[i*2+1]=1-v/nz
        micro[i*2]=x/7.5;micro[i*2+1]=z/7.5
        const y=p.getY(i)-h(x,z)
        if(norm&&y<.12){
          const a=Math.floor(u),b=Math.floor(v),du=u-a,dv=v-b,k0=b*(nx+1)+a
          const left=k0+nx+1,right=k0+1
          up.set(0,0,0)
          if(du+dv<=1){
            up.addScaledVector(slope.fromBufferAttribute(norm,k0),1-du-dv)
            up.addScaledVector(slope.fromBufferAttribute(norm,right),du)
            up.addScaledVector(slope.fromBufferAttribute(norm,left),dv)
          }else{
            up.addScaledVector(slope.fromBufferAttribute(norm,left+1),du+dv-1)
            up.addScaledVector(slope.fromBufferAttribute(norm,right),1-dv)
            up.addScaledVector(slope.fromBufferAttribute(norm,left),1-du)
          }
          up.lerp(slope.fromBufferAttribute(n,i),Math.max(0,y/.12)).normalize()
          n.setXYZ(i,up.x,up.y,up.z)
        }
      }
      geom.setAttribute('uv',new T.BufferAttribute(uv,2))
      geom.setAttribute('uv1',new T.BufferAttribute(micro,2))
      mesh.material=k.groundMesh.material
    }
    snowNames.length=0
  }
  function seasonPaint(){
    let last=1
    k.season(s=>{
      if(snowNames.length)snowSurface()
      if(s==='winter')return
      const season=s==='spring'?0:s==='autumn'?2:1
      if(season===last)return
      last=season
      for(const rec of updates){
        const a=rec.buffer??=k.scene.getObjectByName(rec.name)?.geometry.attributes.color
        if(!a)continue
        for(let j=0;j<a.count;j++){
          const c=tone.get(colors[rec.tints[j*2]][season]),light=rec.tints[j*2+1]
          a.setXYZ(j,c.r*light,c.g*light,c.b*light)
        }
        a.needsUpdate=true
      }
    })
  }
  for(const row of colors)for(const rgb of row)shade(rgb,1)

  // 緩い起伏をいくつか重ねる。道の両側に同じ長さの筋が並ばないよう
  // 風下へのずれと頂点の深さを別々に変える。雪のない季節に帯を敷かない。
  function fitRim(a,b){
    // 斜面の谷をまたぐ縁は、中間点だけが地面から離れることがある。
    // 地形の格子と対角線の交点で調べ、両端を必要な分だけ下げる。
    const {x0,z0,dx,dz}=k.terrain
    const u=(a[0]-x0)/dx,v=(a[1]-z0)/dz,p=(b[0]-x0)/dx,q=(b[1]-z0)/dz
    const start=h(a[0],a[1]),end=h(b[0],b[1])
    let dip=0
    for(const [r,s] of [[u,p],[v,q],[u+v,p+q]]){
      for(let i=Math.floor(Math.min(r,s))+1;i<Math.max(r,s);i++){
        const t=(i-r)/(s-r)
        const ground=h(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
        dip=Math.max(dip,start+(end-start)*t-ground)
      }
    }
    a[2]=Math.min(a[2],-dip-.009)
    b[2]=Math.min(b[2],-dip-.009)
  }
  function banks(bin,rows,side,offset,size){
    const strip=[],g=bin.snow,phase=rand()*tau,R=rows.length-1
    for(let i=0;i<=R;i++){
      const a=rows[i],f=i/R,wave=Math.sin(phase+f*6.2)
      const shape=Math.pow(Math.sin(Math.PI*f),.72)
      const low=Math.max(1.48,offset+.27*wave+between(-.18,.23))
      const span=size*(.65+shape*.85)*between(.85,1.18)
      const dip=Math.cos(i*1.4+phase)
      const crest=shape*between(.088,.18)*(.84+.38*dip)
      const row=[]
      for(const [j,v] of [0,.15,.33,.57,.81,1].entries()){
        const [x,z]=at(a,0,side*(low+v*span))
        const hill=Math.sin(Math.PI*v)*(1+.54*wave*(v-.55))
        const y=j===0||j===5?-.053:crest*hill*between(.78,1.12)-.016
        row.push([x,z,y,j===2?12:11])
      }
      strip.push(row.every(([x,z])=>fits(x,z))?row:null)
    }
    joinSnow(g,strip,.062)
  }
  function joinSnow(g,strip,depth){
    // 林の外や合流点を避けて列を切ったときも、その両端は地面に埋める。
    for(let i=0;i<strip.length;){
      if(!strip[i]){i++;continue}
      const from=i
      while(strip[i])i++
      if(i-from<3)continue
      for(const end of [strip[from],strip[i-1]]){
        for(const pt of end)pt[2]=-depth
        for(let q=1;q<end.length;q++)fitRim(end[q-1],end[q])
      }
      for(let j=from+1;j<i;j++){
        fitRim(strip[j-1][0],strip[j][0])
        fitRim(strip[j-1].at(-1),strip[j].at(-1))
      }
      let last=null
      for(let j=from;j<i;j++){
        const row=strip[j].map(([x,z,y,c])=>g.vertex(x,z,y,c))
        if(last)for(let q=0;q<row.length-1;q++){
          g.face(last[q],last[q+1],row[q])
          g.face(last[q+1],row[q+1],row[q])
        }
        last=row
      }
    }
  }

  // 落ち葉は折り目を高くし、葉先と左右の縁を地表へ曲げる。既存の
  // ササの範囲では葉先を長くし、低く倒れた房を地面から立ち上げる。
  function leaf(g,x,z,angle,length,w,lift,hue,light){
    const a={x,z,u:Math.cos(angle),v:Math.sin(angle)}
    const base=lift>.08?-.016:-.004
    const p=[[x,z,base,.74],[...at(a,length*.42,w),.58*lift,.96],
      [...at(a,length*.5,0),.77*lift,1.08],[...at(a,length*.56,-.96*w),.52*lift,.86],
      [...at(a,length,-w*.28),lift*(lift>.08?.92:.31),1]]
    if(!p.every(([x,z])=>fits(x,z)))return
    const [a0,b,c,d,e]=p.map(([u,v,y,t])=>g.vertex(u,v,y,hue,t*light))
    g.face(a0,b,c);g.face(a0,c,d);g.face(c,b,e);g.face(c,e,d)
  }
  function fringe(bin,rows,side,offset,needle){
    const g=bin.green
    for(let j=0;j<rows.length-1;j++){
      const a=rows[j],drift=rand()*tau
      if(rand()>.21){
        // 一枚ずつの折れと陰を残し、林床がもう一本の道に見えないようにする。
        const cx=between(-.58,.53),cz=between(1.61,offset+1.18)
        const shade=groundLight?.underLeaves?.(...at(a,cx,side*cz))?.84:1
        const n=2+Math.floor(rand()**1.41*(needle?10:14))
        for(let i=0;i<n;i++){
          const d=between(.06,.79),q=rand()*tau
          const [x,z]=at(a,cx+Math.sin(q)*d,side*(cz+Math.cos(q)*d*.64))
          const length=between(.098,.235)
          const hue=needle&&rand()<.74?6:Math.floor(rand()*6)
          const direction=drift+between(-1.5,1.5)
          leaf(g,x,z,direction,length,length*(hue===6?.096:between(.15,.29)),
            between(.022,.058),hue,shade*between(.69,1.09))
        }
      }
      // 既存のササ群落の内側だけ。小さな房が傾きながら点々と続く。
      if(rand()<.72)continue
      const t=between(-.48,.48),w=between(2.13,3.84),size=between(.21,.47)
      const count=2+Math.floor(rand()*2)
      for(let n=0;n<count;n++){
        const [x,z]=at(a,t+between(-.49,.49),side*(w+between(-.31,.31)))
        const present=woodland?.sasaAt?.(x,z),start=drift+between(-.86,.86)
        const scale=size*between(.69,1.05)
        for(let i=0;i<4;i++){
          const angle=start+i*1.37+between(-.39,.36)
          const len=scale*between(.53,1.18),rise=scale*between(.50,1.05),shine=between(.76,1.02)
          if(present)leaf(g,x,z,angle,len,scale*.088,rise,i===1?8:7,shine)
        }
      }
    }
  }

  // 曲がり角は片側を開け、外側の地面にだけ円弧を描く。
  // 各区間の長さ、幅、片寄りは地図の折れ方と前後の林の広さから推定した。
  function corner(id,i,before,after,offset,size,needle=false){
    const segs=axes.get(id),a=segs[i-1],b=segs[i]
    const theta=Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle))
    const side=-Math.sign(theta),count=Math.ceil(Math.abs(theta)/.26),rows=[]
    for(let n=Math.ceil(before/1.16);n>0;n--)rows.push(sample(a,a.length-before*n/Math.ceil(before/1.16)))
    for(let n=0;n<=count;n++)rows.push(sample(b,0,a.angle+n*theta/count))
    for(let n=1;n<=Math.ceil(after/1.16);n++)rows.push(sample(b,after*n/Math.ceil(after/1.16)))
    const cluster=bin(id,i)
    banks(cluster,rows,side,offset,size)
    fringe(cluster,rows,side,offset,needle)
  }
  // 道路143は未舗装の学内散策路。南へ下り、きつく左へ折れてから東側の小径を上る。
  for(const p of [
    [2,6,3.3,1.92,1.72],[4,5.5,3.2,2.12,2.12,true],[5,7.3,6.8,1.76,1.51],
    [7,10,7.1,1.86,2.42,true],[8,5.2,3.1,2.15,1.54,true],[9,2.6,5.8,2.12,2.27,true],
    [10,6.1,2.9,2.31,1.88,true],[11,2.1,6.8,1.87,1.47,true],
    [13,5.6,2.8,1.98,2.13,true],[14,3.3,7.6,1.81,2.44,true],
    [15,4,5.1,1.92,1.53,true],[17,3.6,5.6,2.08,2.09,true],
    [18,3.6,4.4,2.11,1.49],[20,3.7,5.8,1.82,2.14],
    [21,8.3,4.8,1.87,2.41,true],[22,3.9,3.7,2.21,1.67,true],[23,1.6,9.4,2.05,2.02,true]
  ])corner(143,...p)
  // 北側の砂利道。建物の側、車道や小径とぶつかるところは残す。
  for(const p of [[1,6.1,5.1,1.89,1.6],[2,4.1,7.6,2.06,1.6],[3,6.5,3.6,2.08,1.77],
    [5,2.7,6.4,2.07,1.43],[6,7.5,6.8,1.82,2.32],[7,3.5,4.5,2.1,1.74],[8,5.7,7,2.03,1.88]])corner(142,...p)
  corner(157,2,6.6,4.3,1.89,2.1)

  // 直線部も片側ずつ途切れさせ、道路を囲む連続した縁石に見せない。
  // [道の番号、線分、起点からの距離、長さ、左右、林床の幅、針葉の多い所]
  for(const [id,i,t,len,side,size,needle] of [
    [143,1,4.5,7,1,1.55],[143,1,8.5,9,-1,2.08],[143,3,2.1,8,-1,2.26,true],
    [143,3,11,9,1,1.8,true],[143,4,5,8,-1,1.68,true],[143,4,13,6,1,1.49,true],
    [143,5,3.6,6,1,2.22,true],[143,5,11,8,-1,1.72],[143,6,7,8,1,2.39,true],
    [143,6,17,7,1,1.42,true],[143,7,6,6,1,1.66,true],[143,9,3.4,7,-1,1.59,true],
    [143,11,7.4,7,1,1.74,true],[143,14,6.9,4,-1,1.7,true],[143,20,7,5,-1,1.57,true],
    [143,23,8,8,-1,1.77,true],[143,23,13,9,1,2.26,true],[143,24,9,10,1,1.48],
    [143,24,15.7,7,-1,1.87],[157,0,8,6,-1,2.02],[157,0,13,8,1,1.55],[157,0,24,8,-1,2.16],
    [157,1,2,9,1,1.82],[142,0,6,7,-1,1.61],[142,1,7,11,-1,1.87],
    [142,1,18,9,1,1.93],[142,1,31,7,-1,2.53],[142,2,11,8,-1,2.07],
    [142,2,17,9,1,1.67],[142,5,8,7,1,1.55],[142,5,18,9,-1,1.87],
    [142,7,8,8,-1,2.25],[142,7,15,9,1,2.01,true],[142,8,8,8,1,1.64],[142,8,18,12,-1,2.36]
  ]){
    const a=axes.get(id)[i],rows=[],offset=between(1.76,2.75)
    for(let j=0;j<=len;j++)rows.push(sample(a,t+j))
    banks(bin(id,i),rows,side,offset,size)
    fringe(bin(id,i),rows,side,offset,needle)
  }
  // 落ちた枝と、すでにある広葉樹の根。稜線だけを地上に出す。
  // 急な下りでも根と地面の間に光が差さないよう断面ごとに標高を取る。
  function ridge(g,origin,angle,len,r,root){
    const axis={x:origin[0],z:origin[1],u:Math.cos(angle),v:Math.sin(angle)}
    const arc=between(-.15,.15)*len,rows=[]
    for(const t of [0,.16,.39,.66,.86,1]){
      const v=Math.sin(t*Math.PI)*arc
      const w=(1-t*.74)*r
      const y=(root?1.03:.84)*w
      const p=[-1,0,1].map(s=>[...at(axis,t*len,v+s*w),s||t===0||t===1?-.031:y])
      if(!p.every(([x,z])=>fits(x,z)))return
      rows.push(p)
    }
    let last=null
    for(const row of rows){
      const next=row.map(([x,z,y],i)=>g.vertex(x,z,y,i===1?10:9,i===1?.93:.79))
      if(last)for(let i=0;i<2;i++){
        g.face(last[i],last[i+1],next[i])
        g.face(last[i+1],next[i+1],next[i])
      }
      last=next
    }
    return rows[2][1]
  }
  for(const [id,i,d,side] of [[143,1,17,1],[143,3,12,-1],[143,6,5,-1],
    [143,7,14,1],[143,9,9,1],[143,11,12,-1],[143,12,4,-1],[143,14,8,1],
    [143,18,4,-1],[143,20,7,1],[143,23,16,-1],[157,0,18,-1],[142,1,29,1],
    [142,2,12,1],[142,6,7,1],[142,7,19,-1],[142,8,23,1]]){
    const seg=axes.get(id)[i],a=sample(seg,d),g=bin(id,i).green
    const angle=seg.angle+side*between(.23,.89)
    const joint=ridge(g,at(a,0,side*between(1.65,2.26)),angle,between(.85,1.94),between(.046,.086),false)
    if(joint)ridge(g,joint,angle+side*between(.45,1.1),between(.38,.78),.041,false)
  }
  // 樹木モデルを読めなかった場合には根も描かない。枝の多い根元の雪は
  // 一周する輪を避け、道から見える側に小さなくぼみを残す。
  function foot({x,z,angle,cluster}){
    for(let n=0;n<3;n++){
      const a=angle+(n-1)*1.28+between(-.29,.29)
      ridge(cluster.green,[x,z],a,between(.85,1.55),between(.104,.186),true)
    }
    const g=cluster.snow
    const spread=between(3.1,4.6),sweep=angle+between(-.65,.65)
    const rows=[]
    for(let j=0;j<=11;j++){
      const a=sweep+spread*(j/11-.5)
      const span=between(.85,1.31),crest=between(.085,.165)*Math.sin(j/11*Math.PI)
      const row=[]
      for(const [i,r] of [.17,.41,.70,1.19].entries()){
        const u=x+Math.cos(a)*r*span,v=z+Math.sin(a)*r*span
        if(!fits(u,v))return
        const y=!j||j===11||i===0||i===3?-.045:crest*(i===1?.82:1)
        row.push([u,v,y,i===0?13:i===2?12:11])
      }
      rows.push(row)
    }
    let last=null
    for(const row of rows){
      const next=row.map(([x,z,y,c])=>g.vertex(x,z,y,c,.95))
      if(last)for(let i=0;i<3;i++){
        g.face(last[i],last[i+1],next[i])
        g.face(last[i+1],next[i+1],next[i])
      }
      last=next
    }
  }
  const trees=bins.map(()=>[])
  woodland?.forEachTree?.((x,z,deciduous)=>{
    if(!deciduous||!inForest(x,z))return
    let best=7.7,hit
    for(const [id,segs] of axes)for(const [i,s] of segs.entries()){
      const u=Math.cos(s.angle),v=Math.sin(s.angle)
      const d=Math.max(0,Math.min(s.length,(x-s.x)*u+(z-s.z)*v))
      const dx=s.x+u*d-x,dz=s.z+v*d-z,gap=Math.hypot(dx,dz)
      if(gap<best){
        best=gap
        hit={x,z,angle:Math.atan2(dz,dx),cluster:bin(id,i),gap}
      }
    }
    if(hit&&best>3.65&&fits(x,z))trees[bins.indexOf(hit.cluster)].push(hit)
  })
  for(const group of trees){
    const selected=[]
    for(const tree of group.sort((a,b)=>a.gap-b.gap)){
      if(selected.some(p=>Math.hypot(p.x-tree.x,p.z-tree.z)<11))continue
      foot(tree)
      selected.push(tree)
      if(selected.length===4)break
    }
  }
  // 坂の下からも上りの先を追えるよう、外側で続く二つのカーブを一つにつなぐ。
  // 道の内側には何も足さない。分岐は、脇道の外から本線へ移る側だけをつなぐ。
  const wood=layer('雪から出る小枝',143,19,false,true)
  function turnRows(sequence){
    const rows=[]
    for(const [id,i,start,end] of sequence){
      const s=axes.get(id)[i],p=rows.at(-1)
      if(p){
        const a=Math.atan2(p.v,p.u)
        const d=Math.atan2(Math.sin(s.angle-a),Math.cos(s.angle-a))
        const n=Math.ceil(Math.abs(d)/.13)
        for(let j=1;j<n;j++)rows.push(sample(s,0,a+d*j/n))
      }
      const from=start<0?s.length+start:start,to=end||s.length,n=Math.ceil((to-from)/.53)
      for(let j=0;j<=n;j++)rows.push(sample(s,from+(to-from)*j/n))
    }
    return rows
  }
  function arc(cluster,rows,side,deep){
    const snow=cluster.snow,green=cluster.green
    const offsets=rows.map((a,i)=>{
      let low=1.55+.054*Math.cos(.52*i)+.048*Math.sin(.91*i)
      while(low<4.9&&!fits(...at(a,0,side*low)))low+=.05
      return low+.073
    })
    // 案内線が道から離れる場所の手前と先で、急に切れたり広がったりさせない。
    for(let j=1;j<offsets.length;j++)offsets[j]=Math.max(offsets[j],offsets[j-1]-.19)
    for(let j=offsets.length-2;j>=0;j--)offsets[j]=Math.max(offsets[j],offsets[j+1]-.19)
    const strips=[]
    for(const [j,a] of rows.entries()){
      const low=offsets[j],f=j/(rows.length-1),s=Math.sin(Math.PI*f)
      const span=(deep?1.42:1.08)*(.95+.15*Math.sin(.72*j)+.08*Math.cos(.33*j))
      const high=(deep?.31:.195)*Math.pow(s,.48)*(.95+.16*Math.sin(.56*j)+.08*Math.cos(1.22*j))
      const strip=[]
      for(const [v,t] of [[0,0],[.12,.24],[.27,.82],[.47,1],[.72,.69],[1,0]]){
        const [x,z]=at(a,0,side*(low+span*v))
        strip.push([x,z,t&&j&&j<rows.length-1?high*t:-.047,j%2===0?12:11])
      }
      strips.push(strip.every(([x,z])=>fits(x,z))?strip:null)
      // 風が寄せた小さな落ち葉の束を、手前から奥へ少しずつ向きを変えて置く。
      // 元の地面を見せ、道と平行な色の帯にはしない。
      const count=deep?3+Math.floor(rand()*4):2+Math.floor(rand()*3)
      for(let i=0;i<count;i++){
        const [x,z]=at(a,between(-.19,.19),side*(low+between(-.073,.49)))
        const angle=Math.atan2(a.v,a.u)+between(-1.28,1.28)
        const len=between(.14,.275)
        leaf(green,x,z,angle,len,len*between(.105,.24),between(.036,.063),
          rand()<.47?6:3+Math.floor(rand()*3),between(.77,1.04))
      }
      // 一部の落枝の先だけが雪からのぞく。裸地の枝と同様に両端を地中へ戻す。
      if((deep?[5,15,20,28,34]:[4,13]).includes(j)){
        const spot=at(a,0,side*(low+.054))
        const angle=Math.atan2(a.v,a.u)+side*between(-.48,.35)
        const joint=ridge(wood,spot,angle,between(.45,.87),between(.056,.106),false)
        if(joint)ridge(wood,joint,angle-side*.49,between(.24,.46),.049,false)
      }
    }
    joinSnow(snow,strips,.05)
  }
  seed=74813
  const bend=turnRows([[143,12,-5.6,0],[143,13,0,0],[143,14,0,5.4]])
  arc(bins[2],bend,1,true)
  // 合流点は直進する脇道の外側を使う。内側に向きが逆の扇形を作らない。
  const approach=turnRows([[143,23,-5.4,0]])
  const continuation=turnRows([[157,0,0,5.6]])
  approach.pop()
  const fork=approach.concat(continuation)
  arc(bins[3],fork,-1,false)
  // 雪のない季節の路肩。直線をつないだ角の外側だけ、落ち葉のたまった土を
  // 小さな房にして並べる。道や案内線を避け、連続した縁取りを作らない。
  function leafPockets(g,rows,side){
    for(let j=1;j<rows.length-1;j+=rand()<.28?1:2){
      const a=rows[j],t=between(-.14,.14)
      const length=between(.38,.75),width=between(.21,.41)
      const w=side*(1.45+width+between(.04,.40))
      const [x,z]=at(a,t,w)
      const rim=[]
      for(let i=0;i<7;i++){
        const angle=tau*i/7+between(-.19,.19),scale=between(.68,1.08)
        rim.push(at(a,t+Math.cos(angle)*length*scale,w+Math.sin(angle)*width*scale))
      }
      if(!fits(x,z)||!rim.every(p=>fits(...p)))continue
      const light=groundLight?.underLeaves?.(x,z)?.83:1
      const center=g.vertex(x,z,between(.026,.047),j%3?2:1,light)
      const edge=rim.map(([u,v])=>g.vertex(u,v,-.014,7,light*between(.8,1.15)))
      for(let i=0;i<edge.length;i++)g.face(center,edge[i],edge[(i+1)%edge.length])
      for(let i=0;i<4;i++){
        const [u,v]=at(a,t+between(-length,length),w+between(-width,width))
        const angle=Math.atan2(a.v,a.u)+between(-1.65,1.65)
        const len=between(.19,.32)
        leaf(g,u,v,angle,len,len*between(.16,.28),between(.052,.076),3+i%3,light)
      }
    }
  }
  // 既存の落枝や雪の位置が変わらないよう、最後に別の乱数列で作る。
  seed=31108
  leafPockets(bins[2].green,bend,1)
  leafPockets(bins[3].green,fork,-1)
  wood.finish()
  for(const {green,snow} of bins){green.finish();snow.finish()}
  bins.length=trees.length=0
  seasonPaint()
}
