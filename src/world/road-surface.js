import { roofAxis } from "./farm-roof.js";

// 道の幅 (m)。国道12号は上下線が別の道になっているので、片側2車線ぶん。
export const ROAD_W = { trunk: 8, primary: 9, secondary: 8, tertiary: 7, residential: 6, service: 4.5, unclassified: 6 };

export function roadWidth(road, widths = ROAD_W) {
  return road.width ?? widths[road.kind] ?? 2.2;
}

// 幅や歩きやすさは道の分類で決め、地図にある舗装の種類は見た目にだけ使う。
export const GROUND = { ordinary:0, asphalt:1, stone:2, dirt:3, steps:4, porch:5, ditch:6 };
export const DITCH_WIDTH = 1.85; // 両側の法面を含む見た目の幅。水面は中央の細い部分。
export const openDitch = f => f.kind==="ditch" && !f.covered;
export function roadFinish(road,paved) {
  if (road.kind==="ditch") return GROUND.ditch;
  if (road.kind === "steps") return GROUND.steps;
  if (road.surface === "cobblestone") return GROUND.stone;
  if (["ground","unpaved","compacted","gravel"].includes(road.surface)) return GROUND.dirt;
  if (!paved && (road.surface === "asphalt" || road.surface === "paved")) return GROUND.asphalt;
  return GROUND.ordinary;
}

