// 描画、歩ける場所、観察ビンゴの中継用データで、壁と通路の形をそろえる。
export const DEFAULT_BUILDING_H = 9; // 高さ情報が無い建物の高さ (m)
export const ROOF_H = 3.5;           // 屋根だけの建物（ひさし・車寄せ）の屋根の高さ (m)
export const PASS_H = 2.2;           // 建物の下がこの高さ以上あいていれば通れる (m)
export const CENTRAL_ROOF_OPENING = 3.2;

export function pointInPoly(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const zi = pts[i][1], zj = pts[j][1];
    if ((zi > z) === (zj > z)) continue;
    const xi = pts[i][0];
    if (x < ((pts[j][0] - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// 建物が「部分」（building:part）に分けて描かれていれば、外形は描かずに部分だけを描く（OSM の 3D 建物の決まり）
// 部分が外形の 9 割以上を覆っているときだけ外形を省く（一部しか描かれていない建物が欠けないように）
const polyArea = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return Math.abs(a / 2); };
export function buildingParts(osm,toXZ) {
  const partCenters = osm.buildings.filter((b) => b.part).map((b) => {
    const pts = b.pts.map(([lon, lat]) => toXZ(lon, lat));
    return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length, polyArea(pts), b.height || 0];
  });
  const hasParts = (pts) => {
    const covered = partCenters.filter(([x, z]) => pointInPoly(x, z, pts)).reduce((s, c) => s + c[2], 0);
    return covered >= polyArea(pts) * 0.9;
  };
  const partsMaxH = (pts) => Math.max(0, ...partCenters.filter(([x, z]) => pointInPoly(x, z, pts)).map((c) => c[3]));
  return {hasParts:pts=>partCenters.length>0 && hasParts(pts),partsMaxH};
}

export function buildingHeight(b) {
  // 屋根だけの建物（ひさし・車寄せ）は高さ約3.5mの薄い板、渡り廊下などは minHeight の高さから上だけを描く
  const roofOnly = b.kind === "roof";
  // 中央館は一律の階高からの推定値を補正する。散歩と試合の座標表で共有。
  const totalHeight = b.name === "中央館" && !b.part ? 39 : b.height || (roofOnly ? ROOF_H : DEFAULT_BUILDING_H);
  const h = b.name === "中央館" ? totalHeight - CENTRAL_ROOF_OPENING : totalHeight;
  const minH = roofOnly ? Math.max(b.minHeight || 0, h - 0.4) : Math.min(b.minHeight || 0, h - 0.5);
  return {roofOnly,totalHeight,h,minH};
}

export function buildingSpace(osm,toXZ,buildingFootprints) {
  // 当たり判定用に 50m 四方の区画へ振り分け
  const CELL = 50, cells = new Map();
  const cellKey = (i, j) => i * 100000 + j;
  // 視点だけが壁から少し離れるため、区画をまたぐ壁際も同じ候補に含める。
  for (const f of buildingFootprints.filter((f) => f.solid))
    for (let i = Math.floor((f.minX-.3) / CELL); i <= Math.floor((f.maxX+.3) / CELL); i++)
      for (let j = Math.floor((f.minZ-.3) / CELL); j <= Math.floor((f.maxZ+.3) / CELL); j++) {
        const k = cellKey(i, j);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(f);
      }
  // 建物の下をくぐる道（OSM の tunnel=building_passage）に沿った幅 3m ほどは通れる
  const passages = osm.roads.filter((r) => r.tunnel === "building_passage").map((r) => r.pts.map(([lon, lat]) => toXZ(lon, lat)));
  function nearPassage(x, z) {
    for (const p of passages)
      for (let i = 0; i < p.length - 1; i++) {
        const [ax, az] = p[i], [bx, bz] = p[i + 1];
        const L = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L));
        if (Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)) < 1.6) return true;
      }
    return false;
  }
  const insideBuilding = (x, z) =>
    (cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []).some(
      (f) => x > f.minX - 0.3 && x < f.maxX + 0.3 && z > f.minZ - 0.3 && z < f.maxZ + 0.3 && pointInPoly(x, z, f.pts)
    ) && !(passages.length && nearPassage(x, z));
  const buildingsAt = (x, z) =>
    (cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || []).filter(
      (f) => x > f.minX - 0.3 && x < f.maxX + 0.3 && z > f.minZ - 0.3 && z < f.maxZ + 0.3 && pointInPoly(x, z, f.pts)
    );
  const cellAt=(x,z)=>cells.get(cellKey(Math.floor(x/CELL),Math.floor(z/CELL))) || [];
  return {insideBuilding,buildingsAt,nearPassage,cellAt};
}

