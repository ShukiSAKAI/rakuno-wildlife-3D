import * as THREE from "three";
import { cut } from "./tailoring.js";

const items = (entries) => entries.map(([id, name]) => name ? { id, name } : { id, legacy: true });
export const EXTRA_OUTFITS = items([
  ["qipao", "チャイナドレス"], ["hanbok", "韓服"], ["ao-dai", "アオザイ"], ["sari", "サリー"],
  ["kilt", "キルトの装い"], ["flamenco", "フラメンコ衣装"], ["poncho", "アンデス風ポンチョ"],
  ["yukata", "花柄の浴衣"], ["furisode", "振袖"], ["hakama", "卒業式の袴"], ["haori", "羽織袴"],
  ["jinbei", "甚平"], ["happi", "牛マークの法被"], ["samue", "作務衣"],
  ["sailor", "セーラー襟のワンピース"], ["retro", "花柄のレトロワンピース"],
  ["duffle", "ダッフルコート"], ["rain-poncho"], ["tennis", "テニス風コーデ"],
  ["picnic", "森のピクニック服"], ["cafe", "カフェ店員コーデ"], ["pajamas", "星柄のパジャマ"],
  ["ranger", "森林レンジャー"], ["shepherd", "羊飼い風コーデ"], ["mountain", "マウンテンパーカー"],
  ["trench", "ロングトレンチ"], ["shell", "二枚貝の鎧"], ["onigiri", "おにぎり"], ["snowbird"],
  ["ainu-attus", "アットゥㇱ（樹皮衣）"], ["ainu-ruunpe", "ルウンペ（木綿衣）"], ["ainu-chijiri", "チヂリ（刺しゅう衣）"],
]);
export const EXTRA_HATS = items([
  ["panda-ears", "パンダ耳のカチューシャ"], ["rabbit-knit", "ウサギ耳のニット帽"], ["eggshell", "卵の殻の帽子"],
  ["ainu-matanpusi", "マタンプシ（鉢巻）"],
]);
export const EXTRA_HAIR = items([
  ["twintails", "低めのツインテール"], ["outward-bob", "外はねボブ"], ["double-bun", "二つのお団子"], ["center-part"],
]);
export const EXTRA_ACCESSORIES = items([
  ["umbrella", "透明なビニール傘"], ["bird-plush", "小鳥のぬいぐるみ"], ["watering-can", "じょうろ"], ["whisk", "大きな泡立て器"],
  ["ainu-tamasai", "タマサイ（首飾り）"], ["ainu-tekunpe", "テクンペ（手甲）"], ["ainu-saranip", "サラニプ（編み袋）"],
]);

