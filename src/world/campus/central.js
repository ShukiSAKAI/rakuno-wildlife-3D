// 中央館。南東の入口を手前、国道側を奥に置く。南東は一階分高い。
// 地図の辺から建物の基準を求めるので、隣の渡り廊下との接続は動かさない。
export default function build(k) {
  const { THREE, parts, section, box, cyl, add, block, heightAt, offset } = k;
  const tower = parts.get(704);
  if (!tower || tower.b.name !== '中央館' || tower.pts.length !== 13) {
    throw Error('中央館の地図の輪郭を確認してください');
  }
  const {pts, base, h:roof, totalHeight:top} = tower;
  const [x0,z0] = pts[4], [x1,z1] = pts[6];
  const angle = Math.atan2(z0-z1,x1-x0);
  const cx=(x0+x1)/2, cz=(z0+z1)/2;
  const half=Math.hypot(x1-x0,z1-z0)/2;
  const length=Math.hypot(x0-pts[2][0],z0-pts[2][1]);
  const g=section('中央館　両側の入口と屋上',cx,cz,angle,base);
  const winter=section('中央館　ひさしと軒下の雪',cx,cz,angle,base);
  winter.seasons=['winter'];
  winter.mode='plain';

  // 入口前の勾配に合わせる。高さは屋上との段差を決める本編の基礎から測る。
  const ground=(x,z)=>heightAt(...offset(g,x,z))-base;
  const highFloor=Math.max(...[-4,0,4].flatMap(x=>[ground(x,0),ground(x,1.85)]))+.07;
  const lowFloor=Math.max(...[-4,0,4].flatMap(x=>[ground(x,-length),ground(x,-length-2)]))+.06;
  const edge=4.62;
  const wall='#e5ad87', pier='#eab48e', joint='#bc8464', lip='#976751';
  const dark='#26252a', rail='#333137', grout='#9f6753';
  const bricks=['#bd8b7b','#bc8779','#b78075','#bb8470'];
  const panes=['#8fa9b2','#708d9e','#96b0b9','#839dab','#7696a5','#91abb1'];
  const floors=['#566772','#839da5','#7698a2','#96afb6','#91acb5','#839fad','#91b1b9','#9ab8bf','#94afb7','#9dbbc2'];
  const lights=[63,132,203,96,179,76,121,222,106,154,92,188];
  const glow=(level,i)=>lights[(level*5+i*7+12)%lights.length];
  const noise=(n)=>Math.sin(41.873*n+1.354)*.5+.5;
  const tintCache=new Map();
  function paint(color) {
    if(typeof color!=='string') return color;
    if(!tintCache.has(color))tintCache.set(color,new THREE.Color(color));
    return tintCache.get(color);
  }
  function shade(color,m){return paint(color).clone().multiplyScalar(m)}
  function mix(a,b,v){return paint(a).clone().lerp(paint(b),v)}

  // 壁、窓の奥行き、見切りを小さな四角形で作る。夜間照明の値ごとに頂点をまとめる。
  const groups=new Map();
  function quad(a,b,c,d,bottom,upper=bottom,light=0,section=g){
    const key=section===winter ? -1 : light;
    if(!groups.has(key)) groups.set(key,{section,light,xyz:[],rgb:[]});
    const {xyz,rgb}=groups.get(key);
    const lo=paint(bottom),hi=paint(upper);
    xyz.push(...a,...b,...d,...b,...c,...d);
    for(const color of [lo,lo,hi,lo,hi,hi])rgb.push(color.r,color.g,color.b);
  }
  function triangle(a,b,c,col){
    const {xyz,rgb}=groups.get(0), value=paint(col);
    xyz.push(...a,...b,...c);
    for(let i=0;i<3;i++)rgb.push(value.r,value.g,value.b);
  }
  function finish(){
    for(const {section,light,xyz,rgb} of groups.values()){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
      geo.computeVertexNormals();
      add(section,geo,null,light);
    }
  }

  // 正面から見て右を x、壁から手前へ出る向きを d とする。四面とも表面の向きを保つ。
  function face(ox,oz,c,s,wide,id) {
    const rot=Math.atan2(s,c);
    const p=(x,y,d=0)=>[ox+c*x+s*d,y,oz-s*x+c*d];
    function plate(l,b,r,t,d,col,light=0,hi=col) {
      if(r-l<.0001 || t-b<.0001)return;
      quad(p(l,b,d),p(r,b,d),p(r,t,d),p(l,t,d),col,hi,light);
    }
    function bar(x,y,d,w,h,depth,col,light=0,section=g) {
      box(section,...p(x,y,d),w,h,depth,col,rot,0,0,light);
    }
    function stop(x,d,w,depth,y1,y2){
      const [u,,v]=p(x,0,d);
      block(g,u,v,w,depth,y1,y2,rot);
    }
    return {id,wide,p,plate,bar,stop};
  }
  const south=face(0,0,1,0,half,0);
  const north=face(0,-length,-1,0,half,1);
  const east=face(half,-length/2,0,1,length/2,2);
  const west=face(-half,-length/2,0,-1,length/2,3);

  // 低い側が一階。高い側の玄関は一階上で、上に八段の連続窓がある。
  // 側面の窓は左右端が非対称。北東面で見える左の通気口と右の細窓を残す。
  const rowTop=[lowFloor+2.96,highFloor+3.00];
  for(let i=0;i<8;i++) rowTop.push(highFloor+6.31+i*(roof-1.10-highFloor-6.31)/7);
  function bays(f,i){
    if(f===south)return [{x:0,w:edge*2,n:6,door:i===1}];
    if(f===north)return [{x:-7.08,w:3.05,n:2},{x:0,w:edge*2,n:6,door:i===0},{x:7.08,w:3.05,n:2}];
    const list=[{x:-15.42,w:.93,vent:true}];
    // 反対側は、廊下が接続する区画に窓を重ねない。
    for(const x of [-12.98,-8.97,-5.60,-1.59,1.79,5.78,9.14]){
      if(f===east && x<-11 && i<2)continue;
      list.push({x,w:2.92,n:2});
    }
    if(f===east || i>3)list.push({x:12.30,w:1.41,n:1});
    return list;
  }
  // 目地には角度によって消える程度の陰影を付け、広い面だけを縦に割る。
  function panels(f,l,r,b,t,level,acrossWindow){
    if (r-l<.001 || t-b<.001) return;
    const {plate,wide}=f;
    const cuts=[l,r];
    const colWidth=f.id<2 ? (half-edge)/4 : 2.15;
    for(let j=1;j<20;j++){
      const x=wide-j*colWidth;
      if(x<0 || (f.id<2 && j>4))break;
      for(const q of [-x,x])if(l+.15<q && q<r-.15)cuts.push(q);
    }
    cuts.sort((a,b)=>a-b);
    for(let j=1;j<cuts.length;j++){
      const x=cuts[j-1],y=cuts[j];
      const mat=shade(wall, .978+.04*noise(Math.round((x+y)*.6)+level*.102+f.id));
      const depth=level<2 ? .87 : level>7 ? .958 : .925;
      plate(x,b,y,t,0,shade(mat,depth),0,mat);
      if(j>1)plate(x-.009,b,x+.009,t,.011,shade(joint,1.09));
    }
    if(!acrossWindow && t-b>.22){
      plate(l,b,r,b+.024,.012,lip);
      plate(l,b+.024,r,b+.081,.012,shade(wall,.8),0,shade(wall,.92));
    }
  }

  function reveal(f,l,b,r,t,depth){
    const {p,plate}=f;
    const back=-depth;
    quad(p(l,b),p(r,b),p(r,b,back),p(l,b,back),rail,dark);
    quad(p(r,b),p(r,t),p(r,t,back),p(r,b,back),lip,dark);
    quad(p(r,t),p(l,t),p(l,t,back),p(r,t,back),dark);
    quad(p(l,t),p(l,b),p(l,b,back),p(l,t,back),lip,dark);
    plate(l,b,r,t,back,dark);
  }
  function glazing(f,bay,b,t,i,j) {
    const {plate,p}=f;
    const {x,w,n,vent}=bay;
    const l=x-w/2,r=x+w/2;
    const room=glow(i,j+f.id*2);
    reveal(f,l,b,r,t,.123);
    const line=t-.12;
    // 窓上の濃い水切りを外へ少し張り出す。
    quad(p(l,line,-.052),p(r,line,-.052),p(r,t,.05),p(l,t,.05),'#28242a','#484047');
    if(vent){
      plate(l+.065,b+.05,r-.065,line-.025,-.096,'#161b1e');
      const bands=i<4 ? 15 : 6;
      for(let k=1;k<=bands;k++){
        const y=b+.07+k*(line-b-.17)/(bands+1);
        plate(l+.08,y,r-.08,y+.032,-.07,'#484345');
      }
      return;
    }
    const split=b+(i===0? .31:.80), step=w/n;
    for(let k=0;k<n;k++){
      const a=l+k*step+(k===0? .078:.042),e=l+(k+1)*step-(k===n-1? .078:.042);
      const sill=bricks[(j+Math.floor(k/2)+i)%bricks.length];
      const glass=mix(floors[i],panes[(j+i+k+f.id)%panes.length],i===0? .23:.4);
      const lit=f===south && (i===2 || i===4) ? (k===1 || k===2 ? 96:154) : room;
      const blind=(i===3 && f===south) || (i<6 && (j*5+k+i*3+f.id)%13===1);
      const tone=blind ? mix(glass,'#e3e5db',.52) : glass;
      plate(a,b+.049,e,split-.032,-.098,sill,255);
      plate(a,split+.043,e,line-.035,-.093,shade(tone,.83),lit,shade(tone,1.095));
      if(i<2 || (i<5 && f===south)){
        // 窓ごとに異なるブラインドの下端と細い枠。
        const band=blind ? split+.18 : line-.105;
        plate(a,band,e,band+.034,-.073,blind?'#d4cfbf':'#556269');
        if(i===0)plate(a,split+.21,e,split+.278,-.063,rail);
      }
    }
    quad(p(l,b,.015),p(r,b,.015),p(r,b+.055,-.078),p(l,b+.055,-.078),'#41363a');
  }

  function entrance(f,floor,t) {
    const {bar,plate,p,stop}=f;
    const upper=f===south;
    const canopyW=upper ? 11.05 : 7.2;
    const reach=upper ? 2.05 : 2.70;
    const soffit=floor+3.02;
    reveal(f,-edge,floor,edge,t,.202);
    // 中央の二枚が引き戸。暗い枠に、奥のガラス越しに見える帯を重ねる。
    const divisions=[-edge,-3.10,-1.82,-.91,0,.91,1.82,3.10,edge];
    for(let i=1;i<divisions.length;i++){
      const a=divisions[i-1]+.05,b=divisions[i]-.05;
      const door=Math.abs((a+b)/2)<1;
      const front=door ? .053 : -.107;
      const band=door ? '#83938c' : '#68797b';
      plate(a,floor+.14,b,floor+2.31,front,'#4b4c49',i===2 || i===7?111:212,band);
      plate(a,floor+2.44,b,t-.07,-.122,'#988f74',169,'#6f7676');
      plate(a,floor+.15,b,floor+.34,front+.016,'#3a3736');
      plate(a,floor+1.02,b,floor+1.073,front+.018,'#b8b6a6');
      if(door)bar((a+b)/2,floor+2.368,.048,b-a+.12,.127,.16,'#28272a');
    }
    for(const x of divisions){
      const sliding=Math.abs(x)<1.85;
      bar(x,floor+1.19,sliding? .072:-.114,.092,2.37,sliding? .18:.16,'#25262a');
    }
    for(const side of [-1,1]){
      bar(side*.20,floor+1.18,.166,.048,.52,.073,'#b9ad96');
      bar(side*1.86,floor+1.23,.09,.09,2.44,.23,'#303031');
      bar(side*2.97,floor+1.51,reach-.29,.146,3.02,.16,'#28272a');
      stop(side*2.97,reach-.29,.16,.17,floor-.4,soffit);
    }
    bar(0,floor+2.49,.012,3.93,.19,.33,dark);
    bar(0,floor+2.49,.20,.205,.094,.072,'#171c21');
    // 黒いひさしの鼻先と天井。入口側へ少し持ち上がる縁と、埋め込み照明。
    bar(0,soffit+.246,reach/2,canopyW,.50,reach,'#29272e');
    bar(0,soffit+.508,reach/2,canopyW+.044,.067,reach+.064,'#444148');
    bar(0,soffit+.033,reach+.008,canopyW,.082,.055,'#45444a');
    bar(0,soffit-.014,reach/2,canopyW-.19,.036,reach-.19,'#716760');
    for(let i=0;i<5;i++) {
      const x=(i-2)*(canopyW-.95)/4;
      bar(x,soffit-.043,reach*.71,.36,.033,.125,'#dfc796',228);
    }
    // 雪が入口の角からわずかにはみ出す。地面の雪とは別に冬だけ表示。
    bar(0,soffit+.565,reach/2,canopyW+.076,.084,reach+.139,'#f0f5f8',0,winter);
    for(let i=0;i<4;i++){
      const x=-canopyW/2+.14+i*.18;
      bar(x,soffit+.467+i*.018,reach+.061,.19,.15-i*.034,.09,'#e0ebf2',0,winter);
    }
    // 側方へ流れる地面を隠さず、柱の足元だけを水平な踏み面とする。
    const landingDepth=reach+.11;
    bar(0,floor-.35,landingDepth/2,edge*2+.34,.695,landingDepth,'#685552');
    bar(0,floor-.007,landingDepth/2,edge*2+.28,.037,landingDepth,'#765950');
    for(let x=-4.05;x<4.40;x+=.68)bar(x,floor+.014,landingDepth/2,.016,.008,landingDepth,'#554645');
    for(let i=1;i<=3;i++)bar(0,floor+.018,i*landingDepth/4,edge*2+.28,.009,.018,'#544446');
    const apronX=upper ? .69 : 0, apronW=upper ? 3.1 : 3.8;
    const lastD=upper ? 3.08 : 3.5;
    const at=(x,d)=>{const [u,,v]=p(x,0,d);return ground(u,v)};
    const l=apronX-apronW/2,r=apronX+apronW/2;
    quad(p(l,floor+.012,landingDepth),p(l,at(l,lastD)+.04,lastD),
         p(r,at(r,lastD)+.04,lastD),p(r,floor+.012,landingDepth),'#795c52');

    if(!upper)return;

    // 角を丸めた収納箱と小さい機器。通路は中央に確保する。
    function locker(x,w,col){
      const d=.84;
      bar(x,floor+.365,d,w,.69,.83,col);
      bar(x,floor+.078,d,w+.02,.14,.86,'#424846');
      const profile=[[-.42,.69],[-.42,.94],[-.32,1.075],[0,1.11],[.215,1.06],[.365,.91],[.43,.69]];
      for(let i=1;i<profile.length;i++){
        const [a,y]=profile[i-1],[b,z]=profile[i];
        const shadeCol=shade(col,.93+i*.022);
        quad(p(x-w/2,floor+y,d+a),p(x-w/2,floor+z,d+b),
             p(x+w/2,floor+z,d+b),p(x+w/2,floor+y,d+a),shadeCol);
      }
      for(const s of [-1,1]){
        const rim=profile.map(([a,y])=>p(x+s*w/2,floor+y,d+a));
        const pivot=p(x+s*w/2,floor+.79,d);
        for(let j=0;j<rim.length;j++){
          const a=rim[j],b=rim[(j+1)%rim.length];
          triangle(pivot,s>0?a:b,s>0?b:a,shade(col,.88));
        }
      }
      bar(x,floor+.67,d+.428,w-.13,.055,.057,'#4c5654');
      bar(x,floor+.35,d+.43,w*.55,.16,.025,'#a4b1ab');
      stop(x,d,w,.88,floor-.26,floor+1.10);
    }
    locker(-2.84,1.07,'#7b8782');
    locker(-3.94,.87,'#727d79');
    locker(3.90,1.15,'#79847f');
    bar(2.93,floor+.64,.77,.64,1.26,.65,'#adb9b5');
    bar(2.93,floor+1.10,1.105,.36,.13,.039,'#545f5c');
    stop(2.93,.77,.62,.65,floor-.26,floor+1.3);
    for(const side of [-1,1]){
      const x=side*4.9;
      bar(x,floor+.57,.70,.065,1.6,.063,'#a7b4b9');
      bar(x,floor+1.28,.70,.43,.63,.074,'#d4dbd7');
      bar(x,floor+1.38,.755,.225,.17,.031,'#586d88');
    }

    // 接地面まで裾を下げた積雪。入口の中心と道路側への通り道を開ける。
    for(const s of [-1,1]){
      const left=s<0?-10.2:2.33, right=s<0?-1.02:10.3;
      let prev=null;
      for(let i=0;i<=18;i++){
        const v=i/18, x=left+(right-left)*v;
        const d0=2.1+.08*noise(i+s),d1=d0+.38+.06*noise(i*2+s),d2=d1+.47+.13*noise(i+s);
        const cover=Math.pow(Math.sin(v*Math.PI),.58)*(.21+.13*noise(i+s));
        const row=[p(x,at(x,d0)-.055,d0),p(x,at(x,d1)+cover,d1),p(x,at(x,d2)-.089,d2)];
        if(prev){
          quad(prev[0],prev[1],row[1],row[0],'#d2e0eb','#e6eff8',0,winter);
          quad(prev[1],prev[2],row[2],row[1],'#edf3fa','#dce9f3',0,winter);
        }
        prev=row;
      }
    }
  }

  function facade(f){
    const {wide,bar,plate}=f;
    let bottom=-1.2;
    for(let i=f===south?1:0;i<10;i++){
      const t=rowTop[i], door=(i===1 && f===south) || (i===0 && f===north);
      const b=door ? (i===1?highFloor:lowFloor) : t-(i===0 ? 2.65 : 2.39);
      panels(f,-wide,wide,bottom,b,i,false);
      const arr=bays(f,i);
      let l=-wide;
      arr.forEach((bay,j)=>{
        const a=bay.x-bay.w/2,r=bay.x+bay.w/2;
        if(a<l || r>wide)throw Error('中央館の窓と壁の範囲が重なっています');
        panels(f,l,a,b,t,i,true);
        // 地面の高い側は一階の窓が埋まるので出さない。
        const loc=f.p(bay.x,0,.1);
        if(i===0 && f.id>1 && ground(loc[0],loc[2])>t-1.01) panels(f,a,r,b,t,i,true);
        else if(bay.door)entrance(f,b,t);
        else glazing(f,bay,b,t,i,j);
        l=r;
      });
      panels(f,l,wide,b,t,i,true);
      bottom=t;
    }
    panels(f,-wide,wide,bottom,roof,10,false);
    // 側面の張り出しは柱と換気口に合わせる。
    if(f.id>1){
      for(const x of [-10.98,-3.61,3.75,11.09]){
        const deep=f===west && x>10 ? .059 : .104;
        bar(x,roof*.5-.38,deep*.48,.94,roof+.76,deep,pier);
        for(const y of rowTop)plate(x-.47,y-.011,x+.47,y+.016,deep+.018,joint);
      }
      for(const d of [-1,1]){
        const x=d*(wide-.75);
        plate(x-.017,-.5,x+.017,roof,.015,joint);
      }
    }else{
      for(const s of [-1,1]){
        const x=s*(wide-.88);
        plate(x-.018,-.6,x+.018,roof,.019,lip);
        if(f===south){
          const start=s*(edge+.46);
          bar(start,roof*.5-.47,.026,.86,roof+.94,.079,pier);
          for(const y of rowTop)plate(start-.43,y-.016,start+.43,y+.018,.09,joint);
          // 窓の両脇は縦の分割に沿って控えめな雨筋を付ける。
          for(const y of [rowTop[2],rowTop[7],rowTop[9]]){
            for(let j=0;j<9;j++){
              const q=(wide-1.1-edge)*noise(j+s*.1+y)+edge+1;
              const a=s*q;
              plate(a-.035,y-.22-noise(y+j)*.78,a+.034,y-.014,.019,wall,0,shade(wall,.86));
            }
          }
        }
      }
    }
    const front=f.id<2;
    const gap=front?edge:10.48;
    const n=front?3:6;
    const span=2*gap/n;
    for(let j=0;j<n;j++){
      const a=-gap+j*span;
      plate(a+.105,roof-.76,a+span-.105,roof-.12,.033,'#b47462',255);
    }
  }

  function crown(f){
    const {wide,bar,stop,plate}=f;
    const front=f.id<2, gap=front ? edge : 10.48;
    const thickness=front ? .77 : .68;
    const limit=front ? wide : wide-.77;
    const rise=top-roof;
    const beams=front ? 1 : 3;
    const columns=[[-limit,-gap],[gap,limit]];
    if(!front)columns.push([-4.15,-3.12],[3.18,4.21]);
    for(const [l,r] of columns){
      const x=(l+r)*.5;
      const w=r-l;
      bar(x,roof+rise*.5,-thickness*.5,w,rise,thickness,front?wall:pier);
      // 国道側の壁とその折り返しには本編の判定がある。
      if(f!==north) {
        const from=f===west && l===-limit ? l+2.21 : l;
        const to=f===east && r===limit ? r-2.21 : r;
        stop((from+to)*.5,-thickness*.5,to-from,thickness,roof,top);
      }
      for(const y of [roof+.046,top-.38])plate(l,y,r,y+.027,.013,joint);
    }
    const beamCenters=front?[[-gap,gap]]:[[-gap,-4.15],[-3.12,3.18],[4.21,gap]];
    for(let i=0;i<beams;i++) {
      const [a,b]=beamCenters[i];
      const deep=front? .54:.46;
      const x=(a+b)*.5,w=b-a;
      bar(x,top-.568,-thickness*.48,w,1.065,deep,wall);
      bar(x,top-1.068,-thickness*.48,w-.012,.117,deep+.025,lip);
      bar(x,roof+.098,-thickness*.48,w,.196,thickness,grout);
      bar(x,roof+.212,-thickness*.48,w,.048,thickness+.022,lip);
    }
    bar(0,top-.012,-thickness*.49,2*limit,.084,thickness+.028,'#977662');
  }
  // 屋上の床と二つの機器は、本編の着地判定と高さをそろえる。
  function rooftop(){
    const site=k.sites.find(o=>o.model==='centralRoof');
    for(const z of [-10.9,-4.5]){
      const [u,v]=site?k.local(g,site.x+9.29*site.c+z*site.s,site.z-9.29*site.s+z*site.c):[9.29,z-length/2];
      box(g,u,roof+.14,v,4.11,.28,2.30,'#6f7778');
      box(g,u,roof+.842,v,3.88,1.18,2.09,'#b5b6ad');
      box(g,u,roof+1.435,v,3.94,.10,2.19,'#e4dace');
      for(const s of [-1,1])for(let j=0;j<4;j++)box(g,u,roof+.49+j*.195,v+s*1.06,3.1,.094,.047,'#737772');
    }
    // 低い縁の内側に収め、発着位置と上を飛ぶ視点は空けておく。
    for(const x of [-8.6,-4.3,4.3,8.6])box(g,x,roof+.014,-length/2,.035,.028,length-2,'#7b8882');
    cyl(g,half-.54,top+1.32,-9.36,.019,.039,2.69,'#797576',6);
    cyl(g,half-.54,top+.18,-9.36,.09,.13,.44,'#656768',8);
  }

  function westBank() {
    // 室外機の先から渡り廊下の柱の手前まで。格子は壁寄りで少し高くし、歩道側で地面に戻す。
    const slope=(i,j)=>{
      const u=-half-.17-i*.642,v=-10.15+j*.49;
      return [u,ground(u,v)+.045+.24*(j/10)*(1-i/5),v];
    };
    const lift=([x,y,z],h)=>[x,y+h,z];
    const foot=([x,,z])=>[x,ground(x,z)-.06,z];
    const end=(p,q)=>quad(foot(p),foot(q),q,p,'#817f71','#a4a293');
    const rim=(p,w=0)=>[p[0]+w,p[1]+.11,p[2]];
    for(let i=0;i<5;i++)for(let j=0;j<10;j++){
      const a=slope(i,j),b=slope(i+1,j),c=slope(i+1,j+1),d=slope(i,j+1);
      const moss=noise(i+j*4);
      const tint=mix('#b8b5a5','#918c80',moss);
      quad(a,b,c,d,tint);
      if(j===0)end(a,b);
      if(j===9)end(c,d);
      if(i===4)end(b,c);
      if(i===0){
        // 壁沿いだけに細い斜めの縁を残す。
        quad(a,d,rim(d),rim(a),lip,joint);
        quad(rim(a,.18),rim(a),rim(d),rim(d,.18),pier);
        if(j===0)end(rim(a,.18),rim(a));
        if(j===9)end(rim(d),rim(d,.18));
      }
      // 格子に使った二つの三角形に沿わせる。地面の折れ目でも中の草が埋まらない。
      const cell=(u,v)=>[a[0]+(b[0]-a[0])*u,
        a[1]+(b[1]-a[1])*u+(d[1]-a[1])*v+Math.max(0,u+v-1)*(a[1]-b[1]+c[1]-d[1])+.022,
        a[2]+(d[2]-a[2])*v];
      const bed=[cell(.14,.17),cell(.86,.17),cell(.86,.83),cell(.14,.83)];
      quad(...bed,mix('#40593e','#68764b',moss));
      // 校舎の上向きの面は冬に白くなる。壁寄りで雪からのぞく部分だけを軒下と同じ冬用の面に描く。
      if(j>=[1,2,3,6,10][i]){
        const gap=.19+.09*moss;
        quad(...[cell(gap,gap),cell(.8,gap),cell(.83,.82),cell(.17,.78)].map(p=>lift(p,.018)),
             mix('#425043','#62674e',moss),mix('#59604e','#7b7b61',moss),0,winter);
      }
    }
    // 低い壁の換気設備と配管。つながる廊下の角柱は別の建物で作る。
    for(const [u,z] of [[-half,-10.76],[-half,-35.53]]){
      const y=ground(u,z)+1.57;
      const x=z+length/2;
      west.bar(x,y,.23,.98,.87,.46,'#bdb8aa');
      west.bar(x-.05,y,.467,.75,.68,.062,'#45494a');
      for(let j=-3;j<=3;j++)west.bar(x-.05,y+j*.078,.504,.71,.025,.026,'#9f9d8e');
      west.bar(x+.49,y+.57,.12,.075,.82,.11,'#ded6bb');
      west.bar(x-.22,y+.96,.12,1.50,.078,.115,'#ddd4c1');
      for(const s of [-1,1])west.bar(x+.31*s,y-.468,.27,.079,.096,.54,'#645e58');
    }
  }

  // 内部の核は外壁から下げ、窓の見込みと入口のガラスを埋めない。
  box(g,0,(roof-1.06)/2,-length/2,2*half-.51,roof+.94,length-.51,wall);
  box(g,0,roof-.039,-length/2,2*half-.014,.078,length-.014,'#93a49a');
  for(const f of [south,north,east,west]){
    facade(f);
    crown(f);
  }
  rooftop();
  westBank();
  finish();
}
