// 白樺並木。本館側の道の端から国道へ進む距離を t、向かって右を v とする。
// 道や建物、街灯以外の目印の位置は変えない。長さはすべてゲーム内の概算。
const FIRST = 9.45, PITCH = 24.625, LEFT = -4.35, COUNT = 11
const WIDTH = 24, SPAN = 270
function frame(k) {
  const [[x,z],[a,b]]=k.osm.roads[665].pts.map(p=>k.toXZ(...p))
  const length=Math.hypot(a-x,b-z), u=(a-x)/length, w=(b-z)/length
  const at=(t,v=0)=>[x+u*t-w*v,z+w*t+u*v]
  const tv=(px,pz)=>[(px-x)*u+(pz-z)*w,-(px-x)*w+(pz-z)*u]
  const h=(t,v)=>k.heightAt(...at(t,v))
  const part=(name,t,v=0)=>{
    const [cx,cz]=at(t,v)
    const g=k.section('白樺並木・'+name,cx,cz,Math.atan2(-u,-w),0)
    g.mode='plain'
    return g
  }
  return {x,z,u,w,length,at,tv,h,part}
}

function entrance(k,f) {
  const {beam,cyl,block}=k
  const station=2.36
  const rail=f.part('入口の車止め',station), caps=f.part('車止めの積雪と目印',station)
  rail.near=110
  caps.near=90
  caps.cast=false
  caps.seasons=['winter']
  // 角の丸い車止めを四つ並べ、正面を歩く人のため中央を広く空ける。
  const metal=0x9a9d99
  for(const v of [-3.67,-1.32,1.32,3.67]){
    const base=f.h(station,v), top=base+.725
    for(const sign of [-1,1]){
      const r=v+sign*.54
      const bend=[[r,f.h(station,r)-.07,0],[r,top-.15,0],
        [r-sign*.031,top-.061,0],[r-sign*.092,top-.013,0],[r-sign*.15,top,0]]
      for(let i=1;i<bend.length;i++)beam(rail,bend[i-1],bend[i],.035,metal,6)
      cyl(rail,r,top-.29,0,.0365,.0365,.11,0xb3a167,6)
      cyl(rail,r,top-.39,0,.0365,.0365,.043,0xc3c5c1,6)
    }
    beam(rail,[v-.399,top,0],[v+.399,top,0],.035,metal,6)
    beam(caps,[v-.39,top+.029,0],[v+.39,top+.029,0],.024,0xdee6eb,5)
    block(rail,v,0,1.15,.09,base-.05,top+.035)
  }
  for(const v of [-3.13,.78,4.21]){
    const base=f.h(station,v)
    cyl(caps,v,base+.84,.035,.019,.022,1.76,0xe4e3dc,5)
    for(let j=0;j<3;j++)cyl(caps,v,base+.53+j*.54,.035,.024,.024,.244,0x9a3837,5)
  }
  // 車止めの前に除雪の縁が続く。中央は約1.5m空け、左右の通り抜ける所も低くする。
  const rand=generator(9041)
  const skirt=[[-.45,0],[-.18,.49],[.05,.86],[.27,1],[.46,.89],[.68,.56],[.86,.32],[1.11,.16],[1.43,0]]
  const ramp=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
  for(const sign of [-1,1]){
    let prev
    const p=[],idx=[],snow=[],T=k.THREE
    for(let i=0;i<=72;i++){
      const r=.70+i*.087
      const ends=ramp((r-.70)/.47)*ramp((6.964-r)/1.48)
      const gap=.27+.73*ramp((Math.abs(r-2.49)-.14)/.60)
      const crest=(.359+.047*Math.sin(r*3.8+sign)+.095*rand()+.14*ramp(r-4))*ends*gap
      const shift=.077*Math.sin(r*2.6+sign)+.099*rand()
      const start=p.length/3
      for(const [j,[d,h]] of skirt.entries()){
        const b=d+shift+.093*(rand()-.5)
        const chip=rand()-.5
        const y=f.h(station-b,sign*r)+h*crest*(1+.22*chip)-(h===0 ? .061:.009)
        const tone=.91+.12*h+.16*chip+.092*(rand()-.5)
        snow.push(.763*tone,.833*tone,.925*tone)
        p.push(sign*r,y,b)
        if(!j||prev===undefined)continue
        const a=prev+j-1,c=start+j-1
        if(sign>0)idx.push(a,a+1,c,c,a+1,c+1)
        else idx.push(a,c,a+1,c,c+1,a+1)
      }
      prev=start
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    geo.setAttribute('color',new T.Float32BufferAttribute(snow,3))
    k.add(caps,geo,null)
  }
}

// 同じ灯具をまとめて描く。ガラスと光の輪だけ日没に合わせて変える。
// 柱の位置は照明・動物の配置・地図の空き判定で共用する。
function lanterns(k,f,poles,glow) {
  const {THREE:T,cyl,beam}=k
  const mid=FIRST+PITCH*(COUNT-1)/2, metal=0x35413b
  const body=f.part('左側の六角の街灯',mid,LEFT)
  body.cast=false
  const glass=new T.MeshBasicMaterial({color:0xe2e4dd})
  glass.customProgramCacheKey=()=> 'birchLanternGlass'
  glass.onBeforeCompile=shader=>{
    shader.uniforms.uBirchOn=glow
    shader.fragmentShader='uniform float uBirchOn;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight=mix(outgoingLight,vec3(2.15,1.72,.93),uBirchOn);
      #include <opaque_fragment>`)
  }
  const halo=new T.MeshBasicMaterial({transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,fog:false})
  halo.customProgramCacheKey=()=> 'birchLanternMist'
  halo.onBeforeCompile=shader=>{
    shader.uniforms.uBirchOn=glow
    shader.vertexShader='varying vec3 vBirchRing;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition = modelViewMatrix * instanceMatrix[3];
      vBirchRing = vec3(position.xy,-mvPosition.z);
      mvPosition.xy += position.xy*(1.+.005*min(150.,vBirchRing.z));
      gl_Position = projectionMatrix * mvPosition;`)
    shader.fragmentShader='uniform float uBirchOn; varying vec3 vBirchRing;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
        float r2=dot(vBirchRing.xy,vBirchRing.xy);
        float soft=max(0.,1.-r2);
        outgoingLight=vec3(1.,.677,.184);
        diffuseColor.a=uBirchOn*soft*soft*(.33+.72/(1.+34.*r2))*(1.-smoothstep(170.,330.,vBirchRing.z));
        #include <opaque_fragment>`)
  }
  const panes=new T.InstancedMesh(new T.CylinderGeometry(.179,.114,.357,6),glass,poles.length)
  const mist=new T.InstancedMesh(new T.PlaneGeometry(2,2),halo,poles.length)
  glow.onLevel=level=>{mist.visible=level>0}
  const m=new T.Matrix4()
  poles.forEach(([x,z],i)=>{
    const [t]=f.tv(x,z), y=k.heightAt(x,z), b=mid-t
    cyl(body,0,y+1.28,b,.05,.061,2.72,metal,7)
    cyl(body,0,y+2.54,b,.061,.068,.085,0x536057,7)
    cyl(body,0,y+2.648,b,.119,.048,.121,metal,6)
    cyl(body,0,y+3.093,b,.183,.226,.056,metal,6)
    cyl(body,0,y+3.191,b,.032,.207,.155,0x435149,6)
    cyl(body,0,y+3.282,b,.014,.031,.054,metal,5)
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3
      const edge=(r,h)=>[Math.sin(a)*r,y+h,b+Math.cos(a)*r]
      beam(body,edge(.119,2.693),edge(.187,3.077),.012,metal,4)
    }
    m.makeRotationY(body.angle).setPosition(x,y+2.885,z)
    panes.setMatrixAt(i,m)
    mist.setMatrixAt(i,m)
  })
  for(const [mesh,name] of [[panes,'ガラス'],[mist,'光の輪']]){
    mesh.name='白樺並木・街灯の'+name
    mesh.userData.campusScenery=true
    mesh.userData.shadowSet=true
    mesh.matrixAutoUpdate=false
    mesh.raycast=()=>{}
    mesh.computeBoundingSphere()
    k.scene.add(mesh)
  }
}

