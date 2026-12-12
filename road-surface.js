// 道の幅 (m)。国道12号は上下線が別の道になっているので、片側2車線ぶん。
export const ROAD_W = { trunk: 8, primary: 9, secondary: 8, tertiary: 7, residential: 6, service: 4.5, unclassified: 6 };

// 道の帯を地面と同じ格子・対角線で切る。各頂点は格子座標と路面模様の座標を持つ。
function split(poly, axis, cut) {
  const low = [], high = [];
  let a = poly[poly.length - 1], da = axis(a) - cut;
  for (const b of poly) {
    const db = axis(b) - cut;
    if (da * db < 0) {
      const t = da / (da - db);
      const p = a.map((v, i) => v + (b[i] - v) * t);
      low.push(p);
      high.push(p);
    }
    if (db <= 0) low.push(b);
    if (db >= 0) high.push(b);
    a = b;
    da = db;
  }
  return [low, high];
}

function bands(poly, axis, count, emit) {
  if (poly.length < 3) return;
  const coords = poly.map(axis);
  const start = Math.max(0, Math.floor(Math.min(...coords)));
  const end = Math.min(count, Math.ceil(Math.max(...coords)));
  if (Math.min(...coords) < 0) poly = split(poly, axis, 0)[1];
  for (let i = start; i < end && poly.length >= 3; i++) {
    const [part, rest] = split(poly, axis, i + 1);
    emit(part, i);
    poly = rest;
  }
}

const east = p => p[0], south = p => p[1], diagonal = p => p[0] + p[1];

export function roadSurface(grid, roads, widths, toXZ, paved) {
  const { x0, z0, dx, dz, nx, nz, heightAt } = grid;
  const positions = [], uvs = [], indices = [];
  // 道同士の交差で模様がちらつかないよう、車道を歩道より数mm上に置く。
  const lift = paved ? 0.012 : 0.006;
  function face(poly) {
    if (poly.length < 3) return;
    const base = positions.length / 3;
    for (const [i, j, u, v] of poly) {
      const x = x0 + i * dx, z = z0 + j * dz;
      positions.push(x, heightAt(x, z) + lift, z);
      uvs.push(u, v);
    }
    for (let i = 2; i < poly.length; i++) {
      const [ax, az] = poly[0], [bx, bz] = poly[i - 1], [cx, cz] = poly[i];
      const area = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      if (area > 1e-9) indices.push(base, base + i - 1, base + i);
    }
  }
  function strip(poly) {
    bands(poly, east, nx, (column, i) => {
      bands(column, south, nz, (cell, j) => {
        if (cell.length < 3) return;
        const [first, second] = split(cell, diagonal, i + j + 1);
        face(first);
        face(second);
      });
    });
  }
  for (const road of roads) {
    const width = widths[road.kind] || 2.2;
    if ((width > 3) !== paved) continue;
    const points = [];
    for (const pt of road.pts) {
      const p = toXZ(...pt), prev = points.at(-1);
      if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.01) points.push(p);
    }
    let distance = 0, previous;
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const len = Math.hypot(x - a[0], z - a[1]), next = Math.hypot(b[0] - x, b[1] - z);
      distance += len;
      // 前後の道の向きの二等分線で左右の端を共有する。
      const tx = (x - a[0]) / (len || 1) + (b[0] - x) / (next || 1);
      const tz = (z - a[1]) / (len || 1) + (b[1] - z) / (next || 1);
      const scale = width * 0.52 / (Math.hypot(tx, tz) || 1);
      const edge = side => [(x - tz * scale * side - x0) / dx, (z + tx * scale * side - z0) / dz, (1 - side) / 2, distance / 6];
      const current = [edge(1), edge(-1)];
      if (previous) strip([previous[0], current[0], current[1], previous[1]]);
      previous = current;
    }
  }
  return { positions, uvs, indices };
}
