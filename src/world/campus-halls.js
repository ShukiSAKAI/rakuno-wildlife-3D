import { buildingHeight, PASS_H, pointInPoly } from "./building-space.js";
import { barnFrame, farmRoof, isShed } from "./farm-roof.js";

// 学内の施設紹介と各棟の地図から合わせた見た目。配置の基準は外接矩形の
// 中心と正面の向き。棟の分かれ方が変わった場合は通常の校舎に戻す。
const plans = [
  { name:"高校礼拝堂", model:"schoolChapel", angle:43, floor:-.13, entrance:[0,13], top:24.2,
    edges:7, parts:0, width:35.93, length:37.83 },
  { name:"健民館1", model:"gymHall", angle:35.67, floor:.05, entrance:[5.5,-18.24], top:16.04,
    edges:6, parts:0, width:57.82, length:55.87 },
  { name:"健民館2", model:"gymSecond", angle:35.67, floor:-.12, entrance:[-14,-14], top:13.64,
    edges:12, parts:0, width:54.03, length:55.70 },
  { name:"健民館3", model:"gymTraining", angle:35.67, floor:-.1, entrance:[-13,7], top:8.89,
    edges:7, parts:0, width:36.86, length:32.16 },
  { name:"同窓生会館", model:"alumniHall", angle:39, floor:.42, top:14.54, edges:12, parts:7, width:39.2, length:34.2 },
  { name:"黒澤記念講堂", model:"memorialHall", angle:39.8, floor:0, top:16.28, edges:33, parts:3, width:36.2, length:37.4 },
  { name:"研修館", model:"trainingHall", angle:44.8, floor:.15, top:15.46, edges:6, parts:0, width:19.8, length:23.6 },
  { name:"旧精農寮", model:"heritageHall", angle:-22, floor:.04, top:11.2, edges:13, parts:2, width:21.34, length:20.2 },
  { name:"中央館", model:"centralRoof", angle:39, floor:0, top:7.2, edges:12, parts:0, width:42.26, length:44.15 },
  { name:"酪農学園大学 学生サービスセンター", model:"studentCenter", angle:38.7, floor:-3.54,
    entrance:[-2,18], top:10.63, edges:16, parts:3, width:40.7, length:45.5 },
];

export const hallModelNames = [...plans.map(p=>p.model), "galleryBay", "courtShrub"];

// 同じ棟の屋根と窓列は同じ段にそろえる。地図の部分ごとに最低点を使うと
// 斜面の端で一階の窓と隣の二階の窓が同じ高さに並んでしまう。
const floorOffsets = new Map([
  ["A1号館",.36], ["A2号館",0], ["A3号館",0], ["B1号館",.18],
  ["C1号館",0], ["C4号館",0], ["酪農学園ホール",.54], ["清温寮",.96], ["希望寮",0],
]);

export function floorLevel(base, highest, h, shared) {
  if (shared != null) return shared;
  // 低い棟では山側でも軒下に少なくとも2.6mを残す。
  if (h >= 3 && h <= 5) return Math.max(base,highest-Math.min(h-2.6,1.05));
  return base;
}

// 渡り廊下の向かい合う辺を対にする。地図の起点や時計回り・反時計回りに依存しない。
// 短い端面二つを見つけ、折れ点を越える材を作らないよう各辺を約4mに分ける。
export function galleryFrames(pts) {
  if (pts.length!==9) return null;
  const at = i => pts[i%8];
  const delta = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  const ends = [];
  let area=0;
  for (let i=0;i<8;i++) {
    const a=at(i), b=at(i+1);
    area+=a[0]*b[1]-a[1]*b[0];
    if (delta(a,b)<3.5) ends.push(i);
  }
  if (ends.length!==2 || ends[1]-ends[0]!==4) return null;
  const frames = [];
  const mid = (a,b,t)=>[a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t];
  for (let j=0;j<3;j++) {
    const l=ends[0]+1+j, r=ends[0]+8-j;
    const count = Math.max(1,Math.round((delta(at(l),at(l+1))+delta(at(r),at(r-1)))/8));
    for (let k=j===0 ? 0 : 1;k<=count;k++) {
      const a=mid(at(l),at(l+1),k/count), b=mid(at(r),at(r-1),k/count);
      if (delta(a,b)<1.9 || delta(a,b)>3.5) return null;
      frames.push(area>0 ? [a,b] : [b,a]);
    }
  }
  return frames;
}

