// 農道から見える温室と圃場。位置は本編の地図、断面・仕上げ・積雪量は推定。
// 道路・地形・建物の輪郭・当たりはそのまま使う。頂点座標は各区画の中心からの距離。
export default function build(k) {
  const { THREE:T, osm, toXZ, heightAt, box, section, parts } = k
  const world = f => f.pts.map(p => toXZ(...p))
  const mix = (a,b,t) => a+(b-a)*t
  const dist = ([x,z],[a,b]) => Math.hypot(a-x,b-z)
  const clamp = v => Math.min(1,Math.max(0,v))
  const smooth = v => { const t=clamp(v); return t*t*(3-2*t) }
  function grain(n) {
    let v = Math.imul(n^(n>>>16),0x21f0aaad)
    v = Math.imul(v^(v>>>15),0x735a2d97)
    return ((v^(v>>>15))>>>0)/2147483648-1
  }
  function noise(t,seed) {
    const n=Math.floor(t)
    return mix(grain(n+seed),grain(n+seed+1),smooth(t-n))
  }
  const tones = new Map()
  function paint(n) {
    if (!tones.has(n)) tones.set(n,new T.Color(n))
    return tones.get(n)
  }
  function group(name,x,z,season,near) {
    const g=section(name,x,z)
    g.mode='plain'
    g.cast=false
    if (season) g.seasons=season
    if (near) g.near=near
    return g
  }
  // 隣り合う断面をつなぐ。色と頂点を共有して、雪の肩には角を立てない。
  function surface(g,soft=false) {
    const pos=[],col=[],idx=[]
    function row(points,first) {
      const n=points.length, i=pos.length/3
      for (const [x,y,z,ink,gain=1] of points) {
        const c=paint(ink)
        pos.push(x-g.x,y,z-g.z)
        col.push(c.r*gain,c.g*gain,c.b*gain)
      }
      if (first) return
      for (let j=i;j<i+n-1;j++) idx.push(j-n,j-n+1,j+1, j-n,j+1,j)
    }
    function finish() {
      if (!idx.length) return
      const a=new T.BufferGeometry()
      a.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      a.setAttribute('color',new T.Float32BufferAttribute(col,3))
      a.setIndex(idx)
      a.computeVertexNormals()
      if (soft) {
        const n=a.attributes.normal, v=new T.Vector3()
        for (let j=0;j<n.count;j++) {
          v.fromBufferAttribute(n,j)
          v.y+=.65
          v.normalize()
          n.setXYZ(j,v.x,v.y,v.z)
        }
      }
      k.add(g,a,null)
    }
    return {row,finish}
  }

  function houses(name,ids) {
    const list=ids.map(i=>parts.get(i)).filter(p=>p?.fp?.kind==='greenhouse'&&p.fp.gable)
    if (!list.length) return
    const x=list.reduce((s,p)=>s+p.fp.cx,0)/list.length
    const z=list.reduce((s,p)=>s+p.fp.cz,0)/list.length
    const frame=group(name+'・棟と軒',x,z)
    const near=group(name+'・窓枠と垂木',x,z,null,87)
    const snow=group(name+'・軒の薄雪',x,z,['winter'],134)
    const cover=surface(snow)
    for (const {fp,highest} of list) {
      const { dx,dz,peak:[cx,cz],edges,rise,slope }=fp.gable
      const L=Math.max(...edges.map(([a,b])=>(a-cx)*dx+(b-cz)*dz))
      const W=rise/slope, top=fp.top, tilt=Math.atan(slope)
      const wallH=Math.min(3.5,Math.max(2.65,top-highest+.44))
      const paneDepth=(214/256)*wallH
      const point=(u,v)=>[cx+dx*u-dz*v,cz+dz*u+dx*v]
      const phi=Math.atan2(-dz,dx)
      // u は棟に沿う方向、v は棟から軒へ。地図では実験棟が温室の片端に接する。
      const attached=fp===parts.get(710)?.fp
      const bar=(g,u,y,v,l,h,w,ink,rx=0)=>{
        const [a,b]=point(u,v)
        box(g,a-x,top+y,b-z,l,h,w,ink,phi,rx)
      }
      // 細い窓枠と垂木は、ガラス側と軒に隠れる両端を省いたコの字の断面。
      // 方向は表側の法線、断面の幅方向の順で指定する。
      function rib(u,y,v,long,rise,across,out,wide,ink) {
        const [a,b]=point(u,v),color=paint(ink)
        const world=([i,j,k])=>[i*dx-k*dz,j,i*dz+k*dx]
        const length=world([long,rise,across]),normal=world(out),width=world(wide)
        const cross=[length[1]*width[2]-length[2]*width[1],length[2]*width[0]-length[0]*width[2],length[0]*width[1]-length[1]*width[0]]
        const sign=cross[0]*normal[0]+cross[1]*normal[1]+cross[2]*normal[2]>0?1:-1
        const path=[[-1,-1],[-1,1],[1,1],[1,-1]]
        for (let i=0;i<3;i++) {
          const s=near.p.length/3
          for (let j=0;j<4;j++) {
            const t=j===0||j===3?-.5:.5
            const [du,dv]=path[j<2?i:i+1]
            for (let d=0;d<3;d++) {
              near.p.push([a-x,top+y,b-z][d]+t*length[d]+du*.033*width[d]+dv*.035*normal[d])
              near.n.push(i===1?normal[d]:(i-1)*width[d])
            }
            near.light.push(0); near.col.push(color.r,color.g,color.b)
          }
          if (sign>0) near.idx.push(s,s+1,s+2,s,s+2,s+3)
          else near.idx.push(s,s+2,s+1,s,s+3,s+2)
        }
      }
      const bays=Math.round(L*2/5.5)
      bar(frame,0,rise+.035,0,L*2+.05,.096,.134,0x819395)
      for (const side of [-1,1]) {
        // 左右二枚の折り返しで棟を覆う。本編の軒先は外壁から24cm出ている。
        bar(frame,0,rise+.066,side*.092,L*2+.064,.036,.197,0xe5ebe8,side*tilt)
        // この二棟の向かい合う壁は約38cmしか離れておらず、既存の軒が重なる。
        const valley=side===-1&&(fp===parts.get(734)?.fp||fp===parts.get(730)?.fp)
        if (!valley) bar(frame,0,-.165,side*(W+.225),2*L,.103,.088,0x627776)
        if (!valley) bar(frame,0,-.055,side*(W+.248),2*L+.015,.044,.071,0xc6d2cf)
        // 既存窓の区切りに柱を合わせ、斜面の下手でも基礎を覆わない。
        for (let j=0;j<=bays;j++) {
          const u=mix(-L+.05,L-.05,j/bays)
          const [a,b]=point(u,side*W)
          const depth=Math.min(paneDepth,top-heightAt(a,b)-.07)
          if (depth>.32) rib(u,-(depth+.207)/2,side*(W+.022),0,depth-.207,0,[0,0,side],[1,0,0],0x879999)
          if (j>0&&j<bays) {
            rib(u,.5*rise+.023,side*W*.5,0,-rise,side*W,[0,Math.cos(tilt),side*Math.sin(tilt)],[1,0,0],0xbdccc8)
          }
        }
        // 両端の破風と格子。実験棟に接する面には追加しない。
        for (const end of [-1,1]) {
          if (attached && end===1) continue
          bar(frame,end*(L+.06),.5*rise-.016,side*(W+.06)*.5,
              .12,.126,Math.hypot(rise,W)+.17,0xb8c9c7,side*tilt)
          rib(end*(L+.118),.5*rise+.024,side*(W+.06)*.5,0,-rise,side*(W+.08),
              [end,0,0],[0,Math.cos(tilt),side*Math.sin(tilt)],0xe7ece9)
          if (side===1) {
            // 妻面のガラスは上ほど明るい。既存の屋根の内側に納め、窓枠を手前に通す。
            const H=rise-.2, span=end*(H-.015)/slope, start=frame.p.length/3
            for (const [v,y,ink] of [[0,H,0xbcd3d6],[span,.015,0x799599],[-span,.015,0x849e9f]]) {
              const [a,b]=point(end*(L+.014),v),c=paint(ink)
              frame.p.push(a-x,top+y,b-z)
              frame.n.push(end*dx,0,end*dz)
              frame.col.push(c.r,c.g,c.b)
              frame.light.push(0)
            }
            frame.idx.push(start,start+1,start+2)
            rib(end*(L+.051),-.44*wallH,0,0,0,2*W,[end,0,0],[0,1,0],0xbac7c3)
          }
          for (let j=side===1?0:1;j<=3;j++) {
            const v=side*W*j/4, h=rise*(1-j/4)-.157
            const [a,b]=point(end*L,v),depth=Math.min(paneDepth,top-heightAt(a,b)-.07)
            rib(end*(L+.026),(h-depth)*.5,v,0,h+depth,0,[end,0,0],[0,0,1],0xafbfbc)
          }
        }
        // 軒の上だけに幅の変わる雪。上面の細い骨組みを全部覆わない。
        const seed=Math.round(171*cx+cz)+11*side
        const count=Math.ceil(2*L/2.48)
        for (let i=0;i<=count;i++) {
          const u=mix(-L+.04,L-.04,i/count)
          const span=.77+.25*noise(u*.19,seed)+.13*grain(seed+i)
          const depth=.10+.021*noise(u*.33,seed+4)+.012*grain(seed-i)
          const rim=(delta,h,ink)=>{
            const [a,b]=point(u,(W+delta)*side)
            // 妻側に向かって雪を薄くし、端を屋根と水切りに収める。
            const thickness=i===0||i===count?-.023:h
            return [a,top-delta*slope+thickness,b,ink]
          }
          const strip=[rim(-span,-.034,0xc9d8e1),rim(-span*.52,depth*.67,0xe1ebf0),
            rim(.015,depth,0xeaf2f6),rim(valley ? .10 : .21,depth*.91,0xe0ecf1),rim(valley ? .145 : .238,-.009,0xb1c4d2)]
          cover.row(side>0?strip:strip.reverse(),i===0)
        }
      }
    }
    cover.finish()
  }
  houses('南の実験棟に続く温室',[710])
  houses('西の農道沿いの温室',[717,734,730,720,706,1336,727,1369,1371,1370,1368])

  // 各区画の土の縁には、道路側の緩い肩と畑側の土の見える面を作る。
  // 冬は同じ場所を丸みのある雪の断面に差し替える。足元の標高は変えない。
  const earth=[0x68583e,0x84654c,0x936d50,0x7a5c42,0x725840]
  const turf=[0x577f4a,0x679151,0x7a9f58,0x729447,0x60813e]
  const channel=[0x63583e,0x727849,0x86974f,0x728d42,0x57723c]
  const white=[0xcad9e3,0xdce5ef,0xeef3f6,0xe3ebf5,0xcddfea]
  // 雪と土の粒、数cmのかたまり、地色のむら。全区画で2枚だけを共有する。
  const finishes=new Map()
  function finishMaterial(snow) {
    if (finishes.has(snow)) return finishes.get(snow)
    const size=128, data=new Uint8Array(size*size*4)
    function mottling(x,z,n) {
      const u=x*n/size,v=z*n/size,i=Math.floor(u),j=Math.floor(v)
      const sample=(a,b)=>grain(65537*n+a%n+(b%n)*n)
      const row=b=>mix(sample(i,b),sample(i+1,b),smooth(u-i))
      return mix(row(j),row(j+1),smooth(v-j))
    }
    for (let z=0;z<size;z++) for (let x=0;x<size;x++) {
      const i=z*size+x
      const texture=.48*grain(i+8192)+.54*mottling(x,z,31)+.4*mottling(x,z,9)
      const v=Math.min(255,Math.round(snow?242+16*texture:215+55*texture))
      data[4*i]=data[4*i+1]=data[4*i+2]=v
      data[4*i+3]=255
    }
    const map=new T.DataTexture(data,size,size)
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.generateMipmaps=true
    map.minFilter=T.LinearMipmapLinearFilter
    map.magFilter=T.LinearFilter
    map.needsUpdate=true
    const mat=new T.MeshLambertMaterial({vertexColors:true,map})
    mat.color.setScalar(snow?1.05:1.18)
    const floor=k.groundMesh?.material?.map
    if (!snow && floor && k.terrain) {
      const {x0,x1,z0,z1}=k.terrain
      const span=new T.Vector4(x0,z1,1/(x1-x0),1/(z0-z1))
      mat.customProgramCacheKey=()=>'n4-pasture-rim-v1'
      mat.onBeforeCompile=shader=>{
        shader.uniforms.uN4Sod={value:floor}
        shader.uniforms.uN4Span={value:span}
        shader.vertexShader='attribute float n4Lift; varying vec3 vN4Bank; uniform vec4 uN4Span;\n'+
          shader.vertexShader.replace('#include <begin_vertex>',[
            '#include <begin_vertex>',
            'vN4Bank=vec3(((modelMatrix*vec4(position,1.)).xz-uN4Span.xy)*uN4Span.zw,n4Lift);'
          ].join('\n'))
        shader.fragmentShader='uniform sampler2D uN4Sod; varying vec3 vN4Bank;\n'+
          shader.fragmentShader.replace('#include <color_fragment>',[
            '#include <color_fragment>',
            'if(vN4Bank.z<.5){',
            '  vec3 turf=texture2D(uN4Sod,vN4Bank.xy).rgb;',
            '  diffuseColor.rgb=mix(turf,diffuseColor.rgb,smoothstep(.003,.055,vN4Bank.z));',
            '}'
          ].join('\n'))
      }
    }
    mat.addEventListener('dispose',()=>map.dispose())
    finishes.set(snow,mat)
    return mat
  }
  function dress(g,snow,lift) {
    const mesh=k.scene.getObjectByName(g.name)
    if (!mesh) return
    const geo=mesh.geometry,p=geo.attributes.position,uv=new Float32Array(p.count*2)
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i)
      uv[i*2]=.28*x-.11*z
      uv[i*2+1]=.11*x+.28*z
    }
    geo.setAttribute('uv',new T.BufferAttribute(uv,2))
    if (lift && k.groundMesh?.material?.map && k.terrain) geo.setAttribute('n4Lift',new T.Float32BufferAttribute(lift,1))
    mesh.material=finishMaterial(snow)
  }
  function plot(name,x,z,build) {
    const land=group(name+'・畑の縁',x,z,['spring','summer','autumn'],125)
    const snow=group(name+'・雪の起伏',x,z,['winter'],164)
    const soil=surface(land,true), drift=surface(snow,true)
    const bands=[], lift=[]
    let count=0
    // 断面の左端を道路側に取る。地図の端と道が交わる所では手前で止める。
    function bank(a,b,side,from,to,inset,kind,endInset=inset,steep=false,driftSide=0,pasture=false) {
      const length=dist(a,b)
      const ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length
      const seed=Math.round(251*a[0]+67*b[1]+17*from)
      const run=length-from-to
      const step=kind==='plow'?1.27:run<35?1.55:steep?1.68:kind==='ditch'?3.13:3.45
      const rows=Math.ceil(run/step)
      const palette=kind==='ditch'?channel:kind==='soil'?earth:turf
      const winterOnly=kind==='plow'
      const offset=(u,v)=>[a[0]+u*ux-uz*v*side,a[1]+u*uz+ux*v*side]
      for (let i=0;i<=rows;i++) {
        const t=i/rows, u=from+t*run, d=mix(inset,endInset,t)
        const slowly=noise(u*.094,seed), fine=noise(u*.41,seed-7)
        const ditch=kind==='ditch'
        const edge=d+(ditch?.05+.05*(fine+slowly):.17+.13*slowly+.145*fine)
        const fade=smooth(Math.min(u-from,run+from-u)/Math.min(4.3,run*.24))
        const gain=1+.13*fine+.085*slowly
        // 長い区間は低い切れ目を挟み、山の位置をずらす。排水路の外岸だけはつなげる。
        const patch=smooth(.56+.59*noise(u*.08,seed+661)+.41*grain(seed+i+1103))
        const relief=ditch?.25+.75*patch:-.14+1.14*patch
        const peak=.47+.1*noise(u*.17,seed-29)+.065*grain(i+seed+23)
        function line(target,colors,width,rise,foot,profile) {
          const pts=profile.map(([v,r],j)=>{
            const [x,z]=offset(u,edge+width*v)
            // 外端は地面の中で終える。断面ごとに地形の傾きを取り直す。
            const bottom=(j===0||j===4)?-.112:rise*r
            const above=mix(-.082,bottom,fade), y=heightAt(x,z)+above
            // 下で反転する断面は高さも同じ順に並べる。対象外の畦は1で色を固定する。
            if (foot) lift[count+(side===1?j:profile.length-1-j)]=pasture?above:1
            return [x,y,z,colors[j],foot?gain+.129*grain(seed+i*41+j):.99+.046*fine]
          })
          target.row(side===1?pts:pts.reverse(),i===0)
        }
        if (!winterOnly) {
          const w=(ditch ? 1.02 : kind==='soil' ? 1.16 : 1.36)*(1+.21*slowly+.14*fine)
          const rise=(ditch ? .137 : kind==='soil' ? .094 : .086)*(1+.23*slowly+.15*fine)*relief
          line(soil,palette,w,rise,true,[[0,0],[.135,.28+.19*fine],[peak,1],[.82,.46-.24*fine],[1,0]])
          count+=5
        }
        let snowHeight=(winterOnly ? .332*(.63+.37*patch) : (ditch ? .168 : .145)*relief)*(1+.36*slowly+.19*fine)
        let snowWidth=(winterOnly?1.78:ditch?1.34:1.72)*(1+.19*slowly+.13*fine)
        if (driftSide) {
          // 長い農道を挟む二辺だけ。南は幅のある吹きだまり、北は低い雪が
          // ところどころに残ると仮定する。道路側の裾と区画の切れ目は保つ。
          const south=driftSide>0
          const swell=smooth(.51+.70*noise(u*(south?.047:.079),seed+407))
          const crest=south?.10+.13*swell+.11*patch:.035+.09*swell+.095*patch
          snowHeight=crest*(1+.16*slowly+.09*fine)
          snowWidth*=south?1+.34*swell:.83+.23*swell
        }
        line(drift,white,snowWidth,snowHeight,false,[[0,0],[.14,.4+.17*fine],[peak-.065,1],[.77,.47-.23*fine],[1,0]])
      }
      if (!winterOnly) bands.push([count,kind])
    }
    // 区画の巻き方向を調べて、畑の内側へ寄せる。辺の番号は本編の区画内の順。
    function field(id,edge,from,to,inset,kind='turf',endInset) {
      const ps=world(osm.fields[id])
      const area=ps.slice(1).reduce((s,[x,z],i)=>s+ps[i][0]*z-ps[i][1]*x,0)
      // 南西と研修館の坂では、標高格子の折れ目に合わせて断面の間隔を半分にする。
      const steep=(id===6&&edge===1)||(id===75&&edge===0)
      const driftSide=id===4&&edge===0?1:id===6&&edge===8?-1:0
      bank(ps[edge],ps[edge+1],Math.sign(area),from,to,inset,kind,endInset,steep,driftSide,kind==='turf'&&(id===4||id===6))
    }
    function line(set,id,edge,side,from,to,inset,kind) {
      const p=world(osm[set][id])
      bank(p[edge],p[edge+1],side,from,to,inset,kind)
    }
    const ditch=(id,edge,side,from,to)=>line('waterways',id,edge,side,from,to,1.15,'ditch')
    const road=(id,edge,side,from,to,inset,kind='plow')=>line('roads',id,edge,side,from,to,inset,kind)
    build({field,ditch,road,land,snow})
    soil.finish()
    drift.finish()
    // 春から秋は同じ形を使い、草地の縁の色だけを季節に合わせる。
    let base=null, last, ready=false
    k.season(s=>{
      if (!ready) {
        dress(land,false,lift)
        dress(snow,true)
        ready=true
      }
      if (s==='winter'||s===last) return
      const a=k.scene.getObjectByName(land.name)?.geometry.attributes.color
      if (!a) return
      base??=a.array.slice()
      const mul=s==='autumn'?[1.38,.92,.91]:s==='spring'?[1.01,1.12,1.07]:[.74,.88,.84]
      let start=0
      for (const [end,kind] of bands) {
        if (kind!=='soil') for (let i=start*3;i<end*3;i++) a.array[i]=base[i]*mul[i%3]
        start=end
      }
      a.needsUpdate=true
      last=s
    })
  }

  plot('案内所から西の温室へ',-787,258,({field,road,snow})=>{
    // 右手の雪から並ぶ屋根へ。交差点の四隅と駐車場の通路を空ける。
    road(163,0, 1,4.2,.45,2.83)
    // 分岐の右側の赤白の棒。雪の縁に立つ一本だけ。高さと交差点からの距離は推定。
    const [a,b]=world(osm.roads[163]),length=dist(a,b)
    const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length
    const x=a[0]+dx*11.75-dz*3.49,z=a[1]+dz*11.75+dx*3.49,y=heightAt(x,z)
    for (let i=0;i<5;i++)
      k.cyl(snow,x-snow.x,y-.072+(i+.5)*.36,z-snow.z,.041,.041,.36,i%2?0xf3f1e6:0xb54132,7)
    road(163,0,-1,6.7,7.6,2.98)
    road(74,3,-1,7.4,.55,2.82)
    road(74,3, 1,12,8.4,2.94)
    field(9,1,2,2,.3,'soil')
    field(17,2,1.5,1.5,.23,'soil')
    // 長い舗装路に近づくほど、畑の輪郭が路面に寄る。
    field(6,14,1.5,1,.58,'turf',.12)
    field(6,15,1.1,4.9,.12,'turf',1.55)
  })

  plot('実験棟の脇の農道',-632,444,({field})=>{
    // 長い畑が外側で曲がる。反対側は小区画の短い辺で途切れる。
    for (const i of [0,1,2,3,4,5,6]) field(6,i,i===0?6:.35,.35,i<=1 ? .93 : .75)
    field(6,7,.5,3,.8,'turf',.55)
    field(8,2,1,1,.09,'soil')
    field(8,3,1,1,.09,'soil')
    field(15,0,1,1,.2,'soil')
    field(15,2,1,1,.16,'soil')
    field(23,0,.8,1,.28,'soil',1.24)
    field(23,3,1,1,.16,'soil')
    field(18,0,1.5,1.5,.08,'soil')
  })

  plot('南西の圃場の曲がり角',-792,611,({field})=>{
    field(4,0,1.7,4,1.55,'turf',1.95)
    field(4,1,3.1,88,.08)
    field(6,8,2,1.5,.06)
    field(6,9,1.25,3,.10)
    field(6,11,1.5,.5,.12)
    field(6,12,.65,5.5,.12,'turf',1.3)
    field(6,13,6,1.5,2.62,'turf',.66)
    field(7,1,1,1,.13,'soil')
    field(7,2,1,2,.13,'soil')
  })

  plot('研修館から北の畑へ',-169,-440,({field,ditch})=>{
    field(75,0,1.7,1.9,.16,'soil')
    field(75,1,2.7,1.5,.28,'soil')
    field(78,0,1.7,1.7,.91,'turf',.12)
    field(79,4,1.7,2.4,.17)
    ditch(7,1,-1,3,6)
  })

  plot('北の畑の細い農道',-5,-608,({field,ditch})=>{
    // 片側の排水路は浅いくぼみが残るよう外岸だけを描く。
    for (let i=6;i<=10;i++) ditch(7,i,-1,i===6?5:.4,i===10?3:.4)
    field(74,10,3,.4,.16,'soil')
    field(74,11,.4,3,.16,'soil')
  })

  plot('北の分岐と排水路',188,-633,({road,ditch,field})=>{
    // この区間だけは区画の境が道の中央を通るため、道幅6.5mを基準にする。
    road(621,3,-1,5,.6,3.91,'soil')
    road(621,4,-1,.6,7,3.95,'soil')
    ditch(20,0,-1,4,8)
    ditch(22,0,-1,7,2.8)
    for (const i of [1,2,3]) ditch(21,i,-1,i===1?2:.35,i===3?4:.35)
    field(112,21,2.6,2.6,.14,'soil')
  })
}
