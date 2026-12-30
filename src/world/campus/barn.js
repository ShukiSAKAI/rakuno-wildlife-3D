// 低い実習棟と案内所。建物の各辺と道路に対して位置を決め、測位点は使わない。
export default function build(k) {
  const {THREE:T, section, parts, box, ball, cyl, beam, block, add, local, offset, heightAt} = k
  const PI=Math.PI, sin=Math.sin, cos=Math.cos
  const zinc=0x8c9090, sill=0xc9c8c0, slate=0x554d48, fascia=0x625954
  const cream=0xeee9d4, pearl=0xedece2, steel=0xa8a79f, snowTone=0xe2ecf5
  const brick=0xc39582, earth=0xb58a6b, russet=0xa75b48, baseWall=0x79655a
  const glass=0x717c81, smoked=0x464848, fir=0x366a4b, green=0x397857
  let seed=13171234
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function place(id,title) {
    const {pts,fp,base,h,low}=parts.get(id)
    const [[x,z],[x1,z1],[x2,z2]]=pts
    const a=Math.atan2(z-z1,x1-x)
    const g=section(title,fp.cx,fp.cz,a,base)
    const close=section(title+'・窓枠と金物',g.x,g.z,a,base)
    close.near=id===1374?47:82
    close.cast=false
    return {g,close,w:Math.hypot(x1-x,z1-z),d:Math.hypot(x2-x1,z2-z1),h,b:low-base-.26}
  }
  function layer(g,name,near,season) {
    const r=section('Bゲート・'+name,g.x,g.z,g.angle,g.base)
    if(near) r.near=near
    if(season) r.seasons=season
    r.mode='plain'
    return r
  }
  const low=(g,x,z)=>heightAt(...offset(g,x,z))-g.base
  // 面を一度に結合する。折板の縦目地や小さなガラスのために見えない裏面を作らない。
  const batches=new Map()
  function quad(g,a,b,c,d,ink,l=0) {
    if(!batches.has(g)) batches.set(g,{p:[],col:[],light:[],idx:[]})
    const {p,col,light,idx}=batches.get(g), n=p.length/3, color=new T.Color(ink)
    for(const pt of d?[a,b,c,d]:[a,b,c]) {p.push(...pt); col.push(color.r,color.g,color.b); light.push(l)}
    idx.push(n,n+1,n+2)
    if(d) idx.push(n,n+2,n+3)
  }
  function finish() {
    for(const [g,{p,col,light,idx}] of batches) {
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(p,3))
      geom.setAttribute('color',new T.Float32BufferAttribute(col,3))
      geom.setAttribute('roomLight',new T.BufferAttribute(Uint8Array.from(light),1,true))
      geom.setIndex(idx)
      geom.computeVertexNormals()
      add(g,geom,null)
    }
    batches.clear()
  }
  // 建物の正面を +Z とし、右、背面、左と順に回る。壁ごとに手前が正の深さ。
  function face(site,i,origin=0,x0=0,z0=0) {
    const {g,close,w,d}=site
    const a=i*PI/2, c=Math.round(cos(a)),s=Math.round(sin(a))
    const at=(u,y,v=0)=>[x0+c*u+s*(origin+v), y, z0-s*u+c*(origin+v)]
    const band=(u,y,width,height,v,ink,near=false,l=0)=>{
      const x=u-width/2,r=u+width/2,b=y-height/2,t=y+height/2
      quad(near?close:g,at(x,b,v),at(r,b,v),at(r,t,v),at(x,t,v),ink,l)
    }
    const slab=(u,y,width,height,v,depth,ink,near=false,l=0)=>
      box(near?close:g,...at(u,y,v),width,height,depth,ink,a,0,0,l)
    function pane(u,y,W,H,columns=2,opt={}) {
      const {frame=sill,shade=glass,l=72,reveal=.055,cross=false,awning=0}=opt
      slab(u,y,W,H,reveal/2,reveal,frame)
      band(u,y,W-.115,H-.12,reveal+.012,shade,false,l)
      for(let j=1;j<columns;j++) band(u+W*(j/columns-.5),y,.043,H-.072,reveal+.021,frame,true)
      if(cross) band(u,y+.19*H,W-.05,.052,reveal+.025,frame,true)
      band(u,y+H*.5-.079,W-.124,.044,reveal+.028,0x4a4540,true)
      if(awning>0) band(u,y+H*.5-.08-awning/2,W-.14,awning,reveal+.018,0x99abad,true)
      slab(u,y-H*.5-.012,W+.072,.045,reveal,.094,steel,true)
    }
    function shutter(u,bottom,W,H,lights) {
      const [x,,z]=at(u,0)
      const ground=low(g,x,z)+.044
      H+=bottom-ground
      bottom=ground
      const y=bottom+H*.5
      slab(u,y,W+.19,H+.165,.055,.12,slate)
      slab(u,y,W,H,.104,.044,0xbcbab0)
      for(let j=1,n=Math.ceil(H/.13);j<n;j++)
        band(u,bottom+H*j/n,W-.01,.016,.14,0x97968f,true)
      slab(u,bottom+H+.05,W+.29,.108,.116,.177,0x989792)
      for(const s of [-1,1]) slab(u+s*(W+.072)*.5,y,.103,H+.06,.117,.079,sill,true)
      if(lights) for(let j=0;j<4;j++)
        band(u+(j-1.5)*W*.234,bottom+H*.43,W*.174,.184,.158,smoked,false,34)
    }
    function vent(u,y,size=.53) {
      slab(u,y,size,size*.76,.107,.213,steel)
      slab(u,y+.34*size,size+.061,.055,.126,.274,sill,true)
      band(u,y-.16*size,size*.91,.29*size,.118,0x555450,true)
      for(let i=0;i<3;i++) band(u,y-(i+.61)*size*.093,size*.88,.022,.127,zinc,true)
    }
    function posts(y,t,spacing,ink,opening=0) {
      const W=i%2?d:w,n=Math.round(W/spacing)
      for(let j=1;j<n;j++) {
        const x=(j/n-.5)*W, b=opening&&Math.abs(x)<opening*.5?2.81:y
        band(x,(b+t)/2,.026,t-b,.009,ink,true)
      }
    }
    return {at,band,slab,pane,shutter,vent,posts}
  }
  function walls(p) {
    return [0,1,2,3].map(i=>face(p,i,(i%2?p.w:p.d)*.5))
  }
  function body(p,top,foot,ink,baseInk) {
    const {g,w,d,b}=p
    box(g,0,(b+foot)*.5,0,w+.022,foot-b,d+.022,baseInk)
    box(g,0,(foot+top)*.5,0,w,top-foot,d,ink)
  }
  // 屋根に沿う壁と金属の縁。傾斜方向は建物ごとに変える。
  function pitched(p,lo,hi,axis) {
    const {w,d,g,close}=p
    const run=axis?d:w, width=axis?w:d, half=run*.5
    const slope=(hi-lo)/run*(axis?1:-1), theta=Math.atan(slope), mid=(hi+lo)*.5
    for(let j of [-1,1]) {
      const f=face(p,(axis?1:0)+(j<0?2:0),width*.5)
      const left=j>0?hi:lo,right=left===hi?lo:hi
      const first=lo-.16
      quad(g,f.at(-half,first,.004),f.at(half,first,.004),f.at(half,right,.004),f.at(-half,left,.004),axis?pearl:cream)
      const end=face(p,(axis?0:1)+(j<0?2:0),half)
      const cap=mid+j*half*slope
      end.band(0,(cap+first)/2,width,cap-first,.004,axis?pearl:cream)
    }
    const lid=(u,y,z,W,H,D,col,near=false)=>box(near?close:g,u,y,z,W,H,D,col,0,axis?-theta:0,axis?0:theta)
    lid(0,mid,0,w+.37,.139,d+.37,0xa6a7a3)
    lid(0,mid+.056,0,w+.41,.064,d+.41,sill)
    for(let i=1,n=Math.round(width/.59);i<n;i++) {
      const o=(i/n-.5)*width
      lid(axis?o:0,mid+.119,axis?0:o,axis?.079:w+.389,.066,axis?d+.389:.079,0xa0a4a3,true)
    }
  }
  function paleBarn() {
    const p=place(1372,'実習棟・白いシャッターの棟')
    const [front,right,,left]=walls(p)
    // 判定用の高さは保ち、左へ上がる軒とシャッターの上の明るい壁を広げる。
    body(p,3.262,.635,cream,0xabada6)
    pitched(p,3.37,3.87,false)
    // 手前のシャッターから見て左端を高くし、折板の稜線を横の窓の列まで通す。
    front.shutter(-.118,.27,4.31,2.392,true)
    for(const x of [-4.36,3.97]) front.vent(x,2.448,.665)
    front.vent(-.118,2.929,.255)
    // 国道側から見て、画面の左奥に窓、手前の右にシャッターが並ぶ。
    for(let i=0;i<4;i++) left.shutter(3.71+i*6.74,.035,3.08,2.12,false)
    for(let i=0;i<6;i++) left.pane(-25.81+i*4.55,1.9,1.56,1.43,2,{cross:true,l:38+i*24})
    for(let i=0;i<9;i++) right.pane(-24.5+i*5.66,2.05,1.5,1.17,2,{cross:true,l:46+(i%4)*35})
    for(const f of [front,right,left]) f.posts(.646,3.21,.245,0xd3cfc3)
    for(const u of [-25.5,1.3,25.49]) right.vent(u,2.83,.41)
    for(const x of [-1,1]) box(p.g,x*(p.w/2-.036),2.01,p.d/2+.011,.105,2.67,.098,pearl)
  }
  function timberBarn(){
    const p=place(1373,'実習棟・木目の外壁と奥まった入口')
    const {g,w,d,h,b}=p,z=d*.5
    const [front,right,back,left]=walls(p)
    // 低いれんが壁の後ろへ下げた窓と扉。腰壁と正面の柱は従来の壁の位置。
    const recess=1.247, span=13.62, foot=1.49, top=h-.13
    for(const [y0,y1,color] of [[b,foot,baseWall],[foot,top,earth]]) {
      box(g,0,(y0+y1)/2,-recess*.5,w,y1-y0,d-recess,color)
      for(const j of [-1,1]) box(g,j*(w+span)/4,(y0+y1)/2,z-recess*.5,(w-span)/2,y1-y0,recess+.004,color)
    }
    box(g,0,3.045,z-recess*.5,span,.65,recess,earth)
    box(g,0,top+.046,0,w+.17,.147,d+.17,slate)
    box(g,0,h-.013,0,w+.246,.049,d+.246,fascia)
    front.shutter(-9.43,.36,3.05,2.29,false)
    for(const f of [left,right,back]) f.posts(1.497,3.35,.285,0x96745f)
    front.posts(1.497,3.35,.285,0x96745f,span)
    for(let i=0;i<10;i++) {
      const x=-24.7+5.34*i
      if(i!==2&&i!==5) left.pane(x,2.041,1.57,1.15,2,{frame:steel,l:46+32*(i%4)})
      else left.shutter(x,.27,2.39,2.29,false)
      right.pane(x+.21,2.08,1.69,1.22,2,{l:64+28*(i%3)})
      if(i%2===1) {left.vent(x,2.98,.31);right.vent(x+.21,2.98,.31)}
    }
    const inset=face(p,0,z-recess)
    inset.slab(0,1.823,span,1.803,.007,.024,0x745847)
    inset.slab(0,1.122,span,.52,.014,.043,0x55483e)
    for(const sign of [-1,1]) {
      const center=sign*3.4
      front.slab(sign*4.63,1.17,4.27,.88,-.125,.235,russet)
      front.slab(sign*4.63,1.612,4.32,.075,-.115,.29,0xbfafa3)
      for(let n=0;n<6;n++) front.band(sign*4.63,.819+n*.13,4.225,.016,.008,0xa07560,true)
      inset.pane(sign*1.48,1.705,1.72,1.857,2,{cross:true,frame:steel,shade:smoked,l:110})
      inset.pane(sign*4.07,2.05,1.56,1.06,2,{shade:smoked,l:67})
      front.slab(sign*6.88,2.802,.312,.238,.068,.126,0x7e6d5d,true)
      inset.slab(center,2.749,1.53,.04,.105,.13,0xd4d0ba,true)
    }
    front.slab(0,1.723,.312,2.579,-.085,.35,0xb77058)
    front.slab(0,2.701,span+.19,.105,-.17,.62,fascia)
    front.slab(0,2.742,span+.43,.059,.136,.148,steel,true)
    front.slab(0,2.657,span-.02,.043,-recess*.5,recess+.093,0x574a43,true)
    front.slab(0,.48,span,.59,-recess*.5,recess+.08,0x91877a)
    // 右奥の軒に引っかかった雪。屋根の上面は既存の季節表示に任せる。
    const snow=layer(g,'実習棟の軒の残雪',105,['winter'])
    snow.cast=false
    for(const [start,end] of [[-21.6,-14.92],[-13.69,-8.58],[-6.72,-3.98],[.42,2.13]]) {
      let prev
      const steps=Math.ceil((end-start)/.419)
      for(let j=0;j<=steps;j++) {
        const t=j/steps, v=start+t*(end-start),m=Math.sin(PI*t)**.43
        const edge=w/2+.104+.149*m, drop=m*(.25+.081*Math.cos(3.8*v)+.034*Math.sin(7*v))
        const row=[[w/2-.48,h-.019,v],[w/2-.147,h+.052*m+.018,v],
          [edge,h+.095*m+.026,v],[edge+.028,h+.006-drop,v],[w/2-.024,h-.127-drop*.96,v]]
        if(prev)for(let n=1;n<row.length;n++)
          quad(snow,prev[n-1],row[n-1],row[n],prev[n],n<3?0xeaf5ff:n===3?snowTone:0xd3e3f7)
        prev=row
      }
    }
  }
  function oppositeBarn(){
    const p=place(1375,'実習棟・並木の向かいの白い棟')
    const [end,side,,other]=walls(p)
    body(p,8.267,1.45,pearl,0xa7a7a0)
    pitched(p,8.389,9.04,true)
    // 短い面に二つの扉と小窓、道の手前側の長い面にシャッター。
    for(const x of [-4.42,4.47]) {
      const sillY=low(p.g,x,p.d/2+.093)+.043
      end.slab(x,(3.62+sillY)/2,1.25,3.62-sillY,.054,.13,0x726e68)
      end.slab(x,(3.581+sillY)/2,1.125,3.469-sillY,.13,.046,0x919390)
      end.band(x,2.781,.66,.426,.176,smoked,false,62)
      end.slab(x,3.71,1.56,.14,.198,.432,0xa4a9aa)
      end.vent(x,5.56,.46)
    }
    end.pane(.88,2.731,2.1,1.36,2,{frame:sill,l:61})
    side.shutter(-9.84,1.113,4.17,4.06,false)
    side.pane(-14.01,3.37,2.15,1.55,2,{l:71})
    for(let x of [-14.4,-12.12,-8.64,-4.67,-.64]) side.vent(x,6.51,.61)
    for(const f of [end,side,other]) f.posts(1.46,8.16,.34,0xc1c1b6)
    // 白と緑の自販機の箱だけ。銘柄・掲示文は描かない。
    for(let i=0;i<2;i++) {
      const x=-1.944+i*1.16
      const y=low(p.g,x,p.d/2+.54)
      end.slab(x,y+.924,1.088,1.87,.436,.81,i?0x849f83:0xb5b9b2)
      end.band(x,y+1.287,.954,.838,.854,0x587375,true)
      for(let n=0;n<3;n++) end.band(x,y+.989+n*.258,.93,.073,.868,pearl,true)
      end.band(x,y+.249,.852,.159,.866,0x484848,true)
      block(p.g,x,p.d/2+.436,1.088,.798,y-.06,y+1.83)
    }
  }

  function booth(p,metal) {
    const {g,close}=p
    // 旧輪郭には小屋と構内図が並ぶ。受付は正門から来る道路、白い扉は中央通りを向く。
    const x0=1.221,x1=2.98,z0=-.95,z1=2.17,mid=(x0+x1)/2,v=(z0+z1)/2
    const w=x1-x0,d=z1-z0,plinth=.646,rear=2.946,front=3.413,slant=(front-rear)/d
    const a=Math.atan(slant), side=(z)=>rear+(z-z0)*slant
    const wall=face(p,0,z1), east=face(p,1,x1), west=face(p,3,-x0)
    box(g,mid,(plinth-.15)/2,v,w+.012,plinth+.15,d+.015,0x78786b)
    box(g,mid,plinth,v,w+.11,.086,d+.115,0x234c38)
    box(g,mid,(plinth+rear)/2,v,w,rear-plinth,d,brick)
    // 奥へ一方向に下がる屋根。軒裏を独立させて見上げたときにも縁を残す。
    for(const s of [-1,1]) {
      const f=s>0?east:west,L=s>0?-z1:z0,R=s>0?-z0:z1
      quad(g,f.at(L,rear-.04,.004),f.at(R,rear-.04,.004),f.at(R,side(-s*R),.004),f.at(L,side(-s*L),.004),brick)
      for(let j=0;j<23;j++) {
        const Y=plinth+.111+j*.115
        const cut=Math.max(z0,z0+(Y+.004-rear)/slant)
        if(cut<z1) f.band(-s*(z1+cut)/2,Y,z1-cut,.009,.009,0xd5ada1,true)
      }
      for(let u=z0+.214;u<z1-.1;u+=.52) f.band(-s*u,(plinth+side(u))/2,.012,side(u)-plinth,.011,0xe0b8a6,true)
    }
    wall.band(mid,(front+rear-.024)/2,w,front-rear+.024,.004,brick)
    for(let j=0;j<23;j++) wall.band(mid,plinth+.111+j*.115,w,.009,.009,0xd5ada1,true)
    for(let u=x0+.22;u<x1-.1;u+=.52) wall.band(u,(plinth+front)/2,.012,front-plinth,.011,0xe0b8a6,true)
    const roof=(y,over,h,ink)=>box(g,mid,side(v)+y,v,w+2*over,h,(d+2*over)/cos(a),ink,0,-a)
    roof(.014,.246,.086,0xf2efe7)
    roof(.121,.276,.171,fir)
    roof(.208,.304,.047,0x153d2b)
    roof(.234,.313,.024,green)
    // 受付窓は上部の小窓と左右の引き違いを一枚の枠に納める。
    wall.pane(mid,2.033,w-.154,1.36,2,{frame:pearl,l:145,shade:0x86908f,reveal:.08,cross:true})
    wall.slab(mid,2.285,w-.19,.082,.121,.043,0xf1ecd9,true)
    wall.band(mid,2.243,w-.198,.018,.147,0x756f64,true)
    wall.band(mid-.028,1.765,.015,.872,.117,0x83827b,true)
    wall.slab(mid,1.341,w-.019,.078,.161,.387,0x776555)
    wall.slab(mid,1.378,w-.027,.018,.155,.401,0xaf9d8d,true)
    wall.slab(x0+.201,1.604,.291,.441,.214,.243,0x454744,true)
    wall.slab(x0+.201,1.822,.339,.039,.216,.289,0xb2aea4,true)
    wall.band(x0+.201,1.727,.211,.049,.343,0xcfc7b9,true)
    wall.band(x0+.201,1.527,.175,.074,.343,0x191d1e,true)
    wall.band(x0+.201,1.512,.162,.019,.347,0x777972,true)
    // 足元の金属格子も勾配に沿わせる。地面の高さや歩行の判定は変えない。
    function grate(u1,u2,v1,v2,rise,ink){
      const top=(u,v)=>[u,low(g,u,v)+rise,v]
      quad(close,top(u1,v1),top(u1,v2),top(u2,v2),top(u2,v1),ink)
    }
    grate(x0+.017,x1-.018,z1+.088,z1+.428,.027,0x382f2a)
    for(let i=0;i<34;i++) {
      const x=x0+.038+i*(w-.071)/34
      grate(x,x+.016,z1+.094,z1+.423,.042,0x665954)
    }
    for(let j=0;j<3;j++)grate(x0+.017,x1-.018,z1+.09+.16*j,z1+.108+.16*j,.05,0x4e453f)
    const peak=3.348,toe=2.765,reach=.628,fall=Math.atan((peak-toe)/reach)
    box(g,mid,(peak+toe)/2,z1+reach*.5,w-.074,.055,Math.hypot(peak-toe,reach),green,0,fall)
    for(const s of [-1,1]){
      const x=mid+s*(w*.5-.033)
      const A=[x,peak,z1],B=[x,toe,z1+reach],C=[x,toe,z1]
      quad(g,A,...(s>0?[B,C]:[C,B]),null,0x165436)
      beam(close,[x-s*.114,toe-.012,z1],[x-s*.114,toe-.012,z1+reach],.016,0x41483f,5)
    }
    wall.slab(mid,toe,w-.028,.037,reach,.047,0x173c31)
    // 白い扉と受け渡し窓。実写で読める貼り紙や銘柄もここには写さない。
    east.pane(-1.552,1.816,.998,.998,1,{frame:pearl,reveal:.055,awning:.182,shade:0x5f6865,l:48})
    east.band(-1.552,1.604,.895,.016,.089,0xbfbbb0,true)
    east.slab(-.304,1.586,1.132,2.058,.066,.124,0xc7bbae)
    east.slab(-.304,1.594,1.047,1.973,.135,.054,0xf7f5ef)
    east.band(-.304,2.055,.769,.412,.171,0x92867c)
    east.band(-.304,2.055,.719,.361,.185,0x806f63,false,48)
    cyl(close,x1+.221,1.574,.69,.028,.028,.156,0x71685c,7,0,0,PI/2)
    ball(close,x1+.298,1.574,.69,.054,.049,.049,steel,1)
    west.pane(1.456,1.955,.846,.931,1,{frame:pearl,l:53,awning:.111})
    west.pane(-.356,2.456,.854,.444,2,{frame:pearl,l:88})
    west.vent(.638,2.81,.24)
    for(const f of [east,west]) f.slab(f===east?-.805:1.9,2.908,.097,.167,.106,.121,0xc0b596,true)
    // 低い基壇、奥の張り出し、緑のコーンを既存の輪郭の中に納める。
    const back=z0-.66
    box(g,mid-.201,1.336,back,w-.49,2.656,1.347,0x996e58)
    box(g,mid-.201,2.702,back,w-.253,.116,1.541,fir,0,-a)
    box(g,mid-.201,.353,back,w-.411,.12,1.429,0x254c37)
    for(let i=0;i<3;i++){
      const x=x1-.109,z=z0-.285-i*.413,y=low(g,x,z)
      box(metal,x,y+.041,z,.281,.074,.317,0x3e503e)
      cyl(metal,x,y+.382,z,.042,.159,.654,green,8)
      cyl(metal,x,y+.414,z,.083,.109,.111,pearl,8)
    }
  }
  function siteMap(p,metal) {
    const {g}=p
    const u=-1.55,v=1.41,b=low(g,u,v)
    const map=face({g:metal,close:metal},0,v,u)
    for(const j of [-1,1]) {
      const x=u+j*1.133,foot=low(g,x,v)-.16
      box(metal,x,(foot+b+2.81)*.5,v,.129,b+2.81-foot,.155,0x25482c)
    }
    map.slab(0,b+2.037,2.187,1.43,0,.085,0x58894d)
    map.band(0,b+1.973,2.039,1.12,.05,0xf7edc8)
    map.band(0,b+1.973,1.982,1.065,.053,0xbce17e)
    // 独自の略図。近くの実習棟を含む学内の道路と建物の並びだけを縮め、文字は置かない。
    const Q=(x,z)=>[(x-g.x-215)*.00293,(g.z-z-12)*.00252]
    const painted=(x,y,h)=>Math.abs(x)<.969 && Math.abs(y)<.514-h
    const dot=(x,y,d)=>map.at(x,b+1.973+y,d)
    for(const id of [74,79,87,90,92,93,94,95,96,97,98,99,100,101,102,103,106,107,
      110,116,122,123,124,127,145,149,150,153,154,158,160,162,163,165,168,170,171]) {
      const points=k.osm.roads[id].pts.map(point=>Q(...k.toXZ(...point)))
      for(let j=1;j<points.length;j++) {
        const [x,y]=points[j-1],[X,Y]=points[j]
        if(!painted(x,y,.015)||!painted(X,Y,.015)) continue
        const D=Math.hypot(X-x,Y-y)
        if(D<.002) continue
        const r=([122,124,103,145].includes(id)?.016:.009)/D, dx=(Y-y)*r, dy=(x-X)*r
        quad(metal,dot(x+dx,y+dy,.062),dot(X+dx,Y+dy,.062),dot(X-dx,Y-dy,.062),dot(x-dx,y-dy,.062),0xfef3d8)
      }
    }
    for(const [id,part] of parts) {
      if(!part.fp.campus||part.b.wing)continue
      const [x,y]=Q(part.fp.cx,part.fp.cz)
      if(!painted(x,y,.04))continue
      const w=Math.min(.089,(part.fp.maxX-part.fp.minX)*.00218), d=Math.min(.071,(part.fp.maxZ-part.fp.minZ)*.00192)
      if(w>.012&&d>.012&&Math.abs(x)+w/2<.987)
        map.band(x,b+1.973+y,w,d,.072+.002*(id%3),[0x5c8fb4,0xe2ae45,0xf0be51][id%3])
    }
    map.band(0,b+1.417,2.02,.028,.08,0xe0dfc0)
    map.band(0,b+2.532,2.02,.028,.08,0xe0dfc0)
    map.slab(0,b+2.763,2.343,.043,0,.168,0x305638)
  }

  function fittings(p,metal) {
    const {g,close}=p
    const oldLamps=(k.lamps?.spots??[]).map(([x,z])=>local(g,x,z))
    // 既設の灯具が近ければ、その一本を残す。ガラスには本編の窓と同じ日没時の発光を使う。
    function lamp(x,z) {
      if(oldLamps.some(([u,v])=>Math.hypot(x-u,z-v)<10)) return
      const b=low(g,x,z),dark=0x384f4d,cap=0x334745
      cyl(metal,x,b+.14,z,.109,.138,.49,dark,8)
      cyl(metal,x,b+1.881,z,.056,.085,3.781,dark,8)
      cyl(metal,x,b+3.542,z,.097,.058,.234,cap,8)
      cyl(metal,x,b+3.623,z,.14,.083,.103,dark,6)
      cyl(g,x,b+3.851,z,.196,.115,.388,0xcddce6,6,0,0,0,241)
      for(let j=0;j<6;j++) {
        const a=PI*j/3
        beam(close,[x+.122*sin(a),b+3.646,z+.122*cos(a)],
          [x+.208*sin(a),b+4.047,z+.208*cos(a)],.013,dark,4)
      }
      cyl(metal,x,b+4.049,z,.239,.234,.042,cap,6)
      cyl(metal,x,b+4.143,z,.028,.239,.153,dark,6)
      cyl(metal,x,b+4.249,z,.013,.043,.093,cap,6)
      block(metal,x,z,.174,.174,b-.1,b+3.6)
    }
    lamp(-46.96,-1.124)
    lamp(-7.047,.153)
    const post=(x,z,r,h,color)=>{
      const b=low(metal,x,z)
      cyl(metal,x,b+h*.5-.088,z,r*.812,r,h+.176,color,9)
      block(metal,x,z,r*1.72,r*1.72,b-.096,b+h)
      return b
    }
    const x=-4.357,z=-.382,y=post(x,z,.111,8.6,0x726b61)
    for(const h of [2.656,3.659,4.867,5.219,6.809]) cyl(metal,x,y+h,z,.112,.112,.04,0x433d3c,8)
    box(metal,x,y+4.378,z-.133,.179,.347,.191,0x9e9785)
    // 無地の赤い逆三角と縁。既存の解説や掲示板の操作には触れない。
    const a=-6.122,t=-.948,Y=post(a,t,.043,2.44,0x92938e)
    const sign=face({g:metal,close:metal},3,-a)
    for(const [v,r,c] of [[.047,.384,pearl],[.053,.347,0xb3372e],[-.048,.384,zinc]]) {
      const A=sign.at(t-r,Y+2.504,v),B=sign.at(t+r,Y+2.504,v),C=sign.at(t,Y+2.504-1.72*r,v)
      quad(metal,A,...(v>0?[C,B]:[B,C]),null,c)
    }
    sign.slab(t,Y+1.377,.332,.872,.017,.065,0xc1bfb3)
    // 路肩の消火栓。上部の丸い札も色と形だけ。
    const hx=.326,hz=.258,H=post(hx,hz,.098,1.37,0xd39631)
    cyl(metal,hx,H+.112,hz,.124,.151,.129,0x9f7631,8)
    ball(metal,hx,H+1.369,hz,.112,.106,.112,0xd9972e)
    cyl(metal,hx,H+1.251,hz+.12,.075,.083,.194,0xb27b2e,8,0,PI/2)
    cyl(metal,hx,H+1.251,hz+.217,.059,.072,.034,0x494439,8,0,PI/2)
    cyl(metal,hx,H+1.676,hz,.019,.024,.544,zinc,6)
    cyl(metal,hx,H+1.947,hz,.178,.178,.043,0xbd4637,12,0,PI/2)
  }
  function greenery(p,snow) {
    const {g}=p
    const hedge=layer(g,'常緑の刈り込み')
    const wood=layer(g,'並木の幹と切り詰めた枝')
    const twig=layer(g,'並木の冬の枝先',92,['winter'])
    twig.cast=false; twig.double=true
    const leaves=layer(g,'並木の葉',0,['spring','summer','autumn'])
    const crowns=[]
    const roots=[]
    k.woodland?.forEachTree?.((x,z)=>{
      if(Math.abs(x-g.x)<100&&Math.abs(z-g.z)<100) roots.push(local(g,x,z))
    })
    function available(x,z,r) {
      if(roots.some(([u,v])=>(x-u)**2+(z-v)**2<r*r))return false
      roots.push([x,z])
      return true
    }
    // 丸く刈った葉と雪の下端を同じ輪郭から作る。上面に行くほど葉の色を明るくする。
    const bushPart=()=>({pos:[],col:[],idx:[]})
    const body=bushPart(),cap=bushPart()
    function bush(x,z,r,h,tint) {
      if(!available(x,z,r*.8))return
      const b=low(g,x,z),n=r>1.21?21:14,turn=sin(17.61*x)
      const shape=Array.from({length:n},(_,j)=>{
        const angle=2*PI*j/n
        const f=1+.034*cos(5*angle+turn)+.059*sin(3*angle-turn)+.034*cos(9*angle-z)
        const lobes=.092*sin(3*angle+x)+.046*cos(5*angle+z)+.046*cos(9*angle-x)
        return [f*cos(angle),.938*f*sin(angle),lobes*(n===14?.684:1)]
      })
      const addPoint=({pos,col},u,y,v,c,m)=>{
        const p=pos.length/3
        pos.push(u,y,v)
        col.push(c.r*m,c.g*m,c.b*m)
        return p
      }
      function sweep(target,bands,tip,shine) {
        let prev
        for(const [level,width,ink,amount] of bands) {
          const base=new T.Color(ink)
          const row=shape.map(([du,dv,drop])=>{
            const w=width*(1+(target===cap?.019:.038)*sin(du*31+dv*7+13*level))
            const Y=b+h*(level+amount*drop),X=x+r*w*du+turn*.124*level,Z=z+r*w*dv-.061*level
            const variation=target===cap?.038:.174
            return addPoint(target,X,Y,Z,base,shine*(1+variation*cos(11*du+dv*4+level*23+x)))
          })
          if(prev)for(let j=0;j<n;j++) {
            const i=(j+1)%n
            target.idx.push(prev[j],row[j],row[i],prev[j],row[i],prev[i])
          }
          prev=row
        }
        const center=addPoint(target,x+.117*turn,b+h*tip,z-.061,new T.Color(bands.at(-1)[2]),shine)
        for(let j=0;j<n;j++)target.idx.push(prev[j],center,prev[(j+1)%n])
      }
      sweep(body,[[-.121,.482,0x2f3c2b,.03],[.129,.769,0x384733,.081],
        [.416,.992,0x425038,.21],[.587,1,0x46583e,.162],[.754,.913,0x516141,.192],
        [.871,.729,0x536242,.175],[.955,.476,0x616d48,.146]],1,.924+tint*.122)
      // 雪の外縁は厚い部分だけが枝下へ垂れ、葉と交差する所で止まる。
      sweep(cap,[[.65,.706,0xc8daee,.59],[.763,.927,0xd3e3f7,.754],
        [.889,.798,0xe3ecf4,.474],[.979,.586,0xeaf5ff,.301],[1.043,.318,0xeaf5ff,.142]],1.074,.954)
      if(h>1.04)block(hedge,x,z,r*1.17,r*1.16,b-.09,b+.8*h)
    }
    for(const args of [
      [-54.18,-2.11,1.33,2.17,1],[-49.69,-2.45,1.43,2.58,0],[-42.81,-2.53,1.38,2.49,0],
      [-36.72,-2.645,1.03,1.77,1],[-29.25,-2.694,1.373,2.48,0],
      [-6.04,-2.589,1.443,2.223,0],[-3.92,-2.274,1.14,1.957,1],[-1.643,-1.466,1.237,1.349,1],
      [-5.351,-6.356,.713,.696,2],[-4.295,-7.465,.894,.81,1],
      [2.499,-13.527,1.271,1.452,1],[4.961,-17.65,1.342,1.569,0],
      [5.843,-22.745,1.324,1.481,0],[6.05,-26.621,1.14,1.148,1]
    ]) bush(...args)
    for(const [name,{pos,col,idx}] of [[hedge,body],[snow,cap]]) {
      if(!pos.length)continue
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      add(name,geo,null)
    }
    const pal=[[0xa6bd63,0x92b459,0xb1c978],[0x557948,0x476643,0x698749],[0xb47d39,0xc7993e,0x995834]]
      .map(row=>row.map(c=>new T.Color(c)))
    function crown(x,y,z,r,v,i) {
      ball(leaves,x,y,z,r,v,r*.96,pal[1][i],1)
      crowns.push([leaves.p.length/3,i])
    }
    k.season(s=>{
      const color=k.scene.getObjectByName(leaves.name)?.geometry.attributes.color
      if(!color||s==='winter')return
      const row=pal[s==='spring'?0:s==='autumn'?2:1]
      let i=0
      for(const [end,n] of crowns) {
        const c=row[n]
        for(;i<end;i++)color.setXYZ(i,c.r,c.g,c.b)
      }
      color.needsUpdate=true
    })
    // 樹皮は断面の輪をつなぐ。切り口の下から細い枝が上に伸びる。
    function trunk(points,ns,ink) {
      let previous
      for(const [x,y,z,r] of points) {
        const row=[]
        for(let j=0;j<ns;j++) {
          const a=j*PI*2/ns
          row.push([x+r*cos(a),y,z+r*sin(a)])
        }
        if(previous)for(let j=0;j<ns;j++){
          const n=(j+1)%ns
          quad(wood,previous[j],row[j],row[n],previous[n],ink)
        }
        previous=row
      }
      for(let j=2;j<ns;j++)quad(wood,previous[0],previous[j],previous[j-1],null,0x917456)
    }
    function cutTree(x,z,r,height,j) {
      if(!available(x,z,1.87))return
      const b=low(g,x,z),dx=.285*(rnd()-.42),dz=.312*(rnd()-.5)
      const main=0x63554a, branch=j%2?0x645549:0x574b40
      trunk([[x,b-.195,z,r*1.29],[x-.07,b+.51,z+.09,r],[x+dx,b+height*.394,z+dz,r*.862],
        [x+dx+.127,b+height*.656,z+dz-.18,r*.51],[x+dx-.125,b+height*.771,z+dz-.19,r*.32]],7,main)
      block(wood,x,z,r*1.76,r*1.74,b-.15,b+height*.42)
      for(let i=0;i<5;i++) {
        const a=i*2.393+j*.649,s=cos(a),t=sin(a),w=height*(.189+rnd()*.105)
        const startY=b+height*(.387+i*.044),y=b+height*(.664+i*.026+rnd()*.143)
        const X=x+dx+w*s,Z=z+dz+w*t,A=X+.131*t,B=Z-.129*s
        trunk([[x+dx+.08,startY,z+dz-.061,r*.546],[x+dx+w*s*.63,startY+.561*(y-startY),z+dz+w*t*.628,r*.429],
          [X,y-.67,Z,r*.314],[A,y,B,r*.237]],4,branch)
        crown(A,y+.314,B,height*(.217+rnd()*.054),height*(.224+rnd()*.057),(i+j)%3)
        for(let q=0;q<5;q++) {
          const zeta=q*2.4+.47*i,L=.937+.935*rnd(),H=y+L
          const U=A+cos(zeta)*.818+L*.34*s,V=B+sin(zeta)*.886+L*.342*t
          const px=.026*cos(zeta+.8),pz=.026*sin(zeta+.8)
          quad(twig,[A-px,y-.132,B-pz],[A+px,y-.132,B+pz],[U+px*.06,H,V+pz*.06],[U-px*.06,H,V-pz*.06],0x655347)
          quad(twig,[(A+U)*.5-.011,y+L*.5-.066,(B+V)*.5],[(A+U)*.5+.011,y+L*.5-.066,(B+V)*.5],
            [U+.245*s+.002,H-.023,V+.215*t],[U+.245*s-.002,H-.023,V+.215*t],0x715d51)
          // 冬の小枝は年枝の途中から交互に分かれる。葉が出る季節には描かない。
          for(const side of [-1,1]) {
            const t0=.618+side*.122,ox=A+(U-A)*t0,oy=y-.132+(L+.132)*t0,oz=B+(V-B)*t0
            const kx=ox+.162*s+.319*t*side,kz=oz+.13*t-.38*s*side,ky=oy+.523+L*.049
            quad(twig,[ox-.009*s,oy,oz-.009*t],[ox+.009*s,oy,oz+.009*t],
              [kx+.001*s,ky,kz+.001*t],[kx-.001*s,ky,kz-.001*t],0x756457)
          }
        }
      }
      crown(x+dx,b+height*.847,z+dz,height*.253,height*.272,j%3)
    }
    for(let i=0;i<8;i++) cutTree(-40.61+5.786*i+.37*rnd(),11.871+.532*rnd(),.194+.055*rnd(),6.605+1.487*rnd(),i)
    // 雪山の奥の短い列。中央館が見えるすき間は空ける。
    for(const [i,x] of [-25.58,-21.493,-17.22,1.937,6.192].entries())
      cutTree(x,-27.489+.692*rnd(),.145+.039*rnd(),4.877+1.715*rnd(),i)
  }

  function winterRoad(g,snow) {
    // 峰を作って地面に戻す。各断面を地形に沿わせ、横道や分岐の中央を横切らない。
    const p=[],colors=[],idx=[]
    function point(x,z,y,col) {
      const n=p.length/3
      p.push(x,y,z)
      colors.push(...col.toArray())
      return n
    }
    function up(a,b,c){
      const A=3*a,B=3*b,C=3*c
      const cross=(p[B+2]-p[A+2])*(p[C]-p[A])-(p[C+2]-p[A+2])*(p[B]-p[A])
      if(Math.abs(cross)>1e-6)idx.push(a,cross>0?b:c,cross>0?c:b)
    }
    const blue=new T.Color(0xd0dfed),white=new T.Color(0xeaf5ff)
    function bank(x1,z1,x2,z2,r,h,phase) {
      const D=Math.hypot(x2-x1,z2-z1), steps=Math.ceil(D/(r<.81?.214:.528)),dx=(x2-x1)/D,dz=(z2-z1)/D
      let prev=null
      for(let j=0;j<=steps;j++) {
        const t=j/steps,l=t*D,u=phase+l
        const H=h*(.896+sin(u*.771)*.116+cos(u*.473)*.159+.097*rnd())
        const shift=Math.min(1,r)*(.117*sin(u*1.63)+.077*rnd())
        const scale=Math.min(1,l/Math.min(D*.24,2.36),(D-l)/Math.min(D*.24,2.94))
        const row=[]
        for(const [v,height] of [[-1,0],[-.709,.269],[-.349,.673],[-.061,.943],[.16,1],[.429,.782],[.743,.35],[1,0]]) {
          const d=v*r*(.938+.081*rnd())+shift,x=x1+l*dx-dz*d,z=z1+l*dz+dx*d
          const y=low(g,x,z)-.133+scale*(H+.133)*height*(.919+.124*rnd())
          const c=blue.clone().lerp(white,.23+.61*height+.128*rnd())
          row.push(point(x,z,y,c))
        }
        if(prev)for(let i=1;i<row.length;i++){
          up(prev[i-1],row[i-1],row[i]);up(prev[i-1],row[i],prev[i])
        }
        prev=row
      }
    }
    bank(-56.47,-1.23,-35.82,-1.763,1.03,.526,5.3)
    bank(-34.1,-1.609,-23.26,-1.732,1.17,.711,132.1)
    bank(-21.14,-4.824,-11.51,-7.607,2.313,1.278,28.61)
    bank(-14.43,-3.741,-8.02,-4.166,1.493,.762,89.13)
    bank(-9.11,-1.18,-3.16,1.074,1.037,.55,11.47)
    bank(-5.977,.139,-1.044,1.716,.919,.389,26.31)
    bank(-3.87,1.621,1.545,2.332,.675,.283,117.3)
    bank(-.722,1.887,1.473,1.683,.614,.245,47.9)
    bank(.719,-1.328,1.125,1.641,.619,.307,58.32)
    bank(3.266,-2.67,3.253,.531,.572,.245,35.41)
    bank(2.605,-1.992,4.882,-1.429,.973,.328,14.21)
    bank(.491,2.297,1.391,2.254,.321,.172,32.92)
    bank(-56.59,10.343,-45.15,10.391,1.247,.687,12.2)
    bank(-41.4,10.06,-3.113,10.135,1.496,.712,15.4)
    bank(3.523,10.91,8.72,11.774,1.073,.555,162.4)
    bank(6.738,1.886,6.632,-19.933,1.885,.791,8.08)
    bank(6.5,-21.898,5.855,-36.174,2.169,1.084,1.66)
    const {x0,z0,dx,dz,nx,nz}=k.terrain
    function strip(points,color) {
      const poly=points.map(([u,v])=>{
        const [X,Z]=offset(g,u,v)
        return [(X-x0)/dx,(Z-z0)/dz,0,0]
      })
      k.terrainFaces(poly,nx,nz,face=>{
        if(face.length<3)return
        const row=face.map(([a,b])=>{
          const x=x0+a*dx,z=z0+b*dz,[u,v]=local(g,x,z)
          return point(u,v,heightAt(x,z)-g.base+.018,color)
        })
        for(let i=2;i<row.length;i++) up(row[0],row[i-1],row[i])
      })
    }
    // 正門側から継ぐ轍。路肩の雪と舗装の継ぎ目は保ち、分岐に近づくと薄く途切れる。
    const [end,start,prevRoad]=[3,4,5].map(i=>local(g,...k.toXZ(...k.osm.roads[122].pts[i])))
    const heading=Math.atan2(start[1]-prevRoad[1],start[0]-prevRoad[0])
    for(const lane of [-2.14,-.61,.61,2.14]){
      let prev
      for(let j=0;j<=17;j++){
        const t=j/17,u=start[0]+(end[0]-start[0])*t
        const v=start[1]+(end[1]-start[1])*t+lane+.049*cos(lane-.41*(u-start[0]))+.015+(j?.021*(rnd()-.5):0)
        const w=j?.099+.094*rnd()+.031*cos(j*.4):.137
        const row=[v-w-.067,v-w,v+w,v+w+.082].map(z=>j?[u,z]:[u-sin(heading)*(z-start[1]),start[1]+cos(heading)*(z-start[1])])
        if(prev && (j<13||j%2===1)) for(let i=1;i<=3;i++) {
          const depth=Math.min(1,(j-1)*.277)*(.68+.28*rnd())
          const col=new T.Color(i===2?0x98a6b1:0xb5c3d1)
            .lerp(new T.Color(i===2?0x757e83:0xa5b2c0),depth)
            .lerp(blue,.078*rnd()+.48*(j/17)**6)
          strip([prev[i-1],row[i-1],row[i],prev[i]],col)
        }
        prev=row
      }
    }
    // 車が曲がる手前の圧雪。薄く切れた跡は舗装のある範囲に収める。
    for(const lane of [-.64,.83,2.126]){
      let prev
      for(let j=0;j<=15;j++){
        const t=j/15,x=-6.523+15.01*t,z=4.837+lane+.522*sin(3.432*t)+.097*sin(2*j+lane)
        const w=.074+.102*rnd(),row=[[x,z-w],[x,z+w]]
        if(prev&&j%6!==1) {
          const c=new T.Color(0x848b91).lerp(blue,.224+.321*rnd()+.146*t)
          strip([prev[0],row[0],row[1],prev[1]],c)
        }
        prev=row
      }
    }
    // 三角形の端だけをかすめた轍からは、面を作らない頂点を取り除く。
    function pack(target) {
      const geometry=new T.BufferGeometry(),remap=new Map(),points=[],tints=[]
      const index=idx.map(i=>{
        if(!remap.has(i)) {
          remap.set(i,points.length/3)
          const [x,z]=target===snow?[p[3*i],p[3*i+2]]:local(target,...offset(g,p[3*i],p[3*i+2]))
          points.push(x,p[3*i+1]+g.base-target.base,z)
          tints.push(colors[3*i],colors[3*i+1],colors[3*i+2])
        }
        return remap.get(i)
      })
      geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
      geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3))
      geometry.setIndex(index)
      geometry.computeVertexNormals()
      add(target,geometry,null)
      p.length=colors.length=idx.length=0
    }
    pack(snow)

    const [x,z]=offset(g,-107.86,-18.92)
    const apron=section('実習棟前・壁際に寄せた雪',x,z,g.angle,heightAt(x,z))
    apron.near=137
    apron.seasons=['winter']
    apron.mode='plain'
    apron.cast=false
    bank(-133.58,-21.61,-127.92,-21.55,1.112,.543,49.9)
    bank(-129.23,-19.039,-119.015,-19.572,1.422,.66,2.219)
    bank(-119.416,-32.835,-117.22,-14.129,1.476,.896,14.93)
    bank(-101.127,-21.755,-94.618,-21.46,1.237,.547,34.65)
    bank(-89.794,-21.92,-80.157,-21.841,1.139,.641,148.61)
    bank(-88.61,-16.212,-77.53,-15.292,1.472,.443,16.977)
    pack(apron)
  }
  paleBarn()
  timberBarn()
  oppositeBarn()
  const office=place(1374,'Bゲート・緑のひさしの案内所')
  const metal=layer(office.g,'構内図と街灯')
  const snow=layer(office.g,'刈り込みと路肩の雪',137,['winter'])
  snow.cast=false
  booth(office,metal)
  siteMap(office,metal)
  fittings(office,metal)
  greenery(office,snow)
  winterRoad(office.g,snow)
  finish()
}