// 棟を挟む二面（寄棟は四面）が交わるまでに下がる高さ。糸・カメラ・着地で共有する。
function peak(site, u, v, across, rise, hip) {
  const {x,z,c,s}=site;
  const dx=c, dz=-s;
  const mid=c*z+s*x+v;
  const g = {dx,dz,mid,rise,slope:rise/across,peak:[x+c*u+s*v,z-s*u+c*v]};
  if (hip) g.ends={ mid:c*x-s*z+u, run:hip[0], slope:rise/hip[1] };
  return g;
}

function shelter(site, b, pts) {
  const {base, model} = site;
  if (model === "schoolChapel") return {
    top:base+8.44, gable:peak({...site,c:site.s,s:-site.c},4,0,17,2.88,[16,9]),
  };
  if (model === "gymHall") return {top:base+16.04};
  if (model === "gymTraining") return {top:base+8.89};
  if (model === "gymSecond") {
    const gable=peak({...site,c:site.s,s:-site.c},.35,.22,18.72,3.31);
    gable.arc=4;
    return {top:base+10.33, gable};
  }
  if (model === "heritageHall") {
    if (b.height === 7) {
      // 丸い角のガラス面。二軒の境へ斜めに上がる屋根。
      const diag = {...site,c:(site.c-site.s)*Math.SQRT1_2,s:(site.c+site.s)*Math.SQRT1_2};
      return {top:base+3.44,gable:peak(diag,.19,4.57,5.44,3.4)};
    }
    return {top:base+3.44};
  }
  if (model === "alumniHall") {
    if (b.height === 10.5) return { top:base+11.78, gable:peak(site,-.72,-.115,.94,2.22,[1,1]) };
    if (b.height === 7 && pts.length===5) return { top:base+8 };
    if (b.height === 7) return { top:base+6.84, gable:peak(site,-.82,0,5.185,3.17,[8.82,4.56]) };
    if (pts.length===6) return { top:base+3.51 };
    return { top:base+3.39, gable:peak(site,0,0,5.02,2.14) };
  }
  if (model === "memorialHall") {
    if (pts.length===5) return { top:base+9.1, gable:peak(site,.32,-11.97,1.12,9.68,[1.12,1.12]) };
    return { top:base+(pts.length>30 ? 7.02 : 9.11) };
  }
  if (model === "studentCenter") {
    const along={...site,c:site.s,s:-site.c};
    if (b.height===10.5) return {top:base+8.64,gable:peak(along,7.17,-1.66,13.81,1.99)};
    if (b.minHeight) return {top:base+6.75};
    return {top:base+6.83,gable:peak(along,1,4.75,6.7,1.81)};
  }
  return { top:base+7.06 };
}

function limits(pts) {
  let w=Infinity,e=-Infinity,n=Infinity,s=-Infinity;
  for (const [x,z] of pts) {
    w=Math.min(w,x); e=Math.max(e,x); n=Math.min(n,z); s=Math.max(s,z);
  }
  return { x:(w+e)*.5, z:(n+s)*.5, width:e-w, length:s-n };
}

