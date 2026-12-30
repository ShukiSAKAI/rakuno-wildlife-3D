// 講堂前の銅像。石の天端を y=0、台座の正面を +z とする。寸法は m。
export default function build(k) {
  const { THREE, sites, section, block, add, heightAt, offset } = k;
  const hall = sites.find(site => site.model === 'memorialHall');
  const x = -338.7, z = 55.6, ground = heightAt(x,z);
  const bearing = (hall?.angle ?? 39.8 * Math.PI / 180) + Math.PI;
  const group = name => section(name, x, z, bearing, ground);
  const g = group('講堂前・酉蔵像'), snow = group('酉蔵像・台座の雪');
  g.mode = snow.mode = 'plain';
  snow.seasons = ['winter'];
  const H = 1.16, W = .81, D = .834;

  block(g,0,0,W,D,-.15,H+.1);

  const { sin, cos, abs, pow, PI, exp } = Math;
  const TAU = 2 * PI;
  const powS = (a,b) => Math.sign(a)*pow(abs(a),b);
  const mix = (a,b,t) => a + (b-a)*t;
  const clamp = a => Math.max(0,Math.min(1,a));
  const bump = t => exp(-t*t);
  const plus = (a,b,t=1) => [a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
  const diff = (a,b) => plus(a,b,-1);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm = a => { const n = Math.hypot(...a) || 1; return a.map(x=>x/n); };
  let seed = 14933;
  const random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296;
  const uneven = (a,b,c) => .5*sin(39*a+6*b-47*c) + .31*cos(46*b+77*c+81*a)
      + .19*sin(129*c-163*b+49*a);

  // 陰になるひだに青黒い地金を残し、凸部ほど緑青の明るい色をのせる。
  const dark = new THREE.Color('#24333f'), oxide = new THREE.Color('#729795');
  const stone = new THREE.Color('#adb4b3'), frost = new THREE.Color('#eaf4fe');
  function mesh(target) {
    const positions=[], colours=[], indices=[], metal=[];
    function pt([a,b,c],tone=1,paint=null) {
      const id=positions.length/3;
      positions.push(a,b+H,c);
      metal.push(!paint);
      if (paint) colours.push(paint.r*tone,paint.g*tone,paint.b*tone);
      else {
        const u = clamp(.4+.29*uneven(a,b,c)+.43*(random()-.5)+.074*cos(11*a+15*b+8*c));
        colours.push(tone*mix(dark.r,oxide.r,u),tone*mix(dark.g,oxide.g,u),
          tone*mix(dark.b,oxide.b,u));
      }
      return id;
    }
    const face = (a,b,c) => indices.push(a,b,c);
    function quad(a,b,c,d) {
      face(a,b,d); face(b,c,d);
    }
    function bridge(loop,next,closed=true,inside=false) {
      const n=loop.length;
      for(let j=0;j<n-(closed?0:1);j++) {
        const m=(j+1)%n;
        if(inside) quad(loop[m],loop[j],next[j],next[m]);
        else quad(loop[j],loop[m],next[m],next[j]);
      }
    }
    function finish() {
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const N=geo.attributes.normal;
      for(let i=0;i<metal.length;i++) if(metal[i]) {
        const v=N.getY(i), slope=clamp(.42+.56*v+.12*N.getX(i));
        const ambient=.57+.67*slope+.24*slope*slope;
        for(let j=0;j<3;j++) colours[3*i+j]*=ambient;
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colours,3));
      add(target,geo,null);
    }
    // 前開きのような凹形の端は、輪郭の外へはみ出さないように閉じる。
    function seal(ring,up,light) {
      const outline=ring.map(i=>new THREE.Vector2(positions[3*i],positions[3*i+2]));
      const edge=ring.map(i=>pt([positions[3*i],positions[3*i+1]-H,positions[3*i+2]],light));
      for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(outline,[])) {
        if(up) face(edge[a],edge[c],edge[b]);
        else face(edge[a],edge[b],edge[c]);
      }
    }
    return {pt,face,quad,bridge,finish,seal};
  }
  const bronze=mesh(g), ice=mesh(snow);
  const {pt,face,quad,bridge}=bronze;
  const loop = (count,fn) => Array.from({length:count},(_,j)=>fn(j*TAU/count,j));
  function cap(ring,p,front=true,tone=.58,paint=null) {
    const center=pt(p,tone,paint);
    for(let i=0;i<ring.length;i++) {
      const next=ring[(i+1)%ring.length];
      if(front) face(center,ring[i],next);
      else face(center,next,ring[i]);
    }
  }
  // 輪郭の列に沿う立体。腕や指の断面を軸に直交させる。
  function sweep(path,n,opts={}) {
    const {tone=1,rough=0,ref=[1,0,0],deform}=opts;
    let prior, X=ref;
    for(let i=0;i<path.length;i++){
      const row=path[i], [a,b,c,r,s=r,lum=1]=row;
      const Y=norm(diff(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
      const Z=norm(cross(X,Y));
      X=norm(cross(Y,Z));
      const current=loop(n,(t,j)=>{
        const grit=rough*(.65*sin(3*t+.35*i)+.31*cos(7*t+i)+.62*(random()-.5));
        let u=(r+grit)*sin(t), v=(s+grit)*cos(t);
        let p=plus(plus([a,b,c],X,u),Z,v);
        const adjust=deform?.(p,t,i,j,X,Z);
        return pt(p,tone*lum*(adjust??1));
      });
      if(prior) bridge(prior,current);
      else cap(current,row,false,.5*tone);
      prior=current;
    }
    cap(prior,path.at(-1),true,.62*tone);
  }
  // 水平断面の積み重ね。靴の甲、ズボン、襟、頭部に使う。
  function loft(path,n,opts={}) {
    const {tone=1,rough=0,exponent=1,deform,transform}=opts;
    let prior;
    for(let i=0;i<path.length;i++) {
      const [a,b,c,r,s=r,lum=1]=path[i];
      const current=loop(n,t=>{
        const grit=rough*(.47*sin(5*t+.61*i)+.32*cos(9*t-.3*i)+.72*(random()-.5));
        const u=powS(sin(t),exponent),v=powS(cos(t),exponent);
        let p=[a+(r+grit)*u,b+grit*.65,c+(s+grit)*v];
        const value=deform?.(p,t,i,u,v);
        if(transform) p=transform(p);
        return pt(p,tone*lum*(value??1));
      });
      if(prior) bridge(prior,current);
      else cap(current,transform?transform(path[0]):path[0],false,.4*tone);
      prior=current;
    }
    cap(prior,transform?transform(path.at(-1)):path.at(-1),true,tone);
  }

  // 石の角と上端を小さく面取りする。粒は各石面に直接埋め込む。
  const halfW=W*.5, halfD=D*.5;
  function rim(r,s,cut) {
    return [[r-cut,s],[r,s-cut],[r,-s+cut],[r-cut,-s],
      [-r+cut,-s],[-r,-s+cut],[-r,s-cut],[-r+cut,s]];
  }
  const outline=rim(halfW,halfD,.009), top=rim(halfW-.007,halfD-.007,.006);
  const granite=(p,y,v)=>pt([p[0],y,p[1]],v,stone);
  for(let i=0;i<8;i++) {
    const j=(i+1)%8;
    const a=outline[i],b=outline[j];
    const shade=(i===5?.86:i===7?.99:.94)*(.98+.04*random());
    quad(granite(a,-H-.19,shade*.64),granite(b,-H-.19,shade*.64),
      granite(b,-.009,shade),granite(a,-.009,shade));
    quad(granite(a,-.009,1.05),granite(b,-.009,1.05),
      granite(top[j],0,1.12),granite(top[i],0,1.12));
    if(i%2===0)continue;
    const dx=b[0]-a[0],dz=b[1]-a[1];
    const facet=(t,y,lum)=>pt([a[0]+dx*t-.0013*dz,y,a[1]+dz*t+.0013*dx],lum,stone);
    for(let j=0;j<430;j++) {
      const t=.016+random()*.968, y=-.018-1.16*random(), s=.0021+random()**2*.0045;
      const col=random()<.72?.25+.46*random():1.15+.29*random();
      face(facet(t-s,y-s*.45,col),facet(t+s,y+s*(random()-.5),col),facet(t,y+s,col));
    }
  }
  cap(top.map(p=>granite(p,0,.98)),[0,0,0],true,.97,stone);
  // 裾から少しはみ出す、角の丸い鋳物の薄い台。
  let plate;
  for(const [y,r,s,v] of [[-.012,.331,.306,.51],[.011,.344,.313,.64],
    [.083,.341,.31,.73],[.096,.334,.303,.82],[.102,.315,.285,.89]]) {
    const edge=loop(48,t=>{
      const k=1/pow(pow(abs(sin(t)),16)+pow(abs(cos(t)),16),1/16);
      const grit=.003*sin(8*t)+.0029*cos(17*t+y*36);
      return pt([(r+grit)*k*sin(t),y+grit,(s+grit)*k*cos(t)],v);
    });
    if(plate) bridge(plate,edge);
    else cap(edge,[0,y,0],false,.51);
    plate=edge;
  }
  cap(plate,[0,.102,0],true,.86);

  // 正面から見て左側が前に出した右足。靴底と甲を分け、足首の外に布がたまる。
  for(const s of [-1,1]) {
    const X=s<0?-.164:.09, Z=s<0?.046:-.109, angle=s<0?-.24:.28;
    const foot=([a,b,c])=>[X+a*cos(angle)+c*sin(angle),b,Z-a*sin(angle)+c*cos(angle)];
    loft([[0,.088,.049,.077,.139,.39],[0,.105,.049,.085,.151,.55],
      [0,.126,.05,.084,.152,.64],[0,.133,.05,.083,.149,.45],
      [0,.144,.047,.082,.145,.82],[0,.162,.034,.078,.128],
      [0,.178,.011,.075,.104],[0,.207,-.012,.062,.061],
      [0,.228,-.011,.059,.057]],16,{transform:foot,exponent:.76,rough:.003,tone:.73});
    const leg=[
      [X,.153,Z-.011,.081,.085,.51],[X,.17,Z-.01,.091,.093,.72],
      [X+.003,.193,Z-.01,.09,.092,.7],[X+.007,.217,Z-.01,.083,.085,.93],
      [X+.003,.239,Z-.016,.089,.094,.9],[X+.002,.257,Z-.019,.086,.091,.78],
      [X+.011,.292,Z-.015,.086,.094],[X+.02,.344,Z-.015,.09,.099],
      [X+.036,.415,Z-.014,.088,.092],[X+.052,.478,Z-.006,.088,.097],
      [X+.069,.558,Z+.003,.1,.11],[X+.083,.62,Z+.011,.103,.111],
      [X+.08,.668,Z+.009,.083,.082,.64],[X+.077,.7,Z+.007,.065,.067,.48]];
    loft(leg,18,{rough:.005,exponent:.87,tone:.87,deform(p,t,i,u,v) {
      const bunch=bump((i-3)/2.4);
      p[1]+=.012*bunch*sin(2*t+i*.79);
      p[2]+=.012*bump((u+.07)/.26)*v;
      p[0]+=.006*cos(t*6+i*.26)*u;
      return (.86+.12*cos(6*t+i*.26))*(1-.43*clamp((p[1]-.37)/.1));
    }});
  }

  // 外套。裾から肩まで、胴の中心、幅、厚さ、前の合わせ、傾き、ひねりを別々に決める。
  // 右肩を前に、左肩を後ろに引き、前の合わせは身体の左寄りに回り込む。
  const coat=[
    // y      x     z       rx    rz    前中心 半開幅 傾き ひねり
    [.469,.013,-.033,.302,.244,.103,.049,.123,.082],
    [.483,.014,-.033,.309,.248,.103,.049,.123,.082],
    [.521,.018,-.034,.306,.247,.108,.048,.122,.088],
    [.608,.029,-.036,.296,.245,.122,.043,.113,.095],
    [.704,.043,-.036,.288,.235,.137,.038,.102,.108],
    [.795,.056,-.035,.276,.225,.151,.032,.093,.125],
    [.893,.068,-.036,.265,.213,.164,.028,.083,.146],
    [.981,.08,-.037,.258,.204,.176,.024,.072,.161],
    [1.061,.095,-.038,.246,.195,.19,.022,.061,.18],
    [1.126,.109,-.039,.237,.185,.199,.019,.056,.201],
    [1.173,.116,-.041,.231,.18,.206,.016,.051,.228],
    [1.222,.122,-.042,.227,.176,.213,.015,.069,.264],
    [1.271,.129,-.043,.227,.176,.222,.014,.089,.282],
    [1.319,.136,-.043,.232,.181,.229,.014,.125,.302],
    [1.371,.142,-.045,.237,.187,.235,.015,.157,.337],
    [1.414,.149,-.047,.241,.187,.239,.016,.21,.37],
    [1.456,.152,-.051,.241,.183,.242,.017,.269,.404],
    [1.504,.157,-.054,.239,.169,.243,.018,.32,.428],
    [1.537,.16,-.056,.225,.151,.243,.017,.365,.452],
    [1.561,.162,-.059,.209,.135,.242,.017,.374,.457],
    [1.585,.166,-.06,.169,.118,.235,.014,.368,.458],
    [1.611,.178,-.06,.13,.103,.223,.011,.354,.421],
    [1.635,.189,-.059,.102,.096,.216,.009,.317,.365],
  ];
  function tailor(row,a,fold=1) {
    const [y,cx,cz,rx,rz,,,slope,twist]=row;
    const v=clamp((y-.469)/1.12);
    const pleat=(.7*sin(10*a+v*2)+.35*sin(17*a-v*5)+.26*cos(24*a+v*2))*(1-.61*v);
    const tuck=bump((v-.73)/.2)*sin(8*a+16*v);
    const rr=.014*pleat+.008*tuck;
    const dx=(rx+rr*fold)*sin(a);
    const z=cz+(rz+rr*fold)*cos(a)-twist*dx;
    const sag=.02*sin(3*a-.6)*(1-v)**3+.008*cos(7*a+.1)*(1-v)**2;
    return [cx+dx,y-slope*dx+sag,z];
  }
  const seam=(row,side)=>Math.asin((row[5]+side*row[6]-row[1])/row[3]);
  let last;
  const folds=coat.flatMap((row,i)=>i>=2&&i<17
      ?[row,row.map((v,j)=>mix(v,coat[i+1][j],.5))]:[row]);
  for(let i=0;i<folds.length;i++) {
    const row=folds[i], n=46, from=seam(row,1), to=TAU+seam(row,-1);
    let a,b;
    const outside=[];
    for(let j=0;j<=n;j++){
      const f=j/n, t=mix(from,to,f);
      const p=tailor(row,t);
      const rough=.007*uneven(...p)+.011*(random()-.5);
      const d=Math.min(j,n-j);
      p[0]+=rough*sin(t); p[1]+=.006*(random()-.5); p[2]+=rough*cos(t);
      if(i===folds.length-1) p[1]=row[0]-row[7]*(p[0]-row[1]);
      if(d<1) p[2]+=.01;
      const fold=.074*cos(13*t+.047*i)+.105*sin(22*t-.056*i)+.088*sin(7*t+.032*i);
      const ao=(i===0?.51:i===1?.83:1)*(d===0?.94:1)*(1-.3*bump((t-1.84)/.33)*bump((row[0]-1.25)/.21));
      outside.push(pt(p,ao*(.98+fold)));
      if(!j)b=p;
      if(j===n)a=p;
    }
    const inside=[];

    for(const [t,d,light] of [[0,.019,.58],[.023,.045,.24],[.09,.082,.24],
      [.43,.088,.35],[.63,.089,.28],[.9,.079,.22],[.98,.045,.29],[1,.017,.62]]) {
      const p=[mix(a[0],b[0],t)-d*.26,mix(a[1],b[1],t)+.002,mix(a[2],b[2],t)-d];
      if(i===folds.length-1) p[1]=row[0]-row[7]*(p[0]-row[1]);
      inside.push(pt(p,light));
    }
    const shell=outside.concat(inside);
    if(last)bridge(last,shell);
    else bronze.seal(shell,false,.25);
    last=shell;
  }
  bronze.seal(last,true,.69);

  // 裾の二端から続く見返し。襟の切れ込みは一枚の稜線で表す。
  for(const s of [-1,1]) {
    let previous;
    for(const [i,span,thick] of [[11,.045,.007],[12,.074,.019],[13,.115,.025],
      [14,.165,.033],[15,.25,.039],[16,.353,.043],[17,.443,.049],
      [18,.315,.04],[19,.552,.044],[20,.613,.046],[21,.64,.042],[22,.634,.024]]) {
      const row=coat[i];
      const across=[];
      for(const [frac,height,light] of [[0,-.005,.42],[.035,.76,.85],[.18,1.12,1.07],
        [.57,.94,1.03],[.93,.64,1.13],[1,.49,.91],[1.02,-.48,.38]]) {
        const t=seam(row,s)+s*span*frac;
        const p=tailor(row,t);
        p[0]+=thick*height*(.27+sin(t)*.35);
        p[2]+=thick*height;
        p[1]+=.017*frac*bump((i-17)/2.5);
        across.push(pt(p,light));
      }
      if(previous)bridge(previous,across,false,s<0);
      previous=across;
    }
  }
  // 襟腰と首筋。頭部との境目で帯を一度折り返す。
  loft([[.18,1.57,-.058,.113,.093,.62],[.184,1.6,-.06,.123,.107,.92],
    [.186,1.622,-.061,.119,.106,.68],[.19,1.632,-.062,.126,.111,1.07],
    [.193,1.669,-.064,.112,.102,.96],[.194,1.68,-.065,.099,.095,.49]],
    24,{rough:.003,deform(p,t,i,u,v){p[1]-=.025*u+.017*v**3;return .85+.13*cos(4*t);}});
  loft([[.19,1.608,-.048,.077,.084,.56],[.195,1.664,-.052,.075,.086,.64],
    [.199,1.698,-.053,.069,.079,.85],[.205,1.746,-.059,.062,.075,.77]],20,
    {rough:.002,deform(p,t,i,u,v){p[0]+=.004*v;p[2]+=.006*cos(6*t+.46*i);}});
  sweep([[.226,1.487,.044,.013,.01],[.221,1.555,.054,.016,.013],
    [.211,1.592,.053,.022,.017],[.21,1.618,.053,.014,.012]],9,{tone:.78});

  // ポケットの口をひだに沿わせる。両側とも背中側へ斜めに上がる。
  for(const side of [-1,1]) {
    let prior;
    for(let j=0;j<=8;j++) {
      const t=side*(.71+.064*j);
      const start=tailor(coat[7],t),end=tailor(coat[9],t);
      const p=start.map((a,i)=>mix(a,end[i],.27+.061*j));
      const band=[];
      const amplitude=j===0||j===8?.45:1;
      for(const [rise,depth,bend] of [[-.017,-.008,.6],[-.009,.011,.58],
         [.003,.013,.98],[.014,.009,.93],[.021,-.008,.91]]) {
        band.push(pt([p[0]+depth*sin(t),p[1]+rise*amplitude,p[2]+depth*cos(t)],bend));
      }
      if(prior)bridge(prior,band,false,side>0);
      prior=band;
    }
  }

  // 袖口へ向かって細くなる右袖。上げた腕の下側だけ布の重さで下がる。
  const rightSleeve=[
    [.059,1.558,-.028,.06,.071,.66],[.025,1.568,.008,.094,.102],
    [-.012,1.581,.043,.105,.112],[-.028,1.586,.084,.103,.108],
    [-.045,1.588,.119,.097,.105],[-.051,1.587,.148,.102,.112,.91],
    [-.058,1.593,.171,.097,.101,.85],[-.064,1.596,.214,.093,.096],
    [-.074,1.598,.262,.087,.089],[-.082,1.603,.303,.086,.091],
    [-.087,1.611,.323,.091,.097,.89],[-.092,1.616,.349,.088,.088,.85],
    [-.098,1.626,.372,.089,.093],[-.105,1.632,.402,.082,.088],
    [-.114,1.646,.443,.082,.082],[-.12,1.655,.47,.077,.079],
    [-.126,1.664,.493,.082,.084,.93],[-.131,1.673,.522,.076,.081],
    [-.138,1.688,.558,.073,.081],[-.142,1.699,.582,.075,.08],
    [-.145,1.704,.598,.074,.079,.92],[-.144,1.71,.604,.067,.072,.66]];
  sweep(rightSleeve,18,{rough:.0034,deform(p,t,i) {
    const hem=clamp((i-16)/3),wrinkle=sin(3*t+.91*i);
    const sag=clamp(cos(t));
    p[1]+=.012*sin(i*PI/26)-.021*sag**2*clamp((i-2)/9);
    p[2]+=(.006*wrinkle+.004*sin(5*t+.31*i))*(1-hem)+.007*hem*cos(t);
    return .98+.082*wrinkle+.112*sin(7*t+.4*i);
  }});
  sweep([[-.146,1.703,.58,.055,.061],[-.145,1.716,.608,.055,.058,.59],
    [-.145,1.72,.618,.049,.052]],14,{tone:.71,rough:.001});

  // 人差し指は手首の先から前へ伸びる。手のひらをやや内側にひねり、親指は中指に添える。
  sweep([[-.144,1.716,.585,.04,.043,.65],[-.145,1.744,.612,.039,.039,.72],
    [-.146,1.758,.637,.042,.042],[-.149,1.773,.657,.049,.045],
    [-.15,1.784,.682,.05,.043],[-.15,1.797,.702,.044,.036],
    [-.15,1.804,.715,.039,.029],[-.15,1.808,.725,.033,.017]],
    14,{tone:1.06,rough:.0019,deform(p){p[1]+=(p[0]+.15)*.24;}});
  sweep([[-.134,1.801,.675,.017,.02],[-.132,1.818,.699,.017,.018],
    [-.13,1.83,.712,.015,.016],[-.131,1.839,.737,.0135,.014],
    [-.132,1.843,.749,.0145,.0145],[-.134,1.847,.764,.013,.013],
    [-.136,1.85,.777,.0128,.012],[-.137,1.852,.783,.01,.01],
    [-.138,1.854,.788,.006,.006],[-.138,1.855,.79,.002,.002]],
    10,{rough:.0007,tone:1.16});
  for(let f=0;f<3;f++) {
    const a=-.15-.018*f,b=1.797-.008*f,c=.71-f*.011;
    sweep([[a,b,c-.032,.013],[a,b+.009,c-.003,.014],[a,b+.007,c+.009,.014],
       [a,b-.005,c+.023,.013],[a+.001,b-.018,c+.024,.012],
       [a+.004,b-.029,c+.014,.011],[a+.006,b-.035,c+.002,.01],
       [a+.007,b-.03,c-.008,.008]],8,{rough:.0007,tone:1.03-f*.081});
  }
  sweep([[-.121,1.758,.64,.013,.014],[-.109,1.77,.662,.019,.019],
    [-.102,1.78,.684,.017,.017],[-.105,1.788,.703,.014,.015],
    [-.113,1.79,.718,.013,.014],[-.13,1.783,.727,.012,.013],
    [-.14,1.775,.725,.009,.009]],9,{ref:[0,1,0],rough:.0007,tone:1.04});

  // 左袖の脇を開け、肘から先を腰の後ろに回す。
  const leftSleeve=[
    [.253,1.495,-.112,.073,.07],[.292,1.468,-.126,.091,.094],
    [.319,1.437,-.136,.099,.102],[.334,1.407,-.148,.097,.099],
    [.342,1.363,-.164,.088,.095],[.347,1.326,-.181,.084,.093],
    [.348,1.29,-.197,.086,.099],[.347,1.267,-.218,.084,.087,.77],
    [.349,1.245,-.234,.093,.097],[.348,1.223,-.248,.09,.095,.92],
    [.343,1.193,-.257,.087,.093],[.334,1.164,-.266,.088,.091],
    [.316,1.14,-.273,.09,.09],[.292,1.116,-.28,.087,.084],
    [.265,1.097,-.286,.081,.082],[.242,1.082,-.29,.084,.085,.91],
    [.214,1.059,-.292,.08,.081],[.185,1.042,-.291,.077,.082],
    [.154,1.024,-.288,.075,.08],[.126,1.005,-.285,.073,.076],
    [.104,.992,-.282,.075,.081],[.085,.981,-.279,.076,.082,.89],
    [.078,.979,-.277,.069,.074,.56]];
  sweep(leftSleeve,17,{ref:[0,0,-1],rough:.004,deform(p,t,i) {
    const fold=sin(t*3+.83*i);
    p[1]+=.012*fold*bump((i-8)/5);
    p[0]+=.008*cos(t*4+.8*i)*bump((i-13)/5);
    return .89+.13*fold+.086*cos(6*t+.24*i);
  }});
  sweep([[.103,.992,-.278,.054,.06,.46],[.079,.978,-.283,.052,.058,.72],
    [.065,.973,-.283,.048,.052,.82]],12,{ref:[0,0,1],rough:.0013});
  sweep([[.096,.983,-.276,.039,.044,.52],[.055,.966,-.283,.044,.043],
    [.028,.959,-.28,.047,.04],[.005,.953,-.275,.048,.037],
    [-.014,.949,-.263,.047,.033],[-.038,.947,-.251,.034,.026]],
    12,{ref:[0,1,0],rough:.002,tone:.91});
  for(let i=0;i<4;i++){
    const b=.979-.019*i,c=-.256+.002*i;
    sweep([[.004,b,c-.018,.012],[-.023,b,c-.022,.013],[-.042,b,c-.016,.013],
      [-.055,b-.003,c-.003,.012],[-.053,b-.002,c+.013,.011],
      [-.036,b-.005,c+.023,.01]],7,{ref:[0,1,0],rough:.001,tone:.93-.04*i});
  }
  sweep([[.038,.933,-.273,.016],[.016,.921,-.283,.019],
    [-.003,.916,-.286,.017],[-.019,.914,-.277,.014],[-.034,.923,-.263,.011]],
    8,{ref:[0,1,0],rough:.001,tone:.93});

  // 右へ向けた顔。顎先から頭頂までの左右幅、後頭部、顔面、鼻梁の高さ。
  const headRows=[
    [1.665,.019,-.059,.088,0],[1.67,.035,-.035,.099,0],
    [1.678,.047,.001,.104,0],[1.687,.057,.019,.104,0],
    [1.695,.064,.043,.098,0],[1.701,.067,.055,.093,0],
    [1.707,.069,.062,.096,0],[1.712,.07,.067,.098,0],
    [1.717,.071,.074,.095,0],[1.722,.071,.077,.099,0],
    [1.728,.072,.081,.096,0],[1.735,.073,.084,.093,.002],
    [1.742,.075,.089,.091,.01],[1.748,.076,.09,.089,.026],
    [1.754,.077,.093,.089,.034],[1.761,.078,.094,.089,.032],
    [1.771,.08,.097,.09,.025],[1.781,.08,.099,.09,.019],
    [1.785,.08,.099,.09,.016],[1.789,.08,.1,.09,.014],
    [1.792,.08,.1,.09,.012],[1.799,.079,.101,.091,.008],
    [1.807,.079,.102,.094,.006],[1.817,.08,.104,.094,.004],
    [1.828,.082,.105,.091,0],[1.841,.083,.104,.088,0],
    [1.854,.082,.101,.083,0],[1.867,.078,.094,.075,0],
    [1.88,.073,.085,.066,0],[1.891,.064,.073,.055,0],
    [1.901,.053,.064,.043,0],[1.908,.036,.046,.028,0],
    [1.912,.021,.029,.011,0],[1.913,.008,.017,-.003,0]];
  const head=([a,b,c])=>[.214+.953*a-.387*c+.064*(b-1.78),
    b,-.059+.366*a+1.018*c-.159*(b-1.78)];
  const patch=(x,y,cx,cy,sx,sy)=>bump((x-cx)/sx)*bump((y-cy)/sy);
  function profile(a,b,front,nose) {
    const x=abs(a), u=a<0?1:-1;
    const cheek=patch(x,b,.045,1.763,.022,.024);
    const temple=patch(x,b,.067,1.8,.014,.024);
    const orbit=patch(x,b,.034,1.79,.022,.014);
    const lid=patch(x,b,.033,1.791,.017,.0028);
    const eye=patch(x,b-.001*bump((x-.033)/.011),.033,1.787,.019,.0034);
    const brow=patch(x,b,.032,1.807,.027,.009);
    const bag=patch(x,b,.037,1.776,.02,.005);
    const ala=patch(x,b,.014,1.747,.008,.007);
    const smile=patch(x,b,.026-(b-1.73)*.45,1.73,.0045,.021);
    const furrow=patch(x,b,.008,1.821,.003,.011);
    const philtrum=patch(x,b,.006,1.73,.003,.01);
    const lip=patch(x,b,.01,1.716,.023,.004);
    const mouth=bump((b-1.718+.005*(x/.034)**2)/.0026)*bump((x/.031)**4);
    const nostril=patch(x,b,.009,1.744,.005,.004);
    const shape=clamp(1-(a/.083)**4);
    const z=front+shape*(.011*cheek-.007*temple-.016*orbit+.003*lid-.002*eye+.013*brow+.004*bag
      +.012*ala-.0035*smile-.002*furrow+.002*philtrum+.003*lip-.004*mouth-.004*nostril)
      +nose*bump(a/(.009+.005*bump((b-1.754)/.011)))+.0013*u*cheek;
    const value=1.03+.2*cheek-.14*temple-.67*orbit+.17*lid-.35*eye+.26*brow-.24*bag
      -.19*smile-.19*furrow-.55*mouth-.57*nostril-.21*patch(x,b,.015,1.699,.025,.004);
    return [z,value];
  }
  let lastHead;
  for(let i=0;i<headRows.length;i++) {
    const [b,r,back,front,nose]=headRows[i];
    const ring=loop(48,theta=>{
      const t=theta-.475*sin(theta),u=sin(t),v=cos(t);
      const a=r*u, depth=(front+back)/2;
      const base=(front-back)/2+depth*powS(v,v>0?.69:1.02);
      let [c,value]=v>0?profile(a,b,base,nose):[base,.81];
      // つむじから襟足に落ちる溝と、左右で違う生え際。
      const hair=clamp((b-1.862+.092*(1-v)-a*.21+.01*sin(4*t))/.018)*clamp((1.914-b)/.018);
      const wave=sin(12*t-29*b+2*sin(2*t+12*b));
      const ridge=hair*(.0036*wave+.002*sin(21*t+17*b)+.0023);
      const grit=.0018*(random()-.5)*(1+.87*hair);
      value*=1+hair*(.15*wave-.17);
      const p=head([a+(ridge+grit)*u,b+grit+.002*hair*wave,c+(ridge+grit)*v]);
      return pt(p,value);
    });
    if(lastHead)bridge(lastHead,ring);
    else cap(ring,head([0,b,.074]),false,.6);
    lastHead=ring;
  }
  cap(lastHead,head([0,1.914,-.01]),true,.91);

  // 目の縁や唇には地金と同じ色を使い、奥まった溝と稜線の明暗を分ける。
  function stroke(coords,tone,width,n=6) {
    sweep(coords.map(([a,b,c,s=1])=>[...head([a,b,c]),width*s]),
      n,{tone,ref:[0,1,0],rough:.00024});
  }
  for(const sign of [-1,1]) {
    const s=sign;

    stroke([[s*.005,1.743,.103,.2],[s*.012,1.744,.104],[s*.016,1.747,.102,.37]],.25,.0025);
    // 耳のつけ根、耳輪、くぼみ。
    loft([[s*.077,1.71,.004,.005,.006],[s*.08,1.717,.003,.009,.01],
      [s*.081,1.729,.001,.012,.013],[s*.082,1.742,-.001,.013,.017],
      [s*.082,1.758,-.004,.014,.019],[s*.081,1.774,-.006,.013,.016],
      [s*.079,1.781,-.005,.007,.011]],10,{rough:.001,tone:.7,transform:head});
    const rim=[[.087,1.719,.009],[.092,1.725,-.003],[.094,1.742,-.015],
      [.095,1.762,-.02],[.093,1.774,-.015],[.091,1.778,-.004],
      [.09,1.772,.007],[.088,1.761,.012]];
    sweep(rim.map(([a,b,c])=>[...head([a*s,b,c]),.0045]),7,{ref:[s,0,0],tone:.98,rough:.0004});
    sweep([[.094,1.736,.001],[.095,1.745,-.006],[.096,1.757,-.006],
      [.095,1.764,.001]].map(([a,b,c])=>[...head([a*s,b,c]),.003]),6,{ref:[s,0,0],tone:1.07});
  }
  stroke([[-.034,1.711,.086,.3],[-.024,1.716,.094],[-.012,1.719,.099],
    [0,1.718,.099],[.012,1.719,.099],[.023,1.716,.094],[.033,1.712,.086,.3]],.2,.0025);
  stroke([[-.026,1.712,.092,.2],[-.014,1.712,.098],[0,1.712,.1],
    [.013,1.712,.098],[.025,1.712,.092,.22]],1.05,.0026);
  // 額の上に残る、後ろになでつけた小さな髪の束。
  for(let j=0;j<4;j++) {
    const a=-.031+.014*j;
    const locks=[[a,1.881,.061,.005],[a+.003,1.902,.043,.012],
      [a+.01,1.917,.025,.014],[a+.019,1.921,.003,.014],
      [a+.021,1.918,-.022,.011],[a+.023,1.902,-.045,.006]];
    sweep(locks.map(row=>[...head(row),row[3],.67*row[3]]),7,{tone:1-.075*j,rough:.001});
  }
  bronze.finish();

  // 台座の上の雪。前縁を越えてふくらみ、両脇と踵の後ろは風で地金がのぞく。
  const drift = (a,b)=>.68*sin(19*a-8*b)+.26*cos(42*b+11*a)+.2*sin(53*a+37*b);
  const smooth = t=>{const x=clamp(t);return x*x*(3-2*x);};
  let prev;
  const cells=30;
  for(let i=0;i<=cells;i++) {
    const row=[];
    for(let j=0;j<=cells;j++) {
      const u=2*j/cells-1,v=1-2*i/cells;
      const a=u*(halfW-.007),c=v*(halfD-.007);
      const grain=drift(a,c),edge=Math.max(abs(u),abs(v));
      const base=.024*smooth((1-edge)/.17);
      const front=patch(a,c,-.023,.325,.225,.13);
      const heel=patch(a,c,.087,-.24,.143,.14);
      const toe=patch(a,c,.173,.314,.099,.074);
      const crest=Math.max(abs(a)/.346,abs(c)/.32);
      const layer=smooth((.979-crest+.015*grain+.222*front)/.108);
      const y=base-.003+.014*grain*(1-edge*.72)+(.127+.022*front-.076*heel-.087*toe)*layer
        +.047*front*smooth((1-edge)/.17)+.004*(random()-.5);
      row.push(ice.pt([a,y,c],.965+.036*grain-.125*heel,frost));
    }
    if(prev)ice.bridge(prev,row,false);
    prev=row;
  }
  // 足元の吹きだまり。外周は地形に沿わせ、四隅の外へゆるく下げる。
  prev=null;
  for(const t of [0,.23,.5,.74,.88,1]) {
    const edge=loop(36,a=>{
      const sx=powS(sin(a),.42),sz=powS(cos(a),.42);
      const extent=.03*sin(7*a)+.04*cos(3*a+.5);
      const u=sx*mix(.786+extent,.346,t),v=sz*mix(.755+extent,.369,t);
      const h=heightAt(...offset(g,u,v))-ground-H;
      const height=.027+.11*bump((u+.06)/.246)*clamp(v*3)+.032*drift(u,v);
      return ice.pt([u,h+height*smooth(t)-.052*(1-t)**2,.999*v],
        .94+.048*drift(u,v)-.18*t**4,frost);
    });
    if(prev)ice.bridge(prev,edge);
    prev=edge;
  }
  ice.finish();
}
