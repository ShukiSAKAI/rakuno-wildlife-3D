import * as THREE from "three";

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