// 画面と試合の座標表で同じ輪郭・床・屋根を使う。地面の最低点と基礎の上の床は別。
export function campusStructure(b, pts, halls, inCampus, heightAt) {
  const { totalHeight,h,minH } = buildingHeight(b);
  const { x:cx,z:cz,width,length }=limits(pts);
  const campus=inCampus(cx,cz);
  let low=Infinity, highest=-Infinity;
  for (const [x,z] of pts) {
    const y=heightAt(x,z);
    low=Math.min(low,y);
    highest=Math.max(highest,y);
  }
  // 渡り廊下の山側で通路を塞がないようにする。
  let base = minH>=PASS_H && low+minH<highest+PASS_H ? highest : low;
  if (b.gallery) base=highest+PASS_H+.26-minH;
  if (campus && (!minH || halls.floors.has(b))) base=floorLevel(base,highest,h,halls.floors.get(b));
  // D1は3階建て。高校の校舎も端で一階分を土に埋めず、坂の下側は基礎にする。
  if (campus && (b.name==="D1号館" || b.wing) && minH===0) base=Math.max(base,highest-.56);
  const custom=halls.custom.get(b);
  const fp={pts,cx,cz,minX:cx-width/2,maxX:cx+width/2,minZ:cz-length/2,maxZ:cz+length/2,
    name:b.name,kind:b.kind,wing:b.wing,solid:minH<PASS_H,campus,top:custom?.top ?? base+h};
  if (custom?.gable) fp.gable=custom.gable;
  else if (!custom && campus && !minH && h>2.7 && (b.kind==="greenhouse" || isShed(b,h))) {
    fp.gable=farmRoof(pts,b.kind==="greenhouse",barnFrame(b));
  }
  return {fp,low,base,highest,totalHeight,h,minH};
}

