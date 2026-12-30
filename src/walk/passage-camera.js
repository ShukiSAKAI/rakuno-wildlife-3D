import { cameraReach, clearCameraWall, pointInPoly } from "../world/building-space.js";
import { roofHeight as ordinaryRoof } from "../world/farm-roof.js";

// 橋と支柱、壁の角を一度だけ整理する。向きと倍率は散歩側が決める。
// 屋根を透かせる場合は、壁を避けるために縮めていた距離を元に戻す。
export function createPassageCamera({bridge, obstacles, walls, camera, cellAt, heightAt, insideBuilding3D, roofScreens, roofHeight = ordinaryRoof}) {
  if (!bridge?.fp || !obstacles) return null;
  return passageCamera(bridge, obstacles, walls);

  function walkCornerLimits(walls,span){
    const bins=new Map(), size=10, key=(x,z)=>x*50000+z;
    const sharp=Math.sin(Math.PI/30);
    for(const f of walls){
      if(!f.solid||f.pts.length<3)continue;
      const pts=f.pts,n=pts.length-Number(pts[0][0]===pts.at(-1)[0]&&pts[0][1]===pts.at(-1)[1]);
      if(n<3)continue;
      let area=0;
      for(let i=0;i<n;i++){
        const [a,b]=pts[i],[c,d]=pts[(i+1)%n];
        area+=a*d-b*c;
      }
      for(let i=0;i<n;i++){
        const [x,z]=pts[i],a=pts[(i+n-1)%n],b=pts[(i+1)%n];
        let ax=a[0]-x,az=a[1]-z,bx=b[0]-x,bz=b[1]-z;
        const al=Math.hypot(ax,az),bl=Math.hypot(bx,bz);
        if(al<.001||bl<.001)continue;
        ax/=al;az/=al;bx/=bl;bz/=bl;
        if((bx*az-bz*ax)*Math.sign(area)<sharp)continue;
        // 廊下と柱の周りはすでに専用の輪郭と高さで処理している。
        if(x>span.fp.minX-2&&x<span.fp.maxX+2&&z>span.fp.minZ-2&&z<span.fp.maxZ+2)continue;
        const cell=key(Math.floor(x/size),Math.floor(z/size));
        let bin=bins.get(cell);
        if(!bin)bins.set(cell,bin=[]);
        bin.push({x,z,ax,az,bx,bz,top:roofHeight(f,x,z)});
      }
    }
    // 外壁の端を横切る視線だけ。角の際を越すときは、まず壁に沿ってカメラを寄せる。
    // 既存の衝突検査に渡す前に目標を同じ量だけ横へ逃がし、向きは一定に保つ。
    let slideX=0,slideZ=0,px=NaN,pz=NaN;
    let oldU,oldV,armed=null,earlier=1.36;
    return function limit(t,dir,full,lift,dt,prev){
      const n=Math.hypot(dir.x,dir.z),u=-dir.x/n,v=-dir.z/n;
      const dx=t.x-px,dz=t.z-pz;
      px=t.x;pz=t.z;
      const du=u-oldU,dv=v-oldV,tracking=armed;
      oldU=u;oldV=v;armed=null;
      if(!Number.isFinite(dx)||Math.abs(dx)+Math.abs(dz)>1||!Number.isFinite(prev))slideX=slideZ=0;
      if(n<.6||full>9||full<2||!(dt>0)){slideX=slideZ=0;return full;}
      const start=Math.floor((t.x-10)/size),south=Math.floor((t.z-10)/size);
      let cap=full,ex=0,ez=0;
      const last=Math.min(prev,full);
      const rise=(lift/full-dir.y)/n;
      for(let i=start;i<=start+2;i++)for(let j=south;j<=south+2;j++){
        const points=bins.get(key(i,j));if(!points)continue;
        for(const q of points){
          const ca=q.ax*u+q.az*v,cb=q.bx*u+q.bz*v;
          const along=Math.max(ca,cb);
          if(along<(camera.aspect>0&&camera.aspect<.75&&full>6 ? .025 : .06))continue;
          const ax=ca>cb?q.ax:q.bx,az=ca>cb?q.az:q.bz;
          const sign=az*(ca>cb?q.bx:q.ax)-ax*(ca>cb?q.bz:q.az)>0?-1:1;
          const nx=az*sign,nz=-ax*sign;
          const ahead=(q.x-t.x)*ax+(q.z-t.z)*az;
          if(ahead<.02||ahead>n*full+.24||q.top+.3<t.y+rise*ahead)continue;
          const side=(t.x-q.x)*nx+(t.z-q.z)*nz;
          const cross=u*nx+v*nz;
          if(cross<-.46)continue;
          const atEdge=side+cross*ahead/along;
          // 直角の隅の横で、壁の端から壁面へ振り向くとき。
          // 歩行中には開始しない。補正の途中で歩き始めた場合は同じ壁に沿って戻す。
          const walking=Math.abs(dx)+Math.abs(dz),carrying=tracking===q;
          if(side<-.5&&side>-(n*full+1.5)&&ahead>.26&&cross>.06&&
             walking<(carrying?.5:.00001)&&Math.abs(q.ax*q.bx+q.az*q.bz)<.04){
            const turn=du*ax+dv*az;
            if(carrying||(turn>1e-6&&turn<.22&&slideX===0&&slideZ===0)){
              // 停止したときの距離は従来と同じ。壁の先を通る区間と壁面を分ける。
              const tangent=n*along,near=Math.max(.02,(ahead-.25)/tangent);
              // 30回/秒では少し早く壁を避け、60回/秒以上なら横へずれる前に距離を縮める。
              // 更新間隔が交互に変わっても同じ旋回中は避け始めた範囲を保つ。
              const narrow=camera.aspect>0&&camera.aspect<.75;
              const pace=Math.min(1,Math.max(0,(1/30-dt)*60));
              const width=narrow&&turn>1e-6?Math.max(carrying?earlier:1.36,5-3.64*pace+2.4*Math.max(0,full-6)):1.36;
              const aim=atEdge<-1?Math.max(.02,ahead/tangent-.24)
                :near+Math.max(0,atEdge-.19)*(full-near)/width;
              if(aim<full&&near<full&&(Math.abs(turn)>1e-6||last>aim+.006||(carrying&&walking>.00001))){
                const rangeScale=Math.max(1,(full/5)**1.43);
                const speed=(narrow?1.035+.515*pace:1)*Math.max(7.3,9-1.8*Math.max(0,ahead-.8)+7*Math.max(0,.52-ahead));
                const step=Math.max(Math.min(20+(narrow ? .65*Math.max(0,full-6) : 0),rangeScale*speed)*dt,8.3*turn*rangeScale);
                let d=Math.max(aim,last-step);
                if(d>aim){
                  // 隅をかすめる間は、レンズの向きと主人公への線に必要な余白を比べる。
                  // 先の壁へ押し出さず、今いる壁の外へ注視点とレンズを一緒に動かす。
                  const sight=Math.max(0,(.245-side*along)/cross-ahead,
                    n*d*(along-(ahead-.03)*cross/(.03-side)));
                  const lateral=n*cross,space=ahead-.245;
                  const limit=.72*Math.max(1,full/5),ratio=.44;
                  const maxShift=Math.min(limit,ratio*Math.hypot(space,d*lateral));
                  let shift=Math.min(sight,Math.max(0,d*tangent-space),Math.max(tangent,.9)*(d-aim));
                  if(shift>maxShift){
                    // 横移動の上限を超える場合は、上限に合う距離を計算し直す。
                    // (d*tangent-space)^2 = ratio^2 * (space^2 + (d*lateral)^2)
                    const den=tangent*tangent-ratio*ratio*lateral*lateral;
                    const top=den>0?space*(tangent+ratio*Math.sqrt(tangent*tangent+(1-ratio*ratio)*lateral*lateral))/den:Infinity;
                    d=Math.max(aim,Math.min(d,(space+limit)/tangent,top));
                    shift=Math.min(limit,ratio*Math.hypot(space,d*lateral),tangent*(d-aim));
                  }
                  if(d<=cap&&shift>0){ex=-ax*shift;ez=-az*shift;}
                }
                earlier=width;armed=q;
                cap=Math.min(cap,d);
                continue;
              }
            }
          }
          if(along<.06||atEdge>3.6||atEdge< -1)continue;
          const near=Math.max(.02,(ahead-.25)/(along*n));
          // 残り距離と横断速度から、角に届く前に必要な分だけ寄せる。
          const lateral=Math.max(0,-(nx*dx+nz*dz)/dt);
          const speed=7.32;
          const slope=(full-near)/1.36;
          const ramp=lateral>.31?Math.min(slope,1.42):slope;
          const aim=near+Math.max(0,atEdge-.19)*ramp;
          if(aim>=full&&atEdge>=.24)continue;
          const from=Math.hypot(last*n,slideX,slideZ);
          const radius=Math.max(aim*n,from-speed*dt);
          let d=Math.min(full,radius/n);
          let shift=.245-atEdge;
          if(shift>0&&d>near+.001){
            // 壁から23cmを確保した時点でプレイヤーの真後ろへ滑らかに戻す。
            shift=Math.min(shift,Math.sqrt(Math.max(0,radius*radius-near*near*n*n)));
            if(shift>.72||shift>radius*.56)d=aim;
            else if(d<=cap){
              ex=nx*shift;ez=nz*shift;
              d=Math.max(near,Math.sqrt(Math.max(0,radius*radius-shift*shift))/n);
            }
          }
          cap=Math.min(cap,d);
        }
      }
      const decay=Math.exp(-dt*29);
      slideX=ex||slideX*decay;slideZ=ez||slideZ*decay;
      if(Math.abs(slideX)+Math.abs(slideZ)<.0003)slideX=slideZ=0;
      t.x+=slideX;t.z+=slideZ;
      return cap;
    }
  }
  function flatWallSlide(t,dir,full,lift,dt,prev,clear,turn) {
    // 速い旋回や長い視点では、横に逃がす量が増えすぎる前に手前へ戻す。
    const ease=Math.min(prev,full)-Math.max(9*dt,7*turn*Math.max(1,full*full/25));
    if(!(ease>clear && dt>0) || clear<=.02 || full>9 || full<2)return clear;
    const n=Math.hypot(dir.x,dir.z);
    if(n<.6)return clear;
    if(!Number.isFinite(prev)&&Math.abs(Math.hypot(camera.position.x-t.x,camera.position.z-t.z)-full*n)>.35)return clear;
    // cameraReach は衝突点から24cm戻し、50cmの区間を7回二分する。
    const hit=clear+.24, x=t.x-dir.x*hit, z=t.z-dir.z*hit;
    for(const f of cellAt(x,z)){
      if(!f.solid || t.y+Math.max(0,lift-dir.y*full)+.3>=f.top)continue;
      const ring=f.pts;
      for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const [a,b]=ring[j], dx=ring[i][0]-a,dz=ring[i][1]-b;
        const len=Math.hypot(dx,dz);
        if(len<=1)continue;
        const u=dx/len,v=dz/len;
        const along=(t.x-a)*u+(t.z-b)*v;
        const tail=along-(dir.x*u+dir.z*v)*(full+.24);
        if(Math.min(along,tail)<.5 || Math.max(along,tail)>len-.5)continue;
        const side=(t.x-a)*v-(t.z-b)*u;
        const nx=v*Math.sign(side),nz=-u*Math.sign(side);
        const q=dir.x*nx+dir.z*nz;
        if(q<=0 || Math.abs(Math.abs(side)/q-hit)>.004)continue;
        // 壁に沿う分だけ残す。壁の方向には進めない。別の壁に当たるなら元の判定を守る。
        const shift=Math.min(q*(ease-clear),.72,.31*n*ease,.48*n*clear);
        const moved={x:t.x+nx*shift,y:t.y,z:t.z+nz*shift};
        const d=clear+shift/q;
        if(insideBuilding3D(moved.x,moved.y,moved.z))return clear;
        const limit=cameraReach(moved,dir,full,lift,insideBuilding3D);
        if(limit<d-.004)return clear;
        if(t.y+(lift/full-dir.y)*d<heightAt(moved.x-dir.x*d,moved.z-dir.z*d)+.5)return clear;
        t.x=moved.x;t.z=moved.z;
        return Math.min(d,limit);
      }
    }
    return clear;
  }
  function passageCamera(span, blocks, walls) {
    let throughRoof = false;
    let oldX,oldZ,oldFull,oldDX,oldDZ,sliding=false;
    const cornerLimit=walkCornerLimits(walls,span);
    const posts=[], corners=[];
    const [x,z]=span.pts[2], [x1,z1]=span.pts[1];
    const width=Math.hypot(x-x1,z-z1), c=(z-z1)/width, s=(x-x1)/width;
    const u=(a,b)=>(a-x)*c-(b-z)*s, v=(a,b)=>(a-x)*s+(b-z)*c;
    const us=span.pts.map(p=>u(...p)), vs=span.pts.map(p=>v(...p));
    const hu=(Math.max(...us)-Math.min(...us))/2, hv=(Math.max(...vs)-Math.min(...vs))/2;
    const cu=Math.min(...us)+hu, cv=Math.min(...vs)+hv;
    const bottom=span.base+span.minH;
    for(const b of blocks) {
      if(b.name!=='渡り廊下'&&b.name!=='B1号館') continue;
      const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>
        [b.x+b.c*i*b.hx+b.s*j*b.hz,b.z-b.s*i*b.hx+b.c*j*b.hz]);
      const ex=Math.abs(b.c)*b.hx+Math.abs(b.s)*b.hz, ez=Math.abs(b.s)*b.hx+Math.abs(b.c)*b.hz;
      posts.push({pts,box:b,top:b.high,low:b.low,minX:b.x-ex,maxX:b.x+ex,minZ:b.z-ez,maxZ:b.z+ez});
    }
    for(const f of [...walls.filter(f=>f.solid),...posts]) {
      if(f.maxX<span.fp.minX-2||f.minX>span.fp.maxX+2||f.maxZ<span.fp.minZ-2||f.minZ>span.fp.maxZ+2)continue;
      for(const [a,b] of f.pts) {
        if(Math.abs(u(a,b)-cu)>hu+1 || Math.abs(v(a,b)-cv)>hv+1)continue;
        corners.push({x:a,z:b,top:roofHeight(f,a,b),low:f.low??-Infinity});
      }
    }
    const nearby=(p,d)=>Math.abs(u(p.x,p.z)-cu)<hu+d && Math.abs(v(p.x,p.z)-cv)<hv+d;
    const supports=()=>posts;
    function clear(eye){
      clearCameraWall(eye,cellAt,roofHeight);
      if(nearby(eye,1))clearCameraWall(eye,supports,roofHeight);
    }
    // 支柱の隅は50cm刻みで見落とす。視線が箱の各辺の内側にある区間を重ねる。
    function postReach(t,dir,slope,b,d) {
      const x=t.x-b.x, z=t.z-b.z;
      const u=x*b.c-z*b.s, v=x*b.s+z*b.c;
      const du=-dir.x*b.c+dir.z*b.s||1e-12, dv=-dir.x*b.s-dir.z*b.c||1e-12;
      const p=(-b.hx-u)/du, q=(b.hx-u)/du, r=(-b.hz-v)/dv, s=(b.hz-v)/dv;
      const a=(b.low-t.y-.1)/(slope||1e-12), h=(b.high-t.y+.15)/(slope||1e-12);
      const start=Math.max(0, Math.min(p,q),Math.min(r,s),Math.min(a,h));
      const end=Math.min(d+.24, Math.max(p,q),Math.max(r,s),Math.max(a,h));
      return start<=end ? Math.min(d,Math.max(.02,start-.24)) : d;
    }
    // 最初と最後の2割で加減速し、中間は一定の割合で動かす。
    const smooth=x=>x<=0?0:x>=1?1:x<.2?3.125*x*x:x>.8?1-3.125*(1-x)**2:1.25*(x-.1);
    const transition=excess=>Math.min(12,Math.max(4,excess*3));
    // 高い視点が橋の厚みに入るときだけ、主人公を中心とする同じ半径の弧を使う。
    // 角度を補う前と後の両方で、床より高くなる部分が橋に近いかを調べる。
    function overhead(t,dir,full,lift) {
      const rise=lift-dir.y*full, limit=bottom-.28-t.y;
      if(limit<=0 || rise<=limit)return;
      const flat=Math.hypot(dir.x,dir.z)*full;
      if(flat<.001)return;
      const du=(-dir.x*c+dir.z*s)*full/flat, dv=(-dir.x*s-dir.z*c)*full/flat;
      const radius2=flat*flat+rise*rise;
      const b=Math.sqrt(radius2-limit*limit);
      // 線分と長方形が離れている量。通過前後も、同じ場所では同じ高さにする。
      function gap(a){
        const half=(b-a)*.5;
        const mx=u(t.x,t.z)-cu+(a+half)*du, mz=v(t.x,t.z)-cv+(a+half)*dv;
        return Math.max(Math.abs(mx)-hu-half*Math.abs(du), Math.abs(mz)-hv-half*Math.abs(dv),
          Math.abs(dv*mx-du*mz)-hu*Math.abs(dv)-hv*Math.abs(du));
      }
      const width=transition(rise-limit);
      let w=smooth((gap(flat*limit/rise)-.3)/width);
      // 大きく引いた視点は、レンズを橋の外で動かせるときに徐々に上空へ戻す。
      const roof=span.fp.top+.3-t.y;
      if(rise>roof && w<1) {
        const free=gap(Math.sqrt(radius2-roof*roof));
        w+=(1-w)*smooth((rise-roof-2)/14)*smooth((free-.3)/width);
      }
      if(w>=1)return;
      const up=limit+(rise-limit)*w;
      const ratio=Math.sqrt(radius2-up*up)/flat;
      dir.set(dir.x*ratio,(lift-up)/full,dir.z*ratio);
    }
    function reach(t,dir,full,lift,dt,prev,allowRoof) {
      throughRoof = false;
      const dx=dir.x-oldDX,dz=dir.z-oldDZ;
      const canSlide=full===oldFull && ((t.x===oldX&&t.z===oldZ&&dx*dx+dz*dz>1e-12) ||
        (sliding&&Number.isFinite(prev)&&Math.abs(t.x-oldX)+Math.abs(t.z-oldZ)<.6));
      oldX=t.x;oldZ=t.z;oldFull=full;oldDX=dir.x;oldDZ=dir.z;sliding=false;
      const safe=cornerLimit(t,dir,full,lift,dt,prev);
      const radius=Math.hypot(full*dir.x,full*dir.z,lift-dir.y*full);
      const rise=lift-dir.y*full, excess=t.y+rise-bottom+.28;
      // cameraReach と同じく、40mを超す遠景は別扱い。見回す角度では切り替えない。
      if(full>40 || !nearby(t,radius+1+transition(excess)))
      {
        if(full>9 && full<=40 && allowRoof && lift-dir.y*full>full*.26){
          const eyeTop=t.y+lift-dir.y*full;
          const high=(x,y,z)=>cellAt(x,z).some(f=>x>f.minX && x<f.maxX && z>f.minZ && z<f.maxZ &&
            y<roofHeight(f,x,z)+.3 && pointInPoly(x,z,f.pts) && (!roofScreens.has(f)||eyeTop<roofHeight(f,x,z)+1));
          if(cameraReach(t,dir,full,lift,high)===full){
            throughRoof = true;
            return full;
          }
        }
        const clear=cameraReach(t,dir,full,lift,insideBuilding3D);
        if(!canSlide || safe<full || t.x!==oldX || t.z!==oldZ)return Math.min(safe,clear);
        const eased=flatWallSlide(t,dir,full,lift,dt,prev,clear,Math.hypot(dx,dz));
        sliding=eased>clear;
        return eased;
      }
      overhead(t,dir,full,lift);
      let d=cameraReach(t,dir,full,lift,insideBuilding3D);
      for(const q of posts)d=postReach(t,dir,lift/full-dir.y,q.box,d);
      const n=Math.hypot(dir.x,dir.z);
      if(n<.001)return d;
      // 壁の角を横切った瞬間だけ距離が変わらないよう、角に近いほど余裕を取る。
      for(const q of corners){
        const x=q.x-t.x,z=q.z-t.z, ahead=-(x*dir.x+z*dir.z)/n;
        if(ahead<=0||ahead>n*(d+.25))continue;
        const h=t.y+(lift/full-dir.y)*ahead/n;
        const delta=Math.max(0,h-q.top-.3,q.low-h-.15);
        const side=Math.hypot((x*dir.z-z*dir.x)/n,delta);
        const clearance=Math.min(.18,.23*ahead);
        const reach=ahead/n-.24+1.65*full*Math.max(1,full/9)*Math.max(0,side-clearance)/Math.hypot(ahead,side);
        d=Math.min(d,Math.max(.02,reach));
      }
      return Math.min(safe,d);
    }
    return {clear, reach, get throughRoof() { return throughRoof; }};
  }
}