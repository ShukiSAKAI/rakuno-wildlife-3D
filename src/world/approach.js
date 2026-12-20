import { roadWidth } from "./road-surface.js";
import { pointInPoly } from "./building-space.js";

// 正門から奥の交差点まで。白樺並木の一本東を通る並木道。
// 門の中心は地図上の道に合わせた推定位置。樹高や枝ぶりは景観用の近似。
export const gateCenter = [141.5084326,43.0770746];
export const birchWalk = [[141.506867,43.0763135], [141.5069866,43.0762162], [141.5091391,43.0744222]];
export const planeWalk = [gateCenter, [141.5093993,43.0762881], [141.509979,43.0758163],
  [141.5104067,43.0754791], [141.5105643,43.0753474]];

// 大学の更新記録（2025、2026年）。CHMで両側の樹冠が低くなる区間に
// 若木と切れ目を分散する。木の位置と新旧の区別は測量値ではない。
export function birchRows(road, free, random, young) {
  const spots=[], saplings=[];
  const renew = [new Set([6,13,19,20,23,26,31,38]),new Set([4,9,16,22,27,28,36,39,41])];
  for (let i=0; i<43; ++i) for (const side of [-1,1]) {
    const d = 2+i*6.5 + (random()-.5)*1.1;
    const {x,z} = road.at(d,side*(5.5+(random()-.5)*.8));
    if (d<19 || d>=road.length-4 || !free(x,z)) continue;
    if (side>0 ? i===37 || i===42 : i===24) continue;
    if (young && renew[side>0?1:0].has(i)) saplings.push([x,z]);
    else {
      const central=Math.max(0,1-Math.abs(d-148)/112);
      spots.push([x,z,.96-.24*central]);
    }
  }
  return {spots,saplings};
}

// 植樹写真の背景にあるC2号館と、向かいの芝生・歩道に合わせた概略位置。
export function lilacRow(toXZ, free) {
  const path=alongWalk([[141.5080985,43.0723673],[141.508347,43.0725142]],toXZ);
  const places=[];
  for (let i=0; i<10; i++) {
    const {x,z}=path.at(.55+i*2.74);
    if (free(x,z)) places.push([x,z]);
  }
  return places;
}

export function alongWalk(way, toXZ) {
  const pts = way.map(p => toXZ(...p));
  const segments = [];
  let length = 0;
  for (let i=1; i<pts.length; i++) {
    const [x,z] = pts[i-1], dx = pts[i][0]-x, dz = pts[i][1]-z;
    const span = Math.hypot(dx,dz);
    if (span < .01) continue;
    segments.push({ x,z, ux:dx/span, uz:dz/span, start:length, end:length+span });
    length += span;
  }
  function at(distance, offset = 0) {
    const { x,z,ux,uz,start } = segments.find(s => s.end >= distance) ?? segments.at(-1);
    return { x:x+ux*(distance-start)-uz*offset, z:z+uz*(distance-start)+ux*offset,
      angle:Math.atan2(-ux,-uz) };
  }
  return { length, at };
}

// 道の左右だけでなく、T字路の端や曲がり角にも幹や街灯を置かない。
// 設置時にだけ使うので、道をすべて調べずに近くの短い区間を引けるようにする。
export function roadClearance(roads, widths, toXZ, maxGap = 4) {
  const grid = new Map();
  const cell = value => Math.floor(value / 40);
  function put(i,j,item) {
    const key=i*65536+j;
    if (!grid.has(key)) grid.set(key,[]);
    grid.get(key).push(item);
  }
  for (const road of roads) {
    if (road.tunnel || road.pts.length < 2) continue;
    if (road.plaza) {
      const poly = road.pts.map(p=>toXZ(...p)), xs=poly.map(p=>cell(p[0])), zs=poly.map(p=>cell(p[1]));
      const item={poly,kind:road.kind};
      for (let i=Math.min(...xs);i<=Math.max(...xs);i++)
        for (let j=Math.min(...zs);j<=Math.max(...zs);j++) put(i,j,item);
    }
    const radius = road.plaza ? 0 : roadWidth(road,widths) / 2;
    const pad = radius + maxGap;
    let [x,z] = toXZ(...road.pts[0]);
    for (let k=1; k<road.pts.length; k++) {
      const [bx,bz] = toXZ(...road.pts[k]);
      const dx = bx-x, dz = bz-z, length2 = dx*dx + dz*dz;
      const line = {x,z,dx,dz,length2,radius,kind:road.kind};
      for (let i=cell(Math.min(x,bx)-pad); i<=cell(Math.max(x,bx)+pad); i++) {
        for (let j=cell(Math.min(z,bz)-pad); j<=cell(Math.max(z,bz)+pad); j++) {
          put(i,j,line);
        }
      }
      x = bx; z = bz;
    }
  }
  return (x, z, gap = 0, arterialGap = gap, vehiclesOnly = false) => {
    const lines = grid.get(cell(x)*65536 + cell(z));
    if (!lines) return false;
    for (const s of lines) {
      if (vehiclesOnly && !Object.hasOwn(widths,s.kind)) continue;
      if (s.poly) {
        if (pointInPoly(x,z,s.poly)) return true;
        continue;
      }
      const px = x-s.x, pz = z-s.z;
      const t = Math.max(0, Math.min(1, (px*s.dx + pz*s.dz) / (s.length2 || 1)));
      const r = s.radius + (s.kind === "primary" || s.kind === "trunk" ? arterialGap : gap);
      if ((px - t*s.dx)**2 + (pz - t*s.dz)**2 < r*r) return true;
    }
    return false;
  };
}