// 同じ地図の輪郭に高さの違う部分がある。特に塔の横から糸を掛けたときや、
// 屋根の上を飛んだときに、カメラや体がせり出した部分に入らないようにする。
function raised(site,u,v,halfX,halfZ,top,gable) {
  const {x,z,c,s,base}=site;
  const cx=x+u*c+v*s, cz=z-u*s+v*c;
  const pts = [[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([a,b])=>[
    cx+a*c*halfX+b*s*halfZ,cz-a*s*halfX+b*c*halfZ,
  ]);
  const {width,length}=limits(pts);
  return {pts, cx,cz, minX:cx-width/2,maxX:cx+width/2,minZ:cz-length/2,maxZ:cz+length/2,
    kind:"part",name:"",solid:true,campus:true,top:base+top,gable};
}

function heritageRoofs(site,caps) {
  // 明かり取りと裏の下屋を欠いた本棟。下屋の上まで二階の高さにしない。
  const {x,z,c,s,base}=site;
  const pts=[[-7.32,.1],[-4.8,.1],[-3.56,-2.34],[-1.2,-3.55],[1.46,-3.65],[1.46,-4.98],
    [9.46,-4.98],[9.46,4.1],[3.93,2.52],[2.66,3.5],[3.67,9.43],[-7.32,9.65],[-7.32,.1]]
    .map(([a,b])=>[x+c*a+s*b,z-s*a+c*b]);
  const {x:cx,z:cz,width,length}=limits(pts);
  caps.push({pts,cx,cz,minX:cx-width/2,maxX:cx+width/2,minZ:cz-length/2,maxZ:cz+length/2,
    name:"",kind:"part",campus:true,solid:true,top:base+6.98,
    gable:peak(site,1.07,2.3,7.57,4.22,[8.67,8.67])});
  const along={...site,c:s,s:-c};
  caps.push(raised(site,-5.25,-5.1,1.94,3.21,3.7,peak(along,-5.1,5.25,2.15,1.38)));
}

function towerRoofs(site,caps,survey) {
  // 中央の発着台と正面の銘板下の通り抜けを空ける。
  if(!survey) caps.push(raised(site,-7.91,14.05,3.8,4.19,7.2));
  for (const z of [-10.9,-4.5]) caps.push(raised(site,9.29,z,1.96,1.1,1.485));
  for (const side of [-1,1]) {
    caps.push(raised(site,side*8.4,-18.1,3.55,.45,3.2));
    caps.push(raised(site,side*11.61,-16.74,.365,1.09,3.2));
  }
}

export function campusHalls(buildings, toXZ, heightAt, models, {survey=false}={}) {
  const parts = [], custom = new Map(), areas = new Map(), sites = [], caps = [];
  const floors = new Map();
  for (const b of buildings) {
    if (!b.part || b.pts.length<4) continue;
    const pts = b.pts.map(p=>toXZ(...p));
    parts.push({b,pts,...limits(pts)});
  }
  for (const b of buildings) {
    if (b.part || !b.name) continue;
    const plan = plans.find(p=>p.name===b.name);
    if (!plan && !floorOffsets.has(b.name)) continue;
    const pts = b.pts.map(p=>toXZ(...p));
    const { x,z,width,length }=limits(pts);
    const wings = parts.filter(p => Math.abs(x-p.x)<width*.51 && Math.abs(z-p.z)<length*.51 && pointInPoly(p.x,p.z,pts));
    for (const p of wings) areas.set(p.b,b.name);
    if (floorOffsets.has(b.name) && wings.length) {
      let level = heightAt(x,z)+floorOffsets.get(b.name);
      if (b.name==="希望寮") {
        const entry=wings.find(p=>p.b.height===7);
        if (entry) level=Math.max(...entry.pts.map(p=>heightAt(...p)))+.04;
      }
      for (const p of wings) {
        const minH = p.b.minHeight;
        if (minH > 0) for (const q of p.pts) level = Math.max(level,heightAt(...q)+2.25-minH);
      }
      for (const p of wings) floors.set(p.b,level);
      floors.set(b,level);
    }
    if (!plan) continue;
    if (!models?.[plan.model] || pts.length!==plan.edges+1 || wings.length!==plan.parts ||
        Math.abs(width-plan.width)>.28 || Math.abs(length-plan.length)>.28) continue;
    const angle=plan.angle*Math.PI/180;
    const c=Math.cos(angle), s=Math.sin(angle);
    // 斜面の上に二階玄関がある場合、道路との取り合いを基準にする。
    const [u,v]=plan.entrance ?? [0,0];
    const base = (plan.entrance ? heightAt(x+c*u+s*v,z-s*u+c*v) : Math.min(...pts.map(p=>heightAt(...p))))+plan.floor;
    const site={ x,z,angle,base,name:b.name,model:plan.model,c,s };
    sites.push(site);
    if (plan.model==="centralRoof") {
      site.base+=buildingHeight(b).h;
      const firstCap=caps.length; towerRoofs(site,caps,survey); if(survey) for(let j=firstCap;j<caps.length;j++)caps[j].paperReverse=true;
      custom.set(b,{labelY:site.base+plan.top});
      continue;
    }
    if (plan.model==="heritageHall") heritageRoofs(site,caps);
    if (plan.model==="schoolChapel") {
      const gable=peak(site,.65,-17.5,1.32,12.9,[1.32,1.32]);
      caps.push(raised(site,.65,-17.5,1.32,1.32,11.3,gable));
    }
    if (plan.model==="trainingHall") {
      const gable=peak(site,-2.1,7.19,1.25,3.58,[1.25,1.25]);
      caps.push(raised(site,-2.1,7.19,1.03,1.09,11.86,gable));
    }
    if (plan.model==="alumniHall") {
      const gable=peak({...site,c:site.s,s:-site.c},-5.15,1.35,2.91,1.67);
      caps.push(raised(site,-1.35,-5.15,2.57,.53,6.88,gable));
    }
    if (wings.length) {
      custom.set(b,{labelY:base+plan.top});
      for (const p of wings) custom.set(p.b,shelter(site,p.b,p.pts));
    } else custom.set(b,{...shelter(site,b,pts),labelY:base+plan.top});
  }
  return { custom, areas, sites, caps, floors };
}
