import * as THREE from "three";
import { buildingShells, canopyPosts, entranceWalls, shelterWalls } from "./building-shell.js";
import { FACE, facadePaint } from "./facade-paint.js";
import { barnFrame, isShed, roofAxis, roofHeight } from "./farm-roof.js";

// 壁の種類は地図の用途に合わせる。窓・軒の色や割り付けは風景用の意匠。
// 衝突用の平面形と高さ、実際の正面を描いた本館と中央館はそのまま使う。
function palette(fp, landmark, height, area) {
  const { kind, name, campus, cx, cz } = fp;
  const i = Math.abs(Math.floor(cx * 173.6 + cz * 427.9));
  if (landmark) return { face: FACE.brick, wall: landmark.wall, roof: landmark.roof };
  if (kind === "roof") return { face: FACE.trim, wall: "#bfb9ad", roof: "#7a8481" };
  if (kind === "gatepost") return { face: FACE.trim, wall: "#d0cec4", roof: "#a8aaa2" };
  if (!campus) return {
    face: FACE.town, wall: ["#d2caba", "#d4c0aa", "#aaa9a7", "#d9d2c6", "#bdb8b2"][i % 5],
    roof: ["#777a80", "#6f7473", "#947669"][i % 3],
  };
  if (kind === "greenhouse") return { face: FACE.glasshouse, wall: "#d1e3df", roof: "#b1c9c6" };
  if (fp.wing==="classroom") return { face:FACE.classroom, wall:"#fffffd", roof:"#839aaa" };
  if (fp.wing==="sports") return { face:FACE.arena, wall:"#f0f2ee", roof:"#9baeb7" };
  if (area === "A2号館" || area === "A3号館")
    return { face: height>19 ? FACE.plaster : FACE.school, wall:"#fdfdfa", roof:"#848884" };
  if (area === "A1号館")
    return { face: FACE.campus, wall:"#e7e5d7", roof: height<5 ? "#416983" : "#557f98" };
  if (area === "B1号館")
    return { face: FACE.campus, wall:"#f1eee3", roof:"#71a797" };
  if (area === "C4号館") return { face:FACE.campus, wall:"#e6ded1", roof:"#858687" };
  if (name === "C2号館") return { face: FACE.paired, wall:"#fffdf5", roof:"#a19d98" };
  if (name === "D1号館") return { face: FACE.dorm, wall:"#f5ebd8", roof:"#d6dade" };
  if (area === "C1号館") return height>=13 ?
    { face: FACE.brick, wall: "#c57459", roof: "#9b8d81" } :
    { face: FACE.campus, wall: "#fffcf6", roof: "#7c8484" };
  if (area === "清温寮" || area === "希望寮") return { face: FACE.dorm, wall: "#fffef5", roof: "#768688" };
  if (area === "酪農学園ホール") return { face: FACE.lounge, wall: "#fffcf8", roof: "#746462" };
  if (name === "動物医療センター本館" || name === "臨床獣医学教育研究棟")
    return { face: FACE.clinic, wall: "#ffffff", roof:"#a4aea9" };
  if (kind==="university" && !name) return { face: FACE.campus, wall: "#f3eede", roof:"#999e99" };
  if (name === "健民館1") return { face: FACE.arena, wall: "#fcfdfc", roof: "#88999c" };
  if (name === "健民館2") return { face: FACE.hall, wall: "#e2d9c7", roof: "#618081" };
  if (name === "健民館3") return { face: FACE.campus, wall: "#f5ebd5", roof: "#618081" };
  if (name === "フリーストール牛舎" || barnFrame(fp))
    return { face: FACE.stable, wall: "#c87551", roof: "#c5cdcf" };
  if (isShed(fp, height)) {
    return { face: FACE.stable, wall: "#f5ecdc", roof: i % 3 ? "#a04f41" : "#56766c" };
  }
  if (kind === "chapel" || /体育館|健身館|ホール|講堂/.test(name)) {
    return { face: FACE.hall, wall: "#cb9173", roof: "#55706d" };
  }
  if (/^B\d|会館|寮/.test(name) || (!name && i % 4 === 2 && kind !== "part")) {
    return { face: FACE.library, wall: "#d79375", roof: "#726965" };
  }
  return { face: FACE.campus, wall: ["#f8efdc", "#ebd9bc", "#f1e7d1"][i % 3], roof: "#788481" };
}