// レンズの手前で壁が切れないようにする。プレイヤーの位置や衝突判定は変えない。
export function clearCameraWall(eye, cellAt, roofHeight, margin = .23) {
  for (const f of cellAt(eye.x,eye.z)) {
    const {x,y,z}=eye;
    if (x<f.minX-margin || x>f.maxX+margin || z<f.minZ-margin || z>f.maxZ+margin ||
        y>roofHeight(f,x,z)+.15) continue;
    let best=margin*margin, ux=0, uz=0;
    const ring=f.pts;
    for (let i=0, j=ring.length-1; i<ring.length; j=i++) {
      const [a,b]=ring[j], dx=ring[i][0]-a, dz=ring[i][1]-b;
      const len=dx*dx+dz*dz;
      if (!len) continue;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/len));
      const px=x-a-dx*t, pz=z-b-dz*t, dist=px*px+pz*pz;
      if (dist<1e-12) {
        // 壁と同じ座標では点から壁へ向かう向きを決められない。
        // 辺の中点から左右を調べ、輪郭の時計回り・反時計回りの両方に対応する。
        const r=margin/Math.sqrt(len);
        const sign=pointInPoly(a+dx*.5+dz*r,b+dz*.5-dx*r,ring) ? -1 : 1;
        eye.x+=dz*r*sign;
        eye.z-=dx*r*sign;
        best=0;
        break;
      }
      if (dist<best) { best=dist; ux=px; uz=pz; }
    }
    if (best>=margin*margin || best<1e-12) continue;
    const sign=pointInPoly(x,z,ring) ? -1 : 1;
    const scale=sign*margin/Math.sqrt(best)-1;
    eye.x+=ux*scale;
    eye.z+=uz*scale;
  }
}

// 障害物に当たった区間だけを細かく調べる。壁の近くで視点が50cmずつ跳ぶのを防ぐ。
export function cameraReach(target, dir, full, lift, inside) {
  const slope=lift/full-dir.y;
  const blocked=d=>inside(target.x-dir.x*d,target.y+slope*d,target.z-dir.z*d);
  let a=0;
  const step=full>40 ? 1.5 : .5;
  const limit=full+.24;
  while (a<limit) {
    let b=Math.min(limit,a+step);
    if (!blocked(b)) { a=b; continue; }
    for (let i=0;i<7;i++) {
      const m=(a+b)*.5;
      if (blocked(m)) b=m;
      else a=m;
    }
    return Math.max(.02,a-.24);
  }
  return full;
}

export function exteriorMarker(insideBuilding,buildingsAt){
  // 建物の中にある記録は、目印をタップできないので、いちばん近い外壁の外（2m）へずらす。
  // そこもほかの建物の中なら、まわりを少しずつ広げて空いている所を探す（地図の点・クエストの距離もこの位置で測る）
  function outsideBuildings(x, z) {
    if (!insideBuilding(x, z)) return [x, z, false];
    const f = buildingsAt(x, z)[0];
    if (f) {
      let best = null, bd = Infinity;
      for (let i = 0, j = f.pts.length - 1; i < f.pts.length; j = i++) {
        const [ax, az] = f.pts[j], [bx, bz] = f.pts[i];
        const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
        const px = ax + t * dx, pz = az + t * dz, d = Math.hypot(px - x, pz - z);
        if (d < bd) { bd = d; best = [px, pz]; }
      }
      if (best) {
        const ux = (best[0] - x) / (bd || 1), uz = (best[1] - z) / (bd || 1);
        const nx = best[0] + ux * 2, nz = best[1] + uz * 2;
        if (bd > 0 && !insideBuilding(nx, nz)) return [nx, nz, true];
      }
    }
    for (let r = 2; r <= 60; r += 2) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r;
        if (!insideBuilding(nx, nz)) return [nx, nz, true];
      }
    }
    return [x, z, false];
  }
  return outsideBuildings;
}
