import { parkingLots } from "./parking-lots.js";
import { grounds } from "./sports-grounds.js";

// 地面を構成する2枚の三角形に沿って、高さや法線の各成分を補間する。
export function sampleTerrain(grid, x, z, values = grid.heights, stride = 1, channel = 0) {
  const { x0, z0, dx, dz, nx, nz } = grid;
  const u = Math.max(0, Math.min(nx, (x - x0) / dx));
  const v = Math.max(0, Math.min(nz, (z - z0) / dz));
  const i = Math.min(nx - 1, Math.floor(u)), j = Math.min(nz - 1, Math.floor(v));
  const a = (i + j * (nx + 1)) * stride + channel, b = a + (nx + 1) * stride;
  const c = b + stride, d = a + stride;
  const fu = u - i, fv = v - j;
  return fu + fv <= 1
    ? values[a] + (values[d] - values[a]) * fu + (values[b] - values[a]) * fv
    : values[c] + (values[b] - values[c]) * (1 - fu) + (values[d] - values[c]) * (1 - fv);
}

function distance2(x, z, [ax, az], [bx, bz]) {
  const u = bx - ax, v = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * u + (z - az) * v) / (u * u + v * v || 1)));
  return (x - ax - t * u) ** 2 + (z - az - t * v) ** 2;
}

// 路面の細かな凹凸を増幅せず、長い上り下りだけを強める。
// 東西・南北に約80m幅の移動平均を2回かけ、中央に近い標高ほど重く見る。
function enhanceHills({ heights, nx, nz, dx, dz }) {
  const row = nx + 1;
  const scratch = new Float32Array(heights.length);
  const hills = new Float32Array(heights.length);
  function average(src, dest, length, lines, step, lineStep, radius) {
    for (let line = 0; line < lines; line++) {
      const start = line * lineStep;
      let sum = 0;
      for (let i = -radius; i < length; i++) {
        if (i + radius < length) sum += src[start + (i + radius) * step];
        if (i > radius) sum -= src[start + (i - radius - 1) * step];
        if (i >= 0) dest[start + i * step] = sum / (1 + Math.min(i, radius) + Math.min(length - 1 - i, radius));
      }
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    average(pass ? hills : heights, scratch, row, nz + 1, 1, row, Math.round(40 / dx));
    average(scratch, hills, nz + 1, row, row, 1, Math.round(40 / dz));
  }
  const base = hills[Math.floor(nz / 2) * row + Math.floor(nx / 2)];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const k = j * row + i;
    // 中心付近では丘の高低差を約35%増やす。補正は最大7mで、外周ではゼロに戻す。
    const edge = Math.min(i * dx, (nx - i) * dx, j * dz, (nz - j) * dz);
    const t = Math.min(1, edge / 400);
    heights[k] += 7 * Math.tanh((hills[k] - base) / 20) * t * t * (3 - 2 * t);
  }
}

// 境界線を格子の縦・横・対角線で分割し、線が横切る三角形だけを水平にする。
// マス全体を対象にすると、細い道を挟んだ高さの違う施設がつながってしまう。
function traceEdge(vertices, a, b, nx, nz) {
  const [u, v] = a, du = b[0] - u, dv = b[1] - v;
  const cuts = [0, 1];
  for (const [start, delta] of [[u, du], [v, dv], [u + v, du + dv]]) {
    const end = start + delta;
    for (let n = Math.floor(Math.min(start, end)) + 1; n < Math.max(start, end); n++) {
      cuts.push((n - start) / delta);
    }
  }
  cuts.sort((a, b) => a - b);
  for (let m = 1; m < cuts.length; m++) {
    if (cuts[m] - cuts[m - 1] < 1e-10) continue;
    const t = (cuts[m] + cuts[m - 1]) / 2;
    const x = u + t * du, z = v + t * dv, i = Math.floor(x), j = Math.floor(z);
    if (i < 0 || i >= nx || j < 0 || j >= nz) continue;
    const k = j * (nx + 1) + i;
    vertices.add(k + 1).add(k + nx + 1).add(x + z <= i + j + 1 ? k : k + nx + 2);
  }
}

