// 中央館北西側。既存歩道の角が原点、u は同窓生会館へ、v は坂を上る向き。
// 屋根の奥行き、木の根元、除雪の幅は推定。建物の壁、元の道、地形は変えない。
import {GROUND,roadWidth} from '../road-surface.js'
import {sampleTerrain} from '../terrain-sample.js'
import {queueRange} from '../buffer-range.js'
function parkingEdge(k,roof,bend,approach,lerp,cubic){
  const {THREE:T,osm,toXZ,local,offset,terrain,pathMesh,groundMesh}=k
  const attrs=pathMesh?.geometry?.attributes,field=groundMesh?.geometry?.attributes.normal?.array
  if(!attrs?.roadFinish||!attrs.uv||!field)return
  const {position,uv,roadFinish}=attrs
  const street=osm.roads[100],slope=osm.roads[88]
  if([street,slope].some(r=>roadWidth(r)!==2.2||r.surface!=='asphalt'))return
  const {x0,z0,dx,dz,nx,nz}=terrain
  const half=roadWidth(street)*.52
  // 元の歩道を描く roadSurface と同じ二等分線から、接する側の端を拾う。
  function pair(road,i){
    const p=road.pts,pt=j=>local(roof,...toXZ(...p[j])),a=pt(i)
    function tangent(j,s){
      const b=p[j]?pt(j):a,x=b[0]-a[0],z=b[1]-a[1],d=Math.hypot(x,z)||1
      return [s*x/d,s*z/d]
    }
    const [x,z]=tangent(i-1,-1),[u,v]=tangent(i+1,1)
    const m=half/Math.hypot(x+u,z+v)
    return [1,-1].map(s=>[a[0]-(z+v)*m*s,a[1]+(x+u)*m*s])
  }
  function crossing(a,b,c,d){
    const u=b[0]-a[0],v=b[1]-a[1],x=d[0]-c[0],z=d[1]-c[1]
    return lerp(a,b,((c[0]-a[0])*z-(c[1]-a[1])*x)/(u*z-v*x))
  }
  const [a,b,c,d]=[5,4,3,2].map(i=>pair(street,i))
  const [r,l]=pair(slope,0),[R,L]=pair(slope,1)
  const right=crossing(b[1],c[1],r,l),left=crossing(c[1],d[1],l,L)
  const pos=[],normal=[],tex=[],ix=[],seams=[],rims=[]
  const gap=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
  const point=(p,w)=>[...offset(roof,...p),w,0]
  // 地形と同じ格子、対角線、歩道からの高さ、法線を使う。模様の座標だけ縁で変える。
  function face(points){
    k.terrainFaces(points.map(([x,z,w])=>[(x-x0)/dx,(z-z0)/dz,w,0]),nx,nz,poly=>{
      if(poly.length<3)return
      const start=pos.length/3
      for(const [i,j,w] of poly){
        const x=x0+i*dx,z=z0+j*dz
        pos.push(x,terrain.heightAt(x,z)+.006,z)
        for(let c=0;c<3;c++)normal.push(sampleTerrain(terrain,x,z,field,3,c))
        tex.push(w,z/6)
      }
      for(let j=2;j<poly.length;j++){
        const [[x,z],[u,v],[s,t]]=[poly[0],poly[j-1],poly[j]]
        const area=(v-z)*(s-x)-(u-x)*(t-z)
        if(Math.abs(area)>1e-9)ix.push(start,start+(area>0?j-1:j),start+(area>0?j:j-1))
      }
    })
  }
  // 内側は歩道の直線、外側は写真から求めた曲線。約22cmの縁を挟んで陰影を合わせる。
  function band(from,to,edge){
    seams.push([from,to])
    let prev
    for(let i=0;i<edge.length;i++){
      const p=edge[i],q=lerp(from,to,i/(edge.length-1)),d=gap(p,q)
      const rim=lerp(p,q,Math.min(1,.22/(d||1)))
      const row=[point(p,0),point(rim,Math.min(d,.22)/(2*half)),point(q,Math.min(.25,d/(2*half)))]
      if(prev){
        rims.push([edge[i-1],p])
        for(let j=1;j<3;j++)face([prev[j-1],row[j-1],row[j],prev[j]])
      }
      prev=row
    }
  }
  const start=lerp(b[1],c[1],.606),end=lerp(c[0],d[0],.298)
  const far=lerp(c[1],d[1],.277),up=lerp(l,L,.037)
  const [low,high]=approach[0]
  band(a[0],b[0],[a[0],...bend.slice(2,15).map(q=>q[0])])
  band(b[0],c[0],bend.slice(14,27).map(q=>q[0]))
  band(c[0],end,[low,lerp(low,approach[1][0],.075),lerp(lerp(low,approach[1][0],.17),end,.34),end])
  // 坂の始点と玄関側の交点で止める。既存の歩道同士が交わる部分には面を作らない。
  band(start,right,Array.from({length:7},(_,i)=>cubic(start,lerp(start,right,.35),lerp(r,R,-.016),r,i/6)))
  band(up,left,[up,high])
  band(left,far,[high,lerp(high,approach[1][1],.097),far])
  seams.push([right,c[1]],[c[1],left],[l,left])
  // 芝・野花にだけ新しい輪郭を渡す。屋根の下や列間の範囲は元のまま。
  const outline=[a[0],...bend.slice(2,27).map(q=>q[0]),lerp(low,approach[1][0],.075),end,c[0],b[0]]
  k.paving?.(outline.map(p=>offset(roof,...p)))
  // 路肩が歩道の中央に暗い筋として残らないよう、接合する頂点だけ模様の端を内側へ寄せる。
  function distance(p,[a,b]){
    const x=b[0]-a[0],z=b[1]-a[1],t=((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z)
    return gap(p,lerp(a,b,Math.max(0,Math.min(1,t))))
  }
  const edits=[]
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),u=uv.getX(i)
    if(Math.abs(x-roof.x)>16||Math.abs(z-roof.z)>16||roadFinish.getX(i)!==GROUND.asphalt||u!==0&&u!==1)continue
    const p=local(roof,x,z)
    if(!seams.some(seg=>distance(p,seg)<.00005))continue
    const w=Math.min(.25,...rims.map(seg=>distance(p,seg)/(2*half)))
    if(w>.0001)edits.push([i,u,u?1-w:w])
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  geo.setAttribute('roadFinish',new T.Uint8BufferAttribute(new Uint8Array(pos.length/3).fill(GROUND.asphalt),1))
  geo.setIndex(ix);geo.computeBoundingSphere()
  const mesh=new T.Mesh(geo,pathMesh.material)
  mesh.name='駐輪場前・雪のない時期の舗装'
  mesh.userData.campusScenery=true;mesh.userData.shadowSet=true
  mesh.castShadow=false;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.raycast=()=>{}
  k.scene.add(mesh)
  let active=false
  k.season(s=>{
    mesh.visible=s!=='winter'
    if(mesh.visible===active||!edits.length)return
    active=mesh.visible
    for(const [i,a,b] of edits)uv.setX(i,active?b:a)
    queueRange(uv,edits[0][0],edits.at(-1)[0]+1)
  })
}

