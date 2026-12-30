// 本編にある屋根・外壁・幹を基準にする。地図にない入口や通路は作らない。
export default function build(k) {
  const {parts,section,local,offset,box,heightAt,scene}=k

  // 正面から見て右をu、壁から手前をvとする。元の窓の割り付けはbuilding-finishと共通。
  function facades(g,detail,part,visit) {
    const {pts,fp,base,highest}=part
    let area=0
    for(let j=1;j<pts.length;j++)area+=pts[j-1][0]*pts[j][1]-pts[j][0]*pts[j-1][1]
    const sign=Math.sign(area)
    const visible=Math.min(fp.top-base,Math.max(2.65,fp.top-highest+.44))
    for(let j=1;j<pts.length;j++) {
      const [x,z]=pts[j-1],[u,v]=pts[j]
      const L=Math.hypot(x-u,z-v)
      if(L<2.85)continue
      const nx=sign*(v-z)/L,nz=sign*(x-u)/L
      const a=(x+u)/2,b=(z+v)/2,angle=Math.atan2(nx,nz)
      const place=group=>(du,y,out,w,h,d,c)=>{
        const [px,pz]=local(group,a+nz*du+nx*out,b-nx*du+nz*out)
        box(group,px,y,pz,w,h,d,c,angle-group.angle)
      }
      visit({a,b,nx,nz,L,visible,main:place(g),fine:place(detail),index:j-1})
    }
  }

  // 141の左手に見える低い棟。既存の切妻の上に薄い棟板、端には影を落とす折り返し。
  // 寸法はゲームの輪郭から求め、元の屋根と色を合わせる。窓、シャッターは残す。
  function barn(id,name,roof,trim) {
    const part=parts.get(id),fp=part?.fp,r=fp?.gable
    if(!r)return
    const angle=Math.atan2(-r.dz,r.dx)
    const {cx:x,cz:z,top}=fp
    const create=label=>section(name+'・'+label,x,z,angle,top)
    const g=create('棟と軒'),joints=create('窓の枠と屋根の継ぎ目')
    joints.near=80
    const outline=fp.pts.map(p=>local(g,...p))
    const us=outline.map(p=>p[0]),u0=Math.min(...us),u1=Math.max(...us)
    const W=r.rise/r.slope,M=r.mid-(r.dx*z-r.dz*x)
    const U=(u0+u1)/2,L=u1-u0,slope=Math.atan(r.slope),slant=Math.hypot(1,r.slope)
    const panelLength=(W+.44)*slant
    const dark='#535859'
    const snow=id===1659?create('冬の軒の雪'):null
    if(snow){
      snow.mode='plain'
      snow.seasons=['winter']
      snow.cast=false
      box(snow,U,r.rise+.205,M,L+.87,.064,.49,'#edf4f7')
    }
    box(g,U,r.rise+.088,M,L+.72,.134,.44,trim)
    box(g,U,r.rise+.168,M,L+.78,.052,.31,roof)
    for(const side of [-1,1]){
      const midZ=M+side*(W+.44)*.5,midY=r.rise-r.slope*(W+.44)*.5
      const edgeZ=M+side*(W+.44)
      // 元の屋根とわずかに重なるよう軒先だけを延ばす。
      box(g,U,-.21*r.slope+.035,M+side*(W+.21),L+.66,.082,.49*slant,roof,0,side*slope)
      box(g,U,-.14,edgeZ,L+.66,.184,.084,trim)
      box(g,U,-.245,edgeZ-side*.042,L+.6,.047,.126,dark)
      if(snow)box(snow,U,.056,edgeZ-side*.204,L+.64,.139,.566,'#e7eff6',0,side*slope)
      for(const end of [u0,u1]){
        const dir=end===u0?-1:1
        if(snow)box(snow,end+dir*.249,midY+.127,midZ,.354,.125,panelLength+.078,'#e9f2fb',0,side*slope)
        box(g,end+dir*.144,midY+.035,midZ,.41,.094,panelLength,roof,0,side*slope)
        box(g,end+dir*.333,midY-.039,midZ,.098,.215,panelLength+.024,trim,0,side*slope)
        box(g,end+dir*.31,midY-.177,midZ,.105,.06,panelLength,dark,0,side*slope)
        // 妻壁の三角に入る縦の継ぎ目。接続している低い棟より上だけに置く。
        const slots=Math.ceil(W/1.8)
        for(let i=1;i<slots;i++) {
          const d=i*W/slots,h=r.rise-d*r.slope-.29
          if(h>.15)box(joints,end+dir*.016,h*.5-.01,M+side*d,.085,h,.043,trim)
        }
      }
      const seams=Math.round(L/2.8)
      for(let j=1;j<seams;j++){
        box(joints,u0+j*L/seams,midY+.042,midZ,.042,.072,panelLength-.11,trim,0,side*slope)
      }
    }
    facades(g,joints,part,({index,L:span,visible,fine})=>{
      if((id===1659&&index===1)||(id===1660&&index===4))return // 既存の連絡棟
      const count=Math.max(1,Math.round(span/5.5)),pitch=span/count
      const windowW=pitch*216/256,yTop=-visible*40/256,yLow=-visible*113/256
      for(let i=0;i<count;i++){
        const c=(i+.5)*pitch-span/2
        // 自動で付くシャッターとひさしに掛からないよう中央の区画を空ける。
        if(span>28&&Math.abs(c)<windowW/2+2.84)continue
        fine(c,yLow-.036,.063,windowW+.13,.084,.157,trim)
        fine(c,yTop+.023,.038,windowW+.074,.056,.1,dark)
        for(const s of [-1,1])fine(c+s*windowW/2,(yTop+yLow)/2,.029,.081,yTop-yLow+.06,.078,trim)
      }
    })
  }
  barn(1659,'フリーストール牛舎','#c5cdcf','#83989b')
  barn(1660,'ミルキングパーラー','#a04f41','#d6b4a0')
  barn(1654,'繋ぎ飼い牛舎','#56766c','#9daea1')

  // 141の右の格子。既存の赤い骨組みの手前に、写真で細く明るく見える部材だけを重ねる。
  // 切妻の南西側だけ。代替表示で骨組みがなければ描かない。
  const frame=parts.get(8253)?.fp
  if(frame?.gable&&scene.getObjectByName(frame.name)){
    const {dx,dz,slope,rise}=frame.gable
    const g=section('新牛舎・手前の格子',frame.cx,frame.cz,Math.atan2(-dz,dx),frame.top)
    const end=dx<0?1:-1,x=28.29*end
    const metal='#a6a6a1',deep='#777972'
    const high=v=>rise-Math.abs(v)*slope-.32
    // 格子を受ける下端を基礎に食い込ませる。元の壁の上端にも細い折り返し。
    box(g,28.179*end,-6.691,0,.374,.115,39.41,'#88887f')
    box(g,28.193*end,-6.616,0,.354,.056,39.42,'#c5c5b7')
    box(g,28.069*end,-5.216,0,.227,.095,39.26,'#a19f91')
    for(let j=-7;j<=7;j++){
      const z=2.76*j,y0=-6.69,y1=high(z)
      box(g,x,(y0+y1)/2,z,.082,y1-y0,.077,metal)
      box(g,x,y0+.158,z,.178,.19,.172,deep)
      for(const y of [-4.81,-2.68,-.55,1.58]){
        if(y+.24>y1)continue
        box(g,x-.2*end,y,z,.48,.061,.078,deep)
      }
    }
    for(const y of [-4.81,-2.68,-.55,1.58]){
      const span=y>0?16.68:38.84
      box(g,x+.044*end,y,0,.076,.081,span,metal)
      box(g,x+.044*end,y+.27,0,.045,.042,span,deep)
    }
    // 屋根の内側で既存の柱と柱をつなぐ。壁の外まで支柱を伸ばさない。
    for(const z of [-15,-5.1,5.1,15]){
      const h=high(z)
      box(g,x-.22*end,h-.06,z,.52,.098,.084,'#874737')
    }
    barnSnow(k,g)
  }

  // 東の動物医療センター。日よけとひさしは本編にある面から割り出す。
  // 玄関を増やさず、上階の窓と外装の奥行きで「角」を読めるようにする。
  function eastBuilding(id,name){
    const part=parts.get(id)
    if(!part)return
    const {fp}=part
    const g=section(name+'・上端と壁の折り返し',fp.cx,fp.cz,0,fp.top)
    const detail=section(name+'・外装の影',fp.cx,fp.cz,0,fp.top)
    detail.near=88
    const silver='#c2cbca',shadow='#788487',light='#ecede8'
    facades(g,detail,part,({index,L,nx,nz,main,fine,visible,a,b})=>{
      const clinic=id===5507,screen=clinic&&nx<-.6&&nz>.44&&L>32&&L<35
      if(clinic&&![6,7,9,10].includes(index))return
      if(id===8254&&![0,3,4].includes(index))return
      if(id===1503&&![0,1,3].includes(index))return
      const floor=visible/Math.max(1,Math.round(visible/3.5))
      main(0,-.274,.109,L,.086,.241,shadow)
      main(0,-.043,.137,L+.035,.098,.24,light)
      for(const side of [-1,1]){
        const u=side*(L*.5-.077),foot=heightAt(a+nz*u+nx*.084,b-nx*u+nz*.084)-fp.top-.11
        main(u,(foot-.31)*.5,.074,.154,-foot-.31,.171,silver)
        fine(u,foot+.203,.084,.194,.457,.207,'#9b9f99')
      }
      if(screen){
        const right=5.6,y=-1.04*floor,wide=16.3,H=2.02*floor
        // 既存の外装の表面は壁から0.645m。端部を包み、細い縦目地に合わせて見付けをつくる。
        for(const s of [-1,1])main(right+s*wide/2,y,.389,.132,H+.13,.692,light)
        main(right,y+H*.5,.4,wide+.22,.109,.73,light)
        main(right,y-H*.5,.604,wide+.15,.114,.29,shadow)
        for(let i=1;i<16;i++)fine(right+wide*(i/16-.5),y,.673,.051,H-.08,.092,i%4?silver:light)
        fine(right,y,.698,wide,.068,.115,'#acb5b3')
        // 本編でひさしに使う位置と高さの式。上端に薄い水切りだけを沿わせる。
        const X=-9.35,ground=heightAt(a+nz*X,b-nx*X)
        const h=Math.min(3.07,floor-.24,fp.top-ground-.24)
        if(ground+2.68<fp.top&&floor>=2.8){
          const y=ground+h-fp.top
          main(X,y-.108,4.539,14.08,.108,.092,shadow)
          main(X,y+.112,4.534,14.13,.148,.11,light)
          for(let j=-4;j<=4;j++)fine(X+j*1.5,y-.215,2.27,.052,.058,4.33,shadow)
        }
      }
      if(id===1503){
        // 草地に向いた既存の外壁に、上下の水切りと窓の左右の押さえを沿わせる。
        fine(0,-.383,.128,L-.06,.075,.201,silver)
        const count=Math.round(L/4.6),pitch=L/count
        for(let i=0;i<count;i++){
          const u=pitch*(i+.5)-L*.5,W=pitch*208/256
          for(let j=0;j<3;j++){
            const y=-floor*(j+108/256)
            fine(u,y-floor*.25-.035,.067,W+.18,.075,.18,'#b7b0a1')
            fine(u,y+floor*.25+.033,.054,W+.16,.068,.136,'#b5ac9d')
            for(const s of [-1,1])fine(u+s*.5*W,y,.045,.063,.51*floor,.112,'#9d9687')
          }
        }
        return
      }
      const bays=Math.max(1,Math.round(L/3.6)),pitch=L/bays
      for(let col=0;col<bays;col++){
        const U=(col+.5)*pitch-L/2
        for(let row=0;row<(clinic?3:2);row++){
          if(screen&&(row===2?U-pitch/2< -2.6:U+pitch/2> -2.6))continue
          const yt=-floor*(row+38/256),yl=-floor*(row+159/256),W=pitch*164/256
          fine(U,yl-.037,.071,W+.22,.079,.178,light)
          fine(U,yt+.049,.044,W+.22,.102,.12,silver)
          for(const s of [-1,1])fine(U+s*W/2,(yl+yt)/2,.059,.093,yt-yl+.03,.145,light)
        }
      }
    })
  }
  eastBuilding(5507,'動物医療センター本館')
  eastBuilding(8254,'臨床獣医学教育研究棟')
  eastBuilding(1503,'炭化プラント棟')
  lawnEdge(k)
  easternMeadow(k)
}

