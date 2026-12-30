// A1では長辺に沿って正のxが塔、正のzが倉庫に向く。地形と地図の輪郭は変えない。
export default function build(k) {
  const {parts,local,section,offset,heightAt,box,block}=k
  const hall=parts.get(16), awning=parts.get(1342), drum=parts.get(1344), annex=parts.get(1362)
  if(hall?.pts.length!==17 || awning?.pts.length!==8 || drum?.pts.length!==19 || annex?.pts.length!==8)
    throw Error('A1号館の外壁と外階段の輪郭を確認してください')
  const [x,z]=hall.pts[14], [ex,ez]=hall.pts[8]
  const yaw=Math.atan2(z-ez,ex-x), width=Math.hypot(ex-x,ez-z), base=hall.base
  function part(name,near,winter=false,plain=false){
    const g=section('A1号館・'+name,x,z,yaw,base)
    if(near)g.near=near
    if(winter){ g.seasons=['winter']; g.cast=false }
    if(plain || winter)g.mode='plain'
    return g
  }
  const shell=part('軒と外壁'), metal=part('補強と外階段',0,false,true)
  const trim=part('窓枠と板金',82,false,true), snow=part('ひさしの積雪と雪囲い',105,true)
  const ground=(u,v)=>heightAt(...offset(shell,u,v))-base
  const coord=([a,b])=>local(shell,a,b)
  const [depth,end]=[coord(hall.pts[15])[1],coord(annex.pts[4])[1]]
  const [left,right]=[coord(awning.pts[0])[0],coord(awning.pts[5])[0]]
  const mid=(left+right)/2, floor=ground(mid,-.15)
  const ink=panels(k,shell), near=panels(k,trim)
  const site={k,shell,trim,metal,snow,ground,coord,ink,near,part,width,depth,end,mid,left,right,floor}
  const rear=ink.wall((u,y,d)=>[u,y,depth+d]), front=ink.wall((u,y,d)=>[u,y,-d],true)
  const wall='#dddcd6', glass=['#415563','#334653','#425665','#4f626b','#3d5361']
  const brick=['#895c5b','#8d6260','#8e5f5e','#88595c','#8c615f']
  const grid=[.18,5.28,10.39,15.50,20.61,25.73,left,right,41.55,46.87,52.19,57.51,62.84,width-.18]
  const frontV=[3,10], backV=[2,9]
  // 室内側の下地と端面。前後の壁を一段引っ込め、窓台が落とす陰を残す。
  box(shell,width/2,3.54,depth/2,width,9.63,depth-.41,'#aca89e')
  box(shell,width/2,8.78,depth/2+.60,width-.58,1.54,depth-1.74,'#c8c8c4')
  box(shell,width/2,8.32,depth-.61,width-.41,2.60,1.04,'#c8c8c4')
  box(shell,width/2,.26,.017,width,3.04,.27,'#d8d5d0')
  box(shell,width/2,3.03,depth-.13,width,8.51,.21,'#c5c5be')
  const post=(a,ids)=>ids.includes(a)||ids.includes(a-1)
  for(let j=0;j<grid.length;j++){
    const u=grid[j], heavy=post(j,frontV), bold=post(j,backV)
    const fw=heavy?.49:.37, fd=heavy?.99:.40
    box(shell,u,3.45,-fd/2+.112,fw,9.33,fd,heavy?'#d2d3ce':'#e2e1dc')
    if(j!==7&&j!==12)box(shell,u,4.476,depth+(bold?.33:.075),bold?.49:.38,10.44,bold?.87:.39,'#e3e3df')
    if(heavy)block(shell,u,-.42,fw,.86,-1.06,8.03)
    if(bold)block(shell,u,depth+.399,.48,.75,-.46,9.31)
    for(const y of [2.16,5.19])box(trim,u,y,-fd+.102,fw,.016,.024,'#978f8b')
    if(j===grid.length-1)continue
    const a=u+fw/2-.024,b=grid[j+1]-(post(j+1,frontV)?.245:.185)+.024
    const length=b-a
    // 正面の縦長の窓はれんがの両側に二段。一階は通しの細い高窓。
    for(let i=0;i<2;i++){
      const y=2.33+3.02*i, top=y+2.30, edge=.542
      const ox=(a+b)/2
      box(shell,ox,y-.357,.035,length,.716,.34,wall)
      box(shell,ox,(top+y)/2,.094,length-edge*2,top-y,.31,'#6e5650')
      front.rect(a+edge,b-edge,y,top,.067,brick[(j*2+i)%5],255)
      front.rect(a+edge,b-edge,top-.068,top,.072,'#75504a')
      for(const side of [0,1]){
        const p=side?b-edge:a, q=p+edge, seed=j*5+side+3*i
        // 軒の陰と上下の小窓は空を映す中央のガラスより暗い。斜めから見ても縦枠を残す。
        front.rect(p,q,y,top,-.071,'#20272b')
        front.rect(p+.074,q-.074,y+.548,top-.594,-.052,glass[seed%5],seed%8===2?119:52,'#45535d')
        front.rect(p+.064,q-.064,y+.071,y+.444,-.052,'#344751',0,'#647178')
        front.rect(p+.064,q-.064,top-.482,top-.064,-.052,'#566168',0,'#2c3d44')
        if(seed%4!==2)front.rect(q-.203,q-.064,y+.526,top-.576,-.041,'#46545a',0,'#38444d')
        for(const h of [y+.49,top-.54])front.rect(p,q,h-.044,h+.044,-.033,'#282e35')
        box(trim,(p+q)/2,y+.012,.005,edge+.028,.062,.265,'#696c6b')
        if(seed%9===0){
          front.rect(p+.042,q-.042,y+.08,y+.445,-.038,'#303a43')
          for(let n=0;n<5;n++)front.rect(p+.053,q-.053,y+.103+n*.062,y+.13+n*.062,-.025,'#808884')
        }
      }
    }
    if(j!==6){
      front.rect(a,b,.35,1.08,.128,'#292e33')
      const span=length/5
      for(let n=0;n<5;n++){
        const s=a+n*span
        front.rect(s+.055,s+span-.054,.421,.914,.142,'#25313b',40,'#34404b')
        front.rect(s+.055,s+span-.054,.913,1.012,.154,'#38454d',0,'#202932')
      }
      box(shell,(a+b)*.5,.323,-.13,length,.074,.136,'#767b7b')
      front.rect(a,b,-.73,-.64,.124,'#bcbcb9')
    }
    // 倉庫側は白い横帯と連窓。1階の窓は積雪の時期、一部にだけ板を掛ける。
    const ar=u+.17, br=grid[j+1]-.17
    const redLeft=[2,7,9,12].includes(j), redRight=[1,6,8,11].includes(j)
    const clear=ar+(redLeft?.978:0), stop=br-(redRight?.971:0)
    for(let i=0;i<3;i++){
      const low=1.15+3.018*i,high=low+1.63
      box(shell,(ar+br)/2,low-.708,depth-.055,br-ar+.08,1.415,.226,wall)
      if(i===2)box(shell,(ar+br)/2,(high+9.68)/2,depth-.079,br-ar+.019,9.68-high,.30,wall)
      if(redLeft){
        const l=u-1.13,r=u+1.13
        const bottom=i?low-1.04:-.42, top=i===2?9.59:high+.20
        box(shell,u,(bottom+top)*.5,depth+.08,r-l,top-bottom,.161,'#89584e')
        rear.rect(l,r,bottom,top,.166,brick[(i+j)%5],255)
        if(i<2)box(shell,u,top+.074,depth+.083,r-l,.15,.17,wall)
      }
      rear.rect(clear,stop,low,high,-.012,'#21292f')
      for(let n=0;n<4;n++){
        const step=(stop-clear)/4,s=clear+n*step,ri=s+step
        const tint=(j*19+i*7+n)%11, warm=tint===6&&i===1
        const color=warm?'#aba588':tint%4===3?'#88918c':glass[tint%5]
        rear.rect(s+.061,ri-.061,low+.077,high-.082,.005,color,warm?191:64,tint%4===3?'#a6ada5':'#66787d')
        // 写真の半分下ろしたブラインドや窓際の影。隣り合う窓の反射を一続きにしない。
        const shade=(n===0||n===3)?.605:(tint%4===0?.727:tint%3===1?.398:.198)
        rear.rect(s+.056,ri-.056,high-shade,high-.067,.011,tint%3===1?'#828580':'#505b60',0,'#323b42')
        rear.rect(s+.048,s+.123,low+.073,high-.067,.016,'#293138')
        if(n===0||n===3)rear.rect(s,ri,low+.87,low+.959,.029,'#232a31')
        if(n===3&&i<2){
          rear.rect(ri-.467,ri-.052,high-.571,high-.057,.018,'#363f45')
          k.cyl(trim,ri-.257,high-.32,depth+.044,.107,.109,.057,'#98938b',8,0,Math.PI/2)
        }
      }
      box(shell,(clear+stop)/2,low-.01,depth+.042,stop-clear,.066,.154,'#8c9493')
      rear.rect(clear,stop,low-.757,low-.741,.071,'#abaeac')
      if(!i&&[0,1,5,6].includes(j)){
        const w=(stop-clear)/4
        for(let t=0;t<4;t++)box(snow,clear+w*(t+.5),(low+high)/2,depth+.126,w-.028,1.71,.065,
          ['#ac967f','#b6a18a','#ad927a','#99836e'][(t+j)%4])
        for(const t of [low+.19,high-.24])box(snow,(clear+stop)/2,t,depth+.174,stop-clear,.048,.044,'#847562')
      }
    }
    // くぼみの左端にだけ日よけの影を落とす。
    if(j===2||j===3){
      const dz=depth+.267
      for(let i=0;i<=26;i++)box(trim,clear+(stop-clear)*i/26,1.47,dz,.018,1.16,.022,'#7f8889')
      box(metal,(clear+stop)/2,2.041,dz,stop-clear+.1,.053,.05,'#adb5b6')
    }
  }
  // 上段の外壁の納まり。遠くから見える青緑の屋根と、白い横桟との間に影を作る。
  box(shell,width/2,7.875,.075,width,.454,.384,'#c1bfba')
  box(shell,width/2,7.712,-.144,width,.067,.051,'#97948f')
  for(const j of frontV)brace(site,grid[j],grid[j+1],-.666,-.669,2.885,-1)
  for(const j of backV)brace(site,grid[j],grid[j+1],depth+.534,.15,3.105,1)
  roof(site)
  porch(site)
  escapeStair(site)
  sideWing(site)
  a2(k)
  roadSnow(k,site)

  ink.finish();near.finish()
}