export default function build(k) {
  const { THREE:T, section, heightAt, osm, toXZ, local, offset, box, cyl, block } = k
  const { sin, cos, PI, hypot, abs, min, max } = Math
  const TAU=2*PI, V=(...a)=>new T.Vector3(...a)
  const [x,z]=toXZ(...osm.roads[100].pts[4])
  const p=k.parts.get(704).pts
  const angle=Math.atan2(p[4][1]-p[6][1],p[6][0]-p[4][0])
  const base=heightAt(x,z)
  const group=(name,options={})=>Object.assign(section(name,x,z,angle,base),{mode:'plain'},options)
  const roof=group('駐輪場・白い曲げ屋根と支柱')
  const hardware=group('駐輪場・波板と筋交い',{near:62})
  const bike=group('駐輪場・自転車の列',{near:108,double:true})
  const small=group('駐輪場・かごと車輪の細部',{near:46,double:true,cast:false})
  const h=(u,v)=>heightAt(...offset(roof,u,v))-base
  const winter={seasons:['winter'],cast:false}
  const frost=group('駐輪場・屋根の雪と除雪の目印',winter)
  const snow='#e1edf8',steel='#c1c8c5',rib='#99a4a3',ink='#292c33'
  let seed=7281
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const jitter=d=>(2*rand()-1)*d
  const tint=new Map()
  function color(c) {
    if(c.isColor)return c
    if(!tint.has(c))tint.set(c,new T.Color(c))
    return tint.get(c)
  }
  // 断面を共有して一括で渡す。特に自転車のタイヤは中抜きにする。
  function batch(group) {
    const xyz=[],colors=[],ix=[]
    function vertex(p,tone,f=1) {
      const c=color(tone)
      xyz.push(...p);colors.push(f*c.r,f*c.g,f*c.b)
      return xyz.length/3-1
    }
    function quad(a,b,c,d,tone,to=tone) {
      const i=vertex(a,tone);vertex(b,tone);vertex(c,to);vertex(d,to)
      ix.push(i,i+1,i+2,i,i+2,i+3)
    }
    function tube(points,radii,n,tone) {
      let u=V(1,0,0)
      const pts=points.map(a=>V(...a))
      for(let i=0;i<pts.length;i++) {
        const axis=pts[min(pts.length-1,i+1)].clone().sub(pts[max(0,i-1)]).normalize()
        if(abs(axis.dot(u))>.93)u=V(0,0,1)
        const v=axis.clone().cross(u).normalize()
        u=v.clone().cross(axis).normalize()
        const start=xyz.length/3
        for(let j=0;j<n;j++){
          const a=TAU*j/n,r=radii[i]
          const q=pts[i].clone().addScaledVector(u,r*cos(a)).addScaledVector(v,r*sin(a))
          vertex(q.toArray(),tone,1+.11*cos(a*3))
          if(i){
            const l=start+j,m=start+(j+1)%n
            ix.push(l-n,m-n,m,l-n,m,l)
          }
        }
      }
    }
    function finish(light=0){
      if(!ix.length)return
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      g.setIndex(ix);g.computeVertexNormals()
      k.add(group,g,null,light)
    }
    return {vertex,ix,quad,tube,finish}
  }
  const steelwork=batch(roof), crimp=batch(hardware), powder=batch(frost)
  const chassis=batch(bike), spokes=batch(small)
  // 屋根の端は丸く曲がり、さらに細い脚へ続く。前後とも開けたままにする。
  function shelter(start,end,v,w,n) {
    const l=v-w/2,r=v+w/2,mid=(start+end)/2,span=end-start
    const high=max(...[start,mid,end].flatMap(u=>[h(u,l),h(u,r)]))
    const ceiling=high+2.155
    const bend=.34,wall=.132
    const sectionAt=(side,a,t=0)=>[v+side*(w/2-bend+(bend+t)*sin(a)),ceiling-bend+(bend+t)*cos(a)]
    const profile=[]
    for(const side of [-1,1])for(let j=0;j<=5;j++){
      const a=(side===1?j:5-j)*PI/10
      profile.push([sectionAt(side,a),sectionAt(side,a,wall)])
    }
    const along=(u,[z,y])=>[u,y,z]
    for(let i=1;i<profile.length;i++){
      const [a,b]=profile[i-1],[c,d]=profile[i]
      steelwork.quad(along(start,b),along(start,d),along(end,d),along(end,b),'#e3e5dc')
      steelwork.quad(along(start,a),along(end,a),along(end,c),along(start,c),'#9aa5a9')
      steelwork.quad(along(start,a),along(start,c),along(start,d),along(start,b),'#fffdf2')
      steelwork.quad(along(end,a),along(end,b),along(end,d),along(end,c),'#f7f6ef')
    }
    for(const side of [-1,1]) {
      const e=v+side*(w/2+wall*.5)
      box(roof,mid,ceiling-bend-.039,e,span,.079,wall,'#d9dddb')
      box(roof,mid,ceiling-bend-.087,e,span+.026,.024,wall+.028,'#acb6b6')
      box(roof,mid,ceiling-.135,v+side*(w/2-.287),span-.1,.068,.071,rib)
      for(let i=1;i<span/.325;i++){
        const u=start+.325*i
        const a=sectionAt(side,PI*.4,wall+.012),b=sectionAt(side,PI*.5,wall+.009)
        const lower=[b[0],b[1]-.073]
        // 斜めから見える波板の小口。曲げの最後の面から縁へ回り込む。
        for(const [q,r] of [[a,b],[b,lower]])
          crimp.quad(along(u,q),along(u,r),along(u+side*.044,r),along(u+side*.044,q),'#9faeaf','#b8c3c4')
      }
    }
    const step=(span-.36)/n
    for(let i=0;i<=n;i++){
      const u=start+.18+i*step
      const a=sectionAt(-1,PI/2,-.039)[0],b=sectionAt(1,PI/2,-.039)[0]
      const arch=[[u,h(u,a)-.074,a]]
      for(const side of [-1,1])for(let j=0;j<=3;j++)
        arch.push(along(u,sectionAt(side,(side===1?j:3-j)*PI/6,-.039)))
      arch.push([u,h(u,b)-.074,b])
      steelwork.tube(arch,arch.map(()=>.039),6,steel)
      for(const z of [a,b]){
        cyl(roof,u,h(u,z)+.018,z,.058,.071,.14,rib,6)
        block(roof,u,z,.082,.082,h(u,z)-.03,ceiling)
      }
      if(i===0||i===n){
        const side=i===0?1:-1
        for(const z of [a,b]){
          const q=u+side*step
          crimp.tube([[u,ceiling-.51,z],[q,h(q,z)+.1,z]],[.014,.014],3,'#87938f')
          crimp.tube([[u,h(u,z)+.1,z],[q,ceiling-.51,z]],[.014,.014],3,'#b0b8b8')
        }
      }
    }
    block(roof,mid,v,span,w,ceiling-.04,ceiling+wall)
    // 雪は天板だけに薄く積もり、縁で厚みが変わる。
    const crown=(u,a)=>{
      const q=abs(a)
      return [u,ceiling+wall+.07-.054*q*q+.008*sin(u*3.2+v+a),v+a*(w/2-.11)]
    }
    for(let i=0;i<n*2;i++){
      const u=start+span*i/(n*2),q=start+span*(i+1)/(n*2)
      for(const [a,b] of [[-1,-.65],[-.65,.65],[.65,1]])
        powder.quad(crown(u,a),crown(u,b),crown(q,b),crown(q,a),snow)
      for(const side of [-1,1]){
        const p=crown(u,side),b=crown(q,side)
        const down=a=>[a[0],ceiling+.008,a[2]+side*.119]
        const left=side===1?p:b,right=side===1?b:p
        powder.quad(down(left),down(right),right,left,'#c0d1df',snow)
      }
    }
    for(const u of [start,end]) {
      const low=a=>[u,ceiling+wall-.02,crown(u,a)[2]]
      for(const [a,b] of [[-1,-.65],[-.65,.65],[.65,1]]){
        const [l,r]=u===start?[a,b]:[b,a]
        powder.quad(low(l),low(r),crown(u,r),crown(u,l),snow)
      }
    }
  }
  // 車輪の接地点を左右別々に地形から拾い、傾いた床でも両輪が浮かないようにする。
  function cycle(u,v,dir,id,front){
    const a=jitter(.125),roll=jitter(.076)
    const r=.313+jitter(.016),wheelbase=1.025+jitter(.05)
    const f=Math.sin(a)*dir,g=Math.cos(a)*dir
    const flat=q=>[u+f*q,v+g*q]
    const back=h(...flat(-wheelbase/2)),rise=(h(...flat(wheelbase/2))-back)/wheelbase
    const pt=(q,y,d=0)=>{
      const [x,z]=flat(q)
      d+=roll*y
      return [x+d*g,back+rise*(q+wheelbase/2)+y+.012,z-d*f]
    }
    const paint=['#54575c','#414952','#424748','#5e655e','#9ca6a3','#454652','#242936','#c7cecd','#bd403c'][id%9]
    const bar=(a,b,r,c,where=chassis)=>{
      const dy=b[1]-a[1],dx=b[0]-a[0],length=hypot(dx,dy),x=dy*r/length,y=-dx*r/length
      const at=(p,s)=>pt(p[0]+x*s,p[1]+y*s,p[2])
      where.quad(at(a,-1),at(a,1),at(b,1),at(b,-1),c)
    }
    for(const side of [-1,1]){
      const q=side*wheelbase/2,N=front?16:12
      const at=(i,radius,d=0)=>pt(q+cos(i*TAU/N)*radius,r+sin(i*TAU/N)*radius,d)
      const first=[]
      for(let j=0;j<N;j++){
        first.push(chassis.vertex(at(j,r),ink))
        chassis.vertex(at(j,r-.049),'#525958')
      }
      for(let j=0;j<N;j++){
        const i=first[j],m=first[(j+1)%N]
        chassis.ix.push(i,m,m+1,i,m+1,i+1)
        if(front){
          spokes.quad(at(j,r,-.021),at(j,r,.021),at(j+1,r,.021),at(j+1,r,-.021),'#282932')
          if(j%2===0)bar([q,r],[q+cos(j*TAU/N)*(r-.037),r+sin(j*TAU/N)*(r-.037)],.005,'#899596',spokes)
        }
      }
    }
    const y=.808+jitter(.062),stem=.963+jitter(.08)
    const rear=[-wheelbase/2,r],fork=[wheelbase/2,r],seat=[-.188,y],sprocket=[-.09,.307],neck=[.352,.724]
    for(const [a,b,d,c] of [[rear,sprocket,.016,paint],[rear,seat,.016,paint],[seat,sprocket,.021,ink],
      [sprocket,neck,.027,paint],[[-.133,id%3===1?.697:.47],neck,.019,paint],[fork,[.316,stem],.017,rib]])
      bar(a,b,d,c)
    box(bike,...pt(-.189,y+.033),.148,.066,.251,ink,-a,0,0)
    const handle=pt(.316,stem)
    box(bike,...handle,.507,.039,.038,rib,-a)
    for(const d of [-1,1]){
      const q=.194-.029*(id%3)
      spokes.tube([pt(.328,stem,d*.228),pt(q,stem+.039,d*.239)],[.024,.026],3,ink)
    }
    if((id%3)!==0){
      const a=pt(.424,stem-.25,-.13),b=pt(.424,stem-.25,.13)
      spokes.quad(a,b,pt(.392,stem-.036,.17),pt(.392,stem-.036,-.17),'#43484a','#717875')
      for(const d of [-1,1]){
        spokes.quad(pt(.423,stem-.25,.13*d),pt(.63,stem-.25,.13*d),
          pt(.715,stem-.036,.17*d),pt(.392,stem-.036,.17*d),'#484e52','#606969')
        if(front)bar([.389,stem-.038,.17*d],[.719,stem-.038,.17*d],.009,steel,spokes)
      }
    }
  }
  let id=0
  const rowsOfBikes=[[6.27,21.36,-10.65,3.91,6,true],[5.76,22.16,-5.37,3.72,7,true],[5.45,19.76,-.95,2.10,6,false]]
  // 草を避ける範囲は屋根の外縁と列の間まで。列間の地面は雪の下なので推定。
  const verge=rowsOfBikes.map(([a,b,v,w])=>[a-.18,b+.18,v-w/2-.18,v+w/2+.18])
  const border=side=>verge.flatMap(r=>[[r[side],r[2]],[r[side],r[3]]])
  k.paving?.([...border(0),...border(1).reverse()].map(([u,v])=>offset(roof,u,v)))
  for(const [start,end,v,w,n,double] of rowsOfBikes){
    shelter(start,end,v,w,n)
    const count=Math.floor((end-start-.5)/.99)
    for(const side of double?[-1,1]:[1]){
      const row=v+(double?side*.925:0)
      for(let j=0;j<count;j++){
        const u=start+.65+j*.99+jitter(.09)
        cycle(u,row+jitter(.075),j%5===2?side:-side,++id,j<3||j>=count-2)
      }
    }
    // 向かい合う車輪の間に数 cm の通り抜けを残さない。列間の通路は開けておく。
    block(bike,start+.65+(count-1)*.495,v,.61+(count-1)*.99,double?3.52:1.67,h(start,v)-.5,h(start,v)+1.04)
  }
  steelwork.finish();crimp.finish();chassis.finish();spokes.finish();powder.finish()

  // ホールの北側。駐車場の奥で手前の車列より後ろに見える低い屋根。
  // 車や路面には手を入れず、見えている赤茶の壁と柱だけを区画の外へ置く。
  const shed=group('ホール北側・駐車場の奥の低い屋根')
  const sx=12.22,sz=-55.33,sy=h(sx,sz)+2.605
  const dark='#473939',brown='#863e34'
  box(shed,sx,sy,sz,7.91,.136,2.44,dark)
  box(shed,sx,sy+.088,sz,7.98,.049,2.49,'#686363')
  box(frost,sx,sy+.178,sz,7.926,.139,2.437,snow)
  block(shed,sx,sz,7.91,2.44,sy-.068,sy+.112)
  for(const u of [8.59,11.94,15.85])for(const v of [sz-.971,sz+.971]){
    const lo=h(u,v)-.136
    box(shed,u,(lo+sy)*.5,v,.165,sy-lo,.177,dark)
    block(shed,u,v,.165,.177,lo,sy)
  }
  for(const v of [sz-.984,sz+.984])box(shed,sx,sy-.135,v,7.438,.208,.152,'#67332c')
  const lower=h(13.89,sz-1)-.117
  box(shed,13.895,(sy+lower)*.5,sz,3.89,sy-lower,1.94,brown)
  block(shed,13.895,sz,3.89,1.94,lower,sy)
  for(let i=0;i<4;i++){
    const u=12.455+.956*i
    box(shed,u,sy-1.208,sz+.982,.916,2.02,.054,i%2?'#98483b':'#893b30')
    box(shed,u,sy-1.214,sz+1.016,.916,.062,.046,'#71362f')
  }
  box(shed,12.971,sy-.57,sz+1.021,.369,.176,.032,'#c6c4b9')
  box(shed,15.24,sy-.511,sz+1.02,.274,.319,.033,'#d7d6cd')

  const street=group('駐輪場と中央館の丸い街灯',{mode:'lit',warm:true})
  const globes=batch(street)
  const fixtures=group('中央館の坂下・掲示板とポスト')
  const iron='#303238',edge='#737a7c'
  // 笠のない球形の灯具。光源は増やさず既存の夕方の発色を借りる。
  function lamp(u,v,height) {
    const y=h(u,v),top=y+height
    cyl(street,u,y+.145,v,.096,.115,.385,iron,6)
    cyl(street,u,y+height*.5-.04,v,.048,.077,height,iron,8)
    cyl(street,u,top-.204,v,.127,.062,.143,edge,8)
    cyl(street,u,top-.141,v,.154,.128,.055,iron,8)
    const heights=[-.151,-.084,.015,.119,.187,.219]
    const radii=[.131,.19,.216,.177,.102,.014]
    const hues=['#91a6b0','#c2d2d8','#c6d9e5','#dfebed','#d7e3ea','#fbf9e8']
    const crown=globes.vertex([u,top+.22,v],'#fffcec')
    let lower
    for(let i=0;i<heights.length;i++){
      const ring=[]
      for(let j=0;j<12;j++){
        const a=j*TAU/12
        ring.push(globes.vertex([u+cos(a)*radii[i],top+heights[i],v-sin(a)*radii[i]],hues[i],1+.062*cos(a*3)))
      }
      for(let j=0;j<12;j++){
        const l=(j+1)%12
        if(lower)globes.ix.push(lower[j],lower[l],ring[j],ring[j],lower[l],ring[l])
        if(i===heights.length-1)globes.ix.push(ring[j],ring[l],crown)
      }
      lower=ring
    }
    block(street,u,v,.133,.133,y-.09,top+.2)
  }
  lamp(8.69,14.73,3.94)
  lamp(6.43,22.41,4.13)
  lamp(5.11,44.05,3.49)
  lamp(16.7,6.79,3.88)
  globes.finish(239)
  // 坂の脇に並ぶ白い箱。配線や用途、表記は写真から判断できない。
  for(const u of [4.27,4.53]){
    const v=29.44,y=h(u,v)
    box(fixtures,u,y+.298,v,.078,.756,.099,iron)
    box(fixtures,u,y+1.246,v,.222,1.352,.303,'#bec6c6')
    box(fixtures,u,y+1.247,v-.156,.193,1.304,.018,'#d8ded9')
    box(fixtures,u,y+1.943,v,.24,.058,.328,'#d0d5ce')
    box(frost,u,y+1.986,v,.25,.033,.34,snow)
    block(fixtures,u,v,.222,.303,y-.094,y+1.975)
  }
  // 掲示板は道から銀色の背面が見え、反対からはガラス戸と前縁の台が見える。
  const boardU=11.34,boardV=6.77,by=h(boardU,boardV)
  const steelBox=(u,y,v,w,t,d,c)=>box(fixtures,boardU+u,by+y,boardV+v,w,t,d,c)
  steelBox(0,1.344,0,3.27,1.85,.233,'#afb4b2')
  steelBox(0,1.361,-.122,3.08,1.665,.039,'#919a9d')
  for(const s of [-1,1]){
    const b=h(boardU+s*1.51,boardV)-by
    steelBox(s*1.51,(b+.46)/2-.04,0,.103,.54-b,.145,edge)
    steelBox(s*1.589,1.357,0,.125,1.91,.315,'#bdc2c1')
    steelBox(s*.759,1.35,.125,1.482,1.682,.054,'#5c707b')
    for(const p of [-1,1]){
      const q=s*.759+p*.725
      steelBox(q,1.354,.162,.039,1.735,.061,'#858f91')
      steelBox(s*.759,1.354+p*.853,.162,1.486,.042,.061,'#b9c2c0')
    }
    steelBox(s*1.282,.21,.316,.072,.43,.076,edge)
  }
  steelBox(0,2.301,0,3.361,.067,.343,'#dbdfda')
  steelBox(0,.388,.321,3.266,.064,.354,'#9ba3a2')
  box(frost,boardU,by+2.352,boardV,3.354,.045,.335,snow)
  box(frost,boardU,by+.433,boardV+.329,3.225,.026,.32,snow)
  block(fixtures,boardU,boardV+.138,3.27,.71,by-.18,by+2.33)
  // 外向きの投函口と細い縁。文字や既存の掲示板の操作は加えない。
  const postU=14.74,postV=6.93,py=h(postU,postV)
  const red='#bd2d32'
  cyl(fixtures,postU,py+.395,postV,.101,.126,.86,iron,8)
  box(fixtures,postU,py+1.08,postV,.626,.827,.548,red)
  box(fixtures,postU,py+1.501,postV,.693,.062,.599,'#d53737')
  box(fixtures,postU,py+1.287,postV+.275,.52,.1,.022,'#8a2024')
  box(fixtures,postU,py+1.29,postV+.289,.472,.049,.019,'#331e22')
  box(fixtures,postU,py+1.354,postV+.31,.544,.045,.116,'#d33834',0,.12)
  box(fixtures,postU,py+.974,postV+.281,.496,.337,.025,'#a21f2a')
  box(fixtures,postU,py+.98,postV+.296,.466,.305,.018,'#be3134')
  box(fixtures,postU,py+1.063,postV+.311,.22,.094,.015,'#e9e7d9')
  box(frost,postU,py+1.549,postV,.662,.039,.59,snow)
  block(fixtures,postU,postV,.641,.603,py-.08,py+1.52)
  // 国道側の玄関脇に独立した案内板。窓や戸の前を空ける。
  const gu=22.58,gv=17.08,bg=h(gu,gv)
  for(const s of [-1,1])box(fixtures,gu+s*.63,bg+1.105,gv,.099,2.53,.138,'#483d3c')
  box(fixtures,gu,bg+1.56,gv,1.202,1.49,.092,'#453b3d')
  for(const s of [-1,1]){
    box(fixtures,gu,bg+1.43,gv+s*.051,1.122,.99,.018,'#d8d7c8')
    box(fixtures,gu,bg+1.43,gv+s*.064,1.118,.023,.01,'#968f7b')
  }
  box(frost,gu,bg+2.34,gv,1.28,.061,.119,snow)
  block(fixtures,gu,gv,1.353,.129,bg-.118,bg+2.34)
  // 冬の赤白の目印。屋根より手前の雪の切れ目に合わせる。
  const poleU=4.06,poleV=-4.13,poleY=h(poleU,poleV)
  cyl(frost,poleU,poleY+.088,poleV,.123,.17,.23,'#999686',6)
  for(let j=0;j<6;j++)cyl(frost,poleU,poleY+.317+j*.244,poleV,.029,.03,.244,j%2?'#c73541':'#f5f2e8',6)
  block(frost,poleU,poleV,.07,.07,poleY,poleY+1.66)

  // 雪の下の道幅は推定。既存歩道の中心線を使い、角では左右の縁を共有する。
  const walk=group('中央館下の分岐と坂・冬の除雪面',{...winter,near:140})
  const drifts=group('中央館下の分岐と坂・冬の路肩',winter)
  const paving=batch(walk),snowpack=batch(drifts)
  const point=(id,i)=>local(roof,...toXZ(...osm.roads[id].pts[i]))
  const [A,B,C,D]=[5,4,3,2].map(i=>point(100,i))
  const E=point(1108,1),F=point(1108,0),G=point(88,1)
  function dir(a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz)
    return [dx/l,dz/l]
  }
  const shift=([x,z],[u,v],s)=>[x+u*s,z+v*s]
  const lerp=([x,z],[u,v],s)=>[x+(u-x)*s,z+(v-z)*s]
  const slope=dir(C,G)
  const H=shift(G,slope,-2.39)
  const {x0,z0,dx,dz,nx,nz}=k.terrain
  function surface(nodes,lift,tone,to=tone,out=paving){
    const verts=nodes.map(([u,v],i)=>{
      const [x,z]=offset(roof,u,v)
      return [(x-x0)/dx,(z-z0)/dz,i<2?0:1,0]
    })
    k.terrainFaces(verts,nx,nz,poly=>{
      if(poly.length<3)return
      const q=poly.map(([a,b,t])=>{
        const x=x0+a*dx,z=z0+b*dz,[u,v]=local(roof,x,z)
        const l=hypot(u-A[0],v-A[1])
        const c=color(tone).clone().lerp(color(to),t)
        const m=.96+.03*sin(u*7+v*3)+.035*cos(v*13+u)-.06*max(0,1-l*.23)
        return out.vertex([u,heightAt(x,z)-base+lift,v],c,m)
      })
      for(let i=2;i<q.length;i++){
        const [[a,b],[c,d],[e,f]]=[poly[0],poly[i-1],poly[i]]
        const area=(d-b)*(e-a)-(c-a)*(f-b)
        if(abs(area)>1e-8)out.ix.push(q[0],q[area>0?i-1:i],q[area>0?i:i-1])
      }
    })
  }
  const cross=([x,z])=>[-z,x]
  const width=1.205
  function stations(pts){
    return pts.map((p,i)=>{
      const a=dir(pts[max(0,i-1)],pts[max(1,i)])
      const b=dir(pts[min(i,pts.length-2)],pts[min(pts.length-1,i+1)])
      const q=1+a[0]*b[0]+a[1]*b[1]
      const normal=cross([(a[0]+b[0])/q,(a[1]+b[1])/q])
      return [shift(p,normal,-width),shift(p,normal,width)]
    })
  }
  const route=[A,B,C,H], rows=stations(route)
  // 坂と玄関の道の間に地面が見えないよう、坂の左端と玄関側の始点をそろえる。
  const entrance=[C,D,E,F], approach=stations(entrance)
  approach[0]=[lerp(rows[2][0],rows[1][0],.125),lerp(rows[2][0],rows[3][0],.020)]
  const clamp=x=>max(0,min(1,x))

  // 両端を別々に曲げ、玄関に分かれる直前で元の歩道の両端に戻す。
  const cubic=(a,b,c,d,t)=>{
    const m=lerp(b,c,t)
    return lerp(lerp(lerp(a,b,t),m,t),lerp(m,lerp(c,d,t),t),t)
  }
  const gap=[poleU-.58,poleV+.10],turn=[poleU-.15,poleV+.70]
  const inner=[-2.78,-1.21],bankEnd=[.015,2.46]
  const join=rows[2].map((p,i)=>lerp(p,rows[1][i],.125))
  const bend=[]
  for(let j=0;j<=12;j++)bend.push([
    cubic(rows[0][0],[-3.9,-4.2],[1.84,-4.17],gap,j/12),
    cubic(rows[0][1],[-5.46,-2.09],[-3.97,-1.7],inner,j/12)
  ])
  for(let j=1;j<=14;j++)bend.push([
    j<=2?cubic(gap,[3.83,-4.01],[3.93,-3.89],turn,j/2)
      :cubic(turn,[3.84,.60],[2.41,6.25],join[0],(j-2)/12),
    j<=8?cubic(inner,[-1.35,-.62],[-.32,.32],bankEnd,j/8)
      :cubic(bankEnd,[.27,4.7],[-.09,7.1],join[1],(j-8)/6)
  ])
  bend.push(join.map((p,i)=>lerp(p,rows[2][i],.5)),rows[2])
  parkingEdge(k,roof,bend,approach,lerp,cubic)
  const length=(p,q)=>hypot(q[0]-p[0],q[1]-p[1])
  function strip(path,l,i,sidewalk){
    const n=path.length-1,corner=path===bend
    for(let j=1;j<=n;j++){
      const last=path[j-1],row=path[j]
      const nearEnd=sidewalk&&i===3?clamp((l*(1-j/n)-.1)/2):1
      const tone=nearEnd<.31?'#b8c3cf':nearEnd<.7?'#9a9b9a':'#91877d'
      surface([last[0],last[1],row[1],row[0]],sidewalk?.017:.013,tone)
    }
    for(let side=0;side<2;side++){
      let prev
      for(let j=0;j<=n;j++){
        const p=path[j][side],d=l*j/n,toEnd=l-d
        const out=cross(dir(path[max(0,j-1)][side],path[min(n,j+1)][side]))
        let fade=clamp(min(d,toEnd)*.87)
        if(sidewalk&&side===0) {
          if(i===2)fade*=clamp((toEnd-1.5)/1.15)
          if(i===3)fade*=clamp((d-1.5)/1.15)
        }
        if(!sidewalk&&side===0&&i===1)fade*=clamp((toEnd-2.25)/1.25)
        if(!sidewalk&&side===0&&i===2)fade*=clamp((d-1.85)/1.12)
        if(!sidewalk&&i===1&&side===0)fade*=.45
        // 目印と屋根の間は低く掻き残し、内側の土手は分岐に向けて細くする。
        const height=corner?(side?.131+.18*clamp((6-p[1])/4):.048+.08*clamp((2-p[0])/3)):.131
        const rise=height*fade*(1+jitter(corner?.065:.19)+(corner?.11:.21)*sin(d*.75))
        const t=side?1:-1
        const r=fade*(.093+jitter(corner?.023:.046))
        const profile=[[-r,.006],[.04-r*.4,.58*rise],[.2+r*.5,rise],[.94+rise,.65*rise],[1.45+rise,-.106]]
        const top=profile.map(([distance,y],j)=>{
          const [u,v]=shift(p,out,distance*t)
          return snowpack.vertex([u,h(u,v)+y-.105*(1-fade),v],j===0?'#b1c1ce':snow,1+jitter(.037))
        })
        if(prev){
          for(let a=1;a<top.length;a++){
            const [q,r]=side===1?[a-1,a]:[a,a-1]
            snowpack.ix.push(prev[q],prev[r],top[q],top[q],prev[r],top[r])
          }
        }
        prev=top
      }
    }
  }
  function straight(pts,lines,i,sidewalk){
    const l=length(pts[i-1],pts[i]),n=Math.ceil(l/.66)
    const path=Array.from({length:n+1},(_,j)=>lines[i-1].map((v,k)=>lerp(v,lines[i][k],j/n)))
    strip(path,l,i,sidewalk)
  }
  strip(bend,length(A,B)+length(B,C),2,true)
  straight(route,rows,3,true)
  for(let i=1;i<approach.length;i++)straight(entrance,approach,i,false)
  // 掻き残しは広がりのある小片と細かい破片を混ぜる。
  const edges=[bend.slice(0,13),bend.slice(12),rows.slice(2)]
  for(let i=0;i<116;i++){
    const edge=edges[i%3],s=(.05+.9*rand())*(edge.length-1),j=Math.floor(s),side=i%2
    const at=k=>lerp(edge[j][k],edge[j+1][k],s-j)
    const [u,v]=at(side)
    const inwards=dir([u,v],at(1-side))
    const [a,b]=shift([u,v],inwards,.02+rand()**3*.245)
    const r=.018+.094*rand()**2

    if(i%5===0){
      const n=i/5,t=n/23
      const [x,z]=lerp(approach[0][1],approach[0][0],-.077+t*.61)
      const u=x+.22-.08*t+(.26-.09*t)*Math.sin(n*2.4)
      const v=z+.066*Math.cos(n*1.6),size=(.19-.092*t)*(.89+r*3)
      const y=.023+.0016*(n%4)
      const chip=(du,dv)=>[u+du*size,h(u+du*size,v+dv*size)+y,v+dv*size]
      snowpack.quad(chip(-.66-.3*Math.cos(n),-.44),chip(-.53,.6+.2*Math.sin(n)),chip(.83,.49),chip(.74+.26*Math.sin(1.6*n),-.53),'#bfccd3','#d9e2e6')
      continue
    }
    const p=(x,z)=>[x,h(x,z)+.024,z]
    snowpack.quad(p(a-r,b-.36*r),p(a-.61*r,b+.4*r),p(a+.41*r,b+.51*r),p(a+.73*r,b-.38*r),'#bfccd3','#d9e2e6')
  }
  function bank(u,v,rx,rz,top) {
    const n=13
    const center=snowpack.vertex([u,h(u,v)+top,v],snow)
    let last
    for(const r of [.34,.66,.89,1]){
      const nodes=[]
      for(let i=0;i<n;i++){
        const a=TAU*i/n,s=r*(1+.05*cos(3*a+v)+.08*sin(5*a+u))
        const x=u+rx*s*cos(a),z=v+rz*s*sin(a)
        const y=top*(1-r*r)*(.96+jitter(.065))-.127*r**5
        nodes.push(snowpack.vertex([x,h(x,z)+y,z],snow,1+jitter(.035)-r*.071))
      }
      for(let i=0;i<n;i++){
        const j=(i+1)%n
        if(!last)snowpack.ix.push(center,nodes[j],nodes[i])
        else snowpack.ix.push(last[i],last[j],nodes[j],last[i],nodes[j],nodes[i])
      }
      last=nodes
    }
  }
  bank(18.25,3.37,5.86,2.64,1.54)
  bank(11.75,3.72,4.04,1.83,.72)
  bank(22.12,3.55,3.22,1.86,.93)
  bank(-2.33,7.11,1.62,3.87,.38)
  bank(-2.25,17.08,1.45,2.68,.21)

  // 冬の路肩と一緒に組む。舗装の表面は動かさず、点の縁を舗装の色に近づける。
  {
    let state=6041
    const scatter=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
    const across=cross(slope),used=[]
    for(const [s,w,count] of [[22.98,-.29,9],[23.39,-.19,8],[23.97,-.48,8],
      [24.61,-.68,9],[25.13,-.40,6],[25.83,-.77,5],[24.48,.14,4]]){
      for(let j=0;j<count;j++){
        const d=s+(scatter()-.5)*.58,l=w+(scatter()-.5)*.62
        const r=.014+.041*scatter()**1.28
        if(used.some(([x,z,r0])=>hypot(d-x,l-z)<1.22*(r+r0)))continue
        used.push([d,l,r])
        const [u,v]=shift(shift(C,slope,d),across,l)
        const spot=(x,z,f)=>snowpack.vertex([x,h(x,z)+.023,z],'#91877d',f)
        const center=spot(u,v,.12+.15*scatter())
        const ring=[],a=TAU*scatter()
        for(let i=0;i<5;i++){
          const t=a+TAU*i/5,rad=r*(.81+.37*scatter())
          ring.push(spot(u+rad*cos(t),v+rad*1.12*sin(t),.46+.45*scatter()))
        }
        for(let i=0;i<5;i++)snowpack.ix.push(center,ring[(i+1)%5],ring[i])
      }
    }
  }
  paving.finish();snowpack.finish()
  // 歩道の描画時には、地面に埋まらないよう奥行きを少し手前にずらしている。
  // ここでも同じ傾斜補正を使わないと、坂の途中から下の雪道が上に出る。
  let surfaceReady=false
  k.season(s=>{
    if(surfaceReady||s!=='winter')return
    const road=k.scene.getObjectByName(walk.name),bank=k.scene.getObjectByName(drifts.name)
    if(!road||!bank)return
    const path=k.pathMesh?.material
    const separate=mesh=>{
      const mat=mesh.material.clone()
      mat.polygonOffset=true
      mat.polygonOffsetFactor=path?.polygonOffsetFactor??-1
      mat.polygonOffsetUnits=(path?.polygonOffsetUnits??-1)-2
      mesh.material=mat
    }
    separate(road);separate(bank)
    // 冬の地面にある微細な凹凸の濃淡を、ここでは舗装の細かい粒として利用する。
    const grain=k.groundMesh?.material?.bumpMap
    if(grain){
      const pos=road.geometry.attributes.position,uv=[]
      for(let j=0;j<pos.count;j++)uv.push(pos.getX(j)/4.4,pos.getZ(j)/4.4)
      road.geometry.setAttribute(grain.channel?'uv'+grain.channel:'uv',new T.Float32BufferAttribute(uv,2))
      road.material.map=grain
      road.material.color.setScalar(2)
    }
    surfaceReady=true
  })
  // 屋根の下だけ、柱の内側で止める。通路の幅や行き先を描き足さない。
  const floor=group('駐輪場・屋根の下の足元',{near:108,cast:false})
  const pad=batch(floor)
  for(const [a,b,v,w] of rowsOfBikes){
    const strip=([t,c],[r,d])=>surface([[a,v+t*w],[b,v+t*w],[b,v+r*w],[a,v+r*w]],.011,c,d,pad)
    const bands=[[-.49,'#c3cdd5'],[-.35,'#a6b0b9'],[0,'#89969e'],[.35,'#a6b0b9'],[.49,'#c3cdd5']]
    for(let j=1;j<bands.length;j++)strip(bands[j-1],bands[j])
  }
  pad.finish()
  let pale
  k.season(s=>{
    const a=k.scene.getObjectByName(floor.name)?.geometry.attributes.color
    if(!a)return
    pale??=a.array.slice()
    for(let i=0;i<pale.length;i++)a.array[i]=pale[i]*(s==='winter'?1:[.59,.52,.45][i%3])
    a.needsUpdate=true
  })
  grove(k,group,h,batch)
}