// 骨組みの屋根だけは現在の専用モデルの寸法を使う。上の色は冬の屋根に合わせ、
// 両端が少しずつ垂れる雪の層をかぶせる。モデルの棟と軒は動かさない。
function barnSnow(k,frame){
  const g=k.section('新牛舎・軒先の雪',frame.x,frame.z,frame.angle,frame.base)
  g.mode='plain'
  g.seasons=['winter']
  const {point,ix,done}=facets(k,g)
  const nx=40,nz=28,row=nx+1
  const rim=[],down=[]
  for(let j=0;j<=nz;j++){
    const v=2*j/nz-1
    for(let i=0;i<=nx;i++){
      const u=2*i/nx-1
      const N=.048*Math.sin(i*1.72+j*.248)+.021*Math.cos(j*1.8+i*.42)
      const x=u*(28.688+N),z=v*(20.306+N)
      const top=4.178-4/19.8*Math.abs(z)+.031*Math.sin(j*.6+i*.29)+N*.35
      const a=point(x,top,z,0xf1f6fa,.988+N*.18)
      if(i>0&&j>0)ix.push(a-row-1,a-1,a-row,a-row,a-1,a)
    }
  }
  for(let j=0;j<nz;j++)rim.push(j*row)
  for(let i=0;i<nx;i++)rim.push(nz*row+i)
  for(let j=nz;j>0;j--)rim.push(j*row+nx)
  for(let i=nx;i>0;i--)rim.push(i)
  for(const a of rim){
    const u=2*(a%row)/nx-1,v=2*Math.floor(a/row)/nz-1
    const N=.037*Math.sin(a*1.56)+.022*Math.cos(a*2.3)
    const x=28.548*u,z=20.134*v
    down.push(point(x,3.936-4/19.8*Math.abs(z)+N,z,0xd8e4ef,.944+N))
  }
  for(let i=0;i<rim.length;i++){
    const j=(i+1)%rim.length
    ix.push(rim[j],rim[i],down[j],rim[i],down[i],down[j])
  }
  done()
}

