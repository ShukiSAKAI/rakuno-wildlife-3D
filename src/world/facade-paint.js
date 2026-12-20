import * as THREE from "three";

// 一層・一区画を一枚ずつ描いて配列テクスチャにする。隣の模様と混ざらず、
// 遠い建物は縮小した絵を使える。窓の数が増えても描画の回数は増えない。
export const FACE = {
  roof: 0, plaster: 1, brick: 2, campus: 3, library: 4, hall: 5, stable: 6, glasshouse: 7,
  town: 8, trim: 9, entrance: 10, shutter: 11, skylight: 12, deck: 13,
  arena: 14, stair: 15, dorm: 16, lounge: 17, clinic: 18, screen: 19,
  paired: 20, school: 21, classroom: 22,
};
export function facadePaint() {
  const n = 256, layers = Object.keys(FACE).length;
  const pixels = new Uint8Array(n * n * layers * 4);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let seed = 475;
  const noise = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  function rect(x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }
  function grad(y, h, colors) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function keep(layer) {
    const data = ctx.getImageData(0, 0, n, n).data;
    // 青い反射がある画素にだけ夜の明かりを灯す。縮小しても縁がにじまない。
    for (let i = 0; i < data.length; i += 4) {
      data[i + 3] = Math.min(255, Math.max(0, (data[i + 2] - data[i] - 14) * 10));
      const d = (noise() - .5) * 6;
      for (let c = 0; c < 3; c++) data[i + c] += d;
    }
    pixels.set(data, layer * n * n * 4);
  }
  const frost = "#f9f6e9", graphite = "#465559";
  function slab() {
    rect(0, 0, n, n, "#f1efe9");
    for (let x = 0; x < n; x += 64) {
      rect(x, 0, 1, n, "#d6d1c8");
      rect(x + 1, 0, 1, n, "#fdf9f2");
    }
    for (let y = 0; y < n; y += 128) rect(0, y, n, 1, "#d6d1c8");
  }
  function brick() {
    rect(0, 0, n, n, "#ccccbf");
    for (let y = 0; y < n; y += 8) {
      for (let x = (y % 16 ? 0 : -8); x < n; x += 16) {
        const k = 216 + Math.floor(noise() * 32);
        rect(x, y, 15, 7, `rgb(${k},${k-3},${k-6})`);
      }
    }
  }
  function glazing(x, y, w, h, panes, rail, frame = graphite) {
    rect(x - 4, y - 4, w + 8, h + 11, "#97887a");
    rect(x - 4, y - 3, w + 8, h + 5, "#665b51");
    rect(x, y, w, h, frame);
    const pw = (w - 4) / panes;
    for (let p = 0; p < panes; p++) {
      const left = x + 4 + p * pw;
      rect(left, y + 5, pw - 4, h - 10, grad(y, h,
        ["#3c565f", "#6692ac", "#a6c6d4", "#638791", "#3e616a"]));
      if (p % 2 === 0) rect(left, y + 5, pw - 4, h - 10, "rgba(20,42,53,.14)");
      rect(left, y + 5, pw - 4, 9, "rgba(28,32,29,.28)");
      rect(left, y + 8, 2, h - 16, "rgba(255,249,226,.36)");
    }
    if (rail) rect(x, y + rail, w, 4, frame);
    rect(x - 6, y + h + 4, w + 12, 14, grad(y + h + 4, 14, ["#2719156b", "#27191500"]));
    rect(x - 6, y + h, w + 12, 5, frost);
    rect(x - 6, y + h + 5, w + 12, 2, "#a99e8d");
  }
  function belt(y) {
    rect(0, y, n, 8, frost);
    rect(0, y + 8, n, 18, grad(y + 8, 18, ["#492c206b", "#492c2000"]));
  }

  slab();
  for (let x = 0; x < n; x += 32) {
    rect(x, 0, 3, n, "#c0bbb2");
    rect(x + 3, 0, 2, n, "#fffdfa");
  }
  keep(FACE.roof);
  slab(); keep(FACE.plaster);
  brick(); keep(FACE.brick);
  slab(); belt(0);
  rect(0, 34, 256, 146, "#d2c7b7");
  rect(0, 176, n, 16, "#f7edd9");
  glazing(24, 44, 208, 128, 3, 36);
  for (const x of [0, 245]) rect(x, 0, 11, n, "#fffaf1");
  keep(FACE.campus);
  brick(); belt(6);
  glazing(39, 42, 178, 134, 2, 38, "#e9e3d3");
  keep(FACE.library);
  brick();
  rect(0, 0, 25, n, "#fefae9");
  rect(25, 0, 14, n, "#c3b9a8");
  glazing(54, 29, 160, 147, 3, 75, "#556367");
  keep(FACE.hall);
  slab();
  for (let x = 0; x < n; x += 16) rect(x, 0, 3, n, "#c6c4b9");
  rect(0, 198, n, 58, "#afa69a");
  rect(0, 200, n, 2, frost);
  glazing(20, 40, 216, 73, 4, 0);
  keep(FACE.stable);
  slab();
  glazing(2, 10, 252, 204, 4, 113, "#edeadf");
  keep(FACE.glasshouse);
  slab();
  glazing(52, 48, 152, 113, 2, 0, "#b5bbb3");
  keep(FACE.town);
  rect(0, 0, n, n, "#ffffff");
  keep(FACE.trim);
  slab();
  glazing(10, 32, 236, 217, 4, 38, "#515452");
  rect(124, 70, 8, 178, "#33383b");
  for (const x of [114, 138]) rect(x, 136, 4, 36, frost);
  keep(FACE.entrance);
  slab();
  rect(21, 43, 214, 213, graphite);
  rect(28, 51, 200, 205, "#a6a19a");
  for (let y = 58; y < n; y += 10) rect(28, y, 200, 2, "#87867c");
  keep(FACE.shutter);
  slab();
  glazing(1, 0, 254, 256, 5, 123, "#eeeadd");
  keep(FACE.skylight);

  // 校舎の陸屋根。防水シートの重なりと排水溝だけを描き、屋上の足場は平らに保つ。
  for (let y=0; y<n; y+=32) {
    const light = 209 + Math.floor(noise()*26);
    rect(0,y,n,32,`rgb(${light},${light+2},${light+4})`);
    rect(0,y,n,2,"#c1beb6");
    rect(0,y+2,n,1,"#f9f5ed");
    const x = (y/32%2 ? 48 : 144);
    rect(x,y,1,32,"#bdbbb5");
    rect(x+1,y,1,32,"#efebe5");
  }
  rect(0,0,10,n,grad(0,n,["#97968c","#b0afa5","#97968c"]));
  for (const x of [0,9]) rect(x,0,1,n,"#f7f5e8");
  for (const y of [36,161]) {
    rect(0,y,10,14,"#6b706d");
    for (let i=1;i<14;i+=3) rect(1,y+i,8,1,"#a8aaa2");
  }
  keep(FACE.deck);

  // 健民館1。上階を縦に区切る目地と、階段室の細長い窓。1枚で全階を覆う。
  for (const face of [FACE.arena, FACE.stair]) {
    slab();
    rect(0, 0, n, 198, grad(0, 198, ["#e2e6e7", "#fffffd", "#e4e6e3"]));
    for (let x = 0; x < n; x += 32) rect(x, 0, 1, 198, "#ccd0cf");
    if (face === FACE.stair) {
      for (let x = 15; x < n; x += 50) {
        rect(x, 2, 28, 196, "#47545f");
        for (let y = 9; y < 192; y += 48) {
          rect(x + 2, y, 24, 41, grad(y, 41, ["#385061", "#7698ad", "#547684"]));
          rect(x + 1, y + 26, 26, 2, frost);
        }
      }
    } else {
      rect(0, 0, 13, 198, "#353f42");
      rect(13, 0, 5, 198, "#707a7b");
      rect(18, 0, 6, 198, "#fffef8");
    }
    rect(0, 198, n, 58, grad(198, 58, ["#737a78", "#b1b7b2", "#acb1ad"]));
    for (let x = 0; x < n; x += 64) rect(x, 198, 1, 58, "#858b88");
    for (let x = 20; x < n; x += 80) {
      rect(x, 210, 54, 26, "#435053");
      rect(x+3, 212, 48, 22, grad(212, 22, ["#345060", "#91adba"]));
      rect(x+26, 211, 2, 24, graphite);
      rect(x-1, 236, 56, 1, frost);
    }
    keep(face);
  }

  // 清温寮の小窓。縦枠と水切りを白く残す。
  slab();
  glazing(68,66,120,99,2,0,"#e0e3de");
  rect(60,167,136,2,"#938b7e");
  keep(FACE.dorm);

  // 酪農学園ホールの上階。ガラスの上下を濃い銅色の外装板で挟む。
  rect(0,0,n,n,grad(0,n,["#98837d","#715855","#5c4540"]));
  for (let x=0; x<n; x+=64) {
    rect(x,0,2,n,"#473b33");
    rect(x+2,0,2,n,"#a49786");
  }
  glazing(-1,71,258,119,3,0,"#453c36");
  rect(0,189,n,7,"#433b36");
  rect(0,196,n,24,grad(196,24,["#3f342a8f","#42362b00"]));
  keep(FACE.lounge);

  slab();
  glazing(46,38,164,121,2,0,"#dce4e2");
  for (const x of [42,205]) rect(x,35,9,133,"#fbfcfa");
  keep(FACE.clinic);
  // 動物医療センターの上階は、細かい穴のある外装で日差しを遮る。
  rect(0,0,n,n,"#d1d1cf");
  for (let x=0;x<n;x+=16) {
    rect(x,0,1,n,"#bdbcb9");
    rect(x+1,0,1,n,"#e2e2df");
    for (let y=0; y<255; y+=32) {
      rect(x+6,y+10,4,13,"#8c8b83");
      rect(x+7,y+11,2,11,"#444843");
      rect(x+6,y+23,5,1,"#f0efec");
    }
  }
  keep(FACE.screen);
  // C2号館の淡い外壁と、桃色の帯で縦につながる二列の窓。
  rect(0,0,n,n,grad(0,n,["#f5f2ed","#f8f7f5","#e8e3df"]));
  for (const x of [44,159]) {
    rect(x-2,0,56,n,"#bda199");
    rect(x,0,53,n,"#e6c3b5");
    glazing(x,47,53,117,1,0,"#b1a4a1");
    rect(x,123,53,3,"#ededee");
    rect(x-6,0,5,n,"#d3cfc9");
  }
  keep(FACE.paired);

  // 講堂を挟む二棟。細い窓二枚の間に赤れんがの壁が入る。
  slab();
  rect(31,0,194,n,"#e7e3db");
  rect(36,34,184,181,"#b9856e");
  for (let y=34;y<215;y+=7) {
    for (let x=81+(y%2)*6;x<174;x+=12) {
      const tint = Math.round(noise()*22);
      rect(x,y,11,6,`rgb(${202+tint},${120+tint},${91+tint})`);
    }
  }
  for (const x of [37,179]) {
    rect(x-4,0,48,n,"#d4cfc4");
    glazing(x,36,40,174,1,34,"#c9c5b8");
    rect(x,183,40,3,"#ede8df");
  }
  keep(FACE.school);
  rect(0,0,n,n,"#f5f4ee");
  rect(19,0,218,n,"#dccab6");
  rect(21,0,214,n,"#fffefa");
  glazing(26,31,204,129,2,77,"#c4c4c1");
  rect(25,173,206,34,"#bc8373");
  keep(FACE.classroom);

  const map = new THREE.DataArrayTexture(pixels, n, n, layers);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}