// 面の向きと窓の明るさを保ちつつ、同じ壁の薄い部品を一度にまとめる。
function panels({THREE:T,add},g){
  const p=[],color=[],indices=[],light=[],paints=new Map()
  function rgb(c){
    if(!paints.has(c))paints.set(c,new T.Color(c).toArray())
    return paints.get(c)
  }
  function quad(a,b,c,d,lo,l=0,hi=lo,flip=false){
    const i=p.length/3, u=rgb(lo),v=rgb(hi)
    p.push(...a,...b,...c,...d)
    color.push(...u,...u,...v,...v);light.push(l,l,l,l)
    if(flip)indices.push(i,i+2,i+1,i,i+3,i+2)
    else indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  function wall(point,flip=false){
    const rect=(a,b,y,t,d,c,l,top)=>quad(point(a,y,d),point(b,y,d),point(b,t,d),point(a,t,d),c,l,top,flip)
    function stroke(ax,ay,bx,by,w,d,c){
      const r=w*.5/Math.hypot(bx-ax,by-ay), u=(ax-bx)*r, v=(ay-by)*r
      quad(point(ax-v+u,ay+u+v,d),point(bx-v-u,by+u-v,d),point(bx+v-u,by-u-v,d),point(ax+v+u,ay-u+v,d),c,0,c,flip)
    }
    return {point,rect,stroke}
  }
  function finish(){
    if(p.length===0)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
    geo.setAttribute('roomLight',new T.Uint8BufferAttribute(light,1))
    geo.setIndex(indices)
    geo.computeVertexNormals();add(g,geo,null)
  }
  return {quad,wall,finish}
}

function brace(site,a,b,z,base,rise,sign){
  const {metal,trim,k:{box,block,cyl}}=site
  const mid=(a+b)/2,w=b-a-.465, beam='#e9eef0', grey='#9ca9b0'
  const cap=base+rise*3+.131
  for(const x of [a,b]){
    box(metal,x,cap,z-sign*.163,.571,.082,.829,'#437781')
    box(metal,x,cap+.057,z-sign*.163,.535,.045,.769,'#38707d')
  }
  for(let i=0;i<4;i++){
    const y=base+rise*i
    box(metal,mid,y,z,w,.18,.296,grey)
    for(const d of [-1,1])box(metal,mid,y+d*.104,z,w,.034,.388,beam)
    if(i===0)block(metal,mid,z,w,.37,y-.093,y+.12)
    if(i===3)continue
    for(const dir of [-1,1]){
      const dx=dir*(w/2-.22),dy=rise-.20, run=Math.hypot(dx,dy)
      const x=mid+dir*.143+dx/2, theta=Math.atan2(dy,dx)
      box(metal,x,y+rise*.5,z,run,.158,.244,beam,0,0,theta)
      for(const s of [-1,1])box(trim,x-s*.095*Math.sin(theta),y+rise*.5+s*.095*Math.cos(theta),z,
        run,.04,.313,'#f2f5f5',0,0,theta)
      const px=mid+dir*.29
      box(trim,px,y+.215,z+sign*.138,.314,.186,.042,'#adb8b9',0,0,theta)
      for(const t of [.19,.31])cyl(trim,mid+dir*t,y+t*.8,z+sign*.163,.022,.022,.02,'#828a8b',6,0,Math.PI/2)
      if(!i){
        // 地上の斜材に埋まらないよう通り抜けを制限。既存の道路からは離れている。
        const x1=mid+dir*.31, x2=mid+dir*1.64
        block(metal,(x1+x2)/2,z,Math.abs(x2-x1)+.39,.35,y+.066,y+2.015)
      }
    }
  }
}

function roof({k:{box},width:w,depth:d,ink,near,shell}){
  // 前面の深い青緑の帯は端へ回り込み、倉庫側は薄い軒になる。
  const fa=[-.46,8.08,-.51],fb=[w+.46,8.08,-.51],ra=[-.46,9.66,d+.44],rb=[w+.46,9.66,d+.44]
  const ta=[.20,10.5,.24],tb=[w-.20,10.5,.24],ua=[.20,10.5,d-.12],ub=[w-.20,10.5,d-.12]
  ink.quad(fb,fa,ta,tb,'#357180',0,'#457d88')
  ink.quad(ra,rb,ub,ua,'#296c7a',0,'#3b7884')
  ink.quad(fa,ra,ua,ta,'#316879',0,'#477f8b')
  ink.quad(rb,fb,tb,ub,'#316879',0,'#477f8b')
  ink.quad(ta,ua,ub,tb,'#69898c')
  box(shell,w/2,8.024,-.225,w+.90,.122,.572,'#dfe4e2')
  box(shell,w/2,9.61,d+.17,w+.918,.112,.54,'#e9e9e4')
  box(shell,w/2,10.49,.225,w-.36,.067,.104,'#284f59')
  box(shell,w/2,10.49,d-.119,w-.36,.068,.104,'#284f59')
  const lerp=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t)
  for(const side of [-1,1]){
    const x=side===-1?0:w
    const a=side===-1?fa:fb,b=side===-1?ra:rb,at=side===-1?ta:tb,bt=side===-1?ua:ub
    const cap=(p,depth,y)=>[p[0]+side*depth,p[1]+y,p[2]]
    // 斜めの軒裏を閉じ、外側に白い見切りを通す。
    ink.quad([x,8.03,-.47],[x,9.61,d+.41],b,a,'#989f9e',0,'#a8adad',side>0)
    ink.quad(cap(a,.006,-.102),cap(b,.006,-.102),b,a,'#d0d3d1',0,'#e6e7e2',side>0)
    for(let i=1;i<39;i++){
      const q=(u,v,t)=>cap(lerp(u,v,t),.008,0)
      near.quad(q(a,b,(i-.04)/39),q(a,b,(i+.04)/39),q(at,bt,(i+.04)/39),q(at,bt,(i-.04)/39),
        '#295863',0,'#2e626a',side>0)
    }
    // 端の板を少し外に出し、裏の下地とは面を重ねない。
    const edge=x+side*.007
    ink.quad([edge,-1.142,.01],[edge,-1.142,d-.007],[edge,9.71,d-.007],[edge,8.23,.01],
      '#c8cac5',0,'#dadbd7',side>0)
  }
  for(let i=1;i<265;i++){
    const q=(u,v,t)=>{const p=lerp(u,v,t);p[2]-=.011;return p}
    const t=i/265
    near.quad(q(fa,fb,t+.00014),q(fa,fb,t-.00014),q(ta,tb,t-.00014),q(ta,tb,t+.00014),'#245561',0,'#2d616a')
  }
}

