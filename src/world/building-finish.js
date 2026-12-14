import * as THREE from "three";
import { FACE, facadePaint } from "./facade-paint.js";
import { farmRoof, roofAxis, roofHeight } from "./farm-roof.js";

// 壁の種類は地図の用途に合わせる。窓・軒の色や割り付けは風景用の意匠。
// 衝突用の平面形と高さ、実際の正面を描いた本館と中央館はそのまま使う。
function palette(fp, landmark) {
  const { kind, name, campus, cx, cz } = fp;
  const i = Math.abs(Math.floor(cx * 173.6 + cz * 427.9));
  if (landmark) return { face: FACE.brick, wall: landmark.wall, roof: landmark.roof };
  if (kind === "roof") return { face: FACE.trim, wall: "#bfb9ad", roof: "#7a8481" };
  if (!campus) return {
    face: FACE.town, wall: ["#d2caba", "#d4c0aa", "#aaa9a7", "#d9d2c6", "#bdb8b2"][i % 5],
    roof: ["#777a80", "#6f7473", "#947669"][i % 3],
  };
  if (kind === "greenhouse") return { face: FACE.glasshouse, wall: "#d1e3df", roof: "#b1c9c6" };
  if (/^(barn|cowshed|farm_auxiliary|warehouse|garages?)$/.test(kind) ||
      /牛舎|育成舎|保育舎|乾草庫|格納庫|堆肥舎|乾燥庫|畜舎|機械実習|酪農機械|バンカーサイロ/.test(name)) {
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
  function box(wall, y, width, height, depth, offset, tint, face = FACE.trim) {
    const { x, z, nx, nz } = wall;
    const w = width * .5, h = height * .5, d = depth * .5;
    color.set(tint);
    function side(i, j, k, a, b, c, e, panel = FACE.trim) {
      for (const v of [a,b,c, a,c,e]) {
        const u = v & 1 ? w : -w, r = offset + (v & 4 ? d : -d);
        positions.push(x + u * nz + r * nx, y + (v & 2 ? h : -h), z - u * nx + r * nz);
        normals.push(i * nz + k * nx, j, -i * nx + k * nz);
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

export function createBuildingFinish(heightAt) {
  const extra = details();
  function paint(geo, fp, base, highest, minH, landmark) {
    const { top, campus } = fp;
    const { wall, roof, face } = palette(fp, landmark);
    const height = top - base - minH;
    const shed = face === FACE.stable || face === FACE.glasshouse;
    const axis = campus && !shed && face !== FACE.trim ? roofAxis(fp.pts) : null;
    if (shed && !minH && height > 2.7) {
      const glass = face === FACE.glasshouse;
      fp.gable = farmRoof(fp.pts, glass);
      if (fp.gable) extra.pitched(fp,glass,wall,roof);
    }
    // 坂では山側に合わせて一階の床を上げる。谷側に露出するのは基礎だけ。
    const floorY = minH ? base + minH : Math.min(highest - .44, top - 2.65);
    const visibleH = minH ? height : Math.min(height, top - floorY);
    const floors = shed ? 1 : Math.max(1, Math.round(visibleH / (face === FACE.hall ? 5.5 : 3.5)));
    const floorH = visibleH / floors;
    const round = floorH >= 2.8 && !landmark && !shed ? roundBays(fp) : 0;
    const pattern = Math.abs(Math.round(fp.cx * 37 + fp.cz * 17)) % 8;
    const { position: p, uv, normal } = geo.attributes;
    const kinds = new Uint8Array(p.count * 2);
    const colors = new Float32Array(p.count * 3);
    const tint = new THREE.Color();
    let front;
    function put(i, u, v, type, shade) {
      uv.setXY(i, u, v);
      kinds[i * 2] = type;
      kinds[i * 2 + 1] = Math.min(31,floors) + 32 * pattern;
      colors[3*i] = tint.r * shade;
      colors[3*i+1] = tint.g * shade;
      colors[3*i+2] = tint.b * shade;
    }
    for (const g of geo.groups) {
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
        const tile = round ? FACE.library : plain && face !== FACE.brick && face !== FACE.trim ? FACE.plaster : face;
        const bays = Math.max(1, Math.round(span / (shed ? 5.5 : tile === FACE.hall ? 3.6 : 4.6)));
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
        const trim = landmark ? "#c6ad95" : shed ? roof : "#ece1c9";
        const depth = shed ? .24 : .19;
        extra.box(edge, top - .115, round ? span+.08 : span, .23, depth, depth/2, trim);
        if (shed) extra.box(edge, top - .26, span, .06, .41, .022, "#f5eddf");
        if (landmark || minH || span < 8 || face === FACE.glasshouse) continue;
        if (!front || front.span < span) front = edge;
      }
    }
    if (front && floorH >= 2.8) {
      const y = heightAt(front.x, front.z);
      if (y + 2.68 < top) {
        const w = Math.min(front.span * .65, shed ? 4.8 : 4.25);
        const h = Math.min(shed ? 4.2 : 3.07, floorH - .24, top - y - .24);
        extra.box(front, y + h / 2 - .09, w, h + .18, .42, .03, "#f9f5e8", shed ? FACE.shutter : FACE.entrance);
        extra.box(front, y + h, w + .75, .22, 1.56, .68, shed ? roof : "#536567");
        extra.box(front, y + h + .13, w + .78, .06, 1.6, .68, "#f1e6d3");
      }
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("wallType", new THREE.BufferAttribute(kinds, 2));
    geo.clearGroups();
  }
  return { paint, trim: extra.finish };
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
      if (!landmark) shader.uniforms.uFacades = tiles;
      shader.vertexShader = `
        varying vec3 wallPos;
        ${landmark ? "" : "attribute vec2 wallType; varying vec4 bay;"}
      ` + shader.vertexShader.replace("#include <begin_vertex>", `
        #include <begin_vertex>
        wallPos = (modelMatrix * vec4(position,1.)).xyz;
          ${landmark ? "" : "bay = vec4(uv,wallType);"}
      `);
      shader.fragmentShader = `
        varying vec3 wallPos;
        uniform vec2 uHourSnow;
        uniform vec3 uSunDir,uSunColor;
        uniform float uSun,uTime,uOvercast,uDusk;
        uniform sampler2D uCloud;
        ${landmark ? "" : "uniform highp sampler2DArray uFacades; varying vec4 bay;"}
      ` + shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        ${landmark ? `
          float glass = smoothstep(.018,.07,diffuseColor.b-diffuseColor.r);
          vec2 room = floor(wallPos.xz / 5.) + floor(wallPos.y / 3.5);
          float blind = 0.;
        ` : `
          vec4 paint = texture(uFacades,bay.xyz);
          float glass = paint.a;
          float pattern = floor((bay.w+.5)/32.);
          vec2 room = floor(bay.xy) + vec2(pattern * 2.1, bay.z);
          float panel = step(2.5,bay.z) * (1.-step(8.5,bay.z));
          float floors = bay.w - 32. * pattern;
          // 講義室ごとの日よけ。温室や玄関には付けない。
          float opening = fract(dot(room,vec2(.382,.732)));
          float fabric = (.26 - fract(bay.y)) + .31 * smoothstep(.48,.96,opening);
          float blind = smoothstep(.002,.016,fabric) * step(.33,opening)
                      * panel * (1. - step(5.5,bay.z)) * (1.-smoothstep(35.,95.,vFogDepth));
          float base = panel * smoothstep(floors - .145,floors - .13,bay.y);
          glass *= 1. - base;
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.94),glass) * paint.rgb;
          // 斜面で長く見える基礎。石の目地と、地際へ向かう穏やかな陰。
          vec2 joint = fract(vec2(bay.x*2.+.5*mod(floor(wallPos.y*1.75),2.),wallPos.y*1.75));
          float mortar = smoothstep(.035,.064,min(joint.y,joint.x*2.8));
          float foot = smoothstep(-.1,1.3,bay.y - floors);
          vec3 stone = vec3(.56,.514,.438) * (.84 + .16*mortar - .23*foot);
          diffuseColor.rgb = mix(diffuseColor.rgb,stone,base);
          diffuseColor.rgb *= 1. - panel * .23 * (1.-smoothstep(.0,.14,bay.y));
          float snowy = (1.-step(.5,bay.z)) + step(11.5,bay.z);
          vec3 frost = vec3(.90,.945,.98) * (.93+.07*paint.rgb);
          diffuseColor.rgb = mix(diffuseColor.rgb,frost,uHourSnow.y*snowy);
          glass *= 1. - uHourSnow.y*snowy;
        `}
      `).replace("#include <opaque_fragment>", `
        if (glass > .005) {
          float occupancy = fract(sin(dot(room,vec2(39.3,17.2))) * 864.3);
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