// バッチに組み込む軒、ひさし、玄関。窓一つずつの立体は作らない。
function details() {
  const positions = [], normals = [], colors = [], uvs = [], types = [];
  const color = new THREE.Color();
  function box(wall, y, width, height, depth, offset, tint, face = FACE.trim, slope = 0) {
    const { x, z, nx, nz } = wall;
    const w = width * .5, h = height * .5, d = depth * .5;
    color.set(tint);
    function side(i, j, k, a, b, c, e, panel = FACE.trim) {
      for (const v of [a,b,c, a,c,e]) {
        const u = v & 1 ? w : -w, r = offset + (v & 4 ? d : -d);
        positions.push(x + u * nz + r * nx, y + (v & 2 ? h : -h) + slope*u, z - u * nx + r * nz);
        normals.push((i-j*slope) * nz + k * nx, j, -(i-j*slope) * nx + k * nz);
        colors.push(color.r, color.g, color.b);
        uvs.push(v & 1 ? 1 : 0, v & 2 ? 0 : 1);
        types.push(panel, 1);
      }
    }
    side(0,0,1, 4,5,7,6,face);
    side(0,0,-1, 1,0,2,3);
    side(1,0,0, 5,1,3,7);
    side(-1,0,0, 0,4,6,2);
    side(0,1,0, 6,7,3,2);
    side(0,-1,0, 0,1,5,4);
  }
  // 棟で分けた辺を中心に結ぶ。同じ高さの式で妻壁も塞ぎ、軒下からのぞいても隙間を作らない。
  function pitched(fp, glass, wall, roof) {
    const { dx, dz, peak, edges } = fp.gable;
    const eave = fp.top;
    const knot = ([x,z]) => new THREE.Vector3(x, roofHeight(fp,x,z), z);
    const ridge = knot(peak), n = new THREE.Vector3(), v = new THREE.Vector3();
    function tile(a,b,c,top,trim) {
      n.subVectors(b,a).cross(v.subVectors(c,a));
      if (n.lengthSq() < 1e-10) return;
      n.normalize();
      color.set(trim || (top ? roof : wall));
      for (const p of [a,b,c]) {
        const along = p.x*dx+p.z*dz, across = p.z*dx-p.x*dz;
        positions.push(p.x,p.y,p.z);
        normals.push(n.x,n.y,n.z);
        colors.push(color.r,color.g,color.b);
        if (top) uvs.push(along/5,across/4);
        else uvs.push(across/3,(eave-p.y)/3);
        types.push(trim ? FACE.trim : top ? (glass ? FACE.skylight : FACE.roof) : FACE.plaster,1);
      }
    }
    for (let i=0; i<edges.length; i++) {
      const a = knot(edges[i]), b = knot(edges[(i+1)%edges.length]);
      tile(ridge,b,a,true);
      const foot = a.clone().setY(eave);
      tile(foot,a,b,false);
      tile(foot,b,b.clone().setY(eave),false);
      if (Math.abs(a.y-b.y) < .28) continue;
      const out = new THREE.Vector3(b.z-a.z,0,a.x-b.x).setLength(.04);
      let left = a.clone().add(out), right = b.clone().add(out);
      for (const trim of [roof,"#fff5db"]) {
        const strip = trim === roof ? .18 : .075;
        const l = left.clone(), r = right.clone();
        l.y -= strip; r.y -= strip;
        tile(l,left,right,false,trim);
        tile(l,right,r,false,trim);
        left = l; right = r;
      }
    }
  }
  function finish() {
    if (!positions.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setAttribute("wallType", new THREE.Uint8BufferAttribute(types, 2));
    positions.length = normals.length = colors.length = uvs.length = types.length = 0;
    return g;
  }
  return { box, pitched, finish };
}

// 円筒形の棟は輪郭の辺がどれも窓より細い。円周を一つの壁とみなす。
function roundBays({ campus, kind, pts, cx, cz }) {
  if (!campus || kind !== "part" || pts.length < 12) return 0;
  const radii = pts.map(([x,z]) => Math.hypot(x-cx, z-cz));
  const r = Math.max(...radii);
  if (r < 2 || Math.min(...radii) < r * .76) return 0;
  return Math.round(2 * Math.PI * r / 3.2);
}

export function createBuildingFinish(heightAt, buildings, nearRoad, toXZ) {
  const extra = details();
  const underRoof = shelterWalls(buildings, toXZ);
  const shell = buildingShells(buildings,(pts,n) =>
    THREE.ShapeUtils.triangulateShape(pts.slice(0,n).map(([x,z]) => new THREE.Vector2(x,z)),[]));
  const p = new THREE.BufferAttribute(shell.positions,3);
  const normal = new THREE.BufferAttribute(shell.normals,3);
  const uv = new THREE.BufferAttribute(new Float32Array(shell.capacity*2),2);
  const kinds = new Uint8Array(shell.capacity*2), colors = new Float32Array(shell.capacity*3);
  const tint = new THREE.Color();
  function paint(fp, base, highest, minH, landmark, area, low = base) {
    const { top, campus } = fp;
    const height = top - base - minH;
    const isRoof = fp.kind === "roof";
    if (campus && minH >= 2.2) {
      const wide = isRoof && Math.abs(roofAxis(fp.pts).area) > 300;
      const deck = base + minH, size = wide ? .37 : isRoof ? .135 : .29;
      for (const pillar of canopyPosts(fp.pts, isRoof, nearRoad)) {
        const low = heightAt(pillar.x,pillar.z)-.18;
        if (deck-low < .6) continue;
        extra.box(pillar, (deck+low)/2, size, deck-low+.04, size, 0, isRoof && !wide ? "#535d57" : "#dddbd4");
        extra.box(pillar, low+.21, size+.11, .48, size+.11, 0,"#9a998f");
        extra.box(pillar, deck-.096, size+.22, .21, size+.12, 0,"#777a72");
      }
    }
    const { wall, roof, face } = palette(fp, landmark, height, area);
    const dorm = face===FACE.dorm, lounge = face===FACE.lounge, clinic = face===FACE.clinic;
    const research = fp.name==="臨床獣医学教育研究棟";
    const flank = area==="A2号館" ? -1 : area==="A3号館" ? 1 : 0;
    const shed = face === FACE.stable || face === FACE.glasshouse;
    const axis = campus && !shed && face !== FACE.trim ? roofAxis(fp.pts) : null;
    if (shed && fp.gable) extra.pitched(fp,face === FACE.glasshouse,wall,roof);
    // 坂では山側に合わせて一階の床を上げる。谷側に露出するのは基礎だけ。
    const floorY = minH || area ? base + minH : Math.min(highest - .44, top - 2.65);
    const visibleH = minH ? height : Math.min(height, top - floorY);
    const arena = face === FACE.arena;
    const floors = shed || arena ? 1 : Math.max(1, Math.round(visibleH / (face === FACE.hall ? 5.5 : 3.5)));
    const floorH = visibleH / floors;
    const round = floorH >= 2.8 && !landmark && !shed ? roundBays(fp) : 0;
    const pattern = Math.abs(Math.round(fp.cx * 37 + fp.cz * 17)) % 8;
    const groups = shell.append(fp.pts,minH ? base+minH : low-3.8,top,!!minH);
    const porches = [];
    let front;
    function put(i, u, v, type, shade) {
      uv.setXY(i, u, v);
      kinds[i * 2] = type;
      kinds[i * 2 + 1] = Math.min(31,floors) + 32 * pattern;
      colors[3*i] = tint.r * shade;
      colors[3*i+1] = tint.g * shade;
      colors[3*i+2] = tint.b * shade;
    }
    for (const g of groups) {
      if (g.materialIndex === 0) {
        tint.set(roof);
        for (let i = g.start; i < g.start + g.count; i++) {
          if (axis && normal.getY(i) > 0) {
            const x = p.getX(i)-fp.cx, z = p.getZ(i)-fp.cz;
            put(i, (axis.dx*x+axis.dz*z)/15+.5, (axis.dx*z-axis.dz*x)/14+.5, FACE.deck, 1.25);
          } else {
            put(i, p.getX(i) / 5, p.getZ(i) / 5, FACE.roof, normal.getY(i) > 0 ? 1 : .76);
          }
        }
        continue;
      }
      tint.set(wall);
      // 押し出した輪郭の各辺は三角形2枚。向かいの面でも上下や幅をそろえる。
      for (let i = g.start; i < g.start + g.count; i += 6) {
        const nx = normal.getX(i), nz = normal.getZ(i);
        let lo = Infinity, hi = -Infinity;
        for (let j = i; j < i + 6; j++) {
          const along = p.getX(j) * nz - p.getZ(j) * nx;
          lo = Math.min(lo, along);
          hi = Math.max(hi, along);
        }
        const span = hi - lo;
        const plain = span < 2.85 || floorH < 2.3;
        const dormEnd = dorm && Math.abs(height-14)<.01 && span>10 && Math.abs(nx)>.6 && nx*nz<0;
        tint.set(dormEnd ? "#c5795d" : wall);
        // 正面から見た講堂の両脇。内側は一列だけの細い窓で、階段室は白い壁になる。
        const inward = flank && nx*flank>.64 && nz*flank<-.45 && span>12 && height<19;
        const tile = inward ? FACE.plaster : dormEnd ? FACE.brick : lounge ? FACE.lounge : round ? FACE.library :
          plain && face !== FACE.brick && face !== FACE.trim ? FACE.plaster : face;
        const bayWidth = tile===FACE.school ? 6.7 : tile===FACE.classroom ? 3.8 : shed ? 5.5 : dorm ? 2.9 :
          lounge ? 4.2 : clinic || tile===FACE.hall ? 3.6 : 4.6;
        const bays = Math.max(1, Math.round(span / bayWidth));
        const start = round ? Math.atan2(p.getZ(i)-fp.cz, p.getX(i)-fp.cx) / (2*Math.PI) : 0;
        for (let j = i; j < i + 6; j++) {
          let u = (p.getX(j) * nz - p.getZ(j) * nx - lo) * bays / Math.max(span, .001);
          if (round) {
            const turn = Math.atan2(p.getZ(j)-fp.cz, p.getX(j)-fp.cx) / (2*Math.PI);
            // 一周の継ぎ目をまたぐ三角形も最短の弧に沿う。
            u = round * (turn - Math.round(turn - start));
          }
          const y = top - p.getY(j);
          put(j, u, y / floorH, tile, 1.07 - .38 * y / Math.max(1, height + (minH ? 0 : 3.8)));
        }
        if (!campus || span < (round ? .25 : 1) || height < 2.3) continue;
        const mid = (lo + hi) / 2 - (p.getX(i) * nz - p.getZ(i) * nx);
        const x = p.getX(i) + mid * nz, z = p.getZ(i) - mid * nx;
        const edge = { x, z, nx, nz, span };
        // 屋根と同一面でちらつかないよう、縁の水切りは壁から外へ出す。
        const trim = landmark ? "#c6ad95" : shed || arena || lounge ? roof : dorm || clinic ? "#f1f0eb" : "#ece1c9";
        const depth = shed ? .24 : .19;
        extra.box(edge, top - .115, round ? span+.08 : span, .23, depth, depth/2, trim);
        if (flank && height>19) continue;
        if (inward) {
          const u=flank*(span/2-2.18);
          const pane={...edge,x:x+nz*u,z:z-nx*u};
          for (let j=0; j<floors; j++) {
            const y=base+j*floorH;
            extra.box(pane,y+1.85,1.74,2.12,.11,.03,"#eaf3ef",FACE.skylight);
            extra.box(edge,y+floorH-.25,span,.055,.08,.02,"#c0bfba");
            if (flank===-1 && j>0) {
              extra.box(pane,y,2.49,.16,1.17,.53,"#ddd9d0");
              extra.box(pane,y+1.01,2.45,.073,.073,1.06,"#6a6059");
              for (const side of [-1,1]) {
                const end={...pane,x:pane.x+nz*1.16*side,z:pane.z-nx*1.16*side};
                extra.box(end,y+1.01,.067,.072,1.04,.52,"#6a6059");
                extra.box(end,y+.53,.057,.96,.057,.45,"#6a6059");
              }
              for (let k=-3;k<=3;k++) {
                const bar={...pane,x:pane.x+nz*k*.37,z:pane.z-nx*k*.37};
                extra.box(bar,y+.53,.047,.96,.05,1.06,"#514740");
              }
            }
          }
          continue;
        }
        if (area==="希望寮") {
          // 一階の窓は前庭に面して連続する。中央に二つの出入口と、白い梁を渡したひさし。
          if (nx>.6 && nz>.6 && span>13 && height>6) {
            const entry=height<9;
            const panel=(u)=>({...edge,x:x+nz*u,z:z-nx*u});
            const count=Math.ceil(span/5.8), bay=span/count;
            for (let k=0;k<count;k++) {
              const col=panel((k+.5)*bay-span/2);
              extra.box(col,base+1.66,bay+.01,3.15,.21,.082,"#dddcd3",FACE.skylight);
              if (entry) extra.box(col,base+5.18,bay+.01,3.42,.19,.07,"#f7faf8",FACE.skylight);
            }
            extra.box(edge,base+3.42,span,.34,.44,.175,trim);
            if (entry) {
              for (const side of [-1,1]) {
                const entrance=panel(side*span*.36);
                extra.box(entrance,base+1.6,4.24,3.25,.57,.275,"#a0543a");
                extra.box(entrance,base+1.59,3.6,3.17,.15,.54,"#f2eae0",FACE.entrance);
              }
              extra.box(edge,base+3.13,span+.8,.22,2.65,1.24,"#d7d7c9");
              for (let k=-4;k<=4;k++)
                extra.box(panel(k*span/8),base+3.45,.36,.61,3.08,1.47,trim);
            }
          }
          continue;
        }
        if (area==="C1号館" && face===FACE.brick && nx<-.55 && nz>.4 && span>7) {
          extra.box(edge,base+5.24,2.35,8.75,.15,.04,"#f1efeb",FACE.stair);
        }
        if (clinic && !research && nx<-.6 && nz>.44 && span>32 && span<35) {
          // 本館の二、三階。日よけの裏側に薄い影を残す。
          const panel = { ...edge, x:x+nz*5.6, z:z-nx*5.6 };
          extra.box(panel,top-floorH*1.04,16.3,2.02*floorH,.71,.29,"#f8f8f9",FACE.screen);
          extra.box(panel,top-floorH*2.07,16.3,.14,.72,.29,"#878b89");
        }
        if (research) {
          const deck = top-2*floorH;
          if (span<6) {
            // 駐車場側の張り出した階段室。角でガラス枠がつながる。
            for (let j=0;j<3;j++) extra.box(edge,top-(j+.5)*floorH,span+.12,floorH,.14,.04,"#9fb5ba",FACE.skylight);
          } else {
            const blocks = Math.round(span/4);
            for (let j=0;j<blocks;j++) {
              const shift = ((j+.5)/blocks-.5)*span;
              const bay = { ...edge, x:x+nz*shift,z:z-nx*shift };
              extra.box(bay,(low+deck)/2-.36,span/blocks+.001,deck-low+.72,.15,.04,"#bb846a",FACE.brick);
            }
            extra.box(edge,deck,span+.08,.15,.19,.08,"#e1e0dc");
          }
        }
        if (lounge) {
          extra.box(edge,top-3.42,span+.075,.16,.21,.1,"#463931");
          if (!minH && !round && span>3) {
            extra.box(edge,base+1.71,span,3.47,.12,.05,"#ece8db",FACE.campus);
          }
          if (minH && span>=4) {
            const gap = span/Math.ceil(span/5.5);
            for (let i=.5; i*gap<span; i++) {
              const shift = i*gap - span/2;
              const column = { ...edge,x:x+nz*shift, z:z-nx*shift };
              const foot = heightAt(column.x,column.z)-.25;
              extra.box(column,(top+foot)/2,.22,top-foot,.31,.045,"#775443");
            }
          }
        }
        if (dorm && height<4 && span>60) {
          extra.box(edge,top-.12,span,.28,.5,.2,"#f7f2e7");
          extra.box(edge,top-.29,span,.07,.44,.14,"#737b78");
        }
        if (arena && span > 4) {
          extra.box(edge, top - .77*floorH, span, .16, .25, .11, "#858b87");
          // 西側の二面に階段室を張り出し、窓の縁で壁に細い影を落とす。
          if (nx < -.3 && span > 17) {
            const shift = nz > 0 ? -.22 * span : .22 * span;
            const wing = { ...edge, x: x + nz*shift, z: z - nx*shift };
            extra.box(wing, top-floorH/2, span*.32, floorH, .6, .28, wall, FACE.stair);
            extra.box(wing, top-.075, span*.32+.08, .15, .73, .33, trim);
          }
        }
        if (shed) extra.box(edge, top - .26, span, .06, .41, .022, "#f5eddf");
        if (minH || face === FACE.glasshouse) continue;
        if ((!landmark || landmark.porch) && underRoof(edge)) porches.push(edge);
        if (flank) {
          if (nx<-.49 && nz<-.62 && span>13) front=edge;
          continue;
        }
        if (area && (face===FACE.brick || dorm && height>4 || round)) continue;
        if (clinic) {
          if (research && nx>.6 && nz<-.5 && span>22) {
            front={...edge,x:x+6.7*nz,z:z-6.7*nx};
          }
          if (!research && nx<-.6 && nz>.44 && span>32 && span<35) {
            front={ ...edge, x:x-nz*9.35, z:z+nx*9.35 };
          }
          continue;
        }
        if (landmark || span < 8) continue;
        if ((!arena || nx < 0) && (!front || front.span < span)) front = edge;
      }
    }
    for (const porch of entranceWalls(porches)) {
      const y = heightAt(porch.x,porch.z), w = Math.min(4.6, porch.span-.18);
      const h = Math.min(3.02, top-y-.18);
      if (h > 2.1) {
        extra.box(porch,y+h/2-.09,w,h+.18,.28,.03,"#faf7ee",FACE.entrance);
        if (landmark?.porch && top-y >= 6.4) {
          // 本館の車寄せに面した二階の横長の窓。
          extra.box(porch,y+4.48,w+.8,1.42,.17,.06,"#e7d8c8");
          for (let j=-2; j<=2; j++) {
            const step = (w+.65)*j/5;
            const pane = { ...porch, x: porch.x+porch.nz*step, z: porch.z-porch.nx*step };
            extra.box(pane,y+4.5,(w+.65)/5-.07,1.23,.045,.15,"#546971");
          }
        }
      }
    }
    if (!porches.length && front && floorH >= 2.8) {
      const y = heightAt(front.x, front.z);
      if (y + 2.68 < top) {
        const portico = clinic && !research;
        const w = Math.min(front.span * .65, portico ? 9.15 : shed ? 4.8 : 4.25);
        const h = Math.min(shed ? 4.2 : 3.07, floorH - .24, top - y - .24);
        extra.box(front, y + h / 2 - .09, w, h + .18, .42, .03, "#f9f5e8", shed ? FACE.shutter : FACE.entrance);
        const out = portico ? 4.6 : 1.56, side = portico ? 4.85 : .75;
        extra.box(front, y + h, w + side, portico ? .38 : .22, out, out/2-.1, portico ? "#e3e5df" : shed ? roof : "#536567");
        extra.box(front, y + h + (portico ? .19 : .13), w + side+.03, .06, out+.04, out/2-.1, "#f1e6d3");
        if (!shed && h >= 2.4) {
          for (const sign of [-1, 1]) {
            const step = sign*(w/2+(portico ? 1.8 : .08));
            const post = { ...front, x: front.x+front.nz*step, z: front.z-front.nx*step };
            extra.box(post, y+h*.5-.4, portico ? .3 : .19, h+.8, .22, out-.36, "#d4d1bc");
          }
        }
      }
    }
  }
  function geometry() {
    const geo = new THREE.BufferGeometry();
    const n = shell.count;
    geo.setAttribute("position",new THREE.BufferAttribute(shell.positions.subarray(0,3*n),3));
    geo.setAttribute("normal",new THREE.BufferAttribute(shell.normals.subarray(0,3*n),3));
    geo.setAttribute("uv",new THREE.BufferAttribute(uv.array.subarray(0,2*n),2));
    geo.setAttribute("color",new THREE.BufferAttribute(colors.subarray(0,3*n),3));
    geo.setAttribute("wallType",new THREE.BufferAttribute(kinds.subarray(0,2*n),2));
    return geo;
  }
  function supports([x,z],[u,v],deck) {
    const span = Math.hypot(u-x,v-z), nx=(z-v)/span, nz=(u-x)/span;
    const beam = {x:(x+u)/2,z:(z+v)/2,nx,nz};
    extra.box(beam,deck-.12,span+.08,.26,.49,0,"#aaa799");
    for (const t of [.17,.83]) {
      const post={ x:x+t*(u-x), z:z+t*(v-z), nx,nz };
      const low=heightAt(post.x,post.z)-.14;
      extra.box(post,(low+deck)/2,.29,deck-low,.32,0,"#c1bba9");
      extra.box(post,low+.24,.49,.56,.49,0,"#878682");
    }
  }
  function railings(roads) {
    for (const r of roads) {
      if (!r.railing || r.pts.length!==4) continue;
      const [[x,z],[u,v]]=r.pts.slice(1,3).map(p=>toXZ(...p));
      const span=Math.hypot(u-x,v-z), count=Math.ceil(span/2.4), nx=(z-v)/span, nz=(u-x)/span;
      if (span<1) continue;
      for (const side of [-1,1]) {
        let last;
        for (let i=0;i<=count;i++) {
          const a=x+(u-x)*i/count+nx*side*r.width*.45, b=z+(v-z)*i/count+nz*side*r.width*.45;
          const y=heightAt(a,b);
          extra.box({x:a,z:b,nx,nz},y+.42,.068,1.06,.068,0,"#78776e");
          if (last) {
            const mid={x:(a+last.a)/2,z:(b+last.b)/2,nx,nz}, h=(y+last.y)/2;
            const slope=(y-last.y)*count/span;
            extra.box(mid,h+.95,span/count+.026,.066,.077,0,"#756c57",FACE.trim,slope);
            extra.box(mid,h+.035,span/count+.01,.21,.165,0,"#c0bcb0",FACE.trim,slope);
          }
          last={a,b,y};
        }
      }
    }
  }
  return { paint, supports, railings, geometry, trim: extra.finish };
}

// 昼は空を薄く映し、日が落ちると部屋ごとに灯りがともる。照明は増やさない。
export function buildingMaterials(sky) {
  const tiles = { value: facadePaint() };
  const light = { value: new THREE.Vector2() };
  function material(landmark) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.customProgramCacheKey = () => landmark ? "mainHallGlass" : "campusFacade";
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uHourSnow = light;
      for (const key of ["uCloud","uSunDir","uSunColor","uSun","uTime","uOvercast","uDusk"]) shader.uniforms[key] = sky[key];
      shader.uniforms.uFacades = tiles;
      shader.vertexShader = `
        varying vec3 wallPos;
        ${landmark ? "attribute float roomLight; varying vec3 windowPane;" : "attribute vec2 wallType; varying vec4 bay;"}
      ` + shader.vertexShader.replace("#include <begin_vertex>", `
        #include <begin_vertex>
        wallPos = (modelMatrix * vec4(position,1.)).xyz;
        ${landmark ? "windowPane = vec3(roomLight, step(.86, normal.y), position.x*normal.z-position.z*normal.x);" : "bay = vec4(uv,wallType);"}
      `);
      shader.fragmentShader = `
        varying vec3 wallPos;
        uniform vec2 uHourSnow;
        uniform vec3 uSunDir,uSunColor;
        uniform float uSun,uTime,uOvercast,uDusk;
        uniform sampler2D uCloud;
        uniform highp sampler2DArray uFacades;
        ${landmark ? "varying vec3 windowPane;" : "varying vec4 bay;"}
      ` + shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        ${landmark ? `
          float glass = step(.002,windowPane.x)*(1.-step(.999,windowPane.x));
          if (windowPane.x>.999) {
            float lod = log2(max(1.,vFogDepth*.16));
            vec2 uv = vec2(windowPane.z,wallPos.y)/vec2(3.72,3.12);
            vec3 cladding = textureLod(uFacades,vec3(uv,2.),lod).rgb;
            diffuseColor.rgb = diffuseColor.rgb*(.46+.89*cladding) + vec3(.028,.012,.005);
          }
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.89,.93,.97),uHourSnow.y*windowPane.y);
          float blind = 0.;
        ` : `
          vec4 paint = texture(uFacades,bay.xyz);
          float glass = paint.a;
          float pattern = floor((bay.w+.5)/32.);
          vec2 room = floor(bay.xy) + vec2(pattern * 2.1, bay.z);
          float panel = step(2.5,bay.z) * (1.-step(8.5,bay.z))
                      + step(15.5,bay.z) * (1.-step(18.5,bay.z)) + step(19.5,bay.z);
          float floors = bay.w - 32. * pattern;
          // 講義室ごとの日よけ。温室や玄関には付けない。
          float opening = fract(dot(room,vec2(.382,.732)));
          float fabric = (.26 - fract(bay.y)) + .31 * smoothstep(.48,.96,opening);
          float blind = smoothstep(.002,.016,fabric) * step(.33,opening)
                      * panel * (1. - step(5.5,bay.z)) * (1.-smoothstep(35.,95.,vFogDepth));
          float base = panel * smoothstep(floors - .145,floors - .13,bay.y)
                     + step(13.5,bay.z) * (1.-step(15.5,bay.z)) * smoothstep(.96,.99,bay.y);
          glass *= 1. - base;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.94),glass) * paint.rgb;
          // 斜面で長く見える基礎。石の目地と、地際へ向かう穏やかな陰。
          vec2 joint = fract(vec2(bay.x*2.+.5*mod(floor(wallPos.y*1.75),2.),wallPos.y*1.75));
          float mortar = smoothstep(.035,.064,min(joint.y,joint.x*2.8));
          float foot = smoothstep(-.1,1.3,bay.y - floors);
          vec3 stone = vec3(.56,.514,.438) * (.84 + .16*mortar - .23*foot);
          diffuseColor.rgb = mix(diffuseColor.rgb,stone,base);
          diffuseColor.rgb *= 1. - panel * .23 * (1.-smoothstep(.0,.14,bay.y));
          float snowy = (1.-step(.5,bay.z)) + step(11.5,bay.z) - step(13.5,bay.z);
          vec3 frost = vec3(.90,.945,.98) * (.93+.07*paint.rgb);
          diffuseColor.rgb = mix(diffuseColor.rgb,frost,uHourSnow.y*snowy);
          glass *= 1. - uHourSnow.y*snowy;
        `}
      `).replace("#include <opaque_fragment>", `
        if (glass > .005) {
          float occupancy = ${landmark ? "windowPane.x" : "fract(sin(dot(room,vec2(39.3,17.2))) * 864.3)"};
          float lit = smoothstep(.52,.82,occupancy) * uHourSnow.x;
          float shine = .78 + .36 * occupancy;
          vec3 pane = outgoingLight * shine;
          pane = mix(pane,pane * vec3(.84,.7,.5) + vec3(.086,.074,.054)*(1.-uHourSnow.x), blind);
          vec3 lamp = mix(vec3(.83,.387,.11), vec3(.89,.65,.35),fract(occupancy*9.2));
          pane += lamp * lit * (1. - .59*blind);
          // 歩くと窓を雲が横切る。同じ空の絵を粗い解像度で読む。
          if (vFogDepth < 130. && uHourSnow.x < .99) {
            vec3 ray = reflect(normalize(wallPos-cameraPosition),inverseTransformDirection(normal,viewMatrix));
            float tilt = smoothstep(-.025,.07,ray.y);
            float fade = (1.-smoothstep(72.,130.,vFogDepth))*(1.-uHourSnow.x);
            vec2 uv = vec2(atan(ray.z,ray.x)*.159154943+.5+uTime*.00016,asin(clamp(ray.y,0.,.999))*.63661977);
            vec2 layer = textureLod(uCloud,uv,1.8).rg;
            vec3 sheen = mix(vec3(.015,.05,.035),fogColor*.32,tilt);
            sheen += .59*layer.x*(.36+layer.y)*tilt*(1.-uOvercast)*mix(vec3(1.),uSunColor,uDusk);
            sheen += uSunColor*uSun*.86*pow(max(0.,dot(ray,uSunDir)),41.);
            pane = mix(pane,sheen,.30*fade);
          }
          outgoingLight = mix(outgoingLight,pane,glass);
        }
        outgoingLight = mix(outgoingLight, fogColor*vec3(.53,.72,.78),.42*smoothstep(196.,515.,vFogDepth));
        #include <opaque_fragment>`);
    };
    return mat;
  }
  return {
    walls: material(false), landmarks: material(true),
    update(night, winter) { light.value.set(night, winter ? 1 : 0); },
  };
}
