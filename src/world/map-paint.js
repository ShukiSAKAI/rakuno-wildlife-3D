import { paintLandcover } from "./vegetation.js";
import { grounds } from "./sports-grounds.js";
import { groundColor } from "./sports.js";
import { parkingLots } from "./parking-lots.js";
import { roadWidth } from "./road-surface.js";

export function createMapPainter({ terrain, toXZ, land, osm }) {
  const { x0: gx0, z0: gz0, x1: gx1, z1: gz1, nx: SEG_X, nz: SEG_Z } = terrain;
  // 地形の傾斜陰影（Hillshade）を一度だけ生成しておき、地面テクスチャに薄く重ねて起伏の立体感を際立たせる
  const hillshadeCanvas = (() => {
    const w = SEG_X + 1, h = SEG_Z + 1, d = terrain.heights;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    const img = g.createImageData(w, h);
    const dxM = (gx1 - gx0) / (w - 1), dzM = (gz1 - gz0) / (h - 1);
    // 北西（左上）からの仮想光で丘の斜面をやわらかく照らす
    const lx = -0.58, ly = 0.62, lz = -0.53;
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - 1), y1 = Math.min(h - 1, y + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - 1), x1 = Math.min(w - 1, x + 1);
        const dzdx = ((d[y * w + x1] - d[y * w + x0]) * 1.4) / ((x1 - x0) * dxM || 1);
        const dzdz = ((d[y1 * w + x] - d[y0 * w + x]) * 1.4) / ((y1 - y0) * dzM || 1);
        let nx = -dzdx, ny = 1, nz = -dzdz;
        const nl = Math.sqrt(nx*nx + 1 + nz*nz);
        nx /= nl; ny /= nl; nz /= nl;
        const dot = nx * lx + ny * ly + nz * lz;
        // 平地(dot≈0.62)を基準に、日なたを白、日陰を黒のやわらかいアルファで表現
        const diff = dot - 0.62;
        const idx = (y * w + x) * 4;
        if (diff >= 0) {
          img.data[idx] = 255; img.data[idx + 1] = 252; img.data[idx + 2] = 235;
          img.data[idx + 3] = Math.min(48, Math.round(diff * 135));
        } else {
          img.data[idx] = 18; img.data[idx + 1] = 32; img.data[idx + 2] = 28;
          img.data[idx + 3] = Math.min(72, Math.round(-diff * 195));
        }
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  })();

  function drawMapCanvas(pixels, opts = {}) {
    const c = opts.canvas || document.createElement("canvas");
    if (c.width !== pixels || c.height !== pixels) c.width = c.height = pixels;
    // 地面だけは芝の色を別の画布で読み出す。先にCPU上で用意し、描画装置との往復を避ける。
    const g = c.getContext("2d", { willReadFrequently: !!opts.surface });
    // 季節の切り替えでは同じ画布を塗り直す。解像度で林床のまだら模様や畝の配置を変えない。
    const size = opts.surface ? 4096 : pixels;
    g.save();
    g.scale(pixels / size, pixels / size);
    const project = (span) => (lon, lat) => {
      const [x, z] = toXZ(lon, lat);
      return [((x - gx0) / (gx1 - gx0)) * span, ((z - gz0) / (gz1 - gz0)) * span];
    };
    const px = project(size);
    const poly = (pts, fill) => {
      g.beginPath();
      pts.forEach(([lon, lat], k) => { const [a, b] = px(lon, lat); k ? g.lineTo(a, b) : g.moveTo(a, b); });
      g.closePath(); g.fillStyle = fill; g.fill();
    };
    const line = (pts, color, width) => {
      g.beginPath();
      pts.forEach(([lon, lat], k) => { const [a, b] = px(lon, lat); k ? g.lineTo(a, b) : g.moveTo(a, b); });
      g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = "round"; g.stroke();
    };
    const mpp = (gx1 - gx0) / size; // 1px あたりのメートル
    const season = opts.season || "summer";
    const winter = season === "winter";
    const baseBySeason = { spring: "#8eb660", summer: "#70a456", autumn: "#aaa45e", winter: "#e6ecf0" };
    g.fillStyle = opts.base || baseBySeason[season] || "#84ab59";
    g.fillRect(0, 0, size, size);

    osm.fields.forEach((f) => poly(f.pts, winter ? "#ecf0f4" : f.kind === "farmland" ? "#b4ab66" : "#95ba64"));
    paintLandcover(g, land.polys, px, mpp, season, toXZ, (gz1 - gz0) / size);

    // 森の床: 季節ごとの林床色＋やわらかな木漏れ日・落ち葉の濃淡
    const woodFloor = { spring: "#5b8342", summer: "#486e37", autumn: "#6d663a", winter: "#dce4ea" }[season] || "#486e37";
    const woodPatch = { spring: "#739c50", summer: "#3a5c2c", autumn: "#986d3c", winter: "#eef3f7" }[season] || "#3a5c2c";
    osm.woods.forEach((f, wi) => {
      poly(f.pts, woodFloor);
      if (!opts.buildings) {
        const pts = f.pts.map(([lon, lat]) => px(lon, lat));
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
        const w = maxX - minX, h = maxY - minY;
        if (w > 20 && h > 20) {
          g.save();
          g.beginPath();
          pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b)));
          g.closePath(); g.clip();
          g.fillStyle = woodPatch;
          g.globalAlpha = 0.22;
          const cnt = Math.min(30, Math.max(6, Math.round((w * h) / 2600)));
          for (let k = 0; k < cnt; k++) {
            const t1 = Math.sin((wi * 41 + k) * 12.9898) * 43758.5453;
            const t2 = Math.sin((wi * 41 + k) * 78.233) * 43758.5453;
            const rx = minX + (t1 - Math.floor(t1)) * w;
            const ry = minY + (t2 - Math.floor(t2)) * h;
            const r = 14 + ((t1 * 7) - Math.floor(t1 * 7)) * 34;
            g.beginPath(); g.ellipse(rx, ry, r, r * 0.72, k, 0, Math.PI * 2); g.fill();
          }
          g.restore();
        }
      }
    });

    // 立体の区画は地面に重ねる。真下の粗い画像にも塗ると縁の外まで舗装がにじむ。
    for (const field of grounds) {
      if (!opts.surface || winter || field.kind==="paddock") poly(field.pts,winter ? "#edf1f4" : groundColor(field));
    }
    if (!opts.surface) for (const lot of parkingLots) poly(lot.pts,winter ? "#cbd2d6" : "#777b7e");

    // 池と水路（浅瀬の岸辺グラデーション付き）
    osm.water.forEach((f) => {
      const pts = f.pts.map(([lon, lat]) => px(lon, lat));
      g.save();
      g.beginPath();
      pts.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b)));
      g.closePath();
      // 立体の水面を重ねる地面には、境界ににじんでも自然な岸の色だけを塗る。
      g.fillStyle = winter ? "#dce5e9" : opts.surface ? (f.basin ? "rgba(130,118,73,.21)" : "#a0966a") : "#4b8cb8";
      g.fill();
      if (!opts.buildings && !opts.surface) {
        g.strokeStyle = winter ? "rgba(235,244,250,.8)" : "rgba(138,168,128,.75)";
        g.lineWidth = Math.max(2, 2.2 / mpp);
        g.stroke();
      }
      g.restore();
    });
    for (const f of osm.waterways) {
      if (f.covered || (f.kind==="ditch" && opts.surface)) continue;
      line(f.pts, winter ? "#bfd2de" : "#5594c0", Math.max(1,(f.kind==="ditch" ? .9 : 3)/mpp));
    }

    // 道を地面にも塗ると、立体の道の両脇に舗装の色がにじむ。平面図だけに描く。
    if (!opts.surface) {
      const minL = opts.minLine || 0.5;
      for (const r of osm.roads) if (r.plaza) poly(r.pts, winter ? "#c9cfd4" : "#d8ccb2");
      osm.roads.forEach((r) => {
        if (r.plaza) return;
        const w = roadWidth(r);
        const pw = Math.max(minL, w / mpp);
        line(r.pts, w > 3 ? "rgba(50,54,50,.48)" : "rgba(92,78,56,.34)", pw + Math.max(1.6, 1.4 / mpp));
        if (w > 3) line(r.pts, winter ? "#d6dce0" : "#d9d4c7", pw + Math.max(0.8, 0.7 / mpp));
      });
      osm.roads.forEach((r) => {
        const w = roadWidth(r);
        const col = w > 3
          ? (winter ? "#9aa2a8" : "#6b7075")
          : (winter ? "#c9cfd4" : "#d8ccb2");
        if (!r.plaza) line(r.pts, col, Math.max(minL, w / mpp));
      });
      if (!winter) {
        g.save();
        g.setLineDash([Math.max(3, 5 / mpp), Math.max(3, 6 / mpp)]);
        osm.roads.forEach((r) => {
          if (roadWidth(r) >= 7) line(r.pts, "rgba(244,240,224,.55)", Math.max(0.8, 0.3 / mpp));
        });
        g.restore();
      }
    }

    // 地形の傾斜陰影（Hillshade）を薄く焼き込んで丘・谷の立体感をくっきり出す
    if (!opts.buildings) {
      g.save();
      g.imageSmoothingEnabled = true;
      g.drawImage(hillshadeCanvas, 0, 0, size, size);
      g.restore();
    }

    if (opts.buildings) osm.buildings.forEach((b) => poly(b.pts, "#d9d2c3"));
    g.restore();
    return { canvas: c, px: project(pixels) };
  }
  return drawMapCanvas;
}