// 上着、下の色、靴の色。帽子・小物・履物は、組み合わせたいものだけ指定する。
export const OUTFIT_COLORS = {
  tshirt: ["白", "紺", "白"], coverall: ["緑", "緑", "茶", "straw", "none", "boots"],
  labcoat: ["白", "灰", "黒", "none", "stethoscope"], apron: ["白", "灰", "白", "hygiene", "mask"],
  fieldvest: ["オリーブ", "ベージュ", "茶", "bush", "binoculars"], safety: ["灰", "紺", "黒", "cap"],
  scrubs: ["青緑", "青緑", "白", "scrubcap"], hoodie: ["明るい灰", "黒", "白"], work: ["茶", "オリーブ", "茶"],
  coat: ["茶", "黒", "茶", "knit"], waders: ["紺", "オリーブ", "緑", "none", "dipnet", "boots"],
  cardigan: ["ピンク", "ベージュ", "茶"], striped: ["紺", "ベージュ", "白"], denim: ["紺", "黒", "白"],
  layered: ["青緑", "ベージュ", "白"], fleece: ["茶", "黒", "茶"], quilted: ["オリーブ", "紺", "茶"],
  windbreaker: ["空色", "黒", "白", "cap"], holstein: ["赤", "白", "黒"], carrot: ["オレンジ", "緑", "茶"],
  hero: ["紺", "紺", "赤"], gothic: ["黒", "黒", "黒", "ribbon-black"], maid: ["黒", "黒", "黒", "headdress"],
  suit: ["灰", "灰", "黒"], dress: ["赤", "赤", "黒"],
  qipao: ["赤", "赤", "黒"], hanbok: ["白", "深紅", "白"], "ao-dai": ["青緑", "白", "白"],
  sari: ["深紅", "深紅", "茶"], kilt: ["緑", "黒", "黒"], flamenco: ["赤", "黒", "黒"],
  poncho: ["茶", "ベージュ", "茶"], yukata: ["紺", "紺", "赤", "none", "none", "zori"],
  furisode: ["ピンク", "ピンク", "赤", "ribbon-red", "none", "zori"],
  hakama: ["深紅", "紺", "黒", "ribbon-red", "none", "zori"], haori: ["黒", "灰", "黒", "none", "none", "zori"],
  jinbei: ["紺", "紺", "茶", "none", "none", "zori"], happi: ["紺", "黒", "黒", "none", "none", "zori"],
  samue: ["紺", "紺", "茶", "none", "none", "zori"], sailor: ["紺", "紺", "黒"], retro: ["ベージュ", "茶", "茶"],
  duffle: ["ベージュ", "紺", "茶", "knit"], tennis: ["白", "白", "白", "cap"], picnic: ["緑", "ベージュ", "茶", "straw"],
  cafe: ["白", "茶", "黒"], pajamas: ["空色", "空色", "白"], ranger: ["オリーブ", "茶", "茶", "bush", "binoculars"],
  shepherd: ["茶", "オリーブ", "茶", "straw"], mountain: ["赤", "黒", "黒", "cap"],
  trench: ["ベージュ", "黒", "茶"], shell: ["青緑", "灰", "白"], onigiri: ["白", "黒", "白"],
  "ainu-attus": ["ベージュ", "茶", "茶", "ainu-matanpusi"],
  "ainu-ruunpe": ["紺", "黒", "黒", "none", "ainu-tamasai"],
  "ainu-chijiri": ["黒", "紺", "茶", "none", "ainu-tekunpe"],
};

// 実物の色を一つに決めるのではなく、ゲームで着やすい配色を数案用意する。
export const OUTFIT_VARIANTS = {
  qipao: [["紺と金の縁取り", "紺", "紺", "黒"], ["青緑と金の縁取り", "青緑", "青緑", "茶"]],
  hanbok: [["青緑と白", "青緑", "白", "白"], ["淡い桃色と紺", "ピンク", "紺", "白"]],
  "ao-dai": [["白のアオザイ", "白", "白", "白"], ["深紅に白いパンツ", "深紅", "白", "白"]],
  sari: [["紺と金の縁取り", "紺", "紺", "茶"], ["青緑と金の縁取り", "青緑", "青緑", "茶"]],
  kilt: [["赤いタータン", "深紅", "黒", "黒"]],
  flamenco: [["深紅と黒", "深紅", "黒", "黒"]],
  poncho: [["紺の織り柄", "紺", "ベージュ", "茶"]],
  yukata: [["白地に花柄", "白", "白", "茶"]],
  furisode: [["深紅に赤いリボン", "深紅", "深紅", "赤"]],
  hakama: [["白い着物と紺の袴", "白", "紺", "黒"]],
  haori: [["紺の羽織と灰色の袴", "紺", "灰", "黒"]],
  jinbei: [["灰の甚平", "灰", "灰", "茶"]],
  happi: [["赤い法被", "赤", "黒", "黒"]],
  samue: [["茶の作務衣", "茶", "茶", "茶"]],
  "ainu-ruunpe": [["黒地に布模様", "黒", "紺", "黒"]],
  "ainu-chijiri": [["紺地に刺しゅう", "紺", "黒", "茶"]],
};

