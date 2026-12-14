import * as THREE from "three";

// 一層・一区画を一枚ずつ描いて配列テクスチャにする。隣の模様と混ざらず、
// 遠い建物は縮小した絵を使える。窓の数が増えても描画の回数は増えない。
export const FACE = {
  roof: 0, plaster: 1, brick: 2, campus: 3, library: 4, hall: 5, stable: 6, glasshouse: 7,
  town: 8, trim: 9, entrance: 10, shutter: 11, skylight: 12, deck: 13,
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

  const map = new THREE.DataArrayTexture(pixels, n, n, layers);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}
