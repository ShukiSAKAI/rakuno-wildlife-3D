// 講堂を挟む二棟。道路に向かう面の両端と階段室の位置は地図の辺から取る。
// 棟ごとに x は講堂から外へ、z は道路から奥へ。鏡像の側だけ面の順を反転する。
export default function build(k) {
  makeWing(k, true, 1391, 1346, 12, 11, 1);
  makeWing(k, false, 582, 1348, 0, 1, 9);
}

function makeWing(k, left, id, towerId, inside, outside, rear) {
  const { THREE, parts, section, local, box, cyl, add } = k;
  const body = parts.get(id), stair = parts.get(towerId);
  if (!body || !stair || body.pts.length !== 17 || stair.pts.length !== (left ? 8 : 7))
    throw Error('講堂両脇の棟と階段室の地図を確認してください');
  const { pts, base, h: roof } = body;
  const hand = left ? 1 : -1;
  const [x0,z0] = pts[inside], [x1,z1] = pts[outside];
  const angle = Math.atan2((z0-z1)*hand,(x1-x0)*hand);
  const name = left ? 'A2号館' : 'A3号館';
  const g = section(name+'・窓と外壁',x0,z0,angle,base);
  const iron = section(name+'・階段と手すり',x0,z0,angle,base);
  iron.mode = 'plain';
  const convert = p => {
    const [u,v]=local(g,...p);
    return [hand*u,v];
  };
  const plan = pts.map(convert), tower = stair.pts.map(convert);
  const width = plan[outside][0], depth = plan[rear][1];
  const floor = left ? .22 : .39;
  const pitch = (roof-1.04-floor)/5, sash = pitch*.765;
  const bottom = Math.min(-1.1,body.low-base-.48);
  const cream = left ? '#ebe0da' : '#edf1ef';
  const pier = left ? '#f1e7e0' : '#f2f6f4';
  const foot = left ? '#b6a599' : '#bcb7a8';
  const groove = left ? '#c7b8af' : '#c5c9c5';
  const roofColor = '#878c8c', cap = '#b2b3b0';
  const wallShade = left ? '#b6a596' : '#b6b6a9';
  const rail = '#e4edf1', edge = '#829095', rubber = '#405057';
  const brick = left ? ['#8c6d72','#89686c','#906f70'] : ['#8d6262','#885d60','#8b6060'];
  const glass = ['#547184','#526778','#6c8491','#819199','#677d88','#4b6271'];
  const lights = [74,116,96,133,51,87,132,65,148,43,77,104,169,80,91];
  const solid = (x,y,z,w,h,d,color,layer=g,rx=0) =>
    box(layer,hand*x,y,z,w,h,d,color,0,rx);
  const level = i => floor+i*pitch;
  const colors = new Map();
  function rgb(c) {
    if (!colors.has(c)) colors.set(c,new THREE.Color(c).toArray());
    return colors.get(c);
  }

  // 各板の四隅だけを保持。見えない裏面を省いて、棟ごとに一つにまとめる。
  const xyz=[], indices=[], tints=[], lighting=[];
  function quad(a,b,c,d,lo,hi=lo,lit=0) {
    const i=xyz.length/3;
    xyz.push(...a,...b,...c,...d);
    const l=rgb(lo), h=rgb(hi);
    tints.push(...l,...l,...h,...h);
    lighting.push(lit,lit,lit,lit);
    if (hand===1) indices.push(i,i+1,i+2,i,i+2,i+3);
    else indices.push(i,i+2,i+1,i,i+3,i+2);
  }
  // 壁を外から見て右が u の正。r は壁面から手前への距離。
  function facade(x,z,dx,dz) {
    const p=(u,y,r)=>[hand*(x+dx*u-dz*r),y,z+dz*u+dx*r];
    function flat(a,b,y,h,r,paint,top=paint,light=0) {
      quad(p(a,y,r),p(b,y,r),p(b,h,r),p(a,h,r),paint,top,light);
    }
    function slab(a,b,y,h,r,back,paint,side=paint,light=0) {
      flat(a,b,y,h,r,paint,paint,light);
      quad(p(a,y,back),p(b,y,back),p(b,y,r),p(a,y,r),side);
      quad(p(a,h,r),p(b,h,r),p(b,h,back),p(a,h,back),side);
      quad(p(a,y,r),p(a,h,r),p(a,h,back),p(a,y,back),side);
      quad(p(b,y,back),p(b,h,back),p(b,h,r),p(b,y,r),side);
    }
    function seam(a,b,y,h,r=.012) {
      const t=.018;
      flat(a,b,y,y+t,r,groove);
      flat(a,b,h-t,h,r,groove);
      flat(a,a+t,y+t,h-t,r,groove);
      flat(b-t,b,y+t,h-t,r,groove);
    }
    return {p,flat,slab,seam};
  }

  // 上の換気窓、左右の引き違い窓、下の小窓。枠より奥のガラスだけ空を反射する。
  function windowBay(f,a,b,y,h,i,j,detail=true,origin=0) {
    const { flat, slab }=f;
    const seed=i*19+j*7+(left ? 0 : 4);
    const lit=left && !i && j<10 ? 223 : lights[seed%lights.length];
    const w=b-a,m=(a+b)*.5,l=y+(h-y)*.259,t=y+(h-y)*.855;
    const c=left && !i && j<10 ? '#a79e82' : glass[seed%glass.length];
    const shade=seed%5===1 ? '#909691' : c;
    const pane=origin-(detail ? .123 : .069);
    const sill=origin-(detail ? .049 : .018);
    // くぼみの影と室内の明暗。二枚のガラスの間を奥まで通す。
    flat(a,b,y,h,pane-.022,rubber);
    const lowerBlind=!left && i===0 && j<8 && j%3!==2;
    flat(a+.038,b-.038,y+.038,l,pane,lit===223 ? '#766e60' : '#51616e',c,lowerBlind ? 0 : lit);
    flat(a+.038,b-.038,l,t,pane,c,shade,lit);
    flat(a+.038,b-.038,t,h-.034,pane,'#78929f','#9cabb2',lit);
    if (detail) {
      const side=j%2===0 ? 1 : -1;
      const s=side===1 ? m : a;
      if (seed%3!==1) {
        const closed=seed%6===2;
        flat(s+.029,s+w*.5-.042,l+.025,t-.03,pane+.012,
          closed ? '#677981' : '#435763',closed ? '#9aa4a3' : '#647880',lit);
      }
      if (seed%4===0) {
        const start=side===1 ? a+.048 : m+.028;
        flat(start,start+w*.116,l+.028,t-.041,pane+.019,'#637278','#98a09e',lit);
        flat(start+.026,start+.042,l+.028,t-.041,pane+.023,'#9aa5a3','#bcc0bb',lit);
      }
      // 道に面した一部の教室では下の小窓だけブラインドが閉じている。
      if (lowerBlind) {
        const bottom=y+.071, top=l-.061;
        const grey=j%2 ? '#59636b' : '#898d88';
        flat(a+.059,b-.059,bottom,top,pane+.018,'#37414a',grey);
        for (let k=0;k<8;k++) {
          const height=bottom+(top-bottom)*(k+.37)/8;
          flat(a+.063,b-.063,height,height+.014,pane+.028,grey);
        }
      }
      // 框の陰はガラスの面と枠の間に置く。
      flat(a+.045,a+.07,l+.04,t-.03,pane+.033,rubber);
      flat(a+.046,b-.048,t-.065,t-.026,pane+.033,rubber);
      flat(a+.046,b-.048,h-.09,h-.038,pane+.033,edge);
      // 先に奥の窓台と両脇、次に外側のレールと召し合わせ。
      flat(a,a+.047,y,h,sill,rail);
      flat(b-.047,b,y,h,sill,rail);
      flat(a+.047,b-.047,h-.043,h,sill,rail);
      slab(a,b,y,y+.049,origin+.029,pane-.022,rail,edge);
      slab(m-.027,m+.027,y+.049,t-.01,sill+.008,pane,'#f5f8fc',edge);
      slab(a+.036,b-.036,l-.036,l+.029,sill+.019,pane,'#f2f6fa',edge);
      slab(a+.036,b-.036,t-.027,t+.031,sill+.017,pane,'#f4f8fc',edge);
      const bar=(t+l)*.5;
      flat(s+.018,s+w*.5-.035,bar-.016,bar+.016,sill,rail);
      flat(a+.049,b-.048,l-.058,l-.037,sill,edge);
      flat(a+.049,b-.048,t+.024,t+.043,sill,edge);
    } else {
      flat(a,a+.042,y,h,sill,rail);
      flat(b-.042,b,y,h,sill,rail);
      flat(m-.025,m+.025,y,t,sill,rail);
      flat(a,b,l-.029,l+.026,sill+.008,rail);
      flat(a,b,t-.024,t+.026,sill+.008,rail);
      flat(a,b,y,y+.036,sill+.006,edge);
    }
  }

  function classroom(f,span,front=true) {
    const {flat,slab,seam}=f;
    const post=span*.032, clear=(span-5*post)/4, bay=clear+post;
    slab(.091,span-.091,bottom,floor-.15,-.015,-.235,foot);
    slab(.091,span-.091,floor-.15,floor,.004,-.228,cream);
    for (let i=0;i<5;i++) {
      const y=level(i), h=y+sash;
      slab(.091,span-.091,h,level(i+1),0,-.225,cream);
    }
    slab(.091,span-.091,level(5),roof-.065,.002,-.222,cream);
    for (let j=0;j<5;j++) {
      const x=j*bay;
      slab(x,x+post,bottom,roof-.055,.117,-.178,pier,groove);
      for (let i=0;i<6;i++) flat(x,x+post,level(i)-.017,level(i),.125,groove);
      if (j===4) continue;
      const a=x+post, b=a+clear;
      const w=clear*.253, gap=clear*.035;
      const p=a+w+gap, q=b-w-gap;
      for (let i=0;i<5;i++) {
        const y=level(i), h=y+sash;
        const split=y+.26*sash;
        const tile=brick[(j+2*i)%3];
        slab(a+w,b-w,y,h,.003,-.19,cream,wallShade);
        flat(p,q,y+.012,split-.059,.021,tile,tile,255);
        flat(p,q,split+.059,h-.009,.021,tile,tile,255);
        windowBay(f,a,a+w,y,h,i,2*j+(front?0:10),front);
        windowBay(f,b-w,b,y,h,i,2*j+(front?1:11),front);
      }
      // 屋上の短いれんが帯と、その両脇の化粧目地。
      flat(p,q,level(5)+.014,roof-.173,.022,brick[j%3],brick[j%3],255);
      seam(a+.039,p-.119,level(5)+.015,roof-.17);
      seam(q+.119,b-.039,level(5)+.015,roof-.17);
    }
  }

  const inner=facade(0,0,0,1);
  const outsideCut = left ? plan[3][0] : plan[5][0];
  const backWidth=plan[left?2:8][0];
  const jog=plan[left?8:2][1];
  // 背面側の小さな折れを残し、渡り廊下とひさしの接続を既存位置に保つ。
  solid((width+.015)/2,(bottom+roof-.075)/2,(.21+jog)/2,width-.395,roof-bottom-.075,jog-.21,wallShade);
  solid(backWidth/2,(bottom+roof-.075)/2,(jog+depth-.21)/2,backWidth-.39,roof-bottom-.075,depth-.21-jog,wallShade);
  classroom(facade(width,0,-1,0),width);
  classroom(facade(0,depth,1,0),backWidth,false);
  for (const [x,d1,d2] of [[width,0,jog],[backWidth,jog,depth]]) {
    solid(x/2,roof-.051,(d1+d2)/2,x+.067,.102,d2-d1,roofColor);
    solid(x+.011,roof-.014,(d1+d2)/2,.122,.095,d2-d1,cap);
  }
  for (const [z,span] of [[0,width],[depth,backWidth]]) {
    solid(span*.5,roof-.015,z+(z===0?-.051:.051),span+.155,.106,.19,cap);
  }
  solid(0,roof-.013,depth*.5,.15,.093,depth,cap);

  // 校舎側面のプレキャスト板。目地は板ごとに閉じ、階の境と細い縦リブを通す。
  function panels(f,a,b,count,openings=[]) {
    const {slab,flat,seam}=f;
    slab(a,b,bottom,floor-.14,-.009,-.245,foot);
    slab(a,b,floor-.14,roof-.06,0,-.227,cream);
    const size=(b-a)/count;
    for (let j=0;j<count;j++) {
      const u=a+j*size, v=u+size, w=(u+v)/2;
      if (j) slab(u-.052,u+.052,floor-.14,roof-.092,.06,.004,pier,groove);
      for (let i=0;i<5;i++) {
        const y=level(i), h=y+sash;
        flat(u,v,y-.016,y,.012,groove);
        if (size>3.7) {
          seam(u+.146,u+size*.307,y+.02,h);
          seam(v-size*.307,v-.146,y+.02,h);
          seam(w-size*.159,w+size*.159,y+.02,y+.61);
          seam(w-size*.159,w+size*.159,y+.728,h);
        } else {
          seam(u+.147,v-.147,y+.02,h);
        }
      }
      seam(u+.145,v-.145,level(5),roof-.167);
    }
    // 側面の一列だけに入る窓。見込み分だけ枠を外へ出す。
    for (const [start,w,ymin,small] of openings) {
      for (let i=ymin;i<5;i++) {
        const y=level(i)+(small ? .66:0), h=y+(small?1.34:sash);
        const r=start+w;
        slab(start-.077,r+.077,y-.074,h+.069,.052,.018,wallShade);
        windowBay(f,start,r,y,h,i,9,!small,small ? .154:.201);
        slab(start-.058,r+.058,y-.064,y,.197,.044,pier,wallShade);
        slab(start-.058,r+.058,h,h+.063,.19,.044,pier,wallShade);
        slab(start-.058,start,y,h,.186,.044,pier,wallShade);
        slab(r,r+.058,y,h,.186,.044,pier,wallShade);
      }
    }
  }

  const tFront=tower[left?4:2][1], tBack=Math.max(...tower.map(p=>p[1]));
  const wing=-tower[left?4:2][0], innerEdge=tower[0][0];
  const sideDepth=tower[3][1]-tFront;
  const span=left ? 2.46 : 2.3;
  const reach=1.69, landing=tFront-reach;
  const recess=.76, landingDepth=reach+recess;
  const escape=stair.h+stair.base-base;
  // 講堂側の角は両棟とも縦一列。階段室や正面の窓割りはそのままにする。
  panels(inner,.178,landing,3,[[.79,1.22,0,false]]);
  panels(inner,landing,tFront,1,[[landing+.21,1.06,0,true]]);
  panels(inner,tFront,depth-.178,2,[[tBack+.59,1.12,2,true]]);
  // 側壁の通気口、深い影になる一階の開口。
  if (!left) {
    inner.slab(landing-3.8,landing-2.85,roof-1.39,roof-.84,.112,.006,cap,edge);
    inner.flat(landing-3.762,landing-2.888,roof-1.355,roof-.884,.119,rubber);
    for (let j=0;j<4;j++) inner.flat(landing-3.745,landing-2.905,roof-1.311+.105*j,roof-1.262+.105*j,.136,edge);
    inner.slab(landing-1.52,landing-.16,.26,2.02,.065,.003,wallShade);
    inner.flat(landing-1.445,landing-.236,.33,1.95,.071,'#68787d');
    for (let i=0;i<3;i++) inner.flat(landing-1.2+i*.342,landing-1.17+i*.342,.33,1.95,.083,edge);
  }

  // 階段室の凹凸は屋上まで地図とそろえる。各階で開く部分と、最上階の袖壁を分ける。
  solid(innerEdge/2,(roof+escape)*.5,(tFront+tBack)/2,innerEdge,escape-roof,tBack-tFront,cream);
  // 手すり越しに見える折り返しのため、階段室の正面だけを奥に下げる。
  const stairStart=left ? bottom : level(1)+2.42;
  solid(-wing/2,(stairStart+escape)/2,tFront+(sideDepth+recess)/2,wing,escape-stairStart,sideDepth-recess,cream);
  if (!left) {
    // A3の地上階は階段室の輪郭の内側に納める。講堂とのすき間に踏み出さない。
    const end=3.04, run=2.09, front=tFront+.049;
    const ground=k.heightAt(...k.offset(g,hand*(-span+.593),front))-base;
    const top=level(1)-.142, rise=(top-ground)*.5;
    solid(-wing/2,(bottom+stairStart)/2,tFront+(end+sideDepth)/2,wing,stairStart-bottom,sideDepth-end,wallShade);
    solid(-(wing+span)/2,(bottom+stairStart)/2,tFront+(end+recess)/2,wing-span,stairStart-bottom,end-recess,cream);
    solid(-span/2,ground+rise-.108,tFront+(run+end+.049)/2,span,.216,end-run-.049,wallShade);
    for (const back of [false,true]) {
      const x=back ? -.61 : -span+.593;
      const y=ground+(back ? rise : 0), sign=back ? -1 : 1;
      const start=front+(back ? run : 0), center=front+run/2;
      const tilt=-sign*Math.atan2(rise,run), len=Math.hypot(rise,run);
      const up=j=>y+rise*j, along=j=>start+sign*run*j;
      solid(x,up(.5)-.127,center,1.03,.185,len,wallShade,iron,tilt);
      for (let j=0;j<9;j++) {
        solid(x,up((j+.5)/9),along((j+.5)/9),1.018,rise/9,run/9+.003,pier);
        solid(x,up((j+1)/9)-.028,along(j/9),1.027,.05,.044,edge,iron);
      }
      for (const side of [-.49,.49]) {
        solid(x+side,up(.5)+.978,center,.046,.049,len,edge,iron,tilt);
        for(let j=0;j<10;j++)
          solid(x+side,up(j/9)+.474,along(j/9),.027,1.012,.027,rail,iron);
      }
    }
  }
  solid(-(wing+span)/2,(bottom+escape)/2,tFront+recess/2,wing-span,escape-bottom,recess,cream);
  solid(-wing/2,escape+.009,tFront+sideDepth/2,wing+.081,.076,sideDepth+.118,cap);
  solid(innerEdge/2,escape+.009,(tFront+tBack)/2,innerEdge+.071,.076,tBack-tFront+.122,cap);
  solid(-span*.5+.013,(escape+roof-.26)/2,landing+landingDepth*.5,span+.056,escape-roof+.26,landingDepth,cream);
  solid(-span*.5+.011,escape+.009,tFront-.51*reach,span+.153,.076,reach+.059,cap);
  const cheek=facade(0,tFront,-1,0);
  const header=facade(0,landing,-1,0);
  header.seam(.083,span*.53,roof-.17,escape-.24,.014);
  header.seam(span*.53+.071,span-.054,roof-.17,escape-.24,.014);
  for (let i=0;i<5;i++) {
    if (!left && !i) continue;
    const face=facade(0,tFront+(!left && i===1 ? 3.04 : recess),-1,0);
    const y=level(i)-.09;
    face.flat(.019,span+.01,y-.03,y+pitch-.03,.011,'#686661','#a9a69b');
    face.slab(.24,1.4,y,y+2.39,.074,.016,edge,rubber);
    face.flat(.314,1.326,y+.06,y+2.325,.086,'#686d6a');
    face.flat(.415,1.216,y+1.11,y+2.19,.096,'#3e505c','#617585',55);
    face.flat(.36,.386,y+.89,y+1.18,.109,rail);
    cheek.flat(span+.02,wing,y-.012,y+.006,.008,groove);
    if (!i) continue;
    const terrace=y-.052;
    const depth=!left && i===1 ? reach+.04 : landingDepth;
    solid(-span*.5,terrace-.15,landing+depth*.5,span+.052,.3,depth+.038,cream);
    solid(-span*.5,terrace-.299,landing+depth*.5,span-.061,.037,depth-.075,wallShade,iron);
    solid(-span*.5,terrace-.315,landing+.135,span+.01,.196,.3,cream);
    const run=landingDepth-.88, rise=pitch*.5, angle=-Math.atan2(rise,run);
    const mid=landing+.88+run*.5;
    const sx=-span+.465, side=sx+.396;
    solid(sx,terrace+rise*.5-.118,mid,.88,.178,Math.hypot(rise,run),wallShade,iron,angle);
    for (let j=0;j<8;j++)
      solid(sx,terrace+rise*(j+.5)/8,landing+.88+run*(j+.5)/8,.846,rise/8,run/8+.008,wallShade,iron);
    solid(side,terrace+rise*.5+.79,mid,.044,.038,Math.hypot(rise,run),rail,iron,angle);
    for(const t of [.02,.48,.955])
      solid(side,terrace+rise*t+.397,landing+.88+run*t,.035,.792,.035,rail,iron);
    solid(-span+.068,terrace-.306,tFront-.053,.128,.694,.195,cream);
    const z=landing+.057;
    const high=terrace+1.093;
    solid(-span*.5,high,z,span-.053,.054,.056,rail,iron);
    solid(-span+.064,high,z+reach*.5,.062,.054,reach+.033,rail,iron);
    if (i===4) {
      solid(-span*.5,terrace+.472,landing+.038,span+.044,.946,.177,cream);
      header.flat(span*.508,span*.508+.021,terrace-.274,terrace+.921,.061,groove);
      for (const x of [.18,span*.54,span-.074])
        solid(-x,terrace+.983,z,.035,.207,.034,edge,iron);
    } else {
      solid(-span*.5,terrace+.058,z,span-.033,.037,.042,rail,iron);
      for (let j=0;j<=20;j++) {
        const x=-.053-(span-.117)*j/20;
        const main=j%5===0;
        solid(x,terrace+(main ? .496:.568),z,main ? .041:.022,main?1.188:1.013,main ? .046:.027,rail,iron);
        if (main) solid(x,terrace-.064,z-.073,.082,.16,.04,edge,iron);
      }
    }
    solid(-span+.059,terrace+.056,z+reach*.5,.039,.038,reach-.029,rail,iron);
    for (let j=1;j<=13;j++) {
      const width=j===13 ? .039 : .022;
      solid(-span+.063,terrace+.569,z+(reach-.064)*j/13,width,1.018,width,rail,iron);
    }
  }
  const outsideTower=facade(-wing,tFront,0,1);
  for (let i=1;i<6;i++)
    outsideTower.flat(0,sideDepth,level(i)-.018,level(i),.011,groove);
  outsideTower.seam(.08,sideDepth-.08,level(5)+.039,escape-.212);

  // 外側の入口と地図にある突出部。二棟で位置も奥行きも異なる。
  const outer=facade(width,jog,0,-1), back=facade(backWidth,depth,0,-1);
  if (left) {
    panels(outer,0,jog-.178,3);
    // A2号館の外側は玄関の上にだけ腰壁と横長の連窓が並ぶ。
    const a=jog-plan[9][1]-.13, b=jog-plan[10][1]+.13;
    for (let i=1;i<5;i++) {
      const y=level(i), t=y+sash;
      outer.slab(a-.14,b+.14,y-.51,t+.066,.08,.008,cream);
      outer.flat(a,b,y-.32,y+.46,.102,brick[i%3],brick[i%3],255);
      outer.flat(a,b,y+.58,t-.097,.1,rubber);
      for (let j=0;j<6;j++) {
        const x=a+(b-a)*j/6;
        outer.flat(x+.036,x+(b-a)/6-.043,y+.622,t-.16,.116,'#304956',glass[(i+j)%6],lights[i*2+j]);
        outer.flat(x+.036,x+(b-a)/6-.043,t-.582,t-.55,.139,rail);
      }
      outer.slab(a-.02,b+.02,y+.495,y+.595,.164,.086,pier,edge);
    }
    panels(back,.178,depth-jog,2);
    const e1=plan[4][0],e2=plan[6][0],fold=plan[5][1],end=plan[4][1];
    solid((e1+outsideCut-.23)/2,(bottom+roof-.034)/2,(end+jog)*.5,e1-outsideCut+.23,roof-bottom-.034,end-jog,cream);
    solid((e2+e1)/2,(bottom+roof-.034)/2,(fold+jog)*.5,e2-e1,roof-bottom-.034,fold-jog,cream);
    const extension=facade(e2,jog,-1,0);
    extension.slab(.018,e2-width,bottom,floor-.141,.016,-.02,foot);
    const extWidth=e2-width;
    for (let j=1;j<6;j++) extension.flat(j*extWidth/6-.015,j*extWidth/6+.014,floor-.14,roof-.08,.016,groove);
    for (let i=1;i<5;i++) {
      const y=level(i)+.57, m=extWidth*.62;
      extension.flat(.09,extWidth-.105,level(i)-.018,level(i),.019,groove);
      extension.slab(m-.56,m+.56,y,y+1.18,.114,.005,rail,wallShade);
      extension.flat(m-.484,m+.484,y+.062,y+1.101,.136,'#344451','#566775',lights[i+6]);
    }
    solid((width+e2)/2,roof+.008,jog,(e2-width)+.153,.101,.116,cap);
    solid(e2,roof+.008,(jog+fold)/2,.124,.101,fold-jog+.08,cap);
    const antenna=plan[14][0]-.75;
    cyl(g,hand*antenna,escape+1.92,tFront+.67,.029,.057,3.9,rail,6);
    cyl(g,hand*antenna,escape+.35,tFront+.67,.113,.14,.79,edge,8);
  } else {
    panels(outer,0,jog-.178,2,[[.58,1.19,1,true]]);
    panels(back,.178,depth-jog,3);
    const p=plan[3][0], end=plan[4][1];
    solid((p+outsideCut-.236)/2,(bottom+roof-.034)/2,(jog+end)/2,p-outsideCut+.236,roof-bottom-.034,end-jog,pier);
    solid((p+outsideCut)/2,roof+.01,(jog+end)/2,p-outsideCut+.11,.102,end-jog+.132,cap);
    const ext=facade(p,end,0,-1);
    for(let i=0;i<5;i++) ext.flat(0,end-jog,level(i)-.015,level(i),.01,groove);
    const service=facade(p,jog,-1,0);
    service.seam(.144,p-width-.14,.28,roof-.172,.012);
  }
  const entry=left ? outer : back;
  const center=left ? jog-(plan[9][1]+plan[10][1])*.5 : depth-(plan[5][1]+plan[7][1])*.5;
  const threshold=left ? -.592 : -.024;
  entry.slab(center-1.51,center+1.51,threshold,threshold+2.57,.089,.004,wallShade);
  entry.flat(center-1.41,center+1.41,threshold+.065,threshold+2.48,.097,rubber);
  for (let i=0;i<4;i++) {
    const u=center-1.356+i*.691;
    entry.flat(u,u+.637,threshold+.139,threshold+2.12,.112,'#3f5055','#678190',left?206:93);
    entry.flat(u,u+.637,threshold+2.18,threshold+2.431,.112,'#71828c','#95a2a4',left?206:93);
  }
  for (const dx of [-.104,.104])
    entry.slab(center+dx-.018,center+dx+.018,threshold+.77,threshold+1.3,.197,.105,rail);

  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
  geo.setAttribute('roomLight',new THREE.Uint8BufferAttribute(lighting,1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  add(g,geo,null);
}
