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
const LUSH = [0.86, 0.95, 0.87], DRY = [1.09, 1.04, 0.82];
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
  g.fillStyle = "rgb(118,118,118)"; g.fillRect(0, 0, S, S);
  g.lineCap = "round";
  const stroke = (x, y, ang, len, w, v) => {
    const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
    g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = w;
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
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex; // データとして使うので色空間は付けない
}

// 地面の材質（MeshLambertMaterial）に、緑の所だけ色むらと足もとの草の模様を足す
// 低解像度の区画番号から実寸の畝を復元。植え付けと同じ起点と向きで溝を描く。
function rowMap(plots, toXZ, {x0,z0,x1,z1}) {
  const side = 1024, canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const g = canvas.getContext("2d");
  const rows = [new THREE.Vector3()];
  for (const f of plots) {
    if (f.kind !== "field" && f.kind !== "corn") continue;
    const pts = f.pts.map(p => toXZ(...p));
    const a = fieldFrame(pts);
    g.fillStyle = "rgb("+rows.length+",0,0)";
    g.beginPath();
    for (const [x,z] of pts) g.lineTo((x-x0)/(x1-x0)*side,(z-z0)/(z1-z0)*side);
    g.fill();
    rows.push(new THREE.Vector3(-a.sin,a.cos,a.sin*a.x0-a.cos*a.z0).divideScalar(spacing[f.kind]));
  }
  const rgba = g.getImageData(0,0,side,side).data;
  const ids = new Uint8Array(side*side);
  for (let i=0;i<ids.length;i++) if (rgba[i*4+3] > 200) ids[i] = Math.min(rows.length-1,rgba[i*4]);
  const map = new THREE.DataTexture(ids,side,side,THREE.RedFormat);
  map.needsUpdate = true;
  return { map, rows };
}

export function enhanceGround(material, anisotropy, winter, plots, toXZ, terrain) {
  const detail = grassDetailTexture(anisotropy);
  const snow = { value: winter };
  const { map, rows } = rowMap(plots, toXZ, terrain);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPlotMap = { value: map };
    shader.uniforms.uRows = { value: rows };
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
        uniform sampler2D uPlotMap;
        uniform vec3 uRows[${rows.length}];
        ${GLSL}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      {
        // 緑の所（芝・草地・牧草地）だけ。道・土・雪・建物の下は変えない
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
          float d3 = texture2D(uGrassDetail, (mat2(0.6, 0.8, -0.8, 0.6) * xz) / 6.5 + 0.21).r;
          c *= 1.0 + (d3 - 0.47) * 0.9 * far * green;
          diffuseColor.rgb = c;
        } else if (c.r > c.g * 1.22 && c.g > c.b * 1.28) {
          vec2 p = vGWorld.xz;
          float grit = gNoise(p * 11.) - .5;
          float soil = gNoise(p * 1.38) - .5;
          int plot = int(texture2D(uPlotMap,vec2(vMapUv.x,1.-vMapUv.y)).r*255.+.5);
          if (plot > 0) {
            float row = dot(uRows[plot],vec3(p,1.)) + grit*.043 + soil*.067;
            float phase = 6.2831853 * row;
            float root = pow(.5+.5*cos(phase), 5.);
            float ridge = .19*sin(phase) - .08*cos(phase) - .29*root;
            float fine = 1. - smoothstep(.03,.17,length(fwidth(p)));
            diffuseColor.rgb *= 1. + soil*.24 + grit*.47*fine + ridge*(1.-smoothstep(.2,.85,length(fwidth(p))));
          }
        }
      }`);
  };
  material.customProgramCacheKey = () => "groundPatch6";
  return snow;
}
