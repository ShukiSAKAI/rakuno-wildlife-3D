import { parkingLots } from "./parking-lots.js";
import { grounds } from "./sports-grounds.js";
import { roadWidth } from "./road-surface.js";

import { sampleTerrain } from "./terrain-sample.js";
export { sampleTerrain };

// 描画と同じ対角線で格子を割り、頂点に接する面の法線を面積で重み付けする。
// 等間隔なので各面の傾きは隣り合う標高の差から求まる。縁や角でも同じ計算。
export function terrainNormals({ heights, dx, dz, nx, nz }) {
  const field = new Float32Array(heights.length * 3), row = nx + 1;
  function add(i,x,z) {
    field[3*i] += x;
    field[3*i+1] += 1;
    field[3*i+2] += z;
  }
  for (let j = 0; j < nz; j++) for (let i = j*row; i < j*row+nx; i++) {
    const k = i+row;
    const x = (heights[i]-heights[i+1])/dx, z = (heights[i]-heights[k])/dz;
    const u = (heights[k]-heights[k+1])/dx, v = (heights[i+1]-heights[k+1])/dz;
    add(i,x,z); add(k,x,z); add(i+1,x,z);
    add(k,u,v); add(k+1,u,v); add(i+1,u,v);
  }
  for (let i = 0; i < field.length; i += 3) {
    const x = field[i], y = field[i+1], z = field[i+2];
    const inv = 1 / Math.sqrt(x*x+y*y+z*z);
    field[i] *= inv;
    field[i+1] *= inv;
    field[i+2] *= inv;
  }
  return field;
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
    // 並木と寮への長い坂は少し強める。局所の段差には足さず、外周では補正をゼロに戻す。
    const edge = Math.min(i * dx, (nx - i) * dx, j * dz, (nz - j) * dz);
    const t = Math.min(1, edge / 400);
    heights[k] += 4.75 * Math.tanh((hills[k] - base) / 20) * t * t * (3 - 2 * t);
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
  // 車列のない小区画には元の傾斜を残す。清温寮前などで、5m格子の頂点を
  // 共有した別の駐車場が同じ高さにつながるのを防ぐ。
  for (const site of [...parkingLots.filter(lot => lot.rows.length), ...grounds.filter(f => f.kind !== "paddock")]) {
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
  const bounds = groups.map(group => {
    let minI = nx, maxI = 0, minJ = nz, maxJ = 0;
    for (const k of group) {
      const i = k % row, j = Math.floor(k / row);
      minI = Math.min(minI,i); maxI = Math.max(maxI,i);
      minJ = Math.min(minJ,j); maxJ = Math.max(maxJ,j);
    }
    return {minI, maxI, minJ, maxJ};
  });
  for (let a = 0; a < groups.length; a++) for (let b = 0; b < a; b++) {
    // 東西・南北どちらかで既に離れていれば、全頂点の組み合わせを調べずに済む。
    const A = bounds[a], B = bounds[b];
    if (Math.max(A.minI-B.maxI,B.minI-A.maxI)*dx > 56 ||
        Math.max(A.minJ-B.maxJ,B.minJ-A.maxJ)*dz > 56) continue;
    let gap2 = Infinity;
    for (const i of groups[a]) for (const j of groups[b]) {
      const x = (i % row - j % row) * dx, z = (Math.floor(i / row) - Math.floor(j / row)) * dz;
      gap2 = Math.min(gap2, x * x + z * z);
    }
    if (gap2 > 56 ** 2) continue;
    const diff = levels[a] - levels[b];
    // 道の両側に法面がある。離れた二つの敷地には路面の約2倍までの勾配を許す。
    const gap = Math.sqrt(gap2);
    const move = Math.sign(diff) * Math.max(0, Math.abs(diff) - (gap < 25 ? .135 : .16)*gap) / 2;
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
  const center = new Set();
  // 各頂点から道の中心へ下ろした垂線。高さをならした後にも使う。単位はcm。
  const offset = new Int16Array(heights.length*2);
  for (const road of roads) {
    const pts = road.pts.map(p => toXZ(...p));
    const coords = pts.map(([x,z]) => [(x-x0)/dx, (z-z0)/dz]);
    const width = roadWidth(road,widths) / 2;
    const margin = Math.max(dx, dz)*.7 + width;
    for (let n = 1; n < pts.length; n++) {
      const a = pts[n - 1], b = pts[n];
      const u=b[0]-a[0], v=b[1]-a[1], length2=u*u+v*v;
      if (length2 < .0001) continue;
      traceEdge(center, coords[n-1], coords[n], nx, nz);
      const left = Math.max(0, Math.ceil((Math.min(a[0], b[0]) - margin - x0) / dx));
      const right = Math.min(nx, (Math.max(a[0], b[0]) + margin - x0) / dx);
      const top = Math.max(0, Math.ceil((Math.min(a[1], b[1]) - margin - z0) / dz));
      const bottom = Math.min(nz, (Math.max(a[1], b[1]) + margin - z0) / dz);
      for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
        const x=x0+i*dx-a[0], z=z0+j*dz-a[1];
        const t=Math.max(0,Math.min(1,(x*u+z*v)/length2));
        const rx=t*u-x, rz=t*v-z, d=Math.sqrt(rx*rx+rz*rz);
        const k=j*(nx+1)+i;
        const w=Math.min(1,(margin-d)/(margin-width));
        if (w <= weights[k]) continue;
        weights[k]=w;
        // 曲がり角や行き止まりの先まで平らにしない。
        offset[2*k]=t>0 && t<1 ? Math.round(rx*100) : 0;
        offset[2*k+1]=t>0 && t<1 ? Math.round(rz*100) : 0;
      }
    }
  }
  // 斜めの細道では、中心線を支える三角形の遠い角も勾配制限に含める。
  for (const k of center) weights[k] = Math.max(weights[k], .01);
  return {weights,offset};
}

// 路肩を含む隣同士の頂点で、急な高低差を前後に分散する。
// 敷地の端では道路側だけ動かす。敷地同士の間で必要な斜面は残す。
function easeApproaches(grid, fixed, road) {
  const { nx, nz, heights, dx, dz } = grid;
  const row = nx + 1;
  // 全道を毎回なぞらず、高さが変わった点とその隣だけを次の周回で確かめる。
  const active = [], queued = new Uint8Array(heights.length);
  for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) {
    const k = j * row + i;
    if (road[k] && !fixed[k]) { active.push(k); queued[k] = 1; }
  }
  function settle(a, b, step) {
    if ((!road[b] && !fixed[b]) || b < row || b >= nz*row || b%row === 0 || b%row === nx) return;
    // 路肩がそのまま敷地の端に接する場合、法面の傾斜は許しつつ崖を作らない。
    const limit = step * (road[b] ? .08 : .22);
    const delta = heights[b] - heights[a];
    const excess = Math.abs(delta) - limit;
    if (excess <= .001) return;
    const move = Math.sign(delta) * excess / (fixed[b] ? 1 : 2);
    heights[a] += move;
    if (!queued[a]) { queued[a] = 1; active.push(a); }
    if (!fixed[b]) {
      heights[b] -= move;
      if (!queued[b]) { queued[b] = 1; active.push(b); }
    }
  }
  for (let pass = 0; pass < 240 && active.length; pass++) {
    const length = active.length;
    for (let i=0; i<length; i++) {
      const k = active[i];
      queued[k] = 0;
      settle(k, k-1, dx);
      settle(k, k+1, dx);
      settle(k, k-row, dz);
      settle(k, k+row, dz);
    }
    active.copyWithin(0,length);
    active.length -= length;
  }
}

