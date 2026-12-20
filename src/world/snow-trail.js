import { roadWidth } from "./road-surface.js";

// 実際に進めた距離で歩幅を刻む。移動開始前の座標を使い、ワープした先まで線を引かない。
export function createStride(plant) {
  let phase = 0, side = -1;
  return (x0, z0, x1, z1, running, grounded) => {
    if (!grounded) { phase = 0; return; }
    const length = Math.hypot(x1 - x0, z1 - z0);
    if (!length || length > 1.5) return;
    const dx = (x1 - x0) / length, dz = (z1 - z0) / length;
    const stride = running ? 1.06 : 0.66;
    let next = (1 - phase) * stride;
    for (; next <= length + 1e-8; next += stride) {
      const x = x0 + next * dx - side * dz * 0.097;
      const z = z0 + next * dz + side * dx * 0.097;
      plant(x, z, dx, dz, side);
      side = -side;
    }
    phase = Math.max(0, 1 - (next - length) / stride);
  };
}

// 道の中心線からの距離で除雪範囲を判定する。細い歩道には雪が残る。
export function snowMask({ roads, widths, excluded, toXZ, inside }) {
  const sections = [], areas = [];
  for (const road of roads) {
    const width = roadWidth(road,widths);
    if (!(width > 3) || road.tunnel) continue;
    const pts = road.pts.map(p => toXZ(...p));
    for (let i = 1; i < pts.length; i++) {
      const [x,z] = pts[i - 1], dx = pts[i][0] - x, dz = pts[i][1] - z;
      const r = width * 0.52 + 0.07;
      sections.push({ x, z, dx, dz, r, len2: dx * dx + dz * dz || 1,
        left: Math.min(x, x + dx) - r, right: Math.max(x, x + dx) + r,
        top: Math.min(z, z + dz) - r, bottom: Math.max(z, z + dz) + r });
    }
  }
  for (const f of excluded) {
    const pts = f.pts.map(p => toXZ(...p));
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
    areas.push({ pts, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...zs), bottom: Math.max(...zs) });
  }
  const near = (a,x,z) => x >= a.left && x <= a.right && z >= a.top && z <= a.bottom;
  return (x,z) => {
    for (const a of areas) if (near(a,x,z) && inside(x,z,a.pts)) return false;
    for (const s of sections) {
      if (!near(s,x,z)) continue;
      const t = Math.min(1, Math.max(0, ((x-s.x)*s.dx + (z-s.z)*s.dz) / s.len2));
      if ((x-s.x-t*s.dx)**2 + (z-s.z-t*s.dz)**2 <= s.r*s.r) return false;
    }
    return true;
  };
}

export function trailOpacity(age, behind) {
  const t = Math.max(0, Math.min(1, (age - 12) / 33));
  return (1 - t * t * (3 - 2 * t)) * Math.min(1, Math.max(0, (192 - behind) / 32));
}
