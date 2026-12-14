// 地面の芝・草地の見た目: 緑一色に見えないよう、場所で変わる色むらと、足もとの細かな草の模様を足す。
// 色むら（数十 m と十数 m の 2 段）は、地面のシェーダーと、足もとの草の束（vegetation.js）の両方で同じ式で計算し、
// 草の束の色が地面から浮かないようにする。そのため、乱数は整数のハッシュ（GPU でも JS でも同じ値になる）で作る。
import * as THREE from "three";
import { fieldFrame, spacing } from "./field-layout.js";

// 正の範囲で計算する（負の数を符号なし整数にする変換の違いを避ける）
const OFFSET = 20000;
const PATCH_BIG = 38, PATCH_MID = 11; // 色むらの大きさ (m)

// ---- JS 側（GLSL と同じ式） ----
function hash2(ix, iz) {
  let h = (Math.imul(ix >>> 0, 1664525) ^ ((Math.imul(iz >>> 0, 1013904223) + 0x9e3779b9) >>> 0)) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967295;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uz;
}
// 0〜1。小さいほど濃く青々と、大きいほど乾いて黄みがかる
export function patchAt(x, z) {
  const px = x + OFFSET, pz = z + OFFSET;
  return 0.65 * vnoise(px / PATCH_BIG, pz / PATCH_BIG) + 0.35 * vnoise(px / PATCH_MID + 17.3, pz / PATCH_MID + 5.1);
}
// 色むらの色の倍率（rgb は 0〜1 の線形の色。その場で書きかえる）
const LUSH = [0.67, 0.86, 1.1], DRY = [1.19, 1.10, 0.84];
export function tintPatch(rgb, x, z, strength = 1) {
  const n = patchAt(x, z);
  let t = Math.min(1, Math.max(0, (n - 0.25) / 0.55));
  t = t * t * (3 - 2 * t);
  for (let k = 0; k < 3; k++) rgb[k] *= 1 + ((LUSH[k] + (DRY[k] - LUSH[k]) * t) - 1) * strength;
  return rgb;
}

// 草地（芝・草・落ち葉の積もる林の床）らしい色か（0〜1）。線形の色を平方根でおおよその見た目の明るさに戻し、
// 緑が青よりはっきり強く、赤とほぼ同じかそれ以上なら草地とみなす（秋のオリーブ色の芝も入れる）。
// 道（灰色）・土（薄茶）・雪は外れる。秋の畑・デントコーン畑（黄土色、緑/赤 0.82〜0.85）も外し、
// 秋の荒れ地の草（0.88）は入れる。GLSL の gGrassMask と同じ式
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function grassMask(r, g, b) {
  const sr = Math.sqrt(r), sg = Math.sqrt(g), sb = Math.sqrt(b);
  return sstep(1.35, 1.6, sg / Math.max(sb, 0.02)) * sstep(0.85, 0.875, sg / Math.max(sr, 0.02));
}

// ---- GLSL 側 ----
const GLSL = /* glsl */ `
float gHash(ivec2 p) {
  uint h = (uint(p.x) * 1664525u) ^ (uint(p.y) * 1013904223u + 0x9e3779b9u);
  h ^= h >> 16u; h *= 0x7feb352du; h ^= h >> 15u; h *= 0x846ca68bu; h ^= h >> 16u;
  return float(h) / 4294967295.0;
}
float gNoise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  vec2 u = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  float a = gHash(c), b = gHash(c + ivec2(1, 0)), cc = gHash(c + ivec2(0, 1)), d = gHash(c + ivec2(1, 1));
  return mix(mix(a, b, u.x), mix(cc, d, u.x), u.y);
}
float gGrassMask(vec3 c) {
  vec3 s = sqrt(max(c, vec3(0.0)));
  return smoothstep(1.35, 1.6, s.g / max(s.b, 0.02)) * smoothstep(0.85, 0.875, s.g / max(s.r, 0.02));
}
float gPatch(vec2 xz) {
  vec2 p = xz + ${OFFSET.toFixed(1)};
  return 0.65 * gNoise(p / ${PATCH_BIG.toFixed(1)}) + 0.35 * gNoise(p / ${PATCH_MID.toFixed(1)} + vec2(17.3, 5.1));
}
`;