// 同じ季節・同じ並びの小さな形を一度に渡す。草の縁は表裏から見える薄い面。
function facets(k,g){
  const p=[],t=[],ix=[],v=new k.THREE.Color()
  function point(x,y,z,colour,shade=1){
    v.set(colour)
    p.push(x,y,z)
    t.push(v.r*shade,v.g*shade,v.b*shade)
    return p.length/3-1
  }
  function done(){
    if(!ix.length)return
    const geom=new k.THREE.BufferGeometry()
    geom.setAttribute('position',new k.THREE.Float32BufferAttribute(p,3))
    geom.setAttribute('color',new k.THREE.Float32BufferAttribute(t,3))
    geom.setIndex(ix)
    geom.computeVertexNormals()
    k.add(g,geom,null)
  }
  function crown(x,y,z,w,h,d,tint,phase,ground=false){
    // 地面の吹き寄せは裾に向けて厚みをなくす。裾の点は地面より下まで伸ばす。
    if(ground){
      const n=9,center=point(x,y+h,z,tint,1.065)
      for(let r=0;r<3;r++)for(let j=0;j<n;j++){
        const a=phase+2*Math.PI*j/n
        const scale=[.38,.77,1.14][r]*(1+.125*Math.sin(3*a-phase)+.049*Math.sin(5*a+r))
        const u=x+w*(scale*Math.cos(a)-.085*r),v=z+d*scale*Math.sin(a)
        const Y=k.heightAt(...k.offset(g,u,v))-g.base
        const rise=r===2?-.057:h*(r===0?.79:.23)*(1+.1*Math.cos(2*a+phase))
        const base=point(u,Y+rise,v,tint,[1.046,.99,.955][r])
        const next=j===n-1?base+1-n:base+1
        if(r===0)ix.push(center,next,base)
        else ix.push(base-n,next-n,base,base,next-n,next)
      }
      return
    }
    // 下の縁と上の縁で張りを変える。下から見たときも空洞にならない。
    const n=8
    const low=point(x,y-h*.96,z,tint,.64),high=point(x,y+h,z,tint,1.06)
    for(let row=0;row<3;row++){
      const r=[.69,1,.78][row],e=[-.89,-.22,.66][row]
      for(let j=0;j<n;j++){
        const a=j*Math.PI*2/n+phase
        const s=1+.093*Math.sin(3*a+phase)+.047*Math.sin(5*a+row)
        const u=x+w*r*s*Math.cos(a),v=z+d*r*s*Math.sin(a)
        const l=y+h*(e+.095*Math.sin(a*2-row+phase))
        point(u,l,v,tint,[.63,.84,1][row]+.058*Math.sin(a*3+phase))
      }
    }
    for(let j=0;j<n;j++){
      const a=high+1+j,b=high+1+(j+1)%n
      ix.push(low,a,b,high,b+n*2,a+n*2)
      for(let r=0;r<2;r++){
        const u=a+n*r,v=b+n*r
        ix.push(u,u+n,v,v,u+n,v+n)
      }
    }
  }
  return {point,crown,ix,done}
}

