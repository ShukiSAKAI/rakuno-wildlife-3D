import { avenueMask } from "./approach.js";

// 東・南に1画素進むベクトルから、幹の座標を衛星画像の列と行に戻す。
function pixelIndex(grid, toXZ, quarters = false) {
  const { width, height, axes } = grid ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      width * height > 4_000_000 || !Array.isArray(axes) || axes.length !== 3 ||
      !axes.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return null;
  const [[x0, z0], [x1, z1], [x2, z2]] = axes.map(([lon, lat]) => toXZ(lon, lat));
  const a = x1 - x0, b = x2 - x0, c = z1 - z0, d = z2 - z0;
  const det = a * d - b * c;
  if (!Number.isFinite(det) || !det) return null;
  return (x, z) => {
    const u = ((x - x0) * d - (z - z0) * b) / det;
    const v = ((z - z0) * a - (x - x0) * c) / det;
    const i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= width || j >= height) return -1;
    const key = j*width+i;
    return quarters ? key*4 + (v-j >= .5 ? 2 : 0) + (u-i >= .5 ? 1 : 0) : key;
  };
}

function decoded(source, length) {
  if (typeof source !== "string") return null;
  try {
    const bytes = atob(source);
    if (bytes.length === length) return bytes;
  } catch { /* 壊れたデータは使わない */ }
  return null;
}

export function coniferLookup(canopy, toXZ) {
  const grid = canopy?.conifer, index = pixelIndex(grid, toXZ);
  if (!index) return null;
  const bytes = decoded(grid.bits, Math.ceil(grid.width * grid.height / 8));
  if (!bytes) return null;
  return (x, z) => {
    const k = index(x, z);
    return k >= 0 && Boolean(bytes.charCodeAt(k >> 3) & (128 >> (k & 7)));
  };
}

function validCells(cells) {
  return Array.isArray(cells) && cells.length > 0 && cells.every(p =>
    Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
}

// 木があると推定した画素だけに、夏と秋の緑から決めた濃さを入れる。
export function canopyDensity(canopy, toXZ) {
  if (!validCells(canopy?.cells)) return null;
  const bytes = decoded(canopy.density, canopy.cells.length);
  const index = pixelIndex(canopy.conifer, toXZ);
  if (!index || !bytes) return null;
  const values = new Uint8Array(canopy.conifer.width * canopy.conifer.height);
  for (let k=0; k<canopy.cells.length; k++) {
    const [lon,lat] = canopy.cells[k];
    const key = index(...toXZ(lon/1e6,lat/1e6));
    if (key < 0 || values[key]) return null;
    values[key] = Math.max(1,bytes.charCodeAt(k));
  }
  return (x,z) => (values[index(x,z)] || 0)/255;
}

// 10m区画の北西・北東・南西・南東の順。測量した幹の位置ではなく、
// 道に落ちた樹冠の真下や林内の隙間へ機械的に置かないための目安。
export function canopyHeight(canopy, toXZ) {
  if (!validCells(canopy?.cells)) return null;
  const index = pixelIndex(canopy.conifer,toXZ,true);
  const bytes = decoded(canopy.chm?.quadrants,4*canopy.cells.length);
  if (!index || !bytes) return null;
  // 林のある区画だけを索引にする。四分割の値は元の並びのまま参照する。
  const offsets = new Map();
  for (let k=0; k<canopy.cells.length; k++) {
    const [lon,lat] = canopy.cells[k];
    const cell = index(...toXZ(lon/1e6,lat/1e6)) >> 2;
    if (cell < 0 || offsets.has(cell)) return null;
    offsets.set(cell,k*4);
    for (let q=0; q<4; q++) {
      const height = bytes.charCodeAt(k*4+q);
      if (height>80 || (height && height<3)) return null;
    }
  }
  return (x,z) => {
    const pixel = index(x,z);
    const start = offsets.get(pixel >> 2);
    return start == null ? 0 : bytes.charCodeAt(start + (pixel & 3));
  };
}

// 植えた幹から次の幹までの最短距離を保つ。道路際に寄せた木が
// 隣の画素や、密に描く南縁緑地の散策路の木に重ならないようにする。
export function trunkSpacing(gap) {
  const bins = new Map();
  const bin = (x,z) => Math.floor(x/gap)*65536 + Math.floor(z/gap);
  const remember = (x,z) => {
    const key = bin(x,z);
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push({x,z});
  };
  function near(x,z,radius=gap) {
    const key = bin(x,z);
    for (let di=-1; di<=1; di++) for (let dj=-1; dj<=1; dj++) {
      const points = bins.get(key+di*65536+dj);
      if (points && points.some(p => (p.x-x)**2+(p.z-z)**2 < radius*radius)) return true;
    }
    return false;
  }
  return {near, remember};
}

export function campusTrees({ canopy, toXZ, inCampus, blocked, avenue, fields, pointInPoly, trail, noise,
  density = canopyDensity(canopy, toXZ), crown = canopyHeight(canopy, toXZ) }) {
  const cells = canopy?.cells;
  if (!validCells(cells)) return [];
  const plots = fields.filter(f => ["farmland", "meadow", "farmyard", "construction"].includes(f.osm) ||
    ["pasture", "field", "corn", "bare", "paddy"].includes(f.kind))
    .map(f => {
      const poly = f.pts.map(([lon,lat]) => toXZ(lon,lat));
      const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
      // 炭化プラント棟南の芝地は、広域の色分けでは牧草地に含まれる。
      const grass = f.osm === "grass" && f.kind === "pasture";
      return { poly, grass, x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs) };
    });
  const inField = (x,z,height) => plots.some(p => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 &&
    !(p.grass && height >= 5) && pointInPoly(x,z,p.poly));
  const nearAvenue = avenueMask(avenue, toXZ);
  const alongTrail = trunkSpacing(10), spacing = trunkSpacing(4.6);
  for (const pt of trail) alongTrail.remember(pt.x,pt.z);
  const extra = [];
  for (const [i,j] of cells) {
    const [cx, cz] = toXZ(i / 1e6, j / 1e6);
    if (alongTrail.near(cx,cz) || nearAvenue(cx,cz) || (!crown && inField(cx,cz))) continue;
    const cover = density ? density(cx,cz) : .65;
    if (density && noise(i,j,9) > (crown ? .57 : .32) + 1.05*cover) continue;
    const pairChance = crown ? (cover-.65)*1.52 : (cover-.77)*1.2;
    const target = density && noise(i,j,10) < pairChance ? 2 : 1;
    // 画素の中だけで場所を探す。道に当たったときに反対側の畑まで移さない。
    let planted = 0;
    const start = Math.floor(noise(i,j,20)*4);
    for (let k=0; k<(crown ? 8 : density ? 5 : 1) && planted<target; k++) {
      const span = crown ? 3.4 : density ? (k ? 9 : 7) : 5;
      const q = (start+k)%4;
      const x = cx + (noise(i,j,11+k*2)-.5)*span + (crown ? (q&1 ? 2.5 : -2.5) : 0);
      const z = cz + (noise(i,j,12+k*2)-.5)*span + (crown ? (q&2 ? 2.5 : -2.5) : 0);
      const approx = crown?.(x,z);
      if (crown && !approx) continue;
      if (!inCampus(x,z) || nearAvenue(x,z) || blocked(x,z) || inField(x,z,approx) || spacing.near(x,z)) continue;
      spacing.remember(x,z);
      extra.push({ x,z,i:i+planted,j,campus:true,cover,approx });
      planted++;
    }
  }
  return extra;
}
