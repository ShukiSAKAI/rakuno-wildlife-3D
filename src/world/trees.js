// 北海道らしい混交林（トドマツ・広葉樹・シラカンバ）と、白樺並木・ライラックの3Dジオメトリ。
// 「やわらかい絵本調の色・光」と「北海道の自然の実在感」を両立し、
// すべて InstancedMesh＋ジオメトリ結合でスマホでも軽く描画する。
import * as THREE from "three";
import { needleTexture, needleCrown, distantNeedles, addBranchSnow } from "./fir-needles.js";
import { winterTwigs } from "./winter-twigs.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createBirchPlanter, cullAvenues } from "./avenue-birch.js";
import { treeBatch } from "./grove-batches.js";
import { alongWalk, planeWalk, birchRows, lilacRow } from "./approach.js";
import { roadWidth } from "./road-surface.js";
import { addLeafSway, softenTrees } from "./look.js";

const UP = new THREE.Vector3(0, 1, 0);
const rnd = (a, b) => a + Math.random() * (b - a);

// 再現性のある簡易乱数（木ごとの形状づくり用）
function seeded(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ジオメトリ結合前の正規化（非インデックス化＋UV除去可＋頂点カラー付与）
function prepGeo(geo, colorFn, keepUv = false) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!keepUv && g.getAttribute("uv")) g.deleteAttribute("uv");
  g.computeVertexNormals();
  const pos = g.getAttribute("position");
  const norm = g.getAttribute("normal");
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), norm.getX(i), norm.getY(i), norm.getZ(i), c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

// 2点間を結ぶテーパー枝ジオメトリ
function branchSeg(from, to, r0, r1, segs = 5) {
  const dir = to.clone().sub(from);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r1, r0, len, segs, 1, false);
  geo.translate(0, len / 2, 0);
  geo.applyMatrix4(new THREE.Matrix4().compose(from, new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), new THREE.Vector3(1, 1, 1)));
  return geo;
}

// 根張りとしなりのある幹（多段シリンダー）
function curvedTrunk(height, rBase, rTop, segs = 7, rings = 6, bendX = 0.25, bendZ = 0.15, keepUv = false) {
  const geo = new THREE.CylinderGeometry(rTop, rBase, height, segs, rings, false);
  geo.translate(0, height / 2, 0);
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / height));
    // 根元の張り出し（下20%でふんわり広がる）
    const flare = 1 + 0.38 * Math.pow(Math.max(0, 1 - t / 0.22), 2);
    // 自然なしなり（S字気味にわずかに曲がる）
    const sx = Math.sin(t * Math.PI * 0.9) * bendX + t * t * bendX * 0.35;
    const sz = Math.sin(t * Math.PI * 1.1) * bendZ;
    pos.setXYZ(i, pos.getX(i) * flare + sx, y, pos.getZ(i) * flare + sz);
  }
  geo.computeVertexNormals();
  if (!keepUv && geo.getAttribute("uv")) geo.deleteAttribute("uv");
  return geo;
}

