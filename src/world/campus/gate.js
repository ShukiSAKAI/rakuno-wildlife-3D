// 正門B。道路122が国道沿いの歩道と接する点を起点に、案内所を向く。
// 距離は道路に沿って測り、右を正とする。撮影地点は使わない。
export default function build(k) {
  const { THREE: T, osm, toXZ, section, box, ball, beam, cyl, block, heightAt, offset, local, add } = k
  const route = osm.roads[122].pts.slice(4, 9).reverse().map(p => toXZ(...p))
  const [x0,z0] = route[0]
  const angle = -Math.atan2(route[1][1]-z0, route[1][0]-x0)
  const part = (name,seasons,near) => {
    const g = section('正門B・'+name,x0,z0,angle)
    if (seasons) g.seasons = seasons
    if (near) g.near = near
    g.mode = 'plain'
    return g
  }
  const winter = ['winter']
  const stone = part('二本の門柱と開いた柵')
  const fittings = part('門の金具と標識',null,88)
  const frost = part('門と待合所の積雪',winter)
  frost.cast = fittings.cast = false
  const line = route.map(([x,z])=>local(stone,x,z))
  let length=0
  const segments = line.slice(1).map(([u,w],i)=>{
    const [x,z]=line[i], l=Math.hypot(u-x,w-z)
    const seg={x,z,u:(u-x)/l,v:(w-z)/l,start:length,end:length+l}
    length+=l
    return seg
  })
  const along = (t,v=0)=>{
    const s=segments.find(s=>s.end>=t) || segments.at(-1)
    return [s.x+(t-s.start)*s.u-v*s.v,s.z+(t-s.start)*s.v+v*s.u]
  }
  const ground = (x,z)=>heightAt(...offset(stone,x,z))
  const TAU=2*Math.PI, white='#eaf5ff', ice='#d3e3f7', zinc='#768186', metal='#403b36'
  const random = seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const tint=new Map()
  const color=c=>{if(!tint.has(c))tint.set(c,new T.Color(c));return tint.get(c)}
  // 輪郭のつながる面では頂点を共有する。コンクリートの角と面は別にする。
  function surface(g) {
    const pos=[],colors=[],indices=[]
    function vertex(x,y,z,c,tone=1) {
      const i=pos.length/3, ink=color(c)
      pos.push(x,y,z)
      colors.push(ink.r*tone,ink.g*tone,ink.b*tone)
      return i
    }
    function join(first,next,loop=false) {
      for(let i=0;i<first.length-(loop?0:1);i++) {
        const j=(i+1)%first.length
        indices.push(first[i],first[j],next[j],first[i],next[j],next[i])
      }
    }
    function finish() {
      if (!indices.length) return
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      geo.setIndex(indices)
      geo.computeVertexNormals()
      add(g,geo,null)
    }
    return {vertex,join,indices,finish}
  }

  const shell=surface(stone), wear=random(504)
  for(const side of [-1,1]) {
    const x=10.04,z=side<0?-4.72:5.05,y=ground(x,z)
    const h=9.32
    const core='#777672', cap='#565754'
    box(stone,x,y+3.725,z,.699,8.05,.699,core)
    box(stone,x,y+8.524,z,.785,1.59,.785,cap)
    block(stone,x,z,.765,.765,y-.29,y+h)
    for(const [nx,nz] of [[-1,0],[0,-1],[1,0],[0,1]]) {
      // 色の濃い目地は石の段ごとに少しだけ奥へ引っ込む。
      const at=(a,d)=>[x+nx*d+nz*a,z+nz*d-nx*a]
      for(const [lo,hi,base,top] of [
        [-.23,1.48,'#acaba6','#aeaeaa'],[1.493,2.61,'#adaca7','#999995'],
        [2.627,4.91,'#91908b','#888784'],[4.937,6.32,'#95938f','#8f8e8a'],
        [6.332,7.72,'#93928e','#81807d'],[7.755,h,'#7d7b78','#52524e']
      ]) {
        const head=hi===h, low=[],high=[],n=head?13:5
        for(let i=0;i<=n;i++) {
          const a=(i/n-.5)*(head ? .79 : .622), [u,v]=at(a,head ? .394 : .373)
          const shade=.948+wear()*.104
          low.push(shell.vertex(u,y+lo,v,base,shade))
          high.push(shell.vertex(u,y+hi,v,top,head ? .7+wear()*.56 : shade))
        }
        shell.join(low,high)
      }
    }
    for(const corner of [-1,1])for(const edge of [-1,1]){
      box(stone,x+corner*.332,y+3.74,z+edge*.332,.065,7.99,.065,'#817f77')
      box(stone,x+corner*.29,y+3.74,z+edge*.371,.019,7.98,.012,'#605e56')
      box(stone,x+corner*.371,y+3.74,z+edge*.29,.012,7.98,.019,'#605e56')
    }
    for(const [b,r,c] of [[2.62,.782,'#565450'],[4.921,.772,'#474642'],[7.735,.788,'#56534e']])
      box(stone,x,y+b,z,r,.024,r,c)
    // 黒い縦長の銘板。写真から文字や校章を写さない。
    box(stone,x-.383,y+3.77,z,.023,2.246,.365,'#4d463a')
    box(stone,x-.401,y+3.77,z,.017,2.197,.326,'#252627')
    for (const dz of [-.14,.14])for (const dy of [-1.056,1.056])
      cyl(fittings,x-.412,y+3.77+dy,z+dz,.009,.009,.009,'#a69b7d',6,0,0,Math.PI*.5)
    // 柵は通りとほぼ平行。鎖も道路側に垂れ下がらない。
    const u=x+.24,v=z-side*.438, a=side*.044,c=Math.cos(a),s=Math.sin(a)
    const hinge=(d,dy,w=0)=>[u+c*d+s*w,y+dy,v-s*d+c*w]
    const rail=(g,d,dy,w,l,b,r,ink)=>box(g,...hinge(d,dy,w),l,b,r,ink,a)
    for(const b of [.61,1.06]) {
      rail(stone,1.79,b,0,3.6,.054,.056,metal)
      rail(fittings,.02,b,0,.13,.15,.133,'#3a3530')
    }
    for(let i=0;i<8;i++)rail(stone,i*.505,.837,0,.032,.432,.038,i%2?zinc:metal)
    for(let j=0;j<7;j++)rail(stone,3.568,.015+j*.17,0,.092,.172,.092,j%2?'#dfb54f':'#383633')
    for(const [d,width,col] of [[.925,1.324,'#d8ddcd'],[3.01,.855,'#dde3e5']]){
      rail(stone,d,.84,0,width,.486,.071,'#726f67')
      rail(stone,d,.84,0,width-.059,.423,.078,col)
    }
    const red='#ad4040'
    for(const [r,w,col] of [[.327,.047,red],[.266,.056,'#eee9db']])
      cyl(stone,...hinge(2.09,.837),r,r,w,col,16,a,Math.PI/2)
    for(const sign of [-1,1])for(const face of [-1,1])
      box(fittings,...hinge(2.09,.837,face*.034),.54,.042,.015,red,a,0,sign*.77)
    beam(fittings,hinge(0,2.47),hinge(2.8,1.09),.011,'#484947',4)
    box(fittings,...hinge(.003,2.48),.125,.118,.162,metal,a)
    block(stone,u+c*1.79,v-s*1.79,3.7,.102,y-.16,y+1.075,a)
    ball(frost,x,y+.085,z,.804,.2,.72,white,1)
    ball(frost,x,y+2.653,z+side*.28,.37,.036,.13,white,0)
  }
  shell.finish()
  const stakeY=ground(14.66,8.36)
  for(let j=0;j<6;j++)cyl(frost,14.66,stakeY+.153+j*.28,8.36,.054,.054,.281,j%2?'#bd4148':white,7)

  const bus=part('国道の待合所と停留所')
  const walk=osm.roads[806].pts.map(p=>local(bus,...toXZ(...p)))
  const [ax,az]=walk[1], [bx,bz]=walk[2]
  const atStop=v=>ax+(bx-ax)*(v-az)/(bz-az)
  const stopZ=-40.77,stopX=atStop(stopZ)-2.824,base=ground(stopX,stopZ)
  const brown='#503d38', trim='#382e2d', panels='#735244'
  const shelter=(g,u,y,v,w,h,d,col)=>box(g,stopX+u,base+y,stopZ+v,w,h,d,col)
  const barrier=(u,v,w,d)=>block(bus,stopX+u,stopZ+v,w,d,base-.34,base+2.365)
  shelter(bus,0,-.084,0,1.805,.285,3.49,'#888881')
  block(bus,stopX,stopZ,1.805,3.49,base-.2265,base+.0585)
  shelter(bus,0,2.461,0,1.925,.145,3.638,trim)
  shelter(bus,0,2.521,0,1.97,.037,3.675,'#65615c')
  shelter(bus,0,2.378,0,1.726,.056,3.39,'#c8bfb0')
  barrier(-.791,0,.067,3.3)
  shelter(bus,-.79,.423,0,.054,.686,3.26,panels)
  for (const side of [-1,1]) {
    barrier(0,side*1.616,1.62,.065)
    barrier(.79,side*1.066,.063,1.116)
    shelter(bus,0,.422,side*1.616,1.58,.68,.049,panels)
    shelter(bus,.79,.422,side*1.06,.048,.68,1.084,panels)
    for(const level of [.097,.758,2.332]) {
      shelter(bus,0,level,side*1.616,1.64,.065,.071,trim)
      if(side<0 || level>2)shelter(bus,side*.79,level,0,.069,.06,3.26,brown)
      if(level<2)shelter(bus,.79,level,side*1.065,.066,.065,1.105,trim)
    }
    for(const u of [-.79,0,.79])shelter(bus,u,1.208,side*1.616,.059,2.37,.06,brown)
    for(const u of [-.79,.79])shelter(bus,u,1.209,side*.527,.052,2.39,.062,trim)
    for(const u of [-.57,-.27])shelter(bus,u,.243,side*.914,.049,.41,.067,metal)
  }
  for(const u of [-.61,-.43,-.25])shelter(bus,u,.478,0,.151,.085,2.6,brown)
  block(bus,stopX-.422,stopZ,.511,2.61,base+.05,base+.524)
  // 薄いガラスを一枚の描画にまとめ、内側からも外の道が見えるようにする。
  const glass=[],ix=[]
  function pane(a,b,u,v){
    const n=glass.length/3
    for(const dy of [.77,2.336])glass.push(stopX+a,base+dy,stopZ+b,stopX+u,base+dy,stopZ+v)
    ix.push(n,n+1,n+3,n,n+3,n+2)
  }
  pane(-.79,-1.614,-.79,1.614)
  for(const side of [-1,1]){
    pane(-.79,side*1.614,.79,side*1.614)
    pane(.79,side*1.614,.79,side*.522)
  }
  const panes=new T.BufferGeometry()
  panes.setAttribute('position',new T.Float32BufferAttribute(glass,3))
  panes.setIndex(ix)
  panes.computeVertexNormals()
  const glassMat=new T.MeshLambertMaterial({color:'#a4bec8',side:T.DoubleSide,transparent:true,opacity:.303,depthWrite:false,forceSinglePass:true})
  function extraMesh(geo,material,name,world=false) {
    geo.computeBoundingSphere()
    const m=new T.Mesh(geo,material)
    m.name='正門B・'+name
    if(!world){
      m.position.set(x0,0,z0)
      m.rotation.y=angle
    }
    m.userData.campusScenery=true
    m.matrixAutoUpdate=false
    m.updateMatrix()
    m.raycast=()=>{}
    k.scene.add(m)
    return m
  }
  extraMesh(panes,glassMat,'待合所のガラス')
  // 軒先から少しせり出した雪。上端は丸く、端の厚さを場所によって変える。
  const roof=surface(frost), edge=q=>Math.sign(q)*Math.abs(q)**.32
  let prev
  for(const [w,h,d,col] of [[.998,2.527,1.853,ice],[1.036,2.67,1.91,ice],[.945,2.819,1.773,white],[.753,2.889,1.42,white]]){
    const ring=[]
    for(let j=0;j<24;j++){
      const a=-j*TAU/24, dip=.017*Math.sin(a*5.32)+.022*Math.cos(a*3)
      ring.push(roof.vertex(stopX+w*edge(Math.cos(a)),base+h+dip,stopZ+d*edge(Math.sin(a)),col))
    }
    if(prev)roof.join(prev,ring,true)
    prev=ring
  }
  const top=roof.vertex(stopX-.086,base+2.929,stopZ+.175,white)
  for(let i=0;i<prev.length;i++)roof.indices.push(prev[i],prev[(i+1)%prev.length],top)
  roof.finish()
  for(const side of [-1,1]){
    ball(frost,stopX-.04,base+.003,stopZ+side*1.68,1.054,.239,.455,white,1)
    ball(frost,stopX+.809,base+.014,stopZ+side*1.239,.347,.167,.569,white,1)
  }
  // 標識の面は歩道を進む方向から読める向き。文字と路線名は写さない。
  const sz=stopZ+6.35,sx=atStop(sz)-1.894,sy=ground(sx,sz)
  for(const u of [-.29,.29])cyl(bus,sx+u,sy+1.026,sz,.02,.023,2.25,brown,7)
  box(bus,sx,sy+1.427,sz,.634,1.259,.074,trim)
  for(const [level,hue,h]of [[.949,'#e1c44e',.264],[1.196,'#27648a',.161],[1.57,'#e0dac8',.54],[1.954,'#ccac37',.184]])
    box(bus,sx,sy+level,sz,.54,h,.083,hue)
  cyl(bus,sx,sy+.704,sz,.266,.266,.038,'#304546',16,0,Math.PI/2)
  cyl(bus,sx,sy+.704,sz,.238,.238,.048,'#ddd9c7',16,0,Math.PI/2)
  box(bus,sx,sy+2.072,sz,.674,.068,.166,'#356776')
  block(bus,sx,sz,.672,.08,sy-.1,sy+2.15)

  const lights=part('六角の街灯')
  lights.mode='architecture'
  lights.warm=true
  const iron='#384f4d', hood='#334745'
  const lamps=[[19.8,-8.07],[53.2,-8.08],[86.1,-7.76],[119.9,-7.36],[146,-6.96],[176,-6.34]]
  for (const [t,v] of lamps) {
    const [x,z]=along(t,v), y=ground(x,z)
    function piece(dy,top,base,h,ink,n=7,light=0) {
      cyl(lights,x,y+dy,z,top,base,h,ink,n,0,0,0,light)
    }
    piece(.138,.112,.141,.43,hood)
    piece(1.7,.057,.084,2.99,iron)
    piece(3.071,.078,.099,.185,hood)
    piece(3.24,.105,.055,.161,iron)
    piece(3.324,.14,.119,.056,hood,6)
    piece(3.546,.228,.129,.396,'#cddce6',6,237)
    for(let j=0;j<6;j++){
      const a=j*TAU/6, cx=Math.sin(a),cz=Math.cos(a)
      beam(lights,[x+.133*cx,y+3.33,z+.133*cz],[x+.237*cx,y+3.759,z+.237*cz],.0165,hood,4)
    }
    piece(3.762,.271,.266,.047,hood,6)
    piece(3.837,.15,.275,.112,'#425654',6)
    piece(3.958,.035,.154,.14,hood,6)
    piece(4.092,.005,.044,.137,'#435551',6)
    block(lights,x,z,.155,.155,y-.2,y+3.32)
  }
  // 柵の奥に板と丸い標識。道路の有効幅は変えずに雪山の後ろに納める。
  for(const [s,v,type] of [[27.4,-8.24,0],[35.44,-7.48,1],[70.3,-8.13,2]]) {
    const [x,z]=along(s,v), y=ground(x,z)
    if(!type){
      for(const side of [-1,1])box(stone,x,y+1.134,z+side*.605,.077,2.575,.077,metal)
      box(stone,x,y+1.827,z,.084,1.283,1.265,metal)
      box(stone,x-.048,y+1.827,z,.022,1.175,1.17,'#dadacd')
      block(stone,x,z,.09,1.292,y-.2,y+2.5)
    }else{
      cyl(stone,x,y+1.381,z,.021,.039,2.982,zinc,6)
      const disk=(dy,r,d,col)=>cyl(stone,x,y+dy,z,r,r,d,col,16,0,0,Math.PI/2)
      disk(2.671,.284,.054,'#a44244')
      disk(2.671,.214,.066,type===1?'#deded9':'#bd6260')
      if(type===1){
        disk(2.042,.279,.055,'#9e3f44')
        disk(2.042,.23,.065,'#345170')
        for(const a of [-.77,.77])box(fittings,x-.036,y+2.042,z,.014,.485,.052,'#a44244',0,a)
      }else box(stone,x-.035,y+2.671,z,.017,.135,.54,'#f0e6dd')
      block(stone,x,z,.086,.086,y-.2,y+2.39)
    }
  }

  const racks=part('原っぱの格子板')
  const cells=part('格子板の細い桟',null,91)
  cells.cast=false
  const grid=surface(cells)
  const wallAngle=.762, C=Math.cos(wallAngle), S=Math.sin(wallAngle)
  for(const [cx,cz,count,shift] of [[49,51.4,13,0],[58.6,59,11,1]]) {
    const pitch=2.093
    const point=(u,v)=>[cx+C*u+S*v,cz-S*u+C*v]
    for(let j=0;j<=count;j++) {
      const u=(j-count*.5)*pitch
      const [x,z]=point(u,0), b=ground(x,z)
      box(racks,x,b+1.222,z,.078,2.746,.103,'#737c83',wallAngle)
      if(j===count) continue
      const [p,q]=point(u+pitch*.5,0), y=ground(p,q)
      const boxAt=(h,w,height,thick,col)=>box(racks,p,y+h,q,w,height,thick,col,wallAngle)
      boxAt(1.512,2.029,1.962,.071,(j+shift)%3?'#313e50':'#374456')
      for(const dy of [.544,1.512,2.478])boxAt(dy,pitch-.043,.053,.09,'#7c8993')
      block(racks,p,q,pitch,.1,y+.52,y+2.529,wallAngle)
      // 近い列にだけ細い格子を載せる。背面の補強は支柱と同じ色。
      const strip=(lo,hi,from,to,v,ink)=>{
        const corners=[]
        for(const du of [from,to]) {
          const [a,d]=point(u+pitch*.5+du,v)
          corners.push([grid.vertex(a,y+lo,d,ink),grid.vertex(a,y+hi,d,ink)])
        }
        if(v<0)grid.join(corners[0],corners[1])
        else grid.join(corners[1],corners[0])
      }
      if(!shift){
        for(const dx of [-.76,-.50,-.25,0,.25,.50,.76])
          strip(.565,2.454,dx-.009,dx+.009,-.04,'#67747f')
        for(const dz of [.781,1.017,1.263,1.754,1.996,2.24])
          strip(dz-.01,dz+.01,-1.01,1.01,-.041,'#687580')
      }
      for(const dy of [.803,2.186])strip(dy-.03,dy+.03,-1,1,.041,'#757f85')
    }
  }
  grid.finish()

  // 球状に刈った株を不揃いにし、雪の縁は株ごとに上下させる。
  const hedge=part('丸い刈り込み')
  const hedgeSnow=part('刈り込みの雪',winter)
  hedgeSnow.cast=false
  const bushes=surface(hedge), hats=surface(hedgeSnow), jitter=random(208)
  const clumps=[
    [21.3,-9.75,1.26,2.18],[24.4,-9.26,.96,1.58],[32.2,-9.31,1.35,2.78],
    [41.4,-9.23,.96,1.53],[46.25,-8.92,1.11,1.74],[49.7,-9.02,1.464,2.716],
    [61.3,-9.47,1.14,1.81],[77.6,-9.58,1.21,2.195],[81.2,-9.14,.85,1.28],
    [94.5,-9.23,1.36,2.395],[101.17,-8.85,.937,1.503],
    [124.4,-8.6,1.492,2.799],[136.75,-8.47,1.134,2.197],
    [150.4,-8.11,1.368,2.705],[163.35,-7.865,1.27,2.338],

    [171.7,-7.78,.967,1.432],[181.71,-7.66,.959,1.115]
  ]
  for (const [s,v,r,h] of clumps) {
    const [x,z]=along(s,v), y=ground(x,z), n=s<85?16:12, tilt=(jitter()-.5)*.26
    const widths=Array.from({length:n},()=>.955+jitter()*.1)
    const fringe=Array.from({length:n},(_,j)=>.039*Math.cos(j*TAU*3/n+s)-.076*jitter())
    function layer(target,profile,shade) {
      let prev
      for(const [k,[level,w,col,light]] of profile.entries()) {
        const ring=[]
        for(let j=0;j<n;j++){
          const a=-j*TAU/n+.046*Math.sin(k*.82+s), f=w*r*widths[j]*(.969+jitter()*.062)
          const dy=shade&&k===0?fringe[j]:.034*(jitter()-.49)
          const tone=shade ? .961+.075*jitter() : .796+.413*jitter()
          ring.push(target.vertex(x+f*Math.cos(a)+tilt*level,y+h*(level+dy),z+.936*f*Math.sin(a),col,light*tone))
        }
        if(prev)target.join(prev,ring,true)
        prev=ring
      }
      const tip=target.vertex(x+tilt,y+h*(shade?1.088:1),z,shade?white:'#666f4d')
      for(let j=0;j<n;j++)target.indices.push(prev[j],prev[(j+1)%n],tip)
    }
    layer(bushes,[[-.072,.42,'#505b46',.58],[.13,.781,'#505b46',.82],[.413,1,'#505b46',1],[.675,.976,'#596341',.98],[.868,.711,'#596341',1.12],[.967,.355,'#666f4d',1]],false)
    layer(hats,[[.863,.799,ice,.98],[.939,.688,white,1],[1.037,.434,white,1.01]],true)
    block(hedge,x,z,1.31*r,1.31*r,y-.15,y+.838*h)
  }
  bushes.finish()
  hats.finish()
  // 幹の位置を二重にしない。国道側の待合所も、歩道を越えた外に幹を置く。
  const roots=[]
  k.woodland?.forEachTree?.((x,z)=>{
    const [u,v]=local(stone,x,z)
    if(u>-42&&u<198&&v>-60&&v<58)roots.push([u,v])
  })
  const trees=part('並木の幹と枝'), wood=surface(trees)
  const green=part('落葉樹の葉',['spring','summer','autumn'])
  const leaves=[], shades=[
    ['#98ad67','#afbf6d','#89a45f'],['#647c43','#708d50','#537944'],['#b7773c','#c3954a','#995c36']
  ]
  k.season(season=>{
    if(season==='winter')return
    const ink=k.scene.getObjectByName(green.name)?.geometry.attributes.color
    if(!ink)return
    const palette=shades[season==='spring'?0:season==='autumn'?2:1].map(color)
    let i=0
    for(const [last,idx]of leaves) {
      const c=palette[idx]
      while(i<last)ink.setXYZ(i++,c.r,c.g,c.b)
    }
    ink.needsUpdate=true
  })
  const vec=(x,y,z)=>new T.Vector3(x,y,z)
  // 「forest:leaves」には広葉樹もある。雪の載り方を持つ針葉だけから模様を借りる。
  // 見通し処理などで材質の識別名に末尾が加わる場合もある。
  let needles=null
  k.scene.traverse(node=>{
    if(needles||!node.material?.map)return
    if(node.geometry?.attributes?.branchSnow ||
      (node.name==='forest:leaves' && node.material.customProgramCacheKey?.()?.startsWith('woodland-branch-snow')))
      needles=node.material.map
  })
  const twigMaterial=k.scene.getObjectByName('冬の枝先')?.material
  const tips=[],tipUV=[],tipIdx=[],fir=[],firUV=[],firColors=[],firIdx=[]
  function textured(p,uv,idx,material,name,colors) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(colors)geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return extraMesh(geo,material,name)
  }
  // 曲がりながら先細りする幹。断面の角度を保ち、根元を地面の下まで伸ばす。
  function limb(points,radii,n,c,phase=0) {
    let last,axis=vec(1,0,0)
    for(let i=0;i<points.length;i++) {
      const p=points[i],r=radii[i]
      const dir=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize()
      if(Math.abs(axis.dot(dir))>.95) axis=vec(0,0,1)
      const side=vec(0,0,0).crossVectors(dir,axis).normalize()
      axis=vec(0,0,0).crossVectors(side,dir)
      const ring=[]
      for(let j=0;j<n;j++){
        const a=phase+j*TAU/n
        const q=p.clone().addScaledVector(axis,r*Math.cos(a)).addScaledVector(side,r*Math.sin(a))
        ring.push(wood.vertex(q.x,q.y,q.z,c,.92+.162*Math.cos(3*a+phase*.37)))
      }
      if(last)wood.join(last,ring,true)
      last=ring
    }
    for(let j=1;j<n-1;j++)wood.indices.push(last[0],last[j],last[j+1])
  }
  // 前の区間で作った枝先を使い、細い枝の隙間にも空を残す。
  function spray(p,d,len,u,rand) {
    if(!twigMaterial)return
    const cross=vec(Math.cos(u),.07,Math.sin(u)).cross(d).normalize()
    const tile=Math.floor(rand()*4),start=tips.length/3
    for(const t of [.014,.985])for(const j of [.014,.985]){
      const q=p.clone().addScaledVector(d,(t-.032)*len).addScaledVector(cross,(j-.5)*len*1.15)
      tips.push(q.x,q.y,q.z)
      tipUV.push(((tile%2)+j)/2,((tile>>1)+t)/2)
    }
    tipIdx.push(start,start+1,start+3,start,start+3,start+2)
  }
  function trunk(t,v,r) {
    const [x,z]=along(t,v)
    if(roots.some(([u,w])=>(x-u)**2+(z-w)**2<2.66**2))return null
    roots.push([x,z])
    const y=ground(x,z)
    block(trees,x,z,r*1.74,r*1.74,y-.31,y+2.31)
    return [x,y,z]
  }
  function deciduous(t,v,h,r,span,seed) {
    const origin=trunk(t,v,r)
    if(!origin)return
    const [x,y,z]=origin, rand=random(seed), wobble=a=>(rand()-.5)*a*2
    const pts=[vec(x,y-.273,z),vec(x+wobble(.1),y+.18*h,z+wobble(.09)),
      vec(x+wobble(.19),y+.37*h,z+wobble(.1)),vec(x+wobble(.15),y+.49*h,z+wobble(.14))]
    const dark=seed%2?'#604e45':'#69584c'
    limb(pts,[r*1.19,r,r*.866,r*.72],7,dark,seed)
    const n=h<7?5:7
    for(let i=0;i<n;i++){
      const a=i*2.399+seed+wobble(.31), px=Math.cos(a),pz=Math.sin(a)
      const joint=pts[2].clone().lerp(pts[3],Math.min(i*.37,.99))
      const reach=span*(.49+rand()*.483)
      const elbow=joint.clone().add(vec(px*reach*.46,h*(.109+wobble(.044)),pz*reach*.46))
      const knuckle=elbow.clone().add(vec(Math.cos(a+.34)*reach*.34,.14*h,Math.sin(a+.34)*reach*.34))
      const tip=knuckle.clone().add(vec(px*reach*.17,h*(.103+wobble(.04)),pz*reach*.17))
      limb([joint,elbow,knuckle,tip],[r*.54,r*.428,r*.233,.026],4,dark,a)
      const fork=a-.95+wobble(.4), up=vec(Math.cos(fork),1.18+wobble(.41),Math.sin(fork)).normalize()
      const off=elbow.clone().addScaledVector(up,h*(.219+wobble(.039)))
      limb([elbow,off],[r*.244,.012],3,dark,fork)
      spray(off,up,h*(.254+wobble(.067)),fork+.947,rand)
      for(const j of [-1,1]){
        const b=a+j*(.95+wobble(.42)),o=j>0?tip:knuckle
        const rise=vec(Math.cos(b)*.68,.9+wobble(.26),Math.sin(b)*.68).normalize()
        const end=o.clone().addScaledVector(rise,h*(.136+wobble(.036)))
        limb([o,end],[j>0 ? .026 : .041,.008],3,'#65544b',a+j)
        for(let w=0;w<3;w++) {
          const g=b+w*2.27
          const d=rise.clone().add(vec(.49*Math.cos(g),.1,.49*Math.sin(g))).normalize()
          spray(end,d,h*(.238+wobble(.066)),g,rand)
        }
      }
      const c=tip.clone().lerp(knuckle,.25), shade=(seed+i)%3
      ball(green,c.x,c.y+.12,c.z,span*.645,h*.192,span*.69,shades[1][shade])
      leaves.push([green.p.length/3,shade])
    }
    ball(green,x,y+h*.789,z,span*.804,h*.237,span*.76,shades[1][0])
    leaves.push([green.p.length/3,0])
  }

  for(const [j,[t,v,h,r,w]]of [
    [24.27,5.68,5.93,.205,1.65],[31.86,5.53,5.39,.174,1.35],
    [39.54,5.86,5.8,.187,1.56],[47.3,5.62,5.76,.18,1.52],
    [55.56,5.95,5.06,.164,1.43],[64.3,6.09,5.3,.181,1.45],
    [78.1,6.62,6.81,.214,1.95],[88.6,6.58,7.69,.213,1.994],
    [100.3,6.28,6.36,.204,1.85],[104.96,6.31,5.8,.175,1.55],
    [stopX-1.92,stopZ+.66,9.88,.286,3.82],[stopX-2.94,stopZ+8.88,8.91,.217,3.02]
  ].entries())deciduous(t,v,h,r,w,1401+j*17)

  // 常緑樹は幹を下から見通せる高さまで出し、上ほど細い枝を交互に重ねる。
  function firTree(t,v,h,w,low,seed) {
    const r=h*.0184,origin=trunk(t,v,r)
    if(!origin)return
    const [x,y,z]=origin, rand=random(seed), small=h<7.8
    const lean=(rand()-.5)*.38, height=(1-low)*h
    const trunkPoint=(b)=>vec(x+lean*b,y+h*b,z+lean*b*.57)
    limb([vec(x,y-.262,z),trunkPoint(low),trunkPoint(.65),trunkPoint(.976)],
      [1.225*r,r*.845,r*.54,.02],small?5:7,'#5b5149',seed)
    const levels=small?6:12,arms=small?5:8
    // 深いところの葉と、枝の先の明るい面を分ける。
    const hue=['#55624b','#455c51','#505d4c'][seed%3]
    const dark=color(hue)
    for(let layer=0;layer<levels;layer++){
      const s=layer/(levels-1),radius=w*(1-.46*s-.38*s*s)
      const root=trunkPoint(low+(1-low)*s*.955)
      const spin=rand()*TAU
      for(let j=0;j<arms;j++) {
        const a=spin+(j+rand()*.47)*TAU/arms,ux=Math.cos(a),uz=Math.sin(a)
        const len=radius*(.714+rand()*.535)
        const drop=len*(.086+.251*rand()),b=root.y+height/levels*(rand()-.496)
        const start=fir.length/3,shade=.88+s*.235+rand()*.204
        const point=(u,v,rise,l)=>{
          fir.push(root.x+len*(ux*u-uz*v),b+rise-drop*u,root.z+len*(uz*u+ux*v))
          firUV.push(.5+v,u)
          firColors.push(dark.r*shade*l,dark.g*shade*l,dark.b*shade*l)
        }
        point(0,0,0,.64)
        point(.52,-.493,-.34*len,.83)
        point(.58,0,-.117*len,.93)
        point(.52,.493,-.312*len,.8)
        point(1,0,-.069*len,1.14)
        for(const i of [0,2,1,0,3,2,1,2,4,2,3,4])firIdx.push(start+i)
      }
    }
    // 枝の間からのぞく、樹冠中心の暗い部分。
    const p=trunkPoint(low+(1-low)*.117)
    cyl(trees,p.x,p.y+height*.38,p.z,.053,w*.496,height*.85,'#394637',8,seed)
  }
  for(const [j,[s,v,h,w,b]]of [
    [116.7,6.62,11.63,2.62,.304],[123.8,6.31,12.51,2.74,.269],
    [130.18,6.53,12.97,2.445,.259],[137.6,6.2,13.6,2.69,.278],
    [143.72,6.48,12.38,2.46,.277],[153.12,6.03,11.68,2.31,.296],
    [164.58,6.11,12.8,2.769,.315],[171.62,6.27,13.4,2.65,.282],
    [182.51,6.25,11.85,2.437,.313],
    [61.18,12.03,4.63,1.28,.154],[61.68,15.99,5.02,1.4,.169],
    [62.53,20.21,4.35,1.19,.198],[63.35,24.38,4.91,1.45,.214],
    [64.15,28.37,4.43,1.25,.125],[65.34,32.26,4.56,1.27,.19]
  ].entries())firTree(s,v,h,w,b,3703+11*j)
  wood.finish()
  if(tipIdx.length){
    const twigs=textured(tips,tipUV,tipIdx,twigMaterial,'冬の枝先')
    k.season(s=>{twigs.visible=s==='winter'})
  }
  if(firIdx.length){
    const mat=new T.MeshLambertMaterial({map:needles,vertexColors:true,side:T.DoubleSide,alphaTest:needles ? .31 : 0})
    const top=textured(fir,firUV,firIdx,mat,'道の右に並ぶ常緑樹',firColors)
    top.castShadow=top.receiveShadow=top.userData.shadowSet=true
  }

  const snow=part('除雪の縁と轍',winter), ridge=surface(snow)
  snow.cast=false
  const scatter=random(263), drift=v=>(scatter()-.5)*2*v
  const clamp=value=>Math.max(0,Math.min(value,1))
  const ramp=value=>{const p=clamp(value);return p*p*(3-2*p)}
  function bank(side,from,to,high) {
    let last
    const count=Math.ceil((to-from)/(from<10 ? .751 : 1.007))
    for(let j=0;j<=count;j++){
      const t=from+j*(to-from)/count
      const cut=ramp(Math.min(t-from,to-t)/2.42)
      const wide=side<0?4.29+2.118*ramp((t-10.9)/9.1)-.8*ramp((t-71)/112):3.72+.412*ramp((t-8)/9)
      const toe=wide+drift(.148)+.105*Math.sin(t*.325)
      const rise=high*(1+.179*Math.cos(t*.48)+.146*Math.sin(t*.93)+drift(.152))
      const iceTop=toe+.422+drift(.086), lip=rise*.537+.43+drift(.102)
      // 押し固められた雪を斜面から切り離さず、縁につながった小さな崩れにする。
      const chip=scatter()**3
      const shape=[
        [toe-.123-.207*chip,-.084,ice],[toe+.057-.207*chip,rise*(.159+.182*chip),ice],
        [toe+.225+drift(.073),(.468+drift(.102))*rise,'#deeaf6'],
        [iceTop,rise,white],[iceTop+lip*.45,rise*(.757+drift(.158)),white],
        [iceTop+lip,rise*.441,ice],[iceTop+lip*1.84,-.09,'#dce9fa']
      ]
      const row=shape.map(([w,b,col])=>{
        const [x,z]=along(t,side*w)
        return ridge.vertex(x,ground(x,z)+cut*b-(1-cut)*.103,z,col,1+drift(.04))
      })
      if(last) {
        if(side<0)ridge.join(row,last)
        else ridge.join(last,row)
      }
      last=row
    }
  }
  bank(-1,3.32,106.48,.52)
  bank(-1,117.6,length-5.9,.65)
  bank(1,3.5,106.36,.428)
  bank(1,115.47,153.74,.477)
  bank(1,162.84,length-5.94,.568)
  ridge.finish()

  // 地面と同じ三角形で切り分け、舗装の3 mm上に圧雪を置く。舗装面と地形は変えない。
  const {x0:west,z0:north,dx,dz,nx,nz}=k.terrain
  const roadSurface=k.scene.getObjectByName('渡り廊下から講堂前までの圧雪と轍')?.material
  const skin=.015
  const span=roadSurface?9.15:length-2.47
  function clip(poly,write,index) {
    const points=poly.map(([t,v])=>{
      const [x,z]=offset(stone,...along(t,v))
      return [(x-west)/dx,(z-north)/dz,t,v]
    })
    k.terrainFaces(points,nx,nz,face=>{
      if(face.length<3)return
      const row=face.map(([a,b,t,v])=>{
        const x=west+a*dx,z=north+b*dz,[u,w]=local(stone,x,z)
        return [u,w,heightAt(x,z),t,v]
      })
      for(let j=2;j<row.length;j++) {
        const a=row[0],b=row[j-1],c=row[j]
        const area=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1])
        if(Math.abs(area)<1e-7)continue
        for(const p of area>0?[a,b,c]:[a,c,b])index.push(p[5]??=write(...p))
      }
    })
  }
  if(roadSurface){
    const p=[],uv=[],profile=[],indices=[]
    const distance = osm.roads[122].pts.slice(0,5).map(v=>toXZ(...v))
    const laneEnd=distance.slice(1).reduce((l,[x,z],i)=>l+Math.hypot(x-distance[i][0],z-distance[i][1]),0)
    const column=[-3.107,-2.672,0,2.672,3.107]
    let previous=1.7
    for(const d of [4,9,16,28,43,segments[0].end,68,86,segments[1].end,126,142,segments[2].end,174,length-span]) {
      for(let i=1;i<column.length;i++){
        const lo=column[i-1],hi=column[i]
        clip([[previous,lo],[previous,hi],[d,hi],[d,lo]],(x,z,y,t,v)=>{
          const n=p.length/3
          // 陰と街灯の地図が参照する座標を既存の舗装と同じにする。
          const [east,south]=offset(stone,x,z)
          p.push(east,y+skin,south)
          uv.push(.5+v/6.24,(laneEnd+length-t)/6)
          // 片側二本ずつ。中央の左右で同じ材質を使い、道路の端には粉雪を残す。
          const s=Math.abs(v)
          const lane=(s-1.375)*1.098-.102+.72*Math.max(0,(s-2.672)/.435)
          const u=(t-1.7)/(length-span-1.7)
          profile.push(-8.6+u*149.1,lane,v,skin)
          return n
        },indices)
      }
      previous=d
    }
    const pavement=new T.BufferGeometry()
    const attr=(key,a,n)=>pavement.setAttribute(key,new T.Float32BufferAttribute(a,n))
    attr('position',p,3)
    attr('uv',uv,2)
    attr('snowSection',profile,4)
    const count=p.length/3
    pavement.setAttribute('packedSnow',new T.Uint8BufferAttribute(new Uint8Array(count).fill(127),1,true))
    pavement.setAttribute('roadFinish',new T.Uint8BufferAttribute(new Uint8Array(count),1))
    pavement.setIndex(indices)
    pavement.computeVertexNormals()
    // 既存の圧雪の凹凸と光は共通。左右で違う擦れと道幅全体に続く粒は正門だけに描く。
    const road=roadSurface.clone()
    road.customProgramCacheKey=()=>roadSurface.customProgramCacheKey()+'-gate-lanes'
    road.onBeforeCompile=(shader,renderer)=>{
      roadSurface.onBeforeCompile(shader,renderer)
      shader.fragmentShader=shader.fragmentShader
        .replace('float roadLip=vSnowSection.z;',`
          float roadLip=0., gateV=vSnowSection.z, gateT=roadT;
          float way=(2.*smoothstep(-.32,.32,gateV)-1.)
            *smoothstep(-8.6,-2.,gateT)*(1.-smoothstep(111.,129.,gateT));
          roadST.y=gateV*.62;
          roadT+=way*(4.12+1.46*sin(.12*gateT));
          roadV+=way*(.107*sin(.33*gateT+.4)+.041*cos(.96*gateT));
        `)
        .replace('float polish=clamp',`
          float traffic=.26*snowPatch(gateT,33.,15.)+.23*snowPatch(gateT,76.,38.);
          scratch*=.706-.092*way;
          scratch+=scoured*(traffic+.083-.083*way*lhs)+.165*scuff.x+.097*tread.y;
          float polish=clamp`)
        .replace('roadFade=max(roadFade,smoothstep(2.17,2.44,abs(roadV)));',`
          roadFade=smoothstep(-8.6,-4.5,gateT)*(1.-smoothstep(130.,140.5,gateT));
          roadFade*=1.-smoothstep(2.77,3.106,abs(gateV));
        `)
    }
    const layer=extraMesh(pavement,road,'国道から案内所への圧雪',true)
    layer.receiveShadow=layer.userData.shadowSet=true
    k.season(s=>{
      layer.visible=s==='winter'
      if(layer.visible)road.map=roadSurface.map
    })
  }
  // 実習棟側に続く短い四筋。渡り廊下の材質を読み込まない構成ではこれを全長に使う。
  const ruts=surface(snow)
  for(const lane of [-2.14,-.61,.61,2.14]){
    const n=Math.ceil(span/4.92)
    let width=.137+drift(.02)
    for(let j=0;j<n;j++) {
      const a=length-span+j*span/n,b=a+span/n
      const center=t=>lane+.049*Math.cos(lane+.41*(length-t))+.015
      const next=j===n-1 ? .137 : .137+drift(.036)
      const row=(t,w)=>[-w-.067,-w,w,w+.082].map(d=>[t,center(t)+d])
      const prior=row(a,width),after=row(b,next)
      for(const i of roadSurface||j>=n-2?[0,1,2]:[1]){
        const ink=i===1?'#98a6b1':'#b5c3d1'
        clip([prior[i],prior[i+1],after[i+1],after[i]],
          (x,z,y,t)=>ruts.vertex(x,y+.018,z,ink,1+drift(.057)+(roadSurface ? .16*(length-t)/span : 0)),ruts.indices)
      }
      width=next
    }
  }
  ruts.finish()

  // 近くで見える刈り込みと雪の粒。区画の外の材質を変えず、初回の組立後だけ貼る。
  let covered=false
  k.season(()=>{
    if(covered)return
    covered=true
    const size=128,seed=random(772), grain=new Float32Array(size*size)
    for(let i=0;i<grain.length;i++)grain[i]=seed()-.5
    const sample=(i,j)=>grain[(i&127)+((j&127)<<7)]
    function flecks(groups,depth,scale){
      const pixels=new Uint8ClampedArray(4*grain.length)
      for(let j=0;j<size;j++)for(let i=0;i<size;i++) {
        const k=(i+j*size)*4
        const small=sample(i,j)+.55*sample(i+1,j+1)+.33*sample(i-1,j+1)
        const broad=sample(i>>2,j>>2)+sample((i+2)>>2,(j+1)>>2)
        const tone=255-depth*(.56-.432*small-.207*broad)
        pixels[k]=pixels[k+1]=pixels[k+2]=tone
        pixels[k+3]=255
      }
      const map=new T.DataTexture(new Uint8Array(pixels.buffer),size,size)
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.magFilter=T.LinearFilter
      map.generateMipmaps=true
      map.minFilter=T.LinearMipmapLinearFilter
      map.needsUpdate=true
      const mat=new T.MeshLambertMaterial({map,vertexColors:true})
      mat.color.setScalar(255/(255-.56*depth))
      for(const g of groups){
        const mesh=k.scene.getObjectByName(g.name), pos=mesh.geometry.attributes.position, uv=[]
        for(let j=0;j<pos.count;j++){
          const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j)
          uv.push((.61*x-.39*z+.086*y)*scale,(.65*y+.27*z+.12*x)*scale)
        }
        mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
        mesh.material=mat
      }
    }
    flecks([hedge],223,1.15)
    flecks([hedgeSnow,frost,snow],68,.89)
  })
}
