// 希望の塔の長辺を基準にする。u はA1から健民館へ、v は車庫へ増える。
// 地図上の頂点と高さだけを使う。
export default function build(k) {
  const {parts,section,offset,local,box,ball,cyl,beam,block,heightAt,THREE:T}=k
  const tower=parts.get(1650),gym=k.sites.find(s=>s.model==='gymHall')
  const angle=37.5*Math.PI/180
  const at=(label,near,seasons)=>{
    const g=section('希望の塔・'+label,tower.fp.cx,tower.fp.cz,angle,tower.base)
    if(near)g.near=near
    if(seasons)g.seasons=seasons
    return g
  }
  const hall=at('上階の格子と連絡部'),yard=at('電柱と案内板',112)
  const depot=at('赤いタイルとシャッター'),lane=at('小屋と平屋の窓')
  const trim=at('軒先と建具の細部',78),wire=at('角の電線',112)
  const caps=at('屋根に残る雪',140,['winter']),winter=at('冬の道具と車両',95,['winter'])
  const banks=at('除雪の端',86,['winter'])
  banks.mode='plain'
  wire.cast=trim.cast=caps.cast=false
  const ground=(u,v)=>heightAt(...offset(hall,u,v))-hall.base
  const ice=0xe7eef2,snow=0xf0f4f6
  const zinc=0x7e898f,metal=0x555e66,silver=0xb8c1c5,iron=0x394249
  const white=0xedece6,plaster=0xd8d8d2,cloud=0xc6cbca,cement=0xa5a6a2
  const glass=0x566d79,sash=0x38434f,red=0xb03831,rust=0x793b37
  const paint=0xd7a435,charcoal=0x35373a,black=0x242d33

  // 同じ区画の複数棟をまとめて描く。棟ごとの原点と回転は外壁の向きにそろえる。
  function frame(u,v,y=0,turn=0){
    const c=Math.cos(turn),s=Math.sin(turn)
    const uv=(x,z)=>[u+c*x+s*z,v-s*x+c*z]
    const xyz=(x,h,z)=>{const [a,b]=uv(x,z);return [a,y+h,b]}
    const beamAt=(g,p,q,...rest)=>beam(g,xyz(...p),xyz(...q),...rest)
    const b=(g,x,h,z,w,l,d,color,yaw=0,pitch=0,roll=0,light=0)=>
      box(g,...xyz(x,h,z),w,l,d,color,yaw+turn,pitch,roll,light)
    const wall=(g,x,z,w,d,lo,hi)=>block(g,...uv(x,z),w,d,y+lo,y+hi,turn)
    const level=(x,z)=>ground(...uv(x,z))-y
    return {u,v,y,turn,uv,xyz,b,wall,beamAt,level}
  }
  // 多少のゆがみがある辺は両端と棟の中央で測り、角の振れが小さい向きに合わせる。
  function house(id,i=0,j=1){
    const p=parts.get(id),points=p.pts.map(q=>local(hall,...q))
    const turn=Math.atan2(points[i][1]-points[j][1],points[j][0]-points[i][0])
    const c=Math.cos(turn),s=Math.sin(turn)
    const xs=points.map(([x,z])=>x*c-z*s),zs=points.map(([x,z])=>x*s+z*c)
    const left=Math.min(...xs),right=Math.max(...xs),north=Math.min(...zs),south=Math.max(...zs)
    const x=(left+right)*.5,z=(north+south)*.5
    return {...frame(x*c+z*s,z*c-x*s,p.base-hall.base,turn),
      w:(right-left)*.5,d:(south-north)*.5,h:p.fp.top-p.base,low:p.low-p.base}
  }
  // 柱の間や軒先など細い物の裏に、輪郭と同じ向きの薄い板を置く。
  function pane(o,g,x,y,z,w,h,light=0,turn=0){
    o.b(g,x,y,z,w,h,.08,sash,turn)
    const front=(dx,depth)=>[x+dx*Math.cos(turn)+depth*Math.sin(turn),z-dx*Math.sin(turn)+depth*Math.cos(turn)]
    const [u,v]=front(0,.049)
    o.b(g,u,y,v,w-.11,h-.11,.027,glass,turn,0,0,light)
    const [a,b]=front(0,.071)
    o.b(trim,a,y,b,.055,h-.04,.031,iron,turn)
  }
  function flat(o,g,tone,edge,over=.12){
    const {w,d,h,low,b}=o
    b(g,0,(h+low-.28)*.5,0,2*w,h-low+.16,2*d,tone)
    b(g,0,h-.081,0,2*w+2*over,.162,2*d+2*over,edge)
    b(g,0,.045,0,w*2+.035,.45,d*2+.035,zinc)
    b(caps,0,h+.076,0,2*w+2*over+.042,.152,2*d+2*over+.042,ice)
    b(caps,0,h+.177,0,2*w+over,.07,2*d+over,snow)
  }
  // 斜面の下は板を重ねず、切妻の三角形をふさぐ。雪は屋根と同じ勾配。
  function gable(o,g,eave,lift,side,edge,roof,over=.17){
    const {w,d,low,b,xyz}=o
    b(g,0,(eave+low-.28)*.5,0,w*2,eave-low+.28,d*2,side)
    const shape=new T.BufferGeometry(),pos=[]
    const roll=Math.atan(lift/w),span=(w+over)/Math.cos(roll)
    for(const k of [-1,1]){
      for(const p of [[-w*k,eave,d*k],[w*k,eave,d*k],[0,eave+lift,d*k]])pos.push(...xyz(...p))
      const x=k*(w+over)*.5,top=eave+lift*.5-lift*over/(2*w)
      b(g,x,top,0,span+.026,.16,2*(d+over),roof,0,0,-k*roll)
      b(g,k*(w+over),eave-lift*over/w-.046,0,.09,.23,2*(d+over)+.045,edge)
      for(const s of [-1,1])b(g,x,top-.049,s*(d+over),span+.065,.202,.1,edge,0,0,-k*roll)
      b(caps,x,top+.157,0,span+.073,.19,2*(d+over)+.095,ice,0,0,-k*roll)
      for(let j=0;j<Math.floor(d*1.65);j++){
        const z=(j+.5)*2*d/Math.floor(d*1.65)-d
        b(caps,k*(w+over),eave+.024-lift*over/w,z,.19,.105+.068*Math.cos(j*7.1),1.34,ice)
      }
    }
    shape.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    shape.computeVertexNormals()
    k.add(g,shape,side,0)
    b(g,0,eave+lift+.06,0,.12,.09,2*(d+over),edge)
  }

  // 既存の塔の面と同じ回転。上二段は深い小窓、頂部は粗い窓枠。
  // 望遠でも同じ形が見えるよう、この部分には距離の制限を付けない。
  const skew=Math.atan2(.605,.796)-angle
  for(let i=0;i<4;i++){
    const a=skew+i*Math.PI*.5,face=frame(0,0,0,a)
    const b=face.b,z=i%2?2.28:2.1,w=i%2?3.01:3.17
    for(const [y,h,count] of [[15.72,2.68,10],[19.05,2.7,10],[22.65,1.62,5]]){
      const high=count===5,rows=high?3:9
      b(hall,0,y,z,w+.14,h+.16,.095,high?0x3f515a:0x30292a)
      b(hall,0,y,z+.059,w,h,.03,high?0x667a83:0x282023,0,0,0,high?104:0)
      for(let j=0;j<=count;j++)b(hall,(j/count-.5)*w,y,z+.095,j===0||j===count?.074:.041,h+.1,.081,high?iron:0x796866)
      for(let j=0;j<=rows;j++)b(hall,0,y+(j/rows-.5)*h,z+.113,w+.038,.047,.068,high?iron:0x867976)
      b(hall,0,y-h/2-.093,z+.04,w+.19,.125,.224,cement)
    }
    if(i%2){
      for(const s of [-1,1])b(hall,s*1.73,18.71,z-.04,.37,10.57,.21,0xc7c6bf)
      for(const y of [17.39,20.68,23.81])b(hall,0,y,z-.04,3.22,y===23.81?.46:.52,.19,plaster)
    }
  }
  const join=house(1674,0,1)
  for(const [lo,hi] of [[3.5,5.44],[8.08,10.5]]){
    const {b,w,d}=join,l=hi-lo,y=(lo+hi)/2
    b(hall,0,y,0,w*2+.05,l,d*2,cloud)
    b(hall,0,lo+.075,0,w*2+.06,.15,d*2+.3,iron)
    b(hall,0,hi-.072,0,w*2+.06,.144,d*2+.24,metal)
    for(const s of [-1,1]){
      b(hall,0,y+.03,(d+.02)*s,w*2,l-.43,.071,lo>5?0x89979f:0xc5ced0)
      for(let j=-2;j<=2;j++)b(hall,j*(w-.09)/2,y,(d+.076)*s,.104,l-.1,.103,metal)
      if(lo>5)b(hall,0,hi-.43,(d+.066)*s,w*2,.05,.052,silver)
    }
    for(let j=-4;j<=4;j++)b(trim,j*.68,lo-.04,0,.09,.1,d*2+.06,metal)
  }
  join.b(caps,0,10.574,0,join.w*2,.144,join.d*2+.22,ice)

  // 駐車場の案内板。掲示の文字や大学のマークを写さない。
  const board=frame(-.96,-5.01,ground(-.96,-5.01),-.12)
  for(const x of [-1.05,1.05]){
    board.b(yard,x,1.09,0,.12,2.61,.135,black)
    board.wall(yard,x,0,.12,.135,-.16,2.4)
  }
  board.b(yard,0,1.69,0,2.14,1.41,.105,iron)
  board.b(yard,0,1.69,-.065,2,1.31,.055,white)
  board.b(yard,-.43,1.69,-.105,1.043,1.22,.034,0x73966e)
  for(const [x,y,w,h] of [[-.37,1.62,.055,1.17],[-.46,1.84,.94,.041],[-.69,1.59,.37,.15],[-.54,1.37,.13,.18],[-.18,1.67,.18,.14],[-.66,2.07,.25,.18]]){
    board.b(trim,x,y,-.128,w,h,.028,0xd1d5bb)
  }
  // 二つの矢印と丸い標識は案内板と同じ場所の目印。図面、文字、ロゴは複製しない。
  for(const [x,y,a] of [[.768,2.114,0],[.768,1.443,-Math.PI*.5]]){
    board.b(trim,x,y,-.117,.269,.269,.041,0x984c50)
    const tick=(u,v,w,h,slope=0)=>board.b(trim,x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a),-.154,w,h,.019,white,0,0,a+slope)
    tick(0,0,.025,.202)
    for(const s of [-1,1])tick(.041*s,.053,.024,.128,s*.741)
  }
  board.b(trim,.516,1.801,-.127,.927,.019,.037,silver)
  board.b(trim,-1.029,2.548,0,.081,.531,.089,metal)
  const disk=board.xyz(-1.034,2.735,-.054)
  cyl(trim,...disk,.255,.255,.078,0x456988,14,board.turn,Math.PI*.5)
  board.b(trim,-1.035,2.733,-.106,.322,.055,.027,white,0,0,.707)
  board.b(trim,-.947,2.773,-.114,.046,.184,.024,white)
  board.b(trim,-1.011,2.841,-.115,.176,.052,.024,white)
  for(const u of [1.55,2.61])board.b(yard,u,.99,0,.053,2.46,.053,plaster)
  board.b(yard,2.08,1.73,0,1.52,.99,.076,white)
  board.wall(yard,1,.02,3.72,.1,.85,2.31)
  board.b(caps,0,2.432,0,2.25,.086,.2,snow)
  // 既存の健民館1に軒下を足し、入口と通り側では窓の形を変える。
  if(gym){
    const o=frame(...local(hall,gym.x,gym.z),gym.base-hall.base,gym.angle-angle),b=o.b
    b(lane,-22.739,1.62,0,.139,4.2,36.3,0x9c9e9c)
    b(lane,-23.53,9.59,0,1.84,12.52,36.45,0xf3f3ef)
    b(lane,-23.53,3.35,0,1.95,.214,36.47,0xd0d6d6)
    b(trim,-24.523,3.301,0,.078,.073,36.47,0x969d9c)
    b(trim,-22.831,.16,0,.079,.339,36.28,0x929998)
    b(lane,-23.57,15.93,0,2.12,.18,36.69,zinc)
    b(caps,-23.54,16.073,0,2.18,.105,36.77,ice)
    for(let j=-3;j<=3;j++){
      const z=j*5.24
      b(lane,-24.48,9.63,z,.095,12.36,.717,0x383e4a)
      b(lane,-23.39,1.425,z,1.27,3.75,.623,0xb0b8b8)
      b(trim,-24.042,1.65,z,.045,3.2,.56,0xb0b2ae)
      o.wall(lane,-23.4,z,1.38,.68,-.37,3.33)
      if(j===3)continue
      b(lane,-24.481,7.975,z+2.615,.083,3.64,4.42,plaster)
      for(let m=0;m<4;m++){
        const dz=z+1.011+m*1.07
        b(lane,-24.537,7.987,dz,.044,3.45,.995,sash)
        b(lane,-24.572,8.56,dz,.037,2.16,.886,m%2?0x8798a0:0x96a5a7,0,0,0,j<-1?188:88)
        b(lane,-24.572,6.89,dz,.037,1.04,.876,(j+m)%3?0x465761:0x2b363c)
      }
    }
    for(let j=-3;j<=2;j++){
      const z=j*5.24+2.616
      b(trim,-24.586,6.166,z,.215,.081,4.454,0xbec4c1)
      b(trim,-24.584,7.426,z,.064,.062,4.287,silver)
    }
    for(let j=0;j<27;j++)b(trim,-24.461,12.77,-17.47+j*1.35,.025,6.05,.018,0xcbceca)
    // 駐車場側の白いひさしと、扉に並ぶ背の高い窓。
    b(lane,7.49,3.083,-19.45,11.72,.45,2.944,0xb1b7bc)
    b(lane,7.49,2.84,-19.61,11.53,.058,2.55,0x878e90)
    b(trim,7.49,3.31,-20.94,11.74,.091,.103,plaster)
    b(caps,7.49,3.41,-19.47,11.8,.206,2.99,snow)
    for(let j=0;j<5;j++){
      const x=5.5+1.86*j
      for(let r=0;r<3;r++){
        const y=5.32+r*4.07
        b(lane,x,y,-18.66,.872,1.9,.055,r===2?0xa5aaa6:glass,0,0,0,r===2?201:78)
        b(trim,x,y+.21,-18.708,.923,.055,.052,silver)
        b(trim,x,y-1.39,-18.601,.869,.655,.041,metal)
      }
    }
    for(let j=0;j<20;j++)b(trim,-21.98+1.29*j,9.63,-18.219,.023,12.25,.03,0xc7cbca)
    for(const x of [-15.67,-1.66])for(let j=0;j<4;j++)b(trim,x,2.86+j*.08,-18.291,2.44,.043,.054,zinc)
    b(lane,5.56,2.51,-18.96,3.52,.32,.138,0xd3b276,0,0,0,225)
  }

  // 左へ向くと街灯の奥の配電盤が現れ、健民館に沿って歩くと手前の小屋に重なる。
  function post(g,x,z,h=1.84,r=.047){
    const y=ground(x,z)
    cyl(g,x,y+h*.5-.06,z,r,r,h+.12,white,8)
    for(let j=0;j<3;j++)cyl(g,x,y+h*(.9-.38*j),z,r+.003,r+.003,h*.196,red,8)
    return y
  }
  function pole(g,x,z,h,r,tone){
    const y=ground(x,z)
    cyl(g,x,y+h/2-.095,z,r*.84,r,h+.19,tone,9)
    block(g,x,z,r*1.81,r*1.81,y-.24,y+h)
    return y
  }
  function lamp(x,z,h){
    const base=pole(yard,x,z,h,.059,iron),y=base+h
    cyl(yard,x,y-.12,z,.15,.073,.18,metal,7)
    ball(yard,x,y+.104,z,.207,.218,.207,0xf6e9c0,1)
    cyl(yard,x,y+.314,z,.048,.075,.083,zinc,7)
    box(trim,x,y-.5,z,.261,.18,.124,black,0,-.21)
    box(trim,x,y-.486,z-.083,.214,.125,.033,silver,0,-.21)
  }
  function curve(g,x0,z0,y0,x1,z1,y1,sag,radius,tone,n=8){
    let q=[x0,y0,z0]
    for(let j=1;j<=n;j++){
      const u=j/n,p=[x0+(x1-x0)*u,y0+(y1-y0)*u-4*u*(1-u)*sag,z0+(z1-z0)*u]
      beam(g,q,p,radius,tone,5)
      q=p
    }
  }
  const py=pole(yard,-10.3,22.54,6.21,.119,0x675d4a)
  for(const h of [1.916,2.109,4.69])cyl(trim,-10.3,py+h,22.54,.122,.122,.041,0x93928b,9)
  lamp(-11.19,24.51,3.965)
  lamp(-12.72,57.5,4.235)
  lamp(-13.14,79.23,4.245)
  for(let i=0;i<2;i++){
    const x=-9.68-i*.24,z=25.12+i*1.85,y=ground(x,z)
    const t=[-10.3,py+5.7-i*.49,22.54]
    const end=t.map((v,j)=>[x,y,z][j]*.63+v*.37)
    beam(yard,[x,y-.15,z],end,.046,0xcf9c3f,7)
    beam(wire,end,t,.011,iron,5)
    cyl(trim,-10.3,t[1],22.54,.119,.119,.064,silver,9)
  }
  const mast=pole(yard,-18.57,84.27,22,.348,0x384047)
  for(let j=0;j<3;j++){
    const a=j*2*Math.PI/3
    box(yard,-18.57+Math.cos(a)*.46,mast+21.28,84.27+Math.sin(a)*.46,.195,1.79,.315,zinc,-a)
  }
  for(let j=1;j<6;j++)cyl(trim,-18.57,mast+j*3.49,84.27,.37,.37,.13,metal,10)
  const power=frame(-14.3,31.05,ground(-14.3,31.05),Math.PI*.5)
  power.b(yard,0,.195,0,6.66,.75,3.18,cement)
  power.b(yard,-.42,1.743,0,4.13,2.433,2.83,0xe2e3d8)
  power.b(yard,-.42,2.974,0,4.34,.22,3.025,white)
  power.wall(yard,0,0,6.67,3.24,-.13,.575)
  power.wall(yard,-.42,0,4.15,2.93,.54,3.084)
  power.b(caps,-.42,3.126,0,4.42,.111,3.18,snow)
  power.b(caps,2.402,.683,0,1.52,.242,3.04,ice)
  for(let j=0;j<5;j++){
    const x=-2.068+.822*j,y=j<=2?2.081:2.345
    power.b(trim,x,1.755,1.44,.791,2.17,.061,0xd6d8d0)
    power.b(yard,x,y,1.484,.538,.44,.056,metal)
    power.b(trim,x,y,1.522,.445,.354,.052,0x33474b)
    power.b(trim,x-.334,1.548,1.531,.053,.16,.033,zinc)
  }
  power.b(trim,-.384,2.048,1.56,.055,.055,.018,0x89dc83)
  // 通行幅を残し、遮断棒は開いた姿にする。歩行の中心線に支柱を置かない。
  const bx=-10.34,bz=19.85,by=ground(bx,bz)
  box(yard,bx,by+.438,bz,.416,1.17,.48,0x505461)
  block(yard,bx,bz,.44,.48,by-.14,by+1.02)
  box(trim,bx,by+.89,bz-.264,.16,.071,.04,0x9d7741)
  const tilt=.53,arm=7.59
  for(let j=0;j<15;j++){
    const x=(j+.5)*arm/15
    box(yard,bx+x*Math.cos(tilt),by+.94+x*Math.sin(tilt),bz,.506,.078,.081,j%2?red:white,0,0,tilt)
  }
  box(yard,bx+3.32,by+2.692,bz,.69,.263,.04,red,0,0,tilt)
  const st=ground(-3.47,bz)
  cyl(yard,-3.47,st+.47,bz,.051,.076,1.12,metal,8)
  cyl(yard,-3.47,st+.94,bz,.081,.081,.245,iron,8)
  block(yard,-3.47,bz,.155,.155,st-.05,st+1.04)

  // もう一つの緑の移動柵は健民館側と混同しないよう、平屋側の道の端へ。
  const fence=frame(-19.81,18.62,ground(-19.81,18.62),Math.PI*.5+.064)
  for(const x of [-1.23,1.23]){
    for(const s of [-1,1])fence.beamAt(winter,[x,-.09,.264*s],[x,.78,0],.037,0x34644e)
    fence.b(winter,x,.186,0,.082,.075,.49,0x487f63)
    fence.wall(winter,x,0,.09,.53,-.02,.76)
  }
  for(const y of [.205,.76])fence.b(winter,0,y,0,2.79,.069,.066,0x444b40)
  fence.b(winter,0,.467,.061,.34,.59,.04,white)
  fence.wall(winter,0,0,2.55,.065,.18,.8)
  const chain=ground(-18.84,20.61)
  cyl(winter,-18.84,chain+.535,20.61,.056,.06,1.24,paint,7)
  curve(winter,-19.81,19.82,fence.y+.68,-18.84,20.61,chain+.842,.179,.021,metal,5)
  // 角の小屋は緑の台と赤い縁が目印。道の反対側に二つの箱が並ぶ。
  const fork=house(1387,0,3)
  // 長手の壁を道路168に向ける。
  flat(fork,lane,0xd8d3be,rust,.245)
  for(let j=0;j<2;j++){
    const z=j*1.39-.69
    fork.b(lane,fork.w+.163,1.78,z,.27,.863,.772,0xbab7a6)
    for(const n of [-1,1])fork.beamAt(trim,[fork.w+.244,.28,z+n*.19],[fork.w+.244,1.36,z+n*.19],.021,metal)
  }
  const bins=frame(-14.53,55.08,ground(-14.53,55.08))
  for(const x of [-.49,.49]){
    bins.b(yard,x,1.01,0,.96,2.15,.83,zinc)
    bins.b(yard,x,1.18,-.425,.841,1.22,.03,silver)
    bins.b(trim,x,1.36,-.447,.575,.54,.035,white)
    bins.b(trim,x,.29,-.457,.488,.317,.041,metal)
    bins.b(trim,x,.311,-.482,.405,.229,.023,zinc)
  }
  bins.b(yard,0,2.084,0,2.066,.168,.951,white)
  bins.b(caps,0,2.218,0,2.076,.128,1.037,snow)
  bins.wall(yard,0,0,1.925,.83,-.13,2.16)
  // 物置の向こうに並ぶ青と緑の丸いふた。ふたの裏や掲示の文字は省く。
  for(const [i,tone] of [0x8daca0,0x487683].entries()){
    const u=-23.72-i*2.12,v=57.62
    const bin=frame(u,v,ground(u,v),-.31)
    bin.b(lane,0,.835,0,2.005,1.87,1.63,tone)
    bin.b(lane,0,1.753,0,2.06,.082,1.697,iron)
    for(let j=-2;j<=2;j++){
      const x=j*.406
      bin.b(lane,x,2.133-.38*x*x,0,.484,.165,1.732,tone,0,0,-x*.699)
      bin.b(caps,x,2.236-.38*x*x,0,.503,.129,1.787,snow,0,0,-x*.699)
    }
    bin.b(lane,0,1.864,0,1.58,.312,1.612,tone)
    bin.b(trim,0,1.243,-.84,.463,.254,.03,plaster)
    bin.wall(lane,0,0,2.02,1.621,-.109,2.176)
  }
  const cx=-11.18,cz=47.16,cy=post(winter,cx,cz,2.02,.027)
  for(const h of [.53,1.101,1.729])cyl(winter,cx,cy+h,cz,.032,.032,.068,0x418b5d,7)
  cyl(winter,cx,cy+.21,cz,.054,.139,.53,0x347459,9)
  cyl(winter,cx,cy+.209,cz,.095,.11,.08,silver,9)
  cyl(winter,cx,cy+.342,cz,.072,.083,.051,silver,9)

  // 正面の四つのシャッターは地図の二つの小屋の輪郭を保ち、軒の下をつなぐ。
  const sheds=[house(1379,1,0),house(1410,0,1)]
  function roller(o,x,z,w,h,y=.065){
    const {b}=o
    b(depot,x,y+h*.5,z,w,h,.102,0x5d4141)
    b(depot,x,y+h*.5,z+.052,w-.204,h-.137,.048,0xb3b9bb)
    b(depot,x,y+.101,z+.11,w-.175,.108,.052,metal)
    const lines=Math.round(h/(w>3 ? .094 : .12))
    for(let j=1;j<lines;j++)b(trim,x,y+.039+j*(h-.062)/lines,z+.092,w-.22,.021,.025,j%2?0x8f8e89:0x989995)
    b(trim,x,y+h-.112,z+.118,w-.18,.07,.078,metal)
    b(trim,x,y+.58,z+.132,.152,.084,.032,iron)
  }
  for(const [j,o] of sheds.entries()){
    const {w,d,h,b}=o,n=j?1:3
    flat(o,depot,cloud,0x604344,.07)
    for(let i=0;i<n;i++)roller(o,((i+.5)*2/n-1)*w,d+.055,2*w/n-.031,h-.594)
    for(let i=0;i<Math.ceil(w*8);i++)b(trim,-w+.113+i*.25,h-.299,d+.056,.031,.295,.037,zinc)
    for(let i=0;i<Math.ceil(d*9);i++)b(trim,w+.013,h*.48,-d+.115+i*.218,.028,h*.92,.019,0xb5bbbc)
    b(depot,w-.032,h*.47,d+.031,.069,h*.931,.081,metal)
    b(caps,0,h+.051,d+.15,w*2+.179,.249,.235,ice)
  }
  const link=frame(-23.77,40.798,ground(-23.77,40.798),-.055)
  link.b(depot,0,1.5,0,1.379,3.58,5.4,cloud)
  link.b(depot,-.29,1.58,2.76,.44,3.33,.208,0x5d4747)
  link.b(depot,.157,3.341,0,1.73,.112,5.47,metal)
  link.b(caps,.28,3.47,0,1.35,.188,5.49,ice)
  link.wall(depot,0,0,.93,5.162,-.19,3.34)

  // 赤いタイルを短い帯で描き、近いときだけ目地を見せる。
  const tile=house(688,1,0)
  const tw=tile.w,td=tile.d,eave=tile.h,lift=parts.get(688).fp.gable?.rise??.88
  gable(tile,depot,eave,lift,0x713c39,0x893e3c,0x615c5c,.313)
  for(const s of [-1,1]){
    const side=frame(...tile.uv(s*tw,0),tile.y,tile.turn+s*Math.PI/2)
    const end=frame(...tile.uv(0,s*td),tile.y,tile.turn+(s===1?0:Math.PI))
    for(const [o,w,n] of [[side,td,4],[end,tw,3]]){
      const {b}=o
      for(const y of [.26,3.39,6.81])b(depot,0,y,0,w*2+.111,y===3.39?.4:.41,.159,0x949799)
      for(const y of [1.98,5.24]){
        for(let j=0;j<9;j++)b(trim,0,y-1.36+j*.322,.016,w*2,.019,.027,0x9c8780)
        const count=Math.floor(w*3.92)
        for(let j=0;j<count;j++)b(trim,((j+.5)/count*2-1)*w,y-.17,.012,.017,2.62,.022,0x978580)
      }
      for(let j=0;j<=n;j++){
        const x=(2*j/n-1)*(w-.157)
        b(depot,x,3.44,.043,.243,6.777,.172,0x909292)
        if(j===n||o===end)continue
        const u=x+(w-.157)/n
        pane(o,depot,u,5.31,.088,1.726,1.15,50+j*22)
        if(s===-1)pane(o,depot,u,2.019,.089,1.726,1.323,42+j*32)
        b(trim,u,5.951,.176,1.833,.067,.26,metal)
      }
    }
    // 前面の高窓のない妻壁に、コンクリートのまぐさを残す。
    tile.b(depot,0,6.97,s*(td+.059),tw*2,.315,.172,0xabafae)
    for(let j=0;j<13;j++){
      const z=(2*(j+.5)/13-1)*td
      const size=.125+Math.abs(Math.cos(5.64*j+s))*.229
      tile.beamAt(caps,[s*(tw+.31),6.94,z],[s*(tw+.31),6.94-size,z+.02],.029,ice,5,.005)
    }
  }
  // 丸屋根の車庫。灰緑の妻と赤茶の枠が角から先に見える。
  const arch=house(691,0,3)
  {
    const {b,w,d,h}=arch
    const top=h-.974
    b(depot,0,top*.5-.12,0,2*w,top+.24,2*d,0xadc2b7)
    roller(arch,0,d+.049,2*w+.022,top-.035)
    b(trim,0,top+.039,d+.12,w*2+.042,.048,.047,0x6a4a48)
    for(const s of [-1,1]){
      b(trim,s*.552,top*.397,d+.173,.141,.048,.025,0x8d877d)
      b(trim,s*.841,top*.672,d+.167,.118,.039,.029,0x8c918f)
    }
    b(trim,-w+.099,h-.222,d+.152,.193,.085,.219,iron,0,-.197)
    b(trim,-w+.117,h-.246,d+.239,.133,.054,.071,silver,0,-.197)
    const n=13
    for(let j=0;j<n;j++){
      const x=((j+.5)/n*2-1)*w,y=h+.067-.292*(x/w)**2
      const step=2*w/n,slant=-Math.atan(.584*x/w**2)
      b(depot,x,(y+top)*.5-.035,0,step+.003,y-top+.059,d*2+.022,0xa8bbb1)
      b(depot,x,y,0,(step+.021)/Math.cos(slant),.081,d*2+.161,rust,0,0,slant)
      b(caps,x,y+.117,0,(step+.024)/Math.cos(slant),.177,d*2+.217,ice,0,0,slant)
      b(trim,x,top+(y-top)*.5,d+.033,.03,y-top,.037,0x8ba396)
      if(j>0)b(trim,x-step*.5,top+(y-top)*.481,d+.031,.021,(y-top)*.955,.035,0x96ab9f)
    }
    for(const s of [-1,1])b(depot,s*w,top*.5,d+.049,.099,top+.09,.18,0x7c423f)
  }
  const small=frame(-31.53,40.908,ground(-31.53,40.908),-.065)
  small.b(depot,0,1.185,0,2.428,2.742,5.63,0xd2d3c9)
  small.b(depot,0,2.606,0,2.56,.164,5.88,rust,0,0,.142)
  small.b(caps,0,2.739,0,2.603,.145,5.93,ice,0,0,.142)
  small.wall(depot,0,0,2.404,5.58,-.15,2.62)
  for(let i=0;i<13;i++)small.b(trim,1.222,1.278,-2.65+i*.429,.029,2.498,.035,0xb9b9ae)
  small.b(depot,0,1.175,2.853,1.628,2.275,.095,0x654f49)
  small.b(depot,0,1.098,2.924,1.483,2.184,.059,0xaba59a)

  // A1側の平屋。屋根の上端とひさしの下を地図の既存の高さに収める。
  const low=house(1383,1,2),joint=house(1335,2,1)
  flat(joint,lane,plaster,metal)
  {
    const {b,w,d,h}=low
    const eq={...frame(low.u,low.v,low.y,low.turn+Math.PI/2),w:d,d:w,low:low.low}
    gable(eq,lane,h-.245,.325,0xd8d6cc,0x3d5358,0x526668,.257)
    for(const [x,length] of [[-4.165,1.295],[-1.95,1.524],[1.72,4.39]]){
      pane(low,lane,x,2.005,d+.061,length,1.17,22)
      const nn=length>2?3:1
      for(let j=0;j<nn;j++)b(winter,x+length*((j+.5)/nn-.5),1.951,d+.164,length/nn-.022,.895,.064,white)
      for(const s of [-1,1])b(trim,x+s*length/2,2.009,d+.179,.054,1.336,.035,metal)
    }
    for(const z of [-1.646,.513])pane(low,lane,w+.059,2.044,z,1.369,1.192,24,Math.PI/2)
    b(lane,w+.29,1.383,d-1.266,.479,1.337,.74,0x64716e)
    b(lane,w+.26,1.565,d-2.338,.263,1.153,.516,0x857261)
    b(trim,w+.347,2.156,d-2.338,.428,.082,.575,metal)
    b(trim,w+.204,2.881,.935,.442,.077,.114,metal)
    b(trim,w+.391,2.894,.935,.11,.196,.582,zinc)
    b(lane,w+.35,1.112,d+.109,.599,1.049,.626,0x2d6072)
    b(lane,w+.35,1.669,d+.1,.639,.091,.694,zinc)
    b(caps,w+.35,1.767,d+.103,.642,.113,.709,snow)
    low.wall(lane,w+.34,d+.1,.639,.701,.534,1.72)
    for(const x of [-3,-.78,3.88]){
      b(trim,x,2.741,d+.098,.228,.152,.212,zinc)
      b(trim,x,2.686,d+.17,.146,.105,.112,0xdedcc8)
    }
    for(let j=0;j<17;j++){
      const x=((j+.5)/17*2-1)*w
      const len=.157+.067*Math.sin(j*7.63)
      b(caps,x,h-.28,d+.276,.788,len,.16,ice,0,.037,.065*Math.sin(j))
    }
  }
  const tankHut=house(1404,0,1),shed=house(1408,0,1)
  flat(tankHut,lane,0x8d8e84,0x8b3737,.25)
  flat(shed,lane,cloud,0x818e98,.1)
  {
    const {b,w,d}=tankHut
    b(lane,w+.079,1.57,0,.122,2.204,1.108,metal)
    b(lane,w+.15,1.566,0,.059,2.068,.972,silver)
    b(trim,w+.194,1.541,0,.037,.053,1.07,zinc)
    b(trim,w+.223,1.359,.352,.05,.065,.149,iron)
    b(lane,-.49,.103,.06,5.303,.961,4.079,cement)
    b(caps,-.467,.655,.071,5.431,.172,4.204,ice)
    tankHut.wall(lane,-.487,.061,5.27,4.056,-.224,.583)
    // 車庫に面した側には横置きの青いタンクと台が見える。
    const z=d+2.121
    tankHut.beamAt(lane,[-.51,1.154,z],[.941,1.154,z],.567,0x477481,13)
    for(const x of [-.433,.834]){
      tankHut.beamAt(trim,[x,1.154,z],[x+.05,1.154,z],.585,metal,13)
      for(const s of [-1,1])b(lane,x,.344,z+s*.334,.09,1.044,.089,metal)
    }
    b(caps,.215,1.714,z,1.527,.122,.622,snow)
    tankHut.wall(lane,.215,z,1.521,1.17,-.12,1.736)
  }
  const back=house(692,1,0)
  gable(back,lane,back.h,parts.get(692).fp.gable?.rise??.822,plaster,0x697683,zinc)
  pane(back,lane,-.81,1.828,-back.d-.064,1.342,.86,23,Math.PI)
  back.b(trim,-.82,2.45,-back.d-.179,.694,.452,.227,0xb6bbbc)
  for(let j=0;j<6;j++)back.b(trim,0,.522+.529*j,-back.d-.025,back.w*2,.021,.043,0xbcc1be)
  // 手前の車庫を曲がると、奥に二つの白い作業棟と、かぎ形に折れた階段の囲いが重なる。
  // 階段は見えている面だけを作る。背面と屋根の高さは地図の外形を保つ。
  for(const id of [689,690]){
    const south=id===689,shop=south?house(id,1,0):house(id,2,3)
    flat(shop,lane,0xc6cccd,0x526063,0)
    const side=frame(...shop.uv(shop.w,0),shop.y,shop.turn+Math.PI*.5)
    const {b}=side,dx=shop.d/2
    b(lane,0,3.106,.078,shop.d*2,.093,.127,metal)
    b(lane,0,6.82,.091,shop.d*2-.015,.13,.166,iron)
    for(let i=0;i<4;i++){
      const x=(i-1.5)*dx
      if(!south || i>0){
        const r=south?1.613:dx-.195
        pane(side,lane,x,5.1,.115,r,south?.94:1.317,42+i*6)
      }
      if(south&&i===2){
        b(lane,x,1.23,.118,1.715,2.51,.17,0x9b9e9f)
        b(lane,x,2.669,.282,1.88,.155,.671,metal)
        b(caps,x,2.803,.293,1.904,.135,.69,snow)
      }else{
        for(const s of [-1,1])side.beamAt(trim,[x+s*(dx*.5-.088),.24,.058],[x-s*(dx*.5-.088),south?6.595:4.27,.058],.024,metal,4)
      }
      b(lane,x-dx*.5,3.459,.061,.097,6.807,.105,iron)
    }
    b(lane,shop.d-.046,3.455,.064,.103,6.844,.113,metal)
    const a=south?-5.539:-2.18
    b(lane,a,4.317,.303,2.49,2.026,.804,cloud)
    b(lane,a,5.369,.306,2.618,.145,.931,metal)
    b(caps,a,5.513,.319,2.645,.171,.969,ice)
    b(lane,a+3.071,2.852,.302,5.32,1.659,.787,plaster,0,0,-.709)
    b(lane,a+3.574,3.536,.327,5.309,.128,.934,metal,0,0,-.709)
    b(caps,a+3.669,3.641,.335,5.361,.162,.979,ice,0,0,-.709)
    b(lane,a+5.249,.895,.322,.63,1.935,.839,cloud)
    side.wall(lane,a+2.124,.3,6.84,.816,-.149,5.47)
  }
  // 除雪で積んだ雪から紅白の棒が出ている。角の一本が高く、留め具から二本のひもが伸びる。
  const pins=[[-38.04,36.65,2.086],[-38.25,31.155,2.257],[-38.22,25.496,2.41],[-36.18,21.94,2.638]]
  let prev
  for(const [x,z,h] of pins){
    const y=post(winter,x,z,h,.049),tie=y+h-.357
    for(const k of [-1,1])cyl(winter,x,tie+k*.038,z,.058,.058,.033,0xa8956d,7)
    if(prev)curve(winter,...prev,x,z,tie,.282,.012,0xa08a61,6)
    prev=[x,z,tie]
  }
  curve(winter,...prev,-35.18,24.11,ground(-35.18,24.11)+1.875,.535,.011,0x786b50,6)
  const poleY=pole(yard,-38.69,8.095,8.26,.153,0x64574d)
  for(let j=0;j<3;j++){
    box(trim,-38.69,poleY+5.61+j*.621,8.095,.244,.106,1.331,metal)
    for(const s of [-1,1])cyl(trim,-38.69,poleY+5.736+j*.621,8.095+s*.56,.079,.076,.238,zinc,7)
  }
  for(let j=0;j<3;j++){
    const y=poleY+5.77+j*.621
    curve(wire,-38.69,8.45,y,-10.3,22.54,py+5.131+j*.452,.851+j*.113,.026+j*.009,black,9)
    curve(wire,-38.69,8.45,y,-44.35,16.26,low.y+2.873,.832-.102*j,.023,iron,7)
  }
  curve(wire,-38.69,8.45,poleY+7.494,-35.03,24.116,tile.y+6.825,.46,.017,iron)
  const thin=pole(yard,-52.191,22.61,5.289,.059,iron)
  for(const j of [0,1])curve(wire,-52.191,22.61,thin+4.905-j*.18,-38.69,8.45,poleY+5.777+j*.621,.956,.016,iron,8)

  // この日の白い荷台と黄色い除雪車は、車番・ロゴを省き冬だけ置く。
  function wheel(o,x,z,r,w,large){
    const sign=Math.sign(x),p=o.level(x,z)+r-.035
    const axle=(x0,x1,size,color,n=12)=>o.beamAt(winter,[x0,p,z],[x1,p,z],size,color,n)
    axle(x-w/2,x+w/2,r,0x26292a)
    axle(x+sign*w*.48,x+sign*w*.54,r*.609,large?0xda9c27:zinc)
    axle(x+sign*w*.53,x+sign*w*.618,r*.287,large?0xa46b17:iron,8)
    if(large)for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      o.b(winter,x,p+r*Math.cos(a),z+r*Math.sin(a),w+.02,.053,r*.317,0x323637,0,a)
    }
  }
  const van=frame(-28.57,40.992,ground(-28.57,40.992),.029)
  {
    const {b}=van
    b(winter,0,.516,0,1.65,.372,4.662,black)
    for(const s of [-1,1]){
      for(const z of [-1.273,1.506])wheel(van,s*.815,z,.36,.258,false)
      b(winter,s*.858,.962,-.84,.094,.43,2.976,silver)
      b(winter,s*.858,1.136,-.825,.116,.055,2.99,iron)
    }
    b(winter,0,.764,-.841,1.772,.135,2.962,zinc)
    b(winter,0,.862,-.851,1.619,.168,2.791,ice)
    b(winter,0,1.105,1.522,1.812,.839,1.576,white)
    b(winter,0,1.91,1.426,1.793,.946,1.392,white)
    b(winter,0,1.883,2.231,1.663,.834,.097,0x43545b,0,-.195)
    b(winter,0,2.37,1.388,1.815,.119,1.532,plaster)
    b(winter,0,2.464,1.386,1.831,.132,1.522,snow)
    b(winter,0,.587,2.329,1.781,.226,.163,iron)
    b(winter,0,.916,2.312,.988,.279,.062,metal)
    for(const h of [.874,.969])b(winter,0,h,2.352,.865,.038,.025,iron)
    for(const x of [-.377,.426])van.beamAt(winter,[x-.203,1.489,2.369],[x+.319,1.594,2.349],.018,black,5)
    for(const s of [-1,1]){
      b(winter,s*.902,1.897,1.472,.042,.749,1.072,0x495f66)
      b(winter,s*.716,.945,2.339,.36,.25,.083,0xe7e2ca)
      b(winter,s*1.064,1.846,2.346,.152,.295,.118,black)
      van.beamAt(winter,[s*1.064,1.946,2.346],[s*.782,2.223,2.188],.026,black)
    }
    van.wall(winter,0,0,1.864,4.73,-.123,2.494)
  }
  const snowplow=frame(-38.063,40.53,ground(-38.063,40.53),-.05)
  {
    const {b,beamAt}=snowplow,yellow=0xe5a22b
    b(winter,0,.723,.014,1.581,.692,3.819,0x3d4448)
    b(winter,0,.945,1.725,1.778,.706,1.14,iron)
    b(winter,0,1.526,1.653,1.663,.642,1.25,yellow)
    b(winter,0,1.88,1.541,1.453,.115,1.081,paint,0,.142)
    for(let j=0;j<4;j++){
      b(winter,0,1.323+j*.126,2.294,1.064,.072,.055,charcoal)
    }
    // 透明面を使わず、鋼の枠と青みのある濃い窓で運転室の奥行きを出す。
    b(winter,0,1.844,.441,1.363,1.707,1.407,0x425960)
    b(winter,0,2.737,.398,1.509,.172,1.719,black)
    b(winter,0,2.847,.394,1.533,.108,1.623,ice)
    for(const s of [-1,1]){
      for(const z of [-.303,1.165])b(winter,s*.697,1.9,z,.099,1.677,.093,black)
      b(winter,s*.704,1.425,.431,.103,.151,1.479,black)
      b(winter,s*.623,1.021,2.315,.247,.174,.066,red)
      b(winter,s*.623,.863,2.316,.247,.085,.065,0x8c403b)
      b(winter,s*.486,2.627,1.271,.226,.135,.094,0xcad3ce)
      beamAt(winter,[s*.672,2.396,.796],[s*.908,2.384,.734],.024,black,5)
      b(winter,s*.918,2.287,.744,.103,.273,.137,black)
      b(winter,s*.514,2.574,-.45,.173,.112,.074,white)
      b(winter,s*.72,1.567,-.384,.125,.115,.135,0xd77623)
      for(const z of [-1.142,1.263]){
        wheel(snowplow,s*.787,z,.51,.37,true)
        b(winter,s*.786,1.184,z,.444,.112,1.237,0x393d3c)
      }
      beamAt(winter,[s*.473,1.274,-.373],[s*.531,.625,-2.069],.121,yellow,7)
      beamAt(winter,[s*.531,.625,-2.069],[s*.531,.421,-2.481],.119,yellow)
      beamAt(winter,[s*.48,.661,-.533],[s*.517,.826,-1.472],.051,metal)
      b(winter,s*.989,.424,-2.678,.1,.822,.992,yellow)
      b(winter,s*.989,.793,-2.514,.104,.33,.791,yellow,0,-.372)
    }
    b(winter,0,.127,-2.856,2.047,.151,.944,yellow)
    b(winter,0,.547,-2.463,2.031,.869,.152,yellow,0,-.494)
    b(winter,0,.074,-3.334,2.123,.132,.169,zinc)
    snowplow.wall(winter,0,.13,1.973,4.294,-.116,2.903)
    snowplow.wall(winter,0,-2.727,2.045,1.244,-.116,.984)
  }

  // 除雪した路肩の断面。出入口では雪を切り、地面と重なる両端は埋める。
  const pos=[],col=[],idx=[]
  function vertex(u,v,y,color,tone){
    const i=pos.length/3
    pos.push(u,ground(u,v)+y,v)
    col.push(tone*color.r,tone*color.g,tone*color.b)
    return i
  }
  function tri(a,b,c){
    const area=(pos[3*b+2]-pos[3*a+2])*(pos[3*c]-pos[3*a])-(pos[3*b]-pos[3*a])*(pos[3*c+2]-pos[3*a+2])
    if(Math.abs(area)>1e-8)idx.push(a,area>0?b:c,area>0?c:b)
  }
  function berm(ax,az,bx,bz,w,h){
    const len=Math.hypot(bx-ax,bz-az),steps=Math.ceil(len/.74)
    const nu=-(bz-az)/len,nv=(bx-ax)/len
    const iceHue=new T.Color(ice)
    let prev
    for(let i=0;i<=steps;i++){
      const f=i/steps,x=ax+(bx-ax)*f,z=az+(bz-az)*f,p=i+ax*11.73
      const amp=Math.min(1,i/2,(steps-i)/2)
      const crest=h*amp*(1+.154*Math.sin(p*1.66)+.115*Math.sin(p*.81)+.077*Math.cos(p*8.29))
      const w1=w*(.941+.118*Math.cos(4.58*p)),bias=w*.1*Math.sin(p*2.07)
      const row=[[-1,0],[-.45,.65],[-.112,.966],[.29,.872],[.786,.233],[1,0]].map(([t,r])=>{
        const d=t*w1+bias,y=crest*r*(1+.102*Math.sin(p*4.53+t*9.54))+(r&&amp?.011:-.066)
        return vertex(x+nu*d,z+nv*d,y,iceHue,.811+.139*r+.046*Math.sin(6.729*p+t*3.4))
      })
      if(prev)for(let j=1;j<row.length;j++){
        tri(row[j-1],row[j],prev[j]);tri(row[j-1],prev[j],prev[j-1])
      }
      prev=row
    }
  }
  for(const args of [
    [-2.5,-4.67,2.34,-4.78,.82,.295],
    [-10.72,26.21,-11.82,46.87,1.02,.592],[-3.89,30.56,-4.295,49.76,.426,.193],
    [-16.48,44.294,-26.21,44.74,.756,.429],[-30.72,44.984,-35.294,45.06,.569,.319],
    [-38.06,37.96,-37.92,25.275,.726,.481],[-38.041,26.27,-36.01,21.095,.686,.407],[-45.14,35.01,-44.28,24.52,.668,.496],
    [-42.97,17.18,-40.91,14.88,.78,.46],[-39.55,13.3,-27.93,14.92,.569,.397],
    [-45.74,19.078,-55.93,19.013,.343,.29],[-52.25,21.84,-60.1,21.952,.504,.294]
  ])berm(...args)

  // 道路の範囲内に、雪の薄いところだけを落とす。敷地や土の道へは延長しない。
  const {terrainFaces,terrain:{x0,z0,dx,dz,nx,nz}}=k
  // 既存の舗装には手前へ引く描画設定がある。足元だけで雪の切れ目が分かる厚みを確保する。
  const packed=new T.Color(0xd4dfe6)
  for(const [x,z,w,d,rot] of [
    [-6.35,24.761,.295,2.225,.135],[-6.86,27.41,.214,.651,.022],
    [-7.81,31.719,.273,1.336,.032],[-5.96,34.851,.276,1.147,.087],
    [-7.067,40.474,.194,.789,-.023],[-8.613,42.77,.228,.728,.077],
    [-13.563,50.555,.25,.898,1.529],[-16.761,50.118,.289,.894,1.555],
    [-19.226,50.088,.38,1.016,1.543],[-25.824,50.26,.278,.779,1.617],
    [-20.871,49.456,.191,.723,1.612],[-17.62,49.384,.151,.462,1.597],
    [-26.692,51.327,.248,.542,1.581],[-43.291,20.56,.134,.597,1.363]
  ]){
    // 車輪が通った筋の中央だけ雪が薄い。幅を変えながら両端を周りの圧雪になじませる。
    const plane=frame(x,z,0,rot),steps=Math.max(5,Math.ceil(d*6))
    let prev
    for(let j=0;j<=steps;j++){
      const t=j/steps,phase=x*3.1+j*1.87
      const fade=Math.sin(Math.PI*t)
      const width=w*(.17+fade*(.47+.23*Math.sin(phase)))
      const row=[-1,0,1].map(side=>{
        const [u,v]=plane.uv(side*width+.12*w*Math.cos(phase),d*(2*t-1))
        const [X,Z]=offset(hall,u,v)
        return [(X-x0)/dx,(Z-z0)/dz,u,v]
      })
      if(prev)for(let i=0;i<2;i++){
        terrainFaces([prev[i],prev[i+1],row[i+1],row[i]],nx,nz,poly=>{
          if(poly.length<3)return
          const input=poly.map(([,,u,v])=>{
            const across=((u-x)*Math.cos(rot)-(v-z)*Math.sin(rot))/w
            const along=((u-x)*Math.sin(rot)+(v-z)*Math.cos(rot))/d
            const wear=Math.max(0,1-Math.abs(across)*2.75)*(1-along*along)
            return vertex(u,v,.029,packed,.88-wear*(.34+.21*Math.cos(u*12.7+v*9.4)))
          })
          for(let p=2;p<input.length;p++)tri(input[0],input[p-1],input[p])
        })
      }
      prev=row
    }
  }
  const snowGeo=new T.BufferGeometry()
  snowGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  snowGeo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  snowGeo.setIndex(idx)
  snowGeo.computeVertexNormals()
  k.add(banks,snowGeo,null,0)
}
