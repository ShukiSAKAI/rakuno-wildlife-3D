// 中央通り。建物の角から測った長さを使い、元の地図、地形、道路は動かさない。
export default function build(k) {
  const {THREE:T, parts, section, box, cyl, beam, add, block, local, offset, heightAt}=k
  const hall=parts.get(13), stair=parts.get(1365), left=parts.get(1376), right=parts.get(1380)
  const dairy=parts.get(4), annex=parts.get(1363), garage=parts.get(1386), store=parts.get(1388)
  if (!hall || hall.pts.length!==25 || hall.area!=='酪農学園ホール' ||
      stair?.pts.length!==19 || left?.pts.length!==7 || right?.pts.length!==7 ||
      dairy?.pts.length!==8 || [annex,garage,store].some(p=>p?.pts.length!==5)) {
    throw Error('中央通りの建物の区分と輪郭を確認してください')
  }

  const mid=(a,b,t=.5)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
  const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const angle=(a,b)=>Math.atan2(a[1]-b[1],b[0]-a[0])
  const group=(name,ref,near,winter=false)=>{
    const g=section(name,ref.x,ref.z,ref.angle,ref.base)
    if(near)g.near=near
    if(winter){g.mode='plain';g.seasons=['winter'];g.cast=false}
    return g
  }
  const ground=(g,x,z)=>heightAt(...offset(g,x,z))-g.base
  const colorCache=new Map()
  function ink(v) {
    if(v.isColor)return v
    if(!colorCache.has(v))colorCache.set(v,new T.Color(v))
    return colorCache.get(v)
  }
  const shade=(c,w)=>ink(c).clone().multiplyScalar(w)
  // 面をまとめてから既存の建物用材質へ渡す。0は無灯、1〜254は窓、255は外壁のれんが。
  const sheets=new Map()
  function tri(g,a,b,c,A,B=A,C=A,light=0){
    if(!sheets.has(g))sheets.set(g,{p:[],clr:[],illum:[]})
    const {p,clr,illum}=sheets.get(g)
    p.push(...a,...b,...c)
    for(const n of [A,B,C]){const v=ink(n);clr.push(v.r,v.g,v.b)}
    illum.push(light,light,light)
  }
  function quad(g,a,b,c,d,bottom,top=bottom,light=0){
    tri(g,a,b,d,bottom,bottom,top,light)
    tri(g,b,c,d,bottom,top,top,light)
  }
  function cap(g,path,y,col,up=true){
    const loop=path.map(([x,z])=>new T.Vector2(x,z))
    for(const [i,j,l] of T.ShapeUtils.triangulateShape(loop,[])){
      const [a,b,c]=[i,j,l].map(n=>[path[n][0],y,path[n][1]])
      const ny=(b[2]-a[2])*(c[0]-a[0])-(c[2]-a[2])*(b[0]-a[0])
      if(Math.abs(ny)>1e-6)tri(g,a,up===(ny>0)?b:c,up===(ny>0)?c:b,col)
    }
  }
  // 正面から見て右が u、壁から手前へ出る長さが d。
  function face(a,b){
    const L=length(a,b),r=angle(a,b),c=Math.cos(r),s=Math.sin(r)
    const point=(u,y,d=0)=>[a[0]+u*c+d*s,y,a[1]-u*s+d*c]
    const xz=(u,d)=>{const [x,,z]=point(u,0,d);return [x,z]}
    function panel(g,l,r,y,t,d,col,top=col,light=0){
      if(r<=l || t<=y)throw Error('外壁の寸法 '+[l,r,y,t])
      quad(g,point(l,y,d),point(r,y,d),point(r,t,d),point(l,t,d),col,top,light)
    }
    const bar=(g,x,y,d,w,h,depth,col,l=0)=>box(g,...point(x,y,d),w,h,depth,col,r,0,0,l)
    // はめ込み枠の奥と、隣の枠に接する両端は隠れる。正面と左右の見込みだけを残す。
    function mullion(g,x,y,t,d,width,depth,col) {
      const a=x-width*.5,b=x+width*.5,back=d-depth*.5,lip=d+depth*.5
      panel(g,a,b,y,t,lip,col)
      quad(g,point(a,y,back),point(a,y,lip),point(a,t,lip),point(a,t,back),col)
      quad(g,point(b,y,lip),point(b,y,back),point(b,t,back),point(b,t,lip),col)
    }
    const hit=(g,x,d,w,depth,low,high)=>block(g,...xz(x,d),w,depth,low,high,r)
    const base=(g,x,d)=>ground(g,...xz(x,d))
    return {L,r,point,xz,panel,bar,mullion,hit,base}
  }

  const orange='#ff6532', hot='#ff7441', edge='#d34b23', iron='#92301f'
  const frame='#363941', dark='#22242d', white='#e5e4db', ice='#eef5ff'
  const H=hall.pts, origin=H[20]
  const shell=section('酪農学園ホール　軒と丸柱',...origin,angle(origin,H[21]),hall.base)
  const trim=group('酪農学園ホール　窓枠と軒裏',shell,87)
  const porch=group('酪農学園ホール　正面と手すり',shell)
  const details=group('酪農学園ホール　戸口と掲示枠',shell,66)
  const coil=group('酪農学園ホール　らせん階段',shell)
  const frost=group('酪農学園ホール　手すりと階段の雪',shell,95,true)
  const here=p=>local(shell,...p), B=H.map(here)
  const W=face(B[14],here(left.pts[4]))
  const front=[here(left.pts[4]),here(left.pts[5]),mid(here(left.pts[5]),B[20],.669),
    [3.2,0],[B[21][0]-3.2,0],mid(B[21],here(right.pts[1]),.30),
    mid(B[21],here(right.pts[1]),.88),here(right.pts[2])]
  const east=face(front.at(-1),B[1])
  const back=B.slice(1,15)
  const rim=[...front,...back]
  const roof=hall.h, eave=3.31, sill=4.18, rail=5.69, band=roof+.37
  cap(shell,rim,roof,'#8c8580')
  cap(shell,rim,eave,'#d8dce0',false)
  const glass=['#627886','#536a75','#8195a0','#6b7b89','#556e7d','#7b8a94']
  function upper(w,side,index){
    const {L,bar,panel}=w
    const main=side==='front', central=main&&index===3, going=side==='west'
    const facing=main || going
    const bottom=going?sill+.24:sill, head=going?rail-.15:rail
    const n=main?5:Math.max(2,Math.round(L/1.6)), step=(L-.36)/n
    // 連続する上下の帯の間に、暗い見込みと空を映す窓を納める。
    panel(shell,0,L,eave,eave+.09,0,edge,hot)
    panel(shell,0,L,eave+.09,bottom,0,'#503638','#654b4a',255)
    panel(shell,0,L,bottom,head,0,dark)
    panel(shell,0,L,head,band,0,'#f25824','#ff6d38')
    const reverse=face(w.xz(L,-.11),w.xz(0,-.11))
    reverse.panel(shell,0,L,roof-.05,band,0,iron,edge)
    bar(shell,L/2,band-.011,-.04,L-.009,.046,.216,'#fd5923')
    if(facing){
      bar(shell,L/2,bottom-.015,.013,L,.049,.09,'#656365')
      bar(shell,L/2,head+.004,.015,L,.062,.081,frame)
      bar(shell,L/2,eave+.045,.032,L,.085,.096,orange)
    }
    for(let j=0;j<n;j++){
      const l=.205+j*step,r=l+step-.044
      const light=(index*101+j*7)%5===0?172:65+(index*9+j*13)%54
      const base=glass[(j+index*3)%glass.length]
      panel(shell,l,r,bottom+.042,head-.05,.018,shade(base,.63),shade(base,1.09),light)
      if(facing){
        w.mullion(trim,l-.023,bottom,head,.045,.052,.074,central?dark:frame)
        if(main&&!central){
          panel(trim,l,r,bottom+.17,bottom+.32,.028,'#93a2a7','#b7c1bf',83)
          bar(trim,(l+r)/2,bottom+.425,.049,step-.032,.05,.055,'#424850')
        }
      }
    }
    if(main)w.mullion(trim,L-.17,bottom,head,.044,.055,.068,frame)
    const ribs=main?4:Math.max(2,Math.round(L/1.47))
    for(let j=1;j<ribs;j++){
      const x=j*L/ribs
      bar(shell,x,(head+band)/2,.055,.061,band-head-.02,.117,'#e84113')
      if(facing)panel(trim,x-.031,x+.031,head+.04,band-.04,.119,orange,hot)
    }
  }
  function post([x,z],w=.234){
    const y=ground(shell,x,z)-.16,top=band+.043
    cyl(shell,x,(y+top)/2,z,w,w,top-y,orange,16)
    cyl(trim,x,top-.014,z,w+.016,w+.016,.038,'#fc6b37',12)
    cyl(trim,x,y+.24,z,w+.012,w+.035,.18,edge,8)
    block(shell,x,z,w*1.71,w*1.71,y,eave)
  }
  for(let i=0;i<front.length-1;i++)upper(face(front[i],front[i+1]),'front',i)
  front.forEach(q=>post(q))
  for(let i=0;i<2;i++){
    const a=i*W.L/2,b=(i+1)*W.L/2
    upper(face(W.xz(a,0),W.xz(b,0)),'west',i)
    post(W.xz(a,0),.251)
  }
  for(let i=0;i<3;i++){
    const a=i*east.L/3,b=(i+1)*east.L/3
    upper(face(east.xz(a,0),east.xz(b,0)),'east',i)
    if(i>0)post(east.xz(a,0))
  }
  for(let i=1;i<back.length;i++){
    upper(face(back[i-1],back[i]),'back',i)
    if([1,3,4,5,7,8,10,12,13].includes(i))post(back[i-1],.257)
  }
  // 1階は地図の奥まった輪郭に沿わせる。駐輪場側の実測できない小窓は控えめにした。
  function panes(w,a,b,y,t,count,posters=false){
    const {panel,bar}=w
    panel(shell,a,b,y,t,.02,dark)
    const bay=(b-a)/count
    for(let j=0;j<count;j++){
      const l=a+bay*j+.028,r=a+bay*(j+1)-.028,m=(r+l)/2
      panel(shell,l,r,y+.045,t-.673,.045,posters?'#9aa7af':'#48545a',posters?'#bdc6c8':'#6b7b85',posters?0:95)
      panel(shell,l,r,t-.617,t-.047,.045,'#34424c','#58636c',88)
      if(!posters)continue
      for(const h of [t-1.87,t-.90])panel(trim,l,r,h,h+.022,.054,frame)
      if(j===count-1&&count>3)continue
      const width=Math.min(.82,bay*(j%3===1?.619:.68))
      bar(details,m,t-1.4,.09,width,.99,.075,'#efe7d2')
      w.panel(details,m-width*.457,m+width*.457,t-1.87,t-.93,.13,'#b5b4a6','#cdcbbb')
      // 保護枠と紙面の色だけを残し、実在の掲示物や文字は再現しない。
      panel(details,m-width*.38,m+width*.38,t-1.76,t-1.02,.14,'#e8e4d2')
      const tint=['#819cb2','#b5a278','#869d8b','#b88d7b','#699499','#889baf'][(j+Math.round(w.L))%6]
      const line=j%3===0?t-1.39:t-1.294
      panel(details,m-width*.35,m+width*.35,line,t-1.04,.149,tint,shade(tint,1.226))
      if(j%2===1)panel(details,m+width*.11,m+width*.349,t-1.71,line-.049,.149,'#c7c5b5',shade(tint,1.17))
    }
  }
  for(let i=0;i<B.length-1;i++){
    const w=face(B[i],B[i+1]), {L,panel,bar}=w
    const floor=Math.min(w.base(shell,0,0),w.base(shell,L,0))-.46
    panel(shell,0,L,floor,eave,0,'#acaaa3','#ebe7d9')
    if(i===20||i===14||i===15||i===16)continue
    if(i>=17){
      const n=Math.max(2,Math.round(L/1.44))
      panes(w,.04,L-.04,floor+.1,3.22,n,i>=18&&i<=22)
      bar(trim,L/2,3.24,.044,L,.08,.118,frame)
    }else if(L>3.6){
      const y=w.base(shell,L/2,0)
      if(i===13){
        const u=L*.47
        panel(shell,u-.54,u+.54,y-.04,y+2.31,.037,frame)
        panel(shell,u-.46,u+.46,y-.02,y+2.21,.057,'#646566','#85847f')
        for(let j=0;j<4;j++){
          const run=.27*j
          bar(trim,u,y+.28-.09*j,.19+run,1.68,.14,.3,'#a4a098')
        }
      }else{
        for(let j=0,n=Math.round(L/5.2);j<n;j++){
          const x=(j+.5)*L/n
          panel(shell,x-.76,x+.76,y+1.27,y+2.52,.027,'#a2a09b',white)
          panel(shell,x-.68,x+.68,y+1.37,y+2.45,.041,'#495865','#708492',64)
          panel(trim,x-.032,x+.032,y+1.36,y+2.46,.056,'#aea9a0')
        }
      }
    }
  }

  // 入口上の避難用バルコニー。左右の折り返しと丸い囲いが見上げたときに残る。
  const doorway=face(B[20],B[21]), center=doorway.L*.5
  function entry(){
    const {L,panel,bar}=doorway
    const x1=front[3][0]+.187,x2=front[4][0]-.187,step=(x2-x1)/6
    const base=Math.max(...[x1,center,x2].map(x=>ground(porch,x,.18)))+.022
    panes(doorway,.035,x1-.31,-.08,3.22,3,true)
    panes(doorway,x2+.31,L-.035,-.08,3.22,3,true)
    bar(porch,center,base-.04,.124,x2-x1,.123,.29,'#59514c')
    panel(porch,x1,x2,base-.012,eave,.171,dark)
    for(let i=0;i<6;i++){
      const a=x1+i*step,b=a+step
      panel(porch,a+.031,b-.031,base+.065,2.42,.188,'#565961','#303941',i===2||i===3?136:103)
      panel(porch,a+.032,b-.032,2.48,3.257,.189,'#53616d','#8a979f',62+i*11)
      if(i>0)bar(trim,a,1.71,.21,.041,3.02,.082,'#34373c')
      if(i===1||i===2||i===3||i===4){
        const x=i%2?a+.088:b-.088
        for(const y of [1.04,1.62])bar(details,x,y,.271,.037,.037,.135,'#abaeb3')
        bar(details,x,1.33,.337,.038,.61,.045,'#e3e3dd')
      }
    }
    bar(porch,center,2.45,.215,x2-x1,.065,.076,frame)
    bar(porch,center,2.87,.228,step*1.89,.414,.09,'#64935a')
    panel(trim,center-.83,center+.83,2.682,2.777,.286,'#dedac3')
    bar(porch,center,3.47,.082,1.16,.225,.064,'#55544f')
    bar(details,center,3.47,.118,1.105,.184,.019,'#76705d')
    // すぐ脇の柱には雨どいが下りる。ガラス面の前に大きな看板を置かない。
    for(const x of [x1+.106,x2-.106]){
      const shift=x<center?-.51:.51
      cyl(details,x+shift,1.766,.24,.026,.026,3.165,'#c8c8bb',6)
      for(const h of [1.15,2.47])bar(details,x+shift,h,.197,.07,.04,.156,'#8e8e83')
    }
    const len=L+.28,a=center-len/2,b=center+len/2
    const deck=4.04,z=1.47
    // 大きく張り出したひさしと、下から見える白い天井板。
    bar(porch,center,3.827,.733,len,.412,1.486,'#e64c1e')
    bar(porch,center,3.598,.77,len-.055,.084,1.43,'#eff0e9')
    bar(porch,center,3.974,1.491,len+.018,.062,.069,'#ff7139')
    for(let i=1;i<9;i++){
      const x=a+len*i/9
      bar(details,x,3.553,.78,.014,.013,1.375,'#929496')
      bar(trim,x,3.966,1.566,.047,.286,.12,edge)
    }
    // 方立と縦の細い手すりは距離を分け、近くでだけ格子が増える。
    const top=5.075
    for(const h of [deck+.1,top])bar(porch,center,h,z+.037,len,.045,.045,edge)
    for(let j=0;j<=72;j++){
      const wide=j%8===0
      bar(wide?porch:trim,a+j*len/72,(top+deck)/2,z+.036,wide?.039:.018,top-deck,wide?.047:.024,wide?edge:orange)
    }
    bar(frost,center,deck+.090,.839,len-.114,.241,1.34,ice)
    // 格子の根元から白くのぞく雪。端の丸い囲いまでは延ばさない。
    for(let j=0;j<13;j++){
      const l=a+.153+j*(len-.306)/13,r=l+(len-.306)/13
      const y=t=>deck+.234+.025*Math.sin(1.71*t)+.023*Math.cos(1.23*t)
      quad(frost,[l,deck+.065,1.516],[r,deck+.065,1.516],[r,y(j+1),1.492],[l,y(j),1.492],'#d8e3f1',ice)
      quad(frost,[l,y(j),1.492],[r,y(j+1),1.492],[r,deck+.173,1.366],[l,deck+.173,1.366],ice)
    }
    for(const side of [-1,1]){
      const x=side<0?a:b,d=.39,cz=1.105
      for(const h of [3.476,4.092,top]){
        for(let i=0;i<8;i++){
          const arc=t=>[x+side*d*Math.cos(t),h,cz+d*Math.sin(t)]
          beam(trim,arc((i-4)*Math.PI/8),arc((i-3)*Math.PI/8),.024,edge,4)
        }
      }
      for(let i=0;i<=8;i++){
        const t=(i-4)*Math.PI/8
        bar(trim,x+side*d*Math.cos(t),4.273,cz+d*Math.sin(t),.027,1.626,.027,orange)
      }
      for(const q of [-.29,.29])bar(trim,x,4.1,cz+q,.042,1.98,.04,edge)
      for(let j=0;j<=5;j++)bar(trim,x,3.172+.31*j,cz,.049,.042,.565,orange)
      bar(frost,x+.19*side,top+.03,cz+.33,.18,.06,.084,ice)
    }
    for(let i=0;i<7;i++){
      const a=front[i],b=front[i+1],w=face(a,b)
      if(i===3)continue
      const [x,z]=w.xz(w.L/2,-.79)
      cyl(trim,x,eave-.042,z,.172,.155,.092,'#87898a',10)
      cyl(trim,x,eave-.108,z,.136,.119,.065,'#eae7df',10,0,0,0,182)
      for(let j=0;j<4;j++)w.bar(details,(j+.5)*w.L/4,eave-.006,-.915,.014,.014,1.725,'#9b9a98')
    }
    // 立ち止まったときの目印。商品名、掲示内容、印字を描かない。
    const vending=face(B[22],B[23])
    for(const [x,w,blue] of [[6.13,1.03,true],[8.003,1.11,false],[9.181,1.055,false]]){
      const z=.544, y=vending.base(shell,x,z)+.04
      vending.bar(porch,x,y+.82,z,w,1.914,.835,'#e6e7e6')
      vending.hit(porch,x,z,w,.835,y-.1,y+1.78)
      vending.panel(porch,x-w*.448,x+w*.448,y+.678,y+1.705,.979,blue?'#59789b':'#a7b7bc','#bdced4')
      vending.panel(trim,x-w*.34,x+w*.247,y+.088,y+.23,.991,dark)
      vending.panel(trim,x+w*.21,x+w*.428,y+.422,y+.61,.988,frame)
      for(let j=0;j<3;j++){
        const a=y+.78+j*.291
        for(let i=0;i<7;i++){
          const l=x-w*.405+w*.118*i
          vending.panel(details,l,l+w*.084,a,a+.166,1.006,['#c5946d','#cae0e7','#a78569','#507b83','#96af8d'][(i+3*j)%5])
        }
        vending.panel(trim,x-w*.423,x+w*.423,a-.049,a-.02,.995,white)
      }
    }
    // 外壁の端にある低い白い箱。上から見える部分だけ冬の雪を重ねる。
    const cupboard=face(B[17],B[18])
    const by=cupboard.base(shell,3,1.195),bw=5.09,topY=by+2.15
    cupboard.bar(porch,2.75,(topY-.26)/2,1.0,bw,topY+.26,1.86,'#dbd8c9')
    cupboard.hit(porch,2.75,1,bw,1.86,-.2,topY)
    for(let j=0;j<7;j++)cupboard.bar(trim,2.75,by+.31*j,1.94,bw,.029,.032,'#cbc9bc')
    cupboard.bar(trim,2.63,by+1.24,1.984,.435,.63,.06,'#ecebdf')
    cupboard.bar(frost,2.75,topY+.076,1.0,bw+.07,.17,1.905,ice)
    // 西のらせん階段の向かいと東端で、冬の路肩を示す紅白の棒。
    for(const [x,z] of [[28.93,5.13],[-28.343,-12.45]]){
      const y=ground(frost,x,z)
      cyl(frost,x,y+.756,z,.034,.034,1.652,'#f4f6fa',7)
      for(let j=1;j<6;j+=2)cyl(frost,x,y+.137+.263*j,z,.038,.038,.252,'#d84332',7)
      cyl(frost,x,y+.117,z,.047,.127,.261,'#4d7857',7)
    }
  }
  entry()

  // 西の円形部分は地図に残し、その内側で芯柱と踏み板の間を透かす。
  function outsideStair(){
    const loop=stair.pts.slice(0,-1).map(here)
    const bounds=loop.map(([x,z])=>{
      const dx=x-B[14][0],dz=z-B[14][1]
      return [dx*Math.cos(W.r)-dz*Math.sin(W.r),dx*Math.sin(W.r)+dz*Math.cos(W.r)]
    })
    const axis=(Math.min(...bounds.map(p=>p[0]))+Math.max(...bounds.map(p=>p[0])))*.5
    const out=Math.max(...bounds.map(p=>p[1]))*.48,rad=1.59
    const {point,bar,panel,base}=W
    const [cx,cz]=W.xz(axis,out), floor=ground(coil,cx,cz)
    const roofY=6.18, landing=3.916, N=22
    const spoke=(a,r,y)=>point(axis+r*Math.cos(a),y,out+r*Math.sin(a))
    const A=t=>Math.PI*(.5-3*t/N)
    const rise=(landing-floor-.096)/N
    const Y=t=>floor+.096+t*rise
    const line=(a,b,r,col=orange,n=6)=>beam(coil,a,b,r,col,n)
    cyl(coil,cx,(roofY+floor)/2,cz,.135,.15,roofY-floor+.13,orange,14)
    cyl(coil,cx,floor+.088,cz,.23,.26,.223,iron,12)
    for(let j=0;j<N;j++){
      const a=A(j),b=A(j+1),t=Y(j+1),y=t-.074
      const tread=[spoke(a,.12,t),spoke(a,rad,t),spoke(b,rad,t),spoke(b,.12,t)]
      const back=tread.map(([x,,z])=>[x,y,z])
      quad(coil,...tread,'#fb783c','#db4319')
      quad(coil,...back.slice().reverse(),iron)
      for(let i=0;i<3;i++){
        const q=i+1
        quad(coil,back[i],back[q],tread[q],tread[i],edge,orange)
      }
      const post=j%2===0,top=Y(j)+1.024
      if(post)line(spoke(a,rad-.02,t-.049),spoke(a,rad-.02,top),.025,orange)
      for(let m=0;m<2;m++){
        const p=j+m/2,s=p+.5
        line(spoke(A(p),rad-.02,Y(p)+1.024),spoke(A(s),rad-.02,Y(s)+1.024),.033,'#e44920',6)
      }
    }
    // 二階の踊り場から丸屋根の下に出る。上のはしごとは独立した囲い。
    bar(coil,axis,landing-.061,.566,1.25,.12,1.263,edge)
    for(const dx of [-.59,.59]){
      bar(coil,axis+dx,landing+.475,1.127,.042,1.047,.04,orange)
      bar(coil,axis+dx,landing+1.001,.619,.045,.045,1.056,orange)
    }
    line(spoke(A(N),rad-.02,landing-.075),spoke(A(N),rad-.02,landing+1.024),.027)
    line(spoke(A(N),rad-.02,landing+1.024),point(axis-.59,landing+1.004,1.127),.028)
    panel(coil,axis-.584,axis+.584,landing,5.55,.127,dark)
    panel(coil,axis-.505,axis+.505,landing+.059,5.48,.141,'#47515b','#8b9da8',115)
    // 扇形の切れ目と放射状の補強。外縁を一枚の平板にしない。
    const blades=26, start=-2.31, turn=5.88
    for(let j=0;j<blades;j++){
      const a=start+turn*j/blades,b=start+turn*(j+1)/blades
      const A=spoke(a,1.76,roofY),B=spoke(b,1.76,roofY)
      const C=spoke(a,1.76,roofY-.079),D=spoke(b,1.76,roofY-.079)
      tri(coil,[cx,roofY+.078,cz],B,A,hot)
      tri(coil,[cx,roofY-.055,cz],C,D,'#b43b1a')
      quad(coil,D,C,A,B,edge,orange)
      if(j%4===0)line([cx,roofY-.092,cz],C,.045,iron,5)
    }
    cyl(frost,cx-.015,roofY+.086,cz,.56,1.13,.107,ice,12)
    for(const dx of [-.291,.291]){
      bar(trim,axis+dx,6.9,.504,.035,2.572,.048,edge)
      bar(trim,axis+dx,7.321,.216,.043,.037,.596,orange)
    }
    for(let j=0;j<9;j++)bar(trim,axis,5.777+.29*j,.504,.578,.027,.037,edge)
    for(const y of [6.27,7.28,8.105])for(let i=0;i<8;i++){
      const p=t=>point(axis+.421*Math.cos(t),y,.52+.482*Math.sin(t))
      beam(trim,p(i*Math.PI/8),p((i+1)*Math.PI/8),.016,edge,4)
    }
    for(const dx of [-.288,0,.288])bar(trim,axis+dx,7.19,.52+.482*Math.sqrt(1-(dx/.421)**2),.018,1.862,.018,iron)
    // 角の窓の横にある台と、その外側の黒い転落防止柵。
    const deckY=.879,d=3.55,l=15.09,r=18.73
    bar(coil,(l+r)/2,deckY-.347,d/2,r-l,.695,d,'#54463b')
    bar(coil,(l+r)/2,deckY-.043,d/2,r-l+.049,.093,d+.061,'#8b7260')
    W.hit(coil,(l+r)/2,d/2,r-l,d,-.2,deckY)
    for(let i=0;i<4;i++){
      const u=l+(r-l)*i/3
      bar(coil,u,deckY+.432,d-.085,.049,.938,.052,dark)
    }
    for(const h of [deckY+.48,deckY+.892])bar(coil,(l+r)/2,h,d-.081,r-l,.057,.059,frame)
    bar(frost,(l+r)/2,deckY+.089,d/2,r-l-.041,.184,d-.06,ice)
    panes(W,14.68,18.62,.423,3.244,3)
    // 道路から見た室外機の傾いた覆い、脚と吸い込み口。最下段を斜面に沿わせる。
    function plant(w,x){
      const y=w.base(coil,x,.71)
      for(const du of [-.56,.56]){
        const t=w.base(coil,x+du,.79)
        w.bar(trim,x+du,(t+y+.394)/2,.79,.074,y+.472-t,.077,'#736e68')
      }
      w.bar(coil,x,y+.945,.596,1.403,1.15,.826,'#d9d9d3')
      w.bar(coil,x,y+1.676,.533,1.41,1.035,.68,'#eeeae0')
      const p=w.point
      quad(coil,p(x-.709,y+1.203,1.18),p(x+.709,y+1.203,1.18),p(x+.709,y+2.165,.877),p(x-.709,y+2.165,.877),'#cac9c1','#f2eedf')
      w.bar(trim,x,y+2.354,.596,1.42,.616,.63,'#b8bab1')
      w.panel(trim,x-.659,x+.659,y+2.161,y+2.613,.917,'#5d6260','#838883')
      for(const dx of [-.378,0,.378])w.bar(trim,x+dx,y+2.388,.943,.034,.461,.046,white)
      w.hit(coil,x,.65,1.423,1.06,y+.32,y+2.65)
    }
    plant(W,7.68);plant(W,9.16)
    const rear=face(B[13],B[14])
    plant(rear,6.859);plant(rear,8.38)
    for(const x of [2.484,5.61]){
      const y=base(coil,x,.082)
      panel(coil,x-.37,x+.37,y+.994,y+2.28,.043,frame)
      panel(coil,x-.326,x+.326,y+1.053,y+2.225,.06,'#485766','#8095a2',96)
    }
  }
  outsideStair()

  const D=dairy.pts, farm=section('中央通り　乳製品製造実習室と車庫',...D[4],angle(D[4],D[2]),dairy.base)
  const farmTrim=group('中央通り　窓とシャッター',farm,82)
  const farmSnow=group('中央通り　実習室の屋根雪',farm,115,true)
  function workshop(){
    const pigment='#933939', plaster='#d7d4ce', cornice='#a14d44'
    const toLocal=p=>local(farm,...p)
    const outline=D.map(toLocal)
    const [a,b,c,,,f]=outline
    const height=dairy.h
    const wall=(w,y)=>{
      w.panel(farm,0,w.L,-.8,y,0,'#b1aca3',plaster)
      w.bar(farm,w.L/2,y-.092,.01,w.L,.16,.14,cornice)
      for(let j=0;j<8;j++)w.panel(farmTrim,0,w.L,.47+.795*j,.487+.795*j,.021,'#b6b3ac')
    }
    const window=(w,x,y,width,h,n)=>{
      const s=(width-.107)/n
      w.bar(farm,x,y,.086,width+.085,h+.085,.147,'#c4c0bb')
      w.panel(farm,x-width/2,x+width/2,y-h/2,y+h/2,.167,'#878580')
      for(let i=0;i<n;i++){
        const p=x-width/2+.08+i*s
        w.panel(farm,p,p+s-.05,y-h/2+.057,y+h/2-.062,.185,'#5b6972','#8d9ea5',i===1?168:95)
        w.panel(farmTrim,p,p+s-.05,y+h*.18,y+h*.223,.198,'#868889')
      }
      w.bar(farmTrim,x,y-h/2-.048,.144,width+.17,.042,.272,'#e4ded2')
    }

    // 赤い曲面の縁。頂上へ向かうにつれて勾配を緩くする。
    const arc=t=>height+1.92*(1-(2*t-1)**2)
    const at=(t,z,y)=>[f[0]+(c[0]-f[0])*t,y,z]
    const N=24, start=-.211,end=a[1]+.083
    for(let j=0;j<N;j++){
      const t=j/N,u=(j+1)/N
      const ht=arc(t),hu=arc(u)
      quad(farm,at(t,start,ht),at(t,end,ht),at(u,end,hu),at(u,start,hu),'#9d6960','#a8776f')
      for(const z of [start,end]){
        const g=z===start?t:u,h=z===start?u:t
        quad(farm,at(g,z,height-.236),at(g,z,arc(g)-.19),at(h,z,arc(h)-.19),at(h,z,height-.236),'#c3bcb7',plaster)
        const outer=z===start?z-.063:z+.063
        quad(farm,at(g,outer,arc(g)-.225),at(g,outer,arc(g)+.052),at(h,outer,arc(h)+.052),at(h,outer,arc(h)-.225),pigment,cornice)
        quad(farm,at(g,outer,arc(g)+.053),at(g,z,arc(g)+.053),at(h,z,arc(h)+.053),at(h,outer,arc(h)+.053),pigment)
      }
      // 原地図の陸屋根の内側だけに、着地時の丸屋根の高さを補う。
      for(let n=0;n<4;n++){
        const m=t+(n+.5)/(4*N)
        block(farm,at(m,0,0)[0],17.842,(c[0]-f[0])/(4*N),35.634,height-.025,arc(m))
      }
    }
    const street=face(f,a),far=face(b,c)
    for(const w of [street,far]){
      wall(w,height)
      for(let j=0;j<=6;j++){
        const x=w.L*j/6
        w.bar(farm,x,3.377,.081,.324,7.14,.208,plaster)
        if(j===6)continue
        window(w,x+w.L/12,5.262,3.014,1.47,3)
      }
    }
    // 地図の階段は道路159のまま残す。工場側のガラスと機械室の換気口。
    for(const x of [10.42,14.61,18.33]){
      window(street,x,1.758,2.856,2.464,3)
      street.bar(farmTrim,x,3.161,.286,3.155,.178,.558,'#b9b7b2')
    }
    for(const x of [7.898,9.192,10.482]){
      street.bar(farmTrim,x,2.098,.398,1.161,1.018,.565,'#b3b5b5')
      street.panel(farmTrim,x-.498,x+.498,1.744,2.485,.691,'#686566','#9a9996')
      for(let j=0;j<4;j++)street.panel(farmTrim,x-.47,x+.47,1.821+.15*j,1.848+.15*j,.704,'#595d5b')
    }
    for(const [p,q,z] of [[a,b,end],[c,f,start]]){
      const w=face(p,q)
      wall(w,height-.096)
      for(const t of [.335,.663]){
        const x=at(t,0,0)[0]
        box(farm,x,(arc(t)-.531)/2,z,.21,arc(t)+.11,.17,'#c1bdb9')
      }
    }

    function shed(part,small=false){
      let loop=part.pts.slice(0,-1).map(toLocal)
      if(small)loop=loop.reverse()
      const top=part.base+part.h-farm.base
      cap(farm,loop,top,'#a3a09a')
      for(let j=0;j<4;j++){
        if((part===garage&&j===3)||(part===store&&j===1)||(small&&j===3))continue
        const w=face(loop[j],loop[(j+1)%4]),{L,bar,panel}=w
        panel(farm,0,L,-.38,top+.092,0,'#a9a59f','#d3d1cd')
        bar(farm,L/2,top+.009,0,L+.06,.144,.16,small?pigment:'#b4b4b0')
        bar(farmTrim,.06,(top-.08)/2,.039,.115,top+.147,.13,'#9d9e9b')
        if(part===garage&&j===1){
          const x=L*.676,y=w.base(farm,x,.264)
          bar(farm,x,(top+y-.271)/2,.068,L*.544,top-y-.303,.119,'#84807a')
          panel(farm,x-1.33,x+1.33,y-.034,top-.414,.136,'#a9a8a6','#d1cdc6')
          for(let i=0;i<14;i++)panel(farmTrim,x-1.321,x+1.321,y+.138+i*.202,y+.159+i*.202,.144,'#908d88')
        }
        if(part===garage&&j===0){
          window(w,L*.5,1.72,1.8,.864,2)
          bar(farmTrim,L*.239,1.765,.05,.067,3.50,.083,'#a6a9a5')
          for(const s of [-1,1])box(farmTrim,...w.point(L*.159,1.705,.058),.052,3.986,.085,'#a5a6a3',w.r,0,s*.62)
        }
        if(small&&j===2){
          window(w,L*.574,1.55,1.23,.824,2)
          bar(farm,L-.717,1.314,.145,1.179,.626,.314,pigment)
          for(const k of [-.247,.12])bar(farmTrim,L-.717+k,1.325,.311,.134,.472,.024,'#e2dcd4')
        }
        if(small&&j===1)window(w,L*.41,1.58,1.56,.855,2)
        if(!small&&j===2)window(w,L*.59,1.693,1.435,.778,2)
        // 不均一な張り出しを付ける。冬以外は屋根の端を隠さない。
        for(let i=0,n=Math.ceil(L/1.375);i<n;i++){
          const run=L/n
          bar(farmSnow,(i+.5)*run,top+.106,.036,run+.013,.151+.078*Math.sin(1.9*i),.196,ice)
        }
      }
    }
    shed(annex,true);shed(garage);shed(store)
    const [s,t]=store.pts.slice(1,3).map(toLocal),joint=face(s,t)
    joint.panel(farm,0,joint.L,garage.base+garage.h-farm.base,store.base+store.h-farm.base+.092,0,'#b9b9b5')
  }
  workshop()

  // 道の境目と冬だけの除雪跡。雪の部分も既存の起伏から高さを決める。
  const snow=group('中央通り　広場と路肩に寄せた雪',shell,168,true)
  const apron=group('酪農学園ホール　軒先と道の雪',shell,106,true)
  const tracks=group('中央通り　車道の圧雪',shell,124,true)
  // 既存の車道と同じ奥行きの補正を轍だけに掛ける。雪山や建物とは材質を共有しない。
  const trackUV=[]
  const roadRows=512, treadRows=24, totalRows=roadRows+2*treadRows
  let trackSurface
  k.season?.(()=>{
    if(trackSurface)return
    const road=k.scene.getObjectByName(tracks.name)
    if(!road)return

    const width=256,rows=roadRows,stamp=new Uint8ClampedArray(width*totalRows*4)
    let seed=2071
    const grain=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5
    const grooves=[-2.18,-.59,.57,2.16]
    for(let j=0;j<rows;j++){
      const t=j/rows, s=t*103
      const shift=.081*Math.sin(.238*s)+.051*Math.cos(.49*s)+.017*grain()
      const fade=smooth(Math.min(1,Math.min(t,1-t)*19))
      for(let k=0;k<4;k++){
        const p=s+k*15.2
        const v=grooves[k]+shift+.038*Math.sin(.87*p)
        const r=.148+.054*Math.sin(1.17*p)+.019*Math.cos(3.86*p)+.066*grain()
        const wear=.49+.20*Math.sin(.45*p)+.17*Math.cos(.87*p)+.136*grain()
        const mid=(.5+v/6.24)*width
        for(let i=Math.ceil(mid-24);i<=mid+24;i++){
          const distance=Math.abs((i-mid)*6.24/width)
          const cut=distance+.056*grain()+.031*Math.sin(1.86*i+.75*s)
          const core=1-smooth(Math.max(0,Math.min(1,(cut-.22*r)/(.17+r))))
          const blur=1-smooth(Math.min(1,distance/.56))
          const a=(j*width+i)*4
          stamp[a]=stamp[a+1]=stamp[a+2]=255
          stamp[a+3]=255*fade*(.145*blur+wear*core)*(.87+.38*grain())
        }
      }
    }

    const ramp=x=>smooth(Math.max(0,Math.min(1,x)))
    for(let k=0;k<2;k++)for(let i=0;i<width;i++){
      const t=(i+.5)/width
      const fade=ramp((Math.min(t,1-t)-.025)*6.8)
      const wear=(k ? .67 : .84)+.18*Math.sin(25*t+k)+.11*Math.cos(52*t)+.20*grain()
      for(let j=0;j<treadRows;j++){
        const y=2*(j+.5)/treadRows-1+.037*Math.sin(39*t)+.056*grain()
        const r=Math.abs(y),edge=r+.12*grain()
        const core=1-ramp((edge-.31)/.23)
        const lip=1-ramp(Math.abs(edge-.53)/.19)
        // 背中合わせの細かな斜線。交差する跡どうしで溝の間隔と欠け方を変える。
        const cut=Math.sin(6.283185*((k?36:43)*t-.65*r+(y<0 ? .15 : 0)+.24*grain()))
        const ridge=ramp((cut+.17)*1.75)
        const glint=Math.max(ridge,.87*lip)
        const strength=core*(.22+.25*Math.abs(cut))+.23*lip
        const n=((roadRows+k*treadRows+j)*width+i)*4
        stamp[n]=55+200*glint
        stamp[n+1]=81+174*glint
        stamp[n+2]=112+143*glint
        stamp[n+3]=255*fade*wear*strength*(.84+.73*grain())*(.34+.26*ramp(.48+.48*Math.sin(16*t+2*k)+.34*Math.sin(41*t)))
      }
    }
    const map=new T.DataTexture(new Uint8Array(stamp.buffer),width,totalRows)
    map.magFilter=T.LinearFilter
    map.minFilter=T.LinearMipmapLinearFilter
    map.generateMipmaps=map.needsUpdate=true
    road.geometry.setAttribute('uv',new T.Float32BufferAttribute(trackUV,2))
    trackSurface=road.material.clone()
    Object.assign(trackSurface,{map,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
    trackSurface.addEventListener('dispose',()=>map.dispose())
    road.material=trackSurface
  })
  const road=i=>k.osm.roads[i].pts.map(p=>here(k.toXZ(...p)))
  const frac=(x)=>x-Math.floor(x)
  const random=n=>frac(Math.sin(n*12.9898+78.233)*43758.5453)
  const smooth=t=>t*t*(3-2*t)
  function ridge(g,path,density,seed,high=false){
    const sample=[]
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],n=Math.ceil(length(a,b)/(high?density:density*1.39))
      for(let j=0;j<n;j++)sample.push(a.map((v,l)=>v+(b[l]-v)*j/n))
    }
    sample.push(path.at(-1))
    const pos=[],clr=[],idx=[]
    const profile=high?[[-1,-.04],[-.69,.112],[-.43,.51],[-.17,.932],[.029,1],[.27,.85],[.61,.295],[1,-.04]]:
      [[-1,-.09],[-.53,.3],[-.139,.9],[.15,1],[.59,.38],[1,-.09]]
    const white=ink('#f1f6fb'),shadow=ink('#c1cfdb')
    // 断面は同じ向きで切る。内側が広い雪山でも隣の断面を追い越さない。
    const N=profile.length,dir=face(path[0],path.at(-1))
    for(let i=0;i<sample.length;i++){
      const [x,z,y,width]=sample[i]
      const unit=seed+i
      const w=width*(.98+.08*random(unit+88))
      const low=Math.min(1,y*4)
      const dh=y*(1+.078*Math.sin(.98*unit)+.049*Math.cos(.33*unit)+.058*(random(unit)-.5))
      for(let j=0;j<N;j++){
        const [v,rel]=profile[j], r=random(1443+unit*11+j)-.5
        const lateral=w*(v+.17*r),u=x+Math.sin(dir.r)*lateral,t=z+Math.cos(dir.r)*lateral
        const groundY=ground(g,u,t)
        const lift=j===0||j===N-1||i===0||i===sample.length-1?-.082:
          dh*(rel+r*.142)+.03*low
        const ink=white.clone().lerp(shadow,Math.min(.88,Math.max(.02,.29-.18*rel+r*.27+.092*Math.sin(unit))))
        pos.push(u,groundY+lift,t);clr.push(ink.r,ink.g,ink.b)
        if(i&&j){
          const a=i*N+j
          idx.push(a-N-1,a-N,a,a-N-1,a,a-1)
        }
      }
      if(high&&dh>.86&&i>0&&i<sample.length-1){
        // 山の中心だけに当たりを付け、端の低い雪と既存の歩道はそのまま通す。
        const y0=ground(g,x,z)
        block(g,x,z,density+.05,w*.716,y0-.118,y0+.96*dh,dir.r)
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(clr,3))
    geometry.setIndex(idx);geometry.computeVertexNormals()
    add(g,geometry,null,0)
  }

  // 95と90の横断部分には積み上げない。前が急で奥は押し崩れた雪を連ねる。
  ridge(snow,[[-109.5,-18.42,0,.9],[-106,-17.66,1.28,3.55],[-100,-18.71,1.68,4.75],
    [-94,-18.19,1.28,3.5],[-90.85,-18.55,0,.84]],.542,91,true)
  ridge(snow,[[-85.51,-17.73,0,.76],[-82.3,-17.25,1.39,3.84],[-76.2,-16.51,1.96,4.29],
    [-66,-17.76,1.46,3.87],[-55,-18.18,1.75,4.521],[-49,-17.07,1.464,4.17],
    [-41,-17.67,1.928,4.95],[-34,-16.85,1.522,3.85],[-31.6,-14.4,1.137,2.266],[-29.31,-10.76,0,.7]],.556,203,true)
  ridge(snow,[[-115.6,-40.08,0,.615],[-113.805,-41.742,.349,1.378],
    [-109.76,-41.535,.502,2.47],[-105.21,-40.493,.308,1.288],[-103.26,-40.398,0,.4]],.523,37)

  ridge(snow,[[-121.84,-41.724,0,.282],[-123.08,-42.732,.514,.989],[-124.56,-42.759,.989,1.428],
    [-126.571,-43.47,1.12,1.521],[-128.087,-44.01,.838,1.337],[-130.42,-44.607,.428,1.04],
    [-132.885,-45.042,0,.378]],.396,579)
  ridge(apron,[[-28.88,-16.9,0,.381],[-28.64,-15.01,.432,.811],[-28.56,-13.919,.436,.741],
    [-28.526,-11.711,.342,.812],[-28.31,-8.35,.377,.73],[-28.122,-6.733,.368,.719],
    [-27.879,-4.45,.217,.677],[-27.244,-2.37,0,.324]],.475,617)
  ridge(apron,[[-24.22,-16.3,0,.317],[-24.167,-13.441,.172,.412],[-23.92,-10.9,.24,.609],[-23.986,-9.716,0,.31]],.361,604)
  ridge(apron,[[-23.338,-4.48,0,.372],[-22.193,-2.602,.352,.897],
    [-21.164,-.455,.437,1.126],[-19.348,1.123,0,.485]],.315,117)
  ridge(apron,[[-16.9,2.543,0,.214],[-15.215,2.429,.439,.822],
    [-9.416,1.518,.481,.853],[-6.285,1.117,.269,.637],[-3.705,.702,0,.264]],.348,96)
  ridge(apron,[[2.115,.48,0,.174],[3.36,.578,.125,.413],[5.302,.685,.079,.353],
    [8.618,.587,.113,.428],[11.054,.456,0,.145]],.362,46)
  ridge(apron,[[13.7,.645,0,.381],[15.8,1.074,.26,.752],[21.87,2.713,.201,.718],
    [26.803,4.331,.119,.542],[28.117,4.705,0,.255]],.42,137)
  ridge(apron,[[-21.7,9.704,0,.376],[-19.27,10.278,.499,.862],[-13,10.747,.458,1.122],
    [-7.85,10.982,.475,.997],[-2.722,11.06,.313,.865],[4.155,11.304,.254,.79],[6.701,11.566,0,.399]],.39,72)
  ridge(apron,[[12.399,11.485,0,.312],[14,11.839,.173,.725],
    [19.43,11.788,.222,.745],[24.446,11.649,0,.233]],.51,310)
  const street=road(124)
  const leading=face(street[1],street[2])

  const fixtures=group('中央通り　分岐の緑の案内板と電柱',shell,172)
  const wires=group('中央通り　分岐の架線',shell,172)
  fixtures.mode=wires.mode='plain'
  wires.double=true
  wires.cast=false
  function sign(x,z,h,w){
    const board=face([x,z],[x+.18,z+1])
    const y=board.base(fixtures,0,0),top=y+h
    board.bar(fixtures,0,y+h*.5,0,.084,h+.118,.095,'#524a3c')
    board.bar(fixtures,.5*w,top-.297,.058,w,.595,.07,'#b8c1b0')
    board.panel(fixtures,.016,w-.016,top-.58,top-.014,.098,'#264c3b','#436a50')
    board.bar(fixtures,.5*w,top-.119,-.002,w-.057,.038,.072,'#717978')
    board.bar(fixtures,.5*w,top-.465,-.002,w-.057,.038,.072,'#717978')
    board.hit(fixtures,0,0,.09,.09,y-.074,top)
  }
  sign(-96.58,-45.66,2.31,1.09)
  sign(-77.47,-44.14,2.27,.986)
  sign(-54.76,-44.93,2.26,1.016)
  // 通りの反対側から西角に回る細い電線。位置とたるみは複数の写真からの推定。
  function poles(){
    const structure='#686966',steel='#515455'
    function mast(x,z,h,roadside){
      const y=ground(fixtures,x,z),top=y+h
      cyl(fixtures,x,y+h/2-.072,z,.095,.185,h+.144,structure,8)
      block(fixtures,x,z,.297,.297,y-.09,top)
      if(roadside){
        for(const a of [.395,3.17])box(fixtures,x,top-a,z,.156,.107,2.07,steel)
        for(const dz of [-.771,.771])box(fixtures,x,top-.292,z+dz,.083,.229,.081,'#c1c1ac')
      }
      return [x,top,z]
    }
    // 横木の端どうしを結び、道路の上では高さを保つ。
    function span(a,b,sag,line=true){
      for(const [drop,shift] of [[.214,-.77],[.214,.77],[3.204,.592]]){
        const at=(i,edge)=>{
          const t=i*.25
          return [a[0]+(b[0]-a[0])*t+(line?0:shift),
            a[1]+(b[1]-a[1])*t-drop-4*sag*t*(1-t)+edge*.023,
            a[2]+(b[2]-a[2])*t+(line?shift:0)]
        }
        for(let j=0;j<4;j++)quad(wires,at(j,-1),at(j+1,-1),at(j+1,1),at(j,1),'#41454c')
      }
    }
    const roadside=[mast(-123.11,-57.962,10.853,true),mast(-84.215,-56.14,10.28,true),
      mast(-54.732,-56.377,10.726,true),mast(-28.984,-56.11,10.39,true)]
    for(let j=1;j<roadside.length;j++)span(roadside[j-1],roadside[j],j===1?.846:.63)
    const north=mast(-28.793,-21.415,10.392),south=mast(-28.793,-18.915,10.331)
    const top=(north[1]+south[1])/2
    for(const [dy,width] of [[.2,2.87],[.738,2.674],[2.092,3.04],[3.263,3.215]]){
      box(fixtures,-28.817,top-dy,-20.165,.184,.11,width,steel)
    }
    for(const i of [-1,0,1]){
      const z=-20.165+i*.65
      cyl(fixtures,-28.964,top-2.68,z,.257,.241,1.027,'#53595e',8)
      cyl(fixtures,-28.964,top-2.135,z,.284,.284,.093,'#7c7d77',8)
      box(fixtures,-29.008,top-1.783,z,.111,.667,.109,'#bdbdb2')
      box(fixtures,-28.81,top-.492,z,.091,.228,.105,'#aaa994')
    }
    const last=mast(-31.055,-4.32,8.913)
    const toe=ground(fixtures,-33.09,-3.43)
    beam(fixtures,[-33.09,toe-.054,-3.43],[last[0],last[1]-.543,last[2]],.122,structure,6,.071)
    block(fixtures,-32.938,-3.493,.256,.209,toe-.054,toe+1.66)
    for(const p of [roadside.at(-1),north,south,last]){
      for(const d of [.318,3.208])box(fixtures,p[0],p[1]-d,p[2],1.831,.087,.116,steel)
    }
    span(roadside.at(-1),north,.56,false)
    span(north,south,.07,false)
    span(south,last,.263,false)
  }
  poles()
  const curb=(w,start,end,n,sign)=>{
    const path=[]
    for(let i=0;i<=n;i++){
      const u=start+(end-start)*i/n
      const h=i===0||i===n?0:.329+.239*random(i+n)
      path.push([...w.xz(u,sign*(4.583+.146*Math.cos(i*1.636))),h,.694+.174*random(n*i)])
    }
    ridge(snow,path,.91,13+n)
  }
  curb(leading,31.5,leading.L-5.85,9,-1)
  curb(leading,30.32,38.05,3,1)
  curb(face(street[2],street[3]),5.3,25.63,5,-1)
  curb(face(street[3],street[4]),1.47,21.51,6,-1)

  // 既存の地面の格子と対角線で切り、薄い層の下から地形が突き出さないようにする。
  function groundSheet(g,polygon,lift,shadeAt,uv){
    const {x0,z0,dx,dz,nx,nz}=k.terrain
    const grid=polygon.map(([x,z,u=0,v=0])=>{
      const [X,Z]=offset(g,x,z)
      return [(X-x0)/dx,(Z-z0)/dz,u,v]
    })
    k.terrainFaces(grid,nx,nz,poly=>{
      if(poly.length<3)return
      const row=poly.map(([gx,gz,u,v])=>{
        const X=x0+gx*dx,Z=z0+gz*dz,[x,z]=local(g,X,Z)
        return [[x,heightAt(X,Z)-g.base+lift,z],shadeAt(x,z,u,v),u,v]
      })
      for(let j=2;j<row.length;j++){
        const [[m,A],[n,B],[o,C]]=[row[0],row[j-1],row[j]]
        const det=(n[2]-m[2])*(o[0]-m[0])-(n[0]-m[0])*(o[2]-m[2])
        if(Math.abs(det)<.00001)continue
        if(det>0)tri(g,m,n,o,A,B,C)
        else tri(g,m,o,n,A,C,B)
        if(uv)for(const i of det>0?[0,j-1,j]:[0,j,j-1])uv.push(row[i][2],row[i][3])
      }
    })
  }
  // 車道の折れ目では両側から同じ断面を使う。左右の余白まで同じ圧雪を通す。
  const run=[leading.xz(30.056,0),street[2],street[3],face(street[3],street[4]).xz(24.195,0)]
  const lengths=run.map((p,i)=>i?length(p,run[i-1]):0)
  const total=lengths.reduce((a,b)=>a+b,0)
  let along=0,last
  for(let i=0;i<run.length;i++){
    along+=lengths[i]
    const r=angle(run[Math.max(0,i-1)],run[Math.min(i+1,run.length-1)])
    const row=[-3.12,3.12].map((d,u)=>[run[i][0]+d*Math.sin(r),run[i][1]+d*Math.cos(r),u,along/total*roadRows/totalRows])
    if(last)groundSheet(tracks,[last[0],last[1],row[1],row[0]],.024,()=>'#635f5e',trackUV)
    last=row
  }

  // ホールの角を基準にした推定位置。広場の中で両端を消し、雪山や歩道には延ばさない。
  function pressedSnow(a,b,k){
    const line=face(a,b)
    for(const side of [-1,1]){
      let prev
      for(let i=0;i<=4;i++){
        const t=i/4, bend=(k?-.18:.12)*Math.sin(Math.PI*t)
        const center=side*(k ? .71 : .79)+bend
        const row=[-1,1].map((sign,j)=>[
          ...line.xz(.27*side+t*(line.L-.13*side),center+.34*sign),
          side<0?1-t:t,(roadRows+(k+j)*treadRows)/totalRows
        ])
        if(prev)groundSheet(tracks,[prev[0],prev[1],row[1],row[0]],.024,
          ()=>shade('#f1f7ff',1.19),trackUV)
        prev=row
      }
    }
  }
  pressedSnow([-98.70,-40.98],[-96.92,-31.44],0)
  pressedSnow([-95.92,-40.40],[-100.84,-32.84],1)

  // 43〜48。夏の床は推定。実際の軒とひさしの真下だけに納め、同じ輪郭から草を除く。
  const edgeOfEaves=[front[0],front[1],front[2],[-.14,.24],[-.14,1.49],
    [doorway.L+.14,1.49],[doorway.L+.14,.44],front[5],front[6],front[7]]
  const floor=[...B.slice(17,25),...edgeOfEaves.slice().reverse()]
  k.paving?.(floor.map(p=>offset(shell,...p)))
  for(const f of T.ShapeUtils.triangulateShape(floor.map(p=>new T.Vector2(...p)),[])){
    groundSheet(porch,f.map(i=>floor[i]),.015,(x,z)=>shade('#acaaa3',.89+.08*Math.sin(.7*x+z)))
  }
  // 冬は建物寄りの踏み固めた部分だけを見せ、両端では元の雪面に近づける。
  const sillSnow=[[-16.1,2.1],[-10.4,1.62],[-5.3,1.12],[-1.1,.63],[3.22,.18],
    [8.8,.18],[12.8,.71],[16.5,1.37],[21.4,2.68],[25.5,3.78],[27.64,4.62]]
  const snowRow=([x,z])=>[[x,z,0],[x,4.8+.056*x,.5],[x,6.47+.044*x,1]]
  for(let i=1;i<sillSnow.length;i++){
    const a=snowRow(sillSnow[i-1]),b=snowRow(sillSnow[i])
    for(let j=0;j<2;j++)groundSheet(apron,[a[j],b[j],b[j+1],a[j+1]],.029,(x,z,u)=>{
      const t=Math.min(1,(x+16.1)*.22,(27.64-x)*.24)
      const worn=t*(.24+.72*Math.sin(Math.PI*u))*(.9+.18*Math.sin(x*3.6+z*.79))
      return ink('#edf4fb').clone().lerp(ink('#bbcbd8'),worn)
    })
  }

  // 近くに既存の立木がある場所は空ける。現地の樹種・本数を断定しない。
  const trunks=[]
  k.woodland?.forEachTree?.((x,z)=>{
    if(x>-705&&x<-475&&z>46&&z<216)trunks.push([x,z])
  })
  function conifers(ref,name,spots){
    let g
    const pos=[],uv=[],cols=[]
    function pt(x,y,z,u,v,tile=1){
      return [x,y,z,((tile%2)+.021+.958*u)/2,((tile>>1)+.021+.958*v)/2]
    }
    function leaf(a,b,c,paint,l0,l1,l2){
      const tone=ink(paint)
      for(const [v,l] of [[a,l0],[b,l1],[c,l2]]){
        pos.push(v[0],v[1],v[2]);uv.push(v[3],v[4]);cols.push(tone.r*l,tone.g*l,tone.b*l)
      }
    }
    for(const [x,z,height,breadth,id,wide] of spots){
      const root=offset(ref,x,z)
      if(trunks.some(a=>length(root,a)<(wide?3.16:2.16)))continue
      trunks.push(root)
      if(!g){g=group(name,ref);g.mode='plain';g.double=true}
      const y=ground(g,x,z),lean=(random(id+79)-.55)*.53
      const stem=t=>[x+t*lean,y+height*t,z+t*(.155+lean*.38)]
      const bark=['#63534a','#5c5047','#514640'][id%3]
      const size=wide?.296:.195
      beam(g,[x,y-.211,z],stem(.394),size,bark,7,.74*size)
      beam(g,stem(.394),stem(.997),.76*size,bark,6,.021)
      block(g,x,z,1.916*size,1.916*size,y-.11,y+height*.673)
      const levels=wide?7:6, arms=wide?7:5
      let prev
      for(let i=0;i<levels;i++){
        const u=i/levels,mark=wide?.235:.362,t=mark+(.989-mark)*u
        const radius=breadth*(1-.933*Math.pow(u,wide?1.98:1.81))*(i===0?.821:1)
        const color=['#56684e','#596e51','#4d654a','#5c7457'][(i+id)%4]
        // 枝元を囲む芯を細くし、広がる枝の間から幹が見えるようにする。
        const ring=[]
        for(let j=0;j<6;j++){
          const phi=j*Math.PI/3+.36*i+id*.93
          const r=radius*(.43+.144*random(119*i+j+id))
          const [x,b,z]=stem(t)
          ring.push(pt(x+r*Math.cos(phi),b+.551*(random(301*i+j)-.5),z+r*Math.sin(phi),j%2?.91:.112,i%2?.903:.133,0))
        }
        if(prev)for(let j=0;j<6;j++){
          const l=(j+1)%6
          leaf(prev[j],ring[j],prev[l],color,.46,.77,.59)
          leaf(prev[l],ring[j],ring[l],color,.59,.77,.81)
        }
        prev=ring
        for(let j=0;j<arms;j++){
          const seed=id*711+31*i+j,a=2*Math.PI*j/arms+id*.93+i*2.42+.412*random(seed)
          const c=Math.cos(a),s=Math.sin(a),len=radius*(.81+random(seed+65)*.324)
          const [u,b,v]=stem(t+.046*(random(seed+45)-.5))
          const up=.237+height*(.024+.036*random(seed+124))
          const w=len*(.307+.104*random(seed+16)),a1=random(seed+228)-.5
          const get=(t,d,y=0)=>[u+c*len*t-s*w*d,b+t*up+y+w*d*a1,v+s*len*t+c*w*d]
          if(i===0&&j%2===0)beam(g,[u,b,v],get(.795,0),wide?.077:.051,bark,4,.017)
          const l=.713+.29*random(seed+9)+.192*i/levels
          for(const side of [-1,1]){
            const lo=pt(...get(.11,0),.5,.012),hi=pt(...get(1,0),.5,.987)
            const e0=pt(...get(.119,side,-.25),.5+side*.487,.022)
            const e1=pt(...get(1.065,side,-.217),.5+side*.487,.978)
            leaf(lo,e0,e1,color,l*.54,l*.716,l*.922)
            leaf(lo,e1,hi,color,l*.54,l*.922,l*1.24)
          }
          // 横から見たときにも切れ目が残る、枝先の葉の房。
          const lo=pt(...get(.65,-.81,-.387),.04,.01,2),hi=pt(...get(.844,.634,.445),.98,.97,2)
          leaf(lo,hi,pt(...get(.686,.712,-.473),.982,.041,2),color,l*.72,l*1.15,l*.8)
          leaf(lo,pt(...get(.784,-.73,.502),.019,.966,2),hi,color,l*.72,l,l*1.15)
        }
      }
    }
    if(!g)return
    const solid=g.p.length/3,geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    geometry.computeVertexNormals()
    add(g,geometry,null)
    const coords=new Float32Array(2*solid+uv.length)
    coords.fill(.023,0,solid*2);coords.set(uv,solid*2)
    let original,prev
    k.season?.(season=>{
      const m=k.scene.getObjectByName(name)
      if(!m)return
      const attr=m.geometry.attributes.color
      if(!original){
        m.geometry.setAttribute('uv',new T.BufferAttribute(coords,2))
        original=attr.array.slice(solid*3)
      }
      const material=k.scene.getObjectByName('校舎沿いの針葉樹')?.material
      if(material?.map)m.material=material
      if(prev===season)return
      const tint=({spring:[1.24,1.35,1.021],summer:[1,1.19,.974],autumn:[1.14,1.085,.88]})[season]||[1,1,1]
      for(let j=0;j<original.length;j++)attr.array[solid*3+j]=original[j]*tint[j%3]
      attr.needsUpdate=true
      prev=season
    })
  }
  conifers(farm,'中央通り　実習室の並木',[
    [-5.758,.53,10.68,2.623,1],[-5.991,4.312,11.84,2.651,2],[-6.327,8.645,11.13,2.437,3],
    [-6.642,12.704,10.72,2.368,4],[-7.114,19.97,11.25,2.66,5],[-7.365,24.68,10.79,2.36,6],
    [-7.497,28.79,11.84,2.635,7],[-7.847,32.416,11.854,2.509,8]
  ])
  conifers(shell,'酪農学園ホール　歩道向かいの常緑樹',[
    [-18.941,12.757,12.27,3.017,21,true],[-12.82,13.017,10.16,4.415,22,true],
    [-7.429,13.992,10.554,3.95,23,true],[.80,15.786,11.61,3.71,24,true]
  ])

  // 木立の輪郭から位置を推定。既存の幹が近ければそちらを残し、中央館の上部は空ける。
  function hillside(){
    const sites=[[-19.7,18.6,13.8],[-14.9,21.2,14.5],[-8.5,23.7,15.9],[-19.3,26.5,13.9],
      [-22.9,30,12.8],[-16.3,32.4,13.5],[-23.1,37.1,14.7],[-10.2,29.8,15.4],
      [-5,19.5,14.4],[-22.4,46.8,13.6]]
    const bark=group('酪農学園ホール　坂の落葉樹の幹',shell,182)
    const tips=group('酪農学園ホール　坂の枝先と葉',shell,182)
    bark.mode=tips.mode='plain'
    bark.cast=tips.cast=false
    tips.double=true
    const twigUV=[],leafUV=[]
    const {cos,sin,PI}=Math
    // 隣の節と断面を共有し、幹の中に隠れる枝の付け根にふたを作らない。
    function limb(points,radii,n,tone,phase){
      let prev
      for(const [i,[x,y,z]] of points.entries()){
        const ring=Array.from({length:n},(_,j)=>{
          const a=phase-2*PI*j/n
          return [x+radii[i]*cos(a),y,z+radii[i]*sin(a)]
        })
        if(prev)for(let j=0;j<n;j++){
          const k=(j+1)%n
          quad(bark,prev[j],prev[k],ring[k],ring[j],tone)
        }
        prev=ring
      }
    }
    // 一つの枝先に向きの異なる房を重ね、季節に合わせて渡り廊下と同じ模様を借りる。
    function spray(p,h,angle,id){
      for(let j=0;j<4;j++){
        const a=angle+2.4*j, tile=(id+j)%4, l=h*(.19+.088*random(id*7+j))
        const spread=j===0?.18:.68, tilt=Math.sqrt(1-spread*spread)
        const dx=cos(a)*spread,dz=sin(a)*spread
        const point=(u,v)=>[p[0]+l*(v*dx-.62*u*sin(a)),p[1]+l*v*tilt,p[2]+l*(v*dz+.62*u*cos(a))]
        const shade=ink('#638250').clone().multiplyScalar(.79+.28*random(id+j))
        quad(tips,point(-1,-.021),point(1,-.021),point(1,.972),point(-1,.972),shade,shade.clone().multiplyScalar(1.4))
        for(const [u,v] of [[0,0],[1,0],[0,1],[1,0],[1,1],[0,1]]){
          twigUV.push(((tile%2)+.014+.972*u)*.5,((tile>>1)+.014+.972*v)*.5)
          leafUV.push(.013+.474*u,.513+.474*v)
        }
      }
    }
    for(const [i,[x,z,H]] of sites.entries()){
      const root=offset(shell,x,z)
      if(trunks.some(q=>length(root,q)<2.35))continue
      trunks.push(root)
      const y=ground(shell,x,z),a=i*2.417,r=.175+.126*random(i+45)
      const wood=i%2?'#61544a':'#695e58'
      const stem=[[x,y-.16,z],[x+.19*sin(a),y+.29*H,z+.17*cos(a)],
        [x+.54*sin(a),y+.58*H,z+.46*cos(a)],[x+.46*sin(a),y+.78*H,z+.72*cos(a)]]
      limb(stem,[r,.79*r,.55*r,.046],5,wood,a)
      block(bark,x,z,r*1.74,r*1.74,y-.12,y+.29*H)
      spray(stem[3],H,a,41+i)
      for(let j=0;j<6;j++){
        const angle=a+2.4*j,t=j/6
        const p=stem[1].map((v,k)=>v+(stem[2][k]-v)*t)
        const span=H*(.228+.061*random(i*12+j)),dy=H*(.247-.087*t)
        const q=[p[0]+.45*span*cos(angle+.26),p[1]+.43*dy,p[2]+.45*span*sin(angle+.26)]
        const end=[p[0]+span*cos(angle),p[1]+dy,p[2]+span*sin(angle)]
        limb([p,q,end],[r*.57,r*.29,.019],3,wood,angle)
        spray(end,H,angle,68+i*6+j)
      }
    }
    let base,season
    k.season(s=>{
      if(season===s)return
      const mesh=k.scene.getObjectByName(tips.name)
      if(!mesh)return
      const mat=k.scene.getObjectByName(s==='winter'?'冬の枝先':'校舎沿いの針葉樹')?.material
      // 材質がない単独の検査では、枝の先に四角い面を出さない。
      mesh.geometry.setDrawRange(0,mat?.map?Infinity:0)
      if(!mat?.map)return
      const geo=mesh.geometry,color=geo.attributes.color
      base??=color.array.slice()
      if(!geo.attributes.uv)geo.setAttribute('uv',new T.Float32BufferAttribute(twigUV,2))
      geo.attributes.uv.array.set(s==='winter'?twigUV:leafUV)
      geo.attributes.uv.needsUpdate=true
      const tint=s==='spring'?[2.46,2.06,1.62]:s==='autumn'?[3.8,1.04,.54]:[1,1,1]
      for(let j=0;j<base.length;j++)color.array[j]=base[j]*tint[j%3]
      color.needsUpdate=true
      mesh.material=mat
      season=s
    })
  }
  hillside()

  for(const [g,{p,clr,illum}] of sheets){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(clr,3))
    geometry.setAttribute('roomLight',new T.Uint8BufferAttribute(illum,1,true))
    geometry.computeVertexNormals()
    add(g,geometry,null,null)
  }
}