function randomSequence(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}

// 木や草の量は季節ごとに作り直さない。寒色から黄褐色への移り変わりを頂点の色で表す。
function tintLeaves(k,g,autumn){
  g.seasons=['spring','summer','autumn']
  let source
  k.season(season=>{
    if(season==='winter')return
    const attr=k.scene.getObjectByName(g.name)?.geometry?.attributes?.color
    if(!attr)return
    source??=attr.array.slice()
    const scale=season==='autumn'?autumn:season==='spring'?[1.29,1.18,1.08]:[1,1,1]
    for(let i=0;i<source.length;i+=3)
      for(let c=0;c<3;c++)attr.array[i+c]=source[i+c]*scale[c]
    attr.needsUpdate=true
  })
}

// 雪原の左から奥へ、小さな刈り込みが切れながら続く。位置は141の見通しと芝地の端から推定。
function lawnEdge(k){
  const road=k.osm.roads[124]
  const [[x,z],[b,j]]=road.pts.slice(8,10).map(p=>k.toXZ(...p))
  const angle=Math.atan2(z-j,b-x),dist=Math.hypot(x-b,z-j)
  const create=label=>{
    const g=k.section('農場を望む芝地・'+label,x,z,angle)
    g.mode='plain'
    return g
  }
  const wood=create('刈り込みの枝'),green=create('刈り込みの葉'),snow=create('枝と根元の雪')
  tintLeaves(k,green,[2.06,.87,.7])
  snow.seasons=['winter']
  snow.cast=false
  const leaves=facets(k,green),caps=facets(k,snow),branches=facets(k,wood)
  // 細枝の途中で太さを変える。三角断面の開いた枝を使い、先端だけ一点に絞る。
  function stem(a,b,r,t,c){
    const {point,ix}=branches
    const ring=([x,y,z],size)=>[
      point(x+size,y,z,c,1.02),
      point(x-size*.5,y,z+.866*size,c,.91),
      point(x-size*.5,y,z-.866*size,c,.98)
    ]
    const lower=ring(a,r)
    const upper=t?ring(b,t):Array(3).fill(point(...b,c,1.04))
    for(let j=0;j<3;j++){
      const n=(j+1)%3
      ix.push(lower[j],upper[j],lower[n])
      if(t)ix.push(lower[n],upper[j],upper[n])
    }
  }
  const rng=randomSequence(19703),drift=a=>(rng()-.5)*2*a
  const flake=randomSequence(16837)
  const tone=[0x597442,0x516c45,0x64804c,0x537146]
  const margin=road.width*.5+1.82
  for(let u=24;u<dist-9;u+=1.56+drift(.22)){
    if(Math.abs(u-57)<1.98)continue
    const v=margin+drift(.14),Y=k.heightAt(...k.offset(wood,u,v))
    const H=1.21+.087*Math.sin(u*.74)+drift(.091),w=.543+drift(.078)
    const top=Y+H,phase=rng()*6.28
    const fork=[u+drift(.071),Y+.231+drift(.07),v+drift(.059)]
    k.beam(wood,[u,Y-.12,v],fork,.062,0x65543e,5,.047)
    const n=5+Math.floor(2*rng())
    const cover=.31+.39*flake()
    for(let q=0;q<n;q++){
      const a=q*6.283/n+phase,c=Math.cos(a),s=Math.sin(a)
      const low=[u+w*.38*c+drift(.086),Y+H*(.44+drift(.089)),v+w*.39*s+drift(.096)]
      const fork2=[u+w*.54*c+drift(.05),Y+H*(.708+drift(.091)),v+w*.56*s]
      const side=[low[0]+drift(.14),low[1]+H*.23,low[2]+drift(.14)]
      stem(fork,low,.036,.026,0x614f42)
      stem(low,fork2,.027,.017,0x715c48)
      stem(low,side,.018,.012,0x695343)
      for(let t=0;t<6;t++){
        const start=t<3?fork2:side,j=t*2.4+a
        const tip=[start[0]+.147*Math.cos(j)+drift(.092),top-.064+drift(.142),start[2]+.15*Math.sin(j)]
        stem(start,tip,.01+drift(.003),0,t%3?0x715d49:0x584d3f)
        // 雪は枝の股と斜めに伸びる小枝にだけ載せる。枝の間から空が透ける。
        if((t===0||t===4)&&flake()<cover*(t===0?1:.29)){
          const amount=.19+flake()*.37
          const centre=start.map((v,i)=>v+(tip[i]-v)*amount)
          const r=.042+.048*flake()
          k.ball(snow,...centre,r*1.15,r*.93,r,0xe7eff5)
          if(t===0)k.beam(snow,start,centre,r*.41,0xdce6ef,3,r*.76)
        }
      }
    }
    leaves.crown(u,top-.304,v,w*1.08,.48,w*1.01,tone[Math.floor(4*rng())],phase)
    for(const s of [-1,1]){
      const h=top-.53+drift(.129)
      leaves.crown(u+.293*s,h,v-.189+drift(.13),w*.71,.364,w*.739,s===1?0x536f42:0x607b48,phase*s*.55)
    }
    if(rng()<.74)caps.crown(u,Y,v-.067,1.16+drift(.28),.23+drift(.076),.72+drift(.12),0xdce7f0,phase,true)
  }
  branches.done()
  leaves.done()
  caps.done()
}