function levelSites(grid, toXZ, inside) {
  const { x0, z0, dx, dz, nx, nz, heights } = grid;
  const groups = [];
  for (const site of [...parkingLots, ...grounds.filter(f => f.kind !== "paddock")]) {
    const pts = site.pts.map(p => toXZ(...p));
    const coords = pts.map(([x, z]) => [(x - x0) / dx, (z - z0) / dz]);
    const xs = coords.map(p => p[0]), zs = coords.map(p => p[1]);
    const left = Math.max(0, Math.ceil(Math.min(...xs))), right = Math.min(nx, Math.max(...xs));
    const top = Math.max(0, Math.ceil(Math.min(...zs))), bottom = Math.min(nz, Math.max(...zs));
    const vertices = new Set();
    coords.forEach((a, i) => traceEdge(vertices, a, coords[(i + 1) % coords.length], nx, nz));
    for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
      if (inside(i, j, coords)) vertices.add(j * (nx + 1) + i);
    }
    if (!vertices.size) continue;
    for (let i = groups.length - 1; i >= 0; i--) {
      if (![...groups[i]].some(k => vertices.has(k))) continue;
      for (const k of groups[i]) vertices.add(k);
      groups.splice(i, 1);
    }
    groups.push(vertices);
  }
  const levels = groups.map(group => {
    const values = [...group].map(k => heights[k]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  });
  // 近接する敷地の間に短い急坂を作らないよう、両側の高さを少しずつ寄せる。
  const row = nx + 1;
  for (let a = 0; a < groups.length; a++) for (let b = 0; b < a; b++) {
    let gap2 = Infinity;
    for (const i of groups[a]) for (const j of groups[b]) {
      const x = (i % row - j % row) * dx, z = (Math.floor(i / row) - Math.floor(j / row)) * dz;
      gap2 = Math.min(gap2, x * x + z * z);
    }
    if (gap2 > 56 ** 2) continue;
    const diff = levels[a] - levels[b];
    const move = Math.sign(diff) * Math.max(0, Math.abs(diff) - 0.08 * Math.sqrt(gap2)) / 2;
    levels[a] -= move;
    levels[b] += move;
  }
  const fixed = new Uint8Array(heights.length);
  groups.forEach((group, i) => {
    for (const k of group) {
      fixed[k] = 1;
      heights[k] = levels[i];
    }
  });
  return fixed;
}

// 道沿いは舗装の幅と路肩までを重点的にならす。遠くの斜面には影響させない。
function roadWeights(grid, roads, widths, toXZ) {
  const { x0, z0, dx, dz, nx, nz, heights } = grid;
  const weights = new Float32Array(heights.length);
  for (const road of roads) {
    const pts = road.pts.map(p => toXZ(...p));
    const width = (widths[road.kind] || 2.2) / 2;
    const margin = Math.hypot(dx, dz) + width;
    for (let n = 1; n < pts.length; n++) {
      const a = pts[n - 1], b = pts[n];
      const left = Math.max(0, Math.ceil((Math.min(a[0], b[0]) - margin - x0) / dx));
      const right = Math.min(nx, (Math.max(a[0], b[0]) + margin - x0) / dx);
      const top = Math.max(0, Math.ceil((Math.min(a[1], b[1]) - margin - z0) / dz));
      const bottom = Math.min(nz, (Math.max(a[1], b[1]) + margin - z0) / dz);
      for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
        const d = Math.sqrt(distance2(x0 + i * dx, z0 + j * dz, a, b));
        const k = j * (nx + 1) + i;
        weights[k] = Math.max(weights[k], Math.min(1, (margin - d) / (margin - width)));
      }
    }
  }
  return weights;
}

