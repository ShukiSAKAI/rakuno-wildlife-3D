// 道や建物の外形、通行・着地の判定は元のまま。
// 広場を向く校舎以外は既存の形を手がかりにした推定。地物がない場合は補わない。
export default function build(k) {
  const { section, box, offset, local, heightAt, THREE:T } = k
  const ledge = '#b6b5ac'
  const frost = '#edf5fc', blue = '#d8e6f4'
  function layer(name, near=0, winter=false, glass=false, x=0, z=0, angle=0, base=0) {
    const g=section(name,x,z,angle,base)
    if(near) g.near=near
    if(!glass) g.mode='plain'
    if(winter) {g.seasons=['winter'];g.cast=false}
    if(near) g.cast=false
    return g
  }
  // 小さな雪の山。裾は地面に埋め、隣の列との境で法線を共有する。
  function drift(g, length, steps, sample) {
    const pos=[], idx=[], ink=[]
    const profile=[[-1,0],[-.72,.4],[-.36,.82],[-.06,1],[.32,.91],[.62,.59],[1,0]]
    const light=new T.Color(frost), shade=new T.Color('#b3c8de'), mid=new T.Color()
    for(let i=0;i<=steps;i++){
      const t=i/steps
      for(let j=0;j<profile.length;j++){
        const [s,p]=profile[j], [x,z,rise]=sample(t*length,s,t)
        const f=p*Math.min(1,12*t,12*(1-t)), y=heightAt(...offset(g,x,z))-g.base
        const a=pos.length/3, b=a-profile.length
        pos.push(x,y-.047+rise*f,z)
        ink.push(...mid.copy(shade).lerp(light,.29+.66*f).toArray())
        if(i&&j){
          const face=(u,v,w)=>{
            const dx=pos[3*v]-pos[3*u],dz=pos[3*v+2]-pos[3*u+2]
            if(dz*(pos[3*w]-pos[3*u])>dx*(pos[3*w+2]-pos[3*u+2])) idx.push(u,v,w)
            else idx.push(v,u,w)
          }
          face(a-1,a,b);face(a-1,b,b-1)
        }
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(ink,3))
    geo.setIndex(idx);geo.computeVertexNormals()
    k.add(g,geo)
  }

  // U09。別の門の写真とは区別する。元の門の向きで、構内へ進む距離が -z。
  function avenue(){
    const gate=k.scene.getObjectByName('狭き門')
    if(!gate || !(gate.geometry?.attributes.position.count>32))return
    const {x,y,z}=gate.position, angle=gate.rotation.y
    const group=(name,near,winter)=>layer('東の並木道・'+name,near,winter,false,x,z,angle,y)
    const stone=group('門の石の継ぎ目',68), snow=group('門と柵の積雪',0,true)
    const ground=(g,u,v)=>heightAt(...offset(g,u,v))-g.base
    const at=(u,v,h,w,d,r,c)=>box(stone,u,h,v,w,r,d,c)
    // もとの石板と金具を残し、柱の三段の継ぎ目、上端の水切りと基礎だけを補う。
    for(const side of [-1,1]){
      const u=side*2.96
      const base=ground(stone,u,0)
      at(u,0,base+.11,.638,1.875,.075,'#77776c')
      at(u,0,.16,.55,1.78,.045,'#b6b5a8')
      for(const h of [2.985,5.875,8.765]){
        at(u,0,h,.424,1.642,.028,'#807f74')
        at(u,0,h+.026,.419,1.638,.019,'#d4d3ca')
      }
      for(const edge of [-1,1]) {
        at(u,edge*.814,4.45,.055,.016,8.56,'#b6b6aa')
        for(const v of [-.73,.73])at(u+edge*.206,v,4.45,.013,.024,8.54,'#9f9e94')
      }
      // 既存の並木道の雪は門から2m先で始まる。柱の周りだけ低くなじませる。
      drift(snow,3.7,14,(d,s,t)=>{
        const v=1.78-d
        return [side*(3.14+s*(.69+.095*Math.sin(3*d))+.06*Math.cos(6*t)),v,
          .26+.052*Math.cos(2*d+side)+.04*Math.sin(5*d+s)]
      })
    }
    at(0,0,8.783,6.31,1.651,.048,'#c7c5b9')
    for(const side of [-1,1]){
      at(side*1.454,0,8.755,.026,1.642,.018,'#98988f')
      at(0,side*.75,8.751,5.528,.044,.024,'#a4a39c')
    }
    at(0,0,9.065,6.356,1.662,.034,'#777970')
    box(snow,0,9.165,0,6.364,.073,1.697,blue)
    for(let i=-4;i<=4;i++){
      k.ball(snow,i*.676,9.19,.045*Math.sin(i),.535,.074+.019*Math.cos(i*1.2),.795,frost,1)
    }

    if(k.scene.getObjectByName('圃場の柵')){
      const posts=group('柵の支柱',50)
      for(let i=0;i<=20;i++){
        const u=-8.8,v=-3-i*4.2,h=ground(posts,u,v)
        // 既存の角柱からはみ出す基礎は足元に収める。
        box(posts,u,h+.01,v,.204,.216,.216,'#90958c')
        box(posts,u,h+.115,v,.176,.044,.19,'#b0b2a9')
        for(const r of [.37,.74,1.124]) box(posts,u+.072,h+r,v,.032,.075,.114,'#707c75')
        k.ball(snow,u,h+1.29,v,.106,.048+.016*Math.sin(i),.105,frost)
      }
      // 畑の側に寄る低い吹きだまり。横道の手前で止める。
      drift(snow,88,109,(d,s)=>[-8.99+s*(.78+.18*Math.cos(d*.46))+.12*Math.sin(.39*d),-1-d,
        .29+.09*Math.sin(.46*d+.75*s)+.048*Math.sin(.99*d)-.049*Math.cos(1.66*d)])
    }

    // 本編で植えた幹だけを対象にする。道や交差点で省いた木を追加しない。
    const rows=[]
    for(const [wx,wz] of k.birches?.planes??[]){
      const [u,v]=local(stone,wx,wz), i=Math.floor(-v/87)
      if(i<0||i>2||Math.abs(u)>10||Math.abs(u)<3.7)continue
      if(!rows[i]){
        rows[i]=group('根張り'+(i+1),45)
        // 本編の雪は半透明。雪の下で根の輪郭が浮いて見えるのを防ぐ。
        rows[i].seasons=['spring','summer','autumn']
      }
      const root=rows[i]
      const foot=heightAt(wx,wz)-y
      const phase=wx*1.23+wz*3.7
      for(let j=0;j<4;j++){
        const turn=phase+j*1.57+.26*Math.cos(phase+j)
        const c=Math.cos(turn),s=Math.sin(turn)
        const r=.58+.14*Math.sin(phase+5*j)
        const toe=[u+c*r, v+s*r]
        const knee=[u+.31*c, ground(root,u+.31*c,v+.31*s)+.076,v+.31*s]
        const top=[u+.145*c,foot+.23+.095*Math.cos(2*j+phase),v+.145*s]
        const end=[toe[0],ground(root,...toe)-.017,toe[1]]
        const tint=['#806e57','#827763','#978873','#756c58'][j]
        k.beam(root,top,knee,.102,tint,5,.081)
        k.beam(root,knee,end,.079,tint,5,.033)
      }
    }
  }

  // 地図の輪郭から壁の外向きと中心を求める。u は壁を正面から見て右向き。
  // 塗装の窓を残す箇所では手前側だけに窓台と見付けを付ける。
  function wall(p,i){
    const points=p.pts, [x,z]=points[i], [tx,tz]=points[i+1]
    const dir=Math.sign(points.slice(0,-1).reduce((sum,[u,v],j)=>
      sum+u*points[j+1][1]-v*points[j+1][0],0))
    const w=Math.hypot(tx-x,tz-z)
    const nx=dir*(tz-z)/w,nz=dir*(x-tx)/w, angle=Math.atan2(nx,nz)
    const X=(x+tx)/2,Z=(z+tz)/2
    function put(g,u,y,width,height,out,depth,color,light=0){
      const v=out-depth*.5
      box(g,X+nz*u+nx*v,y,Z-nx*u+nz*v,width,height,depth,color,angle,0,0,light)
    }
    return {w,put,point:(u,v)=>[X+nz*u+nx*v,Z-nx*u+nz*v]}
  }

  // U10。白い柱の間の窓と黒い帯。見切れる右端の幅は地図の角に合わせる。
  function squareFront(p){
    if(p?.b.name!=='D1号館'||p.pts.length!==16)return
    const shell=layer('D1号館・広場側の白い柱と窓',0,false,true)
    const trim=layer('D1号館・外壁の目地と窓枠',64)
    const snow=layer('D1号館・窓台と基礎の雪',87,true)
    const top=p.fp.top, base=top-10.5, low=p.low-.19
    for(const [edge,count] of [[10,3],[12,0],[14,6]]){
      const {w,put,point}=wall(p,edge)
      // 既存の建物は残し、広場から見える三面のみ。斜面を下るほど基礎が現れる。
      put(shell,0,(base+low)/2,w+.008,base-low+.04,.047,.084,'#d0ceca')
      put(shell,0,base-.077,w+.01,.159,.112,.128,'#d8d8d2')
      put(trim,0,base-.183,w,.049,.105,.122,'#b5b4b1')
      put(shell,0,top-5.26,w+.007,10.52,.064,.078,'#e7e5e1')
      put(shell,0,top-.189,w+.05,.411,.227,.244,'#353537')
      put(trim,0,top-.027,w+.076,.06,.244,.197,'#747779')
      if(count)drift(snow,w-.2,Math.ceil(w*1.83),(d,s)=>{
        const [x,z]=point(d-w/2+.1,.65+s*(.76+.073*Math.sin(d*2.4)))
        return [x,z,.364+.071*Math.cos(1.7*d+s)+.104*Math.sin(.81*d+edge)]
      })
      if(!count){
        for(let i=0;i<3;i++){
          const c=top-1.84-i*3.5
          put(trim,0,c-1.44,w,.023,.075,.046,'#b8b7b3')
          for(const side of [-1,1]){
            const u=.94*side
            put(shell,u,c+.03,.879,.75,.105,.064,'#afafac')
            put(shell,u,c+.03,.72,.605,.134,.054,'#4e5a60',42)
          }
        }
        for(const u of [-2.94,-.035,2.94])put(shell,u,top-5.21,.158,10.42,.19,.163,'#cccaca')
        continue
      }
      const span=(w-.42)/count
      const col=i=>(i-count/2)*span
      for(let j=0;j<=count;j++){
        // 柱のすぐ奥の面を一段暗くし、逆光でも奥行きを残す。
        put(shell,col(j),top-5.32,.51,10.22,.116,.071,'#cccac7')
        put(shell,col(j),top-5.314,.385,10.35,.265,.216,'#f5f4ef')
        put(trim,col(j),top-10.176,.391,.071,.27,.183,'#bebeba')
      }
      for(let i=0;i<count;i++){
        const u=col(i+.5), opening=span-.42
        for(let j=0;j<3;j++){
          const c=top-(j*3.5+1.805)
          const tone=(i*5+edge+7*j)%9
          put(shell,u,c-.985,opening+.052,.706,.133,.084,'#433e3d')
          put(shell,u,c+.12,opening,1.818,.151,.12,'#aab0ad')
          put(shell,u,c+.161,opening-.102,1.634,.175,.085,
            ['#476068','#3c5158','#58747a','#3a5058'][tone%4],36+tone*21)
          put(shell,u,c-.166,opening,.087,.199,.087,'#dbdeda')
          put(shell,u,c+.128,.079,1.725,.221,.087,'#d0cdc5')
          put(trim,u,c+.915,opening-.076,.088,.202,.087,'#5b6464')
          put(trim,u,c+.995,opening,.05,.204,.153,'#686d6f')
          put(trim,u,c-.697,opening,.059,.222,.132,'#c5c7c4')
          if(tone%3!==1) put(snow,u+.016,c-.653,opening*.95,.036,.227,.058,frost)
        }
        const foundation=base-low
        if(foundation>.56) put(trim,u,(low+base)/2,.036,foundation,.081,.046,'#a29e99')
      }
    }
    for(const edge of [11,13]){
      const {w,put}=wall(p,edge)
      put(shell,0,top-5.233,w,10.33,.075,.11,'#787778')
      put(shell,0,top-.207,w,.413,.219,.23,'#353537')
    }
  }

  // 既存塗装の割り付けと同じ高さ・幅で窓の前だけを立体にする。
  // 元のガラス、雲の映り込み、夜の室内灯には手を加えない。
  function addBays(index,edges,main,trim,snow,style='campus'){
    const p=k.parts.get(index)
    if(!p || p.minH || p.fp.gable)return
    const {top}=p.fp
    const floor=p.area?p.base:Math.min(p.highest-.44,top-2.65)
    const h=Math.min(top-p.base,top-floor)
    const hall=style==='hall', paired=style==='paired'
    const floors=Math.max(1,Math.round(h/(hall?5.5:3.5))), fh=h/floors
    const [a,b]=hall?[29,176]:paired?[47,164]:[44,172]
    const openings=hall?[[54,214]]:paired?[[44,97],[159,212]]:[[24,232]]
    // 本編の通常の校舎では最長辺だけに玄関がある。C2のひさしは別の辺。
    let front=-1, longest=8
    if(!paired)for(let j=1;j<p.pts.length;j++){
      const len=Math.hypot(p.pts[j][0]-p.pts[j-1][0],p.pts[j][1]-p.pts[j-1][1])
      if(len>longest){front=j-1;longest=len}
    }
    for(const edge of edges){
      const {w,put,point}=wall(p,edge)
      const bays=Math.max(1,Math.round(w/(hall?3.6:4.6)))
      const span=w/bays
      put(main,0,top-.272,w-.025,.087,.161,.174,hall?'#566666':'#787f7e')
      if(hall)put(main,0,top-.43,w-.016,.242,.213,.224,'#55706d')
      if(w<2.85)continue
      if(hall&&edge===0)drift(snow,w-.56,48,(d,s)=>{
        const [x,z]=point(d-w/2+.28,.58+s*(.694+.058*Math.cos(2.1*d)))
        return [x,z,.33+.095*Math.sin(.88*d)+.052*Math.cos(2.43*d+s)]
      })
      if(!paired)for(let j=1;j<floors;j++)
        put(main,0,top-j*fh-.036,w-.022,.082,.061,.078,hall?'#957162':'#ded9cd')
      for(let i=0;i<bays;i++){
        const start=i*span-w/2
        const left=start+span*(hall?.049:.015)
        if(!paired) {
          const opening=edge===front && Math.abs(left)<2.53
          const foot=heightAt(...point(left,.084)), width=span*(hall?.092:.043)
          const bottom=opening?heightAt(...point(0,0))+3.22:foot-.1
          put(main,left,(top-.27+bottom)*.5,width,
            top-.27-bottom,hall?.145:.094,hall?.158:.103,hall?'#d2beb0':'#eee8d8')
          if(!opening&&hall)put(trim,left,foot+.078,width+.037,.333,.168,.188,'#bab2a9')
        }
        for(const [from,to] of openings){
          const centre=start+span*(from+to)/512, wid=span*(to-from)/256
          for(let j=0;j<floors;j++){
            const upper=top-(j+a/256)*fh, lower=top-(j+b/256)*fh
            // 不明な玄関を作らない。既存の張り出しにかかりうる一階の窓も避ける。
            if(j===floors-1 && edge===front && Math.abs(centre)<2.56+wid/2) continue
            put(trim,centre,lower-.039,wid+.139,.086,.138,.154,paired?'#d5beb9':ledge)
            put(trim,centre,upper+.011,wid+.084,.07,.061,.084,hall?'#705c53':'#88857d')
            if(paired) {
              put(trim,centre-wid*.57,(upper+lower)/2,.062,upper-lower+.134,.08,.093,'#c6aca7')
            } else {
              put(trim,centre,upper-(hall?75:36)*fh/256-.016,wid,.055,.043,.054,hall?'#575859':'#636862')
            }
            if((i+j+index)%3!==0)put(snow,centre,lower+.019,wid+.052,.041,.152,.106,frost)
          }
        }
      }
    }
  }

  function southern(){
    squareFront(k.parts.get(3))
    const frame=layer('南の校舎・軒と縦枠')
    const link=layer('南の校舎・渡り廊下の外縁')
    const frostLine=layer('南の校舎・冬の廊下の縁',79,true)
    const pane=(name)=>[layer('南の校舎・'+name+'の窓台',62),layer('南の校舎・'+name+'の窓の雪',58,true)]
    const west=pane('広場側'), east=pane('坂上'), end=pane('奥の棟')
    addBays(1331,[2,7,11],frame,...west,'paired')
    addBays(697,[8,9,11,13],frame,...west)
    addBays(1395,[3,4,6,7],frame,...east)
    addBays(1396,[2],frame,...east)
    addBays(699,[7,9,11],frame,...east)
    addBays(700,[2,3,7],frame,...east)
    addBays(702,[5,6,7,10,11],frame,...end)
    addBays(701,[3,9,10,11,12],frame,...end)
    // 廊下は端面をふさがず長い辺だけ。下面の部材は床位置より下へ出さない。
    for(const [index,edges] of [[739,[0,2]],[1411,[2,4]],[740,[2,6]],[735,[0,2]]]){
      const p=k.parts.get(index)
      if(!p || p.minH<3 || p.b.gallery)continue
      const bottom=p.base+p.minH, top=p.fp.top
      for(const edge of edges){
        const {w,put}=wall(p,edge)
        put(link,0,bottom+.118,w-.048,.229,.141,.15,'#827f75')
        put(link,0,bottom+.311,w-.04,.205,.168,.211,'#dadad4')
        put(link,0,top-.27,w-.031,.079,.174,.194,'#636e70')
        const n=Math.round(w/4.6)
        for(let i=1;i<n;i++){
          const u=w*(i/n-.5)
          put(link,u,(top+bottom)*.5+.062,.171,top-bottom-.723,.125,.14,'#e4e4dc')
        }
        put(frostLine,0,top+.023,w-.056,.049,.181,.224,blue)
      }
    }
  }

  // U11。既存の体育館の断面に沿って軒先を折る。
  function sports(){
    const gym=k.sites.find(q=>q.model==='gymSecond')
    const low=k.sites.find(q=>q.model==='gymTraining')
    const at=(s,name,near=0,winter=false)=>layer('体育館・'+name,near,winter,false,s.x,s.z,s.angle,s.base)
    if(gym){
      const roof=at(gym,'弓形屋根の縁')
      const rim=at(gym,'屋根の継ぎ目と高窓',74)
      const snow=at(gym,'弓形屋根と柱際の雪',0,true)
      // 元の屋根と同じ八つの傾斜。各列の端で同じ点を使う。
      function knot(j){
        return [-.22+(j===0?.044:4.68*Math.abs(j))*Math.sign(j),10.33+3.31*(1-(j/4)**2)]
      }
      for(let j=-4;j<4;j++){
        const [x1,y1]=knot(j),[x2,y2]=knot(j+1)
        const w=Math.hypot(x2-x1,y2-y1), turn=Math.atan2(y2-y1,x2-x1)
        const u=(x1+x2)/2,v=(y1+y2)/2
        for(const sign of [-1,1]){
          const z=.35+sign*20.94
          box(roof,u,v-.077,z,w+.028,.196,.117,'#678188',0,0,turn)
          box(rim,u,v-.204,z,w+.011,.072,.082,'#465a62',0,0,turn)
          box(snow,u,v+.059,z-sign*.227,w+.029,.099,.641,blue,0,0,turn)
        }
        for(let m=-5;m<=5;m++){
          box(rim,u,v+.019,.35+m*3.393,w+.012,.065,.056,'#95aeb1',0,0,turn)
        }
      }
      for(const side of [-1,1]){
        const edge=-.22+side*18.512
        box(roof,edge+side*.198,10.226,.35,.23,.229,41.83,'#526a75')
        box(rim,edge+side*.252,10.07,.35,.136,.094,41.71,'#a8b4b8')
        box(snow,edge+side*.21,10.38,.35,.29,.114,41.69,blue)
        for(let j=0;j<6;j++){
          const v=-16.45+6.74*j
          box(rim,edge+side*.163,6.782,v,.184,.085,5.78,'#858d91')
          box(rim,edge+side*.134,9.03,v,.188,.098,5.794,'#999e9c')
          box(snow,edge+side*.184,6.85,v,.143,.064,5.65,frost)
          // 健民館2の柱の間。既存の灰色の腰壁に沿う見切りと継ぎ目。
          if(j===2||j===3){
            box(rim,edge+side*.025,1.892,v,.086,.061,6.135,'#a9a79e')
            box(rim,edge+side*.02,1.848,v,.071,.028,6.135,'#83847e')
            for(let n=-1;n<=1;n++){
              box(rim,edge+side*.01,3.35,v+n*1.662,.054,2.825,.027,'#cec9bf')
              box(rim,edge+side*.01,.79,v+n*1.662,.051,2.07,.024,'#93938e')
            }
          }
        }
      }
      drift(snow,38,53,(d,s)=>[-19.43+.623*s+.08*Math.cos(2*d),d-18.64,
        .349+.098*Math.cos(d*.68)+.054*Math.cos(d*1.91+s)])
    }
    if(low){
      const band=at(low,'健民館3の軒と窓の奥行き')
      const snow=at(low,'健民館3の窓と軒の積雪',81,true)
      for(const [start,end,v] of [[-14.68,16.01,9.27],[-16.75,-14.68,1.75]]){
        box(band,(start+end)/2,8.77,v+.08,end-start,.186,.19,'#6e8184')
        box(band,(start+end)/2,8.638,v+.054,end-start,.081,.137,'#596568')
        box(snow,(start+end)/2,8.907,v-.064,end-start,.083,.49,blue)
      }
      for(const [u,v,len,sign] of [[16.01,.505,17.53,1],[-14.68,5.51,7.52,-1],[-16.75,-3.255,10.01,-1]]){
        box(band,u+sign*.081,8.77,v,.18,.186,len+.048,'#6e8184')
        box(band,u+sign*.054,8.632,v,.135,.09,len,'#576567')
        box(snow,u+sign*.04,8.9,v,.31,.072,len-.12,blue)
      }
      // 本編の二つずつ並ぶ小窓。その窓台を残して縦枠と上枠を立てる。
      for(const h of [1.65,6.32])for(let j=0;j<8;j++){
        const u=-12.25+Math.floor(j/2)*7.74+1.94*(j%2)
        for(const sign of [-1,1])
          box(band,u+.741*sign,h,9.327,.076,1.411,.184,'#c0c4c3')
        box(band,u,h+.703,9.34,1.571,.073,.19,'#afb6b4')
        box(snow,u,h-.67,9.421,1.482,.06,.153,blue)
      }
    }

    const frame=layer('健身館と合宿所・軒の段差')
    const trim=layer('健身館と合宿所・窓台と窓枠',65)
    const snow=layer('健身館と合宿所・冬の窓台',57,true)
    addBays(14,[0,1,2,3,4],frame,trim,snow)
    addBays(15,[0,1,2,3,4,5,6,7,8],frame,trim,snow,'hall')
  }

  avenue()
  southern()
  sports()
}