// 既存の木の足元と、道が折れて草地から林に近づく所。幹そのものや種類は増やさない。
function easternMeadow(k){
  const point=p=>k.toXZ(...p)
  const path=k.osm.roads[347].pts.map(point)
  const verge=k.osm.fields[40].pts.map(point)
  const lane=k.osm.roads[348].pts.map(point)
  const [x0,z0]=path[2]
  pathEndColour(k,path)
  const make=(label,seasons)=>{
    const g=k.section('東の並木・'+label,x0,z0)
    g.mode='plain'
    g.seasons=seasons
    return g
  }
  const roots=make('林際の根張り'),grass=make('草地の縁'),snow=make('幹を囲む雪',['winter'])
  const banks=make('小道の両脇の雪',['winter'])
  banks.cast=false
  roots.near=82
  grass.near=74
  grass.double=true
  grass.cast=false
  snow.cast=false
  tintLeaves(k,grass,[1.72,.89,.69])
  const blades=facets(k,grass),caps=facets(k,snow)
  const random=randomSequence(53713),drift=a=>(random()-.5)*2*a
  const ground=(x,z)=>k.heightAt(x+x0,z+z0)
  function distance(line,x,z){
    let best=Infinity
    for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],u=line[i][0]-a,v=line[i][1]-b
      const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)))
      best=Math.min(best,Math.hypot(x-a-u*t,z-b-v*t))
    }
    return best
  }
  // 既存の牧草地の内側に短い葉を寄せる。背丈と色にゆらぎを持たせる。
  function tuft(X,Z,scale){
    const x=X-x0,z=Z-z0
    const angle=random()*6.28,shade=[0x99b451,0xa5b85a,0x91a752,0x859f4d][Math.floor(random()*4)]
    const {point,ix}=blades
    for(let q=0;q<9;q++){
      const a=q*2.4+angle,c=Math.cos(a),s=Math.sin(a),r=random()*.21
      const u=x+r*c,v=z+r*s,bottom=ground(u,v)-.041,h=scale*(.36+drift(.142))
      const w=scale*(.019+random()*.018),lean=.113+random()*.23
      const base=point(u-w*s,bottom,v+w*c,shade,.71)
      point(u+w*s,bottom,v-w*c,shade,.77)
      point(u-w*.7*s+.24*c*lean,bottom+.66*h,v+w*.7*c+.24*s*lean,shade,.93)
      point(u+w*.7*s+.24*c*lean,bottom+.66*h,v-w*.7*c+.24*s*lean,shade,1)
      point(u+c*lean,bottom+h,v+s*lean,shade,1.25)
      ix.push(base,base+2,base+1,base+2,base+3,base+1,base+2,base+4,base+3)
    }
  }
  // 牧草地の輪郭は曲折があるので、根元が境の外へ出ないかをその場で確かめる。
  function inside(x,z){
    let hit=false
    for(let j=1;j<verge.length;j++){
      const [a,b]=verge[j-1],[c,d]=verge[j]
      if((b>z)!==(d>z)&&a+(z-b)*(c-a)/(d-b)>x)hit=!hit
    }
    return hit
  }
  // 林沿いの牧草の群れ。道が西へ折れる所では手前を空ける。
  for(let j=6;j<12;j++){
    const [a,b]=verge[j],u=verge[j+1][0]-a,v=verge[j+1][1]-b
    const length=Math.hypot(u,v)
    for(let s=2.1;s<length-1;s+=4.8+random()*5.3){
      const band=1.45+random()*.88,count=4+Math.floor(random()*7)
      const X=a+(u*s-v*band)/length,Z=b+(v*s+u*band)/length
      if(j>6&&inside(X,Z)&&distance(path,X,Z)>5.3){
        const phase=s*.73+band
        caps.crown(X-x0,k.heightAt(X,Z),Z-z0,.94+.18*Math.cos(phase),.22+.12*Math.sin(phase),
          2.48+.71*Math.cos(phase*2),0xe3ecf3,phase,true)
      }
      for(let q=0;q<count;q++){
        const t=s+drift(1.93),w=band+drift(.94)
        const x=a+(u*t-v*w)/length,z=b+(v*t+u*w)/length
        if(inside(x,z)&&distance(path,x,z)>2.4)tuft(x,z,.96+drift(.27))
      }
    }
  }
  // 雪の裾は地面へ埋める。冬の草地で雪が独立した板に見えないよう、
  // 小道の外で断面の山と裾を連ね、曲がり角の前では自然に途切れさせる。
  const bank=facets(k,banks)
  const profile=[[0,-.055,.993],[.19,.59,.948],[.34,.93,1.022],[.54,.76,1.058],[.78,.23,1.008],[1,-.052,.978]]
  function snowEdge(a,b,u,v,L,side,phase){
    const first=7.1+1.05*phase,last=L-8.4-phase*.31,N=Math.ceil((last-first)/.91)
    const width=(k.osm.roads[347].width??2.2)/2
    const {point,ix}=bank
    for(let i=0;i<=N;i++){
      const run=first+(last-first)*i/N,t=run+phase*3.79
      const scale=Math.min(1,i/4,(N-i)/4)
      const drift=.13+.062*Math.sin(t*.425)+.048*Math.sin(t*.21+phase)+.028*Math.cos(t*1.16)
      const H=Math.max(.028,drift+.027*Math.cos(t*1.73))*scale
      const span=1.04+.3*Math.sin(t*.32)+.19*Math.cos(t*.87)+.66*H
      const shoulder=width+.142+.05*Math.cos(t*.61)+.032*Math.sin(t*1.41)
      for(let j=0;j<profile.length;j++){
        const [q,r,c]=profile[j],w=side*(shoulder+q*span)
        const x=a+(run*u-v*w)/L,z=b+(run*v+u*w)/L
        const rise=r<0?r:H*r-.066*(1-scale)
        const n=point(x-x0,k.heightAt(x,z)+rise,z-z0,0xe2ecf5,c)
        if(!j||!i)continue
        const m=n-profile.length
        if(side>0)ix.push(m-1,m,n-1,n-1,m,n)
        else ix.push(m-1,n-1,m,n-1,n,m)
      }
    }
  }
  for(let j=0;j<2;j++){
    const [a,b]=path[j],u=path[j+1][0]-a,v=path[j+1][1]-b,L=Math.hypot(u,v)
    for(const s of [-1,1])snowEdge(a,b,u,v,L,s,j*1.7+s*.94)
    for(let t=9;t<L-8;t+=8+random()*12){
      const side=random()>.51?1:-1
      for(let n=0;n<6;n++){
        const run=t+drift(2.3),w=side*(2.64+drift(.46))
        const x=a+(run*u-v*w)/L,z=b+(run*v+u*w)/L
        if(inside(x,z)&&distance(path,x,z)>2.14)tuft(x,z,.71+drift(.2))
      }
    }
  }
  // 小道の終端は草地と建物の境。壁沿いに道を延ばさず、芝の縁に低い起伏を残す。
  const [a,b]=path[0],length=Math.hypot(path[1][0]-a,path[1][1]-b)
  const ux=(path[1][0]-a)/length,uz=(path[1][1]-b)/length
  const edgeRandom=randomSequence(4761)
  for(let s=-11;s<=5;s+=.54+edgeRandom()*.43){
    const v=s,run=-.7*v+.83+.39*edgeRandom()
    const x=a+run*ux-v*uz,z=b+run*uz+v*ux
    if(inside(x,z)&&distance(path,x,z)>1.85)tuft(x,z,.58+.31*edgeRandom())
  }
  for(let s=-10;s<4;s+=1.05+edgeRandom()*.61){
    const run=-.7*s-2.18+.18*edgeRandom()
    const x=a+run*ux-s*uz,z=b+run*uz+s*ux
    if(distance(path,x,z)>2.58)
      caps.crown(x-x0,k.heightAt(x,z),z-z0,1.06,.18+.122*edgeRandom(),.78,0xe0eaf4,s,true)
  }
  let count=0
  k.woodland?.forEachTree?.((X,Z,broadleaf)=>{
    if(count>=39||X<50||X>180||Z< -85||Z>191)return
    const toPath=distance(path,X,Z),toLane=distance(lane,X,Z)
    if(toPath<3.55||toLane<5.16||Math.min(toPath,toLane)>19)return
    count++
    const x=X-x0,z=Z-z0,Y=ground(x,z)
    const start=random()*6.28
    const bark=broadleaf?0x665947:0x594d40
    for(let i=0;i<4;i++){
      const a=start+i*1.57+drift(.42),d=.78+drift(.22)
      const dx=Math.cos(a)*d,dz=Math.sin(a)*d
      const knee=[x+.42*dx,ground(x+.42*dx,z+.42*dz)+.054,z+.42*dz]
      k.beam(roots,[x,Y+.24+random()*.124,z],knee,.108,bark,4,.067)
      k.beam(roots,knee,[x+dx,ground(x+dx,z+dz)-.045,z+dz],.068,bark,4,.021)
    }
    caps.crown(x-.14,Y,z+.12,1.06+random()*.33,.19+random()*.16,.85+random()*.61,0xd9e5ef,start,true)
  })
  blades.done()
  caps.done()
  bank.done()
}