// 玄関で読める棟名だけを金属の切文字として組む。掲示物や車の文字は入れない。
function letters(face,number,y,depth,size){
  const glyphs=[
    [[1,0,5,10,9,0],[2.8,4.4,7.2,4.4]],
    number===1?[[2.5,7.6,5,10,5,0],[2,0,8,0]]:[[1.3,7.8,2.6,9.55,6.9,9.55,8.4,8.1,8.4,6.45,1.3,.35,8.7,.35]],
    [[2,9.6,8,9.6,8,6.95,2,6.95,2,9.6],[.35,5.45,9.65,5.45],[3.17,5.35,2.3,3.43,8.11,3.43,7.42,.15,5.78,.15]],
    [[.1,7.4,2.12,9.8,4.03,7.82],[2.12,8.35,2.12,6.95],[1,1,1,6.87,3.68,6.87,3.68,3.86,1,3.86],
      [1.04,5.39,3.6,5.39],[.35,.4,3.2,1.57],[2.62,2.51,4,.29],[6.84,10.09,6.84,8.78],[4.76,7.27,4.76,8.69,9.64,8.69,9.64,7.25],
      [5.53,.15,5.53,6.51,8.64,6.51,8.64,4.69,5.53,4.69],[5.53,3.12,9.17,3.12,9.17,.73,5.53,.73]]
  ]
  const u=size/10
  for(const [shadow,c]of [[true,'#6d6f6d'],[false,'#f4f4ea']]){
    for(let i=0;i<glyphs.length;i++)for(const path of glyphs[i]){
      for(let j=2;j<path.length;j+=2){
        const x0=(i-1.5)*size*1.33-u*5+(shadow?.016:0), y0=y-size*.50-(shadow?.022:0)
        face.stroke(x0+path[j-2]*u,y0+path[j-1]*u,x0+path[j]*u,y0+path[j+1]*u,
          u*(i===3?.74:.995),depth+(shadow?.008:.019),c)
      }
    }
  }
}

