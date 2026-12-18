// 動物と人のアバターの3Dモデル。多くは単純な形を組み合わせて作る（牛は利用者が作ったモデルを読み込む）。
// どちらも足元が原点、正面が -Z 方向。rotation.y = θ のとき正面は (-sinθ, 0, -cosθ) を向く。
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { finishClothes, sunHat, daypack, guideCape } from "./field-clothes.js";
import { trousers, rainBoots, sneakers, shirt, sleeve, stitchParts } from "./tailoring.js";
import { lambert, box, rng } from "./parts.js";
export * from "./animals.js";
import { poseStride, poseCycling } from "./stride.js";
import { sharedPart } from "./model-resources.js";
import { rigPerson, applyGesture, gestureDone, faceTexture } from "./gestures.js";
import { EXTRA_OUTFITS, EXTRA_HATS, EXTRA_HAIR, EXTRA_ACCESSORIES, addCollectionOutfit, addAinuHeadband, addAinuAccessory } from "./wardrobe-models.js";

// 色を少し明るく（f > 0）・暗く（f < 0）する
const shade = (hex, f) => { const c = new THREE.Color(hex); return f >= 0 ? c.lerp(new THREE.Color("#ffffff"), f) : c.multiplyScalar(1 + f); };

// 人アバター用のやわらかな絵本調トーン（形は丸く滑らかなまま、彩度だけ少し落ち着かせて景色になじませる）
const softMatCache = new WeakMap();
function softenPersonLook(root) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.keepColor) return;
    const m = o.material;
    if (m?.isMeshLambertMaterial) {
      if (!softMatCache.has(m)) {
        const c = m.clone();
        c.flatShading = false;
        const hsl = {}; c.color.getHSL(hsl);
        c.color.setHSL(hsl.h, hsl.s * 0.80, Math.min(0.96, hsl.l * 0.95 + 0.03));
        softMatCache.set(m, c);
      }
      o.material = softMatCache.get(m);
    }
  });
}
// 網の袋: 枠の形 outline（XY 平面の閉じた点の列）をそのまま口にして、後ろ（+z）へ深さ depth だけ伸ばす。
// 途中で少しふくらませてから丸くすぼめ、先は重さで少し下に垂らす。center はすぼめる先の中心
function pouchGeometry(outline, depth, center = [0, 0], rings = 10, sagSign = -1) {
  const pos = [], idx = [], n = outline.length;
  for (let k = 0; k <= rings; k++) {
    const t = k / rings;
    const sc = Math.sqrt(Math.max(0, 1 - t * t)) * (1 + 0.18 * Math.sin(Math.PI * t)); // 口の大きさ → ふくらむ → 丸くすぼむ
    const sag = sagSign * 0.35 * depth * t * t;                                          // 先が下に垂れる（枠を逆さにしたときは sagSign を +1 に）
    for (const [x, y] of outline) pos.push(center[0] + (x - center[0]) * sc, center[1] + (y - center[1]) * sc + sag, depth * t);
  }
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) {
    const a = k * n + i, b = k * n + ((i + 1) % n), c = a + n, d = b + n;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// パイル生地の質感と両端の織りラインを描いた白いタオル用テクスチャ（V=0とV=1の両端に織りライン）
let towelTexCache = null;
function towelTexture() {
  if (towelTexCache) return towelTexCache;
  const c = document.createElement("canvas");
  c.width = 128; c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#f4f2ec";
  g.fillRect(0, 0, 128, 512);
  // パイル（綿の輪っか）の細かな凹凸感
  const r = rng(888);
  for (let y = 0; y < 512; y += 3) {
    for (let x = 0; x < 128; x += 3) {
      const v = Math.round(224 + r() * 28);
      g.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
      g.fillRect(x, y, 2, 2);
    }
  }
  // 両端（左右の胸前に垂れる先）の織りボーダーライン
  for (const [y1, y2] of [[32, 46], [472, 460]]) {
    g.fillStyle = "rgba(176, 182, 174, 0.58)";
    g.fillRect(0, y1, 128, 9);
    g.fillRect(0, y2, 128, 5);
  }
  towelTexCache = sharedPart(new THREE.CanvasTexture(c));
  towelTexCache.colorSpace = THREE.SRGBColorSpace;
  return towelTexCache;
}

// 1枚布の肩掛けタオル（左胸の下端 → 左肩で折れ曲がり → 首の後ろ → 右肩で折れ曲がり → 右胸の下端）
// 1本の滑らかな3D曲線に沿って丸みのある長方形断面を連続押し出しするため、継ぎ目・切れ目が一切ない
let towelGeoCache = null;
function towelRibbonGeo() {
  if (towelGeoCache) return towelGeoCache;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.122, 1.225, -0.145), // 左胸の下端
    new THREE.Vector3(-0.124, 1.355, -0.146), // 左胸の中ほど
    new THREE.Vector3(-0.126, 1.452, -0.118), // 左鎖骨（折れ曲がり始め）
    new THREE.Vector3(-0.120, 1.498, -0.020), // 左肩の上
    new THREE.Vector3(-0.072, 1.498, 0.072),  // 首の左後ろ
    new THREE.Vector3(0.000, 1.494, 0.098),   // 首の真後ろ
    new THREE.Vector3(0.072, 1.498, 0.072),   // 首の右後ろ
    new THREE.Vector3(0.120, 1.498, -0.020),  // 右肩の上
    new THREE.Vector3(0.126, 1.452, -0.118),  // 右鎖骨（折れ曲がり始め）
    new THREE.Vector3(0.124, 1.355, -0.146),  // 右胸の中ほど
    new THREE.Vector3(0.122, 1.225, -0.145),  // 右胸の下端
  ], false, "centripetal");

  const STEPS = 56, SEGS = 12;
  const positions = [], uvs = [], indices = [];
  const tmpT = new THREE.Vector3(), tmpN = new THREE.Vector3(), tmpB = new THREE.Vector3();
  const frontOut = new THREE.Vector3(), backOut = new THREE.Vector3();

  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const p = curve.getPoint(t);
    curve.getTangent(t, tmpT).normalize();
    // 断面の「厚み方向(out)」を胸前(-Z)→肩上(+Y)→首後ろ(+Y,+Z)へ滑らかに補間して、ねじれや折れ段差をゼロにする
    const wRaw = Math.max(0, Math.min(1, (-0.015 - p.z) / 0.125));
    const wFront = wRaw * wRaw * (3 - 2 * wRaw);
    frontOut.set(p.x * 0.25, 0.06, -1).normalize();
    backOut.set(p.x * 0.65, 1.0, Math.max(0.05, p.z * 1.25 + 0.15)).normalize();
    tmpN.lerpVectors(backOut, frontOut, wFront).normalize();
    // 接線と直交化
    tmpB.crossVectors(tmpT, tmpN).normalize(); // 布の幅方向
    tmpN.crossVectors(tmpB, tmpT).normalize(); // 布の厚み方向

    // 首の後ろは少しキュッとまとまり、胸の前に垂れる端はふわっと幅広に
    const neckFactor = Math.exp(-Math.pow((t - 0.5) / 0.22, 2));
    const halfW = 0.044 - 0.014 * neckFactor;
    const halfH = 0.013 + 0.004 * neckFactor;

    for (let j = 0; j <= SEGS; j++) {
      const a = (j / SEGS) * Math.PI * 2;
      // 角の丸い平たいスーパー楕円断面（布らしい柔らかな折れと厚み）
      const ca = Math.cos(a), sa = Math.sin(a);
      const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.55) * halfW;
      const sy = Math.sign(sa) * Math.pow(Math.abs(sa), 0.72) * halfH;
      positions.push(
        p.x + tmpB.x * sx + tmpN.x * sy,
        p.y + tmpB.y * sx + tmpN.y * sy,
        p.z + tmpB.z * sx + tmpN.z * sy,
      );
      uvs.push(j / SEGS, t);
    }
  }
  const stride = SEGS + 1;
  for (let i = 0; i < STEPS; i++) {
    for (let j = 0; j < SEGS; j++) {
      const a = i * stride + j, b = a + stride, c = b + 1, d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  // 両端を閉じる蓋（切れ端）
  for (const end of [0, STEPS]) {
    const p = curve.getPoint(end / STEPS);
    const centerIdx = positions.length / 3;
    positions.push(p.x, p.y, p.z);
    uvs.push(0.5, end / STEPS);
    const ringStart = end * stride;
    for (let j = 0; j < SEGS; j++) {
      if (end === 0) indices.push(centerIdx, ringStart + j, ringStart + j + 1);
      else indices.push(centerIdx, ringStart + j + 1, ringStart + j);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  towelGeoCache = sharedPart(geo);
  return geo;
}

// まんまるの球ではなく、頬がふっくらしてあごが少しすっきり締まる自然な卵型へ変形（頭と顔パッチで共有）
function sculptHeadGeo(geo) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const yn = y / 0.135; // -1(あご) 〜 +1(頭頂)
    if (yn < 0) {
      // あごに向かってやさしく細くなる（頬のふくらみを残しつつすっきり）
      const chin = Math.pow(-yn, 1.5);
      const sx = 1.0 + 0.03 * Math.sin(-yn * Math.PI) - 0.11 * chin;
      const sz = 1.0 - 0.07 * chin;
      x *= sx; z *= sz;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// 角丸の箱（ジオメトリを寸法ごとに共有し、56人の NPC でも軽く保つ）
const RBOX_CACHE = new Map();
function rbox(w, h, d, mat, x = 0, y = 0, z = 0, radius = 0.04, segs = 3) {
  const r = Math.min(radius, w * 0.48, h * 0.48, d * 0.48);
  const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}_${r.toFixed(3)}_${segs}`;
  let geo = RBOX_CACHE.get(key);
  if (!geo) {
    geo = new RoundedBoxGeometry(w, h, d, segs, r);
    RBOX_CACHE.set(key, sharedPart(geo));
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

// ---------------------------------------------------------------
// 人のアバター（身長 約1.7m）。服・帽子・小物・髪型・色を組み合わせて着替えられる
// ---------------------------------------------------------------
// 色の候補（自由に選ばせず、ここから選ぶ）。unlock: 野帳のバッジで使えるようになる色
export const CLOTH_COLORS = [
  { c: "#2d4f86", name: "紺" }, { c: "#f6f6f2", name: "白" }, { c: "#d9cba4", name: "ベージュ" }, { c: "#4a5563", name: "灰" },
  { c: "#3aa6a0", name: "青緑" }, { c: "#5d6b3a", name: "オリーブ" }, { c: "#b23a2e", name: "赤" }, { c: "#e07a3a", name: "オレンジ" },
  { c: "#e5739c", name: "ピンク" }, { c: "#2b2f36", name: "黒" }, { c: "#8b8f96", name: "明るい灰" }, { c: "#6b5a3e", name: "茶" },
  { c: "#3c7a4d", name: "緑" }, { c: "#1f9bd1", name: "空色" },
  { c: "#d4a017", name: "金", unlock: { track: "all", level: 3 } },
  { c: "#7a5cd6", name: "むらさき", unlock: { track: "variety", level: 3 } },
  { c: "#802d43", name: "深紅" },
];
export const SHOE_COLORS = [
  { c: "#2a2a2a", name: "黒" }, { c: "#f3f3f3", name: "白" }, { c: "#5a3a22", name: "茶" }, { c: "#2d4f86", name: "紺" },
  { c: "#3c7a4d", name: "緑" }, { c: "#b23a2e", name: "赤" },
];
export const HAIR_COLORS = [
  { c: "#1f1a17", name: "黒" }, { c: "#3a2a20", name: "こげ茶" }, { c: "#5a3a22", name: "茶" }, { c: "#8a6a3a", name: "明るい茶" },
  { c: "#c9b48a", name: "金" }, { c: "#8b8f96", name: "灰" },
];
export const SKIN_COLORS = [
  { c: "#f0c6a2", name: "1" }, { c: "#f6d7bd", name: "2" }, { c: "#e0b088", name: "3" }, { c: "#c68e62", name: "4" }, { c: "#8d5a3b", name: "5" },
];
// 服・帽子・小物・髪型。unlock: 野帳のバッジ（track は quests.js のバッジの id、level は段階 1〜5）
export const OUTFITS = [
  { id: "tshirt", name: "Tシャツ" },
  { id: "coverall", name: "つなぎ" },
  { id: "labcoat", name: "白衣" },
  { id: "apron", name: "白衣とエプロン" },
  { id: "fieldvest", name: "フィールドベスト" },
  { id: "safety", name: "安全ベスト" },
  { id: "scrubs", name: "スクラブ" },
  { id: "hoodie", name: "パーカー" },
  { id: "work", name: "作業服" },
  { id: "coat", name: "冬用のロングコート" },
  { id: "waders", name: "ウェーダー（胴長）", unlock: { track: "water", level: 2 } },
  { id: "cardigan", name: "カーディガン" },
  { id: "striped", name: "ボーダー長袖" },
  { id: "denim", name: "デニムジャケット" },
  { id: "layered", name: "シャツの重ね着" },
  { id: "fleece", name: "フリース" },
  { id: "quilted", name: "キルティングベスト" },
  { id: "windbreaker", name: "ウインドブレーカー" },
  { id: "holstein", name: "ホルスタイン" },
  { id: "carrot", name: "にんじん" },
  { id: "hero", name: "探検ヒーロー" },
  { id: "gothic", name: "ゴスロリ" },
  { id: "maid", name: "メイド服" },
  { id: "suit", name: "スーツ" },
  { id: "dress", name: "ドレス" },
  ...EXTRA_OUTFITS,
];
export const HATS = [
  { id: "none", name: "なし" },
  { id: "straw", name: "麦わら帽子" },
  { id: "bush", name: "つば広のハット" },
  { id: "cap", name: "キャップ" },
  { id: "hygiene", name: "衛生帽" },
  { id: "scrubcap", name: "スクラブキャップ" },
  { id: "knit", name: "ニット帽" },
  { id: "flower", name: "花かんむり", unlock: { track: "plant", level: 2 } },
  { id: "mushroom", name: "きのこの帽子", unlock: { track: "fungi", level: 2 } },
  { id: "feather", name: "羽根付きの帽子", unlock: { track: "bird", level: 3 } },
  { id: "chef", name: "シェフ帽" },
  { id: "shampoo", name: "シャンプーハット" },
  { id: "antlers", name: "鹿の角" },
  { id: "crown", name: "王冠" },
  { id: "frog", name: "カエル帽" },
  { id: "ufo", name: "UFO帽" },
  { id: "headdress", name: "メイドのヘッドドレス" },
  { id: "ribbon-red", name: "大きな後ろリボン（赤）" },
  { id: "ribbon-black", name: "大きな後ろリボン（黒）" },
  ...EXTRA_HATS,
];
export const ACCESSORIES = [
  { id: "none", name: "なし" },
  { id: "binoculars", name: "双眼鏡" },
  { id: "stethoscope", name: "聴診器" },
  { id: "backpack", name: "リュック" },
  { id: "drone", name: "ドローン" },
  { id: "notebook", name: "野帳（手に持つ）" },
  { id: "mask", name: "マスク" },
  { id: "bugnet", name: "虫とり網", unlock: { track: "insect", level: 1 } },
  { id: "dipnet", name: "タモ網", unlock: { track: "water", level: 1 } },
  { id: "camera", name: "望遠レンズのカメラ（斜めがけ）", unlock: { track: "bird", level: 2 } },
  { id: "glasses", name: "丸メガネ", legacy: true },
  { id: "bowtie", name: "蝶ネクタイ" },
  { id: "pouch", name: "ポシェット" },
  { id: "magnifier", name: "ルーペ" },
  { id: "spoon", name: "大きなスプーン" },
  ...EXTRA_ACCESSORIES,
];
export const HAIRSTYLES = [
  { id: "short", name: "短い" }, { id: "long", name: "長い" }, { id: "tied", name: "後ろで結ぶ" },
  { id: "old-headlamp", name: "ヘッドライト", legacy: true }, ...EXTRA_HAIR,
];
const HEADLAMPS = [{ id: "none", name: "なし" }, { id: "headlamp", name: "ヘッドライト" }];
const GLASSES = [
  { id: "none", name: "なし" }, { id: "round", name: "丸メガネ" }, { id: "square", name: "四角メガネ" },
  { id: "cat-eye", name: "猫目メガネ" }, { id: "sunglasses", name: "細身のサングラス" },
  { id: "monocle", name: "片眼鏡" }, { id: "heart", name: "ハート形サングラス" },
  { id: "classic-shades", name: "サングラス（定番）" },
];
const FRAME_COLORS = [
  { c: "#2b2f36", name: "黒" }, { c: "#774936", name: "茶" }, { c: "#aab3be", name: "銀" },
  { c: "#c89748", name: "金" }, { c: "#a63852", name: "赤" }, { c: "#416b97", name: "青" },
];
export const FOOTWEAR = [{ id: "shoes", name: "ふつうの靴" }, { id: "boots", name: "長靴" }, { id: "zori", name: "草履と足袋" }];

// 最初の10文字は従来どおり。続く2文字はヘッドライト、眼鏡の形と色（形の番号×色数＋色の番号）。
// 古い9〜10文字の保存データや、学類名だけの指定も読める。
const LOOK_KEYS = ["outfit", "hat", "acc", "hair", "top", "pants", "shoes", "hairC", "skin", "boots"];
const LOOK_LISTS = { outfit: OUTFITS, hat: HATS, acc: ACCESSORIES, hair: HAIRSTYLES, top: CLOTH_COLORS, pants: CLOTH_COLORS, shoes: SHOE_COLORS, hairC: HAIR_COLORS, skin: SKIN_COLORS, boots: FOOTWEAR };
export const LOOK_PARTS = { ...LOOK_LISTS, headlamp: HEADLAMPS, glasses: GLASSES, frame: FRAME_COLORS };
// 先頭の z を新形式の印にする。各部位の幅は固定し、服を足しても保存番号をずらさない。
const EXTENDED_FIELDS = [
  ["outfit", 7], ["hat", 6], ["acc", 6], ["hair", 4], ["top", 5], ["pants", 5], ["shoes", 4],
  ["hairC", 4], ["skin", 4], ["boots", 3], ["headlamp", 1], ["glasses", 3], ["frame", 3],
];
const ci = (list, c) => Math.max(0, list.findIndex((x) => x.c === c));
const oi = (list, id) => Math.max(0, list.findIndex((x) => x.id === id));

// 学類のおすすめ（スタート画面で選ぶ6つ）。swatch は選択ボタンの色
export const AVATAR_STYLES = {
  junkan: { name: "循環農学類", group: "農食環境学群", outfit: "つなぎ・長靴・麦わら帽子", swatch: "#3c7a4d",
    look: { outfit: oi(OUTFITS, "coverall"), hat: oi(HATS, "straw"), acc: 0, hair: 0, top: 0, pants: 0, shoes: 1, hairC: 1, skin: 0, boots: 1 } },
  shoku: { name: "食と健康学類", group: "農食環境学群", outfit: "白衣・衛生帽・エプロン", swatch: "#e07a3a",
    look: { outfit: oi(OUTFITS, "apron"), hat: oi(HATS, "hygiene"), acc: oi(ACCESSORIES, "mask"), hair: 0, top: 1, pants: 10, shoes: 0, hairC: 1, skin: 0 } },
  kankyo: { name: "環境共生学類", group: "農食環境学群", outfit: "フィールドベスト・双眼鏡・リュック", swatch: "#6f8f3a",
    look: { outfit: oi(OUTFITS, "fieldvest"), hat: oi(HATS, "bush"), acc: oi(ACCESSORIES, "binoculars"), hair: 0, top: 2, pants: 11, shoes: 2, hairC: 2, skin: 0 } },
  joho: { name: "農環境情報学類", group: "農食環境学群", outfit: "安全ベスト・ドローンと送信機", swatch: "#1f9bd1",
    look: { outfit: oi(OUTFITS, "safety"), hat: oi(HATS, "cap"), acc: oi(ACCESSORIES, "drone"), hair: 0, top: 3, pants: 0, shoes: 1, hairC: 0, skin: 0 } },
  jui: { name: "獣医学類", group: "獣医学群", outfit: "白衣・聴診器", swatch: "#2d6a9f",
    look: { outfit: oi(OUTFITS, "labcoat"), hat: 0, acc: oi(ACCESSORIES, "stethoscope"), hair: 0, top: 1, pants: 0, shoes: 0, hairC: 0, skin: 0 } },
  kango: { name: "獣医保健看護学類", group: "獣医学群", outfit: "スクラブ・スクラブキャップ", swatch: "#e5739c",
    look: { outfit: oi(OUTFITS, "scrubs"), hat: oi(HATS, "scrubcap"), acc: oi(ACCESSORIES, "stethoscope"), hair: 0, top: 4, pants: 4, shoes: 1, hairC: 1, skin: 0 } },
};
const STYLE_IDS = Object.keys(AVATAR_STYLES);
const B36 = "0123456789abcdefghijklmnopqrstuvwxyz";
// 文字列 → { base, look }。おかしな値は、その学類のおすすめで補う
export function decodeLook(style) {
  const [b, code] = String(style || "").split("~");
  const base = STYLE_IDS.includes(b) ? b : "junkan";
  const look = { ...AVATAR_STYLES[base].look, headlamp: 0, glasses: 0, frame: 0 };
  if (code && /^z[0-9a-z]{11}$/.test(code)) {
    let packed = 0n;
    for (const char of code.slice(1)) packed = packed * 36n + BigInt(B36.indexOf(char));
    for (const [key, width] of EXTENDED_FIELDS) {
      const bits = BigInt(width);
      const index = Number(packed & ((1n << bits) - 1n));
      if (index < LOOK_PARTS[key].length && !LOOK_PARTS[key][index].legacy) look[key] = index;
      packed >>= bits;
    }
    return { base, look };
  }
  if (code && /^[0-9a-z]{9,12}$/.test(code)) {
    LOOK_KEYS.forEach((k, i) => {
      if (i >= code.length) return;
      const n = B36.indexOf(code[i]);
      if (n >= 0 && n < LOOK_LISTS[k].length && (k === "acc" || !LOOK_LISTS[k][n].legacy)) look[k] = n;
    });
    look.headlamp = code[10] === "1" || code[3] === "3" ? 1 : 0;
    if (code[3] === "3") look.hair = 0;
    const frameCode = B36.indexOf(code[11] ?? "");
    if (frameCode >= 0 && frameCode < GLASSES.length * FRAME_COLORS.length) {
      look.glasses = Math.floor(frameCode / FRAME_COLORS.length);
      look.frame = frameCode % FRAME_COLORS.length;
    }
    if (ACCESSORIES[look.acc].legacy) {
      look.acc = 0;
      if (!look.glasses) look.glasses = 1;
    }
  }
  return { base, look };
}
export function encodeLook(base, look) {
  const style = STYLE_IDS.includes(base) ? base : "junkan";
  const packed = (look.glasses || 0) * FRAME_COLORS.length + (look.frame || 0);
  if ((look.outfit || 0) >= 35 || packed >= 36) {
    let code = 0n, shift = 0n;
    for (const [key, width] of EXTENDED_FIELDS) {
      code |= BigInt(look[key] || 0) << shift;
      shift += BigInt(width);
    }
    return `${style}~z${code.toString(36).padStart(11, "0")}`;
  }
  const extra = look.headlamp || packed ? `${look.headlamp ? "1" : "0"}${B36[packed]}` : "";
  return `${style}~${LOOK_KEYS.map((k) => B36[look[k] || 0]).join("")}${extra}`;
}

// 季節の服装（NPC 用）: 見た目の記号の、服と帽子だけを季節に合わせて差しかえる（色・小物・髪はそのまま）。
// k で、同じ季節の中の服を人ごとに散らす
const SEASON_WEAR = {
  spring: { outfit: ["hoodie", "striped", "layered", "windbreaker", "cardigan", "sailor", "retro", "picnic", "tennis", "trench", "hanbok", "ao-dai", "kilt", "cafe", "shepherd", "denim"] },
  summer: { outfit: ["tshirt", "yukata", "jinbei", "happi", "sari", "qipao", "flamenco", "tennis", "picnic", "sailor", "retro", "samue", "ao-dai"], hat: ["cap", "straw", "none", "bush"] },
  autumn: { outfit: ["cardigan", "denim", "layered", "fleece", "windbreaker", "trench", "mountain", "poncho", "ranger", "haori", "hakama", "ainu-ruunpe", "ainu-chijiri", "shepherd", "kilt"] },
  winter: { outfit: ["coat", "duffle", "fleece", "quilted", "mountain", "poncho", "furisode", "ainu-attus", "ranger"], hat: ["knit", "rabbit-knit", "knit", "none"] },
};
// 服に合う帽子（季節の帽子より優先する）
const OUTFIT_HAT = { "ainu-attus": "ainu-matanpusi", "ainu-ruunpe": "ainu-matanpusi", "ainu-chijiri": "ainu-matanpusi", furisode: "none", hakama: "none", haori: "none", yukata: "none", qipao: "none", hanbok: "none", sari: "none", "ao-dai": "none", flamenco: "none" };
export function seasonalStyle(style, season, k = 0) {
  const w = SEASON_WEAR[season];
  if (!w) return style;
  const { base, look } = decodeLook(style);
  const id = w.outfit[k % w.outfit.length];
  const o = OUTFITS.findIndex((x) => x.id === id);
  if (o >= 0) look.outfit = o;
  const hatId = OUTFIT_HAT[id] ?? (w.hat ? w.hat[Math.floor(k / 7) % w.hat.length] : null);
  if (hatId) { const h = HATS.findIndex((x) => x.id === hatId); if (h >= 0) look.hat = h; }
  else if (["knit", "straw", "rabbit-knit"].includes(HATS[look.hat]?.id)) look.hat = 0; // 春・秋は、季節はずれの帽子を外す
  return encodeLook(base, look);
}

function addCasualOutfit(person, arms, outfit, top, color, white, dark) {
  const front = (w, h, material, x, y, z = -0.14) => box(w, h, 0.021, material, x, y, z);
  switch (outfit) {
    case "cardigan": {
      const knit = lambert(shade(color, -0.14));
      person.add(front(0.13, 0.19, white, 0, 1.386), front(0.04, 0.43, knit, 0, 1.14));
      for (let i = 0; i < 4; i++) person.add(front(0.022, 0.022, white, 0, 1.27 - i * 0.09, -0.154));
      for (const arm of arms) arm.add(box(0.135, 0.06, 0.145, knit, 0, -0.53, 0));
      break;
    }
    case "striped":
      for (let i = 0; i < 4; i++) {
        person.add(box(0.447, 0.041, 0.256, white, 0, 1.34 - i * 0.115, 0));
        for (const arm of arms) arm.add(box(0.126, 0.041, 0.136, white, 0, -0.12 - i * 0.115, 0));
      }
      break;
    case "denim": {
      const seam = lambert(shade(color, 0.22));
      person.add(front(0.02, 0.53, seam, 0, 1.15), box(0.46, 0.042, 0.27, seam, 0, 0.88, 0));
      for (const side of [-1, 1]) {
        person.add(front(0.105, 0.075, seam, side * 0.122, 1.29), front(0.018, 0.018, white, side * 0.122, 1.29, -0.155));
        const collar = front(0.065, 0.115, seam, side * 0.065, 1.433);
        collar.rotation.z = -side * 0.55;
        person.add(collar);
      }
      break;
    }
    case "layered":
      person.add(front(0.17, 0.57, white, 0, 1.18), box(0.34, 0.05, 0.261, white, 0, 0.86, 0));
      for (const side of [-1, 1]) {
        const collar = front(0.09, 0.13, top, side * 0.06, 1.42, -0.159);
        collar.rotation.z = side * 0.45;
        person.add(collar);
      }
      person.add(front(0.062, 0.038, dark, 0, 1.376, -0.17));
      break;
    case "fleece":
      person.add(box(0.29, 0.075, 0.21, top, 0, 1.489, 0), front(0.017, 0.34, dark, 0, 1.3),
        front(0.1, 0.078, dark, 0.13, 1.28), front(0.02, 0.044, white, 0, 1.387, -0.155));
      break;
    case "quilted": {
      const panel = lambert(shade(color, -0.2));
      person.add(box(0.465, 0.49, 0.277, panel, 0, 1.17, 0), front(0.019, 0.5, dark, 0, 1.17, -0.155));
      for (let i = 0; i < 4; i++) person.add(box(0.47, 0.02, 0.282, top, 0, 0.99 + i * 0.116, 0));
      break;
    }
    case "windbreaker":
      person.add(box(0.29, 0.12, 0.11, top, 0, 1.486, 0.124), box(0.451, 0.19, 0.264, dark, 0, 0.953, 0),
        front(0.019, 0.56, white, 0, 1.178), front(0.08, 0.024, white, 0.13, 1.32));
      for (const arm of arms) arm.add(box(0.134, 0.1, 0.144, dark, 0, -0.496, 0));
      break;
    case "holstein": {
      person.add(box(0.47, 0.64, 0.28, white, 0, 1.17, 0));
      for (const arm of arms) {
        arm.add(box(0.135, 0.098, 0.144, dark, 0, arm.position.x < 0 ? -0.18 : -0.43, 0));
      }
      for (const [x, y, w, h, angle, z] of [
        [-0.13, 1.31, 0.16, 0.13, 0.25, -0.146], [0.12, 1.11, 0.135, 0.19, -0.35, -0.146],
        [-0.1, 1.19, 0.155, 0.19, -0.45, 0.146], [0.13, 1.33, 0.12, 0.1, 0.3, 0.146],
      ]) {
        const spot = front(w, h, dark, x, y, z);
        spot.rotation.z = angle;
        person.add(spot);
      }
      const bell = lambert("#ffca61");
      person.add(front(0.23, 0.032, top, 0, 1.465, -0.157), front(0.069, 0.06, bell, 0, 1.428, -0.166));
      break;
    }
    case "carrot": {
      const orange = lambert("#ef782f"), leaf = lambert("#4d8a3b");
      // 肩の下は丸く、根の先は足元へ向かって細くする。
      const profile = [[0, 0.17], [0.045, 0.24], [0.12, 0.48], [0.205, 0.77], [0.27, 1.08],
        [0.31, 1.31], [0.28, 1.42], [0.16, 1.48], [0, 1.49]];
      const body = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12), orange);
      body.position.z = -0.025; body.scale.z = 0.8;
      person.add(body);
      for (const side of [-1, 1]) {
        const sprig = box(0.047, 0.14, 0.04, leaf, side * 0.06, 1.49, -0.109);
        sprig.rotation.z = side * -0.62;
        person.add(sprig);
      }
      const groove = lambert("#bf501c");
      person.add(front(0.1, 0.018, groove, 0.065, 1.17, -0.248),
        front(0.083, 0.015, groove, -0.057, 0.92, -0.209), front(0.057, 0.014, groove, 0.026, 0.63, -0.16));
      break;
    }
    case "hero": {
      const cape = box(0.42, 0.55, 0.045, lambert("#af3b46"), 0, 1.19, 0.192);
      cape.rotation.x = -0.19;
      const badge = front(0.138, 0.138, lambert("#f2be4c"), 0, 1.31);
      badge.rotation.z = Math.PI / 4;
      person.add(cape, badge, front(0.46, 0.078, dark, 0, 0.936), front(0.099, 0.073, white, 0, 0.937, -0.155));
      break;
    }
    case "gothic":
    case "maid":
    case "dress": {
      const maid = outfit === "maid", gothic = outfit === "gothic";
      const fabric = maid ? dark : gothic ? lambert(shade(color, -0.55)) : top;
      const trim = maid || gothic ? white : lambert(shade(color, 0.38));
      const bottom = !maid && !gothic ? 0.35 : 0.57;
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.36, 0.99 - bottom, 12), fabric);
      skirt.position.y = (0.99 + bottom) / 2; skirt.scale.z = 0.65;
      const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.356, 0.365, 0.033, 12), trim);
      hem.position.y = bottom + 0.014; hem.scale.z = 0.66;
      person.add(skirt, hem, box(0.45, 0.62, 0.26, fabric, 0, 1.17, 0),
        box(0.465, 0.05, 0.274, trim, 0, 0.978, 0), front(0.17, 0.075, trim, 0, 1.425, -0.149));
      if (maid) {
        const apron = front(0.25, 0.31, white, 0, 0.825, -0.226);
        apron.rotation.x = -0.18;
        person.add(apron, front(0.18, 0.27, white, 0, 1.126, -0.152));
      } else if (gothic) {
        for (let i = 0; i < 3; i++) person.add(front(0.024, 0.024, trim, 0, 1.315 - i * 0.075, -0.151));
        for (const arm of arms) arm.add(box(0.135, 0.061, 0.146, white, 0, -0.53, 0));
      }
      break;
    }
    case "suit": {
      person.add(front(0.15, 0.4, white, 0, 1.29), front(0.045, 0.28, lambert("#8c3148"), 0, 1.33, -0.156));
      for (const side of [-1, 1]) {
        const lapel = front(0.055, 0.24, dark, side * 0.086, 1.355, -0.152);
        lapel.rotation.z = side * -0.4;
        person.add(lapel);
      }
      person.add(front(0.064, 0.021, white, 0.147, 1.267), front(0.023, 0.023, dark, 0, 1.053));
      break;
    }
  }
}

// ---- アバターの作風: すっきりしたローポリ ----
// 組み立てたあとの全部の部品に同じ仕上げをかけるので、服や帽子の組み合わせが増えても作風がそろう。
// 箱は角を少し落とし、球と円柱は面の数を減らし、面ごとに陰影がくっきり分かれる塗り方にする。
const lowGeoCache = new Map();
function lowPolyGeometry(g) {
  const pr = g.parameters;
  if (!pr) return null;
  // 頂点を手で動かした形（前髪など）は、そのまま残す
  if (g.attributes.normal?.version > 0) return null;
  let key, make;
  if (g.type === "BoxGeometry") {
    // 胴や服など大きな箱は角を大きめに丸めて、ころんとさせる
    const r = Math.min(pr.width, pr.height, pr.depth) * (Math.max(pr.width, pr.height, pr.depth) >= 0.4 ? 0.34 : 0.22);
    key = `b${pr.width},${pr.height},${pr.depth}`;
    make = () => new RoundedBoxGeometry(pr.width, pr.height, pr.depth, 1, r);
  } else if (g.type === "SphereGeometry") {
    const ws = Math.min(pr.widthSegments, 9), hs = Math.min(pr.heightSegments, 6);
    key = `s${pr.radius},${ws},${hs},${pr.phiStart},${pr.phiLength},${pr.thetaStart},${pr.thetaLength}`;
    make = () => new THREE.SphereGeometry(pr.radius, ws, hs, pr.phiStart, pr.phiLength, pr.thetaStart, pr.thetaLength);
  } else if (g.type === "CylinderGeometry") {
    const rs = Math.min(pr.radialSegments, 8);
    key = `c${pr.radiusTop},${pr.radiusBottom},${pr.height},${rs},${pr.openEnded},${pr.thetaStart},${pr.thetaLength}`;
    make = () => new THREE.CylinderGeometry(pr.radiusTop, pr.radiusBottom, pr.height, rs, 1, pr.openEnded, pr.thetaStart, pr.thetaLength);
  } else return null;
  if (!lowGeoCache.has(key)) lowGeoCache.set(key, sharedPart(make()));
  return lowGeoCache.get(key);
}
const flatMatCache = new WeakMap();
function stylizeLowPoly(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = lowPolyGeometry(o.geometry);
    if (g) o.geometry = g;
    const m = o.material;
    if (m?.isMeshLambertMaterial && !m.flatShading) {
      if (!flatMatCache.has(m)) {
        const c = m.clone(); c.flatShading = true;
        // 色は鮮やかさを少し落とし、つやのない落ち着いた色にそろえる
        const hsl = {}; c.color.getHSL(hsl);
        c.color.setHSL(hsl.h, hsl.s * 0.72, hsl.l * 0.94 + 0.04);
        flatMatCache.set(m, c);
      }
      o.material = flatMatCache.get(m);
    }
  });
}

// この形は全員同じ。色、表情、手足の位置は一人ずつ変える。
let headShape, faceShape, earShape, noseShape;
const hairShapes = [];
// 帽子の有無で2通りの生え際とつやを用意する。
function hairCapGeometry(underHat) {
  const id = underHat ? 1 : 0;
  if (hairShapes[id]) return hairShapes[id];
  const r = underHat ? 0.137 : 0.141;
  const shape = new THREE.SphereGeometry(r, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.68);
  const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const pos = shape.attributes.position;
  const locks = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ang = Math.atan2(x, -z); // 0=正面おでこ, ±π/2=耳の横, ±π=後頭部
    const absA = Math.abs(ang);
    const theta = Math.acos(Math.max(-1, Math.min(1, y / r))); // 0=頭頂, π/2=赤道, 0.68π=下端
    // 方位角ごとの生え際ライン: 突出した凹みやガタつきをなくし、直線でもない柔らかな1本のカーブにする
    let maxTh;
    if (absA < 0.88) {
      const w = sm(0.66, 0.88, absA);
      if (underHat) {
        // 帽子着用時: おでこは広くすっきり開け、こめかみ外縁でのみ自然にもみあげ側へつなぐ
        maxTh = (0.355 + 0.080 * w) * Math.PI;
      } else {
        // 帽子なし: 目の上をなだらかに横切り、中央がほんのり丸く・わずかに自然な流れのある前髪
        const softCenter = 0.014 * Math.exp(-Math.pow(ang / 0.52, 2));
        const gentleFlow = 0.008 * Math.sin(ang * 1.8) * (1 - w);
        const fringeTh = (0.410 + softCenter + gentleFlow) * Math.PI;
        maxTh = fringeTh * (1 - w) + 0.435 * Math.PI * w;
      }
    } else if (absA < 1.44) {
      // こめかみ〜耳の前（もみあげ）: 尖りすぎない柔らかなカーブで耳のすぐ前へ沿わせる
      const u = (absA - 0.88) / (1.44 - 0.88);
      const sideburn = Math.sin(u * Math.PI);
      maxTh = (0.435 + 0.050 * u + 0.052 * sideburn) * Math.PI;
    } else {
      // 耳の後ろ〜後頭部のえりあし: 丸く首すじを包む
      const b = Math.min(1, (absA - 1.44) / (Math.PI - 1.44));
      maxTh = (0.485 + 0.210 * Math.sin(b * Math.PI * 0.5)) * Math.PI;
    }
    const tNorm = theta / (Math.PI * 0.68);
    // 束ごとの陰を薄く描く。生え際を暗く、丸い頭頂にはやわらかなつやを残す。
    const line = ang - .34 * Math.sin(tNorm*3.1);
    const band = Math.exp(-(((tNorm - .54 + .05*Math.sin(line*3))/.17)**2));
    const striation = Math.sin(13*line) * .055 + Math.cos(21*line+.6) * .036;
    const hairValue = .76 + .28 * (1-tNorm) + .29 * band + striation * Math.sin(tNorm*2.4);
    locks.setXYZ(i,hairValue+.04*band,hairValue,hairValue*.99);
    const newTh = tNorm * maxTh;
    // 帽子着用時は頭頂を抑え、帽子なしの前髪はペタッとならないようわずかにふっくら立体感を出す
    const hatPinch = underHat && newTh < Math.PI * 0.34 ? 0.962 : 1.0;
    const bangsPuff = !underHat && absA < 0.84 ? 1.0 + 0.024 * Math.sin(tNorm * Math.PI) * (1 - sm(0.55, 0.84, absA)) : 1.0;
    const edgeTuck = tNorm > 0.90 ? 1.0 - 0.014 * ((tNorm - 0.90) / 0.10) : 1.0;
    const rr = r * hatPinch * bangsPuff * edgeTuck;
    const sinT = Math.sin(newTh), cosT = Math.cos(newTh);
    x = rr * sinT * Math.sin(ang);
    y = rr * cosT;
    z = -rr * sinT * Math.cos(ang);
    // 卵型ヘッド(sculptHeadGeo)と同じあご方向の絞りも合わせて隙間ゼロにフィット
    const yn = y / 0.135;
    if (yn < 0) {
      const chin = Math.pow(-yn, 1.5);
      x *= 1.0 + 0.03 * Math.sin(-yn * Math.PI) - 0.11 * chin;
      z *= 1.0 - 0.07 * chin;
    }
    pos.setXYZ(i, x, y, z);
  }
  shape.setAttribute("color",locks);
  shape.computeVertexNormals();
  hairShapes[id] = sharedPart(shape);
  return shape;
}

export function makePerson(style = "junkan") {
  const { base, look } = decodeLook(style);
  const outfit = OUTFITS[look.outfit].id, hatId = HATS[look.hat].id, accId = ACCESSORIES[look.acc].id, hairStyle = HAIRSTYLES[look.hair].id;
  const topC = CLOTH_COLORS[look.top].c, pantsC = CLOTH_COLORS[look.pants].c;
  const p = new THREE.Group();
  const top = lambert(topC), skin = lambert(SKIN_COLORS[look.skin].c), hair = lambert(HAIR_COLORS[look.hairC].c);
  // つなぎ・スクラブは上下同じ色。ウェーダーは脚と胸まで濃い緑のゴム
  const waders = outfit === "waders";
  const pants = lambert(waders ? "#2f4a35" : outfit === "coverall" || outfit === "scrubs" ? topC : pantsC);
  const boot = lambert(waders ? "#2f4a35" : SHOE_COLORS[look.shoes].c);
  const tallBoots = FOOTWEAR[look.boots || 0].id === "boots" || waders;
  const zori = FOOTWEAR[look.boots || 0].id === "zori" && !waders;
  const black = lambert("#1d1d1d"), white = lambert("#f8f8f6"), dark = lambert("#2b2f36");

  const legs = [];
  const hipInverse = new THREE.Quaternion();
  const grip = new THREE.Vector3(), gripRoll = new THREE.Quaternion();
  const sole = lambert("#35393f");
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.105, 0.88, 0);
    trousers(leg, pants, skin, outfit === "jinbei", tallBoots && !zori);
    // 長靴は膝のすぐ下まで（丸みのある筒＋丸いつま先＋靴底＋履き口の縁。ウェーダーはいつも長靴）
    if (zori) {
      leg.add(rbox(0.188, 0.051, 0.273, lambert("#bda26e"), 0, -0.849, -0.04, 0.02),
        rbox(0.166, 0.099, 0.226, white, 0, -0.785, -0.04, 0.035), box(0.026, 0.018, 0.15, boot, 0, -0.729, -0.087));
      for (const side of [-1, 1]) {
        const strap = box(0.025, 0.023, 0.086, boot, side * 0.037, -0.726, -0.075);
        strap.rotation.y = side * 0.76;
        leg.add(strap);
      }
    } else if (tallBoots) {
      rainBoots(leg, boot, sole);
    } else {
      sneakers(leg, boot, white);
    }
    // ひざ: 下半分の部品をまとめ、乗るときに太ももとすねを別々に曲げられるようにする
    const knee = new THREE.Group();
    knee.position.y = -0.37;
    // 靴を足首にまとめる。自転車ではペダルと平行に保つ。
    const ankle = new THREE.Group();
    ankle.position.y = -.39;
    for (const c of [...leg.children]) if (c.position.y < -.7) { c.position.y += .76; ankle.add(c); }
    knee.add(ankle); leg.userData.ankle = ankle;
    for (const c of [...leg.children]) if (c.position.y < -0.37) { leg.remove(c); c.position.y += 0.37; knee.add(c); }
    leg.add(knee); leg.userData.knee = knee;
    p.add(leg); legs.push(leg);
  }
  if (outfit !== "carrot" && outfit !== "onigiri") p.add(shirt(top));
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.236, 1.402, 0);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    sleeve(arm, elbow, outfit === "holstein" ? white : top, skin, outfit === "tshirt", s);
    arm.add(elbow);
    arm.userData.elbow = elbow;
    p.add(arm); arms.push(arm);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.11, 12), skin);
  neck.position.set(0, 1.52, 0);
  p.add(neck);                                                       // 丸い首
  const headGeo = headShape ??= sharedPart(sculptHeadGeo(new THREE.SphereGeometry(0.132, 24, 18)));
  const head = new THREE.Mesh(headGeo, skin);
  head.position.y = 1.65; head.scale.set(1.03, 1.04, 1.0);
  p.add(head);
  // 丸い耳: 目の中心(y=1.656)より明確に下・鼻(y=1.635)と同じ高さでわずかに後ろに配置
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(earShape ??= sharedPart(new THREE.SphereGeometry(0.027, 10, 8)), skin);
    ear.position.set(s * 0.134, 1.634, 0.012);
    ear.scale.set(0.62, 1.05, 0.85);
    p.add(ear);
  }
  const dome = (mat, y = 1.692, r = 0.14) => {                     // 頭頂を覆う半球（帽子・髪）
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat);
    m.position.y = y; m.scale.set(1.03, 1.02, 1.0); return m;
  };
  const makeHairCap = (underHat = false) => {
    const cap = new THREE.Mesh(hairCapGeometry(underHat), hair.clone());
    cap.material.vertexColors = true;
    cap.position.y = 1.652;
    cap.scale.set(1.03, 1.04, 1.0);
    return cap;
  };
  const cyl = (rt, rb, h, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 16), mat);
    m.position.set(x, y, z); return m;
  };

  // ---- 髪型 ----
  if (hairStyle === "long") {
    // 背中へふんわり流れるロングヘア（真横から見ても後頭部の髪と段差・すき間が出ないよう首すじに沿わせる）
    const longHair = rbox(0.275, 0.35, 0.072, hair, 0, 1.505, 0.130, 0.034);
    longHair.rotation.x = 0.09;
    p.add(longHair);
  }
  if (["crown", "ufo", "headdress", "ribbon-red", "ribbon-black"].includes(hatId)) {
    p.add(makeHairCap(false));
  }
  if (["straw", "bush", "feather", "cap", "knit", "hygiene", "scrubcap", "chef", "frog", "panda-ears", "rabbit-knit"].includes(hatId)) {
    p.add(makeHairCap(true));
  }
  if (look.headlamp) {
    // 頭に巻くバンドと、おでこのライト（メガネの上・おでこに沿う位置）
    const band = cyl(0.143, 0.143, 0.032, lambert("#2b2f36"), 0, 1.698, 0);
    band.scale.set(1.03, 1, 1);
    p.add(band);
    const lamp = cyl(0.033, 0.038, 0.046, lambert("#3a3f47"), 0, 1.698, -0.152); lamp.rotation.x = Math.PI / 2; p.add(lamp);
    const lens = cyl(0.026, 0.026, 0.01, lambert("#fff6c8", { emissive: "#fff2a0", emissiveIntensity: 0.9 }), 0, 1.698, -0.176); lens.rotation.x = Math.PI / 2; p.add(lens);
  }
  if (hairStyle === "tied") {
    const tail = new THREE.Mesh(new THREE.SphereGeometry(.06,16,10), hair);
    tail.position.set(0,1.594,.179); tail.scale.set(.88,1.42,.83); tail.rotation.x = -.29;
    const tie = new THREE.Mesh(new THREE.TorusGeometry(.045,.011,6,16),lambert("#cc8750"));
    tie.position.set(0,1.643,.139); tie.rotation.x = .68;
    p.add(tail,tie);
  }
  if (hairStyle === "twintails" || hairStyle === "double-bun" || hairStyle === "outward-bob") {
    for (const side of [-1, 1]) {
      if (hairStyle === "twintails" || hairStyle === "double-bun") {
        const buns = hairStyle === "double-bun";
        const tie = new THREE.Mesh(new THREE.SphereGeometry(buns ? 0.073 : 0.06, 12, 10), hair);
        tie.position.set(side * (buns ? 0.106 : 0.138), buns ? 1.796 : 1.585, buns ? 0.085 : 0.092);
        if (!buns) { tie.scale.y = 1.85; tie.rotation.z = -side * 0.24; }
        p.add(tie);
      } else {
        // 外ハネボブ: 耳のすぐ後ろ・下へ自然に出して耳と干渉しないように
        const lock = rbox(0.056, 0.19, 0.064, hair, side * 0.130, 1.592, 0.034, 0.024);
        lock.rotation.z = side * 0.24;
        p.add(lock);
      }
    }
  }

  // ---- 服 ----
  if (outfit === "coverall") {
    // 作業つなぎ: 胸ポケット＋切れ目ゼロの1枚布肩掛けタオル（パイル質感＋両端の織りライン）
    const towelMat = lambert("#ffffff", { map: towelTexture() });
    const towel = new THREE.Mesh(towelRibbonGeo(), towelMat);
    towel.userData.keepColor = true;
    p.add(towel);
  } else if (outfit === "labcoat" || outfit === "apron") {
    // 白衣（裾は膝まで）と胸の名札。エプロンはオレンジ
    p.add(rbox(0.46, 0.35, 0.285, top, 0, 0.74, 0, 0.075));
    p.add(rbox(0.08, 0.05, 0.02, lambert("#2d6a9f"), -0.12, 1.3, -0.132, 0.008));
    if (outfit === "apron") p.add(rbox(0.36, 0.54, 0.025, lambert("#e07a3a"), 0, 1.06, -0.135, 0.01));
  } else if (outfit === "fieldvest") {
    // オリーブのベストとポケット
    const olive = lambert("#5d6b3a");
    p.add(rbox(0.455, 0.50, 0.28, olive, 0, 1.2, 0, 0.08));
    for (const s of [-1, 1]) p.add(rbox(0.125, 0.11, 0.025, lambert("#4c5830"), s * 0.115, 1.08, -0.145, 0.01));
  } else if (outfit === "safety") {
    // 反射材つきの安全ベスト
    p.add(rbox(0.455, 0.50, 0.28, lambert("#d4e63a"), 0, 1.2, 0, 0.08));
    const refl = lambert("#e4e7ea");
    p.add(rbox(0.465, 0.04, 0.288, refl, 0, 1.08, 0, 0.015), rbox(0.465, 0.04, 0.288, refl, 0, 1.3, 0, 0.015));
  } else if (outfit === "scrubs") {
    // スクラブ（V首）と胸ポケット
    p.add(box(0.12, 0.1, 0.02, skin, 0, 1.43, -0.125));
    p.add(rbox(0.115, 0.1, 0.022, lambert(shade(topC, -0.15)), 0.115, 1.12, -0.132, 0.01));
  } else if (outfit === "hoodie") {
    // フード（背中）とおなかのポケット
    p.add(rbox(0.30, 0.16, 0.13, top, 0, 1.47, 0.155, 0.055));
    p.add(rbox(0.28, 0.13, 0.025, lambert(shade(topC, -0.12)), 0, 0.98, -0.132, 0.01));
  } else if (outfit === "work") {
    // 作業服: 襟、胸ポケット2つ、ベルト
    p.add(rbox(0.31, 0.055, 0.275, lambert(shade(topC, -0.1)), 0, 1.47, 0, 0.025));
    for (const s of [-1, 1]) p.add(rbox(0.115, 0.1, 0.022, lambert(shade(topC, -0.15)), s * 0.11, 1.28, -0.132, 0.01));
    p.add(rbox(0.445, 0.05, 0.27, dark, 0, 0.88, 0, 0.02));
  } else if (outfit === "coat") {
    // 冬用のロングコート: すねまでの裾、立てた襟、ボタン
    p.add(rbox(0.49, 0.62, 0.30, top, 0, 0.64, 0, 0.085));
    p.add(rbox(0.34, 0.10, 0.29, top, 0, 1.49, 0, 0.04));
    for (let i = 0; i < 4; i++) p.add(new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), dark).translateY(1.33 - i * 0.18).translateZ(-0.155));
  } else if (outfit === "waders") {
    // ウェーダー（胸まである胴長）: 胸当てと肩ひも
    const rubber = lambert("#2f4a35");
    p.add(rbox(0.45, 0.32, 0.275, rubber, 0, 1.0, 0, 0.075));
    p.add(rbox(0.28, 0.22, 0.025, rubber, 0, 1.26, -0.132, 0.012));
    for (const s of [-1, 1]) p.add(rbox(0.04, 0.28, 0.275, dark, s * 0.13, 1.33, 0, 0.015));
  } else {
    if (EXTRA_OUTFITS.some((item) => item.id === outfit)) addCollectionOutfit(outfit, p, arms, { box, lambert, top, pants, color: topC, white, dark });
    else addCasualOutfit(p, arms, outfit, top, topC, white, dark);
  }

  finishClothes(p, outfit, top, arms);
  if (outfit === "fieldvest" && accId === "binoculars") daypack(p, true);

  // ---- 帽子（なしのときは自然な前髪＋もみあげ付き髪キャップで頭頂を覆う） ----
  if (hatId === "none") p.add(makeHairCap());
  else if (hatId === "ainu-matanpusi") {
    p.add(makeHairCap());
    addAinuHeadband(p, box, lambert);
  }
  else if (hatId === "straw") {
    sunHat(p, true);
  } else if (hatId === "bush") {
    sunHat(p, false);
  } else if (hatId === "cap") {
    const capMat = lambert("#1f9bd1");
    p.add(dome(capMat, 1.7), box(0.2, 0.025, 0.14, capMat, 0, 1.71, -0.17));
  } else if (hatId === "hygiene") p.add(cyl(0.150, 0.144, 0.17, white, 0, 1.77, 0));
  else if (hatId === "scrubcap") p.add(dome(lambert("#e5739c"), 1.69, 0.142));
  else if (hatId === "knit") {
    const knit = lambert(shade(topC, 0.1));
    p.add(dome(knit, 1.69, 0.148), cyl(0.15, 0.15, 0.05, lambert(shade(topC, -0.1)), 0, 1.7, 0));
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), white); pom.position.y = 1.86; p.add(pom);
  } else if (hatId === "flower") {
    p.add(makeHairCap());
    const cols = ["#f2c94c", "#ffffff", "#e5739c", "#f2994a"];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), lambert(cols[i % cols.length]));
      f.position.set(Math.cos(a) * 0.14, 1.74, Math.sin(a) * 0.14); p.add(f);
    }
  } else if (hatId === "mushroom") {
    // ベニテングタケ風: 一体成型ヘアの上に、赤いかさ・白いひだ・表面に沿った白い水玉
    p.add(makeHairCap(true));
    const CAP_Y = 1.765, CAP_R = 0.22, FLAT = 0.55;
    const capR = new THREE.Mesh(new THREE.SphereGeometry(CAP_R, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), lambert("#c0392b"));
    capR.position.y = CAP_Y; capR.scale.set(1, FLAT, 1); p.add(capR);
    const gills = cyl(CAP_R * 0.98, 0.13, 0.05, lambert("#f3ead8"), 0, CAP_Y - 0.025, 0); p.add(gills);
    const dots = [[0, 0], [0.55, 0], [0.55, 1.6], [0.55, 3.1], [0.55, 4.7], [0.95, 0.8], [0.95, 2.4], [0.95, 3.9], [0.95, 5.5]];
    for (const [th, ph] of dots) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), white);
      d.position.set(Math.sin(th) * Math.cos(ph) * CAP_R, CAP_Y + Math.cos(th) * CAP_R * FLAT, Math.sin(th) * Math.sin(ph) * CAP_R);
      d.scale.set(1, 0.5, 1); d.lookAt(d.position.x * 2, CAP_Y + (d.position.y - CAP_Y) * 2 / FLAT, d.position.z * 2); d.rotateX(Math.PI / 2);
      p.add(d);
    }
  } else if (hatId === "feather") {
    // 帽子のリボンに、羽根を1本。横から後ろへ斜めに流れるように刺す
    const brown = lambert("#6b5a3e");
    p.add(cyl(0.21, 0.21, 0.02, brown, 0, 1.72, 0), cyl(0.12, 0.14, 0.11, brown, 0, 1.78, 0), cyl(0.142, 0.142, 0.03, lambert("#3a2a20"), 0, 1.75, 0));
    const feather = new THREE.Group();
    feather.position.set(0.12, 1.76, 0.06);           // 帽子の右後ろのリボン
    feather.rotation.set(0.55, 0, -0.22);             // 斜め後ろ上へ流し、少し外へ開く
    const vane = (color, sx, y, len) => {             // 羽（細長いだ円）
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), lambert(color));
      m.scale.set(0.006, len, sx); m.position.y = y; return m;     // 平たい面を外（横）に向ける
    };
    feather.add(vane("#2f7fd1", 0.032, 0.16, 0.15), vane("#e9eef5", 0.022, 0.29, 0.05));   // 青い羽と白い先
    feather.add(vane("#1d4f8f", 0.01, 0.14, 0.16));                                       // 羽の中の濃い筋
    feather.add(cyl(0.004, 0.006, 0.36, lambert("#efe6d2"), 0.004, 0.14, 0));             // 軸
    p.add(feather);
  } else if (hatId === "chef") {
    p.add(cyl(0.15, 0.145, 0.09, white, 0, 1.757, 0), cyl(0.15, 0.139, 0.27, white, 0, 1.92, 0));
    p.add(dome(white, 2.035, 0.151));
    const pleat = lambert("#e5e2d9");
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      p.add(cyl(0.011, 0.009, 0.23, pleat, 0.145 * Math.cos(angle), 1.926, 0.145 * Math.sin(angle)));
    }
  } else if (hatId === "shampoo") {
    p.add(makeHairCap());
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.137, 0.265, 24), lambert("#f3a6ca", { side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 1.73;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.013, 8, 24), lambert("#d85f9e"));
    rim.rotation.x = Math.PI / 2; rim.position.y = 1.73;
    p.add(ring, rim);
  } else if (hatId === "antlers") {
    p.add(makeHairCap(), cyl(0.145, 0.142, 0.034, dark, 0, 1.753, 0));
    const horn = lambert("#8e6748");
    for (const side of [-1, 1]) {
      for (const [[x1, y1], [x2, y2]] of [
        [[0.1, 1.76], [0.18, 1.95]], [[0.18, 1.95], [0.28, 2.12]],
        [[0.18, 1.95], [0.12, 2.07]], [[0.23, 2.04], [0.32, 2.06]],
      ]) {
        const branch = cyl(0.016, 0.027, Math.hypot(x2 - x1, y2 - y1), horn, side * (x1 + x2) / 2, (y1 + y2) / 2, 0);
        branch.rotation.z = -side * Math.atan2(x2 - x1, y2 - y1);
        p.add(branch);
      }
    }
  } else if (hatId === "crown") {
    const gold = lambert("#efbf50");
    p.add(cyl(0.17, 0.153, 0.095, gold, 0, 1.784, 0));
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      p.add(cyl(0, 0.035, 0.089, gold, 0.139 * Math.cos(angle), 1.865, 0.139 * Math.sin(angle)));
    }
    p.add(box(0.05, 0.05, 0.019, lambert("#a02f56"), 0, 1.786, -0.165));
  } else if (hatId === "frog") {
    const green = lambert("#6ba957");
    p.add(dome(green, 1.68, 0.157));
    for (const side of [-1, 1]) {
      const eye = dome(green, 1.805, 0.056);
      eye.position.set(side * 0.079, 1.805, -0.061);
      p.add(eye, box(0.041, 0.039, 0.014, white, side * 0.079, 1.83, -0.108),
        box(0.019, 0.028, 0.01, dark, side * 0.079, 1.83, -0.119));
    }
  } else if (hatId === "ufo") {
    p.add(cyl(0.233, 0.183, 0.048, lambert("#879dad"), 0, 1.789, 0), dome(lambert("#7cdbdf"), 1.811, 0.108));
    const lamp = lambert("#ffe173");
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      p.add(cyl(0.019, 0.018, 0.019, lamp, 0.19 * Math.cos(angle), 1.82, 0.19 * Math.sin(angle)));
    }
  } else if (hatId === "headdress") {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.137, 0.012, 8, 24, Math.PI), dark);
    band.position.set(0, 1.67, -0.065);
    p.add(band);
    for (let i = 0; i < 7; i++) {
      const angle = 0.17 + i * (Math.PI - 0.34) / 6;
      const lace = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), white);
      lace.position.set(0.135 * Math.cos(angle), 1.67 + 0.14 * Math.sin(angle), -0.072);
      lace.scale.set(0.7, 0.75, 0.38);
      p.add(lace);
    }
  } else if (hatId === "ribbon-red" || hatId === "ribbon-black") {
    const ribbon = lambert(hatId === "ribbon-red" ? "#bb3041" : "#22212a");
    const bow = new THREE.Group();
    bow.position.set(0, 1.705, 0.155);
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), ribbon);
      loop.position.set(side * 0.104, 0.017, 0);
      loop.scale.set(0.126, 0.074, 0.038);
      loop.rotation.z = side * 0.23;
      const tail = box(0.062, 0.18, 0.024, ribbon, side * 0.047, -0.105, 0.003);
      tail.rotation.z = side * 0.26;
      bow.add(loop, tail);
    }
    bow.add(box(0.071, 0.069, 0.074, ribbon));
    p.add(bow);
  } else if (hatId === "panda-ears" || hatId === "rabbit-knit") {
    const rabbit = hatId === "rabbit-knit";
    if (rabbit) p.add(dome(white, 1.685, .145));
    const pink = lambert("#dca5ab");
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(rabbit ? .053 : .062, 10, 8), rabbit ? white : dark);
      ear.position.set(side * .105, rabbit ? 1.913 : 1.794, .02);
      if (rabbit) { ear.scale.y = 2.5; ear.rotation.z = -side * .18; }
      p.add(ear);
      if (rabbit) {
        const inside = box(.044, .15, .016, pink, side * .105, 1.928, -.025);
        inside.rotation.z = ear.rotation.z;
        p.add(inside);
      }
    }
  } else if (hatId === "eggshell") {
    const profile = [[0, .169], [.09, .144], [.143, .09], [.164, .025]].map(([r, y]) => new THREE.Vector2(r, y));
    const shell = new THREE.Mesh(new THREE.LatheGeometry(profile.reverse(), 12), white);
    shell.material = lambert("#fff8e3", { side: THREE.DoubleSide });
    shell.position.y = 1.69;
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const edge = box(.052, .043, .018, shell.material, .156 * Math.cos(angle), 1.713, .156 * Math.sin(angle));
      edge.rotation.y = Math.PI / 2 - angle; edge.rotation.z = (i % 2 ? 1 : -1) * .45;
      p.add(edge);
    }
    p.add(makeHairCap(), shell);
  }

  if (look.glasses) {
    const kind = GLASSES[look.glasses].id;
    const frameMat = lambert(FRAME_COLORS[look.frame].c);
    const tinted = lambert("#313943");
    const heart = new THREE.Shape();
    heart.moveTo(0, -.039);
    heart.bezierCurveTo(-.027, -.02, -.055, .003, -.043, .026);
    heart.quadraticCurveTo(-.032, .047, 0, .023);
    heart.quadraticCurveTo(.032, .047, .043, .026);
    heart.bezierCurveTo(.055, .003, .027, -.02, 0, -.039);
    let classicFrame, classicLens;
    if (kind === "classic-shades") {
      const rounded = (path, w, h, r) => {
        path.moveTo(-w + r, -h);
        path.lineTo(w - r, -h); path.quadraticCurveTo(w, -h, w, -h + r);
        path.lineTo(w, h - r); path.quadraticCurveTo(w, h, w - r, h);
        path.lineTo(-w + r, h); path.quadraticCurveTo(-w, h, -w, h - r);
        path.lineTo(-w, -h + r); path.quadraticCurveTo(-w, -h, -w + r, -h);
        return path;
      };
      const outline = rounded(new THREE.Shape(), .051, .032, .016);
      outline.holes.push(rounded(new THREE.Path(), .046, .027, .013));
      classicFrame = new THREE.ShapeGeometry(outline, 6);
      classicLens = new THREE.ShapeGeometry(rounded(new THREE.Shape(), .048, .029, .014), 6);
    }
    for (const side of kind === "monocle" ? [1] : [-1, 1]) {
      const square = kind === "square", catEye = kind === "cat-eye";
      const classic = kind === "classic-shades";
      const geometry = classic ? classicFrame : kind === "heart" ? new THREE.ShapeGeometry(heart, 10)
        : new THREE.TorusGeometry(square ? 0.051 : 0.042, 0.0065, 8, square ? 4 : 20);
      const frame = new THREE.Mesh(geometry, kind === "heart" ? lambert(FRAME_COLORS[look.frame].c, { side: THREE.DoubleSide }) : frameMat);
      // 目の高さ(y=1.656)・鼻先端(-0.141)より前(z=-0.147)に配置して、鼻・マスクと干渉しないようにする
      frame.position.set(side * 0.054, 1.656, -0.147);
      frame.scale.y = catEye || kind === "sunglasses" ? 0.72 : 1;
      if (classic) frame.rotation.y = Math.PI;
      frame.rotation.z = square ? Math.PI / 4 : catEye ? side * 0.25 : 0;
      p.add(frame);
      if (kind !== "monocle") {
        // つる（テンプル）: フレーム外端から耳の上の付け根(y=1.652, z=+0.012)へ斜めに自然に沿わせる
        const tCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.096, 1.658, -0.145),
          new THREE.Vector3(side * 0.132, 1.656, -0.065),
          new THREE.Vector3(side * 0.136, 1.653, 0.008),
          new THREE.Vector3(side * 0.134, 1.640, 0.024),
        ]);
        const temple = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 12, 0.0055, 6, false), frameMat);
        temple.position.y = 1.656; // rigPerson で head に収録させるため位置を頭基準に調整
        tCurve.points.forEach((pt) => { pt.y -= 1.656; });
        temple.geometry.dispose();
        temple.geometry = new THREE.TubeGeometry(tCurve, 12, 0.0055, 6, false);
        p.add(temple);
      }
      if (kind === "sunglasses" || classic || kind === "heart") {
        const lensGeometry = classic ? classicLens : kind === "heart" ? new THREE.ShapeGeometry(heart, 10) : new THREE.CircleGeometry(0.041, 16);
        const lens = new THREE.Mesh(lensGeometry, tinted);
        lens.position.copy(frame.position); lens.position.z += kind === "heart" ? -0.002 : 0.002;
        lens.scale.copy(frame.scale);
        if (kind === "heart") lens.scale.multiplyScalar(0.8);
        lens.rotation.y = Math.PI;
        p.add(lens);
      }
    }
    if (kind === "monocle") p.add(box(0.007, 0.084, 0.008, frameMat, 0.088, 1.584, -0.148));
    else p.add(box(0.030, 0.009, 0.010, frameMat, 0, 1.658, -0.148));
  }

  // ---- 小物 ----
  let drone = null;
  if (accId.startsWith("ainu-")) {
    addAinuAccessory(accId, p, arms, { box, lambert });
  } else if (accId === "binoculars") {
    // 首から下げた双眼鏡: レンズ（筒）は下を向いて胸に沿い、上の接眼部がやや前に傾く
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 16, Math.PI), black);
    strap.position.set(0, 1.38, -0.13); strap.rotation.z = Math.PI; p.add(strap);
    const bino = new THREE.Group();
    bino.position.set(0, 1.18, -0.18); bino.rotation.x = 0.25;
    for (const s of [-1, 1]) bino.add(cyl(0.032, 0.036, 0.13, black, s * 0.038, 0, 0), cyl(0.022, 0.022, 0.03, dark, s * 0.038, 0.08, 0));
    bino.add(box(0.05, 0.05, 0.03, dark, 0, 0.03, 0));
    p.add(bino);
  } else if (accId === "stethoscope") {
    const tube = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 16, Math.PI), black);
    tube.position.set(0, 1.43, -0.135); tube.rotation.z = Math.PI;
    const chest = cyl(0.03, 0.03, 0.015, lambert("#b8bcc2"), 0.11, 1.33, -0.14);
    chest.rotation.x = Math.PI / 2;
    p.add(tube, chest, box(0.012, 0.09, 0.012, black, 0.11, 1.39, -0.137));
  } else if (accId === "backpack") {
    daypack(p, false);
  } else if (accId === "mask") {
    // 頭の前面カーブに沿う立体プリーツマスク（鼻と口をすっぽり覆い、メガネ z=-0.147 とも干渉しない）
    const maskGrp = new THREE.Group();
    maskGrp.position.y = 1.65;
    const maskGeo = new THREE.SphereGeometry(0.140, 20, 12, Math.PI * 1.5 - 0.62, 1.24, Math.PI * 0.50, Math.PI * 0.30);
    const maskMesh = new THREE.Mesh(maskGeo, lambert("#f7f9fa", { side: THREE.DoubleSide }));
    maskMesh.scale.set(1.03, 1.02, 1.0);
    maskGrp.add(maskMesh);
    // プリーツの薄い段差ライン（2本）
    const pleatMat = lambert("#dfe6ea", { side: THREE.DoubleSide });
    for (const th of [0.59, 0.68]) {
      const pg = new THREE.SphereGeometry(0.1412, 18, 2, Math.PI * 1.5 - 0.58, 1.16, Math.PI * th, 0.025);
      const pm = new THREE.Mesh(pg, pleatMat);
      pm.scale.set(1.03, 1.02, 1.0);
      maskGrp.add(pm);
    }
    // 両耳にかける白いゴムひも
    for (const s of [-1, 1]) {
      const strapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.080, -0.015, -0.114),
        new THREE.Vector3(s * 0.132, -0.010, -0.045),
        new THREE.Vector3(s * 0.138, -0.008, 0.012),
        new THREE.Vector3(s * 0.128, -0.028, 0.014),
        new THREE.Vector3(s * 0.078, -0.068, -0.098),
      ]);
      maskGrp.add(new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 16, 0.0035, 5, false), white));
    }
    p.add(maskGrp);
  } else if (accId === "notebook") {
    // 右手に野帳（緑の表紙）
    arms[1].add(box(0.12, 0.16, 0.03, lambert("#3c7a4d"), 0, -0.6, -0.08));
  } else if (accId === "bugnet" || accId === "dipnet") {
    // 網は背中に斜めにかける（左の腰から右肩の上へ）。枠は右肩の上の外側に出して、頭に重ならないようにする。
    // 網の袋は枠の全周につながって、背中の後ろへ垂れる
    // 虫とり網: 丸い枠に白い網。タモ網（ガサガサ用）: U 字の枠に黒く深い網。付け根が丸く、先端がまっすぐな棒（川底や草の根元をこする）
    const dip = accId === "dipnet";
    const net = new THREE.Group();
    net.position.set(-0.15, 0.75, 0.17);   // 柄の下の端（左の腰の後ろ）
    net.rotation.z = -0.55;                // 上を右へ倒す（右肩の上へ）
    const metal = lambert(dip ? "#8a9299" : "#9aa4ad");
    const meshMat = lambert(dip ? "#1d1f22" : "#f2f2f2", { transparent: true, opacity: dip ? 0.62 : 0.78, side: THREE.DoubleSide });
    net.add(cyl(0.013, 0.013, 1.3, lambert(dip ? "#b8bec4" : "#c9a66b"), 0, 0.5, 0)); // 柄（タモ網は銀色の金属、虫とり網は木）
    const F = new THREE.Group();
    F.position.y = 1.16;                                                        // 柄の先
    const R = dip ? 0.17 : 0.16;
    const outline = [];
    if (dip) {
      // U 字の枠（幅 40cm・高さ 40cm）: 柄の付け根から半円で広がり、両側はまっすぐ上がって、先端は白っぽいまっすぐな棒
      const HW = 0.2, H = 0.4;
      const u = [];                                                             // 枠の金属の部分（先端の棒を除く U 字）
      u.push([-HW, H]);
      for (let i = 0; i <= 18; i++) { const a = Math.PI + (i / 18) * Math.PI; u.push([Math.cos(a) * HW, HW + Math.sin(a) * HW]); }
      u.push([HW, H]);
      const curve = new THREE.CatmullRomCurve3(u.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");
      F.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.009, 6, false), metal));
      const tip = lambert("#e6e8ea");
      const bar = cyl(0.012, 0.012, HW * 2 + 0.02, tip, 0, H, 0); bar.rotation.z = Math.PI / 2; F.add(bar);   // 先端のまっすぐな棒
      for (const sx of [-1, 1]) F.add(box(0.03, 0.04, 0.03, tip, sx * HW, H - 0.01, 0));                    // 角の継ぎ目
      // 網の口: U 字と、先端の棒（網は枠の全周につく）
      for (const pt of u.slice(0, -1)) outline.push(pt);
      outline.push([HW, H]);
      for (let i = 1; i < 10; i++) outline.push([HW - (2 * HW * i) / 10, H]);
    } else {
      // 丸い枠: 柄の先が枠の下の端
      F.position.y += R;
      F.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 6, 24), metal));
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; outline.push([Math.cos(a) * R, Math.sin(a) * R]); }
    }
    F.add(new THREE.Mesh(pouchGeometry(outline, dip ? 0.4 : 0.36, dip ? [0, 0.24] : [0, 0], 12), meshMat));
    net.add(F);
    p.add(net);
  } else if (accId === "camera") {
    // 望遠レンズのカメラを、肩から斜めがけ
    const strap = box(0.03, 0.75, 0.02, dark, 0, 1.17, -0.135); strap.rotation.z = 0.62; p.add(strap);
    const cam = new THREE.Group();
    // ストラップで吊ったカメラは、重い望遠レンズが下を向く（本体は上、レンズは脚の方へ）
    cam.position.set(0.14, 1.06, -0.18);
    cam.add(box(0.13, 0.09, 0.08, dark));
    cam.add(cyl(0.038, 0.042, 0.2, lambert("#e9e6dc"), 0, -0.14, 0), cyl(0.046, 0.046, 0.03, dark, 0, -0.255, 0));
    p.add(cam);
  } else if (accId === "bowtie") {
    const cloth = lambert("#853957");
    for (const side of [-1, 1]) {
      const half = box(0.066, 0.047, 0.026, cloth, side * 0.031, 1.451, -0.163);
      half.rotation.z = side * 0.39;
      p.add(half);
    }
    p.add(box(0.028, 0.028, 0.029, cloth, 0, 1.451, -0.177));
  } else if (accId === "pouch") {
    const leather = lambert("#99624f");
    const strap = box(0.029, 0.59, 0.025, leather, 0, 1.187, -0.171);
    strap.rotation.z = 0.65;
    p.add(strap, box(0.155, 0.15, 0.09, leather, -0.161, 0.941, -0.185),
      box(0.137, 0.044, 0.014, lambert("#e3b38e"), -0.161, 0.969, -0.234));
  } else if (accId === "magnifier" || accId === "spoon") {
    const held = new THREE.Group();
    held.position.set(0, -0.59, -0.082);
    held.rotation.z = 0.23;
    if (accId === "magnifier") {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.011, 8, 16), dark);
      rim.position.y = 0.15;
      held.add(rim, box(0.022, 0.14, 0.027, dark, 0, 0.028, 0));
    } else {
      const silver = lambert("#bdc8cc");
      const profile = [[0, 0], [0.033, 0.002], [0.054, 0.012], [0.065, 0.03], [0.066, 0.038],
        [0.061, 0.039], [0.05, 0.019], [0.028, 0.009], [0, 0.008]];
      const scoop = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 16), silver);
      scoop.rotation.x = -Math.PI / 2;
      scoop.scale.z = 1.35;
      scoop.position.set(0, 0.212, -0.006);
      held.rotation.z = -0.18;
      held.add(scoop, box(0.026, 0.2, 0.019, silver, 0, 0.026, 0));
    }
    arms[1].add(held);
  } else if (["umbrella", "bird-plush", "watering-can", "whisk"].includes(accId)) {
    const held = new THREE.Group();
    held.position.set(.04, -.59, -.1);
    if (accId === "umbrella") {
      const clear = lambert("#dbf2f8", { transparent: true, opacity: .46, depthWrite: false, side: THREE.DoubleSide });
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(.39, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), clear);
      canopy.position.y = 1.005; canopy.scale.y = .47;
      held.add(canopy, cyl(.012, .012, 1.1, dark, 0, .52, 0));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.386, .009, 6, 20), white);
      rim.rotation.x = Math.PI / 2; rim.position.y = 1.005;
      held.add(rim);
    } else if (accId === "bird-plush") {
      for (const [radius, y, z] of [[.106, .02, -.071], [.076, .124, -.116]]) {
        const plush = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), white);
        plush.position.set(0, y, z);
        held.add(plush);
      }
      const beak = cyl(0, .026, .048, lambert("#dda247"), 0, .118, -.195);
      beak.rotation.x = -Math.PI / 2;
      held.add(beak, box(.02, .019, .014, dark, -.039, .142, -.177), box(.02, .019, .014, dark, .039, .142, -.177));
    } else if (accId === "watering-can") {
      const green = lambert("#6aa78e");
      const handle = new THREE.Mesh(new THREE.TorusGeometry(.095, .014, 7, 16), green);
      handle.position.set(0, -.04, 0); handle.rotation.y = Math.PI / 2;
      const spout = cyl(.015, .023, .191, green, 0, -.115, -.181);
      spout.rotation.x = -.98;
      held.add(cyl(.106, .094, .16, green, 0, -.145, -.072), handle, spout,
        cyl(.042, .026, .028, lambert("#a3cfb8"), 0, -.065, -.255));
    } else {
      const metal = lambert("#c9d6df");
      held.rotation.z = -.23;
      held.add(cyl(.023, .024, .195, dark, 0, .036, 0));
      for (let i = 0; i < 4; i++) {
        const wire = new THREE.Mesh(new THREE.TorusGeometry(.063, .006, 6, 16), metal);
        wire.position.y = .24; wire.scale.y = 1.9; wire.rotation.y = i * Math.PI / 4;
        held.add(wire);
      }
    }
    arms[1].add(held);
  } else if (accId === "drone") {
    // ドローンの操縦: 手に送信機、肩の上にドローン
    const tx = new THREE.Group();
    tx.position.set(0, -0.6, -0.08);
    tx.add(box(0.16, 0.03, 0.1, dark), box(0.01, 0.08, 0.01, dark, -0.06, 0.05, 0.04), box(0.01, 0.08, 0.01, dark, 0.06, 0.05, 0.04));
    arms[1].add(tx);
    // ドローン（クアッドコプター）。プロペラが回り、上下にゆれる
    drone = new THREE.Group();
    drone.add(box(0.16, 0.05, 0.16, lambert("#eceff1")), box(0.08, 0.03, 0.03, dark, 0, -0.035, -0.08));
    const rotors = [];
    for (const [ax, az] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const arm = box(0.2, 0.015, 0.02, dark, ax * 0.08, 0, az * 0.08);
      arm.rotation.y = ax * az > 0 ? -Math.PI / 4 : Math.PI / 4;
      const rotor = cyl(0.075, 0.075, 0.004, lambert("#9aa4ad", { transparent: true, opacity: 0.55 }), ax * 0.14, 0.03, az * 0.14);
      drone.add(arm, rotor); rotors.push(rotor);
    }
    drone.position.set(0.5, 2.1, 0.15);
    drone.userData.rotors = rotors;
    p.add(drone);
  }
  // 衣装で胴の形が変わっても、頭には同じ表情を付ける。
  let faceMesh;
  {
    const faceGeo = faceShape ??= sharedPart(sculptHeadGeo(new THREE.SphereGeometry(0.1348, 24, 18, Math.PI * 1.5 - 1.01, 2.02, Math.PI * 0.28, Math.PI * 0.46)));
    const faceMat = new THREE.MeshLambertMaterial({
      map: faceTexture("normal"),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.y = 1.65;
    faceMesh.scale.set(1.03, 1.04, 1.0);
    faceMesh.userData.keepColor = true;
    faceMesh.userData.shadowSet = true;
    p.add(faceMesh);
    // ちょこんと上品な小さな丸い鼻（マスク着用時は突き抜け防止のため出さない）
    if (accId !== "mask") {
      const noseCol = new THREE.Color(SKIN_COLORS[look.skin].c).lerp(new THREE.Color("#e07866"), 0.28);
      const nose = new THREE.Mesh(noseShape ??= sharedPart(new THREE.SphereGeometry(0.0115, 10, 8)), lambert(noseCol));
      nose.position.set(0, 1.637, -0.134);
      nose.scale.set(1.15, 0.80, 0.62);
      p.add(nose);
    }
  }
  // 衣装の袖口や手に持つ小物をひじグループへ移し、ひじを曲げたときに手とズレないようにする
  for (const arm of arms) {
    const elbow = arm.userData.elbow;
    if (!elbow) continue;
    for (const c of [...arm.children]) {
      if (c !== elbow && c.position.y < -0.34) {
        arm.remove(c);
        c.position.y += 0.27;
        elbow.add(c);
      }
    }
  }
  softenPersonLook(p);
  p.userData.style = encodeLook(base, look);
  p.userData.base = base;
  // 全身 → 上半身 → 頭 の入れ子にする（お辞儀や寝転がるため）。ドローンは体の動きと関係なく浮かせておく
  const rig = rigPerson(p, legs, arms, drone ? [drone] : [], faceMesh);
  for (const joint of [rig.upper, rig.head, ...arms, ...legs]) {
    const panel = joint.userData.elbow?.userData.hangingSleeve;
    if (panel) stitchParts(panel);
    if (joint.userData.ankle) stitchParts(joint.userData.ankle);
    if (joint.userData.elbow) stitchParts(joint.userData.elbow);
    if (joint.userData.knee) stitchParts(joint.userData.knee);
    stitchParts(joint);
  }
  p.userData.rig = rig;
  rig.head.scale.setScalar(1.28); // 案B: 頭をコロンと少し大きく（帽子や髪・耳・メガネも一緒に首の付け根を中心に拡大）
  // ジェスチャー: { id, t0 }（t0 は performance.now() の秒）。同じ id と t0 なら誰の画面でも同じ動きになる
  p.userData.gesture = null;
  p.userData.playGesture = (id, t0 = performance.now() / 1000) => { p.userData.gesture = { id, t0 }; };
  p.userData.stopGesture = () => { p.userData.gesture = null; };
  p.userData.gestureActive = () => !!p.userData.gesture && !gestureDone(p.userData.gesture, performance.now() / 1000);

  // 歩きの姿勢（phase・amp は動物と同じ意味）。rideHalfWidth に乗る動物の胴の半分の幅を渡すと、またがる姿勢になる
  // extra: { air, vy, lookYaw, lookPitch }（省略可。ジャンプ・着地・NPCの振り向きに使用）
  const idleSeed = Math.random() * Math.PI * 2;
  let lastT = performance.now() / 1000;
  let smoothAmp = 0, smoothAir = 0, landBounce = 0;
  let smoothLookY = 0, smoothLookX = 0;
  let prevAir = false, prevVy = 0;

  const walkPose = p.userData.walkPose = {};
  p.userData.animate = (phase, amp, rideHalfWidth = 0, extra = null, recorded = null) => {
    const now = performance.now() / 1000;
    const dt = Math.min(0.05, Math.max(0.001, now - lastT));
    lastT = now;

    if (drone) {
      drone.position.y = 2.1 + Math.sin(now * 1.7) * 0.06;
      drone.rotation.z = Math.sin(now * 1.3) * 0.05;
      for (const r of drone.userData.rotors) r.rotation.y = now * 40;
    }

    // 待機 ↔ 歩き ↔ 走り・ジャンプ・視線の切り替わりをフレームレート非依存でなめらかに補間
    const targetAmp = rideHalfWidth ? 0 : Math.max(0, amp || 0);
    // 再生中の速度や一時停止の長さにかかわらず、描画した姿勢を使う。
    smoothAmp = recorded?.amp ?? THREE.MathUtils.damp(smoothAmp, targetAmp, targetAmp > smoothAmp ? 12 : 9, dt);
    const isAir = !!(extra?.air && !rideHalfWidth);
    const swoop = extra?.swoopPose || 0;
    const vy = extra?.vy || 0;
    if (prevAir && !isAir) landBounce = Math.min(1, Math.max(0.35, Math.abs(prevVy) / 9));
    prevAir = isAir; prevVy = vy;
    smoothAir = recorded?.jump ?? THREE.MathUtils.damp(smoothAir, isAir ? 1 : 0, 14, dt);
    landBounce = recorded?.landing ?? THREE.MathUtils.damp(landBounce, 0, 11, dt);

    const hasLook = extra && typeof extra.lookYaw === "number";
    const idleYaw = Math.sin(now * 0.52 + idleSeed) * 0.13 * Math.sin(now * 0.21 + idleSeed * 1.7);
    const idlePitch = Math.sin(now * 0.78 + idleSeed) * 0.032;
    const targetLookY = hasLook ? THREE.MathUtils.clamp(extra.lookYaw, -0.68, 0.68) : (smoothAmp < 0.05 ? idleYaw : 0);
    const targetLookX = hasLook ? THREE.MathUtils.clamp(extra.lookPitch || 0, -0.25, 0.25) : (smoothAmp < 0.05 ? idlePitch : 0);
    smoothLookY = recorded?.lookY ?? THREE.MathUtils.damp(smoothLookY, targetLookY, hasLook ? 7 : 3.5, dt);
    smoothLookX = recorded?.lookX ?? THREE.MathUtils.damp(smoothLookX, targetLookX, 5, dt);

    // 基準姿勢をリセットしてから自然な待機・歩行・走行・ジャンプを組み立てる
    rig.body.position.set(0, 0, 0); rig.body.rotation.set(0, 0, 0);
    rig.upper.position.y = 0.86; rig.upper.rotation.set(0, 0, 0); rig.upper.scale.set(1, 1, 1);
    rig.head.rotation.set(0, 0, 0);

    const breath = recorded?.breath ?? Math.sin(now * 2.1 + idleSeed);
    walkPose.amp = smoothAmp;
    walkPose.jump = smoothAir;
    walkPose.landing = landBounce;
    walkPose.lookX = smoothLookX;
    walkPose.lookY = smoothLookY;
    walkPose.breath = breath;
    for (const leg of legs) leg.userData.ankle.rotation.x = 0;
    if (rideHalfWidth && extra?.seatZ != null) {
      poseCycling(legs, extra);
      rig.upper.rotation.x = -.48;
      rig.head.rotation.set(.41 + smoothLookX * .5, smoothLookY * .6, 0);
      for (const a of arms) {
        a.rotation.set(.76, 0, Math.sign(a.position.x) * .024);
        a.userData.elbow.rotation.set(.75, 0, 0);
      }
    } else if (rideHalfWidth && extra?.bird) {
      // ワシは肩の後ろに腰を下ろす。飛び立つ間は膝を高く、飛行中も靴を後ろへ引く。
      const boarding = extra.boarding ?? 0;
      const spread = .99 + .356*boarding;
      for (const l of legs) {
        const s = Math.sign(l.position.x);
        l.rotation.set(.54,0,s*spread);
        const {knee,ankle} = l.userData;
        knee.rotation.set(-.56-.378*boarding,0,s*(.061+.272*boarding));
        knee.quaternion.premultiply(hipInverse.copy(l.quaternion).invert());
        ankle.rotation.x = .362 + .401*boarding;
      }
      for (const a of arms) {
        a.rotation.set(.448,0,-Math.sign(a.position.x)*.072);
        a.userData.elbow.rotation.set(.355,0,0);
      }
      rig.upper.rotation.set(-.16-extra.lean,0,0);
      rig.head.rotation.set(smoothLookX*.5+extra.lean*.74,smoothLookY*.61,0);
    } else if (rideHalfWidth) {
      // 脚は胴の両側へ斜め下に開き、少し前へ。腕は前に出して手綱を持つ形
      const spread = Math.asin(Math.min(.892, (rideHalfWidth - .072) / .37));
      const press = extra?.press ?? 0;
      legs.forEach((l, i) => {
        const s = i ? 1 : -1;
        l.rotation.set(.49 + .38*press, 0, s * spread);
        const {knee,ankle} = l.userData;
        knee.rotation.set(.07 - .38*press, 0, s*.105);
        knee.quaternion.premultiply(hipInverse.copy(l.quaternion).invert());
        ankle.rotation.x = .36*press;
      });
      arms.forEach((a, i) => {
        a.rotation.set(.46 + breath*.02 + .103*press, 0, (i ? -1 : 1) * .105);
        a.userData.elbow?.rotation.set(.48 - .15*press, 0, 0);
      });
      const lean = extra?.lean ?? 0, sway = extra?.sway ?? 0;
      rig.upper.rotation.set(-.135 - lean + breath*.018, 0, sway);
      rig.head.rotation.set(smoothLookX*.5 + lean*.76, smoothLookY*.6, -sway*.62);
    } else {
      const runFactor = THREE.MathUtils.clamp((smoothAmp - 0.34) / 0.30, 0, 1);
      const groundWeight = 1 - smoothAir;
      const idleWeight = THREE.MathUtils.clamp(1 - smoothAmp / 0.12, 0, 1) * groundWeight;

      // 歩行・走行（ひざの自然な屈伸＋控えめな上下バウンス＋ひじを曲げた腕振り）
      const strideAmp = smoothAmp * groundWeight;
      rig.body.position.y = poseStride(legs, phase, strideAmp, smoothAir, vy, landBounce, isAir);

      arms.forEach((a, i) => {
        const s = i ? -1 : 1; // i=0:左(-x), i=1:右(+x)
        const swing = Math.sin(phase) * s;
        // 走るときは肩をやや前寄りに振り、ひじをしっかり曲げて手が体にしっかり付いてくるようにする
        const walkArmX = -swing * strideAmp * (0.72 + 0.25 * runFactor) + 0.16 * runFactor * groundWeight;
        const idleArmZ = (i ? 1 : -1) * (0.045 + breath * 0.012) * idleWeight;
        const walkArmZ = (i ? 1 : -1) * (0.05 + 0.06 * runFactor) * Math.min(1, strideAmp * 3);
        const airArmZ = (i ? 1 : -1) * 0.38 * smoothAir;
        const airArmX = (0.28 + THREE.MathUtils.clamp(vy * 0.04, -0.30, 0.30)) * smoothAir;
        a.rotation.set(THREE.MathUtils.lerp(walkArmX + airArmX, -.78, swoop), 0,
          THREE.MathUtils.lerp(idleArmZ + walkArmZ + airArmZ, (i ? 1 : -1)*.65, swoop));

        // ひじの曲がり（正で前上方向へ曲げる）: 待機は軽く、歩きは前振り時に曲がり、走りはしっかりランナー姿勢
        const moveScale = Math.min(1, strideAmp * 2.5);
        const walkElbow = (0.18 + Math.max(0, -swing) * 0.34) * moveScale;
        const runElbow = (0.78 + Math.max(0, -swing) * 0.32) * runFactor * groundWeight;
        const elbowBend = 0.08 * idleWeight + Math.max(walkElbow, runElbow) + 0.32 * smoothAir;
        a.userData.elbow?.rotation.set(THREE.MathUtils.lerp(elbowBend,.18,swoop), 0, 0);
      });

      rig.upper.position.y = 0.86 + breath * 0.006 * idleWeight;
      rig.upper.scale.y = 1 + breath * 0.010 * idleWeight;

      // 上半身の前傾・控えめな腰のひねり・着地の沈み込み
      const leanForward = -(strideAmp * (0.06 + 0.16 * runFactor) + landBounce * 0.08 + smoothAir * 0.06);
      const twistY = Math.sin(phase) * strideAmp * (0.08 + 0.05 * runFactor);
      const swayZ = Math.sin(phase) * strideAmp * 0.020;
      rig.upper.rotation.set(leanForward - .32*swoop, twistY*(1-swoop), swayZ);

      // 頭: 歩きのひねりを打ち消して前を安定して見つつ、待機時の見回しやNPC振り向きを反映
      rig.head.rotation.set(
        smoothLookX + strideAmp * (0.05 + 0.12 * runFactor) + landBounce * 0.08,
        smoothLookY - twistY * 0.65,
        -swayZ * 0.5,
      );
    }

    if (rideHalfWidth && extra?.gripY != null) {
      // 持ち手を肩から見た座標に戻し、二の腕と前腕の長さから肘の角度を求める。
      const a=.27, b=.296;
      hipInverse.copy(rig.upper.quaternion).invert();
      for (const arm of arms) {
        const side = Math.sign(arm.position.x);
        grip.set(side*.166,extra.gripY,extra.gripZ).sub(rig.upper.position)
          .applyQuaternion(hipInverse).sub(arm.position);
        const length=THREE.MathUtils.clamp(grip.length(),b-a+.0001,a+b-.0001);
        const reach=Math.atan2(-grip.z,Math.hypot(grip.x,grip.y));
        const roll=.5*Math.atan2(grip.x,-grip.y);
        gripRoll.set(0,0,Math.sin(roll),Math.cos(roll));
        arm.rotation.set(reach-Math.acos((a*a+length*length-b*b)/(2*a*length)),0,0);
        arm.quaternion.premultiply(gripRoll);
        // 肩と持ち手を結ぶ軸の周りで肘を外に逃がし、手の位置は保つ。
        const opening=.50+.28*THREE.MathUtils.smoothstep(length,.27,.52);
        gripRoll.setFromAxisAngle(grip.normalize(),-side*opening);
        arm.quaternion.premultiply(gripRoll);
        arm.userData.elbow.rotation.set(Math.acos((length*length-a*a-b*b)/(2*a*b)),0,0);
      }
    }

    // ジェスチャーは基本の姿勢の上に重ねる。終わったら消す
    if (p.userData.gesture && gestureDone(p.userData.gesture, now)) p.userData.gesture = null;
    applyGesture(rig, p.userData.gesture, now, !!rideHalfWidth);
    // 振袖のたもとは前腕の外側から下に垂らす。
    if (outfit === "furisode") for (const arm of arms) {
      const elbow = arm.userData.elbow;
      elbow.userData.hangingSleeve.quaternion.copy(rig.body.quaternion)
        .multiply(rig.upper.quaternion).multiply(arm.quaternion).multiply(elbow.quaternion).invert();
    }
  };
  p.userData.seatOffset = 0.86; // 座ったとき、腰（脚の付け根）から足元までの高さ
  return p;
}

// 案内役のシオリさん: ほかの人と見分けられるよう、着替えの一覧にない「案内のケープ」と「野帳かばん」を足す。
// 着替えの一覧（保存の番号）は変えない。色は CLOTH_COLORS の中から使う
const SHIORI_LOOK = encodeLook("kankyo", {
  outfit: oi(OUTFITS, "tshirt"), hat: 0, acc: 0, hair: oi(HAIRSTYLES, "tied"),
  top: 1, pants: 2, shoes: 2, hairC: 1, skin: 0, boots: 0,
});
export function makeShiori({ bagInFront = false } = {}) {
  const p = makePerson(SHIORI_LOOK);
  const upper = p.userData.rig?.upper || p;
  const oy = p.userData.rig ? -0.86 : 0; // upper の基準高さ(HIP=0.86)に合わせる
  const gear = new THREE.Group();
  const brown = lambert("#714f36"), gold = lambert("#e5b659");

  guideCape(gear, oy);

  // 野帳かばん: 肩紐はケープの下から腰へだけ通し（ケープ貫通ゼロ）、かばん本体は左腕と干渉しない左後ろ腰へ
  // 並木で野帳を取り出すときだけ、かばんを体の前へ回す。
  const bagX = bagInFront ? -0.153 : -0.205, bagZ = bagInFront ? -0.184 : 0.085;
  function strap(sign) {
    const pts = [[.068,1.23,.129*sign],[-.062,1.106,.138*sign],[-.155,1.018,.128*sign]];
    if (sign * bagZ < 0) pts.push([-.196,.972,.086*sign],[-.201,.968,0]);
    pts.push([bagX,.968,bagZ]);
    const path = new THREE.CatmullRomCurve3(pts.map(([x,y,z])=>new THREE.Vector3(x,y+oy,z)));
    return new THREE.Mesh(new THREE.TubeGeometry(path,15,.016,7),brown);
  }
  const flap = lambert("#9b6c42");
  const face = bagInFront ? -1 : 1;
  gear.add(
    strap(1), strap(-1),
    rbox(bagInFront ? .225 : .19, .18, .084, brown, bagX, .92 + oy, bagZ, .026, 2),
    rbox(bagInFront ? .231 : .196, .092, .03, flap, bagX, .966 + oy, bagZ + face*.038, .013, 2),
    rbox(.046,.067,.012,brown,bagX,.926+oy,bagZ+face*.053,.005,1),
    rbox(.029,.022,.016,gold,bagX,.914+oy,bagZ+face*.061,.006,1),
    rbox(.139,.041,.037,lambert("#547851"),bagX,.999+oy,bagZ,.006,1),
    rbox(.126,.015,.029,lambert("#f8e1ac"),bagX,1.014+oy,bagZ,.005,1),
  );
  if (bagInFront) {
    // 野帳のしおりとかぶせのステッチ。金具の下には糸を出さない。
    const thread = lambert("#ebc18d");
    gear.add(rbox(.016,.035,.009,lambert("#bf5633"),bagX+.039,1.022+oy,bagZ-.018,.002,1));
    for (const s of [-1,1]) {
      for (let i=0;i<5;i++) gear.add(box(.010,.003,.002,thread,bagX+s*(.035+.016*i),.931+oy,bagZ-.054));
      gear.add(rbox(.010,.005,.009,thread,bagX+s*.029,.981+oy,bagZ-.053,.002,1));
    }
  }
  softenPersonLook(gear);
  stitchParts(gear);
  upper.add(gear);
  return p;
}