// 路肩を含む隣同士の頂点で、急な高低差を前後に分散する。
// 敷地の端では道路側だけ動かす。敷地同士の間で必要な斜面は残す。
function easeApproaches(grid, fixed, road) {
  const { nx, nz, heights, dx, dz } = grid;
  const row = nx + 1;
  const edges = [];
  for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) {
    const k = j * row + i;
    if (road[k] < 0.1) continue;
    if (road[k + 1] >= 0.1) edges.push(k, k + 1, dx);
    if (road[k + row] >= 0.1) edges.push(k, k + row, dz);
  }
  // 長い坂の途中で高低差が一か所に集中しないよう、道路に沿って広く分散する。
  for (let pass = 0; pass < 80; pass++) {
    for (let i = 0; i < edges.length; i += 3) {
      const a = edges[i], b = edges[i + 1];
      const delta = heights[b] - heights[a];
      const excess = Math.abs(delta) - edges[i + 2] * 0.075;
      if (excess <= 0 || (fixed[a] && fixed[b])) continue;
      const move = Math.sign(delta) * excess / (2 - fixed[a] - fixed[b]);
      if (!fixed[a]) heights[a] += move;
      if (!fixed[b]) heights[b] -= move;
    }
  }
}

export function createTerrain({ dem, toXZ, inside, roads, widths }) {
  const [x0, z0] = toXZ(dem.west, dem.north), [x1, z1] = toXZ(dem.east, dem.south);
  const nx = Math.min(448, dem.w - 1), nz = Math.min(448, dem.h - 1);
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, row = nx + 1;
  const heights = new Float32Array(row * (nz + 1));
  const grid = { x0, z0, x1, z1, dx, dz, nx, nz, heights };
  // 元の標高タイルの南北方向はメルカトル座標。
  const merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
  const north = merc(dem.north), south = merc(dem.south);
  const data = dem.data;
  for (let j = 0; j <= nz; j++) {
    const lat = dem.north + (dem.south - dem.north) * j / nz;
    const v = (north - merc(lat)) / (north - south) * (dem.h - 1);
    const b = Math.min(dem.h - 2, Math.floor(v)), t = v - b;
    for (let i = 0; i <= nx; i++) {
      const u = i * (dem.w - 1) / nx, a = Math.min(dem.w - 2, Math.floor(u)), s = u - a;
      const k = b * dem.w + a;
      heights[j * row + i] = (data[k] * (1 - s) + data[k + 1] * s) * (1 - t)
        + (data[k + dem.w] * (1 - s) + data[k + dem.w + 1] * s) * t;
    }
  }

  enhanceHills(grid);
  const original = heights.slice();
  const fixed = levelSites(grid, toXZ, inside);
  const road = roadWeights(grid, roads, widths, toXZ);
  // 平地の小さな凹凸を抑え、急な地形の境目では元の高さを強く残す。
  // 造成した区画の周りでは元の標高に戻す力を弱め、数マスかけて斜面につなぐ。
  const influence = new Float32Array(fixed);
  for (let pass = 0; pass < 3; pass++) {
    const prior = influence.slice();
    for (let j = 1; j < nz; j++) for (let i = 1, k = j * row + 1; i < nx; i++, k++) {
      influence[k] = Math.max(prior[k], 0.8 * Math.max(prior[k - 1], prior[k + 1], prior[k - row], prior[k + row]));
    }
  }
  const blend = new Float32Array(heights.length);
  for (let j = 1; j < nz; j++) for (let i = 1, k = j * row + 1; i < nx; i++, k++) {
    if (fixed[k]) continue;
    const rise = Math.hypot(original[k + 1] - original[k - 1], original[k + row] - original[k - row]);
    const local = 0.6 / (1 + rise * rise / 4);
    blend[k] = Math.max(local, 0.9 * road[k], 1.18 * influence[k]);
  }
  const next = heights.slice();
  for (let pass = 0; pass < 10; pass++) {
    for (let k = row + 1; k < heights.length - row - 1; k++) {
      if (!blend[k]) continue;
      const mean = (heights[k - 1] + heights[k + 1] + heights[k - row] + heights[k + row]) / 4;
      next[k] = original[k] + blend[k] * (mean - original[k]);
    }
    heights.set(next);
  }
  easeApproaches(grid, fixed, road);
  grid.heightAt = (x, z) => sampleTerrain(grid, x, z);
  return grid;
}
