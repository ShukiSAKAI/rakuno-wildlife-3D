import { pointInPoly } from "./building-space.js";
import { roofAxis } from "./farm-roof.js";

// 全棟の壁と屋根を、描画に渡す配列へ直接書く。輪郭の点は地図のまま残す。
// 地面の下にある底は描かず、ひさしや渡り廊下にだけ下面を付ける。
function corners(pts) {
  const last = pts.at(-1);
  return pts.length && last[0] === pts[0][0] && last[1] === pts[0][1] ? pts.length-1 : pts.length;
}

const quad = [[0,1,2],[0,2,3]];
function cross(a,b,c) {
  return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
}
function convexQuad(p) {
  const a = cross(p[0],p[1],p[2]), b = cross(p[2],p[3],p[0]);
  return a*b > 0 && a*cross(p[1],p[2],p[3]) > 0 && a*cross(p[3],p[0],p[1]) > 0;
}

export function buildingShells(buildings, triangulate) {
  let capacity = 0;
  for (const b of buildings) {
    const n = corners(b.pts);
    if (n >= 3) capacity += n*6 + (n-2)*(b.minHeight || b.kind==="roof" ? 6 : 3);
  }
  const positions = new Float32Array(capacity*3);
  const normals = new Float32Array(capacity*3);
  let count = 0;
  function put(p,y,nx,ny,nz) {
    const k = count++ * 3;
    positions[k] = p[0];
    positions[k+1] = y;
    positions[k+2] = p[1];
    normals[k] = nx;
    normals[k+1] = ny;
    normals[k+2] = nz;
  }
  function append(pts, bottom, top, raised) {
    const n = corners(pts);
    if (n < 3 || top <= bottom) return [];
    const faces = n === 4 && convexQuad(pts) ? quad : triangulate(pts, n);
    const start = count;
    for (const [i,j,k] of faces) {
      const a = pts[i], b = pts[j], c = pts[k];
      const area = cross(a,b,c);
      if (!area) continue;
      const p = area > 0 ? c : b, q = area > 0 ? b : c;
      put(a,top,0,1,0); put(p,top,0,1,0); put(q,top,0,1,0);
      if (raised) {
        put(a,bottom,0,-1,0); put(q,bottom,0,-1,0); put(p,bottom,0,-1,0);
      }
    }
    const wall = count;
    let area = 0;
    for (let i=1; i<n-1; i++) area += cross(pts[0],pts[i],pts[i+1]);
    for (let i=0; i<n; i++) {
      const j = (i+1)%n, a = pts[area>=0 ? i : j], b = pts[area>=0 ? j : i];
      const dx = b[0]-a[0], dz = b[1]-a[1];
      const length = Math.sqrt(dx*dx+dz*dz);
      if (length < .001) continue;
      const nx = dz/length, nz = -dx/length;
      put(a,bottom,nx,0,nz); put(a,top,nx,0,nz); put(b,top,nx,0,nz);
      put(a,bottom,nx,0,nz); put(b,top,nx,0,nz); put(b,bottom,nx,0,nz);
    }
    if (count > capacity) throw new RangeError("建物の頂点数が輪郭からの見積もりを超えました");
    return [{start,count:wall-start,materialIndex:0},{start:wall,count:count-wall,materialIndex:1}];
  }
  return { positions, normals, append, capacity, get count() { return count; } };
}

// 壁とひさしが両端の点を共有している辺を探す。ひさしを別の入口で塞がない。
export function shelterWalls(buildings, toXZ) {
  const edges = [];
  for (const b of buildings) {
    if (b.kind !== "roof") continue;
    const pts = b.pts.map(p => toXZ(...p)), n = corners(pts);
    for (let i=0; i<n; i++) {
      const [x,z] = pts[i], [u,v] = pts[(i+1)%n];
      if (Math.hypot(x-u,z-v) >= 2.25) edges.push([x,z,u,v]);
    }
  }
  // 描画用の頂点は単精度。座標変換の際に生じた端数を吸収する。
  const near = (x,z,u,v) => Math.abs(x-u) < .015 && Math.abs(z-v) < .015;
  return ({x,z,nx,nz,span}) => {
    const dx = nz * span/2, dz = -nx * span/2;
    return edges.some(([a,b,c,d]) =>
      (near(x-dx,z-dz,a,b) && near(x+dx,z+dz,c,d)) ||
      (near(x+dx,z+dz,a,b) && near(x-dx,z-dz,c,d)));
  };
}

// 玄関の中央に地図の点が入っている場合、両側のひさしを合わせて幅を測る。
// 角を曲がった先や、壁を隔てた別の入口の幅は足さない。
export function entranceWalls(edges) {
  if (edges.length < 2) return edges;
  const joined = [];
  for (let wall of edges) {
    for (let i=joined.length-1; i>=0; --i) {
      const a = joined[i];
      const dx = a.x-wall.x, dz = a.z-wall.z;
      const span = a.span+wall.span;
      if (a.nx*wall.nx+a.nz*wall.nz < .9998 ||
          Math.abs(dx*a.nx+dz*a.nz)>.04 ||
          Math.abs(Math.hypot(dx,dz)-span/2)>.04) continue;
      wall = {nx:a.nx, nz:a.nz, span, x:wall.x+dx*a.span/span, z:wall.z+dz*a.span/span};
      joined.splice(i,1);
    }
    joined.push(wall);
  }
  return joined.sort((a,b)=>b.span-a.span);
}

// 車寄せ・ひさしと長い渡り廊下の両脇に支柱を置く。通路の上は梁で渡す。
export function canopyPosts(pts, isRoof, nearRoad) {
  const {dx,dz} = roofAxis(pts);
  const along = pts.map(([x,z]) => dx*x+dz*z), across = pts.map(([x,z]) => dx*z-dz*x);
  const start = Math.min(...along), end = Math.max(...along);
  const left = Math.min(...across), right = Math.max(...across);
  const span = end-start, width = right-left;
  if (span < (isRoof ? 2.2 : 12) || width < 2) return [];
  const posts = [], pad = isRoof ? .36 : .44;
  const bays = Math.ceil((span-2*pad)/(isRoof ? 8 : 13));
  for (let i=0; i<=bays; i++) {
    const a = start+pad + (span-2*pad)*i/bays;
    for (const b of [left+pad,right-pad]) {
      const x = dx*a-dz*b, z = dz*a+dx*b;
      if (pointInPoly(x,z,pts) && !nearRoad(x,z,.4)) posts.push({x,z,nx:-dz,nz:dx});
    }
  }
  return posts;
}
