// 正面に向かって左が +u、手前が -v。講堂の既存の配置と地盤を使う。
export default function build(k) {
  const { THREE, sites, section, offset, heightAt, box, cyl, beam, add } = k;
  const site = sites.find(s => s.model === 'memorialHall');
  if (!site) throw new Error('講堂の配置が見つかりません');
  const layer = suffix => section('黒澤記念講堂' + suffix, site.x, site.z, site.angle, site.base);
  const body = layer('・建物');
  const steel = layer('・外装');
  const snow = layer('・積雪');
  steel.mode = snow.mode = 'plain';
  snow.seasons = ['winter'];
  const ground = (u,v) => heightAt(...offset(body,u,v)) - site.base;

  // 軒下まで雪が載らないように、細い部材は通常の塗装、屋上とガラスは本編の材質。
  const dark = '#5b6270', edge = '#6d7584', shadow = '#424957', slate = '#8694a9';
  const frost = '#f6fbff', snowSide = '#e2effc';
  const colors = new Map();
  function ink(hex) {
    if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex).toArray());
    return colors.get(hex);
  }
  // 外向きの面をまとめる。円筒のれんがも一つずつ独立した物体にはしない。
  function mesh(group, light = 0) {
    const xyz = [], rgb = [];
    function tri(a,b,c,t) {
      const col = Array.isArray(t) ? t : ink(t);
      xyz.push(...a,...b,...c);
      rgb.push(...col,...col,...col);
    }
    function quad(a,b,c,d,t) {
      tri(a,b,c,t); tri(a,c,d,t);
    }
    function put() {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
      geo.computeVertexNormals();
      add(group,geo,null,light);
    }
    return { tri, quad, put };
  }
  const lift = (ring,y) => ring.map(([x,z]) => [x,y,z]);
  const rect = (x,z,w,d) => [[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
  function course(m,low,high,t) {
    for (let i=0; i<low.length; i++) {
      const j=(i+1)%low.length;
      m.quad(low[i],high[i],high[j],low[j],Array.isArray(t) ? t[i%t.length] : t);
    }
  }
  function cap(m,ring,center,t) {
    for (let i=0; i<ring.length; i++) m.tri(center,ring[(i+1)%ring.length],ring[i],t);
  }

  // 後ろの半円形の壁と段屋根は本編の平面形状に沿わせる。
  const hall = [[-9.95,-14.19],[10.405,-14.19],[10.42,15.25],[8.79,17.99],
    [6.67,20.07],[5.13,20.86],[2.3,21.95],[.69,22.22],[-1.57,21.74],
    [-3.46,21.13],[-5.18,20.06],[-6.76,18.68],[-8.42,16.73],[-9.92,14.09]];
  const main = mesh(body);
  course(main,lift(hall,-1.2),lift(hall,.66),'#978d84');
  course(main,lift(hall,.66),lift(hall,6.77),'#99777a');
  course(main,lift(hall,6.77),lift(hall,7.02),edge);
  cap(main,lift(hall,7.02),[.4,7.02,0],'#5c6570');
  const lower = lift(rect(.47,0,16.65,28.58),6.69);
  const shoulder = lift(rect(.47,0,16.18,28.39),7.78);
  const upper = lift(rect(.47,0,12.96,26.34),9.11);
  course(main,lower,shoulder,'#455161');
  course(main,shoulder,upper,'#667483');
  cap(main,upper,[.47,9.11,0],'#717f8a');
  main.put();
  for (const s of [-1,1]) {
    const u = s<0 ? -9.96 : 10.44;
    for (let i=0; i<6; i++) {
      const v = -10.6 + i*4.36;
      box(steel,u+s*.064,3.38,v,.16,6.7,.38,'#876a6e');
      box(steel,u+s*.031,4.12,v+1.76,.099,3.78,.93,dark);
      box(body,u+s*.09,4.12,v+1.76,.036,3.56,.77,'#516573',0,0,0,i===3 ? 163 : 88);
      box(steel,u+s*.111,4.55,v+1.76,.055,.059,.81,edge);
    }
    box(steel,u+s*.08,6.94,.38,.32,.23,29.68,edge);
  }

  // れんがの段を半枚ずつずらす。隠れる背面は抜き、地際は少し暗めにする。
  const brick = mesh(steel);
  const palette = ['#9e7779','#a68483','#a07d80','#a58583','#96767e','#a77f80',
    '#90737a','#98797a','#a38084','#a77777','#a08080','#ab857f'].map(ink);
  function drum(u,v,side) {
    const r=2.28, n=48, step=2*Math.PI/n, dy=9.2/81;
    cyl(steel,u,4.1,v,r-.026,r-.026,10.2,'#706064',n);
    for (let row=0; row<81; row++) {
      const y0=row*dy+.005, y1=(row+1)*dy-.006;
      for (let j=0; j<n; j++) {
        const t=(j+.5*(row%2))*step;
        const a=t+.003, b=t+step-.003;
        const x0=u+r*Math.sin(a), x1=u+r*Math.sin(b);
        const z0=v-r*Math.cos(a), z1=v-r*Math.cos(b);
        if (y1<6.77 && Math.min(z0,z1)>-14.18 && Math.min(x0,x1)>-9.91 && Math.max(x0,x1)<10.39) continue;
        const noise = Math.sin(46.19*j+row*82.31+side*8.19)*9132.637;
        const ix = Math.floor((noise-Math.floor(noise))*palette.length);
        // 上は空の光を受け、植え込みに近い側は控えめな陰になる。
        const sky = .82+.243*y0/9.2, round = .86+.14*Math.cos(t+side*.27);
        const hue = palette[ix].map(v => v*sky*round);
        brick.quad([x0,y0,z0],[x0,y1,z0],[x1,y1,z1],[x1,y0,z1],hue);
      }
    }
    cyl(steel,u,9.211,v,r+.035,r+.035,.078,dark,n);
    cyl(snow,u,9.283,v,r-.105,r-.022,.078,frost,n);
    // 小窓には、青灰色のすりガラスと交差する細い桟。
    const x = u+side*.06, z = v-r, y=5.89;
    box(steel,x,y,z,.54,1.42,.14,'#534456');
    box(steel,x,y,z-.076,.465,1.33,.052,dark);
    box(body,x,y,z-.11,.368,1.24,.028,'#aac2d0',0,0,0,121);
    for (let j=0; j<4; j++) {
      const y0 = y-.61+j*.304, y1=y0+.304;
      const dx = (j%2 ? -.045 : .025)*side;
      for (const s of [-1,1]) {
        const l=s*.156;
        beam(steel,[x+l,y0,z-.136],[x+dx,y0+.174,z-.136],.014,'#d9e9ef',4);
        beam(steel,[x+dx,y0+.174,z-.136],[x+l,y1,z-.136],.012,'#c4d9e4',4);
      }
    }
    box(steel,x,y+.755,z-.065,.645,.177,.25,dark);
    box(steel,x,y+.755,z-.193,.54,.099,.018,slate);
    box(steel,x,y-.714,z-.085,.565,.058,.268,edge);
    box(snow,x,y-.668,z-.147,.445,.04,.123,frost);
  }
  drum(8.84,-15.08,1);
  drum(-8.16,-15.24,-1);
  brick.put();

  // 正面の鉄骨と切妻の壁。上の横板は、左右に向かって屋根と一緒に短くなる。
  const mid = .36, top = 10.93, slope = .16, half = 7.25;
  const rim = top-slope*half;
  const gable = mesh(steel);
  const face = -14.423, back = -11.98;
  const left = mid-half, right = mid+half;
  const y0 = 6.94;
  box(steel,mid,(y0+rim)*.5,(face+back)*.5,half*2,rim-y0,back-face,slate);
  gable.tri([left,rim,face],[mid,top,face],[right,rim,face],slate);
  gable.tri([right,rim,back],[mid,top,back],[left,rim,back],'#475261');
  const roof = mesh(body), roofSnow=mesh(snow);
  for (const s of [-1,1]) {
    // 屋根面は上向き。前後に折り返した金属の縁。
    const p = s>0 ? [mid,top] : [left,rim];
    const q = s>0 ? [right,rim] : [mid,top];
    const drip = back+.026;
    roof.quad([...p,-14.68],[...p,drip],[...q,drip],[...q,-14.68],'#4c596c');
    // 両端を鉛直に切り、棟の中心で左右の板を突き合わせる。
    function strip(from,to,z1,z2,t) {
      const a=[p[0],p[1]-from,z1], b=[q[0],q[1]-from,z1];
      const c=[p[0],p[1]-to,z1], d=[q[0],q[1]-to,z1];
      const e=[a[0],a[1],z2], f=[b[0],b[1],z2];
      const h=[c[0],c[1],z2], j=[d[0],d[1],z2];
      gable.quad(a,b,d,c,t);
      gable.quad(f,e,h,j,t);
      gable.quad(c,d,j,h,t);
      if (from>0) gable.quad(a,e,f,b,t);
      if (s<0) gable.quad(c,h,e,a,t);
      else gable.quad(d,b,f,j,t);
    }
    strip(.08,.676,-14.649,-14.417,'#748199');
    strip(0,.10,-14.68,-14.48,shadow);
    strip(.655,.718,-14.678,-14.428,shadow);
    strip(0,.105,back-.042,drip,edge);
    // 手前の縁はわずかに丸める。頂部では薄く、左右の軒に向かうほど厚い雪。
    const crest=(i)=>{
      const t=i/15, x=p[0]+(q[0]-p[0])*t, u=Math.abs(x-mid)/half;
      const y=top-Math.abs(x-mid)*slope, h=.066+u*(.134+.026*Math.sin(x*2.1));
      return [[x,y-.014,-14.619],[x,y+.62*h,-14.628],[x,y+h,-14.551],
        [x,y+h,back-.093],[x,y-.014,back-.023]];
    };
    let a=crest(0);
    for(let i=1; i<=15; i++) {
      const b=crest(i);
      for(let j=0; j<4; j++) roofSnow.quad(a[j],a[j+1],b[j+1],b[j],j===0?snowSide:frost);
      a=b;
    }
    const end=crest(s<0?0:15);
    if(s<0) end.reverse();
    for(let i=1;i<4;i++) roofSnow.tri(end[0],end[i],end[i+1],snowSide);
  }
  gable.put();
  roof.put();
  roofSnow.put();
  for (let i=0; i<10; i++) {
    const y = 7.135+i*.281;
    const h = Math.min(half,(top-y-.625)/slope);
    box(steel,mid,y,-14.449,h*2,.034,.077,'#505b6f');
  }
  box(steel,mid,3.32,-14.291,13.9,7.56,.219,dark);
  // 本編のガラスにつなぎ、夜には一部の部屋だけを明るくする。
  const bays=[-6.34,-5.41,-3.56,-1.79,.025,1.85,3.56,5.43,6.34];
  const inset=[.115,.319,.088,.221,.093,.221,.115,.315,.108];
  // 左端には木の陰、右には開けた空が映る。明るい中央の上端に室内の暗がり。
  const sky=['#9aafc5','#728da7','#7795b2','#839fb8','#728ca9','#526b86','#334759','#607486'];
  function pane(x,y,z,w,h,tone,light) {
    const geo=new THREE.BoxGeometry(w,h,.041,1,4,1);
    const pos=geo.attributes.position, rgb=[], col=ink(tone);
    const shades=[.59,.96,1.045,1.01,.81];
    for(let j=0;j<pos.count;j++) {
      const t=pos.getY(j)/h+.5;
      const lightness=shades[Math.round(4*t)]*(1+.09*pos.getX(j)/w);
      rgb.push(...col.map(v=>v*lightness));
    }
    geo.translate(x,y,z);
    geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    add(body,geo,null,light);
  }
  for (let i=0; i<8; i++) {
    const l=mid+bays[i]+inset[i], r=mid+bays[i+1]-inset[i+1], x=(l+r)/2, w=r-l;
    box(steel,x,5.677,-14.443,w+.131,2.237,.119,shadow);
    pane(x,5.677,-14.498,w,2.025,sky[i],i===3 || i===4 ? 166 : 90+i);
    box(steel,x,4.578,-14.518,w+.127,.044,.109,'#657283');
    if (i===3 || i===4) continue;
    box(body,x,2.05,-14.457,w,2.737,.083,'#293544',0,0,0,i===6 ? 146 : 68);
    box(steel,x,2.338,-14.506,w+.028,.058,.072,shadow);
    box(steel,x,1.46,-14.506,.051,1.679,.072,dark);
  }
  for (let i=1; i<8; i++) {
    const u=mid+bays[i], outer=i===1||i===7, post=outer||i===4, column=i===3||i===5;
    const peak=top-Math.abs(u-mid)*slope;
    const h=peak-(post ? .05 : .68);
    box(steel,u,h*.5,-14.519,post ? .268 : .047,h,.115,post ? edge : '#566275');
    if (post) for (const s of [-1,1])
      box(steel,u+s*.129,h*.5,-14.588,.028,h,.075,shadow);
    if (outer||column) {
      const w=outer ? .363 : .288;
      box(steel,u,3.564,-14.56,w,6.948,.12,'#586373');
      for(const s of [-1,1])box(steel,u+s*(w*.5-.012),3.564,-14.621,.024,6.948,.052,shadow);
    }
  }
  for (const y of [3.5,4.497,6.884,7.095])
    box(steel,mid,y,-14.509,13.64,.081,.145,'#505d71');
  box(steel,mid,3.997,-14.413,13.64,.941,.107,'#707b90');
  // 金属板の折り目を見せた四角錐。先端だけ別の被せ金物。
  const spire = mesh(steel), spX=.32, spZ=-11.97;
  const diamond = (r,y) => [[spX,y,spZ-r],[spX+r,y,spZ],[spX,y,spZ+r],[spX-r,y,spZ]];
  const root=diamond(1.12,9.10), neck=diamond(.126,17.74), tip=diamond(.018,18.615);
  course(spire,root,neck,['#8294ac','#8696ae','#8e9eb4','#9daabf']);
  course(spire,diamond(.14,17.74),tip,['#99aaba','#929faf','#8a98ae','#a8b6c5']);
  spire.put();
  for (let j=0; j<4; j++) {
    const a=root[j], b=neck[j], next=(j+1)%4;
    beam(steel,a,b,.031,dark,5,.013);
    const p=a.map((v,i)=>(v+root[next][i])/2), q=b.map((v,i)=>(v+neck[next][i])/2);
    beam(steel,p,q,.021,'#3e4b5d',4,.009);
  }
  cyl(steel,spX,18.554,spZ,.058,.036,.081,edge,8);
  cyl(steel,spX,18.676,spZ,.004,.026,.208,dark,6);

  const door = .45, sill=.685, glassZ=-16.48;
  // 玄関の風除室。正面と両側のガラスを分けて厚い戸枠に収める。
  box(steel,door,1.685,-15.458,3.28,2.266,1.987,shadow);
  for (const s of [-1,1]) {
    for (let j=0; j<3; j++) {
      const v=glassZ+.352+j*.614;
      box(body,door+s*1.643,1.738,v,.055,1.907,.542,'#445268',0,0,0,80+j*12);
      box(steel,door+s*1.666,1.738,v-.307,.09,2.103,.062,dark);
    }
    box(steel,door+s*1.682,1.753,glassZ,.115,2.181,.227,edge);
    box(steel,door+s*1.638,1.733,-14.671,.195,2.213,.221,edge);
    box(steel,door+s*.778,1.716,glassZ-.064,.108,2.113,.149,dark);
  }
  for (let i=0; i<4; i++) {
    const x = door+(i-1.5)*.788;
    box(steel,x,1.735,glassZ,.758,2.095,.147,dark);
    pane(x,1.743,glassZ-.081,.656,1.899,i%3 ? '#536780' : '#47596c',i===1 || i===2 ? 165 : 104);
    box(steel,x,.799,glassZ-.127,.645,.074,.053,'#95a0ab');
  }
  box(steel,door,1.733,glassZ-.099,.086,2.095,.112,shadow);
  box(steel,door,2.792,glassZ-.012,3.49,.131,.265,'#141d28');
  for (const s of [-1,1]) {
    const x=door+s*.092, z=glassZ-.246;
    beam(steel,[x,.864,z],[x,1.804,z],.024,'#bfc4bc',7);
    for (const y of [.909,1.747]) beam(steel,[x,y,z],[x,y,z+.151],.018,'#a9ada8',5);
  }

  // 踏面の高さは一定。両側の柱は地形に合わせて別々に立てる。
  const stepZ=-20.48;
  box(steel,door,.307,-16.815,3.42,.756,4.77,'#756974');
  for (let i=0; i<4; i++) {
    const z=stepZ+i*.32, y=sill-.12*(3-i);
    box(steel,door,y-.222,z+.16,2.9,.444,.32,'#836e73');
    box(steel,door,y-.018,z+.148,2.917,.036,.344,'#956e6a');
    box(steel,door,y-.016,z-.029,2.908,.017,.016,'#b6aeaf');
    for (const s of [-1,1]) {
      box(snow,door+s*1.393,y+.009,z+.156,.122+.053*(i%2),.019,.311,snowSide);
    }
  }

  for (const s of [-1,1]) {
    const x=door+s*1.81, z=-19.94, foot=ground(x,z)-.057;
    box(steel,x,(2.85+foot)/2,z,.18,2.85-foot,.202,edge);
    box(steel,x,foot+.117,z,.201,.234,.219,'#252f3b');
    box(steel,x,2.777,z,.237,.15,.297,'#263342');
    box(steel,x,2.854,-17.336,.161,.126,5.379,dark);

  }

  // 深いひさしと金属の波板。表札の文字は入れない。
  const awningZ=-17.52;
  box(steel,door,3.036,awningZ,4.116,.327,5.8,'#768599');
  box(steel,door,3.194,awningZ,4.16,.052,5.84,'#677283');
  box(steel,door,2.871,awningZ,4.16,.042,5.84,'#4c586a');
  box(steel,door,2.876,-20.428,4.154,.035,.03,'#909cac');
  for (const s of [-1,1]) {
    box(steel,door+s*2.044,3.033,awningZ,.063,.225,5.683,'#8791a0');
    box(steel,door+s*1.812,2.85,-20.22,.151,.117,.412,dark);
  }
  for (let i=-11; i<=11; i++) {
    box(steel,door+i*.161,2.847,awningZ,.04,.026,5.631,'#85909f');
  }
  for (let i=0; i<2; i++) {
    cyl(steel,door,2.829,-18.035-i*1.308,.157,.17,.057,dark,12);
    cyl(body,door,2.794,-18.035-i*1.308,.116,.116,.024,'#acb0b0',12,0,0,0,218);
  }
  // 雪の端を少し垂らし、上面は中央に向けてわずかに盛り上げる。
  const drift = mesh(snow);
  function snowEdge(w,d,h,size) {
    const ring=rect(door,awningZ,w,d), out=[];
    for (let j=0; j<4; j++) {
      const [x,z]=ring[j],[a,b]=ring[(j+1)%4];
      const n=j%2 ? 16 : 11;
      for (let i=0; i<n; i++) {
        const f=(i+.5)/n, m=j*43+i;
        const wiggle=size*(.71*Math.sin(7.84*m)+.29*Math.cos(2.3*m));
        out.push([x+(a-x)*f+wiggle*.45,h+wiggle,z+(b-z)*f+wiggle*.38]);
      }
    }
    return out;
  }
  const e0=snowEdge(4.142,5.826,3.204,.009);
  const e1=snowEdge(4.204,5.884,3.265,.026);
  const e2=snowEdge(4.099,5.784,3.484,.035);
  const e3=snowEdge(3.856,5.54,3.514,.018);
  course(drift,e0,e1,'#d4e4f4');
  course(drift,e1,e2,snowSide);
  course(drift,e2,e3,frost);
  cap(drift,e3,[door,3.544,awningZ],frost);
  drift.put();
}