function porch({k,coord,shell,trim,snow,ink,near,left,right,mid,floor}){
  const {parts,box,cyl,block}=k
  const depth=-coord(parts.get(1342).pts[2])[1], span=right-left
  const ceiling=floor+3.49,thick=.515
  const name=near.wall((u,y,d)=>[mid-u,y,-d])
  const front=ink.wall((u,y,d)=>[mid-u,y,-d])
  const color='#dadad4', frame='#32393c', sill='#918b80'
  box(shell,mid,ceiling+thick/2,-depth/2,span+.20,thick,depth+.065,color)
  box(shell,mid,ceiling-.018,-depth/2,span-1.11,.045,depth-.22,'#b9cad1')
  box(trim,mid,ceiling-.045,-depth/2,.024,.013,depth-.33,'#87999e')
  box(shell,mid,ceiling+thick-.018,-depth/2,span+.286,.076,depth+.135,'#adb3b1')
  box(snow,mid,ceiling+thick+.081,-depth/2,span+.234,.153,depth+.127,'#e5eef5')
  // 雪の端はひと続き。傾いた断面をつなぎ、厚さの変化を軒先の細い影で見せる。
  const edge=panels(k,snow)
  let prev
  for(let i=0;i<=24;i++){
    const x=mid+(span+.176)*(i/24-.5),t=Math.min(1,i/2,(24-i)/2)
    const h=t*(.069+.024*Math.sin(1.742*i)+.013*Math.sin(3.67*i))
    const p=(y,z)=>[x,ceiling+thick+y,-depth+z]
    const row=[p(.14,.663),p(.151+h*.98,.236),p(.151+h*.76,-.042),p(.119,-.063-h*.44),p(.043,-.035)]
    if(prev)for(let j=1;j<row.length;j++)
      edge.quad(prev[j-1],row[j-1],row[j],prev[j],'#e6edf6',0,j===4?'#c0cdd9':'#e4edf6')
    prev=row
  }
  edge.finish()
  letters(name,1,ceiling+.236,depth+.035,.276)
  for(const side of [-1,1]){
    const x=mid+side*(span/2-.29)
    for(const v of [-3.97,-.257]){
      box(shell,x,(floor+ceiling-.24)*.5,v,.468,ceiling-floor+.28,.456,'#d0d1cc')
      block(shell,x,v,.468,.456,floor-.18,ceiling)
    }
    box(shell,x,ceiling-.116,-2.06,.469,.252,4.281,'#b8bfbd')
  }
  // 玄関扉はひさしの奥。左右の窓と上部の明かり取りを一段引っ込める。
  box(shell,mid,floor+1.491,-.245,4.72,3.01,.195,'#c1c2c1')
  box(shell,mid,floor+1.43,-.362,4.296,2.807,.103,'#636567')
  front.rect(-2.047,2.047,floor+.093,floor+2.72,.422,frame)
  for(let i=0;i<4;i++){
    const a=-2.017+i*1.013
    front.rect(a+.028,a+.97,floor+.146,floor+2.283,.436,'#253440',i===3?116:59,'#344756')
    front.rect(a+.028,a+.97,floor+2.355,floor+2.68,.441,'#445262',88)
    name.rect(a+.045,a+.955,floor+.46,floor+.484,.449,'#62717a')
    name.rect(a+.016,a+.03,floor+.16,floor+2.264,.45,'#898e8e')
  }
  for(const side of [-1,1]){
    box(trim,mid+side*.123,floor+1.126,-.553,.032,.504,.042,'#c7bda7')
    for(const y of [.904,1.342])box(trim,mid+side*.123,floor+y,-.492,.036,.038,.131,'#958a78')
    cyl(shell,mid+side*.956,ceiling-.068,-1.03,.101,.112,.048,'#fff2cb',9,0,0,0,206)
  }
  block(shell,mid,-.25,4.314,.399,floor-.135,floor+2.81)
  box(shell,mid,floor-.039,-.513,4.61,.274,1.111,sill)
  block(shell,mid,-.513,4.61,1.111,floor-.17,floor+.098)
  box(trim,mid,floor+.08,-1.073,4.63,.036,.047,'#d3d1c9')
}

