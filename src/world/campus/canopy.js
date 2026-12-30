// 講堂前から分岐を見たときの樹形。幹の位置・高さは写真からの推定。
// 98では幹が背後で高く二股に、106では歩道脇で低く二股に割れる。
export default function build(k) {
  const {THREE,path,heightAt,section,add,scene,woodland}=k
  const v=(...a)=>new THREE.Vector3(...a)
  const [x0,z0]=path(148,-14),origin=v(x0,0,z0)
  const [a,b]=path(149,-14)
  const along=v(a-x0,0,b-z0).normalize(),cross=v(-along.z,0,along.x)
  let seed=20643
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const drift=s=>s*(2*random()-1)
  const group=(name,when)=>{
    const g=section('分岐・'+name,x0,z0)
    g.mode='plain'
    if(when)g.seasons=[when]
    if(when==='winter')g.cast=false
    return g
  }
  // 幹から末端まで、節ごとに断面をつなぐ。太い木だけ縦の樹皮と根張りを残す。
  function stems(name,when){
    const g=group(name,when)
    const p=[],n=[],col=[],idx=[]
    return {p,n,col,idx,finish(){
      if(!p.length)return
      const geo=new THREE.BufferGeometry()
      geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
      geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3))
      geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3))
      geo.setIndex(idx)
      add(g,geo,null)
    }}
  }
  const wood=stems('大木と白い幹'), bare=stems('冬の分かれ枝','winter')
  const leaves=['spring','summer','autumn'].map(s=>stems('葉・'+s,s))
  const bark=new THREE.Color(0x756e67),dark=new THREE.Color(0x827b72)
  const pale=new THREE.Color(0xc2bdb6),grey=new THREE.Color(0x89847a)
  function limb(g,pts,radii,col=bark,n=4) {
    if(g===wood && radii[0]>.065 && pts.length>=3){
      const smooth=new THREE.CatmullRomCurve3(pts,false,'centripetal')
      const points=[],sizes=[]
      for(let i=0;i<pts.length;i++){
        points.push(pts[i])
        sizes.push(radii[i])
        if(i===pts.length-1||pts[i].distanceToSquared(pts[i+1])<.33)continue
        const mid=smooth.getPoint((i+.5)/(pts.length-1))
        const f=.028*Math.sin(mid.x*23+mid.z*3)
        points.push(mid.add(v(f,0,-f*.79)))
        sizes.push((radii[i]+radii[i+1])*.5)
      }
      pts=points;radii=sizes
    }
    const count=pts.length, offset=g.p.length/3
    const tones=Array.from({length:n},(_,i)=>1+drift(n>=6?.26:.13)+(n>10?.36*Math.cos(i*2.72):0))
    const side=v(.71,.13,.58).normalize()
    for(let j=0;j<count;j++){
      const p=pts[j],axis=pts[Math.min(j+1,count-1)].clone().sub(pts[Math.max(j-1,0)]).normalize()
      if(Math.abs(axis.dot(side))>.98)side.set(0,1,0)
      const back=axis.clone().cross(side).normalize()
      side.crossVectors(back,axis).normalize()
      for(let i=0;i<n;i++){
        const phi=i*2*Math.PI/n
        const out=side.clone().multiplyScalar(Math.cos(phi)).addScaledVector(back,Math.sin(phi))
        const q=p.clone().addScaledVector(out,radii[j]*(1+drift(.08)))
        g.p.push(q.x,q.y,q.z)
        g.n.push(out.x,out.y,out.z)
        const light=tones[i]*(1+drift(.12))
        g.col.push(col.r*light,col.g*light,col.b*light)
        if(!j)continue
        const i0=offset+(j-1)*n,first=i0+i,next=i0+(i+1)%n
        g.idx.push(first,next,next+n,first,next+n,first+n)
      }
    }
    const top=offset+(count-1)*n
    for(let i=2;i<n;i++)g.idx.push(top,top+i-1,top+i)
  }
  // grove が作った4種の細枝の絵を共有する。根は各区画の下から8/256。
  // 各面を実際の枝が伸びる方向に散らし、横からも奥行きが見えるようにする。
  const twigs=scene.getObjectByName('冬の枝先')?.material
  const pos=[],uv=[],idx=[]
  function spray(start,vec,size=1.9,n=3){
    if(!twigs)return
    const axis=vec.clone().normalize()
    const turn=random()*Math.PI*2
    for(let i=0;i<n;i++){
      const angle=turn+i*2.4+drift(.4), bend=i===0?.19:.69+drift(.24)
      const d=axis.clone().add(v(Math.cos(angle)*bend,.28+drift(.22),Math.sin(angle)*bend)).normalize()
      const normal=v(Math.cos(angle+.85),drift(.37),Math.sin(angle+.85))
      const across=d.clone().cross(normal).normalize()
      const h=size*(1+drift(.2)),w=h*(1.06+drift(.19))
      const tile=Math.floor(random()*4),base=pos.length/3
      for(const y of [0,.985])for(const x of [.016,.984]){
        const q=start.clone().addScaledVector(d,(y-.03125)*h).addScaledVector(across,(x-.5)*w)
        pos.push(q.x,q.y,q.z)
        uv.push(((tile%2)+x)*.5,((tile>>1)+y)*.5)
      }
      idx.push(base,base+1,base+3,base,base+3,base+2)
    }
  }
  // 春の萌黄、夏の深緑、秋の黄葉。梢の付け根を共有し、端だけ季節で変える。
  const colors=[[0xacc46b,0xa1be67,0x9db966],[0x567e45,0x568640,0x728f49],[0xb57e3b,0xd19833,0xd8ac4f]]
  const leafGeo=new THREE.IcosahedronGeometry(1,0)
  const leafVerts=[],leafIdx=[]
  for(let i=0;i<leafGeo.attributes.position.count;i++){
    const p=v().fromBufferAttribute(leafGeo.attributes.position,i)
    const j=leafVerts.findIndex(q=>q.equals(p))
    leafIdx.push(j===-1?leafVerts.push(p)-1:j)
  }
  leafGeo.dispose()
  function crown(p,r,hue){
    const rx=r*(1+drift(.27)),ry=r*(.96+drift(.26)),rz=r*(1+drift(.23))
    const tone=1+drift(.14)
    const a=p.x*.8+p.y*7-p.z,ca=Math.cos(a),sa=Math.sin(a)
    for(let i=0;i<3;i++){
      const m=[.83,1,.94][i]
      const color=new THREE.Color(colors[i][hue]).multiplyScalar(tone)
      const leaf=leaves[i],off=leaf.p.length/3
      for(const {x,y,z} of leafVerts){
        const dx=ca*x+sa*z,dz=ca*z-sa*x,scale=m*(1+.16*Math.sin(7*x+6*y-2*z+a))
        const t=.94+.21*y+.085*Math.cos(a+dz)
        leaf.p.push(p.x+rx*scale*dx,p.y+(.28+scale*(y+.17*dx))*ry,p.z+rz*scale*dz)
        leaf.n.push(dx,y,dz)
        leaf.col.push(color.r*t,color.g*t,color.b*t)
      }
      for(const j of leafIdx)leaf.idx.push(off+j)
    }
  }
  function tree(t,width,col,hue,nodes){
    const [x,z]=path(t,width)
    const root=v(x-x0,heightAt(x,z),z-z0)
    const point=([u,y,w])=>root.clone().addScaledVector(along,u).addScaledVector(cross,w).add(v(0,y,0))
    const stem=nodes.map(point)
    limb(wood,stem,nodes.map(n=>n[3]),col,col===dark?18:10)
    // 丸い白木の幹に、ところどころ黒い皮が残る。
    if(col===pale){
      for(let i=0;i<15;i++){
        const j=Math.floor(random()*(nodes.length-2)),f=.2+random()*.6
        const center=stem[j].clone().lerp(stem[j+1],f)
        const radius=nodes[j][3]*(1-f)+nodes[j+1][3]*f
        const angle=drift(Math.PI),a=angle+drift(.51)+.91
        const edge=q=>center.clone().add(v(Math.cos(q)*radius,drift(.025),Math.sin(q)*radius))
        limb(wood,[edge(angle),edge((a+angle)*.5),edge(a)],[.008,.024,.009],dark,3)
      }
    }
    // 分岐の主幹は数値で形を決め、各大枝から横枝が一本ずつずれて伸びる。
    function branch(points,scale=1){
      const tail=points.at(-1)
      const leader=tail.clone().sub(points.at(-2))
      spray(tail,leader,2.21*scale,5)
      crown(tail,1.54*scale,hue)
      let angle=random()*6.28
      for(let i=Math.max(1,points.length-4);i<points.length-1;i++){
        const p=points[i]
        const dir=p.clone().sub(points[i-1]).normalize()
        angle+=2.45+drift(.57)
        const side=v(Math.cos(angle),.35+drift(.27),Math.sin(angle))
        const middle=p.clone().addScaledVector(side,scale*(.97+drift(.23))).addScaledVector(dir,.48*scale)
        const end=middle.clone().addScaledVector(side,.61*scale).add(v(drift(.52),scale*(.85+drift(.33)),drift(.49)))
        limb(wood,[p,middle,end],[.039*scale,.024*scale,.009],bark,3)
        spray(end,end.clone().sub(middle),2.03*scale,4)
        spray(middle,side,1.59*scale,3)
        crown(end,1.16*scale,hue)
        if(i%2)crown(p,1.48*scale,hue)
      }
    }
    branch(stem,1.02)
    return (j,list,r=.114,scale=1)=>{
      const pts=[stem[j],...list.map(point)]
      const radii=pts.map((_,i)=>.017+(r-.017)*(1-i/(pts.length-1)))
      limb(wood,pts,radii,col===pale?grey:col,r>.16?6:5)
      branch(pts,scale)
    }
  }
  const tall=tree(142,-5.3,bark,0,[
    [0,-.27,0,.41],[.12,.48,.04,.319],[.26,3.55,.16,.29],[.02,6.82,.13,.25],
    [-.49,8.52,.19,.193],[-.28,10.41,.22,.147],[-.81,11.64,.08,.118],
    [-1.16,12.89,.24,.085],[-2.07,13.54,.32,.059],[-2.67,14.48,.82,.046],
    [-2.85,15.18,.67,.029],[-3.31,15.99,.8,.015]
  ])
  tall(3,[[.62,8.03,.08],[.95,9.17,-.35],[.87,11.16,-.68],[1.42,12.45,-.92],[1.29,13.63,-.52],[1.86,14.7,-.58]],.192)
  tall(4,[[-1.47,9.24,1.28],[-2.05,10.45,1.77],[-3.19,10.93,2.3],[-3.93,11.94,2.04]],.106)
  tall(5,[[.18,11.92,1.28],[.2,13.3,1.62],[-.41,14.32,1.4],[.04,15.46,1.14]],.105,.96)
  tall(3,[[1.09,7.65,1.05],[2.7,8.26,1.19],[3.55,9.26,1.1],[5.32,9.94,.99]],.124,1.2)
  tall(6,[[-1.7,12.72,-.95],[-2.73,13.21,-1.71],[-3.28,14.41,-2.46]],.081,.97)
  tall(2,[[-.23,4.71,-1.41],[-.61,5.57,-2.37],[-1.75,6.15,-3.32],[-2.55,7.64,-3.75]],.132,1.2)

  const fork=tree(148.25,-10.7,dark,1,[
    [-.17,-.27,0,.342],[-.03,.78,-.04,.285],[.07,1.47,-.05,.251],[.29,2.74,.06,.205],
    [.31,4.52,.21,.166],[.81,6.02,.33,.147],[.74,7.41,.22,.116],
    [1.31,9.18,.04,.095],[1.3,10.87,.04,.062],[1.91,12.02,.11,.028]
  ])
  fork(2,[[-.29,2.21,.03],[-.52,3.42,.18],[-.36,4.88,.29],[-.74,6.39,.64],[-.68,8.52,.89],[-1.23,9.35,1.13],[-1.56,10.7,1.12]],.19,1.18)
  fork(3,[[.81,3.26,-.44],[1.35,3.68,-.73],[2.29,3.86,-1.08],[3.12,4.14,-1.15],[3.63,4.91,-1.29]],.11,.88)
  fork(4,[[-.22,5.53,-1.05],[-1.24,6.64,-1.92],[-2.28,7.06,-2.62],[-3.74,8.36,-2.45]],.122)
  fork(5,[[1.51,7.22,1.66],[2.86,8.09,1.8],[3.26,9.79,1.99],[4.31,10.67,2.3]],.115,1.08)
  fork(5,[[.67,7.01,-1.24],[.08,8.77,-1.66],[.26,9.97,-2.63],[-.67,11.31,-2.34]],.097,1.03)
  fork(4,[[-.83,5.19,1.68],[-2.58,6.26,2.09],[-3.94,6.51,2.38],[-4.66,7.56,2.49]],.105,1.07)

  const birch=tree(145.1,-21.5,pale,2,[
    [0,-.26,0,.262],[-.04,.85,.02,.21],[-.07,3.74,.08,.181],[.01,5.41,.04,.158],
    [.18,7.61,-.12,.128],[.09,9.95,-.39,.088],[-.25,11.67,-.51,.068],
    [-.17,13.09,-.91,.041],[.46,14.19,-1.07,.021]
  ])
  birch(2,[[-.67,4.22,.2],[-1.75,4.37,.45],[-2.41,4.87,.74],[-3.04,5.08,1.15]],.066,.74)
  birch(3,[[.72,5.98,-.27],[1.83,6.67,-.49],[2.99,7.01,-1.31],[3.33,7.52,-1.68]],.077,.93)
  birch(4,[[-.76,8.62,.81],[-1.25,9.94,1.77],[-1.59,11.03,1.75]],.086)
  birch(5,[[.93,10.82,.94],[1.98,11.34,1.67],[2.24,12.61,1.6]],.068,.97)

  const right=tree(156.5,-24,pale,2,[
    [0,-.24,0,.237],[.05,1.23,0,.194],[.01,3.35,.06,.161],[-.24,5.91,.11,.134],
    [-.49,7.49,-.45,.097],[-.35,9.03,-.74,.069],[-.82,11.12,-.16,.041],[-1.09,11.98,.22,.021]
  ])
  right(2,[[-.76,4.07,-.09],[-1.57,4.88,-.57],[-2.63,5.27,-.87],[-3.62,6.16,-1.23]],.106,.96)
  right(3,[[.63,6.84,-.87],[.81,7.96,-1.08],[1.75,9.21,-1.36]],.097)
  right(4,[[-1.64,8.62,1.02],[-2.62,9.47,1.18],[-3.29,10.89,1.26]],.085)

  // (120.12, -11.83) から、中央館の方向へ張り出す曲がった枝を補う。
  if(twigs){
    const [x,z]=path(120.12,-11.83)
    const p=v(x-x0,heightAt(x,z),z-z0)
    const branch=(nodes,size=1)=>{
      const pts=nodes.map(([dx,y,dz])=>p.clone().add(v(dx,y,dz)))
      limb(wood,pts,nodes.map(q=>q[3]),new THREE.Color(0x6a5f5a),nodes[0][3]>.1?6:4)
      for(let i=1;i<pts.length;i++){
        const end=pts[i],dir=end.clone().sub(pts[i-1])
        if(i===pts.length-1){
          spray(end,dir,2.13*size,5)
          crown(end,1.2*size,1)
        }else if(i>1){
          const side=v(drift(.95),.73+drift(.32),drift(.53)).addScaledVector(dir,.39).normalize()
          const tip=end.clone().addScaledVector(side,1.02*size)
          limb(wood,[end,tip],[.038*size,.012*size],bark,3)
          spray(tip,side,2.18*size,4)
          crown(tip,1.18*size,1)
        }
      }
    }
    branch([[-.07,2.98,.11,.148],[.06,3.73,.33,.143],[.5,4.72,1.22,.141],[.97,5.44,1.74,.133],
      [.91,6.26,2.83,.116],[.56,6.72,3.35,.095],[.63,7.66,3.78,.077],[.36,8.13,4.68,.056],
      [.49,9.36,5.29,.038],[.96,9.94,5.37,.019]])
    branch([[.91,6.26,2.83,.087],[1.59,6.62,3.84,.074],[2.52,6.67,4.45,.062],
      [2.92,7.17,5.95,.046],[2.63,7.14,6.63,.028],[2.71,7.83,7.38,.013]],.87)
    branch([[.36,8.13,4.68,.055],[-.57,8.47,5.48,.046],[-.94,9.23,6.53,.033],
      [-1.21,9.49,7.06,.015]],.87)
    branch([[.12,8.54,-.02,.089],[-.13,9.03,.91,.081],[-.46,9.51,1.54,.065],
      [-.27,10.21,2.06,.048],[.25,10.66,2.16,.031],[.4,11.27,2.75,.015]])
    branch([[-.18,4.48,.26,.088],[-.44,5.14,-.65,.085],[-.82,6.45,-1.73,.079],
      [-.69,6.91,-2.78,.072],[-.91,7.87,-3.46,.064],[-1.67,8.27,-4.68,.045],
      [-1.86,9.12,-5.11,.028],[-1.54,9.49,-5.74,.014]])
  }

  // 既存の広葉樹の配置行列を参照。元の幹・枝・季節処理はそのまま。
  // 本編の oak/maple の樹皮モデルでは五本の枝が各59頂点、先端が3か所ずつ。
  // 別の構成のモデルや配置行列を取得できない木には補助枝を作らない。
  woodland?.forEachTree?.((x,z,deciduous,frame)=>{
    if(!deciduous||!frame||frame.geometry.attributes.position.count!==391)return
    const d=-(x+332.91)*.64-(z-41.82)*.77
    const s=(x+332.91)*.77-(z-41.82)*.64
    if(d<4||d>46||Math.abs(s)>17)return
    const {matrix,geometry}=frame
    const positions=geometry.attributes.position
    for(let arm=0;arm<5;arm++){
      const center=(...indices)=>{
        const p=v()
        for(const i of indices)p.add(v().fromBufferAttribute(positions,i+arm*59))
        return p.divideScalar(indices.length).applyMatrix4(matrix).sub(origin)
      }
      const base=center(98,99,101,103,105)
      const elbow=center(106,107,108,109,110)
      const head=center(116,117,118,119,120)
      const left=center(134,135,136,137),right=center(151,152,153,154)
      const scale=Math.max(.58,Math.min(1.36,(head.y-heightAt(x,z))*.126))
      for(const p of [head,left,right])spray(p,p.clone().sub(elbow),2.24*scale,4)
      const reach=base.clone().sub(v(x-x0,base.y,z-z0)).normalize()
      const lateral=v(reach.z,0,-reach.x).multiplyScalar(random()<.5?-1:1)
      const joint=base.clone().lerp(elbow,random()*.59)
      const midway=joint.clone().addScaledVector(reach,scale*(1.44+drift(.49)))
        .addScaledVector(lateral,scale*(.49+drift(.38))).add(v(0,scale*(.74+drift(.55)),0))
      const end=midway.clone().addScaledVector(reach,scale*(1.39+drift(.43)))
        .addScaledVector(lateral,scale*(.46+drift(.42))).add(v(0,scale*(.87+drift(.56)),0))
      limb(bare,[joint,midway,end],[.072*scale,.046*scale,.014*scale],bark,4)
      spray(end,end.clone().sub(midway),2.57*scale,5)
      spray(midway,lateral,1.89*scale,3)
      spray(elbow,reach,1.94*scale,3)
    }
  })
  // 106の坂左側、赤い棟の先で目印になる常緑の一本。
  // 遠くからも幹の間に空が残るよう、段ごとに枝の方向と長さを変える。
  {
    const [x,z]=path(146.8,-38.8)
    const base=v(x-x0,heightAt(x,z),z-z0)
    const center=y=>base.clone().add(v(.038*Math.sin(y*.67),y,-.017*y))
    limb(wood,[-.28,1.45,6.24,10.3,12.43].map(center),[.302,.216,.162,.092,.02],bark,6)
    const pine=stems('坂の針葉樹'),uv=[]
    const inks=[0x58715d,0x526d5a,0x60765b,0x5c7259].map(c=>new THREE.Color(c))
    function fan(start,angle,length,width,rise,roll,bend,color,light){
      const side=v(-Math.sin(angle),0,Math.cos(angle)),axis=v(Math.cos(angle),0,Math.sin(angle))
      const n=v(0,1,0).addScaledVector(side,-roll).addScaledVector(axis,-rise/length).normalize()
      const base=pine.p.length/3
      for(const t of [0,1])for(const i of [-1,0,1]){
        const lift=rise*t+width*(roll*i-.24*Math.abs(i))
        const p=start.clone().addScaledVector(axis,length*t).addScaledVector(side,width*(i+bend*t))
        const tone=light*(.73+.35*t-.08*Math.abs(i))
        pine.p.push(p.x,p.y+lift,p.z)
        pine.n.push(n.x,n.y,n.z)
        pine.col.push(color.r*tone,color.g*tone,color.b*tone)
        uv.push(.75+.241*i,.009+.482*t)
      }
      for(const i of [0,1,3,1,4,3,1,2,4,2,5,4])pine.idx.push(base+i)
    }
    for(let j=0;j<12;j++){
      const y=4.72+j*.627+drift(.21),t=j/11,r=2.73*(1-.85*t**1.78)*(j===0?.84:1)
      const count=Math.round(9-4*t)
      if(j>0)fan(center(y-.63),j*1.68,.38,r*.53,1.67,.05,.06,inks[j%4],.96)
      for(let i=0;i<count;i++){
        const angle=i/count*Math.PI*2+2.38*j+drift(.24),w=r*(.38+drift(.064))
        const len=r*(.94+drift(.21)),rise=.26+.76*t+drift(.41),bend=drift(.23)
        const side=i%2?1:-1
        const start=center(y+.21*Math.sin(angle*3.7+j))
        const shade=(.82+.28*t)*(1+.14*Math.sin(i-2.3*j))
        const ink=inks[(i+j)%inks.length]
        fan(start,angle,len,w,rise,side*.38,bend,ink,shade)
        const elbow=start.clone().add(v(len*.33*Math.cos(angle),rise*.4,len*.33*Math.sin(angle)))
        fan(elbow,angle+.41*side,len*.68,w*.79,rise*.74+.18,-.85*side,-bend,ink,shade*.95)
      }
    }
    pine.finish()
    // garden の校舎脇の木と同じ針葉の区画を使用。元の材質には書き込まない。
    k.season(()=>{
      const tree=scene.getObjectByName('分岐・坂の針葉樹')
      const source=scene.getObjectByName('校舎沿いの針葉樹')?.material
      if(!source?.map||!tree||tree.geometry.attributes.uv)return
      tree.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
      tree.material=source
    })
  }
  // 手前の二股の向こうに透ける低木。道路側へ枝を出し過ぎない。
  for(const [t,v0] of [[145.7,-13.91],[144.8,-17.18],[145.53,-25.1]]){
    const [x,z]=path(t,v0),base=v(x-x0,heightAt(x,z),z-z0)
    for(let j=0;j<5;j++){
      const a=2.41*j+t
      const direction=v(Math.cos(a),0,Math.sin(a))
      const p=base.clone().addScaledVector(direction,.14).add(v(0,-.15,0))
      const elbow=base.clone().addScaledVector(direction,.44).add(v(0,1.16+drift(.22),0))
      const tip=base.clone().addScaledVector(direction,.77).add(v(0,1.89+drift(.52),0))
      limb(wood,[p,elbow,tip],[.036,.022,.011],bark,3)
      spray(elbow,tip.clone().sub(elbow),1.76,3)
      spray(tip,v(0,.92,0),1.66,3)
      crown(tip,.73,1)
    }
  }
  wood.finish()
  bare.finish()
  for(const leaf of leaves)leaf.finish()
  if(twigs&&pos.length){
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    const mesh=new THREE.Mesh(geo,twigs)
    mesh.name='分岐・冬の細枝'
    mesh.position.copy(origin)
    mesh.updateMatrix()
    mesh.matrixAutoUpdate=false
    mesh.userData.campusScenery=true
    mesh.raycast=()=>{}
    scene.add(mesh)
    k.season(s=>{mesh.visible=s==='winter'})
  }
}