// 道の帯を地面と同じ格子・対角線で切る。各頂点は格子座標と路面模様の座標を持つ。
function split(poly, axis, cut) {
  const low = [], high = [];
  let a = poly[poly.length - 1], da = axis(a) - cut;
  for (const b of poly) {
    const db = axis(b) - cut;
    if (da * db < 0) {
      const t = da / (da - db);
      const p = [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t,
                 a[2]+(b[2]-a[2])*t, a[3]+(b[3]-a[3])*t];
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
  let lo = Infinity, hi = -Infinity;
  for (const p of poly) {
    const v = axis(p);
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const start = Math.max(0, Math.floor(lo));
  const end = Math.min(count, Math.ceil(hi));
  if (lo < 0) poly = split(poly, axis, 0)[1];
  for (let i = start; i < end && poly.length >= 3; i++) {
    if (hi <= i+1) { emit(poly,i); break; }
    const [part, rest] = split(poly, axis, i + 1);
    emit(part, i);
    poly = rest;
  }
}

const east = p => p[0], south = p => p[1], diagonal = p => p[0] + p[1];

// 道も広場も、地面の三角形をまたがない凸多角形に分ける。座標は地形の格子単位。
export function terrainFaces(poly, nx, nz, face) {
  bands(poly, east, nx, (column, i) => {
    bands(column, south, nz, (cell, j) => {
      if (cell.length < 3) return;
      const [first, second] = split(cell, diagonal, i + j + 1);
      face(first);
      face(second);
    });
  });
}

// 地図の同じ点に集まる進行方向と道幅。地図上で重なるだけの立体交差はつながない。
export function junctions(roads, widths, toXZ) {
  const nodes = new Map();
  for (const r of roads) {
    const half = roadWidth(r,widths) * .52;
    if (half < 1.55 && !r.crossing) continue;
    let previous;
    for (const p of r.pts) {
      const key = p.join(",");
      let node = nodes.get(key);
      if (!node) {
        const [x,z] = toXZ(...p);
        node = { x, z, arms: [] };
        nodes.set(key, node);
      }
      if (previous && node !== previous) {
        const x = node.x - previous.x, z = node.z - previous.z, length = Math.hypot(x,z);
        if (length > .01) {
          previous.arms.push({ x:x/length, z:z/length, half });
          node.arms.push({ x:-x/length, z:-z/length, half });
        }
      }
      previous = node;
    }
  }
  return nodes;
}

// 分岐先の幅と入射角から、左右それぞれの縁石を途切れさせる長さを決める。
// T字路で、反対側の歩道まで途切れないようにする。
function openings(arms, tx, tz, half) {
  const gap = [0, 0];
  if (!arms || arms.length < 3) return gap;
  for (const arm of arms) {
    const side = tx*arm.z - tz*arm.x;
    if (Math.abs(side) < .14) continue;
    const dot = tx*arm.x + tz*arm.z;
    const length = (arm.half + half*dot + .18) / Math.abs(side);
    const i = side > 0 ? 0 : 1;
    gap[i] = Math.max(gap[i], Math.min(half * 3.5, length));
  }
  return gap;
}

function paintWidth(arms, x, z) {
  let width = 0;
  for (const arm of arms ?? []) {
    const sin = Math.abs(x * arm.z - z * arm.x);
    if (sin > .55 && arm.half > 1.55) width = Math.max(width, (arm.half - .45) / sin);
  }
  return width;
}

export function roadSurface(grid, roads, widths, toXZ, paved, marking = false, buildings = [], waterways = [], triangulate) {
  const { x0, z0, dx, dz, nx, nz, heightAt } = grid;
  const positions = [], uvs = [], indices = [];
  const snow = paved && !marking ? [] : null;
  const finishes = marking ? null : [];
  let coverage, finish;
  // 道同士の交差で模様がちらつかないよう、車道を歩道より数mm上に置く。
  let lift = marking ? 0.023 : paved ? 0.012 : 0.006;
  const nodes = paved ? junctions(roads, widths, toXZ) : null;
  // 白樺入口で交わる車道だけが対象。地図の接続が変われば通常の処理に戻す。
  const corners = [];
  const gate = snow && roads[620]?.pts[0]?.join(",");
  const birch = gate && roads[124]?.pts[7]?.join(",") === gate &&
    roads[668]?.pts[1]?.join(",") === gate && nodes.get(gate)?.arms;
  function face(poly) {
    if (poly.length < 3) return;
    // split が両側に渡した同じ点だけを共有する。交差点のように位置が
    // 同じでも路面の模様や積雪が違う頂点はまとめない。
    for (const p of poly) {
      if (p[4] !== undefined) continue;
      p[4] = positions.length / 3;
      const [i, j, u, v] = p;
      const x = x0 + i * dx, z = z0 + j * dz;
      positions.push(x, heightAt(x, z) + lift, z);
      uvs.push(u, v);
      if (snow) snow.push(coverage);
      if (finishes) finishes.push(finish);
    }
    for (let i = 2; i < poly.length; i++) {
      const [ax, az] = poly[0], [bx, bz] = poly[i - 1], [cx, cz] = poly[i];
      const area = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      if (area > 1e-9) indices.push(poly[0][4], poly[i-1][4], poly[i][4]);
    }
  }
  const strip = poly => terrainFaces(poly, nx, nz, face);
  // 排水溝は歩道と一緒に描くが、道の高さや交差点の計算には入れない。
  const lines = paved || marking ? roads : roads.concat(waterways.filter(openDitch));
  for (const road of lines) {
    if (openDitch(road)) lift=.002;
    if (marking && road.crosswalks) {
      // 横断方向に白線を並べ、両端は縁石の手前で止める。
      for (const [i,j,d] of road.crosswalks) {
        const [x,z] = toXZ(...road.pts[i]), [a,b] = toXZ(...road.pts[j]);
        const length = Math.hypot(a-x,b-z);
        if (length < d + 1.45) continue;
        const u = (a-x)/length, v = (b-z)/length, half = roadWidth(road,widths)*.44;
        const corner = (side,t) => [
          (x+u*(d+side*1.4)-v*t-x0)/dx, (z+v*(d+side*1.4)+u*t-z0)/dz,
          (1-side)/2, (t+half)*Math.round(2*half/.88)/(2*half),
        ];
        strip([corner(-1,-half),corner(-1,half),corner(1,half),corner(1,-half)]);
      }
    }
    const width = marking ? (road.divider ? .14 : 3.4) : openDitch(road) ? DITCH_WIDTH : roadWidth(road,widths);
    if (marking ? !road.crossing && !road.divider : (width > 3) !== paved) continue;
    coverage = road.kind === "service" ? 255 : width <= 6 ? 127 : 0;
    finish = roadFinish(road,paved);
    const points = [];
    const turns = [];
    for (const pt of road.pts) {
      const p = toXZ(...pt), prev = points.at(-1);
      if (prev && Math.hypot(p[0] - prev[0], p[1] - prev[1]) <= 0.01) continue;
      points.push(p);
      if (nodes) turns.push(nodes.get(pt.join(","))?.arms);
    }
    // 広場は外周を一周する細い道とは区別し、格子の折れ目に沿って中も敷き詰める。
    if (road.plaza && triangulate && !paved && !marking) {
      const {dx:u,dz:v}=roofAxis(points);
      const poly=points.map(([x,z])=>[(x-x0)/dx,(z-z0)/dz,(x*u+z*v)/2.2,(z*u-x*v)/6]);
      for (const [i,j,k] of triangulate(points)) {
        const a=poly[i], b=poly[j], c=poly[k];
        strip((b[1]-a[1])*(c[0]-a[0])>(b[0]-a[0])*(c[1]-a[1]) ? [a,b,c] : [a,c,b]);
      }
      continue;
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
      const step = marking ? road.divider ? 7 : .92 : 6;
      // 駐車場内の通路は白線や縁石のない舗装部分だけを使う。
      const edge = side => [(x - tz * scale * side - x0) / dx, (z + tx * scale * side - z0) / dz,
        .5 - side * (road.aisle && !marking ? .285 : .5), distance / step];
      const current = [edge(1), edge(-1)];
      if (previous) {
        if (marking) {
          // 歩道・中央分離帯を塗らない。横断地点では車線の破線をいったん止める。
          const u = (x-a[0])/len, v = (z-a[1])/len;
          function mark(lo, hi) {
            if (hi-lo < .05) return;
            const at = (side, d) => previous[side].slice(0,4).map((val,k) => val + (current[side][k]-val)*d/len);
            strip([at(0,lo),at(0,hi),at(1,hi),at(1,lo)]);
          }
          if (road.divider) {
            mark(turns[i-1]?.length > 2 ? 3.6 : 0, len - (turns[i]?.length > 2 ? 3.6 : 0));
          } else {
            const start = Math.min(len,paintWidth(turns[i-1],u,v));
            mark(0,start);
            mark(Math.max(start,len-paintWidth(turns[i],u,v)),len);
          }
        } else if (!road.aisle && (turns[i-1]?.length >= 3 || turns[i]?.length >= 3)) {
          const u = (x-a[0])/len, v = (z-a[1])/len;
          const start = openings(turns[i-1], u, v, width*.52);
          const end = openings(turns[i], -u, -v, width*.52).reverse();
          const cuts = [0, len];
          const firstVertex = uvs.length / 2;
          const inFront = road === roads[667] && points.length===2 && finish===GROUND.stone && paved;
          const east = inFront ? Math.max(...start)+.4 : 0;
          const west = inFront ? len-Math.max(...end)-.4 : len;
          if(inFront && east<west)cuts.push(east,west);
          let prevD=0;
          for (const d of start) if (d > 0 && d < len) cuts.push(d, Math.min(len,d+.4));
          for (const d of end) if (d > 0 && d < len) cuts.push(len-d, Math.max(0,len-d-.4));
          cuts.sort((a,b) => a-b);
          let last;
          for (let k = 0; k < cuts.length; k++) {
            const d = cuts[k];
            if (k && d-cuts[k-1] < .0001) continue;
            const line = previous.map((p, side) => {
              const q = current[side], t = d / len;
              const clear = Math.min(start[side] > 0 ? d-start[side] : 1, end[side] > 0 ? len-d-end[side] : 1);
              const margin = .215 * Math.min(1, Math.max(0, 1-clear/.4));
              return [p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t, side ? 1-margin : margin, p[3]+(q[3]-p[3])*t];
            });
            if(inFront && east<west){
              // 両素材の境目で頂点を共有しない。どの三角形にも材質を一つだけ渡す。
              const mid=(prevD+d)*.5;
              finish=mid<east||mid>west ? GROUND.ordinary : GROUND.stone;
              if (last) strip([last[0], line[0], line[1], last[1]].map(t=>t.slice(0,4)));
              finish=GROUND.stone; prevD=d;
            }else if (last) strip([last[0], line[0], line[1], last[1]]);
            last = line;
          }
          if (birch?.length === 4 && (turns[i-1] === birch || turns[i] === birch)) {
            // 道路の形と冬の雪は変えず、無雪期の縁石を角まで延ばす。
            // 左右の余白が違うので、地形で分割された点も元の道幅に対する割合に戻す。
            const forward = turns[i-1] === birch, gaps = forward ? start : end;
            const dir = forward ? 1 : -1, origin = (forward ? distance-len : distance)/step;
            const near = Math.min(...gaps), far = Math.max(...gaps);
            if (near > 0) {
              // 路面画像の格子が角で途切れる2か所だけ、角には石と舗装の部分を使う。
              const skip = road === roads[668] ? .34 : road === roads[124] && forward ? .28 : 0;
              const taper = skip*step*2.2;
              const margin = d => .215*Math.min(1,Math.max(0,1-d/.4));
              for (let j=firstVertex; j<uvs.length/2; j++) {
                const x=uvs[2*j], y=uvs[2*j+1], d=(y-origin)*dir*step;
                if (d > far+.4 && d > near+taper) continue;
                const left=margin(d-gaps[0]), right=margin(d-gaps[1]);
                const across=(x-left)/(1-left-right);
                const edge = g => .34*Math.max(0,1-d/g);
                const u=edge(gaps[0])*(1-across)+(1-edge(gaps[1]))*across;
                const shift=skip ? dir*skip*Math.max(0,Math.min(1,d/near,1-(d-near)/taper)) : 0;
                if (Math.abs(x-u)+Math.abs(shift)>1e-8) corners.push([j,x,y,u,y+shift]);
              }
            }
          }
        } else strip([previous[0], current[0], current[1], previous[1]]);
      }
      previous = current;
    }
  }
  // ひさしの下は舗装する。地面と同じ格子で分割し、車道や既存の歩道の下に敷く。
  if (!paved && !marking) {
    lift = .003;
    finish = GROUND.porch;
    for (const b of buildings) {
      if (b.kind !== "roof") continue;
      const pts = b.pts.map(p => toXZ(...p));
      const { dx:u, dz:v, area } = roofAxis(pts);
      const a = pts.map(([x,z])=>x*u+z*v), c = pts.map(([x,z])=>z*u-x*v);
      const from = Math.min(...a), to = Math.max(...a), lo = Math.min(...c), hi = Math.max(...c);
      if (Math.abs(area) < 1.91*(to-from)*(hi-lo) || hi-lo < 1) continue;
      function corner(s,t) {
        return [(s*u-t*v-x0)/dx, (s*v+t*u-z0)/dz, .12+.76*(t-lo)/(hi-lo), s/6];
      }
      strip([corner(from,lo),corner(from,hi),corner(to,hi),corner(to,lo)]);
    }
  }
  return { positions, uvs, indices, snow, finishes, corners };
}