function generator(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

// 国道の先で地図の林の輪郭に沿う。畑には植えない。高さと樹形・枝に残る雪は推定。
function skyline(k,f){
  const {THREE:T,scene}=k
  const woods=k.osm.woods[84].pts.map(p=>f.tv(...k.toXZ(...p)))
  const rand=generator(7106)
  function edge(v){
    let t=Infinity
    for(let i=0;i<woods.length;i++){
      const [a,b]=woods[i], [d,e]=woods[(i+1)%woods.length]
      if((b>v)!==(e>v))t=Math.min(t,a+(v-b)*(d-a)/(e-b))
    }
    return t
  }
  const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
  const high=[0x486558,0x516951,0x547464,0x547054,0x647654]
  const low=[0x61794d,0x537856,0x6f8149,0x52765c,0x68774a]
  // 林の内側は立体のまま残し、輪郭だけ既存の針葉樹と同じ枝の透け方にする。
  const fir=scene.getObjectByName('forest:branches')
  let needles=fir?.geometry.attributes.branchSnow && fir.material.map
  if(!needles)scene.traverse(o=>{
    if(!needles && o.material?.map && o.geometry?.attributes?.branchSnow)needles=o.material.map
  })
  const sprays=[],uv=[],faces=[],fresh=[],frost=[]
  const stem=needles ? (g,x,y,z,rt,rb,h,tint,n)=>{
    const log=new T.CylinderGeometry(rt,rb,h,n,1,true)
    log.translate(x,y,z)
    k.add(g,log,tint)
  } : k.cyl
  for(const [lo,hi] of [[-299,-77],[-77,146]]){
    const center=(lo+hi)*.5, t0=edge(center)+13
    const trees=f.part((lo<-77?'左':'右')+'・国道の先の林',t0,center)
    trees.cast=false
    trees.receive=false
    const pos=[],col=[],idx=[],snow=[]
    function crown(t,v,b,height,r,tint) {
      const x=v-center,z=t0-t,sides=5,base=pos.length/3
      const phase=rand()*6.28,tone=new T.Color(tint)
      const leanX=(rand()-.5)*r*.32,leanZ=(rand()-.5)*r*.36
      const point=(a,y,c,bright,white)=>{
        pos.push(a,y,c)
        col.push(tone.r*bright,tone.g*bright,tone.b*bright)
        snow.push(.75*tone.r*bright+.74*white,.85*tone.g*bright+.86*white,tone.b*bright+white)
      }
      const round=rand()<.54
      const shape=needles
        ? (round?[[.18,.32],[.59,.29]]:[[.15,.37],[.62,.24]])
        : (round?[[.13,.63],[.47,.74],[.80,.39]]:[[.18,.71],[.48,.62],[.73,.49]])
      point(x,b,z,.51,.005)
      let prev
      for(const [h,reach] of shape){
        const start=pos.length/3
        for(let j=0;j<sides;j++){
          const a=phase+j*2*Math.PI/sides+.57*h+.22*(rand()-.5)
          const radius=r*reach*(.83+.38*rand())
          const lift=height*(h+.13*(rand()-.5))
          point(x+Math.sin(a)*radius+leanX*h,b+lift,z+Math.cos(a)*radius+leanZ*h,
            (.69+.69*h)*(.79+.42*rand()),.014+.15*h*h*rand())
          const n=(j+1)%sides
          if(prev)idx.push(prev+j,prev+n,start+j,start+j,prev+n,start+n)
          else idx.push(base,start+n,start+j)
        }
        prev=start
      }
      const tip=pos.length/3
      // 芯を一段減らした十面とその乱数を、幹を取り囲む下枝五本に振り分ける。
      if(needles)for(let j=0;j<5;j++){
        const a=phase+j*1.257+.29*rand(),h=.40+.13*rand()
        const len=r*(.53+.23*rand()),w=r*(.43+.16*rand())
        spray(a,h,len,w,.041+.093*rand(),.67*Math.sin(a),1.18,.071)
      }
      const peak=needles ? .84 : 1
      point(x+leanX*peak,b+height*peak,z+leanZ*peak,1.24,.074+.10*rand())
      for(let j=0;j<sides;j++)idx.push(prev+j,prev+(j+1)%sides,tip)

      // 下枝と立ち上がる枝を交ぜ、最後の数本を梢へ向ける。
      const count=height<6?14:21, limbs=count-(height<6?3:4)
      function spray(a,h,len,w,tip,roll,lit,white){
        const first=sprays.length/3,dx=Math.sin(a),dz=Math.cos(a)
        const spread=Math.min(.095,1.005-tip,tip-.014)
        const curl=r*.116*Math.sign(roll*(tip-h))
        for(const q of [0,1])for(const side of [-1,1]){
          const across=side*w*(q?1:.43)
          const reach=len*q+side*(q?-curl:curl)
          const lateral=v+leanX*h+dx*reach-dz*across
          const along=t-leanZ*h-dz*reach-dx*across
          const [px,pz]=f.at(along,lateral)
          const lift=q ? tip+side*roll*spread : h-side*roll*.044
          sprays.push(px,b+height*lift,pz)
          uv.push(side>0?255:0,q*255)
          const l=lit*(q?1.11:.71)*(1+.11*side*roll),s=white*(q ? .87 : .21)
          fresh.push(tone.r*l,tone.g*l,tone.b*l)
          frost.push(.73*tone.r*l+.76*s,.88*tone.g*l+.85*s,tone.b*l+s)
        }
        faces.push(first,first+2,first+1,first+1,first+2,first+3)
      }
      for(let j=0;j<count;j++){
        const a=phase+j*2.4+.43*rand(),top=j>=limbs
        const level=top?(j-limbs+rand())/(count-limbs):(j+rand())/limbs
        const h=top ? .54+.12*level : .31+.48*level
        const len=r*(top ? .74-.51*level : 1.01-.16*h-(round ? .17 : .37)*h*h)*(.91+.32*rand())
        const w=r*(.41+.19*rand())*(top ? .96-.27*level : 1-.12*h),twist=rand()-.5
        const lit=1.13+.58*rand(),white=.035+.24*rand()*rand()+.091*h
        const tip=top ? .871+.125*level : h+(j%3===1 ? .118 : -.19)+.086*twist
        spray(a,h,len,w,tip,twist>0 ? .42+twist : -.42+twist,lit,white)
      }
    }
    for(let row=0;row<2;row++){
      for(let v=lo+rand()*3;v<hi;v+=4.32+rand()*3.9){
        const margin=ease(Math.min((v+300)/48,(146-v)/42))
        const bank=edge(v),t=bank+(row?18:7.5)+rand()*(row?12:6.4)
        const b=f.h(t,v)
        const rise=1.52*Math.sin(v*.098)+.92*Math.sin(v*.17+.34)+1.45*Math.sin(v*.049+1.8)
        // 林の地面は国道より一段低い。根元は地面に置き、枝の下に見える幹を残す。
        const foot=Math.max(b+1.65,f.h(bank-17,v)+.44)+(.25+rand())*(row ? .52 : 1.28)
        const height=4.17+(row?1.48:0)+margin*((row?8.69:4.33)+rise+2.9*(rand()-.5))
        const r=Math.min(height*(.36+.14*rand()),3.53+rand()*1.03)
        const tone=(row?high:low)[Math.floor(rand()*5)]
        const top=foot+.47*height
        stem(trees,v-center,(b-.28+top)*.5,t0-t,.082,.14+.075*rand(),top-b+.28,0x796b59,3)
        crown(t,v,foot,height,r,tone)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const start=trees.p.length
    k.add(trees,geo,null)
    // 季節を切り替えるときだけ樹冠の色を更新する。幹の色は変えない。
    const name=trees.name,summer=Float32Array.from(col),winter=Float32Array.from(snow)
    k.season(s=>{
      const color=scene.getObjectByName(name).geometry.attributes.color
      color.array.set(s==='winter'?winter:summer,start)
      color.needsUpdate=true
    })
  }
  if(!needles)return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(sprays,3))
  geo.setAttribute('uv',new T.BufferAttribute(new Uint8Array(uv),2,true))
  geo.setAttribute('color',new T.Float32BufferAttribute(fresh,3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:needles,alphaTest:.34})
  const mesh=new T.Mesh(geo,mat)
  mesh.name='白樺並木・枝先・国道の先の林'
  mesh.userData.campusScenery=mesh.userData.shadowSet=true
  mesh.matrixAutoUpdate=false
  mesh.raycast=()=>{}
  scene.add(mesh)
  const summer=Float32Array.from(fresh),winter=Float32Array.from(frost)
  k.season(s=>{
    geo.attributes.color.array.set(s==='winter'?winter:summer)
    geo.attributes.color.needsUpdate=true
  })
}

// 既存の枝の節から、落葉後だけ近くの細枝を延ばす。坂の木立と同じ細枝の素材を使う。
function fineTwigs(k){
  const {THREE:T}=k
  const mat=k.scene.getObjectByName('冬の枝先')?.material
  if(!mat)return
  const pos=[],uv=[],idx=[],rand=generator(88097)
  for(const spot of k.birches.spots){
    for(const [root,tip] of spot.sprays??[]){
      const axis=tip.clone().sub(root).normalize()
      axis.y+=.26+.54*rand()
      axis.normalize()
      const angle=6.28*rand()
      const across=axis.clone().cross(new T.Vector3(Math.cos(angle),rand()-.5,Math.sin(angle))).normalize()
      const tile=Math.floor(rand()*4),i=pos.length/3
      const length=1.02+1.21*rand(),width=length*(.84+rand()*.55)
      for(const v of [.012,.986])for(const u of [.012,.986]){
        const p=root.clone().addScaledVector(axis,(v-.03125)*length).addScaledVector(across,(u-.5)*width)
        pos.push(p.x,p.y,p.z)
        uv.push(((tile%2)+u)/2,((tile>>1)+v)/2)
      }
      idx.push(i,i+1,i+3,i,i+3,i+2)
    }
  }
  if(!idx.length)return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  const mesh=new T.Mesh(geo,mat)
  mesh.name='白樺並木・冬の細枝'
  mesh.userData.campusScenery=mesh.userData.shadowSet=true
  mesh.matrixAutoUpdate=false
  mesh.raycast=()=>{}
  k.scene.add(mesh)
  k.season(s=>{mesh.visible=s==='winter'})
}

// 一枚に二種類の濃淡を保存する。赤は左列の灯りと幹による遮りを全長分、
// 緑は縁の欠けた靴跡と脇にこぼれた雪を約32m分。遠くの細かな起伏は平均化する。
function makeMap(T,f,poles,birches){
  const width=160, height=2048
  const bytes=new Uint8Array(width*height*2)
  const roots=birches.spots.map(([x,z])=>f.tv(x,z))
  const sq=n=>n*n
  for(const [x,z] of poles){
    const [s,v]=f.tv(x,z)
    const blockers=roots.filter(([a,b])=>Math.abs(a-s)<10&&b<0)
      .map(([a,b])=>({dt:a-s,dv:b-v,inv:1/(sq(a-s)+sq(b-v))}))
    const low=Math.max(0,Math.floor((s-12)*height/SPAN))
    const high=Math.min(height-1,Math.ceil((s+12)*height/SPAN))
    for(let j=low;j<=high;j++){
      const dt=(j+.5)*SPAN/height-s
      for(let i=0;i<width;i++){
        const dv=(i+.5)*WIDTH/width-WIDTH/2, r2=dt*dt+dv*dv
        if(r2>144)continue
        // 六本の枠が落とす柔らかい影。雪に映る細い影は冬の点灯時だけ重ねる。
        const c=dt/Math.sqrt(.0001+r2), fan=c*(4*c*c-3)
        const bars=sq(sq(sq(fan)))
        let light=sq(1-r2/144)*(1-.31*bars)/(1+.009*r2)
        for(const root of blockers){
          const along=(dt*root.dt+dv*root.dv)*root.inv
          if(along<.99)continue
          const blur=.198+.127*(along-1)
          const edge=sq(dt-root.dt*along)+sq(dv-root.dv*along)
          if(edge<3.2*blur*blur)light*=.067+.933*Math.max(0,Math.min(1,(edge/(blur*blur)-.44)*.42))
        }
        bytes[2*(i+j*width)]=Math.round(255*light)
      }
    }
  }

  const rand=generator(8019)
  const pitch=32, span=3.2
  for(let i=1;i<bytes.length;i+=2)bytes[i]=191
  function stamp(s,v,long,wide,a,strength){
    const da=Math.cos(a),db=Math.sin(a)
    const across=v*width/span+width*.5, along=s*height/pitch
    const xRadius=Math.ceil((Math.abs(db)*long+wide)*width/span*1.32)
    const yRadius=Math.ceil(long*height/pitch*1.38)
    for(let y=Math.floor(along-yRadius);y<=along+yRadius;y++){
      const dy=(y+.5-along)*pitch/height
      for(let x=Math.max(0,Math.floor(across-xRadius));x<=Math.min(width-1,across+xRadius);x++){
        const dx=(x+.5-across)*span/width
        const fore=(dy*da+dx*db)/long,side=(dx*da-dy*db)/wide
        const r=sq(side)+sq(fore*fore)
        if(r>1.62)continue
        const ix=2*((y&(height-1))*width+x)+1
        const tooth=Math.cos(fore*18)*.5+.5
        const depth=r<.91?-55+22*side+18*fore-14*tooth+22*(rand()-.5):
          37*(1.62-r)*(rand()+.6)
        bytes[ix]=Math.max(52,Math.min(254,bytes[ix]+depth*strength))
      }
    }
  }
  // 複数の足跡を重ね、交互の歩幅と向き、踏み外した深い跡を残す。
  for(let track=0;track<5;track++){
    let foot=1
    for(let s=rand()*.5;s<pitch;s+=.49+.23*rand()){
      foot=-foot
      const v=.11*foot+.063*Math.sin(s*Math.PI*.25)+.117*(track-1.5)+.18*(rand()-.5)
      const a=.117*foot+.29*(rand()-.5)
      stamp(s,v,.132+.031*rand(),.05+.018*rand(),a,.65+.49*rand())
      for(let j=0;j<6;j++){
        const chip=.018+.022*rand()
        stamp(s+.31*(rand()-.5),v+.32*(rand()-.5),chip,chip,.15,.35+rand()*.47)
      }
      if(rand()<.22)stamp(s+.13,v+.45+.32*rand(),.152,.056,a,.28+rand()*.32)
    }
  }
  // 右へよけて踏み跡に戻る歩み。片足ずつ位置と深さを変え、外側ほど途切れさせる。
  for(let row=0;row<2;row++){
    let foot=1
    for(let s=rand()*.6;s<pitch;s+=.47+.23*rand()){
      foot=-foot
      const t=s*2*Math.PI/pitch
      const sway=.221*Math.sin(2*t+1.37*row)+.099*Math.sin(5*t+.4*row)
      const v=.595+.327*row+sway+.112*foot+.106*(rand()-.5)
      if(v<.30 || (row && (Math.cos(3*t)>.69 || rand()<.21)))continue
      const a=.13*foot+.15*Math.cos(2*t+1.37*row)+.31*(rand()-.5)
      stamp(s,v,.14+.024*rand(),.056+.015*rand(),a,.82+.38*rand()-.13*row)
      for(let j=0;j<5;j++){
        const chip=.019+.026*rand()
        stamp(s+.34*(rand()-.5),v+.30*(rand()-.5),chip,chip,.15,.41+.37*rand())
      }
    }
  }
  const map=new T.DataTexture(bytes,width,height,T.RGFormat)
  map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.anisotropy=3
  map.needsUpdate=true
  return map
}

const areaDecl=`
  uniform vec4 uBirchAxis;
  uniform float uBirchOn;
  vec2 birchCoord(vec2 pos){
    vec2 d=pos-uBirchAxis.xy;
    return vec2(dot(d,uBirchAxis.zw),dot(d,vec2(-uBirchAxis.w,uBirchAxis.z)));
  }
`

function lighting(k,f,poles,glow){
  const {THREE:T}=k
  const axis={value:new T.Vector4(f.x,f.z,f.u,f.w)}
  const season={value:false}
  k.season(s=>{season.value=s==='winter'})
  const map={value:makeMap(T,f,poles,k.birches)}
  const coat=(mat,label,edit)=>{
    const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'-birch-passage-'+label
    mat.onBeforeCompile=function(shader,renderer){
      prev.call(this,shader,renderer)
      shader.uniforms.uBirchAxis=axis
      shader.uniforms.uBirchOn=glow
      edit(shader)
    }
    mat.needsUpdate=true
  }
  for(const [mesh,label] of [[k.groundMesh,'field'],[k.roadMesh,'walk'],[k.scene.getObjectByName('avenue:snow'),'bank']]){
    if(!mesh)continue
    coat(mesh.material,label,shader=>{
      shader.uniforms.uBirchMap=map
      shader.uniforms.uBirchWinter=season
      shader.fragmentShader='uniform bool uBirchWinter;\n'+shader.fragmentShader
      if(label==='bank'){
        shader.vertexShader='varying vec3 vEarth;\n'+shader.vertexShader.replace(
          '#include <project_vertex>','vEarth=transformed;\n#include <project_vertex>')
        shader.fragmentShader='varying vec3 vEarth;\n'+shader.fragmentShader
      }
      // 路肩をまたいで同じ地面の座標で雪を塗り、元の舗装の端より外側でぼかす。
      // 葉が茂る時期は既存の影の範囲と太陽の向きを使い、細かな木漏れ日だけ重ねる。
      if(label!=='bank'){
        const walk=label==='walk'
        shader.fragmentShader=shader.fragmentShader.replace('#include <alphahash_fragment>',`
          #include <alphahash_fragment>
          vec2 birchLane=birchCoord(vEarth.xz);
          if(uBirchWinter && birchLane.x > -22. && birchLane.x < 4.5 && abs(birchLane.y)<11.){
            vec2 gate=birchLane;
            vec2 grain=texture2D(uRipple,gate*vec2(.31,.21)).rg-.5;
            vec2 sweep=texture2D(uRipple,gate*vec2(.079,.012)).rg-.5;
            float crossway=gate.x+3.79-.0313*(gate.y+.10);
            float approach=gate.y+.10+.0544*(gate.x+3.79);
            float edge=abs(crossway+.34*sweep.x+.12*grain.x);
            float across=1.-smoothstep(1.65,3.92,edge);
            float toward=(1.-smoothstep(1.15,2.90,abs(approach+.36*sweep.y+.16*grain.y)))
                         *(1.-smoothstep(-7.6,-3.9,gate.x));
            float compact=across+(1.-across)*toward*.86;
            vec3 cover=mix(vec3(.772,.836,.917),vec3(.577,.651,.735),compact);
            cover*=1.+.117*grain.x+.087*grain.y+.11*sweep.x+.072*sweep.y;
            float lip=1.-smoothstep(.08,.66,abs(gate.x-1.12+.29*sweep.y+.21*grain.y));
            cover+=vec3(.13,.118,.092)*lip*(.78+.72*grain.x);
            float feather=smoothstep(-22.,-15.,gate.x)*(1.-smoothstep(1.9,4.5,gate.x))
                         *(1.-smoothstep(7.3,11.,abs(gate.y)));
            diffuseColor.rgb=mix(diffuseColor.rgb,cover,feather);
          }
          ${walk?'vec2 birchSlope=vec2(0.);':''}
          if(uBirchWinter && birchLane.x>0. && birchLane.x<265. && abs(birchLane.y)<${walk?'2.4':'5.15'}){
            vec2 lane=birchLane;
            vec2 drift=texture2D(uRipple,lane*vec2(.029,.12)).rg-.5;
            vec2 eddy=texture2D(uRipple,lane*vec2(.0083,.032)).rg-.5;
            float blend=smoothstep(.3,2.,lane.x)*(1.-smoothstep(258.,264.8,lane.x));
            blend*=1.-smoothstep(2.58,4.76,abs(lane.y)+.24*drift.y+.41*eddy.y);
            vec3 steps=vec3(.772,.836,.917)*(1.+.045*drift.x+.04*eddy.y-.034*drift.y);
            ${walk?`
            float bend=smoothstep(18.,51.,lane.x)*(1.-smoothstep(73.,114.,lane.x));
            float shift=mix(.17*sin(lane.x*.23)+.071*sin(lane.x*.47),-1.21-.066*sin(lane.x*.26),bend);
            float across=lane.y-shift-.031*(drift.y+drift.x)-.059*eddy.y;
            if(abs(across)<1.52){
              vec2 stStep=vec2(.5+across/3.2,lane.x/32.);
              float track=texture2D(uBirchMap,stStep).g;
              float dip=1.-smoothstep(.135,.51,abs(across)+.11*drift.y);
              float core=abs(across+.106+.047*drift.x+.066*eddy.x);
              float groove=(1.-smoothstep(.023,.166,core))*smoothstep(1.5,8.,lane.x);
              float ridge=1.-smoothstep(.02,.11,abs(core-.17)+.038*drift.y);
              float detail=1.-smoothstep(9.,32.,distance(cameraPosition,vEarth));
              if(detail>0.){
                vec2 slope=vec2(texture2D(uBirchMap,stStep+vec2(1./160.,0.)).g,
                  texture2D(uBirchMap,stStep+vec2(0.,1./2048.)).g)-track;
                slope.x+=(.48*groove+.23*dip)*drift.x;
                birchSlope=(slope.x*vec2(-uBirchAxis.w,uBirchAxis.z)+slope.y*uBirchAxis.zw)*detail*blend;
              }
              float heel=dot(birchSlope,vec2(-uBirchAxis.w,uBirchAxis.z));
              steps*=clamp(1.-.122*dip-.164*groove+.072*ridge+(.18*drift.y+.13*eddy.x)*dip
                +1.15*(track-.749)+.45*heel,.29,1.29);
            }`:''}
            diffuseColor.rgb=mix(diffuseColor.rgb,steps,blend);
          }`)
        if(walk)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          if(uBirchWinter && dot(birchSlope,birchSlope)>.00001)
            normal=normalize(normal-mat3(viewMatrix)*vec3(birchSlope.x,0.,birchSlope.y)*1.54);`)
      }
      shader.fragmentShader=areaDecl+'uniform sampler2D uBirchMap;\n'+
        shader.fragmentShader.replace('#include <opaque_fragment>',`
          ${label!=='bank'?`
          if(!uBirchWinter && uDrift.z>.014 && birchLane.x>0. && birchLane.x<265. && abs(birchLane.y)<11.){
            float shadeLeaves=smoothstep(.07,.58,max(canopy,.78*soft));
            float sunLeaves=shadeLeaves*min(1.,1.23*uDrift.z)*(1.-smoothstep(7.,11.,abs(birchLane.y)))
                *smoothstep(0.,6.,birchLane.x)*(1.-smoothstep(257.,265.,birchLane.x));
            vec2 lightXZ=vEarth.xz+uCast.xy*.82;
            vec2 gap=texture2D(uRipple,lightXZ*.025).rg;
            vec2 spray=texture2D(uRipple,lightXZ*.093).rg;
            float speck=smoothstep(.52,.728,.48*gap.x+.23*gap.y+.29*spray.x);
            outgoingLight*=1.-.075*sunLeaves;
            outgoingLight+=sunLeaves*speck*vec3(1.,.915,.704)*(.024+.44*diffuseColor.rgb);
          }`:''}
          if(uBirchOn>.001){
            vec2 lane=birchCoord(vEarth.xz);
            vec2 stBirch=vec2(.5+(lane.y-(${LEFT}))/${WIDTH.toFixed(1)},lane.x/${SPAN.toFixed(1)});
            if(stBirch.x>0. && stBirch.x<1. && stBirch.y>0. && stBirch.y<1.){
              float pathGlow=texture2D(uBirchMap,stBirch).r*smoothstep(0.,3.,lane.x);
              if(uBirchWinter && pathGlow>.018){
                float along=lane.x-${FIRST};
                along-=${PITCH}*clamp(floor(along/${PITCH}+.5),0.,${COUNT-1}.);
                vec2 ray=vec2(along,lane.y-(${LEFT}));
                float r2=dot(ray,ray);
                float c=along*inversesqrt(.0001+r2);
                float spoke=c*(4.*c*c-3.);
                float penumbra=smoothstep(.035,.49,r2)*(1.-smoothstep(16.,86.,r2));
                pathGlow*=1.-.29*penumbra*smoothstep(.74,.998,spoke*spoke);
              }
              float bounce=dot(diffuseColor.rgb,vec3(.38,.47,.15));
              outgoingLight*=1.-uBirchOn*pathGlow*vec3(.018,.14,.46);
              outgoingLight+=uBirchOn*pathGlow*vec3(1.,.641,.206)*(.069+.87*bounce);
            }
          }
          #include <opaque_fragment>`)
    })
  }
  k.roadMesh.material.addEventListener('dispose',()=>map.value.dispose())

  // 白樺の幹のうち一番近い灯具を向く面だけに暖色をのせる。枝先やほかの林では消える。
  const trunk=k.scene.getObjectByName('avenue:trunk')
  if(trunk)coat(trunk.material,'trunk',shader=>{
    shader.vertexShader=areaDecl+'varying float vBirchBark;\n'+
      shader.vertexShader.replace('#include <project_vertex>',`
        vBirchBark=0.;
        #ifdef USE_INSTANCING
          if(uBirchOn>.001){
            vec3 wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
            vec2 lane=birchCoord(wp.xz);
            float n=clamp(floor((lane.x-${FIRST})/${PITCH}+.5),0.,${COUNT-1}.);
            float d=${FIRST}+n*${PITCH}-lane.x;
            vec2 dir=d*uBirchAxis.zw+(${LEFT}-lane.y)*vec2(-uBirchAxis.w,uBirchAxis.z);
            vec3 ray=vec3(dir.x,instanceMatrix[3].y+3.04-wp.y,dir.y);
            vec3 bark=normalize(mat3(instanceMatrix)*objectNormal);
            float face=max(0.,dot(bark,normalize(ray)));
            float r2=dot(ray,ray);
            vBirchBark=uBirchOn*face*(1.-smoothstep(21.,92.,r2))/(1.+.071*r2);
          }
        #endif
        #include <project_vertex>`)
    shader.fragmentShader='varying float vBirchBark;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=vBirchBark*vec3(1.,.631,.165)*(.16+1.49*diffuseColor.rgb);
      #include <opaque_fragment>`)
  })
}

export default function build(k){
  const f=frame(k), glow=k.lamps.birchGlow
  if(!glow)throw Error('白樺並木の灯りの組み立てを確認してください')
  const poles=Array.from({length:COUNT},(_,i)=>f.at(FIRST+i*PITCH,LEFT))
  entrance(k,f)
  skyline(k,f)
  fineTwigs(k)
  lanterns(k,f,poles,glow)
  lighting(k,f,poles,glow)
  // 通常の街灯の照明地図は作成済み。以後の動物や目印の配置には新しい灯具の位置を渡す。
  k.lamps.spots.push(...poles)
  k.season(name=>{glow.winter=name==='winter'})
}