function escapeStair({k,trim,shell,metal,snow,ink,coord,floor,ground}){
  const {parts,cyl,beam,box}=k
  const outline=parts.get(1344).pts.map(coord)
  const x=(outline[3][0]+outline[11][0])/2+.072,z=(outline[16][1]+outline[7][1])/2-.196
  // 地図の丸い輪郭は階段室を含む。外のかごの内側で二回転し、各階で小さな踊り場へ出る。
  const bottom=floor+.076, top=8.09, radius=1.223, turn=Math.PI*2, rise=3.055
  const white='#e4e6dc', iron='#c4ccc6', shade='#9ca7a2'
  const pt=(a,r,y)=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r]
  cyl(metal,x,(top+bottom)/2,z,.142,.177,top-bottom+.16,white,14)
  cyl(metal,x,bottom-.128,z,radius+.134,radius+.18,.315,'#a8a39b',31)
  cyl(metal,x,top-.039,z,radius+.08,radius+.08,.121,white,36)
  cyl(metal,x,top-.119,z,radius-.05,radius-.07,.054,shade,36)
  cyl(snow,x,top+.082,z,radius-.125,radius+.058,.165,'#e4ebf5',36)
  const start=1.866
  // 格子より広い地図の形を足元の基礎で示す。上面は地面をわずかに上回る。
  const skirt=panels(k,metal)
  for(let j=1;j<outline.length;j++){
    const a=outline[j-1],b=outline[j]
    const corner=([u,v],f,h)=>[x+(u-x)*f,h,z+(v-z)*f]
    const l=bottom-.018
    skirt.quad(corner(a,1,l),corner(b,1,l),corner(b,.438,l+.025),corner(a,.438,l+.025),'#a6a39e',0,'#c4c4bc',true)
    skirt.quad(corner(a,1,l-.247),corner(b,1,l-.247),corner(b,1,l),corner(a,1,l),'#8e887d',0,'#b3afa4',true)
  }
  skirt.finish()
  // 階段の足元では、丸い基礎がところどころ雪からのぞく。
  const bank=panels(k,snow)
  let prev
  for(let i=0;i<=30;i++){
    const t=2.28+4.74*i/30
    const factor=Math.min(1,i*.28,(30-i)*.41)
    const step=(r,q)=>{
      const [u,,v]=pt(t,r,0)
      const h=(.304+.041*Math.sin(3.53*i)+.081*Math.cos(5.46*t))*factor*q
      return [u,Math.max(bottom,ground(u,v))+h-.065,v]
    }
    const row=[step(radius+.027,0),step(1.58,.87),step(2.47+.073*Math.cos(2.73*i),1),step(3.39+.127*Math.sin(i),-.43)]
    if(prev)for(let j=1;j<row.length;j++)
      bank.quad(prev[j-1],row[j-1],row[j],prev[j],'#dee9f1',0,'#e6edf4')
    prev=row
  }
  bank.finish()
  const stair=panels(k,metal)
  for(let i=0;i<38;i++){
    const a=start-i*turn/19, b=a-turn/19-.012, y=bottom+(i+1)*rise/19
    const p=(angle,r,dy=0)=>pt(angle,r,y+dy)
    const q=(angle,r)=>p(angle,r,-.061)
    const tread=radius-.12
    stair.quad(p(a,.146),p(a,tread),p(b,tread),p(b,.146),white)
    stair.quad(q(a,.146),q(b,.146),q(b,tread),q(a,tread),'#798589')
    stair.quad(q(a,.146),q(a,tread),p(a,tread),p(a,.146),iron)
    stair.quad(q(a,tread),q(b,tread),p(b,tread),p(a,tread),shade)
    stair.quad(p(b,.146),p(b,tread),q(b,tread),q(b,.146),shade)
    const y0=y-rise/19,r=radius-.063
    // 踏み板を受ける側板を一段ずつつなぎ、格子越しに二周の輪郭が見えるようにする。
    stair.quad(pt(a,r,y0-.218),pt(b,r,y-.218),pt(b,r,y+.025),pt(a,r,y0+.025),'#889393',0,'#e1e5df')
    beam(metal,pt(a,r-.042,y0-.02),pt(b,r-.042,y-.02),.06,white,5)
    beam(trim,pt(a,r-.086,y0+.871),pt(b,r-.086,y+.871),.028,white,5)
  }
  stair.finish()
  for(let j=0;j<50;j++){
    const a=turn*j/50
    const low=(a>1.39&&a<2.45)?bottom+rise*2+.99:bottom-.023
    const [u,,v]=pt(a,radius,0)
    box(metal,u,(top+low)/2,v,.033,top-low,j%5===0?.055:.033,j%6===0?'#c6cdc5':white,-a)
  }
  for(const i of [1,2]){
    const y=bottom+rise*i
    box(metal,x-.588,y-.067,z+1.855,1.39,.155,2.287,white)
    box(metal,x-1.227,y-.146,z+1.893,.071,.149,2.241,shade)
    for(const side of [-1,1]){
      const u=x-.588+side*.633
      box(metal,u,y+.976,z+1.87,.043,.054,2.25,white)
      for(let j=0;j<14;j++) box(trim,u,y+.485,z+.769+j*.16,.025,.962,.025,iron)
      beam(metal,[u,y-.082,-1.27],[u,y-.79,-.084],.041,shade,5)
    }
    const front=ink.wall((u,h,d)=>[x-.636-u,h,-d])
    box(shell,x-.636,y+1.066,.052,1.426,2.17,.384,'#b5b9b3')
    front.rect(-.571,.571,y+.01,y+2.086,.157,'#646b6c')
    front.rect(-.49,.49,y+.68,y+1.976,.174,'#37454d',81,'#64747e')
    front.rect(-.052,.052,y+.67,y+1.972,.182,'#b4b9b7')
  }
  // 端部の庇。屋根との間を開け、白い縦格子から段と手すりが見えるようにする。
  box(metal,x-.673,top-.104,-1.15,1.632,.144,2.31,'#adb7b2')
  box(snow,x-.673,top+.008,-1.15,1.64,.12,2.319,'#e6eef5')

}