// 平面の布や糸の線を一つのメッシュにまとめる。
function addTrim(parent, paths, width, depth, material) {
  const vertices = [];
  for (const points of paths) {
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1], [x1, y1] = points[i];
      const angle = Math.atan2(y1 - y0, x1 - x0);
      const dx = Math.cos(angle) * width / 2, dy = Math.sin(angle) * width / 2;
      const a = [x0 - dx - dy, y0 - dy + dx, depth];
      const b = [x0 - dx + dy, y0 - dy - dx, depth];
      const c = [x1 + dx + dy, y1 + dy - dx, depth];
      const d = [x1 + dx - dy, y1 + dy + dx, depth];
      vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  const trim = new THREE.Mesh(geometry, material);
  parent.add(trim);
  return trim;
}

// 模様の頂点は肩からの距離で描いている。前腕に縫い付けるときは肘を原点にする。
function cuffTrim(arm, paths, width, depth, material) {
  const elbow = arm.userData.elbow;
  addTrim(elbow, paths, width, depth, material).position.y = -elbow.position.y;
}

const trimMat = (color) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
const mirrorPaths = (path) => [path, path.map(([x, y]) => [-x, y])];
const squareCurl = (x, y, size) => [[0, -1], [1, -1], [1, 1], [-1, 1], [-1, -.38], [.38, -.38], [.38, .39], [-.36, .39]]
  .map(([dx, dy]) => [x + dx * size, y + dy * size]);

function addAinuRobe(id, person, arms, { box, top, color }) {
  const attus = id === "ainu-attus", ruunpe = id === "ainu-ruunpe";
  const hem = attus ? .51 : .42;
  const height = 1.47 - hem;
  person.add(box(.455, height, .30, top, 0, hem + height / 2, 0));
  const border = trimMat(attus ? "#202e47" : "#d7d8bf");
  const thread = trimMat(attus ? "#e5cf9a" : ruunpe ? "#a7434a" : "#e0a397");
  const foot = [[-.206, hem + .055], [.206, hem + .055]];
  const neck = [[-.135, 1.467], [.025, 1.25], [.025, hem + .055]];
  const overlap = [[.13, 1.467], [.025, 1.25]];
  const front = [foot, neck, overlap, ...mirrorPaths(squareCurl(.128, hem + .179, .062))];
  const back = [foot, ...mirrorPaths(squareCurl(.10, 1.23, .082)), ...mirrorPaths(squareCurl(.115, hem + .17, .071))];
  if (ruunpe) {
    front.push(...mirrorPaths(squareCurl(.137, 1.12, .057)));
    back.push(...mirrorPaths(squareCurl(.117, .96, .075)));
  }
  if (attus) {
    const weave = trimMat(new THREE.Color(color).multiplyScalar(.88));
    const ribs = Array.from({ length: 15 }, (_, i) => [[(i - 7) * .029, hem + .025], [(i - 7) * .029, 1.445]]);
    for (const side of [-1, 1]) addTrim(person, ribs, .003, side * .151, weave);
  }
  const width = attus ? .03 : ruunpe ? .043 : .008;
  for (const [paths, side] of [[front, -1], [back, 1]]) {
    addTrim(person, paths, width, side * .153, border);
    if (attus || ruunpe) addTrim(person, paths, .007, side * .155, thread);
    else {
      const stitch = paths.map((path) => path.map(([x, y]) => [x * .87, y + .02]));
      addTrim(person, stitch, .006, side * .155, thread);
    }
  }
  for (const arm of arms) {
    const elbow = arm.userData.elbow;
    // 肘を丸く包み、曲げたときも二の腕と袖口の間に隙間を作らない。
    arm.add(cut(top, [
      [-.332,.055,.052,.85],[-.31,.08,.076,.93],[-.27,.088,.087],
      [-.03,.092,.09],[.018,.082,.082],[.043,.054,.055],[.052,.012,.012],
    ],-.14,.32));
    elbow.add(cut(top, [
      [-.228,.088,.087,.92],[-.223,.09,.088],[-.08,.09,.088],
      [0,.087,.086],[.045,.072,.07,.92],[.063,.052,.05,.85],
    ],-.105,.23));
    for (const side of [-1, 1]) {
      cuffTrim(arm, [[[-.072, -.47], [.072, -.47]], squareCurl(0, -.407, .036)], width * .73, side * .090, border);
      cuffTrim(arm, [[[-.073, -.454], [.073, -.454]]], .006, side * .092, thread);
    }
  }
}