// 道・競技場の造成で元の地表とのずれが大きくなった場所だけをつなぐ。
// 元から段差がある場合はその傾斜を許し、平地に人工的な崖を作らない。
function joinBanks({ heights, nx, nz, dx, dz }, original, fixed, road) {
  const row = nx + 1, edge = nz * row;
  const next = [], queued = new Uint8Array(heights.length);
  function enqueue(k) {
    if (queued[k]) return;
    next.push(k);
    queued[k] = 1;
  }
  for (let k=row+1; k<edge; k++) {
    if ((road[k] || fixed[k]) && Math.abs(heights[k]-original[k]) > .22) enqueue(k);
  }
  function spread(a, b, step) {
    if (b < row || b >= edge || b%row === 0 || b%row === nx) return;
    const keepA = fixed[a] || road[a], keepB = fixed[b] || road[b];
    if (keepA && keepB) return;
    const delta = heights[b]-heights[a];
    const relief = Math.abs(original[b]-original[a]);
    const excess = Math.abs(delta) - Math.max(.18*step, relief+.055*step);
    if (excess <= .002) return;
    const move = Math.sign(delta)*excess / (keepA || keepB ? 1 : 2);
    if (!keepA) {
      heights[a] += move;
      enqueue(a);
    }
    if (!keepB) {
      heights[b] -= move;
      enqueue(b);
    }
  }
  // 重なる法面は一方の調整がもう一方を動かす。路面は固定し、変わった点だけを再確認する。
  for (let pass=0; next.length && pass<16; pass++) {
    const n = next.length;
    for (let i=0; i<n; i++) {
      const k = next[i];
      queued[k]=0;
      spread(k, k-1, dx);
      spread(k, k+1, dx);
      spread(k, k-row, dz);
      spread(k, k+row, dz);
    }
    next.copyWithin(0,n);
    next.length -= n;
  }
}

