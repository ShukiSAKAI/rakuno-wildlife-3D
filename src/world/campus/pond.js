// 成池。実景は未確認。既存の地面と水面の交線を基準に、水際の土と積雪を推定する。
// この部品に通行判定を持たせず、地面・水・草・樹木の配置はそのまま使う。
export default function build(k) {
  const {THREE:T,osm,toXZ,terrain,heightAt,woodland,section,add,ball,beam}=k
  const site=osm.water[6],level=terrain.waterLevels.get(site)
  if(!site?.basin||!Number.isFinite(level))return
  const points=site.pts.map(p=>toXZ(...p))
  const center=i=>{
    const coords=points.map(p=>p[i])
    return Math.round((Math.min(...coords)+Math.max(...coords))*.5)
  }
  const cx=center(0),cz=center(1),water=level+.022
  const ground=(x,z)=>heightAt(cx+x,cz+z)-water
  const dry=['spring','summer','autumn']
  function piece(name,seasons,near){
    const g=section('成池・'+name,cx,cz,0,water)
    g.mode='plain'
    g.cast=false
    if(seasons)g.seasons=seasons
    if(near)g.near=near
    return g
  }
  const bank=piece('浅瀬の土',dry)
  const ice=piece('岸の吹きだまり',['winter'])
  const rocks=piece('土に埋まる石',dry,106)
  const caps=piece('雪をかぶった石',['winter'],106)
  const roots=piece('木の根元',null,104)
  const drifts=piece('木の根元の雪',['winter'],104)
  const fallen=piece('岸に寄る落ち葉',['autumn'],90)
  const {sin,cos,abs,max,min,floor,ceil}=Math
  let state=45807
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const shift=d=>(rand()*2-1)*d
  const clamp=x=>max(0,min(1,x))
  const buffer=()=>({p:[],c:[],i:[]})
  function finish(b,g) {
    if(!b.i.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(b.c,3))
    geo.setIndex(b.i)
    geo.computeVertexNormals()
    add(g,geo)
  }

  // 地形と水面が交わる折れ線を池の外接矩形の中心からの距離で近似した。
  // 地図の岸と水際は一致しない。南西の斜面では数メートル内側まで陸地が続く。
  const rim=[
    [-1,26.9],[6.5,20.1],[10.6,20],[16.6,14.4],[21.6,14.2],[31.7,4.3],[36.7,4.1],
    [38.4,2.5],[34.4,-8.4],[32,-12],[29.7,-17.1],[27.5,-17.3],[27.5,-21.3],
    [25.9,-26.7],[22,-26.9],[21.9,-33.8],[20.4,-35.5],[16.5,-31.8],[11.4,-31.7],
    [6.4,-26.8],[1.5,-26.8],[-3.6,-21.7],[-8.8,-21.6],[-13.8,-16.6],[-18.8,-16.6],
    [-23.9,-11.6],[-29.1,-11.4],[-34.1,-6.5],[-38.9,-6.1],[-38.8,-4.3],[-37.2,-1.3],
    [-34.2,-1.1],[-33.9,4],[-24.3,4.3],[-24,9.2],[-19.3,9.3],[-18.9,14.3],[-14.3,14.4],
    [-13.8,19.8],[-9.6,19.8],[-8.7,29.3],[-3.6,29.4],[-1,26.9]
  ]
  const distance2=(x,z,[a,b],[u,v])=>{
    const dx=u-a,dz=v-b,t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1))
    return (x-a-dx*t)**2+(z-b-dz*t)**2
  }
  function inWater(x,z){
    let wet=false
    for(let j=1;j<rim.length;j++){
      const [a,b]=rim[j-1],[u,v]=rim[j]
      if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))wet=!wet
    }
    return wet
  }
  // 水際の近くにだけ細かい格子を作る。同じ頂点を共有して、角でも面を折り返さない。
  // 吹きだまりの外側にも格子を一列残し、裾が地面へ潜ってから面を終える。
  const step=.38,n=240,mid=n/2,pad=3.95
  const distance=new Float32Array(n*n).fill(Infinity)
  for(let i=1;i<rim.length;i++){
    const a=rim[i-1],b=rim[i]
    const lo=j=>floor((min(a[j],b[j])-pad)/step)+mid
    const hi=j=>ceil((max(a[j],b[j])+pad)/step)+mid
    const end=hi(0),rowEnd=hi(1)
    for(let z=lo(1);z<=rowEnd;z++)for(let x=lo(0);x<=end;x++){
      const t=x+z*n
      const d=distance2((x-mid)*step,(z-mid)*step,a,b)
      if(d<distance[t])distance[t]=d
    }
  }
  const soil=buffer(),snow=buffer(),colors=[]
  const beds=[
    [0x534f43,0x74634d,0x86784c,0x869b54],
    [0x46493e,0x6a604b,0x677342,0x639243],
    [0x4c473d,0x735941,0x947043,0xa68d52],
    [0x90a3b6,0xafc3d2,0xd1deea,0xe1ebf1]
  ].map(a=>a.map(c=>new T.Color(c)))
  const paint=new T.Color()
  function pigment(season,v,gain){
    const j=min(2,floor(v))
    return paint.copy(beds[season][j]).lerp(beds[season][j+1],v-j).multiplyScalar(gain)
  }
  // 南西の浅瀬と北西の道から見える、格子の角にあたる窪み。
  // 肩の長さと傾きの違う土の張り出しで、隣の岸とのつながりを丸める。
  const shoals=[
    [-32.7,3.5,.52,3.1,1.72],[-26.6,4.1,.06,2.55,1.29],
    [-23.4,8.53,.84,4.3,2.67],[-21.15,8.91,.28,3.18,1.42],
    [-18.29,13.65,.77,4.5,2.96],[-16.2,14.01,.16,2.56,1.37],
    [-13.4,19.23,.61,3.96,2.72],[-9.1,23.4,1.38,2.79,1.46],
    [-8.06,28.5,.65,3.45,2.26],[-27.8,-11.1,-.28,3.44,1.79],
    [-24.45,-11.8,-.38,2.66,1.27],[-18.34,-16.2,-.2,2.64,1.77],
    [26.18,-26.12,.59,3.36,1.89],[20.63,13.83,-.41,3.35,1.7]
  ].map(([x,z,a,w,r])=>({x,z,c:cos(a),s:sin(a),w,r}))
  const fields=new Array(n*n)
  for(let i=0;i<distance.length;i++){
    if(distance[i]>pad**2)continue
    const x=(i%n-mid)*step,z=(floor(i/n)-mid)*step
    const d=Math.sqrt(distance[i])*(inWater(x,z)?-1:1),land=ground(x,z)
    const grain=sin(x*3.61+z*2.88)*.46+sin(z*4.9-x*.66)*.36+shift(.18)
    const ripple=sin(x*1.61+z*.72)*.27+cos(z*1.45-x*.96)*.48+grain*.25
    const swell=sin(x*.62-z*.37)*.52+sin(z*.84+x*.18)*.48
    const corner=x<-8&&z>2
    const cover=clamp(.55+sin(z*.19+x*.32)*.46+cos(x*.29-z*.52)*.37+.19*ripple)
    const amount=corner ? .57+.43*cover : cover
    const span=.55+.56*amount+.28*swell+.19*ripple
    const bias=.23*swell+.25*ripple+.12*grain
    const ridge=clamp(1-((d-bias)/span)**2)
    const crest=clamp(1-((d-bias-.1)/(.35+.97*span))**2)
    let shoal=0
    if(d<1.12){
      for(const q of shoals){
        const u=x-q.x,v=z-q.z
        if(abs(u)>5||abs(v)>5)continue
        const along=(u*q.c+v*q.s)/q.w
        const across=(v*q.c-u*q.s+.24*ripple+.2*swell)/q.r
        shoal=max(shoal,1-along*along-across*across)
      }
      // 南西の浅瀬。水際を斜めに見ると、格子の角で別々の張り出しが重なる。
      // 岸に沿う方向と水から陸への方向に分けて、隣り合う裾を浅い曲線でつなぐ。
      const along=x+z
      if(x< -5&&z>7&&along> -8&&along<14){
        const edge=27.73+.037*max(0,-along)**2+.045*max(0,along-7.6)**2+
          .16*sin(along*.91-.3)+.065*cos(along*2.04)+.82*max(0,1-((along-3.1)/4.2)**2)**2
        const toe=clamp(.5+(z-x-edge)/2.25)
        const falloff=clamp((along+8)*.56)*clamp((14-along)*.71)*clamp((d+3.56)*2.4)
        shoal=max(shoal,toe*toe*(3-2*toe)*falloff)
      }
      shoal*=clamp((1.12-d)*1.55)
    }
    const skin=max((.06+.119*amount+.034*ripple+.025*grain)*ridge,
                   (.168+.034*ripple+.017*grain)*shoal)-.062
    const drift=max((.079+.206*amount+.045*swell+.027*grain)*crest,
                    (.241+.042*swell+.036*ripple)*shoal)-.067
    // 浅瀬の色は岸から等間隔の帯にせず、濡れた縁と乾いた所を出し分ける。
    const high=clamp((skin+land+.014)*7)
    const tone=clamp(.31+.42*high+.22*clamp(.56+d)+.14*grain+.19*ripple+.13*swell)*3
    fields[i]={x,z,land,skin,drift,tone,tint:.98+.16*ripple+.13*grain,si:-1,wi:-1}
  }
  function index(f,winter){
    const k=winter?'wi':'si'
    if(f[k]>=0)return f[k]
    const b=winter?snow:soil
    f[k]=b.p.length/3
    b.p.push(f.x,f.land+(winter?f.drift:f.skin),f.z)
    const tone=winter ? clamp(.36+1.67*f.drift+.11*f.tone)*3 : f.tone,gain=winter ? .73+.27*f.tint : f.tint
    const c=pigment(winter?3:1,tone,gain)
    b.c.push(c.r,c.g,c.b)
    if(!winter)colors.push(tone,gain)
    return f[k]
  }
  function face(a,b,c){
    if(!a||!b||!c)return
    if(max(a.skin,b.skin,c.skin)>-.014)soil.i.push(index(a,false),index(b,false),index(c,false))
    if(max(a.drift,b.drift,c.drift)>-.014)snow.i.push(index(a,true),index(b,true),index(c,true))
  }
  for(let i=0;i<fields.length;i++){
    if(!fields[i])continue
    face(fields[i],fields[i+n],fields[i+1])
    face(fields[i+n],fields[i+n+1],fields[i+1])
  }
  finish(soil,bank)
  finish(snow,ice)
  // 季節が変わったときだけ、土の色を湿った春、夏の緑、落ち葉の秋に合わせる。
  k.season(seasonTint(k.scene,bank.name,beds.slice(0,3),Float32Array.from(colors)))

  // 小石は水面の縁を一周させず、岸が折れる所にまとまりを置く。
  state=1348
  const shades=[0x5b574d,0x646054,0x776d5d,0x827969,0x63655c]
  const pockets=[
    [-24.5,5.8,1.34,2.1],[-22.3,7.3,.72,1.55],[-19.6,9.5,.23,2.1],
    [-17.2,12.4,.83,1.65],[-12.1,18.9,-.17,2.4],[-7.8,29.2,-.53,1.3],
    [-31.2,3.9,-.13,2.5],[-34,-7.3,-.4,2.2],[-14.5,-16.7,-.29,2.4],
    [3.7,-26.5,-.2,1.5],[22.3,-27.7,1.12,1.6],[27.6,-18.7,1.41,2.2],
    [35.2,4.4,-.15,2.6],[18.2,14.3,-.36,2.1],[6.2,20.4,-.5,1.8],
    [-26.45,-10.6,-.42,2.3],[-23.35,-11.6,-.18,1.1],[-10.43,18.19,.82,1.38]
  ]
  for(const [x,z,a,extent]of pockets){
    const count=6+floor(6*rand())
    for(let i=0;i<count;i++){
      const t=shift(extent),u=x+cos(a)*t+shift(.45),v=z+sin(a)*t+shift(.43)
      const y=ground(u,v)
      const r=(.078+rand()**2*.34)*(1-.29*abs(t/extent))
      const w=r*(.8+rand()*.42),h=r*(.37+.28*rand()),d=r*(.57+rand()*.51)
      const bankEdge=fields[mid+Math.round(u/step)+(mid+Math.round(v/step))*n]
      const base=bankEdge ? min(r*.47,max(0,bankEdge.skin-.024)) : 0
      ball(rocks,u,y+base-.013,v,w,h,d,shades[floor(rand()*shades.length)])
      if(h>.095)ball(caps,u,y+.012,v,w*1.1,h+.069,d*1.09,0xdce7ed)
    }
  }

  // 水面の既存の株（water.js の配置を池の中心からの距離に丸めた位置）。
  // 直立する葉の下に、倒れて先が垂れた葉を重ねる。雪の中では先だけが残る。
  const toes=piece('水草の下葉',null,82)
  toes.double=true
  const sheaths=buffer(),tones=[]
  const straw=[
    [0x493e2d,0x765e3a,0x93834d,0xc2ab72],
    [0x3f4228,0x586031,0x748244,0x9bac57],
    [0x4d412b,0x7b5831,0xad7938,0xc7a965],
    [0x6b6251,0x87765b,0xa89167,0xc7b58c]
  ].map(row=>row.map(c=>new T.Color(c)))
  const bases=[
    [-34.2,2.9],[-26.8,4.4],[-25.5,7.1],[-24.2,10],[-18.6,14.6],[-13.8,20.9],
    [-8.2,29.5],[10.1,20.9],[13.7,17.2],[19.5,15.1],[23.7,12],[29.5,7.3],
    [34.5,-8.1],[28.6,-19.8],[27.4,-22.5],[25.8,-27.1],[21.1,-34.1],
    [8.3,-29.3],[-9.1,-21.4],[-13.5,-17.4],[-19.8,-16.2],[-21.4,-14.3],
    [-30.6,-9.7],[-32.8,-8.5]
  ]
  state=5276
  for(const [x,z]of bases){
    const phase=rand()*Math.PI*2
    const count=6+floor(rand()*5)
    for(let j=0;j<count;j++){
      const a=phase+j*2.4,r=.26+rand()*.95
      const u=x+cos(a)*r,v=z+sin(a)*r,y=ground(u,v)
      const f=fields[mid+Math.round(u/step)+(mid+Math.round(v/step))*n]
      const lift=max(0,f?.skin||0)*.52
      const size=.66+.31*rand()
      for(let m=0;m<7;m++){
        const rad=a+m*2.4+shift(.4),c=cos(rad),s=sin(rad)
        const length=(.21+.27*rand())*size,width=.011+.019*rand()
        const height=(.11+.14*rand())*size+lift
        const light=.72+.36*rand(),base=sheaths.p.length/3
        const tilt=shift(.054)
        function point(t,w,dy,tone){
          const across=width*w+t*t*tilt
          const X=u+c*length*t-s*across,Z=v+s*length*t+c*across
          sheaths.p.push(X,y+dy,Z)
          const color=straw[1][tone]
          sheaths.c.push(color.r*light,color.g*light,color.b*light)
          tones.push(tone,light)
        }
        point(.05,-1,-.036,0);point(.05,1,-.036,0)
        point(.54,.68,height,2);point(.54,-.68,height,2)
        point(1,0,height*(.38+.54*rand()),3)
        sheaths.i.push(base,base+1,base+2,base,base+2,base+3,base+3,base+2,base+4)
      }
    }
  }
  finish(sheaths,toes)
  k.season(seasonTint(k.scene,toes.name,straw,Float32Array.from(tones)))

  // 木立の隙間を保つ。根張りと根雪は、既にある幹にだけ接続する。
  state=29746
  const shore=points.map(([x,z])=>[x-cx,z-cz])
  const road=osm.roads[79].pts.map(p=>toXZ(...p)).map(([x,z])=>[x-cx,z-cz])
  const near=(p,x,z,r)=>p.some((b,i)=>i&&distance2(x,z,p[i-1],b)<r*r)
  const leaves=buffer(),powder=buffer()
  // 路面側にも池側にも傾く斜面に雪の端を埋める。上の丸みだけを描く。
  function mound(x,z,rx,rz,height,angle){
    const n=9,base=powder.p.length/3
    powder.p.push(x,ground(x,z)+height,z)
    powder.c.push(.749,.812,.869)
    for(let j=0;j<n;j++){
      const a=j*(2*Math.PI/n),dx=rx*cos(a),dz=rz*sin(a)
      const u=dx*cos(angle)-dz*sin(angle),v=dx*sin(angle)+dz*cos(angle)
      for(const r of [.56,1]){
        const px=x+u*r,pz=z+v*r
        powder.p.push(px,ground(px,pz)+(r===1 ? -.055 : height*.69),pz)
        const tone=r===1 ? .73 : 1
        powder.c.push(.695*tone,.775*tone,.842*tone)
      }
      const a0=base+1+j*2,a1=base+1+((j+1)%n)*2
      powder.i.push(base,a1,a0,a0,a1,a1+1,a0,a1+1,a0+1)
    }
  }
  const russet=[0x8f562e,0x9c703b,0xb87838,0xc39144,0xae622f].map(c=>new T.Color(c))
  woodland?.forEachTree?.((X,Z,broad)=>{
    const x=X-cx,z=Z-cz
    if(abs(x)>48||abs(z)>46||!near(shore,x,z,7.2)||near(road,x,z,4.1))return
    const y=ground(x,z),phase=rand()*Math.PI*2
    const color=broad?0x63534a:0x51483f
    for(let j=0;j<4;j++){
      const a=phase+j*1.571+shift(.34),r=.66+rand()*.55
      const midX=x+r*.39*cos(a),midZ=z+r*.39*sin(a)
      const elbow=[midX,ground(midX,midZ)+.012,midZ]
      const u=x+r*cos(a+.22),v=z+r*sin(a+.22)
      beam(roots,[x,y+.16,z],elbow,.119,color,5,.077)
      beam(roots,elbow,[u,ground(u,v)-.037,v],.078,color,5,.024)
      const sx=x+r*.46*cos(a+.42),sz=z+r*.46*sin(a+.42)
      mound(sx,sz,.56+rand()*.29,.33+rand()*.23,.12+rand()*.13,a+.42)
    }
    if(!broad)return
    for(let j=0;j<58;j++){
      const a=rand()*Math.PI*2,r=.46+rand()**2*1.85
      const u=x+r*cos(a),v=z+r*sin(a)
      if(near(road,u,v,2.7))continue
      const angle=a+shift(2.45),l=.058+rand()*.072,w=l*(.34+.31*rand())
      const hue=russet[floor(rand()*russet.length)],base=leaves.p.length/3
      for(const [du,dv,dy,f]of [[-l,0,.007,.65],[0,w,.014,1],[l,0,.023,.94],[0,-w,.017,.9],[0,0,.036,.95]]){
        const q=u+du*cos(angle)-dv*sin(angle),s=v+du*sin(angle)+dv*cos(angle)
        leaves.p.push(q,ground(q,s)+dy,s)
        leaves.c.push(hue.r*f,hue.g*f,hue.b*f)
      }
      for(let i=0;i<4;i++)leaves.i.push(base+i,base+(i+1)%4,base+4)
    }
  })
  finish(powder,drifts)
  finish(leaves,fallen)
}

// 季節を切り替える処理には、組み立て中の格子や頂点配列を渡さない。
function seasonTint(scene,name,beds,colors){
  const c=beds[0][0].clone()
  return s=>{
    if(s==='winter'&&!beds[3])return
    const a=scene.getObjectByName(name)?.geometry.attributes.color
    if(!a)return
    const row=beds[s==='spring'?0:s==='autumn'?2:s==='winter'?3:1]
    for(let j=0;j<a.count;j++){
      const v=colors[2*j],i=Math.min(2,Math.floor(v))
      c.copy(row[i]).lerp(row[i+1],v-i).multiplyScalar(colors[2*j+1])
      a.setXYZ(j,c.r,c.g,c.b)
    }
    a.needsUpdate=true
  }
}
