// garden.js のあとに呼ぶと、同じ針葉の模様を使う。三本と小札で一つの描画。
export default function build(k) {
  const {THREE, sites, section, offset, heightAt, beam, block, box, add, scene} = k
  const site = sites.find(s => s.model === 'studentCenter')
  if (!site) return
  const name = '学生サービスセンター脇の三本の常緑樹'
  const g = section(name, site.x, site.z, site.angle, site.base)
  g.mode = 'plain'
  g.double = true
  const ground = (u,v) => heightAt(...offset(g,u,v)) - g.base
  const tau = 2*Math.PI
  let seed = 831622
  function jitter(width) {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0
    return width*(seed/2147483648-1)
  }
  const along = (a,b,t) => a.map((v,i) => v+(b[i]-v)*t)
  function out([x,y,z],angle,dist,rise,side=0) {
    const c=Math.cos(angle), s=Math.sin(angle)
    return [x+c*dist-s*side,y+rise,z+s*dist+c*side]
  }

  // 幹、剪定跡、白い案内札。葉と違い、季節が変わっても色を保つ。
  const bark = [0x665044,0x55443d,0x735b4b]
  const trees = [
    // 幹の位置、高さ、横幅の半分、傾き、幹の半径、段ごとの枝の張り方
    [9.10,22.89,4.31,1.72,-.11,.137,[.74,.97,1,.89,.71,.46]],
    [12.11,23.21,4.36,1.68,-.41,.125,[.67,.98,1,.91,.83,.67]],
    [15.44,23.61,4.27,1.88,-.16,.113,[.59,.81,.98,1,.92,.77]]
  ].map(([u,v,h,r,lean,thick,spread],j) => {
    const y=ground(u,v)
    const p=[u,y-.22,v], elbow=[u+lean*.55,y+h*.27,v+.04]
    const fork=[u+lean*.88,y+h*.48,v-.034], tip=[u+lean,y+h*.935,v+.06]
    function stem(t) {
      if(t<.27) return along(p,elbow,(h*t+.22)/(h*.27+.22))
      if(t<.48) return along(elbow,fork,(t-.27)/.21)
      return along(fork,tip,(t-.48)/.455)
    }
    beam(g,p,elbow,thick,bark[0],8,thick*.78)
    beam(g,elbow,fork,thick*.815,bark[1],6,thick*.59)
    beam(g,fork,tip,thick*.61,bark[0],5,.019)
    for(let i=0;i<4;i++) {
      const a=i*2.4+.63, q=stem(.081+.046*i+jitter(.008))
      beam(g,out(q,a,thick*.59,0),out(q,a,thick*(1.31+jitter(.17)),.036),.039,bark[i%3],3,.02)
    }
    // 斜めの幹は高さを分けて当たりを置き、葉の下は歩けるようにする。
    for(const [lo,hi] of [[0,.24],[.24,.5]]) {
      const [x,,z]=stem((lo+hi)*.5)
      block(g,x,z,thick*1.83,thick*1.83,y+h*lo-.08,y+h*hi)
    }
    return {j,h,r,stem,spread}
  })
  // 最初の一本だけ、低いところから階段側へ水平に伸びる二股の枝がある。
  const low=trees[0].stem(.245), joint=out(low,3.23,.78,.097)
  beam(g,low,joint,.045,bark[1],5,.027)
  for(const a of [2.82,3.39]) beam(g,joint,out(joint,a,.7,.13),.029,bark[0],4,.013)

  const x=10.25, z=24.24, y=ground(x,z), turn=-.19
  const white=0xe3e7e5
  beam(g,[x,y-.15,z],[x,y+1.92,z],.037,white,6)
  box(g,x,y+1.91,z,.61,.43,.059,white,turn)
  // 文字やロゴの代わりに、遠くからも見える二段の濃淡だけを置く。
  for(const [dy,w] of [[.083,.272],[-.083,.453]]) {
    box(g,x+.034*Math.sin(turn),y+1.91+dy,z+.034*Math.cos(turn),w,.049,.013,0x576062,turn)
  }
  block(g,x,z,.079,.079,y-.1,y+2.12)

  // 葉の芯と小枝は同じ模様の別々の部分を使う。葉の縁には切れ目を残す。
  const positions=[], colors=[], uv=[]
  const tones=[0x4d634d,0x526854,0x465e48,0x617658,0x596849].map(c=>new THREE.Color(c))
  function vertex(p,tile,u,v) {
    return {p,u:((tile%2)+.018+.964*u)*.5,v:((tile>>1)+.018+.964*v)*.5}
  }
  function face(a,b,c,tone,l,m,n) {
    for (const pt of [a,b,c]) {
      positions.push(...pt.p)
      uv.push(pt.u,pt.v)
    }
    for (const v of [l,m,n]) colors.push(tone.r*v,tone.g*v,tone.b*v)
  }
  // 枝の中心を少し持ち上げ、横に出る小枝は左右で角度を変える。
  function spray(p,a,len,rise,w,roll,tone,light,tile=1) {
    function pt(t,side) {
      const dy=t*rise+w*(side*roll-.29*Math.abs(side))
      return vertex(out(p,a,t*len,dy,side*w),tile,(side+1)/2,t)
    }
    const root=pt(0,0), end=pt(1,0)
    for (const s of [-1,1]) {
      const lo=pt(0,s), hi=pt(1,s)
      face(root,lo,end,tone,light*.65,light*.61,light*1.12)
      face(end,lo,hi,tone,light*1.12,light*.61,light*.98)
    }
  }
  for(const {j,h,r,stem,spread} of trees) {
    const spin=1.63*j+.32, tone=tones[j]
    let prev
    // 枝の重なりは樹冠の奥に限る。枝分かれと不ぞろいな空隙を外周に出す。
    for(let i=0;i<6;i++) {
      const f=[.314,.425,.54,.656,.768,.861][i]+(5-i)*j*.004
      const span=r*spread[i]
      const ring=Array.from({length:8},(_,b)=>{
        const a=spin+b*tau/8+jitter(.068), length=span*(.58+jitter(.06))
        return vertex(out(stem(f),a,length,jitter(.118)),0,b%2?.91:.10,i%2?.91:.12)
      })
      const light=.57+f*.49
      if(prev) for(let b=0;b<8;b++) {
        const c=(b+1)%8
        face(prev[b],ring[b],prev[c],tone,light*.79,light,light*.86)
        face(prev[c],ring[b],ring[c],tone,light*.86,light,light*.93)
      }
      prev=ring
      const count=[7,9,9,8,7,6][i]
      for(let n=0;n<count;n++) {
        const a=spin+tau*n/count+i*2.404+jitter(.164)
        const p=stem(f+jitter(.02))
        // 案内札の手前に枝をかぶせず、下からは幹につながる部分が見える。
        const nearSign=j===0 && Math.cos(a)>.15 && Math.sin(a)>.28 && i<3
        const len=span*(1+jitter(.125))*(nearSign?.76:1)
        const rise=.129+f*.31+jitter(.174), w=(.17+.205*len)*(1+jitter(.16))
        const shade=(.7+.51*f)*(1+jitter(.18)), tipTone=tones[(n+j+i)%tones.length]
        const start=out(p,a,len*.23,.015), outer=out(p,a,len*.48,rise*.38)
        if(i===0 || (i===1 && n%2===1)) beam(g,p,outer,.032,bark[1],3,.012)
        spray(start,a,len*.86,rise,w,jitter(.77),tipTone,shade)
        spray(outer,a+(n%2?1:-1)*(.42+jitter(.19)),len*.61,rise*.8+jitter(.107),
          w*.83,jitter(.77),tone,shade*.93)
        // 刈り込んだ枝先の房。斜めに立て、横から見たときの薄さを抑える。
        const bud=out(p,a,len*.8,rise*.57-.247)
        spray(bud,a,len*.098,.47+jitter(.132),w*.92,jitter(.42),tipTone,shade,2)
      }
    }
    for(let i=0;i<8;i++) {
      const a=spin+tau*i/8
      spray(stem(.794),a,r*(.26+jitter(.085)),h*(.204+jitter(.018)),.28,jitter(.45),tone,1.12)
    }
  }
  for(let i=0;i<6;i++) {
    const a=2.61+.21*i
    spray(joint,a,1.24+jitter(.16),.28+jitter(.21),.407,jitter(.65),tones[i%3],.76)
    spray(out(joint,a,.91,-.08),a,.12,.65,.364,jitter(.36),tones[(i+2)%4],.82,2)
  }

  const solidVertices=g.p.length/3
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  add(g,geometry,null)
  const coords=new THREE.BufferAttribute(new Float32Array(solidVertices*2+uv.length),2)
  coords.array.fill(.023,0,solidVertices*2)
  coords.array.set(uv,solidVertices*2)
  const leafStart=3*solidVertices
  let mesh,original,last
  k.season(season=>{
    if (!mesh) {
      mesh=scene.getObjectByName(name)
      if(!mesh) return
      mesh.geometry.setAttribute('uv',coords)
      original=mesh.geometry.attributes.color.array.slice(leafStart)
    }
    const source=scene.getObjectByName('校舎沿いの針葉樹')
    if(source?.material?.map) mesh.material=source.material
    if(last===season)return
    // 冬の実写では枝に大きな雪の塊がなく、暗い緑。春は新梢、夏は濃い緑を残す。
    const tint=({spring:[1.21,1.42,.98],summer:[.93,1.25,.88],autumn:[1.14,1.07,.86]})[season] || [1,1,1]
    const attr=mesh.geometry.attributes.color
    for(let i=0;i<original.length;i++)attr.array[leafStart+i]=original[i]*tint[i%3]
    attr.needsUpdate=true
    last=season
  })
}