// 上から見た芝の葉の明暗（512px で 1.6m。0.5 が「そのまま」、明るいほど葉先、暗いほど葉の間の影）
// 端をはみ出す葉は反対側にも描いて、継ぎ目なく繰り返せるようにする
function grassDetailTexture(anisotropy) {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  let seed = 7919;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  g.fillStyle = "rgb(118,0,0)"; g.fillRect(0, 0, S, S);
  g.lineCap = "round";
  const stroke = (x, y, ang, len, w, v) => {
    const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
    g.strokeStyle = typeof v === "string" ? v : `rgb(${v},0,0)`; g.lineWidth = w;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const x0 = x + ox, y0 = y + oy;
      if (Math.max(x0, x0 + dx) < -4 || Math.min(x0, x0 + dx) > S + 4 || Math.max(y0, y0 + dy) < -4 || Math.min(y0, y0 + dy) > S + 4) continue;
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + dx * 0.5 + dy * 0.15, y0 + dy * 0.5 - dx * 0.15, x0 + dx, y0 + dy); g.stroke();
    }
  };
  // 株のかたまり: 中心から放射状に葉が伸びる（株のまわりは少し暗い）
  for (let i = 0; i < 260; i++) {
    const cx = rand() * S, cy = rand() * S, n = 6 + Math.floor(rand() * 8), base = rand() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
      const a = base + (k / n) * Math.PI * 2 + (rand() - 0.5) * 0.6;
      stroke(cx, cy, a, 10 + rand() * 22, 3 + rand() * 2.5, Math.round(70 + rand() * 30));
    }
  }
  // 1 枚ずつの葉（明るい葉先が上に重なる）
  for (let i = 0; i < 5200; i++) {
    const v = rand() < 0.55 ? Math.round(150 + rand() * 75) : Math.round(80 + rand() * 40);
    stroke(rand() * S, rand() * S, rand() * Math.PI * 2, 6 + rand() * 16, 1.6 + rand() * 2.2, v);
  }
  // 緑には葉先の光、青には根元の影を重ねる。軽い画質でも草束の向きが見えるようにする。
  g.globalCompositeOperation = "lighter";
  for (let i=0; i<260; i++) {
    const x = rand()*S, y = rand()*S, heading = rand()*6.28;
    const len = 8 + rand()*20;
    for (let j=-2; j<=2; j++) {
      const a = heading + j*.52 + rand()*.2, size = len*(.5+rand()*.66);
      stroke(x,y,a,size*.64,4.8,"#000045");
      stroke(x+Math.cos(a)*size*.48,y+Math.sin(a)*size*.48,a,size*.54,2.5,"#00a400");
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex; // データとして使うので色空間は付けない
}

// 地面の材質（MeshLambertMaterial）に、緑の所だけ色むらと足もとの草の模様を足す
// 低負荷設定と上空で使う畝。赤は葉の明るさ、緑は葉の形、青は地面に落ちる影、透明度は土と刈り株。
// 根を中心に同じ向きの畝をたどり、遠くで細かい葉がちらつかないよう縮小版も作る。
function seedlingTexture(anisotropy) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0,0,c.width,c.height);
  let seed = 723;
  const rnd = () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed/4294967296;
  };
  for (let row = 0; row < 2; row++) for (let j = 0; j < 9; j++) {
    const x = (j + .42 + .12*rnd()) * c.width/9, y = (row + .46 + .08*rnd()) * c.height/2;
    const turn = rnd()*Math.PI, size = .89 + rnd()*.29;
    for (const offset of [-512,0,512]) {
      if (x+offset < -50 || x+offset > c.width+50) continue;
      g.save();
      g.translate(x+offset,y);
      g.scale(size,size);
      g.fillStyle = "#0000ac";
      g.beginPath(); g.ellipse(3,5,33,32,0,0,Math.PI*2); g.fill();
      g.rotate(turn);
      for (let i = 0; i < 10; i++) {
        const r = 40 - i * 2.83;
        g.rotate(2.4);
        g.fillStyle = "rgb("+(85 + 14*i)+",255,0)";
        g.beginPath(); g.moveTo(0,0);
        g.bezierCurveTo(-.36*r,-.63*r,-.38*r,-.93*r,0,-r);
        g.bezierCurveTo(.37*r,-.88*r,.33*r,-.46*r,0,0);
        g.fill();
        g.strokeStyle = "#e1ff00"; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(0,0); g.lineTo(0,-r*.89); g.stroke();
      }
      g.restore();
    }
  }
  // 土の小さな塊と、収穫後に畝に残る茎。絵の端で途切れないよう反対側に続きを描く。
  const rgba = g.getImageData(0,0,c.width,c.height).data;
  const mark = (x,y,v) => { rgba[(((y & 255)*512 + (x & 511))*4) + 3] = v; };
  for (let i=3; i<rgba.length; i+=4) rgba[i] = 128 + 37*(rnd()-.5);
  for (let i=0; i<1650; i++) {
    const x = Math.floor(rnd()*512), y = Math.floor(rnd()*256);
    const size = 1+Math.floor(rnd()*3);
    for (let k=0; k<size; k++) {
      mark(x+k,y,164);
      mark(x+k,y+1,64);
    }
  }
  for (let i=0; i<230; i++) {
    const x = Math.floor(rnd()*512), y = (i%2)*128+64 + Math.floor((rnd()-.5)*(i%5 ? 47 : 128));
    const a = rnd()*Math.PI, n = 4 + 11*rnd();
    for (let k=0; k<n; k++) {
      const u = x+Math.round(k*Math.cos(a)), v = y+Math.round(k*Math.sin(a));
      mark(u+1,v+1,44);
      mark(u,v,238);
      mark(u+1,v,217);
    }
  }
  const tex = new THREE.DataTexture(new Uint8Array(rgba.buffer), c.width, c.height);
  tex.flipY = true;
  tex.generateMipmaps = true;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