// 待ち合わせの円と交わる線分を探す。長い農道や畑の辺は、両端や中点が
// 円外でも途中が待ち合わせ先を通る。人が立つのは道の端なので幅を足す。
export function reachesAnchor([x,z],[u,v],anchor,pad=0) {
  if (!anchor) return true;
  const dx=u-x, dz=v-z, px=anchor.x-x, pz=anchor.z-z;
  const t=Math.max(0,Math.min(1,(px*dx+pz*dz)/(dx*dx+dz*dz || 1)));
  return (px-t*dx)**2+(pz-t*dz)**2 <= (anchor.r+pad)**2;
}

// 待ち合わせ先が道路の拡幅で車道に入ったときだけ、近い側の道端を探す。
// ほかの人の抽選に影響しないよう、方角は決まった順で調べる。
export function roadsideSpot(spot, available, taken) {
  const [x,z] = spot;
  if (available(x,z)) return spot;
  for (let r=.8;r<=6.41;r+=.8) {
    for (let j=0;j<16;j++) {
      const angle=j*Math.PI*.625;
      const u=x+r*Math.cos(angle), v=z+r*Math.sin(angle);
      if (!available(u,v) || taken.some(([a,b])=>(a!==x||b!==z)&&Math.hypot(u-a,v-b)<4)) continue;
      return [u,v];
    }
  }
  return spot;
}

// 10m 格子には細い道と樹列が一緒に入る。樹列の帯を別に扱い、重複を避ける。
export function avenueMask(avenue, toXZ) {
  const ways = [{pts:avenue, kind:"birch"}, {pts:planeWalk, kind:"plane"}];
  return roadClearance(ways, {birch:22, plane:19}, toXZ, 0);
}

// 野外礼拝堂。緩い弓形の一列を両端の方向に沿って測り、
// 大学の公開写真のように中央の通路を空けて、両側の座面を別々に置く。
export function seatRows(rows, toXZ) {
  const seats = [];
  for (const row of rows ?? []) {
    const pts = row.pts.map(p=>toXZ(...p));
    let span = 0, dx, dz;
    for (const [x,z] of pts) for (const [u,v] of pts) {
      const d = Math.hypot(u-x,v-z);
      if (d <= span) continue;
      span = d;
      dx = (u-x)/d;
      dz = (v-z)/d;
    }
    if (span < 3.5 || span > 14) continue;
    const t = pts.map(([x,z]) => x*dx + z*dz);
    const center = Math.min(...t) + span/2;
    function across(offset) {
      const cut = center+offset;
      let x = 0,z = 0,n = 0;
      for (let i=1; i<t.length; i++) {
        if ((t[i-1]<cut) === (t[i]<cut)) continue;
        const w = (cut-t[i-1])/(t[i]-t[i-1]);
        x += pts[i-1][0]*(1-w)+pts[i][0]*w;
        z += pts[i-1][1]*(1-w)+pts[i][1]*w;
        n++;
      }
      return n ? [x/n,z/n] : null;
    }
    for (const side of [-1,1]) {
      const a = across(side*.62), b = across(side*(span/2-.39));
      if (a && b) seats.push([a,b]);
    }
  }
  return seats;
}

// くぐれる中央を除き、柱の範囲を配信用地図と中継用の壁に共通で反映。
export function gatePosts() {
  const [lon,lat] = gateCenter, scale = 111320 * Math.cos(lat * Math.PI / 180);
  const { at } = alongWalk(planeWalk, (x,y) => [(x-lon)*scale, (lat-y)*111320]);
  return [-2.96,2.96].map(offset => {
    const pts = [[-.82,-.21],[.82,-.21],[.82,.21],[-.82,.21],[-.82,-.21]].map(([d,s]) => {
      const {x,z} = at(d,offset+s);
      return [+(lon + x/scale).toFixed(7), +(lat - z/111320).toFixed(7)];
    });
    return { pts, name:"", height:9.135, minHeight:0, kind:"gatepost", part:false };
  });
}