// 花房の先ほど小さな花を少なくする。一枚の模様を枝先ごとに向きを変えて使う。
function lilacFlowers(rand) {
  const canvas=document.createElement("canvas");
  canvas.width=128; canvas.height=192;
  const g=canvas.getContext("2d");
  for (let i=0;i<140;i++) {
    const t=rand()**.69, a=i*2.4;
    const x=64+(10+39*t)*Math.sin(a)*Math.sqrt(rand()), y=17+t*152;
    const size=3.2+2*t+3*rand();
    const light=Math.round(169+rand()*65+20*Math.cos(a));
    g.save();
    g.translate(x,y);
    g.rotate(a);
    g.fillStyle="rgb("+Math.min(255,light+24)+","+light+","+Math.min(255,light+13)+")";
    for (let j=0;j<4;j++) {
      g.rotate(Math.PI/2);
      g.beginPath();
      g.ellipse(0,-size*.48,size*.43,size*.65,0,0,2*Math.PI);
      g.fill();
    }
    g.fillStyle="#fffce9";
    g.beginPath(); g.arc(0,0,size*.17,0,2*Math.PI); g.fill();
    g.restore();
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}

function plantLilacs(scene, wood, spots, heightAt) {
  if (!wood || !spots.length) return ()=>{};
  const rand=seeded(404);
  // campus_landmarks.py の株立ちと同じ高さ・開き。枝と花が離れないようにする。
  const heads=[[0,1.97,-.09,.36,.5]], bunches=[[0,1.52,0,1,1.12],[0,.92,0,1.26,1.08]];
  for (let i=0;i<7;i++) {
    const x=.55*Math.cos(i*2.4), z=.55*Math.sin(i*2.4), h=1.3+.19*Math.sin(i*4.8);
    heads.push([x*1.1,h+.31,z*1.1,.31,.45]);
    bunches.push([x,h-.04,z,.78,.85],[.82*x-.58*z,h+.03,.82*z+.58*x,.72,.8]);
  }
  const leaves=leafClusterCrown(bunches,1.21,.3,1.5,rand);
  const bloom=leafClusterCrown(heads,1.5,1,1.2,rand);
  const parts=[wood,leaves,bloom].map((geometry,i)=>{
    const mat=new THREE.MeshLambertMaterial(i===0?{vertexColors:true}:{
      map:i===1?makeFoliageClusterTexture("lilac"):lilacFlowers(rand),side:THREE.DoubleSide,
      alphaTest:.42,vertexColors:i===1,
    });
    if (i!==0) addLeafSway(mat,.018);
    softenTrees(mat);
    const m=new THREE.InstancedMesh(geometry,mat,spots.length);
    m.name=["lilac:wood","lilac:leaves","lilac:flowers"][i];
    m.castShadow=i!==2;
    m.receiveShadow=true;
    scene.add(m);
    fixTreeTransforms(m);
    return m;
  });
  const colors=[0xc29aeb,0xd7b4ed,0xe2c8ef,0xb69ee5,0xf9f3ff];
  const matrix=new THREE.Matrix4(), scale=new THREE.Vector3(), tint=new THREE.Color();
  spots.forEach(([x,z],i)=>{
    matrix.makeRotationY(rand()*Math.PI*2).scale(scale.setScalar(.86+.24*rand())).setPosition(x,heightAt(x,z),z);
    for (const m of parts) m.setMatrixAt(i,matrix);
    parts[2].setColorAt(i,tint.setHex(colors[i%colors.length]));
  });
  const foliage={spring:0x78a852,summer:0x548345,autumn:0x988f47};
  return (season,bare)=>{
    parts[1].visible=!bare;
    parts[2].visible=!bare && season==="spring";
    if (!bare) parts[1].material.color.setHex(foliage[season]);
  };
}

// 絵画的な広葉樹の葉クラスターテクスチャ（空に透ける繊細な葉の輪郭）
export function makeFoliageClusterTexture(kind = "broad") {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const rand = seeded(kind === "birch" ? 707 : 606);
  const count = kind === "birch" ? 130 : kind === "lilac" ? 53 : 235;
  // 外縁に小枝を伸ばし、枝ごとに葉の向きと密度を変える。
  const tips = [];
  if (kind === "broad") {
    for (let k = 0; k < 15; k++) {
      const a = k * 2.4, radius = 68 + rand() * 43;
      const x = 126 + Math.cos(a) * radius, y = 135 + Math.sin(a) * radius * 0.92;
      g.strokeStyle = "#807765";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(128, 138);
      g.quadraticCurveTo(128 + Math.cos(a - 0.35) * 53, 130 + Math.sin(a) * 46, x, y);
      g.stroke();
      tips.push([x, y, a]);
    }
  }
  for (let i = 0; i < count; i++) {
    const r = Math.pow(rand(), 0.62) * 102;
    const a = rand() * Math.PI * 2;
    let x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r * 0.94;
    let angle = rand() * Math.PI * 2;
    if (tips.length) {
      const [tx, ty, heading] = tips[i % tips.length];
      const t = 0.08 + rand() ** 0.7 * 0.92;
      x = 128 + (tx - 128) * t + (rand() - 0.5) * 32;
      y = 138 + (ty - 138) * t + (rand() - 0.5) * 32;
      angle = heading + Math.PI / 2 + (rand() - 0.5) * 2.8;
    }
    const size = kind === "lilac" ? 17 + rand()*10 : kind === "birch" ? 9 + rand() * 8 : 5.5 + rand() * 8;
    const edge = Math.min(1,Math.hypot(x-128,y-138)/100);
    const bright = Math.min(255, Math.round(152 + edge*48 + rand()*74));
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.fillStyle = `rgb(${bright},${bright},${Math.round(bright * 0.94)})`;
    g.beginPath();
    if (kind === "lilac") {
      g.moveTo(0,-size);
      g.bezierCurveTo(size,.12*size,.78*size,size*1.12,0,size*.63);
      g.bezierCurveTo(-size*.84,size*1.12,-size,.19*size,0,-size);
    } else if (kind === "birch") {
      g.moveTo(0, -size);
      g.quadraticCurveTo(size * 0.72, -size * 0.1, size * 0.42, size * 0.56);
      g.quadraticCurveTo(0, size * 0.78, -size * 0.42, size * 0.56);
      g.quadraticCurveTo(-size * 0.72, -size * 0.1, 0, -size);
    } else {
      g.moveTo(0, -size);
      g.bezierCurveTo(size, -size * 0.25, size * 0.6, size * 0.8, 0, size * 0.9);
      g.bezierCurveTo(-size * 0.65, size * 0.7, -size * 0.9, 0, 0, -size);
    }
    g.fill();
    // 一枚ごとの折れ目と細い葉脈。外側ほど明るく、木陰からも若い葉が透けて見える。
    g.save();
    g.clip();
    g.fillStyle = i%4 === 0 ? "#ffffda45" : "#665d3e3b";
    g.fillRect(0,-size,size,size*2);
    g.strokeStyle = "#ffffee64"; g.lineWidth = .78;
    g.beginPath(); g.moveTo(0,-size*.93); g.lineTo(0,size*.89); g.stroke();
    g.restore();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 透過葉クラスターカードを球殻状に重ね、球面法線＋上下内外の陰影を付けた樹冠ジオメトリ
// （スタンフォード大シミュレーター等で使われる「空に透ける繊細な木の輪郭」と「絵画的な丸い光回り」を両立）
export function leafClusterCrown(blobs, yCenter, yMin, ySpan, rand) {
  const cards = [];
  for (const [cx, cy, cz, size, height = size] of blobs) {
    for (let k = 0; k < 3; k++) {
      const pl = new THREE.PlaneGeometry(size, height * (0.86 + rand() * 0.22));
      pl.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(
        new THREE.Euler(k === 2 ? 1.1 + rand() * 0.7 : (rand() - 0.5) * 0.9, (k / 3) * Math.PI + (rand() - 0.5) * 0.45, (rand() - 0.5) * 0.65),
      ));
      pl.translate(cx + (rand() - 0.5) * size * 0.16, cy + (rand() - 0.5) * height * 0.14, cz + (rand() - 0.5) * size * 0.16);
      const ng = pl.toNonIndexed();
      const pos = ng.getAttribute("position");
      const norm = ng.getAttribute("normal");
      const colors = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
        // 球面法線: 樹冠の中心から外側＋やや上向きへ法線をそろえ、板の継ぎ目の暗さを消す
        let nx = px, ny = (py - yCenter) + 1.1, nz = pz;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        norm.setXYZ(i, nx, ny, nz);
        // 頂点カラー: 木陰（下・内側）を深く、陽だまり（上・外側）を明るく
        const hNorm = Math.max(0, Math.min(1, (py - yMin) / ySpan));
        const rad = Math.min(1, Math.hypot(px, py - yCenter, pz) / 3.8);
        const lit = 0.58 + 0.32 * hNorm + 0.16 * rad;
        const light = .5 + .5*Math.sin(1.53*px+.84*pz+1.4*py);
        colors[i * 3] = lit * (.94 + .84*light);
        colors[i * 3 + 1] = lit * (1.08 + .39*light);
        colors[i * 3 + 2] = lit * (1.14 - .28*light);
      }
      ng.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      cards.push(ng);
      pl.dispose();
    }
  }
  const merged = mergeGeometries(cards);
  cards.forEach((g) => g.dispose());
  return merged;
}

// 木の位置は植えたときに確定する。季節による表示・材質の変更や風の揺れは別に処理する。
export function fixTreeTransforms(root) {
  root.updateMatrixWorld(true);
  root.traverse(part => {
    part.matrixAutoUpdate = false;
    part.matrixWorldAutoUpdate = false;
  });
}

// 学外の林は区画単位で視界を判定してから、実際に見える木だけをまとめる。
// 種類ごとに変わらない配置順を保ち、マルチプレイの糸の掛け先も変えない。
function forestTiles(scene, points, layers, place) {
  const cells = new Map(), trees = [];
  for (const point of points) {
    const key = point.map(v=>Math.floor(v/480)).join(",");
    if (!cells.has(key)) cells.set(key,[]);
    cells.get(key).push(point);
  }
  const local = new THREE.Sphere();
  for (const [geo,mat] of layers) {
    softenTrees(mat);
    geo.computeBoundingSphere();
    local.union(geo.boundingSphere);
  }
  const [wood,leaves]=layers, count=points.length;
  if (!count) return { update() {}, cull() {} };
  // 四季を通じて太い枝の先と幹の向きは同じ。冬だけ葉の代わりに小枝を描く。
  const twigs = leaves[2] ? null : winterTwigs(wood[0],0,10);
  if (twigs) {
    twigs.near.computeBoundingSphere();
    local.union(twigs.near.boundingSphere);
  }
  local.radius += .35;
  const cellsWithBounds=[];
  for (const cell of cells.values()) {
    const bounds=new THREE.Sphere(), start=trees.length;
    for (const point of cell) {
      const [matrix,tone]=place(point);
      const sphere=local.clone().applyMatrix4(matrix);
      bounds.union(sphere);
      trees.push({matrix:matrix.clone(),sphere,tone,tint:new THREE.Color(),near:false});
    }
    cellsWithBounds.push({bounds,start,end:trees.length});
  }
  const stems=treeBatch(scene,"forest:wood",wood[0],wood[1],count,true,false);
  const crowns=treeBatch(scene,"forest:leaves",leaves[0],leaves[1],count,true);
  const farShape = leaves[2] ?? twigs?.far;
  const distant = farShape && treeBatch(scene,"forest:branches",farShape,leaves[1],count,false);
  let showCrown=true, twoLevels=false;
  function update(leafy, color) {
    const bare = twigs && !leafy;
    showCrown = leafy || !!bare;
    twoLevels = !!(leaves[2] || bare);
    crowns.mesh.material = bare ? wood[1] : leaves[1];
    crowns.mesh.geometry = bare ? twigs.near : leaves[0];
    if (distant) distant.mesh.material = crowns.mesh.material;
    for (const tree of trees) {
      if (bare) tree.tint.setRGB(1,1,1);
      else color(tree.tint,tree.tone);
    }
    crowns.invalidate();
    distant?.invalidate();
  }
  function cull(frustum,camera,lightView) {
    let casts=false;
    const zoom=camera.zoom||1;
    for (const {bounds,start,end} of cellsWithBounds) {
      if (!frustum.intersectsSphere(bounds) && !lightView?.intersectsSphere(bounds)) continue;
      for (let i=start;i<end;i++) {
        const tree=trees[i];
        const shadow=lightView?.intersectsSphere(tree.sphere);
        if (!shadow && !frustum.intersectsSphere(tree.sphere)) continue;
        if (shadow) casts=true;
        stems.append(tree);
        if (!showCrown) continue;
        if (twoLevels) {
          const reach=(tree.near?48:42)*zoom;
          tree.near=tree.sphere.center.distanceToSquared(camera.position)<reach*reach;
        }
        (twoLevels && !tree.near && !shadow ? distant : crowns).append(tree);
      }
    }
    stems.mesh.castShadow = crowns.mesh.castShadow = casts;
    stems.finish();
    crowns.finish();
    distant?.finish();
  }
  return {update,cull};
}

export function createForest({ scene, osm, toXZ, heightAt, pointInPoly, insideBuilding, isConifer, replaced = () => false }) {
  // 対戦相手の端末でも同じ木に糸を掛けられるよう、配置と高さを固定する。
  const spots = [], hooks = [];
  const random = seeded(715), rnd = (a,b) => a + (b-a)*random();
  const MAX_TREES = 9000;
  const woods = osm.woods.map((w) => w.pts.map(([lon, lat]) => toXZ(lon, lat)));
  const areas = woods.map((p) => {
    let a = 0;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]);
    return Math.abs(a / 2);
  });
  const total = areas.reduce((s, a) => s + a, 0) || 1;
  const density = Math.min(1 / 62, MAX_TREES / total);
  woods.forEach((p, k) => {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    const [ax, bx, az, bz] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const n = Math.round(areas[k] * density);
    for (let tries = 0, made = 0; made < n && tries < n * 4; tries++) {
      const x = rnd(ax,bx), z = rnd(az,bz);
      if (pointInPoly(x, z, p) && !insideBuilding(x, z)) {
        if (!replaced(x, z)) spots.push([x, z]);
        made++;
      }
    }
  });

  const coniferPts = [], deciduous = [];
  for (const pt of spots) (isConifer(...pt) ? coniferPts : deciduous).push(pt);
  const broadPts = [], birchPts = [];
  for (const pt of deciduous) (random() < 0.19 ? birchPts : broadPts).push(pt);

  // ① 学外の針葉樹。上までつながる幹に、上ほど短い枝を互い違いに出す。
  const snow = { value:0 };
  const conifer = (() => {
    const trunk = prepGeo(curvedTrunk(11.46, .25, .024, 6, 4, .035, .026), (x,y,z,nx,ny,nz,c) => {
      c.setRGB(.144+.035*nx,.109+.021*nx,.081+.019*nx);
    });
    const tiers = [];
    for (let j=0;j<17;j++) {
      const t=j/16, h=2.79+t*8.8, r=.21+1.89*(1-t*t*.56-t*.42);
      tiers.push(new THREE.Box3(new THREE.Vector3(-r,h-.41,-r),new THREE.Vector3(r,h+.41,r)));
    }
    const crownGeo = needleCrown(tiers,8);
    const trunkMat = new THREE.MeshLambertMaterial({vertexColors:true});
    const crownMat = new THREE.MeshLambertMaterial({map:needleTexture(),alphaTest:.4,side:THREE.DoubleSide});
    addBranchSnow(crownMat,snow);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
    return forestTiles(scene, coniferPts, [[trunk, trunkMat], [crownGeo,crownMat,distantNeedles(crownGeo)]], ([x, z]) => {
      const k = rnd(0.72, 1.32);
      pos.set(x, heightAt(x, z) - 0.25, z);
      s.set(k, k * rnd(0.88, 1.24), k);
      q.setFromAxisAngle(UP, rnd(0, Math.PI * 2));
      m.compose(pos, q, s);
      hooks.push(new THREE.Vector3(0, 7.2, 0).applyMatrix4(m));
      return [m, [rnd(-0.025, 0.025), rnd(0.84, 1.14)]];
    });
  })();

  // ---- ② ミズナラ・イタヤカエデ（枝分かれする広葉樹＋空に透ける繊細な透過葉クラスター） ----
  const broadleaf = (() => {
    const rand = seeded(202);
    const trunkParts = [
      curvedTrunk(4.6, 0.34, 0.18, 6, 4, 0.22, -0.14),
      branchSeg(new THREE.Vector3(0.08, 3.6, -0.05), new THREE.Vector3(1.65, 6.4, 0.9), 0.15, 0.055, 5),
      branchSeg(new THREE.Vector3(0.05, 3.9, -0.05), new THREE.Vector3(-1.55, 6.6, 0.6), 0.14, 0.055, 5),
      branchSeg(new THREE.Vector3(0.05, 4.1, -0.08), new THREE.Vector3(0.2, 6.9, -1.55), 0.13, 0.05, 5),
      branchSeg(new THREE.Vector3(0.02, 4.3, -0.05), new THREE.Vector3(-0.2, 7.8, 0.1), 0.12, 0.045, 5),
      branchSeg(new THREE.Vector3(0.85, 5.1, 0.45), new THREE.Vector3(2.2, 7.2, -0.2), 0.08, 0.03, 4),
      branchSeg(new THREE.Vector3(-0.8, 5.3, 0.3), new THREE.Vector3(-2.1, 7.4, -0.5), 0.08, 0.03, 4),
    ];
    const trunkGeo = mergeGeometries(trunkParts.map((g) => prepGeo(g, (x, y, z, nx, ny, nz, c) => {
      const t = Math.min(1, y / 7.8);
      c.setRGB(0.27 + t * 0.08, 0.21 + t * 0.06, 0.16 + t * 0.05);
    })));
    trunkParts.forEach((g) => g.dispose());

    const crownGeo = leafClusterCrown([
      [0.0, 7.8, 0.0, 4.2],
      [1.7, 6.6, 0.9, 3.6],
      [-1.6, 6.8, 0.65, 3.5],
      [0.25, 6.9, -1.6, 3.5],
      [1.8, 7.4, -0.6, 3.2],
      [-1.7, 7.5, -0.7, 3.2],
      [0.0, 9.2, 0.0, 3.3],
    ], 7.3, 4.8, 5.6, rand);

    const broadLeafTex = makeFoliageClusterTexture("broad");
    const trunkMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const crownMat = new THREE.MeshLambertMaterial({
      map: broadLeafTex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true,
    });
    addLeafSway(crownMat, 0.065);

    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
    return forestTiles(scene, broadPts, [[trunkGeo, trunkMat], [crownGeo, crownMat]], ([x, z]) => {
      const k = rnd(0.76, 1.32);
      pos.set(x, heightAt(x, z) - 0.25, z);
      s.set(k * rnd(0.92, 1.12), k * rnd(0.86, 1.18), k * rnd(0.92, 1.12));
      q.setFromAxisAngle(UP, rnd(0, Math.PI * 2));
      m.compose(pos, q, s);
      hooks.push(new THREE.Vector3(-.2, 7.8, .1).applyMatrix4(m));
      return [m, { r: Math.random(), l: rnd(0.85, 1.12), h: rnd(-0.03, 0.03) }];
    });
  })();

  // ---- ③ 林の中のシラカンバ（白い幹＋繊細な透過葉クラスター） ----
  const forestBirch = (() => {
    const rand = seeded(303);
    const trunkParts = [
      curvedTrunk(7.8, 0.2, 0.07, 6, 5, 0.3, 0.16),
      branchSeg(new THREE.Vector3(0.12, 4.8, 0.08), new THREE.Vector3(1.25, 7.2, 0.7), 0.07, 0.025, 4),
      branchSeg(new THREE.Vector3(0.1, 5.4, 0.06), new THREE.Vector3(-1.15, 7.9, -0.55), 0.065, 0.025, 4),
      branchSeg(new THREE.Vector3(0.08, 6.2, 0.04), new THREE.Vector3(0.65, 8.8, -0.85), 0.055, 0.02, 4),
    ];
    const trunkGeo = mergeGeometries(trunkParts.map((g) => prepGeo(g, (x, y, z, nx, ny, nz, c) => {
      const root = Math.max(0, Math.min(1, (y - 0.4) / 1.3));
      const v = 0.24 + 0.68 * root;
      c.setRGB(v, v * 0.99, v * 0.96);
    })));
    trunkParts.forEach((g) => g.dispose());

    const crownGeo = leafClusterCrown([
      [0.15, 8.4, 0.1, 3.2],
      [1.15, 7.2, 0.65, 2.8],
      [-1.05, 7.6, -0.5, 2.7],
      [0.5, 8.9, -0.7, 2.5],
      [0.1, 9.8, 0.05, 2.4],
    ], 8.2, 5.8, 5.0, rand);

    const birchLeafTex = makeFoliageClusterTexture("birch");
    const trunkMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const crownMat = new THREE.MeshLambertMaterial({
      map: birchLeafTex, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true,
    });
    addLeafSway(crownMat, 0.075);

    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3();
    return forestTiles(scene, birchPts, [[trunkGeo, trunkMat], [crownGeo, crownMat]], ([x, z]) => {
      const k = rnd(0.8, 1.25);
      pos.set(x, heightAt(x, z) - 0.2, z);
      s.set(k, k * rnd(0.9, 1.18), k);
      q.setFromAxisAngle(UP, rnd(0, Math.PI * 2));
      m.compose(pos, q, s);
      hooks.push(new THREE.Vector3(.08, 6.2, .04).applyMatrix4(m));
      return [m, rnd(0.88, 1.12)];
    });
  })();

  const autumn = ["#c8442a", "#df7326", "#e8a82e", "#d4b63c", "#9e4d26", "#7a8538"];
  function update(season, weather) {
    const look = season === "all" ? "summer" : season;
    const snowy = look === "winter" || weather === "snow";
    snow.value = snowy ? 1 : 0;
    const evergreen = look==="spring" ? "#577e47" : snowy ? "#38594a" : "#406244";
    conifer.update(true,(tint,[dh,dl])=>tint.set(evergreen).offsetHSL(dh,0,0).multiplyScalar(dl));
    broadleaf.update(!snowy,(tint,t)=>{
      if (look==="spring" && t.r<.09) tint.set("#f2c2cf").multiplyScalar(t.l*.98);
      else if (look==="spring") tint.setHSL(.24+t.h,.50,Math.min(.7,.48*t.l));
      else if (look==="autumn") tint.set(autumn[Math.floor(t.r*autumn.length)]).multiplyScalar(t.l);
      else tint.setHSL(.28+t.h,.44,Math.min(.55,.35*t.l));
    });
    const base = look==="spring" ? "#b7dd70" : look==="autumn" ? "#f0c842" : "#67a44b";
    forestBirch.update(!snowy,(tint,value)=>tint.set(base).multiplyScalar(value));
  }

  function cull(frustum, camera, lightView) {
    conifer.cull(frustum,camera,lightView);
    broadleaf.cull(frustum,camera,lightView);
    forestBirch.cull(frustum,camera,lightView);
  }
  return { update, cull, hooks, count: spots.length, coniferCount: coniferPts.length,
    forEachTree(fn) {
      for (const [x, z] of deciduous) fn(x, z, true);
      for (const [x, z] of coniferPts) fn(x, z, false);
    },
  };
}