// 低解像度の区画番号から実寸の畝を復元。植え付けと同じ起点と向きで溝を描く。
function rowMap(plots, toXZ, {x0,z0,x1,z1}) {
  const side = 1024, canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const g = canvas.getContext("2d");
  const rows = [new THREE.Vector4()];
  for (const f of plots) {
    if (f.kind !== "field" && f.kind !== "corn") continue;
    const pts = f.pts.map(p => toXZ(...p));
    const a = fieldFrame(pts);
    g.fillStyle = "rgb("+rows.length+",0,0)";
    g.beginPath();
    for (const [x,z] of pts) g.lineTo((x-x0)/(x1-x0)*side,(z-z0)/(z1-z0)*side);
    g.fill();
    const gap = spacing[f.kind];
    rows.push(new THREE.Vector4(-a.sin/gap, a.cos/gap, (a.sin*a.x0-a.cos*a.z0)/gap, f.kind === "corn" ? 1 : 0));
  }
  const rgba = g.getImageData(0,0,side,side).data;
  const ids = new Uint8Array(side*side);
  for (let i=0;i<ids.length;i++) if (rgba[i*4+3] > 200) ids[i] = Math.min(rows.length-1,rgba[i*4]);
  const map = new THREE.DataTexture(ids,side,side,THREE.RedFormat);
  map.needsUpdate = true;
  return { map, rows };
}