function sideWing({k,coord,shell,metal,trim,snow,ground,ink,near,width,end,depth}){
  const {parts,box,cyl,beam,block}=k
  const annex=parts.get(1362), west=coord(annex.pts[2])[0], roof=annex.base+annex.h-shell.base
  const color='#d1d1cd', cap='#4f777e'
  box(shell,west*.5,(roof-1.13)/2,end/2,-west,roof+1.13,end,color)
  box(metal,west*.5,roof-.032,end/2,-west+.09,.083,end+.086,cap)
  box(snow,west*.5,roof+.04,end/2,-west+.073,.097,end+.069,'#e4edf6')
  const flank=ink.wall((u,y,r)=>[west-r,y,u])
  const gutter=near.wall((u,y,r)=>[west-r,y,u])
  const front=ink.wall((u,y,r)=>[-u,y,-r])
  const upper=near.wall((u,y,r)=>[-r,y,u])
  const east=near.wall((u,y,r)=>[width+r,y,u],true)
  for(const u of [2.47,4.71,6.92,9.16])flank.rect(u,u+.014,-.57,roof-.095,.011,'#a29f96')
  for(const y of [.002,2.30]){
    flank.rect(.075,end-.04,y,y+.017,.012,'#a7a49c')
    front.rect(.04,-west-.04,y,y+.017,.013,'#a09c94')
  }
  for(let i=0;i<6;i++){
    const u=.15+1.784*i
    upper.rect(u,u+.015,roof+.08,8.11+.149*u,.012,'#a2a69e')
    east.rect(u,u+.016,-.56,8.11+.149*u,.012,'#999e9e')
  }
  for(const y of [2.41,5.44,7.83]){
    if(y>3.52)upper.rect(.13,depth-.17,y,y+.017,.016,'#a2a69e')
    east.rect(.13,depth-.17,y,y+.017,.016,'#acafaa')
  }

  front.rect(1.405,2.391,-.344,2.198,.036,'#373e41')
  for(let i=0;i<2;i++)for(let j=0;j<3;j++){
    const u=1.437+i*.479,y=-.298+j*.82
    front.rect(u,u+.425,y,y+.767,.051,'#263a42',62,'#567383')
  }
  box(trim,-1.891,-.367,-.093,1.071,.063,.189,'#a5a69e')
  const door=1.146, y=ground(west-.61,door)+.262
  flank.rect(door-.984,door+.984,y,y+2.368,.035,'#797971')
  for(const dir of [-1,1]){
    const x=door+dir*.455
    flank.rect(x-.407,x+.407,y+.097,y+1.065,.053,'#485052',75,'#606d70')
    flank.rect(x-.407,x+.407,y+1.161,y+2.184,.053,'#344243',dir<0?145:86,'#747b70')
    gutter.rect(x-.414,x+.413,y+1.071,y+1.157,.069,'#c6c5be')
    box(trim,west-.103,y+1.139,door+dir*.089,.049,.311,.032,'#dadace')
  }
  for(const [step,w,d] of [[0,2.17,.99],[1,2.02,.663]]){
    const top=y-.149+step*.149
    box(shell,west-d/2,top-.307,door,d+.004,.614,w,'#89877d')
    block(shell,west-d/2,door,d,w,top-.61,top)
    box(trim,west-d,top-.014,door,.041,.041,w+.021,'#afada4')
  }
  box(shell,west-.447,y+2.435,door,.919,.153,2.262,'#bfc0b8')
  box(metal,west-.449,y+2.554,door,1.011,.098,2.369,cap,0,0,.078)
  block(shell,west-.415,door,.932,2.26,y+2.355,y+2.618)
  box(snow,west-.445,y+2.649,door,1.039,.11,2.38,'#e5eef5',0,0,.078)
  // 屋上へ続くはしご。塔側との接続部分は隣の担当が既存の輪郭で造形する。
  for(const dir of [-1,1]){
    const u=2.719+dir*.183
    box(metal,-.231,7.106,u,.048,7.38,.049,'#777f7a')
    for(const y of [4.26,5.84,7.36])box(trim,-.114,y,u,.241,.035,.041,'#787c7a')
  }
  for(let i=0;i<23;i++)box(trim,-.229,3.57+.317*i,2.719,.026,.033,.402,'#8d8981')
  for(let i=0;i<4;i++){
    const y=7.273+.89*i
    for(let j=0;j<6;j++){
      const p=t=>[-.23-.518*Math.sin(Math.PI*t/6),y,2.719+.346*Math.cos(Math.PI*t/6)]
      beam(trim,p(j),p(j+1),.016,'#776f64',4)
    }
  }
  cyl(metal,-.145,10.917,2.313,.021,.027,2.791,'#999e9b',6)
  for(const d of [-1,1])beam(trim,[-.14,10.79,2.31],[-.56,12.03,2.31+d*2.36],.013,'#858782',4)

  for(let i=0;i<2;i++){
    const u=-2.019+i*.979,v=end+.19,b=ground(u,v)
    box(metal,u,b+.539,v,.932,1.212,.392,'#b2b6b5')
    box(metal,u,b+.689,v+.202,.705,.589,.046,'#687074')
    for(let n=0;n<7;n++)box(trim,u,b+.443+n*.079,v+.233,.689,.023,.027,'#8a9391')
    box(snow,u,b+1.177,v,.947,.085,.405,'#e4ebf1')
    block(metal,u,v,.937,.406,b-.135,b+1.158)
  }
}

