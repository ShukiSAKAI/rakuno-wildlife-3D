// 本館前の分岐で歩道を南西に見た座標。u は左、v は歩道に沿った距離。
// 登録済みの道・地形は動かさず、橋の両端は両棟が共有する隅に合わせる。
export default function build(k) {
  const {THREE:T, section, box, beam, cyl, block, add, heightAt, local, offset} = k
  const [[ax,az],[bx,bz],[cx,cz]] = k.osm.roads[100].pts.slice(0,3).map(p => k.toXZ(...p))
  const pre = Math.hypot(bx-ax,bz-az), angle = Math.atan2(cx-bx,cz-bz)
  const origin = {x:bx-pre*Math.sin(angle), z:bz-pre*Math.cos(angle), c:Math.cos(angle), s:Math.sin(angle)}
  const point = (u,v) => offset(origin,u,v)
  const ground = (u,v) => heightAt(...point(u,v))
  const part = (id) => k.parts.get(id).pts.map(p=>local(origin,...p))
  const group = (name,options={}) => Object.assign(section('本館東・'+name,origin.x,origin.z,angle),options)
  const winter = {seasons:['winter'],mode:'plain'}
  const steel = 0x858e94, zinc = 0xb6bcc0, dark = 0x495157, eave = 0xd4d7d6
  const frost = 0xe5eef8, greySnow = 0xd2e1ef
  const lerp=(a,b,t)=>a+(b-a)*t
  const mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
  const faces = new Map(), paints = new Map()
  // 向きの違う面は頂点を分ける。面積が小さい縦目も一つの部品としてまとめる。
  function face(g,poly,dir,color,lit=0) {
    if(!faces.has(g))faces.set(g,{p:[],n:[],rgb:[],idx:[],light:[]})
    if(!paints.has(color))paints.set(color,new T.Color(color))
    const {p,n,rgb,idx,light}=faces.get(g),ink=paints.get(color)
    const a=poly[0],b=poly[1],c=poly[2]
    const normal=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
      .cross(new T.Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2])).normalize()
    const flip=normal.x*dir[0]+normal.y*dir[1]+normal.z*dir[2]<0
    if(flip)normal.negate()
    const base=p.length/3
    for(const pt of poly){
      p.push(...pt); n.push(normal.x,normal.y,normal.z)
      rgb.push(ink.r,ink.g,ink.b);light.push(lit)
    }
    for(let i=2;i<poly.length;i++)idx.push(base,base+i-(flip?0:1),base+i-(flip?1:0))
  }
  const up=[0,1,0],down=[0,-1,0],front=[0,0,-1],back=[0,0,1]
  function setFaces() {
    for(const [g,{p,n,rgb,idx,light}] of faces){
      const geo=new T.BufferGeometry()
      for(const [key,a] of [['position',p],['normal',n],['color',rgb]])
        geo.setAttribute(key,new T.Float32BufferAttribute(a,3))
      geo.setAttribute('roomLight',new T.Uint8BufferAttribute(light,1))
      geo.setIndex(idx)
      add(g,geo,null)
    }
    faces.clear()
  }
  function bar(g,a,b,height,width,color) {
    const [u,y,v]=mix(a,b,.5), du=b[0]-a[0],dy=b[1]-a[1],dv=b[2]-a[2]
    box(g,u,y,v,Math.hypot(du,dy,dv)+.008,height,width,color,
        Math.atan2(-dv,du),0,Math.atan2(dy,Math.hypot(du,dv)))
  }
  const post=(g,u,v,top,width,depth,color,base=ground(u,v)-.13)=>{
    box(g,u,(base+top)/2,v,width,top-base,depth,color)
    block(g,u,v,width,depth,base,top)
  }
  const cold=group('歩道と廊下の積雪',winter)
  const gallery=group('ガラスの渡り廊下')
  const trim=group('窓の見付けと縦目',{near:85,cast:false})
  // 片側が直線で、もう片側が下りながら本館へ折れる。
  // 端のわずかな斜めを実際の共有辺で受け、柱を歩道の外に出す。
  const outline=part(715), ref=k.parts.get(715)
  const level=ref.base+ref.minH
  const stations=[0,1,2,3].map((i)=>{
    const shift=i===0?.12:i===3?-.12:0
    const join=([u,v])=>[u+shift,v]
    return [join(outline[i]),join(outline[7-i]),level-[0,.35,.46,1.75][i]]
  })
  const windowInk=[0x738993,0x495f68,0x8fa2ae,0x697b82,0x40535d,0x657a83]
  for(let seg=0;seg<3;seg++){
    const a=stations[seg], b=stations[seg+1]
    function cross(t,w,dy) {
      const [u,v]=mix(mix(a[0],a[1],w),mix(b[0],b[1],w),t)
      return [u,lerp(a[2],b[2],t)+dy,v]
    }
    const skin=(g,l,r,h0,h1,dir,ink)=>face(g,[cross(0,l,h0),cross(1,l,h0),
       cross(1,r,h1),cross(0,r,h1)],dir,ink)
    skin(gallery,0,1,0,0,down,0x727c83)
    skin(gallery,.013,.5,3.34,3.51,up,zinc)
    skin(gallery,.5,.987,3.51,3.34,up,zinc)
    skin(cold,-.02,.5,3.427,3.655,up,frost)
    skin(cold,.5,1.02,3.655,3.427,up,0xeaf0f6)
    for(const w of [0,1]){
      const sign=w?1:-1,dir=w?back:front
      const at=(t,h,depth=0)=>cross(t,w+depth*sign/2.52,h)
      const rail=(g,h,d,height,width,c)=>bar(g,at(0,h,d),at(1,h,d),height,width,c)
      const wall=(g,t0,t1,h0,h1,d0,d1,ink,l=0)=>face(g,
        [at(t0,h0,d0),at(t1,h0,d0),at(t1,h1,d1),at(t0,h1,d1)],dir,ink,l)
      wall(gallery,0,1,0,1.21,0,0,0x99a3ad)
      rail(gallery,.052,.028,.106,.104,0x68737e)
      rail(gallery,1.181,.025,.085,.128,0x5a656d)
      rail(gallery,2.248,.011,.081,.115,steel)
      rail(gallery,3.006,.014,.054,.126,0x636e78)
      rail(gallery,3.35,-.018,.1,.142,0x7e898e)
      rail(cold,3.402,.011,.116,.166,frost)
      const len=Math.hypot(a[w][0]-b[w][0],a[w][1]-b[w][1])
      const count=Math.round(len/1.31)
      for(let j=0;j<count;j++){
        const t=j/count,t1=(j+1)/count,i=(j+seg+w*2+Math.floor(j/5))%6
        const light=[108,55,176,127,71,162][i]
        wall(gallery,t,t1,1.2,1.52,-.026,-.026,i%2?0x435860:0x546875,light)
        wall(gallery,t,t1,1.52,2.26,-.026,-.026,windowInk[i],light)
        wall(gallery,t,t1,2.26,3.01,-.026,-.026,windowInk[(i+1)%6],light+7)
        wall(gallery,t,t1,3.01,3.35,-.026,-.088,0x9babb5,123)
        const p=at(t,1.176,.01),q=at(t,3.05,.01)
        bar(gallery,p,q,.071,j%3?.083:.135,steel)
        bar(gallery,q,at(t,3.36,-.045),.073,.078,zinc)
        if(j%4===2)bar(trim,at(t+.45/count,1.21,.005),at(t+.45/count,2.24,.005),.04,.043,0x96a6ae)
        for(let m=0;m<7;m++){
          const o=t+m/(count*7),f=1/(count*7)
          wall(trim,o,o+.22*f,.104,1.14,.003,.003,0x87929c)
          wall(trim,o+.22*f,o+.32*f,.104,1.14,.003,.003,0xb0b9bf)
        }
      }
    }
    for(const t of seg===0?[.5]:seg===1?[]:[.196,.68]){
      const [u,y,v]=cross(t,.5,0),base=ground(u,v)-.2
      cyl(gallery,u,(base+y)/2,v,.306,.352,y-base,0xacb0b3,12)
      cyl(gallery,u,base+.27,v,.406,.42,.55,0x939999,12)
      block(gallery,u,v,.64,.64,base,y)
      bar(gallery,cross(t,.11,-.118),cross(t,.89,-.118),.254,.84,0x8f989d)
      for(const f of [.2,.8])bar(trim,[u,y-.62,v],cross(t,f,-.204),.119,.145,0x858c90)
    }
    for(const w of [.08,.92])bar(gallery,cross(0,w,-.04),cross(1,w,-.04),.142,.16,0x737d81)
  }
  // 歩道を覆う弓形の屋根。渡り廊下とは別の柱に載せ、前後両方の妻面に筋交いを入れる。
  const arch=group('歩道の弓形屋根')
  const detail=group('歩道屋根の桁と波板',{near:90})
  const inRoof=part(1361),outRoof=part(1360)
  const near=[inRoof[1],inRoof[2]],far=[outRoof[1],outRoof[2]]
  const foot=ground(0,near[0][1]),eaves=foot+3.32
  const archPos=(x,t,rise=0)=>{
    const [u,v]=mix(mix(...near,.5+.5*x),mix(...far,.5+.5*x),t)
    return [u,eaves-.038*t+rise,v]
  }
  // 床下の桁に当たらないよう、弓形の両端から廊下に向かって棟を下げる。
  const roofRuns=[[0,.344],[.344,.656],[.656,1]]
  const bow=(x,t)=>(.81+.363*Math.min(1,Math.max(0,1-t/.344,(t-.656)/.344)))*(1-x*x)
  const peak=x=>.236+.146*(1-x*x)+.018*Math.sin(x*11)
  const curve=(x,t,y=0)=>archPos(x,t,bow(x,t)+y)
  const snowRuns=[[-.024,.242],[.242,.344],[.656,.758],[.758,1.025]]
  const drift=(x,t)=>curve(x,t,t===.344||t===.656?.007:peak(x))
  const segments=18
  for(let i=0;i<segments;i++){
    const l=i*2/segments-1,r=(i+1)*2/segments-1
    for(const [a,b] of roofRuns){
      face(arch,[curve(l,a),curve(r,a),curve(r,b),curve(l,b)],up,0x97a1a9)
      face(arch,[curve(l,a,-.112),curve(r,a,-.112),curve(r,b,-.112),curve(l,b,-.112)],
          down,i%2?0xa7afb0:0xabb4b5)
      if(i%3===0)bar(detail,curve(l,a,-.147),curve(l,b,-.147),.071,.06,steel)
    }
    for(const [a,b] of snowRuns){
      face(cold,[drift(l,a),drift(r,a),drift(r,b),drift(l,b)],up,frost)
    }
    for(const t of [0,1]){
      const dir=t?back:front,offset=t?.025:-.024
      const outer=(x,rise)=>curve(x,t+offset,rise)
      const end=[archPos(l,t,-.22),archPos(r,t,-.22),curve(r,t,-.02),curve(l,t,-.02)]
      face(arch,end,dir,0x6b7881)
      face(arch,end,t?front:back,0x868e90)
      bar(arch,curve(l,t+offset*.45,-.033),curve(r,t+offset*.45,-.033),.137,.155,eave)
      face(cold,[outer(l,-.03),outer(r,-.03),outer(r,peak(r)),outer(l,peak(l))],dir,greySnow)
      bar(detail,curve(l,t+offset*.68,-.14),curve(r,t+offset*.68,-.14),.058,.061,dark)
    }
  }
  for(const side of [-1,1]){
    const x=.73*side
    bar(arch,archPos(x,0,-.203),archPos(x,1,-.203),.206,.179,steel)
    bar(arch,archPos(side,0,-.042),archPos(side,1,-.042),.193,.13,0x79848b)
    for(const [a,b] of snowRuns){
      face(cold,[curve(side,a,-.032),curve(side,b,-.032),drift(side,b),drift(side,a)],
        [side,0,0],greySnow)
    }
    for(const t of [.018,.341,.664,.982]){
      const [u,y,v]=archPos(x,t,-.2),base=ground(u,v)
      post(arch,u,v,y,.165,.17,steel)
      box(arch,u,base+.079,v,.283,.372,.317,0xa49f95)
      box(detail,u,y-.17,v,.188,.146,.192,0x626c73)
      for(const w of [-1,1])box(detail,u+w*.064,y-.37,v,.035,.44,.182,zinc)
      bar(arch,[u,y-.51,v],archPos(side,t,-.062),.089,.088,zinc)
    }
  }
  for(const t of [0,1]){
    const d=t?1:-1,ot=t+d*.0084
    for(const [rise,c,w] of [[-.22,0x606d76,.161],[-.14,0xb9c3c9,.055]]){
      bar(arch,archPos(-.79,ot,rise),archPos(.79,ot,rise),w,.155,c)
    }
    for(const x of [-.74,-.37,0,.37,.74]){
      bar(arch,archPos(x,ot,-.157),curve(x,ot,-.114),.063,.076,zinc)
    }
    for(const x of [-1,1])for(const p of [0,.37]){
      bar(arch,archPos(x*p,ot,-.161),curve(x*(p+.37),ot,-.129),.067,.084,zinc)
    }
  }
  // 学生サービスセンター側の低い波板。路面は広げず、山側の壁で納める。
  const awning=(x,t)=>{
    const run=x*(11.08-2.18*t)
    return [3.95+run,55.17+.225*run-.064*t,49.83+3.03*t]
  }
  for(const t of [0,1]){
    bar(arch,awning(0,t),awning(1,t),.164,.128,steel)
    for(const x of [.242,.625]){
      const [u,y,v]=awning(x,t)
      post(arch,u,v,y,.125,.146,0x737e82)
      bar(detail,[u,y-.358,v],awning(x-.06,t),.081,.088,steel)
      bar(detail,[u,y-.358,v],awning(x+.06,t),.081,.088,steel)
    }
  }
  face(arch,[awning(0,0),awning(1,0),awning(1,1),awning(0,1)],down,0x8e999d)
  for(let j=0;j<32;j++){
    const p=j/32,q=(j+1)/32
    for(const [a,b,ay,by] of [[p,(p+q)/2,0,.16],[(p+q)/2,q,.16,0]]){
      const v=(x,t,y)=>{const pt=awning(x,t);pt[1]+=y;return pt}
      face(arch,[v(a,0,ay),v(b,0,by),v(b,1,by),v(a,1,ay)],up,zinc)
      face(detail,[v(a,0,ay+.002),v(b,0,by+.002),v(b,0,by-.21),v(a,0,ay-.21)],front,
        ay?0xd0d1ca:0x67727b)
    }
  }
  const snowA=(x,t,dh)=>{const p=awning(x,t);p[1]+=dh;return p}
  face(cold,[snowA(0,-.044,.282),snowA(1,-.044,.282),snowA(1,1,.33),snowA(0,1,.33)],up,frost)
  bar(cold,snowA(0,-.037,.172),snowA(1,-.037,.172),.247,.164,greySnow)
  // 道路に向いた面だけを既存の外壁の上から仕上げる。表玄関と中央館はそのまま。
  const student=k.sites.find(s=>s.model==='studentCenter')
  if(student){
    const at=(u,v)=>heightAt(...offset(student,u,v))
    const foot=Math.max(at(-4.2,27.7),at(2.9,27.7))+.045
    const lower=Math.max(at(-3.8,17),at(-1.15,21.8))+.08
    const roof=Math.max(foot+1.22,lower+2.65)+3.48
    const a=section('本館東・センター北側の連窓',student.x,student.z,student.angle,roof-1.68)
    const cap=Object.assign(section('本館東・センター窓上の積雪',student.x,student.z,student.angle,roof-1.68),winter)
    // 既存の窓の枠をすべて納めて連窓の面を出す。上の帯と壁の境に細い影を残す。
    const panel=(u,v,y,d,w,h,c,l=0)=>box(a,u,y,v,d,h,w,c,0,0,0,l)
    const oldSill=at(0,33.8)-a.base-.04-.955
    const bottom=oldSill-.115,top=-.234
    panel(18.29,-6.78,(bottom+top)*.5,.548,15.58,top-bottom,0xe1e6e9)
    panel(18.574,-6.78,-3.18,.057,15.564,.046,0x7a7c81)
    panel(18.589,-6.78,-3.102,.086,15.59,.105,0xc4cdd2)
    panel(18.594,-6.8,-2.521,.097,15.56,.595,0xb77769)
    panel(18.589,-6.76,-.162,.121,15.82,.192,0x763d3a)
    panel(18.634,-6.8,-.296,.131,15.65,.11,0x6c6564)
    panel(18.578,-6.78,-1.226,.052,15.55,1.756,dark)
    const breaks=[-14.5,-13.4,-12.12,-11.01,-9.98,-8.39,-6.84,-5.84,-4.79,-3.79,-2.16,-.61,.96]
    for(let i=1;i<breaks.length;i++){
      const v=(breaks[i-1]+breaks[i])/2,w=breaks[i]-breaks[i-1]
      const fixed=i>=10
      panel(18.62,v,-1.244,.049,w-.046,1.679,
        fixed?(i%2?0xc8d0d4:0xd2d7d9):[0x36454c,0x65777d,0x3d4b53,0x526268][i%4],fixed?0:57+i*12)
      panel(18.649,breaks[i-1],-1.229,.124,.048,1.765,zinc)
      if([1,4,8,9].includes(i))panel(18.65,v,-1.256,.091,w,.045,zinc)
    }
    for(const y of [-.355,-2.118])panel(18.646,-6.78,y,.151,15.66,.087,eave)
    panel(18.613,-14.562,-1.582,.21,.126,3.065,0x794345)
    for(const [i,z] of [-11.39,-8.49,-5.68].entries()){
      const y=at(18.55,z)-a.base
      panel(18.392,z,(y-3.19)*.5,.4,1.14,-3.18-y,0xc1c6c7)
      panel(18.616,z,-3.761,.078,.91,.81,0x566164,[48,76,146][i])
      panel(18.622,z,-4.228,.166,1.138,.081,0x899092)
      panel(18.608,z,y+.224,.087,1.1,.32,0x995948)
      panel(18.645,z-.338,y+.696,.071,.188,.043,dark)
    }
    for(const z of [-12.39,-6.77]){
      const y=at(18.51,z)-a.base+.83
      panel(18.52,z,y,.411,.79,.578,0xc8c8bd)
      panel(18.73,z,y,.021,.686,.452,0x717677)
      block(a,18.55,z,.46,.813,y-.616,y+.313)
      for(let j=0;j<4;j++)panel(18.761,z,y+.112*j-.162,.04,.703,.028,0xa4a6a5)
      for(const v of [-.24,.24])panel(18.53,z+v,y-.455,.376,.078,.34,steel)
    }
    // 辺を一つ奥へ戻った、濃いれんがの棟。
    panel(15.292,7.21,-1.67,.127,12.62,6.401,0x8a554e,255)
    panel(15.364,7.21,1.349,.124,12.71,.18,0x633b36)
    for(const y of [.352,-1.694,-3.798])for(const v of [6.75,8.45]){
      panel(15.411,v,y,.148,.94,1.182,0xb0aaa1)
      panel(15.5,v,y,.047,.791,1.024,0x465155,69)
      panel(15.532,v,y+.142,.06,.81,.049,0x9c9c93)
      panel(15.483,v,y-.59,.226,1.09,.052,zinc)
    }
    for(const [u,v,y,w] of [[18.431,-6.81,.067,15.79],[15.297,7.199,1.593,12.88]]){
      box(cap,u,y,v,.706,.129,w,frost)
      for(let i=0;i<11;i++)k.ball(cap,u+.272,y+.012,v-w/2+(i+.5)*w/11,.165,.096+.026*Math.sin(i),w/17,greySnow)
    }
  }

  // 灯具にのみ夜間の明かりを付ける。地面や空の明るさは触らない。
  const lamps=group('丸い街灯',{warm:true})
  const roadSnow=group('除雪した歩道の縁',{...winter,cast:false,near:116})
  function lamp(u,v,h){
    const base=ground(u,v),y=base+h
    cyl(lamps,u,base+.136,v,.102,.136,.41,0x51585d,8)
    cyl(lamps,u,base+(h-.136)*.5,v,.048,.076,h-.08,0x293039,9)
    cyl(lamps,u,base+.53,v,.082,.082,.047,0x555961,8)
    cyl(lamps,u,y-.21,v,.138,.067,.114,0x434952,10)
    const st=[[-.165,.113],[-.113,.185],[.021,.233],[.1,.212],[.17,.154],[.201,.081]]
    for(let j=1;j<st.length;j++){
      const [a,r]=st[j-1],[b,q]=st[j]
      cyl(lamps,u,y+(a+b)/2,v,q,r,b-a,0xf2f3e9,10,0,0,0,j===4?239:246)
    }
    cyl(lamps,u,y+.039,v,.238,.238,.022,0xb1b5b6,10)
    cyl(lamps,u,y+.206,v,.03,.089,.028,steel,10)
    k.ball(roadSnow,u,y+.179,v,.166,.069,.177,frost)
    block(lamps,u,v,.151,.151,base-.06,y-.19)
  }
  lamp(-2.92,30.15,4.45)
  lamp(-2.11,67.8,3.73)
  lamp(-2.3,88,3.01)
  lamp(-1.94,109.4,3.04)
  // 右の根元が一段低い斜面にある。写真の縞の上端に合わせ、それぞれ地表から立てる。
  for(const [u,v,top] of [[2.326,5.788,1.852],[-2.087,5.579,2.286]]){
    const b=ground(u,v),step=top/6
    for(let i=0;i<6;i++)cyl(roadSnow,u,b+step*(i+.5),v,.031,.031,step+.001,i%2?0xa8363b:0xf2efde,8)
    cyl(roadSnow,u,b+top,v,.03,.033,.019,0x8a2d34,8)
    k.ball(roadSnow,u,b+.03,v,.256,.197,.288,greySnow)
  }
  // 雪は車道と歩道の両端に限る。横道と交差点では途切れ、屋根の下へ近づくと消える。
  const ramp=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)))
  const ring=(t,a,b,f)=>Math.min(ramp(t,a,a+f),ramp(t,b,b-f))
  const wave=(t,seed)=>.53*Math.cos(t*1.92+seed)+.31*Math.sin(t*3.77+seed*.9)+.16*Math.cos(t*11.32+.4*seed)
  // 隣り合う面を同じ頂点でつなぎ、雪の丸い稜線で光がなだらかに変わるようにする。
  const ridgeInk=[0xbdcfe1,0xcbddeb,0xe5eef8,0xe2edf7,0xd5e5f3].map(c=>new T.Color(c))
  function bank(a,b,step,profile){
    const xyz=[],rgb=[],idx=[]
    const tri=(a,b,c)=>{
      const dx=i=>xyz[i*3]-xyz[a*3], dz=i=>xyz[i*3+2]-xyz[a*3+2]
      if(dz(b)*dx(c)>dx(b)*dz(c))idx.push(a,b,c)
      else idx.push(a,c,b)
    }
    for(let i=0,n=Math.ceil((b-a)/step);i<=n;i++){
      const t=lerp(a,b,i/n)
      const [size,edge,base,toe,across]=profile(t)
      const ridge=(r,y)=>{
        const [x,z]=across(toe+edge*r)
        return [x,ground(x,z)+y*size-(size===0?.115:.034),z]
      }
      const row=[ridge(0,0),ridge(.153+.042*wave(t,base),.624+wave(t,base+4)*.164),
        ridge(.344+.056*wave(t,base+6),1),ridge(.593,.772+.132*wave(t,base-3)),ridge(1,0)]
      for(let j=0;j<row.length;j++){
        const index=xyz.length/3,ink=ridgeInk[j],shade=1+.024*wave(t*.63,j+base)
        xyz.push(...row[j])
        rgb.push(ink.r*shade,ink.g*shade,ink.b*shade)
        if(i&&j){
          tri(index-6,index-5,index)
          tri(index-6,index,index-1)
        }
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    add(roadSnow,geo,null)
  }
  for(const side of [-1,1]){
    bank(3.17,97,.499,t=>{
      const end=Math.max(ring(t,3.17,50,2.5),ring(t,58.8,97,4.5))
      const gap=side<0?1-ring(t,60.23,66.25,1.49):1
      const peak=.275+.14*ring(t,25,48,10)+.09*wave(t*.55,side*4)+.068*wave(t,side*7)
      return [end*gap*peak,1.08+peak,side*7,1.204+.089*wave(t,8*side),
        dist=>[side*dist,t]]
    })
    for(let j=0;j<9;j++){
      const t=5.12+j*1.11+.27*wave(j,side),u=side*(1.224+.07*wave(j*2,side))
      k.ball(roadSnow,u,ground(u,t)-.033,t,.113+.05*wave(t,side),.119+.036*wave(j,.8),.175+.079*wave(t,4),greySnow)
    }
    const road=k.osm.roads[94].pts.map(p=>local(origin,...k.toXZ(...p)))
    bank(-36.5,48.9,.659,t=>{
      const j=road.findIndex(([u])=>u<t),[lx,lz]=road[j-1],[rx,rz]=road[j]
      const center=lerp(lz,rz,(t-lx)/(rx-lx))
      const gap=(1-ring(t,-3.55,3.55,1.75))*(side<0?1-ring(t,28.5,35.3,1.96):1)
      const size=(.31+.071*wave(t,.6+side)+.064*wave(t*.38,side*8))*gap*ring(t,-36.5,48.9,3)
      return [size,1.48,9*side,2.374+.046*wave(t,side),dist=>[t,center+side*dist]]
    })
  }
  // 圧雪がとけて舗装が小さく見える所だけ、路面と同じ地形の三角形で分ける。
  const {x0,z0,nx,nz,dx,dz}=k.terrain
  for(const [u,v,w,l] of [[-.18,4.9,.104,.058],[-.689,5.87,.1,.077],[-.49,8.17,.066,.139],
      [-.395,8.73,.139,.735],[-.214,9.36,.158,.328],[-.125,9.86,.046,.119],[-.11,51.33,.313,.426]]){
    const verts=Array.from({length:17},(_,i)=>{
      const theta=i*Math.PI*2/17,r=.837+.219*Math.sin(i*4.23-v)+.117*Math.cos(i*7.16+v)
      return [u+w*r*(Math.cos(theta)+.294*Math.sin(theta)),v+l*r*Math.sin(theta)]
    })
    for(let i=0;i<verts.length;i++){
      const tri=[[u,v],verts[i],verts[(i+1)%verts.length]].map(([a,b])=>{
        const [x,z]=point(a,b)
        return [(x-x0)/dx,(z-z0)/dz,a,b]
      })
      k.terrainFaces(tri,nx,nz,edge=>{
        if(edge.length>=3)face(roadSnow,edge.map(([,,a,b])=>[a,ground(a,b)+.018,b]),up,i%3?0x757c7e:0x707779)
      })
    }
  }

  // 幹は木立の切れ目を保つ。中央の空きから校舎を見せ、左に白っぽい幹と若木の支えを置く。
  const wood=group('分岐の木立と低木',{mode:'plain'})
  const leaves=group('分岐の葉',{mode:'plain',seasons:['spring','summer','autumn']})
  // 街路樹と同じ葉の輪郭と風の揺れを使う。揺れ幅の計算には標高を含めない。
  const foliage=k.scene.getObjectByName('plane:leaves')?.material
  const leafUV=[]
  leaves.base=ground(0,26)
  const bark=[0x65605a,0x6c6054,0x766961,0x534e4b]
  const palette=[
    [0x96b669,0x96b15d,0xaec071,0x87a25d],
    [0x587a4c,0x6d8b4a,0x49764a,0x658154],
    [0xb99a51,0xc48c49,0xbc7546,0x9f8246]
  ].map(row=>row.map(v=>new T.Color(v)))
  const roots=[],hues=[]
  k.woodland?.forEachTree?.((x,z)=>{
    const [u,v]=local(origin,x,z)
    if(u>-45&&u<56&&v>-18&&v<55)roots.push([u,v])
  })
  let seed=451379
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const jitter=v=>(rand()*2-1)*v
  const vec=(...a)=>new T.Vector3(...a)
  function stem(line,sizes,col,n=4){
    let axis=vec(1,0,0),prev
    for(let i=0;i<line.length;i++){
      const base=line[i],d=line[Math.min(i+1,line.length-1)].clone().sub(line[Math.max(i-1,0)]).normalize()
      if(Math.abs(d.dot(axis))>.93)axis=vec(0,0,1)
      const side=d.clone().cross(axis).normalize()
      axis=side.clone().cross(d).normalize()
      const row=Array.from({length:n},(_,j)=>{
        const phase=j*2*Math.PI/n
        return base.clone().addScaledVector(axis,Math.cos(phase)*sizes[i])
          .addScaledVector(side,Math.sin(phase)*sizes[i])
      })
      if(prev)for(let j=0;j<n;j++){
        const b=(j+1)%n
        const dir=row[j].clone().sub(base).toArray()
        face(wood,[prev[j],prev[b],row[b],row[j]].map(p=>p.toArray()),dir,
          j%3===0&&col<0xa00000?0x625951:col)
      }
      prev=row
    }
    const dir=line.at(-1).clone().sub(line.at(-2)).toArray()
    face(wood,prev.map(p=>p.toArray()),dir,col)
  }
  // 与えられた枝先材を共有する。隣の区間とは別にまとめ、季節の切り替えを同じ関数で受ける。
  const twigs=k.scene.getObjectByName('冬の枝先')?.material
  const tips=[],uv=[],idx=[]
  function spray(start,dir,h,n){
    if(!twigs)return
    const main=dir.clone().normalize()
    for(let j=0;j<n;j++){
      const v=main.clone().add(vec(jitter(.66),.15+jitter(.24),jitter(.66))).normalize()
      const right=v.clone().cross(vec(jitter(1),jitter(1),jitter(1))).normalize()
      const N=h*(1+jitter(.26)),w=N*(.97+jitter(.19)),i=tips.length/3
      const tile=Math.floor(rand()*4)
      for(const y of [.008,.987])for(const x of [.008,.992]){
        const p=start.clone().addScaledVector(v,(y-.03125)*N).addScaledVector(right,(x-.5)*w)
        tips.push(...p.toArray());uv.push((tile%2+x)*.5,((tile>>1)+y)*.5)
      }
      idx.push(i,i+1,i+3,i,i+3,i+2)
    }
  }
  const leaf=(p,w,h,d,i)=>{
    const tint=.96+jitter(.11),ink=palette[1][i]
    if(!foliage?.map){
      k.ball(leaves,p.x,p.y-leaves.base,p.z,.89*w,h,.93*d,ink)
      hues.push([leaves.p.length/3,i,tint])
      return
    }
    // 上下にずらした二つの房を、水平・縦・斜めの面で組む。法線は各房の外へ向ける。
    const spin=.71*p.x+.22*p.z+1.07*p.y
    for(let j=0;j<2;j++){
      const a=spin+Math.PI*j
      const base=vec(.33*w*Math.cos(a),(.39*j-.16)*h,.31*d*Math.sin(a))
      for(let m=0;m<3;m++){
        const phase=a+m*Math.PI/3
        const rotate=new T.Euler(m===2?1.32+.13*Math.cos(a):.32*Math.sin(phase),
          phase,.35*Math.cos(phase*2.6),'YXZ')
        const first=leaves.p.length/3
        for(const y of [-1,1])for(const x of [-1,1]){
          const delta=vec(x*(.87+.08*Math.cos(a)),y*(.927-.06*j),0).applyEuler(rotate)
          delta.multiply(vec(w,h,d))
          const norm=delta.clone().add(base).add(vec(0,.41*h,0)).normalize()
          const pt=p.clone().add(base).add(delta)
          leaves.p.push(pt.x,pt.y-leaves.base,pt.z)
          leaves.n.push(norm.x,norm.y,norm.z)
          leaves.col.push(ink.r,ink.g,ink.b);leaves.light.push(0)
          leafUV.push((x+1)/2,(y+1)/2)
        }
        leaves.idx.push(first,first+1,first+3,first,first+3,first+2)
      }
      hues.push([leaves.p.length/3,i,tint*(j?.99:.81)])
    }
  }
  const row=[
    // 車道から見たときの左の木立。枝越しに本館の窓の始まりが見える。
    [7.9,25.87,12.75,.19,2.84,'fork'],
    [9.72,31.81,14,.253,4.41,'fork'],
    [7.26,45.55,10.8,.172,3.73,'fork'],
    [39.55,10.76,11.83,.157,2.31,'white'],
    [41.16,15.1,10.72,.129,2.1,'white'],
    [43.23,20.32,13.82,.172,2.71,'white'],
    [39.8,22.53,8.47,.125,1.92,'white'],
    [37.71,27.8,9.06,.122,1.82,'white'],
    [-24.96,6.98,16.7,.286,3.85,'spire'],
    [-33.58,8.11,14.63,.23,3.26,'spire'],
    [-32.08,-4.53,7.23,.177,2.79,'fork']
  ]
  for(const [i,[u,v,H,r,w,shape]] of row.entries()){
    const white=shape==='white',narrow=shape==='spire'
    if(roots.some(([x,z])=>Math.hypot(u-x,v-z)<(white?2.27:2.63)))continue
    roots.push([u,v])
    const b=ground(u,v),base=vec(u,b,v),slant=narrow?.22:.71,col=white?0xbab5aa:bark[i%4]
    const treePoint=(height,x=0,z=0)=>base.clone().add(vec(x,height,z))
    const trunk=[treePoint(-.18),treePoint(H*.22,jitter(.133),jitter(.17)),
      treePoint(H*.38,jitter(slant*.46),jitter(slant*.49)),treePoint(H*.58,jitter(slant),jitter(slant)),
      treePoint(H*.8,jitter(slant),jitter(slant)),treePoint(H*.936,jitter(slant),jitter(slant))]
    stem(trunk,[r*1.25,r,r*.74,r*.54,r*.32,.021],col,6)
    block(wood,u,v,r*1.72,r*1.72,b-.1,b+2.22)
    if(white){
      for(let j=0;j<4;j++){
        const y=.47+j*.543
        const p=trunk[0].clone().lerp(trunk[1],(y+.18)/(trunk[1].y-b+.18))
        cyl(wood,p.x,p.y,p.z,r*1.24,r*1.24,.026+rand()*.044,0x756b60,6,.2,.14)
      }
      const hub=treePoint(1.06)
      for(let n=0;n<3;n++){
        const t=i*1.9+n*Math.PI*2/3,x=u+.73*Math.cos(t),z=v+.73*Math.sin(t)
        beam(wood,[x,ground(x,z)-.1,z],hub.toArray(),.064,0x514b43,5,.046)
      }
    }
    const top=trunk.at(-1),count=narrow?13:white?6:10
    spray(top,vec(0,1,0),w*.77,5)
    leaf(top,w*.54,w*.61,w*.57,i%4)
    for(let j=0;j<count;j++){
      const t=(j+.25)/count,angle=i*.54+j*2.4+jitter(.31)
      const a=1+Math.floor(t*4),joint=trunk[a].clone().lerp(trunk[a+1],(t*4)%1)
      const spread=w*(1-.57*t*t+jitter(.128)),lift=H*(narrow?.042+jitter(.039):.337-.235*t+jitter(.046))
      const off=(x,y,turn=0)=>joint.clone().add(vec(spread*x*Math.cos(angle+turn),lift*y,spread*x*Math.sin(angle+turn)))
      const kink=off(.43,.277,.067),tip=off(1,1,jitter(.345))
      stem([joint,kink,tip],[r*(.556-.27*t),r*.237,.015],white?0x84776e:col,4)
      const secondary=off(.94,.736,j%2?.547:-.51)
      stem([kink,secondary],[.033,.009],0x695f55,3)
      spray(kink,secondary.clone().sub(kink),w*.794,narrow?3:2)
      spray(secondary,secondary.clone().sub(kink),w*.697,3)
      spray(tip,tip.clone().sub(kink),w*.865,narrow?3:5)
      const leafBase=tip.clone().lerp(kink,.237)
      leafBase.y+=.31
      const tint=(i+(j%3===0?1:0))%4
      leaf(leafBase,w*.616,w*(narrow?.29:.54),w*.566,tint)
      if(foliage?.map){
        leaf(secondary,w*.38,w*(narrow?.201:.43),w*.423,tint)
      }
    }
  }
  // 二列の株は道沿いで低く、建物に向かって高くなる。生け垣にはせず枝の隙間を残す。
  for(const [u,v] of [[33.79,4.81],[33.68,7.11],[33.74,10.53],[33.81,12.34],
    [33.55,15.25],[35.96,5.2],[35.98,8.44],[35.86,10.96],[35.94,13.42],[35.89,16.07],[35.83,18.51]]){
    const base=vec(u,ground(u,v)-.076,v)
    const h=1.18+.086*v+jitter(.148)
    for(let i=0;i<4;i++){
      const t=i*2.39+jitter(.47)+u,r=.15+i*.152
      const a=base.clone().add(vec(jitter(.088),0,jitter(.088)))
      const b=base.clone().add(vec(Math.sin(t)*r*.56+jitter(.08),h*.439,Math.cos(t)*r*.56+jitter(.08)))
      const c=base.clone().add(vec(Math.sin(t)*r,h*(.91+jitter(.15)),Math.cos(t)*r))
      stem([a,b,c],[.025,.014,.005],0x6b584d,3)
      spray(b,c.clone().sub(b),h*.76,2)
      spray(c,vec(Math.sin(t),1.8,Math.cos(t)),h*.39,i%2?2:1)
      if(i!==1)leaf(b.clone().lerp(c,.55),.57,.448*h,.495,3)
    }
  }
  if(idx.length){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(tips,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere()
    const mesh=new T.Mesh(geo,twigs)
    mesh.name='本館東・冬の細枝'
    mesh.userData.campusScenery=true
    mesh.position.set(origin.x,0,origin.z);mesh.rotation.y=angle
    mesh.updateMatrix();mesh.matrixAutoUpdate=false
    mesh.raycast=()=>{}
    k.scene.add(mesh)
    k.season(s=>{mesh.visible=s==='winter'})
  }
  k.season(s=>{
    const mesh=k.scene.getObjectByName(leaves.name)
    if(!mesh)return
    if(leafUV.length&&!mesh.geometry.attributes.uv){
      mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(leafUV,2))
      mesh.material=foliage
    }
    if(s==='winter')return
    const colors=mesh.geometry.attributes.color
    const row=palette[s==='spring'?0:s==='autumn'?2:1]
    let i=0
    for(const [end,id,tone] of hues){
      const c=row[id]
      while(i<end)colors.setXYZ(i++,c.r*tone,c.g*tone,c.b*tone)
    }
    colors.needsUpdate=true
  })

  setFaces()
}