export function enhanceGround(material, anisotropy, winter, plots, toXZ, terrain, crops) {
  const detail = grassDetailTexture(anisotropy), seedlings = seedlingTexture(anisotropy);
  const snow = { value: winter };
  const { map, rows } = rowMap(plots, toXZ, terrain);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPlotMap = { value: map };
    shader.uniforms.uPlants = { value: seedlings };
    shader.uniforms.uRows = { value: rows };
    shader.uniforms.uCrop = { value: crops };
    shader.uniforms.uSnowCover = snow;
    shader.uniforms.uGrassDetail = { value: detail };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGWorld;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vGWorld;
        uniform sampler2D uGrassDetail;
        uniform bool uSnowCover;
        uniform sampler2D uPlotMap, uPlants;
        uniform vec4 uRows[${rows.length}];
        uniform vec3 uCrop;
        ${GLSL}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      {
        // 積雪、草地、畝と農場の土を塗り分ける。道は別の帯で描く。
        vec3 c = diffuseColor.rgb;
        float green = gGrassMask(c);
        if (uSnowCover) {
          // 風下へ伸びる吹きだまり。日なたには白を残し、くぼみは淡い青に寄せる。
          vec2 wind = mat2(0.8, -0.6, 0.6, 0.8) * vGWorld.xz;
          float hollow = gNoise(wind / vec2(14., 6.));
          wind.y += hollow * 2.8;
          float drift = gNoise(wind / vec2(4.5, 0.82));
          float grain = gNoise(wind / vec2(.22,.085));
          float ripple = gNoise(wind / vec2(1.32,.21));
          float width = length(fwidth(wind));
          float small = (ripple - 0.5) * (1.0 - smoothstep(.06,.42,width))
                      + (grain - 0.5) * (1.0 - smoothstep(.02,.14,width));
          float shade = .17 * (hollow - .5) + .12 * (drift - .5) + .092 * small;
          diffuseColor.rgb = c * (vec3(.94,.97,1.) + shade * vec3(1.16, .94, .64));
        } else if (green > 0.0) {
          vec2 xz = vGWorld.xz;
          // 色むら（JS の tintPatch と同じ）
          float t = smoothstep(0.25, 0.8, gPatch(xz));
          vec3 tint = mix(vec3(${LUSH.join(", ")}), vec3(${DRY.join(", ")}), t);
          c *= mix(vec3(1.0), tint, green);
          // 足もとの草の模様: 葉の絵を、大きさと向きを変えて 2 枚重ねる（繰り返しを目立たせない）。
          // 遠くは絵の粗い版（ミップマップ）が平均の明るさになるので、ちらつかない。それでも遠くは弱める
          float dist = length(vGWorld - cameraPosition);
          float near = 1.0 - smoothstep(30.0, 160.0, dist);
          if (near > 0.0) {
            float d1 = texture2D(uGrassDetail, xz / 1.6).r;
            vec2 r2 = mat2(0.8, -0.6, 0.6, 0.8) * xz;
            float d2 = texture2D(uGrassDetail, r2 / 1.1 + 0.37).r;
            float shade = (d1 + d2) - 0.93; // 0 付近が「そのまま」
            // 明るい葉先は少し黄緑に、暗い葉の間は深い緑に
            vec3 lit = shade > 0.0 ? 1.0 + shade * vec3(0.85, 0.75, 0.30) : 1.0 + shade * vec3(1.0, 0.8, 1.05);
            c *= mix(vec3(1.0), lit, near * green);
          }
          // 少し離れた所や上から見たとき: 葉の模様が消えるので、株のかたまり（約1〜3m）の濃淡を重ねて
          // のっぺりした一色に見えないようにする。1画素より細かくなる大きさは、ちらつくので弱める
          float far = 1.0 - near * 0.7;
          float aa1 = 1.0 - smoothstep(0.25, 0.6, length(fwidth(xz)) / 0.8);
          float aa2 = 1.0 - smoothstep(0.25, 0.6, length(fwidth(xz)) / 2.6);
          float clump = (gNoise(xz / 0.8 + 11.0) - 0.5) * aa1 * 0.55 + (gNoise(xz / 2.6 - 7.0) - 0.5) * aa2;
          c *= 1.0 + clump * 0.3 * far * green * vec3(1.0, 0.92, 1.1);
          // 遠くでは細かい葉の模様が平均されて消えるので、同じ絵を大きく（6.5m ごと）敷いて草の粒を残す
          vec3 d3 = texture2D(uGrassDetail, (mat2(0.6, 0.8, -0.8, 0.6) * xz) / 6.5 + 0.21).rgb;
          c *= 1.0 + (d3.r - 0.47) * 0.9 * far * green;
          c *= 1. + (vec3(.58,.38,.13)*d3.g - vec3(.64,.54,.37)*d3.b)*uCrop.z*green*near;
          diffuseColor.rgb = c;
        } else if (c.r > c.g * 1.14 && c.g > c.b * 1.25) {
          vec2 p = vGWorld.xz;
          float grit = gNoise(p * 11.) - .5;
          float soil = gNoise(p * 1.38) - .5;
          int plot = int(texture2D(uPlotMap,vec2(vMapUv.x,1.-vMapUv.y)).r*255.+.5);
          if (plot > 0) {
            vec4 plotRow = uRows[plot];
            float row = dot(plotRow.xyz,vec3(p,1.)) + grit*.043 + soil*.067;
            float phase = 6.2831853 * row;
            float root = pow(.5+.5*cos(phase), 5.);
            float ridge = .19*sin(phase) - .08*cos(phase) - .29*root;
            float fine = 1. - smoothstep(.03,.17,length(fwidth(p)));
            float along = dot(p,vec2(plotRow.y,-plotRow.x));
            vec2 coord = vec2(along*.25, row*.5 + .25);
            vec4 cropArt = texture2D(uPlants,coord);
            float detail = cropArt.a - .5;
            float earth = gNoise(p/17.) - .5;
            float tilled = gNoise(vec2(along*.11,row*.29) + earth*.4) - .5;
            diffuseColor.rgb *= 1. + earth*.26 + tilled*.17 + soil*.19 + grit*.38*fine
                             + ridge*(1.-smoothstep(.2,.85,length(fwidth(p)))) + min(.15,detail)*.77;
            if (uCrop.x == 0. && plotRow.w == 0.) {
              float stalk = max(0.,detail-.046)*smoothstep(.07,.69,.49+soil*.4+tilled*.42);
              diffuseColor.rgb += vec3(.89,.56,.18)*stalk;
            }
            // 遠くや上空、立体の草を省いた設定でも、地面に同じ畝の葉と間の土を残す。
            // 春の畑には若い苗、秋の畑には収穫跡。トウモロコシだけは秋に黄金色になる。
            float growth = mix(uCrop.x,uCrop.y,plotRow.w);
            float flatView = max(uCrop.z,smoothstep(18.,48.,cameraPosition.y-vGWorld.y));
            float amount = max(flatView,smoothstep(52.,126.,length(vGWorld-cameraPosition)));
            float wave = cos(phase);
            float fade = smoothstep(.09,.5,fwidth(row));
            float sprout = smoothstep(.46,.92,abs(growth));
            float leaf = smoothstep(-.56,.73,wave+soil*.48+grit*.3 - (1.-sprout)*.71);
            leaf = mix(leaf,.24 + .23*sprout,fade);
            vec3 plant = growth < 0. ? vec3(.41,.285,.071) : vec3(.088,.227,.063);
            plant *= 1. + .36*soil + .65*grit*fine + .16*wave*(1.-fade);
            float nearCrop = flatView * (1.-smoothstep(.08,.32,fwidth(row))) * step(.01,abs(growth));
            if (nearCrop > .001) {
              vec3 seedling = cropArt.rgb;
              float size = length(vec2((fract(along*2.25)-.5)/2.25,fract(row+.5)-.5));
              seedling *= mix(1.-smoothstep(.092,.142,size),1.,sprout);
              leaf = mix(leaf,seedling.g,nearCrop);
              plant *= mix(1.,.20 + 1.61*seedling.r,nearCrop);
              diffuseColor.rgb *= 1. - nearCrop*seedling.b*.49;
            }
            diffuseColor.rgb = mix(diffuseColor.rgb,plant, leaf * amount * min(1.,abs(growth)*1.8));
          } else {
            // 牛舎の前庭。踏み固められた面と粒の残る面を連ね、遠くの砂利はぼかす。
            float gravel = gNoise(p*.21 + soil*.18);
            float clear = 1. - smoothstep(.025,.18,length(fwidth(p)));
            float pebble = smoothstep(.20,.43,grit) - .6*(1.-smoothstep(-.43,-.18,grit));
            float level = (gravel-.58)*.16 + soil*.105 + clear*(grit*.175+pebble*.11);
            diffuseColor.rgb *= vec3(.965,.934,.91) + level*vec3(1.,1.02,1.12);
          }
        }
      }`);
  };
  material.customProgramCacheKey = () => "groundPatch8";
  return snow;
}