function a2(k){

  const {parts,local,section,box,cyl}=k
  const site=parts.get(1391), source=parts.get(1347)
  if(site?.pts.length!==17||source?.pts.length!==6)throw Error('A2号館の玄関側の壁を確認してください')
  const [x,z]=site.pts[12], [x1,z1]=site.pts[11]
  const angle=Math.atan2(z-z1,x1-x), base=site.base
  const g=section('A2号館・東玄関と奥の小窓',x,z,angle,base)
  g.warm=true
  const snow=section('A2号館・東玄関の積雪',x,z,angle,base)
  snow.mode='plain';snow.cast=false;snow.near=80;snow.seasons=['winter']
  const plate=section('A2号館・棟名と板の継ぎ目',x,z,angle,base)
  plate.mode='plain';plate.near=70;plate.cast=false
  const plan=site.pts.map(p=>local(g,...p))
  const canopy=source.pts.map(p=>local(g,...p))
  const w=plan[11][0],front=plan[10][1],back=plan[9][1],mid=(front+back)/2
  const depth=canopy[1][0]-w, length=back-front
  const low=source.base+source.minH-base, top=source.base+source.h-base
  const p=panels(k,g),detail=panels(k,plate)
  const label=detail.wall((u,y,r)=>[w-1.821-u,y,-r])
  letters(label,2,3.07,.008,.277)
  const steel='#8c9595'
  box(g,w+depth/2,(top+low)/2,mid,depth,top-low,length,'#b0aea5')
  box(g,w+depth/2,low+.033,mid,depth+.041,.092,length+.035,'#817b71')
  box(g,w+depth/2,top-.037,mid,depth+.059,.078,length+.064,'#bfbfbb')
  box(snow,w+depth/2,top+.079,mid,depth+.03,.163,length+.07,'#e3ebf2')
  for(const dir of [-1,1]){
    const v=mid+dir*1.048
    cyl(g,w+depth*.56,low-.059,v,.153,.141,.083,'#776343',12)
    cyl(g,w+depth*.56,low-.103,v,.118,.108,.031,'#fff0c5',12,0,0,0,238)
    box(g,w+.17,.646,mid+dir*1.474,.121,2.438,.084,'#d5cfc3')
    box(plate,w+.139,.669,mid+dir*.684,.04,2.394,.035,'#c8c1af')
  }
  box(g,w+.17,1.965,mid,.143,.086,3.062,'#c7c4b1')
  box(g,w+.147,1.776,mid,.054,.114,2.772,'#968973',0,0,0,223)
  box(plate,w+.164,1.563,mid,.078,.047,2.904,'#e3d9bc')

  // 階段室には四つの小窓が既にある。ここでは直交する面だけに二枚窓を並べる。
  const tx=plan[4][0], l=plan[5][1], r=plan[4][1], u=(l+r)/2
  const wall=p.wall((v,y,d)=>[tx+d,y,v],true), joint=detail.wall((v,y,d)=>[tx+d,y,v],true)
  const pitch=(site.h-1.26)/5
  for(let j=1;j<6;j++)joint.rect(l+j*(r-l)/6-.009,l+j*(r-l)/6+.009,-.24,site.h-.079,.017,'#b7aca0')
  for(let i=0;i<5;i++){
    const y=.874+i*pitch,t=y+1.58
    const color=i%2?'#475f70':'#566a76'
    box(g,tx+.056,(t+y)*.50,u,.149,1.65,1.493,steel)
    wall.rect(u-.697,u+.697,y+.021,t-.017,.141,'#becace')
    wall.rect(u-.632,u+.632,t-.232,t-.211,.151,'#87949b')
    for(const sign of [-1,1]){
      const p=u+.331*sign-.301,q=p+.602
      wall.rect(p,q,y+.094,t-.296,.154,'#2b3e50',95+i*4,color)
      wall.rect(p,q,t-.582,t-.296,.166,'#3a505e',0,'#293745')
      if(sign>0)wall.rect(p,q,y+.094,t-.581,.168,'#35495c',0,'#283b4e')
      cyl(plate,tx+.064,t+.109,u+.978*sign,.092,.093,.118,'#d7d4ca',9,0,0,-Math.PI/2)
    }
    box(plate,tx+.104,y+.017,u,.173,.057,1.402,'#eeede9')
    joint.rect(l,r,y-.49,y-.474,.021,'#b4aaa2')
    joint.rect(plan[7][1],l,y-.49,y-.474,plan[6][0]-tx+.035,'#b4aaa2')
  }
  for(let j=1;j<4;j++){
    const v=plan[7][1]+(l-plan[7][1])*j/4
    joint.rect(v-.011,v+.011,-.21,site.h-.078,plan[6][0]-tx+.03,'#c1b5aa')
  }
  detail.finish();p.finish()
}

