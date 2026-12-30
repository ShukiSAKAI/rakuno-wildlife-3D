// 中央館からB1号館へ。座標は渡り廊下のB1側の角が原点。+u が構内道の奥、+v がB1側。
// 外形、床、橋の下を通れる高さは地図に合わせ、窓割りや階段は外から見えた範囲を参考にした。
export default function build(k) {
  const { THREE, parts, local, offset, heightAt, section, add, box, cyl, beam, block } = k;
  const bridge = parts.get(737), end = parts.get(1402);
  const [x0, z0] = bridge.pts[2], [x1, z1] = bridge.pts[1];
  const angle = Math.atan2(x0 - x1, z0 - z1);
  const group = name => section(name, x0, z0, angle);
  const span = group("渡り廊下"), hall = group("B1号館");
  const stair = group("B1号館の外階段"), drift = group("外階段の残雪");
  stair.mode = drift.mode = "plain";
  drift.seasons = ["winter"];
  drift.cast = false;
  const ground = (u, v) => heightAt(...offset(hall, u, v));
  const point = (part, i) => local(hall, ...parts.get(part).pts[i]);
  const floor = end.base, deck = bridge.base + bridge.minH;
  const wingTop = end.fp.top, towerTop = parts.get(1401).fp.top;
  const half = Math.PI / 2;
  const wall = "#e9e9e4", cap = "#717d87";
  const rail = "#a7b0b3", snow = "#ecf4fe", wet = "#c9d6e6";

  // 片流れの屋根。低い軒が fp.top。屋根を歩くときも同じ高さを使う。
  const [ridgeX, ridgeZ] = end.pts[2];
  const length = Math.hypot(ridgeX - x0, ridgeZ - z0);
  const dx = (ridgeX-x0)/length, dz = (ridgeZ-z0)/length, mid = z0*dx - x0*dz;
  const run = ([x,z]) => Math.abs(z*dx - x*dz - mid);
  const rise = 2.85, slope = rise/run(end.pts[6]);
  end.fp.gable = { dx, dz, mid, slope, rise };
  const pitch = p => wingTop + Math.max(0, rise - slope*run(offset(hall, ...p)));

  // 小さい面を部屋の点灯番号ごとにまとめて渡す。断面の色は頂点に持たせる。
  const colors = new Map();
  function rgb(c) {
    if (!colors.has(c)) colors.set(c, new THREE.Color(c).toArray());
    return colors.get(c);
  }
  function surfaces(g) {
    const batches = new Map();
    function quad(a, b, c, d, paint, light = 0) {
      if (!batches.has(light)) batches.set(light, { p: [], color: [] });
      const { p, color } = batches.get(light);
      const [ca, cb, cc, cd] = Array.isArray(paint) ? paint : [paint, paint, paint, paint];
      p.push(...a, ...b, ...c, ...a, ...c, ...d);
      color.push(...rgb(ca), ...rgb(cb), ...rgb(cc), ...rgb(ca), ...rgb(cc), ...rgb(cd));
    }
    function flush() {
      for (const [light, { p, color }] of batches) {
        const geom = new THREE.BufferGeometry();
        geom.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
        geom.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
        geom.computeVertexNormals();
        add(g, geom, null, light);
      }
      batches.clear();
    }
    return { g, quad, flush };
  }
  const S = surfaces(span), H = surfaces(hall), A = surfaces(stair), D = surfaces(drift);
  const shade = (bottom, top) => [bottom, top, top, bottom];

  // 壁に沿う方向 t、上 y、壁から手前への出幅 r。背面も同じ部品で組む。
  function facade(m, a, b) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const du = (b[0] - a[0]) / len, dv = (b[1] - a[1]) / len;
    const rot = Math.atan2(-dv, du);
    const pos = (t, y, r = 0) => [a[0] + du*t + dv*r, y, a[1] + dv*t - du*r];
    function rect(l, r, y, h, q, paint, light = 0) {
      m.quad(pos(l,y,q), pos(l,h,q), pos(r,h,q), pos(r,y,q), paint, light);
    }
    function bar(t, y, q, w, h, d, color, rx = 0) {
      box(m.g, ...pos(t,y,q), w, h, d, color, rot, rx);
    }
    // 開口四辺の面取り。q を奥へ下げればくぼみ、手前に出せば金属の見切り。
    function border(l, r, y, h, q, inset, q2, paints) {
      const x = l + inset, z = r - inset, u = y + inset, v = h - inset;
      const pa = pos(l,y,q), pb = pos(l,h,q), pc = pos(r,h,q), pd = pos(r,y,q);
      const aa = pos(x,u,q2), ab = pos(x,v,q2), ac = pos(z,v,q2), ad = pos(z,u,q2);
      const [left, head, right, sill] = Array.isArray(paints) ? paints : Array(4).fill(paints);
      m.quad(pa,pb,ab,aa,left);
      m.quad(pb,pc,ac,ab,head);
      m.quad(pc,pd,ad,ac,right);
      m.quad(pd,pa,aa,ad,sill);
    }
    return { len, pos, rot, rect, border, bar, m };
  }
  const front = (m, v) => facade(m, [0,v], [1,v]);
  function slab(g, a, b, y, h, v, z, color) {
    box(g, (a+b)/2, (y+h)/2, (v+z)/2, b-a, h-y, z-v, color);
  }

  // 渡り廊下の両側。谷と山を異なる色の面でつなぎ、斜めからも縦目が残るようにする。
  const top = bridge.fp.top;
  function ribs(f, a, b, lo, hi) {
    if (b - a < .015 || hi - lo < .015) return;
    const n = Math.ceil((b-a)/.108), p = f.pos;
    for (let i = 0; i < n; i++) {
      const u = a + (b-a)*i/n, v = a + (b-a)*(i+1)/n, peak = u + (v-u)*.66;
      S.quad(p(u,lo), p(u,hi), p(peak,hi,.01), p(peak,lo,.01),
        ["#b2bcc6","#adb7c1","#c9d1d9","#c8d0d8"]);
      S.quad(p(peak,lo,.01), p(peak,hi,.01), p(v,hi), p(v,lo),
        ["#b7c2cb","#acb7c0","#9fabb6","#a0adb8"]);
    }
  }
  function gallery(f, centers) {
    const y = deck + .052, h = top - .61, mid = y+(h-y)*.486;
    const halfW = .554;
    let last = 0;
    for (let i = 0; i < centers.length; i++) {
      const cx = centers[i], l = cx-halfW, r = cx+halfW;
      ribs(f,last,l,deck+.015,top-.065);
      ribs(f,l,r,h,top-.065);
      f.rect(l,r,deck+.015,y,.003,"#84929f");
      f.border(l,r,y,h,0,.033,.048,["#e9edf0","#e3e6e7","#bec8cf","#f2f4f4"]);
      f.border(l+.033,r-.033,y+.033,h-.033,.048,.021,.008,
        ["#909ba7","#677581","#7e8b96","#c0cbd3"]);
      const left=l+.054, right=r-.054;
      f.rect(left,right,y+.054,mid-.03,.008,shade("#ebedf2","#d4dce4"));
      f.rect(left,right,mid-.03,mid+.035,.014,"#eef1f3");
      f.rect(left,right,mid+.035,mid+.061,.012,"#68747f");
      const light = [47,71,179,94,128,196][i%6];
      const glass = ["#485d70","#64788b","#53697a","#374956"][i%4];
      f.rect(left,right,mid+.061,h-.054,.008,shade(glass,"#738897"),light);
      if (i%2 === 0) {
        const t=(mid+h)/2;
        f.rect(left,right,t-.038,t+.035,.018,"#707e89");
        f.rect(left,right,t-.033,t+.012,.03,"#dfe4e9");
      }
      last=r;
    }
    ribs(f,last,f.len,deck+.015,top-.065);
    f.bar(f.len/2,deck+.019,.006,f.len+.024,.043,.051,"#919ca7");
    f.bar(f.len/2,top-.06,.014,f.len+.028,.039,.076,"#606c77");
    f.bar(f.len/2,top+.014,.032,f.len+.035,.12,.102,"#d2d9df");
    for (let i=1.5;i<f.len-.08;i+=3.1)
      f.rect(i,i+.022,top-.04,top+.07,.087,"#89939e");
  }
  const near = facade(S,point(737,2),point(737,1));
  const far = facade(S,point(737,5),point(737,4));
  const across = facade(S,point(737,1),point(737,0));
  gallery(near, Array.from({length:9}, (_,i)=>4.07+2.62*i));
  gallery(far, Array.from({length:9}, (_,i)=>2.55+2.42*i));
  gallery(across, []);
  // 中央館と取り合う隅は幅が約50cm変わる。短い側面も閉じておく。
  gallery(facade(S,point(737,6),point(737,5)), []);
  const seal = facade(S,point(737,0),point(737,6));
  seal.rect(0,seal.len,deck,top,.039,"#aab7bf");
  const atHall = facade(S,point(737,4),point(737,3));
  atHall.rect(0,atHall.len,deck,top,.043,"#aab7bf");
  const atEnd = facade(S,point(737,3),point(737,2));
  atEnd.rect(0,atEnd.len,deck,top,.04,"#aab7bf");
  // 長い裏面は軒板と直交する波板。中央館に接する最後の部分だけ幅が広い。
  const [ux0, vz0] = point(737,1), [ux1, vz1] = point(737,0);
  const [ux2, vz2] = point(737,5), [ux3, vz3] = point(737,4);
  const [, vz4] = point(737,3);
  function underside(a,b,c,d) {
    const interp = (p,q,t,y) => [p[0]+t*(q[0]-p[0]), y, p[1]+t*(q[1]-p[1])];
    const n = Math.ceil(Math.abs(d[1]-a[1])/.115);
    const layer = (l,r,y,h,c1,c2) => S.quad(
      interp(a,d,l,y), interp(b,c,l,y), interp(b,c,r,h), interp(a,d,r,h),
      [c1,c1,c2,c2]
    );
    for (let i=0;i<n;i++) {
      layer(i/n,(i+.65)/n,deck,deck+.014,"#9da9b4","#8390a0");
      layer((i+.65)/n,(i+1)/n,deck+.014,deck,"#7d8997","#94a1ac");
    }
    S.quad(interp(a,d,0,top), interp(a,d,1,top), interp(b,c,1,top), interp(b,c,0,top),"#abb7bf");
  }
  underside([ux0,vz0],[ux1+.07,vz1],[point(737,6)[0]+.06,vz2],[0,vz2]);
  underside([0,vz2],[ux2,vz2],[ux3,vz3+.05],[0,vz4+.05]);
  // 橋脚の下の地面は中央館へ向かうほど下がる。各脚の基礎を別々に合わせる。
  for (const v of [-24.9,-16.5,-2,4.16]) for (const u of [.36,3.39]) {
    const base = ground(u,v), foot = base+.39;
    slab(span,u-.31,u+.31,base-.31,foot,v-.325,v+.325,"#939ba3");
    slab(span,u-.273,u+.273,foot,foot+.038,v-.277,v+.277,"#6e7880");
    slab(span,u-.235,u+.235,foot+.03,deck+.019,v-.247,v+.247,"#bdc8d2");
    for (const d of [-1,1]) {
      const f = facade(S,[u+d*.237,v],[u+d*.237,v+d]);
      f.rect(-.228,.228,foot+.04,deck-.023,0,shade("#d3dbe2","#dfe4ea"));
      for (const j of [-.217,.217]) f.rect(j-.009,j+.009,foot+.038,deck-.019,.004,"#88969e");
    }
    slab(span,u-.246,u+.246,deck-.034,deck+.02,v-.256,v+.256,"#86929e");
    block(span,u,v,.562,.569,base-.19,deck);
  }

  // 窓は端面の4列を基準にする。細い落とし窓が右に来る部屋と左に来る部屋を混ぜる。
  const belt = floor+.17, lowWindow = floor+1.51, highWindow = floor+5.12;
  const joint = floor+3.51;
  function strip(f,l,r,b,t) {
    const dark = "#757e89";
    if (b < belt) {
      f.rect(l,r,b,Math.min(belt,t),0,shade(dark,"#a7adb4"));
      if (t<=belt) return;
      b=belt;
    }
    f.rect(l,r,b,t,0,shade("#dfe1e1",wall));
    for (const h of [joint,floor+6.58,floor+9.87]) {
      if (b<h && h+.032<t) f.rect(l,r,h,h+.021,.009,"#aab0b2");
    }
  }
  const under = floor-3.12;
  const glazing = ["#697986","#52626d","#53616a","#778892","#4c5d6c","#6c7a84"];
  function windowAt(f,x,y,w,h,id,detail=false) {
    const a=x-w/2, b=x+w/2, c=y-h/2, d=y+h/2;
    const trim=["#b0b7bc","#8d989f","#a6afb5","#edf1ee"];
    const railColor="#b6bec1", mid=x + (id%2 ? .022 : -.022);
    const light=[52,208,91,115,160,73,128,190,66,112,121][id%11];
    f.border(a,b,c,d,.004,.05,.079,["#b6bcc0","#c2c8c7","#adb5b8","#e2e5e5"]);
    f.border(a+.05,b-.05,c+.05,d-.05,.079,.043,.027,trim);
    const glass = glazing[id%glazing.length], edge = id%3 ? "#3f505d" : "#68747c";
    f.rect(a+.093,b-.093,c+.093,d-.093,.027,shade(glass,edge),light);
    const l = id%2 ? a+.094 : mid+.025, r = id%2 ? mid-.025 : b-.094;
    if (detail) {
      const shaded=[1,3,8,11,15,21].includes(id%22);
      if (shaded) {
        const v=d-.11-(id%3+1)*h*.16;
        f.rect(l,r,v,d-.093,.04,shade("#859099","#8a9292"));
        for (let i=d-.145; i>v+.02; i-=.093)
          f.rect(l,r,i-.014,i,.046,"#687983");
      }
      f.bar(mid,y,.061,.042,h-.132,.052,railColor);
      f.bar(x,c-.016,.069,w+.052,.058,.203,"#c2c9ce");
      f.rect(a+.085,b-.085,d-.128,d-.092,.047,"#3e4950");
      f.rect(l,r,y-.03,y+.03,.05,"#404956");
    } else {
      f.rect(mid-.021,mid+.021,c+.07,d-.07,.048,railColor);
    }
    f.rect(l,r,y-.016,y+.019,.058,"#a5b0b5");
  }
  // 外壁を地形まで延ばし、屋上の見切りを屋根勾配に沿わせる。
  function head(f,h1,h2=h1) {
    const n=f.len,p=f.pos;
    f.m.quad(p(0,h1-.079,.018),p(0,h1+.016,.019),p(n,h2+.016,.019),p(n,h2-.079,.018),cap);
    f.m.quad(p(0,h1+.016,.019),p(0,h1+.016,-.063),p(n,h2+.016,-.063),p(n,h2+.016,.019),"#aab2b3");
  }
  function sloped(f,h1,h2) {
    const p=f.pos;
    if (Math.max(h1,h2)>wingTop+.01) {
      // 低い端の三角形もつぶれないよう、軒の下から一枚の四角形で閉じる。
      H.quad(p(0,wingTop-.13),p(0,h1),p(f.len,h2),p(f.len,wingTop-.13),wall);
    }
    head(f,h1,h2);
  }
  function backWall(a,b,hi,count,levels=2,seed=0) {
    const f=facade(H,a,b);
    strip(f,0,f.len,under,hi);
    head(f,hi);
    const step=f.len/count;
    for(let n=0;n<count;n++) for(let j=0;j<levels;j++) {
      const y=lowWindow+j*(levels===3?3.33:3.61);
      windowAt(f,(n+.5)*step,y,Math.min(step*.62,2.04),1.58,seed+n+5*j);
    }
    return f;
  }
  // 端面は奥の中央館へ向かって左上がり。坂の上からは白い壁と灰色の足元が見える。
  const E = i=>point(1402,i), B = i=>point(1398,i), T = i=>point(1401,i), R = i=>point(1397,i);
  const endFace=facade(H,E(6),E(7));
  strip(endFace,0,endFace.len,under,wingTop-.13);
  sloped(endFace,pitch(E(6)),pitch(E(7)));
  for(let i=0;i<4;i++) {
    const x=endFace.len-2.07-3.33*i;
    windowAt(endFace,x,lowWindow,2.12,1.78,4+i,true);
    windowAt(endFace,x,highWindow,2.12,1.76,9+i,true);
  }
  const inner=facade(H,E(7),E(0));
  strip(inner,0,inner.len,under,pitch(E(7)));
  head(inner,pitch(E(7)));
  const tallSide=facade(H,E(0),E(2));
  strip(tallSide,0,tallSide.len,wingTop-.13,pitch(E(2)));
  head(tallSide,pitch(E(2)));
  const sideEnd=facade(H,E(1),E(2));
  strip(sideEnd,0,sideEnd.len,under,wingTop-.13);
  for (let n=0;n<2;n++) for(let j=0;j<2;j++)
    windowAt(sideEnd,(n+.5)*sideEnd.len/2,j?highWindow:lowWindow,1.87,1.64,n+11*j);
  const rearEnd=facade(H,E(2),E(3));
  strip(rearEnd,0,rearEnd.len,under,wingTop-.13);
  sloped(rearEnd,pitch(E(2)),pitch(E(3)));
  for(let n=0;n<4;n++) for(let j=0;j<2;j++)
    windowAt(rearEnd,(n+.5)*rearEnd.len/4,j?highWindow:lowWindow,2.04,1.68,3+n+7*j);
  // 隣棟との既存の接続部には窓を置かない。
  backWall(E(3),E(4),wingTop,2,2,9);
  backWall(E(4),E(5),wingTop,0);
  backWall(E(5),E(6),wingTop,6,2,12);
  const elevated=p=>[p[0],pitch(p),p[1]];
  H.quad(elevated(E(6)),elevated(E(3)),elevated(E(2)),elevated(E(7)),"#8996a0");

  // 玄関は壁を切り、左右の袖と天井、後退したガラス戸、戸枠を置く。
  function entry(f,l,r,y,h,depth,kind) {
    f.border(l,r,y,h,0,0,-depth,["#acafb0","#777f84","#a5a9aa","#959792"]);
    const q=-depth+.014, small=kind==="side", balcony=kind==="balcony";
    const panes=small?2:kind==="door"?4:5;
    const inset=small ? .19:.23;
    const left=l+inset, right=r-inset, inc=(right-left)/panes;
    const frame=small?"#8b7464":"#879397";
    f.rect(l,r,y,h,-depth,shade("#343a3e","#252d33"));
    for(let i=0;i<panes;i++){
      const x=left+i*inc;
      f.rect(x+.043,x+inc-.043,y+.085,h-.105,q,
        shade(small?"#594b42":"#4b5e61","#293945"),small?73:[44,81,113,146,45][i]);
      f.bar(x,(h+y)/2,q+.03,.065,h-y,.078,frame);
    }
    f.bar(right,(h+y)/2,q+.03,.066,h-y,.078,frame);
    f.bar((l+r)/2,h-.14,q+.025,right-left,.081,.062,frame);
    f.bar((l+r)/2,y+.08,q+.024,right-left,.097,.063,frame);
    if (!balcony) {
      f.bar((l+r)/2,h-.48,q+.042,right-left,.055,.073,frame);
      for(const d of [-1,1]){
        const x=(l+r)/2+.123*d;
        f.bar(x,y+1,q+.134,.034,.52,.04,"#d2cfbb");
        for(const s of [-.234,.234]) f.bar(x,y+1+s,q+.093,.038,.041,.12,"#bab7a8");
      }
      for(let x=l+.63;x<r-.24;x+=1.72)
        f.bar(x,h-.019,-depth*.45,.34,.032,.21,"#ddd9bc");
    } else {
      f.bar((r+l)/2,y+.21,-.108,r-l,.42,.208,wall);
      f.bar((r+l)/2,y+.43,-.1,r-l+.025,.052,.26,"#8f999f");
    }
  }
  const main=front(H,5.18);
  const mainStart=B(2)[0], mainEnd=B(3)[0], landing=floor+.13;
  const sideL=4.19, sideR=6.31, service=33.34;
  strip(main,B(0)[0],sideL,under,wingTop);
  strip(main,sideL,sideR,under,landing);
  strip(main,sideL,sideR,floor+2.73,wingTop);
  entry(main,sideL,sideR,landing,floor+2.73,.98,"side");
  strip(main,sideR,service,under,wingTop);
  strip(main,service,mainStart-.39,under,landing);
  strip(main,service,mainStart-.39,floor+2.87,wingTop);
  strip(main,mainStart-.39,mainStart,under,wingTop);
  main.border(service,mainStart-.39,landing,floor+2.87,0,0,-.81,["#a8acaa","#797e82","#a9aeae","#777f80"]);
  main.rect(service,mainStart-.39,landing,floor+2.87,-.81,"#55585c");
  main.bar((service+mainStart-.39)/2,landing+1.22,-.787,.05,2.45,.08,"#747570");
  head(facade(H,[B(0)[0],5.18],[mainStart,5.18]),wingTop);
  const porch=facade(H,B(2),B(3));
  const pier=.61;
  strip(porch,0,pier,under,wingTop);
  strip(porch,pier,porch.len,under,landing);
  strip(porch,pier,porch.len,floor+2.87,floor+3.92);
  strip(porch,pier,porch.len,floor+5.91,wingTop);
  entry(porch,pier,porch.len,landing,floor+2.87,1.73,"door");
  entry(porch,pier,porch.len,floor+3.92,floor+5.91,1.48,"balcony");
  head(porch,wingTop);
  for(let i=0;i<9;i++){
    const x=5.25+3.66*i;
    if(i>0 && i<8) windowAt(main,x,lowWindow,2.12,1.72,21+i,true);
    windowAt(main,x,highWindow,2.12,1.68,32+i,true);
  }
  // 階段塔の縦長の窓と、少し奥まった棟。裏側は階数と既存の渡り廊下に合わせる。
  const tower=facade(H,T(1),T(0)), divider=3.74, tall=towerTop+1.8;
  strip(tower,0,divider,under,tall);
  strip(tower,divider,tower.len,under,towerTop);
  head(facade(H,T(1),[tower.pos(divider,0)[0],tower.pos(divider,0)[2]]),tall);
  head(facade(H,[tower.pos(divider,0)[0],tower.pos(divider,0)[2]],T(0)),towerTop);
  for(let i=0;i<3;i++) windowAt(tower,divider+.71,lowWindow+3.24*i,1.12,1.75,12+i,true);
  const towerEdge=facade(H,[mainEnd,10.43],B(3));
  strip(towerEdge,0,towerEdge.len,wingTop,tall);
  head(towerEdge,tall);
  const towerSide=facade(H,T(2),[mainEnd,10.43]);
  strip(towerSide,0,towerSide.len,wingTop,towerTop);
  head(towerSide,towerTop);
  const sideTip=tower.pos(divider,0);
  const p1=[sideTip[0],sideTip[2]], p2=[p1[0],10.43], p3=[mainEnd,10.43];
  for(const [a,b] of [[p1,p2],[p2,p3]]){
    const f=facade(H,a,b);
    strip(f,0,f.len,towerTop,tall);
    head(f,tall);
  }
  backWall(T(0),T(7),towerTop,1,3,4);
  backWall(T(7),R(3),towerTop,4,3,7);
  backWall(R(3),R(2),towerTop,3,3,12);
  backWall(R(2),T(5),towerTop,4,3,23);
  backWall(T(5),T(4),towerTop,1,3,9);
  backWall(T(4),T(3),towerTop,0);
  backWall(T(3),T(2),towerTop,2,3,6);
  backWall(B(4),B(6),wingTop,12,2,2);
  function roof(y,a,b,c,d) {
    const p=([u,v])=>[u,y,v];
    H.quad(p(a),p(d),p(c),p(b),"#8a979f");
  }
  roof(wingTop,B(0),B(2),B(5),B(6));
  roof(wingTop,B(2),B(3),B(4),B(5));
  roof(towerTop,T(1),T(0),T(7),p3);
  roof(towerTop,p3,T(6),T(4),T(2));
  roof(towerTop,R(0),R(3),R(2),R(1));
  roof(tall,T(1),p1,p2,p3);

  // 設備。文字や記号を描かず、扉、丸い排気口、室外機の形で位置を示す。
  function pipe(f,a,b,r=.034,color="#929ca0") {
    beam(hall,f.pos(...a),f.pos(...b),r,color,6);
  }
  function disc(f,u,y,q,r,d,color,n=10) {
    cyl(hall,...f.pos(u,y,q),r,r,d,color,n,f.rot,-half);
  }
  function vent(f,u,y,r=.105) {
    disc(f,u,y,.065,r,.116,"#9da5a9");
    disc(f,u,y,.126,r*.88,.025,"#d2d6d7");
  }
  function hood(f,u,y,w=.48) {
    f.bar(u,y,.093,w,.325,.215,"#717e88");
    f.bar(u,y-.077,.232,w+.035,.414,.056,"#aebbc4",.47);
    f.bar(u,y-.182,.158,w-.04,.057,.161,"#4d5a67");
  }
  function compressor(f,u,y,pair=false) {
    const h=pair?1.31:.68, t=y+h;
    f.bar(u,y+h*.5,.268,.92,h,.414,"#dadcd8");
    f.bar(u,t,.27,.954,.053,.478,"#e6e8e5");
    f.rect(u-.45,u-.33,y+.061,t-.056,.478,"#b7bdbc");
    for(let j=0;j<(pair?2:1);j++){
      const y0=y+.337+j*.626;
      disc(f,u+.037,y0,.482,.275,.028,"#95a0aa",14);
      disc(f,u+.037,y0,.499,.236,.02,"#515d65",14);
      for(let k=-2;k<=2;k++){
        const w=Math.sqrt(.06-(k*.079)**2);
        f.rect(u+.037-w,u+.037+w,y0+k*.079-.009,y0+k*.079+.007,.517,"#a9b2b5");
      }
      disc(f,u+.037,y0,.522,.065,.021,"#7b898c");
    }
    for (const i of [-1,1]) {
      f.bar(u+i*.313,y-.055,.249,.068,.09,.55,"#7d898f");
      f.bar(u+i*.313,y-.158,.039,.061,.33,.091,"#687880");
    }
    pipe(f,[u-.329,t,.216],[u-.329,t+.134,.107]);
  }
  for(const x of [1.2,3.52,5.47,6.69]) vent(endFace,x,floor+6.96,.119);
  for(const x of [2.24,5.59,8.93,12.44]) vent(endFace,x,floor+2.735);
  for(const x of [1.02,6.66,7.48,13.62]) vent(endFace,x,floor+5.6,.086);
  compressor(endFace,3.9,floor+.61,true);
  pipe(endFace,[4.23,floor+.06,.109],[4.23,floor+6.14,.109],.048,"#d2d5d2");
  pipe(endFace,[4.23,floor+6.14,.109],[4.72,floor+6.14,.109],.048);
  pipe(endFace,[4.72,floor+6.14,.109],[4.72,floor+6.14,.018],.048);
  for(const u of [7.08,14.4,21.72,25.38,32.7]) hood(main,u,highWindow+.35);
  for(const u of [10.41,11.07,21.39,22.05,28.71,29.37]) hood(main,u,lowWindow+.56,.55);
  for(const u of [7.56,14.92,18.48,21.66,26.02,29.74,31.94]) {
    vent(main,u,floor+6.41,.09);
    vent(main,u-.56,floor+6.37,.073);
  }
  vent(main,7.52,floor+2.13);
  for (const u of [18.11,25.49,32.73]) {
    compressor(main,u,floor+.63);
    if(u!==25.49) compressor(main,u,floor+3.07);
    const height=u===18.11?floor+6.04:floor+3.41;
    pipe(main,[u-.57,floor+.81,.1],[u-.57,height,.1]);
    pipe(main,[u-.57,height,.1],[u-.57,height,.01]);
    pipe(main,[u-.57,floor+1.31,.097],[u-.33,floor+1.31,.22]);
  }
  // 配管の立ち上がりと階段塔の細いアンテナ。
  pipe(main,[30.52,floor+6.21,.225],[30.52,wingTop+.92,.225],.139,"#99a6ad");
  pipe(main,[30.52,floor+6.21,.225],[30.52,floor+6.21,.007],.135,"#778991");
  for(const z of [floor+6.62,wingTop+.53,wingTop+.92])
    cyl(hall,...main.pos(30.52,z,.225),.2,.2,.076,"#758795",10);
  for(const x of [3.78,4.67]) hood(towerEdge,x,towerTop+.48,.53);
  pipe(towerEdge,[2.69,towerTop-.48,.19],[2.69,tall+1.62,.19],.045,"#687987");
  for (const h of [tall-.58,tall+.17,tall+.61,tall+1.23]) {
    pipe(towerEdge,[2.25,h,.19],[3.23,h,.19],.018,"#697579");
    if(h<tall) pipe(towerEdge,[2.7,h,0],[2.7,h,.19],.027);
  }
  // 廊下を通り過ぎてから振り向くと見える二連の巻き戸。
  const shutters=facade(H,[0,0],[0,1]);
  const shutterTop=floor+1.04, shutterBase=ground(.82,0)-.14;
  shutters.bar(1.9,(shutterTop+shutterBase)*.5,.408,3.31,shutterTop-shutterBase,.825,"#d9d8ce");
  shutters.bar(1.9,shutterTop,.439,3.39,.074,.897,"#b8b9b0");
  for (const v of [1.12,2.68]) {
    const lo=v-.66, hi=v+.66;
    shutters.rect(lo,hi,shutterBase,shutterTop-.225,.834,shade("#bfbfb4","#abada8"));
    for(let h=shutterTop-.265;h>shutterBase+.083;h-=.084)
      shutters.rect(lo,hi,h-.016,h,.841,"#8e9694");
    for(let x=lo+.05;x<hi;x+=.177)
      shutters.rect(x,x+.073,shutterTop-.164,shutterTop-.07,.832,"#aeb4b2");
    shutters.bar(v,shutterTop-.22,.858,1.406,.049,.073,"#919897");
  }
  for(const v of [.35,1.9,3.45])
    shutters.bar(v,shutterTop-.986,.844,.13,1.9,.102,"#dfdfd6");
  shutters.bar(3.41,floor+.31,.96,.333,.593,.215,"#ad3434");
  shutters.bar(1.89,floor+.31,.931,.152,.467,.108,"#ad3434");
  shutters.bar(3.29,floor+.31,1.075,.019,.12,.038,"#cac5a8");
  for(const dv of [0,.156]) {
    pipe(shutters,[2.63+dv,deck,.19],[2.63+dv,shutterTop+.26+dv,.19],.032);
    pipe(shutters,[2.63+dv,shutterTop+.26+dv,.19],[3.79,shutterTop+.26+dv,.19],.032);
  }
  block(hall,.45,1.87,.87,3.34,shutterBase,shutterTop);

  // 階段は全体を白くせず、両脇に残る雪を冬だけ重ねる。足を置く中央の茶色いタイルを残す。
  function flight(l,r,start,endV,count,run,large) {
    const width=r-l, mid=(l+r)/2, curb=large ? .254:.164;
    const low=ground(mid,start)-.015, rise=(landing-low)/count;
    const stop=start+count*run;
    const tile=large?"#866457":"#ad7355";
    const stone=large?"#9aa3aa":"#90989d";
    const floor0=low-.33;
    const steps = front(A,0);
    const edge=large ? .71:.58;
    slab(stair,l+curb,r-curb,low-.26,landing+.008,stop,endV+.16,"#90796b");
    // 金属の縁の先まで踏み面に含め、境目の隙間で足元が落ちないようにする。
    const lip=.0225;
    block(stair,mid,(stop-lip+endV)/2,width-2*curb+.004,endV-stop+lip+.006,floor0,landing+.008);
    for (let i=0;i<count;i++) {
      const y=low+(i+1)*rise, v=start+i*run;
      const a=l+curb, b=r-curb;
      slab(stair,a,b,floor0,y,v,v+run,tile);
      block(stair,mid,v+run/2-lip,b-a+.004,run+.0002,floor0,y);
      // 奥の目地と濃い蹴上げ。幅の狭い金属の縁はすべり止め。
      const q=front(A,v);
      q.rect(a,b,i?y-rise:floor0,y,.003,shade(large?"#785346":"#94573c",tile));
      q.bar(mid,y-.016,.002,b-a,.034,.041,large?"#b8ada0":"#d19c76");
      q.rect(a,b,y-.049,y-.037,.008,"#675849");
      const cols=Math.round((b-a)/.332);
      for(let j=1;j<cols;j++) {
        const x=a+(b-a)*j/cols;
        q.rect(x-.005,x+.005,y-rise,y-.049,.007,"#66504a");
        A.quad([x-.005,y+.003,v],[x-.005,y+.003,v+run],[x+.005,y+.003,v+run],[x+.005,y+.003,v],"#6c594e");
      }
    }
    // 階段の左右を囲うコンクリートの壁と手すり。外側から横顔を見ても地面まで続く。
    for(const side of [-1,1]) {
      const a=side<0?l:r-curb, b=a+curb, center=(a+b)/2;
      const opening=large, finish=opening?(side<0?4.028:3.03):endV;
      // 雪の縁は段鼻の手前を回り込む。除雪が届いた真ん中にはタイルが見える。
      const edgeU=side<0?b:a, depth=large ? (side<0 ? 3.28 : 2.54) : .104;
      const thick=large ? .283 : .046;
      const bands=[0,.38,.71,.92,1];
      const patch=(a,b,c,d,col)=>side<0?D.quad(a,b,c,d,col):D.quad(d,c,b,a,col);
      let last;
      function snowEdge(p,v,y,scale=1) {
        const width=depth*scale*(1+(large?.054:.175)*Math.cos(1.65*p+side)+(large?.033:.109)*Math.sin(.81*p+2*side));
        const grade=low+rise*Math.max(0,Math.min(count,(v-start)/run+.55));
        const row=bands.map(t=>{
          const irregular=.061*Math.sin(3.8*p+8*t+side)+.074*Math.cos(1.43*p+side);
          const height=thick*scale*(1-t*t)*(1.12+irregular)-.008;
          const ramp=large && p>=0 ? (grade-y)*(1-t*t) : 0;
          return [edgeU-side*width*t,y+ramp+height,v];
        });
        if (last) for(let i=1;i<row.length;i++) {
          const shadow=i===1?"#dce8f3":"#e9f2fc", tip=i===row.length-1?wet:snow;
          patch(last[i-1],row[i-1],row[i],last[i],[shadow,shadow,tip,tip]);
        }
        last=row;
      }
      snowEdge(-.7,start-.249,low-.109,.17);
      snowEdge(-.2,start-.116,low-.073,.87);
      for(let i=0;i<count;i++) {
        const y=low+(i+1)*rise, v=start+i*run;
        snowEdge(i,v-.048,y-rise);
        snowEdge(i+.12,v-.023,y-.028);
        snowEdge(i+.27,v+.037,y);
      }
      snowEdge(count,stop-.048,landing);
      if(finish>stop+.36) snowEdge(count+.6,stop+.24,landing+.008,.79);
      snowEdge(count+1,finish-.022,landing+.008,.13);
      const profile=[[start,low+edge],[start+.126,low+edge],
        [stop,landing+edge],[finish,landing+edge]];
      block(stair,center,(start+finish)/2,curb,finish-start,floor0,landing+edge);
      if(opening) {
        A.quad([a,floor0,finish],[b,floor0,finish],[b,landing+edge,finish],[a,landing+edge,finish],stone);
        slab(stair,a,b,floor0,landing+.009,finish,endV+.16,"#90796b");
        block(stair,center,(finish+endV)/2,curb+.006,endV-finish+.006,floor0,landing+.009);
      }
      for(let i=0;i<profile.length-1;i++) {
        const [p,y]=profile[i], [q,h]=profile[i+1];
        A.quad([a,floor0,q],[a,h,q],[a,y,p],[a,floor0,p],shade("#79848b",stone));
        A.quad([b,floor0,p],[b,y,p],[b,h,q],[b,floor0,q],shade("#78848a",stone));
        A.quad([a,y,p],[a,h,q],[b,h,q],[b,y,p],"#c4cace");
        D.quad([a,y+.029,p],[a,h+.029,q],[b,h+.029,q],[b,y+.029,p],snow);
        for (const t of [a,b]) {
          if(t===a) D.quad([a,h,q],[a,h+.029,q],[a,y+.029,p],[a,y,p],wet);
          else D.quad([b,y,p],[b,y+.029,p],[b,h+.029,q],[b,h,q],wet);
        }
      }
      steps.rect(a,b,floor0,low+edge,-start,stone);
      const drop=large ? .133:.166;
      const r0=low+edge+drop, r1=landing+edge+drop;
      const u=center-side*(curb*.5-.032);
      beam(stair,[u,r0,start+.113],[u,r1,stop],.036,rail,7);
      beam(stair,[u,r1,stop],[u,r1,finish-.082],.036,rail,7);
      for(const t of [0,.5,1]) {
        const v=start+.113+(stop-start-.113)*t, y=r0+(r1-r0)*t;
        beam(stair,[u,y-drop-.026,v],[u,y,v],.025,rail,6);
      }
      beam(stair,[u,r1-drop-.026,finish-.111],[u,r1,finish-.111],.025,rail,6);
    }
  }
  flight(4.08,6.42,1.90,5.18,8,.288,false);

  flight(34.57,44.36,.2,5.105,8,.337,true);
  // 右の戸口の前まで踊り場が続く。階段の手すりとは段差を作らない。
  slab(stair,33.19,34.57,under,landing,4.03,5.22,"#989c9d");
  slab(stair,33.19,34.57,landing,landing+.01,4.03,5.22,"#8a746a");
  block(stair,33.88,4.6,1.385,1.146,under,landing+.01);
  D.quad([33.18,landing+.08,4],[33.18,landing+.12,5.17],[34.57,landing+.06,5.17],[34.57,landing+.057,4],snow);
  D.quad([33.18,landing-.018,4],[33.18,landing+.08,4],[34.57,landing+.057,4],[34.57,landing-.018,4],shade(wet,snow));

  S.flush(); H.flush(); A.flush(); D.flush();
}