export function addAinuHeadband(person, box, lambert) {
  const fabric = lambert("#263954");
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.147, .148, .052, 24, 1, true), fabric);
  band.position.y = 1.694;
  band.scale.z = 1.05;
  person.add(band);
  const knot = box(.074, .047, .037, fabric, 0, 1.689, .153);
  person.add(knot);
  for (const side of [-1, 1]) {
    const tail = box(.032, .152, .017, fabric, side * .033, 1.624, .184);
    tail.rotation.z = side * .35;
    person.add(tail);
  }
  const marks = mirrorPaths(squareCurl(.032, 1.693, .018));
  addTrim(person, marks, .005, -.157, trimMat("#ecdcb0"));
}

export function addAinuAccessory(id, person, arms, { box, lambert }) {
  if (id === "ainu-tamasai") {
    const colors = ["#287488", "#507ca7", "#1f535e", "#bd6b4d", "#e5dac2"].map((color) => lambert(color));
    const cord = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-.102, 1.476, .03), new THREE.Vector3(-.143, 1.37, -.158),
      new THREE.Vector3(0, 1.227, -.192), new THREE.Vector3(.143, 1.37, -.158), new THREE.Vector3(.102, 1.476, .03),
    ]);
    person.add(new THREE.Mesh(new THREE.TubeGeometry(cord, 24, .005, 5, false), lambert("#544235")));
    for (let i = 1; i < 17; i++) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(i === 8 ? .029 : .015 + .003 * (i % 3), 8, 6), colors[i % colors.length]);
      bead.position.copy(cord.getPointAt(i / 17));
      person.add(bead);
    }
  } else if (id === "ainu-tekunpe") {
    const fabric = lambert("#242e42"), embroidery = trimMat("#edcda4");
    for (const arm of arms) {
      arm.add(box(.14, .115, .147, fabric, 0, -.533, 0), box(.10, .06, .019, fabric, 0, -.588, -.061));
      cuffTrim(arm, [squareCurl(0, -.536, .037)], .006, -.076, embroidery);
    }
  } else if (id === "ainu-saranip") {
    const bag = new THREE.Group();
    bag.position.set(.065, -.77, -.019);
    const fibers = lambert("#b48756");
    const pouch = new THREE.Mesh(new THREE.SphereGeometry(.128, 10, 8), fibers);
    pouch.scale.set(.84, 1.14, .48);
    bag.add(pouch, box(.126, .024, .07, fibers, 0, .108, 0));
    const handle = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-.06, .10, 0), new THREE.Vector3(-.067, .19, 0),
      new THREE.Vector3(-.018, .211, 0), new THREE.Vector3(.065, .153, 0), new THREE.Vector3(.06, .10, 0),
    ]);
    bag.add(new THREE.Mesh(new THREE.TubeGeometry(handle, 14, .011, 5, false), lambert("#75573c")));
    const weave = trimMat("#e1bd82");
    for (const side of [-1, 1]) {
      const rows = Array.from({ length: 7 }, (_, i) => {
        const y = -.084 + i * .026;
        return [[-.057, y], [-.028, y + .008], [0, y], [.028, y + .008], [.057, y]];
      });
      addTrim(bag, rows, .009, side * .056, weave);
    }
    arms[1].add(bag);
  }
}