function roadSnow(k,site){
  const {heightAt,osm,offset,toXZ,section,add,THREE:T}=k
  const {shell,snow,ground,k:{box,cyl,block}}=site

  const lamp=site.part('駐車場の丸い街灯')
  lamp.warm=true
  for(const [x,z] of [[17.53,-2.13],[51.757,-2.241]]){
    const y=ground(x,z)
    cyl(lamp,x,y+.101,z,.104,.132,.348,'#514844',8)
    cyl(lamp,x,y+2.144,z,.041,.078,4.31,'#3d3938',8)
    cyl(lamp,x,y+4.246,z,.116,.057,.106,'#3e4041',10)
    cyl(lamp,x,y+4.382,z,.229,.099,.202,'#d6e4e5',12,0,0,0,235)
    cyl(lamp,x,y+4.506,z,.209,.225,.071,'#e6e2d2',12,0,0,0,241)
    cyl(lamp,x,y+4.58,z,.082,.22,.109,'#939da2',12)
    k.ball(snow,x,y+4.622,z,.178,.066,.182,'#e7eef5',1)
    block(lamp,x,z,.148,.148,y-.073,y+4.33)
  }

  const slope=osm.roads[94].pts.map(p=>toXZ(...p))
  const legs=[]
  let distance=0
  for(let i=1;i<slope.length;i++){
    const [x,z]=slope[i-1],[u,v]=slope[i]
    const length=Math.hypot(u-x,v-z)
    legs.push({x,z,length,distance,dx:(u-x)/length,dz:(v-z)/length})
    distance+=length
  }
  const sample=(s,r)=>{
    const l=legs.find(a=>s<=a.distance+a.length)
    return [l.x+(s-l.distance)*l.dx-r*l.dz,l.z+(s-l.distance)*l.dz+r*l.dx]
  }
  const [x0,z0]=sample(43,0)
  const bank=section('下り坂・路肩の雪',x0,z0)
  bank.near=115;bank.seasons=['winter'];bank.cast=false;bank.mode='plain'
  const apron=site.part('車列の後ろの雪',104,true)
  // 轍は路面側のものを残す。雪のすそを地面に少し埋め、路面に白い帯が重なるのを防ぐ。
  function mesh(layer){
    const p=[],c=[],idx=[]
    const put=(x,z,lift,gain)=>{
      const n=p.length/3, [u,v]=k.local(layer,x,z)
      p.push(u,heightAt(x,z)+lift-layer.base,v)
      c.push(.798*gain,.858*gain,.942*gain)
      return n
    }
    const tri=(a,b,c)=>{
      const area=(p[3*b+2]-p[3*a+2])*(p[3*c]-p[3*a])-(p[3*b]-p[3*a])*(p[3*c+2]-p[3*a+2])
      if(Math.abs(area)>1e-7)idx.push(a,area>0?b:c,area>0?c:b)
    }
    const end=()=>{
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
      geo.setIndex(idx);geo.computeVertexNormals()
      add(layer,geo,null)
    }
    return {put,tri,end}
  }
  const hill=mesh(bank),row=mesh(apron)
  const fade=t=>Math.min(1,Math.max(0,t))
  function drift(shape,start,stop,step,location){
    const n=Math.ceil((stop-start)/step)
    let prev
    for(let i=0;i<=n;i++){
      const d=start+(stop-start)*i/n, next=[]
      for(const [j,[v,h,brightness]] of [[0,0,.93],[.135,.51,.93],[.315,.98,1.02],[.537,.84,1.04],[.755,.56,.98],[1,0,.96]].entries()){
        const w=.027*Math.sin(i*4.512+j*8.317)+.046*Math.sin(17.25*i)
        const [x,z,total]=location(d,v,w)
        const lift=h*total*(1+1.74*w)-.037
        const k=shape.put(x,z,lift,brightness+w*.47)
        if(prev&&j){
          shape.tri(prev[j-1],prev[j],k)
          shape.tri(prev[j-1],k,next[j-1])
        }
        next.push(k)
      }
      prev=next
    }
  }
  for(const dir of [-1,1]){
    const from=dir>0?8.78:7.73
    drift(hill,from,84.2,.43,(d,v,jitter)=>{
      const open=fade((d-from)/3.24)*fade((84.2-d)/6)
        *fade((Math.abs(d-65.85)-2.09)/1.634)*(dir===1?fade((Math.abs(d-34.08)-2.337)/1.94):1)
      const w=1.413+.286*Math.sin(d*.51+dir)+.184*Math.sin(d*1.062-dir*.873)
      const edge=2.442+.173*Math.sin(.372*d-.482*dir)+.113*Math.sin(1.74*d+dir)
      const h=.268+.043*Math.sin(d*1.43+dir)+.098*Math.cos(d*.29+dir)+.039*Math.sin(d*2.42-dir)
      return [...sample(d,dir*(edge+v*w+jitter)),h*open]
    })
  }
  // 道路を横切る歩道、A1の中央玄関、両棟の間を除外。車のいる範囲には寄せない。
  for(const [a,b,z,sign,span,tall] of [
    [2.82,30.61,-.55,-1,1.51,.431],[36.78,67.19,-.56,-1,1.46,.398],
    [-8.59,26.31,-25.95,-1,1.59,.64],[32.32,57.91,-25.87,-1,1.46,.57],
    [1.17,20.47,site.depth+.18,1,1.01,.508],[25.31,66.99,site.depth+.23,1,1.03,.492]
  ]){
    drift(row,a,b,.53,(x,v,w)=>{
      const side=z+sign*(v*span*(1+.088*Math.sin(.755*x)) +w+.093*Math.sin(2.32*x))
      const height=tall*(.91+.253*Math.sin(x*.856)+.127*Math.sin(2.71*x))*fade((x-a)/1.6)*fade((b-x)/1.4)
      return [...offset(shell,x,side),height]
    })
  }
  // 玄関の車寄せの脇は、車の前後とひさしの下にすき間を残す。
  for(const d of [-1,1]){
    drift(row,-7.87,-1.25,.42,(z,v,jitter)=>{
      const x=site.mid+d*(3.219+v*1.364+jitter+.099*Math.sin(z*d))
      const h=(.451+.094*Math.sin(z*2.31+d))*fade((z+7.87)/1.4)*fade((-1.25-z)/1.41)
      return [...offset(shell,x,z),h]
    })
  }
  hill.end();row.end()
}