// 水面は水平。標高格子が岸や道をまたぐ部分では、地面のほうを高く残して
// 水面を隠す。水位はゲーム用の推定で、水深を表すものではない。
function levelWater(grid, water, toXZ, inside, fixed, road) {
  const {x0,z0,nx,nz,dx,dz,heights}=grid, row=nx+1;
  const levels=new Map();
  for (const site of water) {
    if (!site.basin || site.pts.length<3) continue;
    const coords=site.pts.map(p=>{
      const [x,z]=toXZ(...p);
      return [(x-x0)/dx,(z-z0)/dz];
    });
    const xs=coords.map(p=>p[0]), zs=coords.map(p=>p[1]);
    const i0=Math.max(1,Math.ceil(Math.min(...xs))), i1=Math.min(nx-1,Math.max(...xs));
    const j0=Math.max(1,Math.ceil(Math.min(...zs))), j1=Math.min(nz-1,Math.max(...zs));
    const bed=new Set(), samples=[];
    for (let j=j0;j<=j1;j++) for (let i=i0;i<=i1;i++) {
      if (!inside(i,j,coords)) continue;
      const k=j*row+i;
      bed.add(k);
      if (!fixed[k] && !road[k]) samples.push(heights[k]);
    }
    if (samples.length<4) continue;
    samples.sort((a,b)=>a-b);
    const level=samples[Math.floor(samples.length*.68)];
    levels.set(site,level);
    coords.forEach((a,i)=>traceEdge(bed,a,coords[(i+1)%coords.length],nx,nz));
    // 道路や造成済みの敷地を固定して岸から内側に寄せる。急な岸では
    // 元の傾斜を許すが、水位をそろえるために人工の段差を作らない。
    const surface=new Map();
    for (const k of bed) {
      if (!fixed[k] && !road[k] && k>row && k<row*nz && k%row && k%row<nx) surface.set(k,level);
    }
    const directions=[-row,-1,1,row];
    for (let pass=0;pass<12;pass++) {
      let changed=false;
      for (const [k,y] of surface) {
        let h=y;
        for (const d of directions) {
          const b=k+d, bank=surface.get(b) ?? heights[b];
          const limit=Math.max(.23*(Math.abs(d)===1?dx:dz), Math.abs(heights[k]-heights[b])+.025);
          // 元の高さの側にだけ戻す。両岸が近いときも一方を押し下げない。
          h=heights[k]>level ? Math.max(h,bank-limit) : Math.min(h,bank+limit);
        }
        if (Math.abs(h-y)>.001) {surface.set(k,h);changed=true;}
      }
      if (!changed) break;
    }
    for (const [k,y] of surface) heights[k]=y;
  }
  return levels;
}

export function createTerrain({ dem, toXZ, inside, roads, widths, water=[] }) {
  const [x0, z0] = toXZ(dem.west, dem.north), [x1, z1] = toXZ(dem.east, dem.south);
  const nx = Math.min(768, dem.w - 1), nz = Math.min(768, dem.h - 1);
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
  const {weights:road,offset} = roadWeights(grid, roads, widths, toXZ);
  // 平地の小さな凹凸を抑え、急な地形の境目では元の高さを強く残す。
  // 造成地の縁でも、標高に現れている斜面の折れ目を残す。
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
    const slope = rise / (dx + dz);
    const steep = Math.min(1, Math.max(0, (slope - .07) / .15));
    const local = .62 - .53 * steep;
    blend[k] = Math.max(local, 0.9 * road[k], (1.18 - .52*steep) * influence[k]);
  }
  const next = heights.slice();
  for (let pass = 0; pass < 6; pass++) {
    for (let k = row + 1; k < heights.length - row - 1; k++) {
      if (!blend[k]) continue;
      const mean = (heights[k - 1] + heights[k + 1] + heights[k - row] + heights[k + row]) / 4;
      next[k] = original[k] + blend[k] * (mean - original[k]);
    }
    heights.set(next);
  }
  // 線に沿う登り下りは保ち、幅方向の傾きだけ中心線に寄せる。
  // 車の並ぶ駐車場や競技場は水平のまま。急斜面での補正は片側40cmまで。
  for (let j=1; j<nz; j++) for (let i=1, k=j*row+1; i<nx; i++,k++) {
    if (!road[k] || fixed[k] || !(offset[2*k] || offset[2*k+1])) continue;
    const x=x0+i*dx+offset[2*k]*.01, z=z0+j*dz+offset[2*k+1]*.01;
    const delta=sampleTerrain(grid,x,z)-heights[k];
    next[k]+=Math.max(-.4,Math.min(.4,delta))*Math.sqrt(road[k]);
  }
  heights.set(next);
  easeApproaches(grid, fixed, road);
  joinBanks(grid, original, fixed, road);
  grid.waterLevels=levelWater(grid, water, toXZ, inside, fixed, road);
  grid.heightAt = (x, z) => sampleTerrain(grid, x, z);
  return grid;
}