// 服の布や留め具に使う形。腕に付ける部品は袖と一緒に動く。
export function addCollectionOutfit(id, p, arms, { box, lambert, top, pants, color, white, dark }) {
  if (id.startsWith("ainu-")) {
    addAinuRobe(id, p, arms, { box, top, color });
    return;
  }
  const accent = lambert("#dac18b"), red = lambert("#963a53"), light = lambert(new THREE.Color(color).lerp(new THREE.Color("#fff"), .38));
  const contrast = lambert(new THREE.Color(color).multiplyScalar(.58));
  const b = (x, y, z, w, h, d, mat = top) => box(w, h, d, mat, x, y, z);
  const front = (x, y, w, h, mat = accent, z = -.153) => b(x, y, z, w, h, .019, mat);
  const tilt = (mesh, angle) => { mesh.rotation.z = angle; return mesh; };
  const taper = (hi, lo, bottom, upper, mat = top, depth = .6, sides = 12) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(hi, lo, upper - bottom, sides), mat);
    mesh.position.y = (upper + bottom) / 2; mesh.scale.z = depth; p.add(mesh);
  };
  const sash = (y, mat = accent) => p.add(b(0, y, 0, .47, .10, .29, mat));
  const collar = (mat = white) => p.add(tilt(front(-.063, 1.389, .062, .19, mat, -.16), .55),
    tilt(front(.063, 1.389, .062, .19, mat, -.163), -.55));
  const pockets = (y, mat = contrast) => {
    for (const side of [-1, 1]) p.add(front(side * .127, y, .1, .09, mat));
  };
  const buttons = (n, mat = dark, x = .035) => {
    for (let i = 0; i < n; i++) p.add(front(x, 1.32 - i * .094, .027, .027, mat, -.176));
  };
  const cuffs = (mat, width = .158, length = .075) => {
    for (const arm of arms) arm.add(b(0, -.52, 0, width, length, .16, mat));
  };
  const pattern = (mat = light, motif = "diamond") => {
    const shape = new THREE.Shape();
    if (motif === "star") {
      for (let i = 0; i < 10; i++) {
        const angle = Math.PI / 2 + Math.PI * i / 5, radius = i % 2 ? .015 : .033;
        const point = [Math.cos(angle) * radius, Math.sin(angle) * radius];
        if (i === 0) shape.moveTo(...point); else shape.lineTo(...point);
      }
      shape.closePath();
    }
    for (const [x, y] of [[-.131, 1.31], [.123, 1.24], [-.066, 1.13], [.143, 1.054], [-.161, .986]]) {
      if (motif === "flower") {
        for (let i = 0; i < 4; i++) {
          const angle = i * Math.PI / 2;
          p.add(front(x + Math.cos(angle) * .022, y + Math.sin(angle) * .022, .025, .025, mat, -.172));
        }
        p.add(front(x, y, .019, .019, accent, -.184));
      } else if (motif === "star") {
        const star = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
        star.position.set(x, y, -.164); star.rotation.y = Math.PI;
        p.add(star);
      } else p.add(tilt(front(x, y, .051, .051, mat, -.172), Math.PI / 4));
    }
  };
  const pleats = (bottom, mat = contrast) => {
    for (let i = -2; i <= 2; i++) p.add(front(i * .073, (.94 + bottom) / 2, .026, .89 - bottom, mat, -.185));
  };
  const crossed = () => {
    p.add(tilt(front(-.047, 1.347, .07, .284, white), .66),
      tilt(front(.047, 1.347, .07, .284, contrast, -.17), -.66));
  };

  switch (id) {
    case "qipao":
      // 立ち襟と斜めの留め具。立体の裾は脇を開けるため前後に分ける。
      for (const side of [-1, 1]) p.add(b(0, .682, side * .107, .395, .49, .066));
      p.add(b(0, 1.49, 0, .244, .077, .217), tilt(front(.078, 1.378, .29, .022, accent), -.62));
      for (let i = 0; i < 3; i++) p.add(tilt(front(.08 + i * .045, 1.418 - i * .034, .065, .018, accent, -.172), .6));
      pattern(red);
      break;
    case "hanbok":
      taper(.215, .365, .23, 1.135, pants);
      p.add(b(0, 1.282, 0, .457, .375, .264),
        tilt(front(.034, 1.122, .15, .054, white, -.159), -.24),
        tilt(front(.08, 1.044, .037, .193, red, -.164), -.33));
      crossed(); cuffs(white, .162);
      break;
    case "ao-dai":
      for (const side of [-1, 1]) p.add(b(0, .568, side * .122, .353, .787, .061));
      p.add(b(0, 1.486, 0, .23, .082, .22), front(.154, .923, .024, .622, accent, -.16));
      break;
    case "sari":
      taper(.23, .275, .155, .991);
      p.add(tilt(front(.017, 1.22, .18, .59, light, -.172), -.67),
        tilt(front(.088, 1.243, .027, .56, accent, -.184), -.67),
        b(-.14, 1.104, .163, .145, .594, .061, light));
      sash(.97, accent); pleats(.24, light);
      break;
    case "kilt": {
      taper(.235, .324, .53, .98); pleats(.54);
      for (const y of [.62, .72, .82]) p.add(b(0, y, 0, .56, .02, .368, contrast));
      for (const x of [-.17, -.06, .07, .17]) p.add(front(x, .747, .014, .39, light, -.192));
      collar(); sash(.976, dark);
      p.add(front(0, .821, .11, .142, dark, -.214), front(0, .868, .069, .026, accent, -.228));
      break;
    }
    case "flamenco":
      taper(.216, .27, .59, 1.06);
      for (let i = 0; i < 3; i++) taper(.24 + i * .024, .33 + i * .022, .51 - i * .14, .705 - i * .14, i === 1 ? light : top);
      pattern(white); cuffs(light, .2, .11);
      break;
    case "poncho":
      taper(.222, .453, .89, 1.5, top, .65, 8);
      for (let i = 0; i < 3; i++) {
        const y = 1.02 + i * .107;
        p.add(b(0, y, 0, .79 - i * .103, .055, .53 - i * .067, i === 1 ? light : contrast));
      }
      for (let i = -4; i <= 4; i++) p.add(front(i * .065, .896, .022, .084, accent, -.28));
      break;
    case "yukata":
    case "furisode":
      taper(.223, .3, .16, 1.029); crossed(); sash(.975, red); pattern(light, "flower");
      p.add(b(0, .99, .165, .255, .127, .127, red));
      if (id === "furisode") for (const arm of arms) {
        const elbow = arm.userData.elbow;
        elbow.add(b(0, -.105, 0, .209, .273, .185));
        const panel = new THREE.Group();
        panel.position.set(Math.sign(arm.position.x)*.073, -.103, 0);
        panel.add(b(0, -.16, 0, .083, .34, .177), b(0, -.333, 0, .087, .063, .181, light));
        elbow.add(panel);
        elbow.userData.hangingSleeve = panel;
      }
      else cuffs(light, .197, .095);
      break;
    case "hakama":
    case "haori":
      taper(.215, .32, .17, .985, pants); pleats(.18, light); sash(.98, dark); crossed();
      if (id === "hakama") pattern(light);
      else {
        for (const side of [-1, 1]) p.add(front(side * .155, 1.139, .115, .628, top));
        p.add(front(0, 1.154, .157, .036, white, -.17));
      }
      break;
    case "jinbei":
    case "happi":
    case "samue":
      crossed(); sash(.922, id === "happi" ? dark : contrast);
      if (id === "jinbei") p.add(b(0, .758, 0, .394, .27, .23), front(.118, 1.087, .059, .019, white));
      else if (id === "samue") {
        pockets(1.05); cuffs(contrast);
      } else {
        for (const side of [-1, 1]) p.add(front(side * .15, 1.19, .049, .47, dark));
        p.add(b(0, 1.18, .145, .186, .123, .033, white), b(0, 1.153, .169, .112, .039, .016, light),
          b(-.09, 1.247, .151, .074, .031, .027, dark), b(.09, 1.247, .151, .074, .031, .027, dark));
      }
      break;
    case "sailor":
    case "retro":
    case "tennis":
    case "picnic": {
      const hem = id === "tennis" ? .583 : .456;
      taper(.221, .322, hem, .985, id === "tennis" ? white : top);
      sash(.969, id === "retro" ? red : contrast);
      if (id === "sailor") {
        collar(); p.add(b(0, 1.374, .145, .324, .176, .031, white), front(0, 1.258, .093, .046, red));
      } else if (id === "retro") {
        pattern(red, "flower");
        for (const arm of arms) arm.add(b(0, -.115, 0, .17, .184, .172, light));
      } else if (id === "tennis") {
        collar(); pleats(hem, light); buttons(2);
      } else {
        collar(); pattern(white);
        for (const y of [.57, .69, .79]) p.add(b(0, y, 0, .57, .028, .351, light));
        for (const x of [-.16, -.055, .055, .16]) p.add(front(x, .714, .024, .427, contrast, -.186));
      }
      break;
    }
    case "duffle":
    case "trench":
    case "mountain":
    case "ranger":
    case "shepherd":
    case "cafe":
    case "pajamas":
      if (id === "duffle") {
        p.add(b(0, .695, 0, .46, .49, .278), b(0, 1.455, .138, .3, .162, .145, contrast));
        for (let i = 0; i < 3; i++) p.add(front(0, 1.317 - i * .156, .184, .032, accent, -.159));
        pockets(1.02);
      } else if (id === "trench") {
        p.add(b(0, .625, 0, .488, .606, .289)); collar(contrast); sash(.984, contrast); buttons(4, dark, -.109); buttons(4, dark, .109);
        for (const arm of arms) arm.add(b(0, -.067, 0, .143, .041, .158, accent));
      } else if (id === "mountain") {
        p.add(b(0, 1.258, 0, .461, .392, .273, contrast), b(0, 1.459, .136, .27, .15, .15, top),
          front(0, 1.164, .021, .562, white, -.16)); cuffs(contrast); pockets(.971);
      } else if (id === "ranger") {
        collar(contrast); pockets(1.188); sash(.936, dark);
        for (const arm of arms) arm.add(b(0, -.09, -.075, .09, .069, .023, accent));
      } else if (id === "shepherd") {
        for (const side of [-1, 1]) {
          p.add(front(side * .14, 1.173, .163, .553, accent));
          for (const y of [1, 1.14, 1.28, 1.4]) p.add(front(side * .155, y, .09, .072, white, -.167));
        }
        cuffs(light); buttons(3);
      } else if (id === "cafe") {
        collar(); buttons(3); sash(.965, dark);
        p.add(front(0, .743, .378, .411, contrast, -.174), front(.061, .798, .137, .101, white, -.188));
      } else {
        collar(light); cuffs(light); pattern(accent, "star");
        p.add(front(.127, 1.275, .106, .109, light, -.16));
      }
      break;
    case "shell":
      for (const side of [-1, 1]) {
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 7), accent);
        shoulder.position.set(0, -.056, 0); shoulder.scale.set(1, .67, .75);
        arms[side === -1 ? 0 : 1].add(shoulder);
        p.add(tilt(front(side * .115, 1.267, .187, .241, light, -.169), side * .23));
      }
      sash(.969, contrast);
      break;
    case "onigiri": {
      const shape = new THREE.Shape();
      shape.moveTo(-.35, .851); shape.lineTo(.35, .851); shape.quadraticCurveTo(.41, .863, .346, .974);
      shape.lineTo(.06, 1.481); shape.quadraticCurveTo(0, 1.55, -.06, 1.481); shape.lineTo(-.346, .974); shape.quadraticCurveTo(-.41, .863, -.35, .851);
      const rice = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .29, bevelEnabled: false }), white);
      // 胴のまわりに配置し、海苔は前と後ろの両方に巻く。
      rice.position.z = -.145;
      p.add(rice, b(0, .962, 0, .228, .227, .307, dark));
      break;
    }
  }
}
