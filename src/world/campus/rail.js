// 講堂脇の道案内と路肩の柵。ゲームの季節掲示板とは別の場所にある。
// 案内面の右を +u、手前を +v とする。支柱はそれぞれの足元の地面まで下ろす。
export default function rail(k) {
  const {THREE, section, path, offset, heightAt, box, cyl, beam, ball, add, block} = k
  const [x,z] = path(144.2,3.52), [rx,rz] = path(144.2,4.52)
  const angle = Math.atan2(z-rz,rx-x), base = heightAt(x,z)
  const fixed = section('講堂脇の道案内と黄柵',x,z,angle,base)
  const winter = section('分岐の仮設柵と積雪の目印',x,z,angle,base)
  fixed.mode = winter.mode = 'plain'
  winter.seasons = ['winter']
  const floor = (u,v) => heightAt(...offset(fixed,u,v))-base
  const shape = pts => new THREE.Shape(pts.map(([u,h])=>new THREE.Vector2(u,h)))
  const face = (points,v,color) => add(fixed,new THREE.ShapeGeometry(shape(points)).translate(0,0,v),color)
  const metal = '#3b2d29', edge = '#533d33', lip = '#291f20', brass = '#9f9278'
  const white = '#ecf0e9'

  // 柵の脚元に寄せられた雪。外側を地面まで下げ、隣の山とは不規則な縁で重ねる。
  function drift(u,v,width,depth,rise,angle=0) {
    const nx=Math.cos(angle), nz=Math.sin(angle), count=11
    const p=[u,floor(u,v)+rise,v], idx=[]
    for (const [r,k] of [[.36,.85],[.71,.49],[1,0]]) {
      for (let i=0;i<count;i++) {
        const a=i*2*Math.PI/count, scale=r*(1+.09*Math.sin(5*a+v)+.12*Math.cos(3*a-u))
        const dx=width*scale*Math.cos(a), dz=depth*scale*Math.sin(a)
        const x=u+nx*dx-nz*dz, z=v+nz*dx+nx*dz
        const h=k===0?-.04:rise*k*(1+.095*Math.cos(4*a+3*r))
        const j=p.length/3, next=(i===count-1?j-count+1:j+1)
        p.push(x,floor(x,z)+h,z)
        if (r<.5) idx.push(0,next,j)
        else idx.push(j-count,next-count,j,j,next-count,next)
      }
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
    geo.setIndex(idx)
    add(winter,geo,'#e3f0ff')
  }

  // 二本脚の間に奥行きのあるケースを挟む。裏は折り返した縁と留め具まで。
  for (const side of [-1,1]) {
    const u = side*.676, y = floor(u,0)
    box(fixed,u,(1.88+y)/2,0,.064,2.096-y,.108,metal)
    box(fixed,u,1.99,0,.066,.014,.112,lip)
    box(fixed,u*.971,1.47,.054,.009,1.015,.005,edge)
    for (const level of [1,1.955]) {
      box(fixed,u*.944,level,.001,.025,.031,.062,lip)
      cyl(fixed,u,level,-.056,.009,.009,.008,brass,6,0,Math.PI/2)
    }
  }
  drift(-.69,.02,.48,.35,.071,.14)
  drift(1.13,-.82,1.71,.59,.149,-1.12)
  box(fixed,0,1.482,-.018,1.27,1.014,.052,metal)
  box(fixed,0,1.482,-.045,1.21,.952,.011,'#625349')
  box(fixed,0,1.482,.015,1.205,.948,.021,'#214040')
  for (const side of [-1,1]) {
    box(fixed,side*.612,1.482,.027,.046,1.014,.045,edge)
    box(fixed,side*.587,1.482,.028,.009,.936,.02,lip)
    box(fixed,0,1.482+side*.485,.027,1.178,.044,.045,edge)
    box(fixed,0,1.482+side*.461,.028,1.17,.008,.02,lip)
    for (const y of [1.039,1.925]) cyl(fixed,side*.584,y,-.053,.008,.008,.007,brass,6,0,Math.PI/2)
  }
  block(fixed,0,0,1.416,.108,-.096,2.14)

  // 掲示面は白い区画と緑地。左下に地板を残し、背後の校舎に向かう矢印だけを抜く。
  const rect = (a,b,c,d,ink) => face([[a,b],[c,b],[c,d],[a,d]],.03,ink)
  rect(-.55,1.574,-.151,1.905,'#dce6df')
  rect(-.131,1.573,.295,1.904,white)
  rect(.321,1.574,.558,1.904,'#d5dfd8')
  rect(-.104,1.108,.198,1.548,'#dbe5dc')
  rect(.224,1.106,.553,1.548,'#e6ede7')
  const lawn = (points,color) => face(points,.034,color)
  lawn([[-.522,1.6],[-.36,1.6],[-.438,1.714],[-.522,1.71]],'#84ad91')
  lawn([[-.522,1.877],[-.174,1.877],[-.174,1.838],[-.405,1.749],[-.522,1.758]],'#9aba9f')
  lawn([[-.386,1.717],[-.174,1.794],[-.174,1.6],[-.309,1.6]],'#b4ceb1')
  lawn([[-.104,1.825],[.035,1.871],[.145,1.764],[.05,1.67],[-.104,1.778]],'#92b9a2')
  lawn([[.021,1.596],[.207,1.781],[.263,1.736],[.263,1.596]],'#a9c6ae')
  lawn([[.344,1.599],[.344,1.87],[.439,1.87],[.532,1.752],[.532,1.712],[.444,1.599]],'#adc9b8')
  lawn([[-.077,1.522],[.167,1.522],[.167,1.311],[.109,1.295],[-.077,1.397]],'#9bb99c')
  lawn([[-.077,1.355],[.082,1.27],[.069,1.143],[-.077,1.143]],'#78a38e')
  lawn([[.25,1.52],[.526,1.52],[.526,1.418],[.278,1.321],[.25,1.34]],'#b9d0b9')
  lawn([[.25,1.139],[.25,1.27],[.34,1.296],[.46,1.139]],'#86ad95')
  lawn([[.376,1.317],[.526,1.375],[.526,1.139],[.503,1.139]],'#9bbfa9')

  box(fixed,0,2.064,-.003,1.39,.157,.058,'#765540')
  for (const side of [-1,1]) {
    const arrow = pts => face(pts.map(([a,b])=>[.399+a,2.063+side*b]),.03,white)
    arrow([[-.064,.012],[.028,.012],[-.014,.064],[-.064,.064]])
    arrow([[.063,0],[.063,.064],[.012,.064]])
  }
  ball(winter,.421,2.143,-.006,.126,.024,.04,'#edf6fc',1)

  // 案内板より一段奥にある低い黄柵。手前の柱には斜めの黒い保護帯が巻かれている。
  const yellow = '#c39a4c', joint = '#997339'
  const left = -1.045, right = 1.605, behind = -1.91
  const top = floor((left+right)/2,behind)+.604
  for (const u of [left,right]) {
    const y = floor(u,behind)
    cyl(fixed,u,(top+y)/2,behind,.023,.023,top-y+.146,yellow,8)
    cyl(fixed,u,top,behind,.039,.039,.075,joint,8)
    cyl(fixed,u,top+.065,behind,.025,.025,.016,'#826037',8)
  }
  drift(left+.035,behind,.5,.46,.094)
  drift(right+.38,behind+.02,.84,.75,.182,-.26)
  beam(fixed,[left-.064,top,behind],[right+.065,top,behind],.025,yellow,9)
  for (const u of [left,right]) {
    cyl(fixed,u,top,behind,.033,.033,.083,joint,8,0,0,Math.PI/2)
    cyl(fixed,u,top,behind+.04,.012,.012,.018,brass,6,0,Math.PI/2)
  }
  const band = new THREE.BufferGeometry(), positions=[], indices=[]
  for (let i=0;i<=40;i++) {
    const a=i*Math.PI/4, y=top-.598+i*.0128
    for (const h of [y,y+.054]) positions.push(left+.024*Math.sin(a),h,behind+.024*Math.cos(a))
    const j=2*i
    if (i<40) indices.push(j,j+2,j+1,j+1,j+2,j+3)
  }
  band.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  band.setIndex(indices)
  add(fixed,band,'#28282b')
  block(fixed,(left+right)/2,behind,right-left+.128,.068,top-.63,top+.067)

  // 輪と輪の間をつなぎ、内側に見えないふたを残さない。下端は地面に埋める。
  function sleeve(rings,tone) {
    const geo=new THREE.BufferGeometry(), p=[], rgb=[], index=[]
    const n=rings[0].length
    for (let i=0;i<rings.length;i++) {
      const first=p.length/3, last=i===rings.length-1
      const color=new THREE.Color(tone(last?i-1:i))
      for (let j=0;j<n;j++) {
        p.push(...rings[i][j])
        rgb.push(color.r,color.g,color.b)
        if (last) {
          if (j>1) index.push(first,first+j-1,first+j)
        } else {
          p.push(...rings[i+1][j])
          rgb.push(color.r,color.g,color.b)
          const a=first+2*j, b=first+2*((j+1)%n)
          index.push(a,b,a+1,a+1,b,b+1)
        }
      }
    }
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
    geo.setIndex(index)
    add(winter,geo,null)
  }

  // 黄柵の端に寄せて立つ冬囲い。ひもの場所で布が締まり、その上下にひだができる。
  const wrapX = 1.49, wrapZ = -1.734, bottom = floor(wrapX,wrapZ)
  const cover = [[-.03,.064],[.135,.093],[.19,.078,1],[.245,.09],[.337,.084],[.39,.068,1],
    [.46,.093],[.62,.101],[.756,.081],[.84,.063,1],[.936,.076],[1.1,.089],[1.191,.071],
    [1.24,.051,1],[1.289,.064],[1.35,.021]]
  sleeve(cover.map(([y,r,tie],i)=>{
    const u=wrapX+.074*y
    if (tie) cyl(winter,u,bottom+y,wrapZ,r+.008,r+.008,.013,'#6f6963',8,0,0,.056*Math.cos(i))
    return Array.from({length:7},(_,j)=>{
      const a=2*Math.PI*j/7, wave=tie||i===cover.length-1?0:Math.sin(a*3+1.8*i)
      const size=r*(1+.152*wave)
      return [u+size*Math.sin(a),bottom+y+.016*wave,wrapZ+size*Math.cos(a)]
    })
  }),i=>cover[i][2]?'#cad5dd':'#e9edf1')
  cyl(winter,wrapX+.104,bottom+1.373,wrapZ,.018,.018,.173,'#856b52',6)
  box(winter,wrapX+.064,bottom+1.351,wrapZ,.051,.089,.022,'#ca506c',0,0,-.34)
  block(winter,wrapX+.062,wrapZ,.182,.181,bottom-.025,bottom+1.435)

  // 除雪した道の端から斜面へ続く緑の仮設柵。脚は切り抜きを通して向こうの雪が見える。
  const fragment = shape([[-.221,-.016],[.221,-.016],[.215,.106],[.076,.738],[.057,.759],
                          [-.057,.759],[-.076,.738],[-.215,.106]])
  for (const opening of [
    [[0,.089],[.131,.301],[.067,.535],[-.067,.535],[-.131,.301]],
    [[-.181,.045],[-.061,.045],[-.161,.204]],
    [[.181,.045],[.061,.045],[.161,.204]],
    [[-.06,.601],[.06,.601],[.043,.683],[-.043,.683]]
  ]) fragment.holes.push(shape(opening))
  const green = '#237e5a', trim = '#d0a54c', pipe = '#818987'
  const upright = new THREE.ExtrudeGeometry(fragment,{depth:.06,bevelEnabled:false}).translate(0,0,-.03)
  const stripe = new THREE.ShapeGeometry(shape([[-.022,.105],[-.144,.3],[-.165,.297],[-.039,.087]]))
  function barricade(a,b) {
    const [aX,aZ,liftA]=a, [bX,bZ,liftB]=b
    const ay=floor(aX,aZ)+liftA, by=floor(bX,bZ)+liftB
    const span=Math.hypot(bX-aX,bZ-aZ), turn=Math.atan2(aZ-bZ,bX-aX)
    const u=(aX+bX)/2, v=(aZ+bZ)/2, y=(ay+by)/2
    const line = (d,h=0) => [aX+(bX-aX)*d,ay+(by-ay)*d+h,aZ+(bZ-aZ)*d]
    for (const end of [0,1]) {
      const [i,j,l]=line(end), heading=turn+Math.PI/2
      const feet = mesh => mesh.rotateY(heading).translate(i,j,l)
      add(winter,feet(upright.clone()),green)
      for (const side of [-1,1]) {
        add(winter,feet(stripe.clone().translate(0,0,.034).rotateY(side===1?0:Math.PI)),trim)
      }
      for (const h of [.237,.767]) {
        cyl(winter,i,j+h,l,.046,.046,.092,green,8,turn,0,-Math.PI/2)
        const cap=line(end===0?-.025:1.025,h)
        cyl(winter,...cap,.026,.026,.022,trim,8,turn,0,-Math.PI/2)
      }
      box(winter,i,j+.238,l,.057,.063,.179,green,turn)
      block(winter,i,l,.088,.442,j-.02,j+.796,turn)
    }
    for (const h of [.237,.767]) {
      beam(winter,line(-.022,h),line(1.022,h),.023,pipe,8)
      for (const d of [.142,.84]) beam(winter,line(d,h),line(d+.012,h),.024,'#ab965f',8)
    }
    // 薄い無地の札は上側の管から下げる。
    box(winter,u,y+.676,v,.434,.159,.014,'#e4e5db',turn,0,Math.atan2(by-ay,span))
    for (const d of [.442,.558]) cyl(winter,...line(d,.753),.007,.007,.078,'#5b5953',5)
    block(winter,u,v,span+.153,.094,Math.min(ay,by)-.026,Math.max(ay,by)+.815,turn)
  }
  // 二組の切れ目と、右の脚から道の中央を経て講堂へ進む幅を確保する。
  drift(-12.42,.52,1.89,1.18,.355,-.14)
  drift(-10.53,.69,1.55,.83,.223,.029)
  drift(-9.39,.73,.82,.74,.167,-.19)
  drift(-7.45,.62,.681,.61,.123,-.11)
  drift(-5.24,-.91,1.52,.421,.191,-1.42)
  barricade([-11.91,.825,.216],[-9.155,.776,.113])
  barricade([-7.569,.328,.075],[-4.918,-.06,0])
  upright.dispose()
  stripe.dispose()

  function snowPole(u,v,height,du,dv,baseType) {
    const y=floor(u,v), bands=baseType==='bank'?5:6
    const rings=Array.from({length:bands+1},(_,i)=>Array.from({length:7},(_,j)=>{
      const a=j*Math.PI*2/7, t=i/bands
      return [u+du*t+.043*Math.sin(a),y+height*t,v+dv*t+.043*Math.cos(a)]
    }))
    sleeve(rings,i=>(bands-i)%2?'#b12e3e':'#f8f5ea')
    if (baseType==='stone') {
      cyl(winter,u,y+.046,v,.113,.153,.231,'#64625c',6,.23,.08,.115)
      drift(u+.087,v-.24,.49,.43,.147,.05)
    } else if (baseType==='bank') drift(u+.079,v,.72,.95,.176,-.18)
    else drift(u,v,.34,.28,.109,.27)
    block(winter,u+du/2,v+dv/2,.086+Math.abs(du),.086+Math.abs(dv),y-.02,y+height)
  }
  snowPole(-10.21,-2.155,1.635,-.078,0)
  snowPole(-10.95,-4,1.635,-.034,0)
  // 直角に曲がって下る道。左の根元は石が露出し、右は雪に隠れている。
  snowPole(-16.09,-5.45,1.70,0,.072,'stone')
  snowPole(-16.02,-13.48,1.66,0,.041,'bank')
}