// ===============================================================
// 2. 白樺並木とライラック（大学のシンボル）
// ===============================================================
// 幹の際は暗く低く、風下には裾の長い雪の盛り上がりを作る。並木全体を一度に描く。
function birchDrifts(spots, heightAt, walks, nearRoad, birchCount) {
  const positions = [], colors = [], indices = [];
  const rand = seeded(129);
  // 風下に細長く伸ばし、裾では地表の陰や雪の筋を透かす。
  const rings = [[.08,.008,.34,1],[.29,.03,.54,1],[.48,.12,.78,.93],
    [.74,.083,.89,.83],[1.15,.033,.82,.30],[1.54,.008,.76,0]];
  const sides = 16;
  for (const [x,z] of spots) {
    const base = positions.length / 3;
    const size = .73 + rand()*.53, phase = rand()*6.28;
    const rootScale = base < birchCount * sides * rings.length ? .58 : 1;
    for (const [j,[radius,rise,shade,alpha]] of rings.entries()) {
      for (let i=0; i<sides; i++) {
        const t = i * 2 * Math.PI/sides;
        const wind = Math.cos(t-.45);
        const r = radius * (1+.28*wind+.13*Math.sin(3*t+phase)+.052*Math.sin(5*t-phase)) * size;
        const px = x+r*Math.cos(t), pz = z+r*Math.sin(t);
        positions.push(px,heightAt(px,pz)+rootScale*rise*(1+.5*wind+.19*Math.sin(2*t+phase))*size,pz);
        colors.push(.8*shade,.88*shade,.98*shade,alpha*(rootScale<1 ? .64:1));
        if (!j) continue;
        const a=base+j*sides+i, b=base+j*sides+(i+1)%sides;
        indices.push(a-sides,b-sides,a,b-sides,b,a);
      }
    }
  }
  // 路肩に寄せた雪。枝道の入り口では高さをなだらかに戻す。
  const profile = [[2.03,-.01,.72,0],[2.28,.32,.81,.93],[2.58,.93,1,1],[2.86,1,.98,1],
    [3.14,.77,.96,1],[3.52,.25,.86,.95],[3.92,0,.77,0]];
  const span = profile.length;
  for (const [walk, start] of walks) for (const side of [-1,1]) {
    const rows = [];
    const footpath = walk === walks[0][0];
    for (let d=start; d<walk.length-5; d+=.87) {
      const {x,z} = walk.at(d,side*3.32);
      rows.push(nearRoad(x,z,.86,2.4) ? 0 : .33+.09*Math.sin(d*.41)+.13*rand());
    }
    let previous = false;
    for (let j=0; j<rows.length; j++) {
      const d = start + j*.87;
      const h = Math.min(rows[j], (rows[j-1] || 0) + .083, (rows[j+1] || 0) + .083,
        (rows[j-2] || 0) + .24, (rows[j+2] || 0) + .24);
      if (!h && !previous && !rows[j+1]) continue;
      const off = .085*Math.sin(d*.75)+.07*(rand()-.5);
      for (const [k,[r,rise,shade,alpha]] of profile.entries()) {
        const {x,z} = walk.at(d,side*(r+off));
        const a = positions.length/3;
        positions.push(x,heightAt(x,z)+.014+(footpath ? .084:1)*h*rise*(.9+.23*rand()),z);
        colors.push(.8*shade,.89*shade,.97*shade,alpha*Math.min(1,h*7)*(footpath ? .21:1));
        if (k && (previous || (j && h))) {
          if (side === 1) indices.push(a-span-1,a-span,a-1, a-1,a-span,a);
          else indices.push(a-span-1,a-1,a-span, a-1,a,a-span);
        }
      }
      previous = h > 0;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const drift = new THREE.Mesh(geo,new THREE.MeshLambertMaterial({ vertexColors:true, transparent:true, depthWrite:false }));
  drift.name = "avenue:snow";
  drift.userData.nightSnow = { rings: spots.length * rings.length * sides, sides, span };
  drift.renderOrder = -2;
  drift.userData.shadowSet = true;
  drift.receiveShadow = true;
  return drift;
}

function plantPlanes(scene, models, places, heightAt, hooks) {
  if (!models || !places.length) return null;
  const rand = seeded(5084), blobs = [[0,4.35,0,4.4,3.6],[0,5.98,0,3.8,3.4]];
  // 枝先のこぶに沿う葉の房。木ごとに傾きと伸び方を少しずつ変える。
  for (let i=0; i<7; i++) {
    const angle = i*2.4+.1, width = 1.38-i*.094;
    for (const side of [-1,1]) {
      const a = angle+.36*side, r = width*1.26;
      blobs.push([Math.cos(a)*r, 3.87+i*.36+.21*Math.sin(5*i), Math.sin(a)*r, 2.8, 3.3]);
    }
  }
  const crown = leafClusterCrown(blobs,4.85,2.45,4.9,rand);
  const leaves = new THREE.MeshLambertMaterial({map:makeFoliageClusterTexture(), side:THREE.DoubleSide,
    alphaTest:.35, vertexColors:true});
  const wood = new THREE.MeshLambertMaterial({vertexColors:true});
  addLeafSway(leaves,.048);
  softenTrees(wood);
  softenTrees(leaves);
  const matrix = new THREE.Matrix4(), pos = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion();
  const points = places.map(([x,z]) => {
    const h = .9 + rand()*.2, w = .93 + rand()*.22;
    pos.set(x,heightAt(x,z),z);
    size.set(w,h,w);
    turn.setFromAxisAngle(UP,rand()*Math.PI*2);
    matrix.compose(pos,turn,size);
    hooks.push(new THREE.Vector3(.13,5.19,0).applyMatrix4(matrix));
    const sphere=new THREE.Sphere(new THREE.Vector3(0,3.65,0),4.9).applyMatrix4(matrix);
    return {matrix:matrix.clone(),sphere,tint:new THREE.Color(),tone:rand()-.5,near:false};
  });
  const levels = [
    [models.planeTree,models.planeTips,crown],
    [models.planeDistant ?? models.planeTree,models.planeSprays ?? models.planeTips,crown]
  ].map(parts => parts.map((geo,i) => treeBatch(scene,["plane:wood","plane:tips","plane:leaves"][i],
    geo,i === 2 ? leaves : wood,points.length,true,i === 2)));
  const groups = [{points,levels,winterTwigs:true}];
  let bare = false;
  function update(season,winter) {
    bare = winter;
    if (bare) return;
    const shade = season === "spring" ? 0x9abd55 : season === "autumn" ? 0xca853c : 0x658e43;
    for (const {tint,tone} of points) tint.setHex(shade)
      .offsetHSL(tone*(season === "autumn" ? .105 : .046),0,tone*.09);
    for (const level of levels) level[2].invalidate();
  }
  return {update,cull(frustum,camera,lightView) { cullAvenues(groups,bare,frustum,camera,lightView); }};
}

function plantSaplings(scene, model, spots, heightAt) {
  if (!model || !spots.length) return () => {};
  const rand = seeded(1915);
  const tufts = [[0,3.23,.04,.82,1.25]];
  for (let i=0;i<10;i++) {
    const a=i*2.4, radius=.48-.019*i;
    tufts.push([radius*Math.cos(a),1.82+.172*i,radius*Math.sin(a),.77,1.05]);
  }
  const crown = leafClusterCrown(tufts,2.5,1.2,2.55,rand);
  const leaves = new THREE.MeshLambertMaterial({map:makeFoliageClusterTexture("birch"),
    alphaTest:.39,side:THREE.DoubleSide,vertexColors:true});
  addLeafSway(leaves,.03);
  const wood = new THREE.MeshLambertMaterial({vertexColors:true});
  const groups = [new THREE.InstancedMesh(model,wood,spots.length),new THREE.InstancedMesh(crown,leaves,spots.length)];
  const matrix = new THREE.Matrix4();
  for (const mesh of groups) {
    mesh.name = mesh.material === wood ? "young:wood" : "young:leaves";
    softenTrees(mesh.material);
    mesh.receiveShadow = mesh.castShadow = true;
    scene.add(mesh);
    fixTreeTransforms(mesh);
  }
  spots.forEach(([x,z],i)=>{
    const h=.82+.23*rand(),w=.84+.29*rand();
    matrix.makeRotationY(rand()*Math.PI*2).scale(new THREE.Vector3(w,h,w)).setPosition(x,heightAt(x,z),z);
    for (const mesh of groups) mesh.setMatrixAt(i,matrix);
  });
  const tones={spring:0xb7db74,summer:0x81b657,autumn:0xecc056};
  return (season,bare)=>{
    groups[1].visible=!bare;
    if (!bare) leaves.color.setHex(tones[season]);
  };
}

export function createBirchAvenue({ scene, avenue, nearRoad, toXZ, heightAt, insideBuilding, models }) {
  const road = alongWalk(avenue,toXZ);
  const hooks = [], offset = seeded(716);
  const free=(x,z,margin=.9)=>!insideBuilding(x,z) && !nearRoad(x,z,margin,3.5);
  const {spots,saplings}=birchRows(road,free,offset,!!models?.youngBirch);
  // 根元は同じ場所に残す。幹の傾きを枝・止まり木・近景と遠景で共有する。
  const origin=road.at(road.length), step=road.at(road.length-1);
  const ux=step.x-origin.x, uz=step.z-origin.z;
  for(const p of spots){
    const dx=p[0]-origin.x, dz=p[1]-origin.z;
    const along=dx*ux+dz*uz, side=dz*ux-dx*uz;
    if(along>104)continue;
    const inward=side<0 && Math.abs(along-57)<1.5 ? .174:
      side<0 && Math.abs(along-64)<1.5 ? .096:
      side<0 && Math.abs(along-51)<1.5 ? .123:
      -.027*Math.sign(side)+.046*Math.sin(1.85*along);
    const sweep=.039*Math.cos(.42*along);
    p.lean=[ux*sweep-uz*inward,uz*sweep+ux*inward];
  }
  const updateYoung=plantSaplings(scene,models?.youngBirch,saplings,heightAt);
  const lilacs=lilacRow(toXZ,free);
  const planes = [], second = alongWalk(planeWalk,toXZ);
  if (models) for (let d=13; d<second.length-7; d+=9.5) for (const side of [-1,1]) {
    const {x,z}=second.at(d+(offset()-.5)*.7,side*(5.6+offset()*.35));
    if (free(x,z,1.8)) planes.push([x,z]);
  }
  const planeTrees = plantPlanes(scene,models,planes,heightAt,hooks);
  const plantBirches = createBirchPlanter(seeded);
  const seats = [];
  const birchTrees = plantBirches(scene, spots, heightAt, "avenue", hooks, seats);
  const drifts = birchDrifts([...spots,...planes],heightAt,[[road,19],[second,2]],nearRoad,spots.length);
  scene.add(drifts);
  const updateLilacs=plantLilacs(scene,models?.lilacWood,lilacs,heightAt);
  function update(season, weather) {
    const look = season === "all" ? "summer" : season;
    const bare = look === "winter" || weather === "snow";
    birchTrees.update(look, bare);
    updateYoung(look,bare);
    planeTrees?.update(look,bare);
    drifts.visible = bare;
    updateLilacs(look,bare);
  }

  const mid = road.at(road.length/2);
  function cull(frustum,camera,lightView) {
    birchTrees.cull(frustum,camera,lightView);
    planeTrees?.cull(frustum,camera,lightView);
  }
  return { update, cull, plantBirches, hooks, seats, spots, saplings, planes, lilacs,
    count:spots.length+saplings.length, mid:[mid.x,mid.z] };
}

// ===============================================================
// 3. 街灯（白樺並木と学内の主要歩道沿い。朝夕・夜に温かく灯る）
// ===============================================================
export function createStreetLamps({ scene, osm, avenue, roadWidths, toXZ, heightAt, inCampus, insideBuilding, nearRoad, trees, survey=false }) {
  const spots = [];
  const MIN_DIST = 34;
  const MAX_LAMPS = 85;
  const addSpot = (x, z) => {
    if (spots.length >= MAX_LAMPS || !inCampus(x, z) || insideBuilding(x, z)) return;
    if (nearRoad(x,z,.45) || trees.some(([a,b]) => (x-a)**2+(z-b)**2 < 1.4**2)) return;
    if (spots.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < MIN_DIST * MIN_DIST)) return;
    spots.push([x, z]);
  };

  // 構内のほかの灯りの間隔と総数を保つため、元の並木位置でいったん割り当てる。
  const av = avenue.map(([lon, lat]) => toXZ(lon, lat));
  let avSide = 1;
  for (let i = 0; i < av.length - 1; i++) {
    const [x0, z0] = av[i], [x1, z1] = av[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / len, uz = (z1 - z0) / len;
    for (let d = 14; d < len - 6; d += 36) {
      addSpot(x0 + ux * d - uz * 3.8 * avSide, z0 + uz * d + ux * 3.8 * avSide);
      avSide = -avSide;
    }
  }
  const originalRow = new Set(spots);
  // 構内の主な道（service / residential / footway）沿い
  for (const r of osm.roads) {
    if (spots.length >= MAX_LAMPS) break;
    if (!["service", "residential", "unclassified", "footway", "path"].includes(r.kind)) continue;
    const pts = r.pts.map(([lon, lat]) => toXZ(lon, lat));
    const sideOff = roadWidth(r,roadWidths) / 2 + 1.2;
    let acc = 18;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 1) continue;
      const ux = (x1 - x0) / len, uz = (z1 - z0) / len;
      for (let d = acc; d < len; d += 44) {
        addSpot(x0 + ux * d - uz * sideOff, z0 + uz * d + ux * sideOff);
      }
      acc = Math.max(8, 44 - (len % 44));
    }
  }
  if (survey) {
    // 並木の専用の灯具と重なる柱や、玄関と車寄せの前に残る柱を除く。
    const moved = [[-417.88,104.57,.4],[-379.10,100.54,.4],[-483.05,103.21,.18],
      [-410.7,17.12,.18],[-444.84,44.89,.18]];
    for (let i=spots.length-1; i>=0; --i) {
      const [x,z]=spots[i];
      if (originalRow.has(spots[i]) || moved.some(([a,b,r])=>Math.hypot(x-a,z-b)<r)) spots.splice(i,1);
    }
  }
  const birchGlow = { value:0, winter:false };
  if (!spots.length) return { update() {}, spots, birchGlow };

  // 街灯本体（ダークグリーンの柱＋台座＋笠）
  const baseGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.5, 6); baseGeo.translate(0, 0.25, 0);
  const poleGeo = new THREE.CylinderGeometry(0.055, 0.085, 4.1, 6); poleGeo.translate(0, 2.35, 0);
  const capGeo = new THREE.ConeGeometry(0.28, 0.22, 6); capGeo.translate(0, 4.72, 0);
  const bodyGeo = mergeGeometries([baseGeo, poleGeo, capGeo].map((g) => prepGeo(g, (x, y, z, nx, ny, nz, c) => c.setRGB(0.16, 0.22, 0.18))));
  baseGeo.dispose(); poleGeo.dispose(); capGeo.dispose();

  // 電球部分（昼は淡いガラス、夜は温かな電球色に発光）
  const bulbGeo = new THREE.SphereGeometry(0.16, 8, 6);
  bulbGeo.scale(1, 1.35, 1);
  bulbGeo.translate(0, 4.46, 0);
  const bulbMat = new THREE.MeshBasicMaterial({ color: "#dbe2de" });

  // 電球を囲む光。地面を照らす分は ground-light.js で坂に沿わせる。
  const haloTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,214,136,0.52)");
    gr.addColorStop(0.45, "rgba(255,204,118,0.22)");
    gr.addColorStop(1, "rgba(255,190,100,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  // 灯りのまわりの光の輪（空中に浮かぶソフトグロー）
  const glowGeo = new THREE.PlaneGeometry(2.6, 2.6);
  const glowMat = new THREE.MeshBasicMaterial({
    map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, side: THREE.DoubleSide,
  });
  const glowCross = mergeGeometries([glowGeo, glowGeo.clone().rotateY(Math.PI / 2)]);
  glowCross.translate(0, 4.46, 0);
  glowGeo.dispose();

  const poles = new THREE.InstancedMesh(bodyGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), spots.length);
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, spots.length);
  const glows = new THREE.InstancedMesh(glowCross, glowMat, spots.length);
  bulbs.userData.shadowSet = glows.userData.shadowSet = true;

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
  spots.forEach(([x, z], i) => {
    pos.set(x, heightAt(x, z) - 0.1, z);
    m.compose(pos, q, s);
    poles.setMatrixAt(i, m);
    bulbs.setMatrixAt(i, m);
    glows.setMatrixAt(i, m);
  });
  scene.add(poles, bulbs, glows);

  const dayBulb = new THREE.Color("#d5ded9"), nightBulb = new THREE.Color("#ffe09c");
  let lastGlow = -1;
  function update(hour) {
    // 夕方 16:45〜18:15 でふわっと点灯、朝 5:00〜6:30 で消灯
    const evening = Math.max(0, Math.min(1, (hour - 16.75) / 1.4));
    const morning = Math.max(0, Math.min(1, (6.4 - hour) / 1.3));
    const lit = Math.max(evening, morning);
    // 冬の並木だけ早めに灯す。ほかの道の点灯時刻と強さは保つ。
    birchGlow.value = birchGlow.winter
      ? Math.max(lit,Math.min(1,Math.max((hour-15.85)/.78,(7.58-hour)/.88))) : lit;
    birchGlow.onLevel?.(birchGlow.value);
    if (Math.abs(lit - lastGlow) < 0.02) return;
    lastGlow = lit;
    bulbMat.color.copy(dayBulb).lerp(nightBulb, lit);
    glowMat.opacity = lit * 0.85;
    glows.visible = lit > 0.03;
  }
  return { update, get count() { return spots.length; }, spots, birchGlow, get light() { return lastGlow; } };
}