// 草地の末端では、元の小道の色を数mかけて薄くする。
// 地形の三角形ごとに同じ傾きで色を重ねる。道幅、地形、当たり、周囲の材質は変えない。
function pathEndColour(k,path){
  const {terrain,THREE:T}=k
  if(!terrain)return
  const {x0,z0,dx,dz,nx,nz}=terrain
  const [[x,z],[u,v]]=path
  const g=k.section('東の並木・小道末端の色',x,z,Math.atan2(z-v,u-x))
  g.cast=false
  g.mode='plain'
  g.near=70
  const p=[],ix=[],alpha=[],shade=[]
  const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
  const corner=(t,d)=>{
    const [X,Z]=k.offset(g,t,d)
    return [(X-x0)/dx,(Z-z0)/dz,t,d]
  }
  const paint=poly=>{
    if(poly.length<3)return
    const a=poly[0]
    for(let i=2;i<poly.length;i++){
      const b=poly[i-1],c=poly[i]
      if((b[3]-a[3])*(c[2]-a[2])-(b[2]-a[2])*(c[3]-a[3])<1e-8)continue
      for(const node of [a,b,c]){
        const [X,Z,t,d]=node
        if(node[4]===undefined){
          node[4]=p.length/3
          p.push(t,k.heightAt(x0+X*dx,z0+Z*dz)+.009,d)
          const grain=Math.cos(7.2*d+3*t)*Math.sin(4.3*t-1.8*d)
          const edge=t+.65*d+.27*grain
          const fade=(1-smooth((edge-.21)/6.8))*smooth((t+.73)/.64)
          alpha.push(fade*smooth((1.54-Math.abs(d))/.39))
          shade.push(1+.064*grain)
        }
        ix.push(node[4])
      }
    }
  }
  for(let i=0;i<23;i++)for(let j=0;j<10;j++){
    const t=-.74+i*.393,d=-1.55+j*.31
    k.terrainFaces([corner(t,d),corner(t,d+.31),corner(t+.393,d+.31),corner(t+.393,d)],nx,nz,paint)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  k.add(g,geo,0xffffff)
  let ink
  k.season(look=>{
    const m=k.scene.getObjectByName(g.name)
    if(!m)return
    if(!ink){
      m.material=Object.assign(m.material.clone(),{
        transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
      })
      ink=new T.BufferAttribute(new Float32Array(alpha.length*4),4)
      m.geometry.setAttribute('color',ink)
    }
    const colour=new T.Color(({winter:0xe1ecf6,autumn:0xa89b5c,spring:0x89ab5b})[look]??0x7ea050)
    for(let i=0;i<alpha.length;i++){
      const s=shade[i]
      ink.setXYZW(i,colour.r*s,colour.g*s,colour.b*s,alpha[i]*(look==='winter'?.94:.87))
    }
    ink.needsUpdate=true
  })
}