function grove(k,group,h,batch) {
  // 駐輪場の後ろに見える針葉樹と坂の木立。
  const {THREE:T,scene,local,block}=k
  const {sin,cos,PI,hypot}=Math, V=(...a)=>new T.Vector3(...a)
  let seed=79866
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const d=a=>a*(2*random()-1)
  const trunk=group('中央館の坂下・幹と大枝',{double:true})
  const stems=batch(trunk)
  const needles=group('駐輪場の奥・常緑樹',{double:true})
  const fronds=batch(needles),pineUV=[]
  const leaf=group('中央館の坂下・葉',{seasons:['spring','summer','autumn'],double:true})
  const leaves=batch(leaf),leafUV=[],normals=[]
  const palette=[
    [0xa4c670,0xb2cb75,0x99ba67],
    [0x5f884e,0x739950,0x5a874b],
    [0xc78a3f,0xdfb24e,0xb6693d]
  ].map(row=>row.map(c=>new T.Color(c)))
  const foliage=[]
  // 一枝の葉を中心と周囲に分けて重ねる。法線は房の外側へ向ける。
  function crown(p,r,height,i){
    const phase=d(.18)*15,light=.95+d(.095)
    for(let j=0;j<10;j++){
      const a=phase+j*2.4,b=a+sin(2.7*j+phase)*.73
      const dy=j<2?0:(j-5.5)*.153
      const spread=j<2?.08:.55*Math.sqrt(1-dy*dy)
      const w=(j<2?.91:.61+.116*cos(phase-1.4*j)),lean=sin(b)*.74
      const first=leafUV.length/2
      for(const y of [-1,1])for(const x of [-1,1]){
        const side=x*w,along=lean*y*w
        const u=cos(a)*spread+cos(b)*along-sin(b)*side
        const z=sin(a)*spread+sin(b)*along+cos(b)*side
        const v=dy+y*w*(1-.35*lean*lean)+.21*x*cos(a)
        leaves.vertex([p[0]+r*u,p[1]+height*v,p[2]+r*z],palette[1][i])
        const n=V(u,v+.56,z).normalize()
        normals.push(n.x,n.y,n.z)
        leafUV.push(.25+.24*x,.75+.24*y)
      }
      leaves.ix.push(first,first+1,first+3,first,first+3,first+2)
      foliage.push([first+4,i,light*(.96+.28*dy+.14*cos(a))])
    }
  }
  k.season(s=>{
    if(s==='winter')return
    const attr=scene.getObjectByName(leaf.name)?.geometry.attributes.color
    if(!attr)return
    const hues=palette[s==='spring'?0:s==='autumn'?2:1]
    let j=0
    for(const [end,i,a] of foliage){
      const c=hues[i]
      while(j<end){
        const f=a*(j%4<2?.76:1.23)
        attr.setXYZ(j++,c.r*f,c.g*f,c.b*f)
      }
    }
    attr.needsUpdate=true
  })
  // 渡り廊下の細枝と同じ材質。各枝の先から別々の方向へ広げる。
  const twigMat=scene.getObjectByName('冬の枝先')?.material
  const tips=[],uv=[],ix=[]
  function fork(q,r,span,count) {
    const u=V(...q),v=V(...r),forward=v.clone().sub(u).normalize()
    for(let i=0;i<count;i++){
      const a=i*2.4+d(.18),tile=Math.floor(random()*4)
      const dir=forward.clone().add(V(.53*cos(a),.27+d(.21),.53*sin(a))).normalize()
      const side=dir.clone().cross(V(cos(a),d(.34),sin(a))).normalize()
      const start=tips.length/3,l=span*(1+d(.16))
      for(const y of [.01,.99])for(const x of [.01,.99]){
        const p=v.clone().addScaledVector(dir,(y-.03125)*l).addScaledVector(side,(x-.5)*1.17*l)
        tips.push(p.x,p.y,p.z)
        uv.push(((tile%2)+x)*.5,((tile>>1)+y)*.5)
      }
      ix.push(start,start+1,start+3,start,start+3,start+2)
    }
  }
  const occupied=[]
  k.woodland?.forEachTree?.((x,z)=>{
    if(Math.hypot(x-trunk.x,z-trunk.z)<76)occupied.push(local(trunk,x,z))
  })
  function canPlant(u,v,limit) {
    if(occupied.some(([a,b])=>hypot(a-u,b-v)<limit))return false
    occupied.push([u,v])
    return true
  }
  function spreading(u,v,H,R,span,thick,band=false) {
    if(!canPlant(u,v,thick?2.6:1.53))return
    const b=h(u,v)
    const bark=thick?'#958377':random()>.5?'#ab9c93':'#8b7f71'
    const pt=(x,y,z)=>[u+x,b+y,v+z]
    const a=d(.27),c=d(.27)
    const shaft=[pt(0,-.24,0),pt(0,.37,0),pt(0,1.46,0),
      pt(a*.51,H*.206,c*.42),pt(a,H*.323,c),pt(2*a,H*.52,2*c),
      pt(a,H*.702,3*c),pt(3*a,H*.89,2*c)]
    stems.tube(shaft,[1.26,1.07,.985,.941,.817,.562,.328,.048].map(t=>R*t),thick?9:5,bark)
    block(trunk,u,v,R*1.59,R*1.59,b-.16,b+H*.27)
    if(band){
      // 帯は断面の辺の数と角度を幹にそろえる。異なると幹の角が帯を突き抜ける。
      const w=thick?.024:.018
      stems.tube([pt(0,1.31-w,0),pt(0,1.31+w,0)],[R*1.02,R*1.018],thick?9:5,'#fa6684')
      if(thick)for(let i=0;i<9;i++){
        const a=i*2*PI/9,t=cos(a),s=sin(a)
        const toe=R*(1.36+d(.21))
        const q=u+t*toe,r=v+s*toe
        stems.tube([[q,h(q,r)-.07,r],pt(R*t,.26,R*s),pt(.81*R*t,.81+d(.17),.81*R*s)],
          [R*.295,R*.23,R*.091],4,i%2?'#87786e':'#7e7068')
      }
    }
    const count=thick?11:4
    fork(shaft[6],shaft[7],H*.19,4)
    for(let j=0;j<count;j++){
      const t=j/count,angle=j*2.4+d(.15),r=span*(1-.53*t*t+d(.095))
      const idx=3+Math.floor(3.94*t)
      const joint=shaft[idx]
      const reach=H*(.267-.116*t+d(.043))
      function toward(p,w,y,a){return [p[0]+w*cos(a),p[1]+y,p[2]+w*sin(a)]}
      const elbow=toward(joint,r*.357,reach*.29,angle+d(.18))
      const bend=toward(joint,r*.733,reach*.62,angle)
      const end=toward(joint,r,reach,angle+d(.16))
      stems.tube([joint,elbow,bend,end],[R*(.47-.23*t),R*.278,R*.118,.021],thick?5:3,bark)
      const l=span*(.47-.11*t)
      fork(bend,end,l*1.13,thick?4:2)
      crown(toward(bend,l*.33,l*.36,angle),l*.93,l*.83,(j+1)%3)
      for(let i=0;i<(thick?3:1);i++){
        const q=i===1?bend:elbow,a=angle+(i===0?-.79:i===1?.49:1.16)+d(.27)
        const y=toward(q,l*.434,l*.41,a),tip=toward(y,l*.41,l*.61,a+d(.26))
        stems.tube([q,y,tip],[R*.184,R*.083,.014],3,bark)
        fork(y,tip,l*.97,thick?3:2)
        if(i===0&&thick)crown(tip,l*.81,l*.868,(j+2)%3)
      }
    }
  }
  // 太い幹のすぐ奥に細い株が続く。坂の反対側と渡り廊下前の既存木に重ねない。
  spreading(-2.42,12.25,16.9,.641,7.63,true,true)
  spreading(25.32,1.49,12.88,.398,6.26,true)
  for(const [u,v,H,R] of [[-3.83,15.65,8.1,.108],[-1.41,17.85,7.82,.091],
    [-3.47,23.32,11.7,.176],[-1.41,31.12,8.72,.105],[-2.66,39,12.36,.155],
    [-1.19,46.7,10.8,.125]])spreading(u,v,H,R,H*.205,false,v<31)
  // 幹近くは暗く、外側の小枝は少し明るい。枝先を一様に水平にそろえない。
  function evergreen(u,v,H,w,r,tiers) {
    if(!canPlant(u,v,2.4))return
    const b=h(u,v)
    const trunkTop=[u+.104,b+H,v+.057]
    stems.tube([[u,b-.154,v],[u,b+H*.31,v],trunkTop],[r,r*.79,.026],6,'#574c43')
    block(trunk,u,v,1.66*r,1.66*r,b-.09,b+.67*H)
    const tall=H>10
    function fan([x,y,z],a,length,width,rise,roll,tone) {
      const start=pineUV.length/2
      for(const f of [0,1])for(const sign of [-1,0,1]){
        const side=width*sign
        const lift=rise*f+side*roll-.23*Math.abs(side)
        fronds.vertex([x+cos(a)*length*f-sin(a)*side,y+lift,z+sin(a)*length*f+cos(a)*side],
          tone,.81+.45*f-.13*Math.abs(sign))
        pineUV.push(.75+.24*sign,.01+.48*f)
      }
      for(const i of [0,1,3,1,4,3,1,2,4,2,5,4])fronds.ix.push(start+i)
    }
    for(let j=0;j<tiers;j++){
      const t=j/(tiers-1),at=(.225+.705*t)*H
      const spread=w*(tall?1-.88*t**1.5:Math.sqrt(1-(t*.96)**2))
      const count=Math.round((tall?8:10)-3*t)
      for(let i=0;i<count;i++){
        const a=i*PI*2/count+j*2.3+d(.18),len=spread*(1+d(.21))
        const height=at+d(.19),lean=Math.max(0,(height/H-.31)/.69)
        const start=[u+.104*lean,b+height,v+.057*lean]
        const rise=(tall?-.16*len:.18)+t*.86+d(.28)
        const tone=['#6f8a68','#627d63','#6a815d','#608066'][Math.floor(random()*4)]
        const dir=i%2?1:-1
        const width=len*(tall?.331:.43)
        fan(start,a,len,width,rise,dir*.55,tone)
        const tip=[start[0]+cos(a)*.32*len,start[1]+rise*.32,start[2]+sin(a)*.32*len]
        fan(tip,a-dir*.34,len*.715,width*.77,rise*.79+(tall?-.21:.18),-dir*.86,tone)
      }
    }
  }
  evergreen(12.26,-16.65,13.82,3.82,.193,13)
  evergreen(22.66,4.73,5.27,2.12,.163,8)
  evergreen(31.88,5.56,6.13,2.98,.179,8)
  stems.finish()
  fronds.finish()
  leaves.finish()
  // 校舎脇の針葉樹と同じ模様の右下は針葉、左上は広葉の房。
  // 材質は読み取りのみ。幹に使う樹皮も既存の林から借りる。
  if(leaf.n.length===normals.length)leaf.n=normals
  let dressed=false
  k.season(()=>{
    if(dressed)return
    const garden=scene.getObjectByName('校舎沿いの針葉樹')?.material
    for(const [g,list] of [[leaf,leafUV],[needles,pineUV]]){
      const m=scene.getObjectByName(g.name)
      if(!m||!garden?.map||m.geometry.attributes.position.count*2!==list.length)continue
      m.geometry.setAttribute('uv',new T.Float32BufferAttribute(list,2))
      m.material=garden
    }
    const bark=scene.getObjectByName('woodland:oak:barkoak')?.material?.map
    const wood=scene.getObjectByName(trunk.name)
    if(wood&&bark){
      const p=wood.geometry.attributes.position,uv=[]
      for(let i=0;i<p.count;i++)uv.push((p.getX(i)+.73*p.getZ(i))*.82,p.getY(i)*.37)
      wood.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      wood.material=wood.material.clone()
      wood.material.map=bark
    }
    dressed=true
  })
  if(ix.length&&twigMat){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(tips,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(ix);geo.computeVertexNormals();geo.computeBoundingSphere()
    const m=new T.Mesh(geo,twigMat)
    m.name='中央館の坂下・冬の細枝'
    m.position.set(trunk.x,trunk.base,trunk.z)
    m.rotation.y=trunk.angle;m.updateMatrix();m.matrixAutoUpdate=false
    m.raycast=()=>{};m.userData.campusScenery=true
    scene.add(m)
    k.season(s=>{m.visible=s==='winter'})
  }
}
