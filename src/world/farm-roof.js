// 屋根の継ぎ目と棟の向きを、輪郭のいちばん長い辺にそろえる。
export function roofAxis(ring) {
  let dx = 1, dz = 0, longest = 0, area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x,z] = ring[i], [a,b] = ring[(i+1)%ring.length];
    area += x*b-z*a;
    const d = Math.hypot(a-x,b-z);
    if (d > longest) {
      dx = (a-x)/d; dz = (b-z)/d; longest = d;
    }
  }
  return { dx, dz, longest, area };
}

// 牛舎と温室の切妻。高さの記録がある壁はそのまま残し、細長い輪郭の長辺に沿って棟を置く。
// 座標は壁・カメラ・糸と共通。複雑な形や小さな物置には従来の平らな屋上を使う。
export function farmRoof(pts, glass = false) {
  const ring = pts.slice();
  if (ring.length && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring.pop();
  if (ring.length < 4) return;
  const { dx, dz, longest, area } = roofAxis(ring);
  if (longest < 10) return;
  const along = ring.map(([x,z]) => dx*x+dz*z), across = ring.map(([x,z]) => dx*z-dz*x);
  const left = Math.min(...across), right = Math.max(...across), width = right-left;
  const start = Math.min(...along), end = Math.max(...along);
  if (width < 5 || width > 32 || Math.abs(area) < 1.94*width*(end-start)) return;
  const mid = (right+left)*.5;
  const rise = Math.min(glass ? 1.5 : 2.4, width * (glass ? .135 : .105));
  const edges = [];
  if (area < 0) ring.reverse();
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i+1)%ring.length];
    const u = dx*a[1]-dz*a[0]-mid, v = dx*b[1]-dz*b[0]-mid;
    edges.push(a);
    if (u*v < 0) {
      const t = u/(u-v);
      edges.push([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]);
    }
  }
  const center = (start+end)*.5;
  return { dx, dz, mid, rise, slope: 2*rise/width, edges, peak: [dx*center-dz*mid,dz*center+dx*mid] };
}

export function roofHeight(b, x, z) {
  const r = b.gable;
  if (!r) return b.top;
  return b.top + Math.max(0, r.rise - Math.abs(r.dx*z - r.dz*x - r.mid)*r.slope);
}

// 外壁に入る点と出る点の間で、光線が切妻の二つの面の下に入る最初の位置を求める。
export function roofEntry(b, origin, dir, near, far) {
  const r = b.gable;
  const offset = r.dx*origin.z - r.dz*origin.x - r.mid;
  const delta = r.dx*dir.z - r.dz*dir.x;
  for (const side of [-1,1]) {
    const y = b.top + r.rise + side*r.slope*offset - origin.y;
    const speed = dir.y - side*r.slope*delta;
    if (speed > 0) far = Math.min(far,y/speed);
    else if (speed < 0) near = Math.max(near,y/speed);
    else if (y < 0) return Infinity;
  }
  return near <= far ? near : Infinity;
}
