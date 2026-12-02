// 全体図（N キー / ミニマップを押す）を、MapLibre GL JS（地図を表示する部品）で描く。
// 背景は OpenStreetMap と地理院タイル（rakuno-ikimono-map と同じ4種類）。種の観察記録は出さず、
// 建物の名前・自分・クエストの人・オンラインの人・目印・ヒントの円・野帳から選んだ種の記録を重ねる。
// MapLibre は重いので、全体図を初めて開いたときに読み込む。
const ML_VER = "5.24.1";
const ML_JS = `https://cdn.jsdelivr.net/npm/maplibre-gl@${ML_VER}/dist/maplibre-gl.js`;
const ML_CSS = `https://cdn.jsdelivr.net/npm/maplibre-gl@${ML_VER}/dist/maplibre-gl.css`;

const GSI_ATTR = '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">地理院タイル</a>';
export const BASEMAPS = [
  {
    id: "osm", label: "地図", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], maxzoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
  },
  { id: "gsi-pale", label: "淡色", tiles: ["https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png"], maxzoom: 18, attribution: GSI_ATTR },
  { id: "gsi-std", label: "標準", tiles: ["https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png"], maxzoom: 18, attribution: GSI_ATTR },
  { id: "gsi-photo", label: "航空写真", tiles: ["https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg"], maxzoom: 18, attribution: GSI_ATTR },
];
const LABEL_MIN_ZOOM = 16; // 建物の名前を出し始める拡大率

let loading = null;
function loadMapLibre() {
  if (window.maplibregl) return Promise.resolve();
  loading ||= new Promise((ok, ng) => {
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = ML_CSS;
    document.head.append(css);
    const s = document.createElement("script");
    s.src = ML_JS; s.onload = ok; s.onerror = () => { loading = null; ng(new Error("MapLibre を読み込めませんでした")); };
    document.head.append(s);
  });
  return loading;
}

const fc = (features) => ({ type: "FeatureCollection", features });
const pt = (lonlat, props = {}) => ({ type: "Feature", geometry: { type: "Point", coordinates: lonlat }, properties: props });
// 半径 r (m) の円を、多角形で表す
function circle(lonlat, r, mPerDegX, mPerDegY, n = 40) {
  const ring = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    ring.push([lonlat[0] + (Math.cos(a) * r) / mPerDegX, lonlat[1] + (Math.sin(a) * r) / mPerDegY]);
  }
  return { type: "Feature", geometry: { type: "Polygon", coordinates: [ring] }, properties: {} };
}
const escapeHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// 自分の矢印・目印の旗の絵（MapLibre に画像として渡す）
function arrowImage() {
  const c = document.createElement("canvas"); c.width = c.height = 48;
  const g = c.getContext("2d");
  g.translate(24, 24); g.scale(1.9, 1.9);
  g.fillStyle = "#d33"; g.strokeStyle = "#fff"; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 7); g.lineTo(0, 3); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke();
  return g.getImageData(0, 0, 48, 48);
}
function flagImage(color) {
  const c = document.createElement("canvas"); c.width = 40; c.height = 48;
  const g = c.getContext("2d");
  g.translate(8, 44); g.scale(1.8, 1.8);
  g.strokeStyle = "#1c1d1b"; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -20); g.stroke();
  g.fillStyle = color; g.beginPath(); g.moveTo(0, -20); g.lineTo(13, -15); g.lineTo(0, -10); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#1c1d1b"; g.beginPath(); g.arc(0, 0, 2, 0, Math.PI * 2); g.fill();
  return g.getImageData(0, 0, 40, 48);
}

// opts: {
//   container, toLonLat(x, z) → [lon, lat], fromLonLat(lon, lat) → [x, z], mPerDegX, mPerDegY,
//   bounds: [[西, 南], [東, 北]]（全体を表示する範囲）, buildings: [{ name, pts: [[lon, lat], ...] }],
//   state() → { player: { x, z, yaw }, npcs: [[x, z, "!"|"?"|""]], peers: [{ x, z, name }],
//                pins: [{ x, z, color, label }], targets: [{ x, z, r }], species: { name, recs: [{ x, z }] } | null },
//   onPin(x, z, tol) — 右クリック・長押しで目印（tol: 同じ所とみなす距離 m）, onError(message)
// }
export function createBigMap(opts) {
  let map = null, ready = null, timer = 0, basemap = "osm";

  async function init() {
    await loadMapLibre();
    const ml = window.maplibregl;
    const sources = {}, layers = [];
    for (const b of BASEMAPS) {
      sources[`bm-${b.id}`] = { type: "raster", tiles: b.tiles, tileSize: 256, maxzoom: b.maxzoom, attribution: b.attribution };
      layers.push({ id: `bm-${b.id}`, type: "raster", source: `bm-${b.id}`, layout: { visibility: b.id === basemap ? "visible" : "none" } });
    }
    map = new ml.Map({
      container: opts.container,
      style: { version: 8, glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf", sources, layers },
      bounds: opts.bounds, fitBoundsOptions: { padding: 10 },
      maxZoom: 20, minZoom: 12, dragRotate: false, pitchWithRotate: false, touchPitch: false,
      attributionControl: { compact: true },
      // 日本語の文字は端末の書体で描く
      localIdeographFontFamily: "'BIZ UDPGothic', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', sans-serif",
    });
    map.touchZoomRotate.disableRotation();
    await new Promise((ok) => map.on("load", ok));
    map.addImage("me-arrow", arrowImage(), { pixelRatio: 2 });

    // 建物（名前のあるもの）: 薄く塗り、拡大すると名前を出す。押すと名前を出す
    map.addSource("buildings", {
      type: "geojson",
      data: fc(opts.buildings.map((b) => ({ type: "Feature", geometry: { type: "Polygon", coordinates: [b.pts] }, properties: { name: b.name } }))),
    });
    map.addLayer({ id: "bld-fill", type: "fill", source: "buildings", paint: { "fill-color": "#b5553f", "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0.15, 18, 0.3] } });
    map.addLayer({ id: "bld-line", type: "line", source: "buildings", paint: { "line-color": "#8a3a2a", "line-width": ["interpolate", ["linear"], ["zoom"], 14, 0.5, 18, 1.5] } });
    map.addLayer({
      id: "bld-label", type: "symbol", source: "buildings", minzoom: LABEL_MIN_ZOOM,
      layout: { "text-field": ["get", "name"], "text-font": ["Open Sans Semibold"], "text-size": ["interpolate", ["linear"], ["zoom"], 16, 11, 19, 14], "text-max-width": 7, "text-padding": 2 },
      paint: { "text-color": "#5a2216", "text-halo-color": "rgba(255,255,255,.95)", "text-halo-width": 1.6 },
    });
    map.on("click", "bld-fill", (e) => {
      const f = e.features[0];
      new ml.Popup({ offset: 6, closeButton: false, className: "bm-popup" }).setLngLat(e.lngLat).setHTML(`<b>${escapeHtml(f.properties.name)}</b>`).addTo(map);
    });
    map.on("mouseenter", "bld-fill", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "bld-fill", () => { map.getCanvas().style.cursor = ""; });

    // 動くもの（0.25 秒ごとに更新）
    for (const id of ["targets", "species", "npcs", "peers", "pins", "me"]) map.addSource(id, { type: "geojson", data: fc([]) });
    map.addLayer({ id: "targets-fill", type: "fill", source: "targets", paint: { "fill-color": "rgba(255,210,60,.3)" } });
    map.addLayer({ id: "targets-line", type: "line", source: "targets", paint: { "line-color": "rgba(255,190,0,.95)", "line-width": 2 } });
    map.addLayer({ id: "species", type: "circle", source: "species", paint: { "circle-color": "#2e9b4f", "circle-radius": 7, "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
    map.addLayer({ id: "npcs", type: "circle", source: "npcs", paint: { "circle-color": "#b8740a", "circle-radius": 5, "circle-stroke-color": "#fff", "circle-stroke-width": 1.5 } });
    map.addLayer({
      id: "npc-mark", type: "symbol", source: "npcs", filter: ["!=", ["get", "m"], ""],
      layout: { "text-field": ["get", "m"], "text-font": ["Open Sans Bold"], "text-size": 15, "text-offset": [0, -1.1], "text-allow-overlap": true },
      paint: { "text-color": "#3a2500", "text-halo-color": "#fff", "text-halo-width": 1.5 },
    });
    map.addLayer({ id: "peers", type: "circle", source: "peers", paint: { "circle-color": "#1f6fd1", "circle-radius": 6, "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
    map.addLayer({
      id: "peer-name", type: "symbol", source: "peers",
      layout: { "text-field": ["get", "name"], "text-font": ["Open Sans Semibold"], "text-size": 12, "text-offset": [0, -1.4], "text-anchor": "bottom" },
      paint: { "text-color": "#123c75", "text-halo-color": "#fff", "text-halo-width": 1.8 },
    });
    map.addLayer({
      id: "pins", type: "symbol", source: "pins",
      layout: { "icon-image": ["get", "img"], "icon-anchor": "bottom-left", "icon-offset": [-8, 0], "icon-allow-overlap": true,
        "text-field": ["get", "label"], "text-font": ["Open Sans Semibold"], "text-size": 11, "text-anchor": "left", "text-offset": [1.6, -2.2], "text-optional": true },
      paint: { "text-color": "#123c75", "text-halo-color": "#fff", "text-halo-width": 1.6 },
    });
    map.addLayer({
      id: "me", type: "symbol", source: "me",
      layout: { "icon-image": "me-arrow", "icon-rotate": ["get", "rot"], "icon-rotation-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true },
    });

    // 目印: 右クリック（PC）・長押し（スマホ）
    const tolAt = () => { const b = map.getBounds(); return (b.getEast() - b.getWest()) * opts.mPerDegX * 0.04; };
    map.on("contextmenu", (e) => { e.preventDefault(); opts.onPin(...opts.fromLonLat(e.lngLat.lng, e.lngLat.lat), tolAt()); });
    let hold = null;
    const cancel = () => { if (hold) { clearTimeout(hold.timer); hold = null; } };
    map.on("touchstart", (e) => {
      cancel();
      if (e.originalEvent.touches.length !== 1) return;
      const p = e.point, ll = e.lngLat;
      hold = { p, timer: setTimeout(() => { hold = null; opts.onPin(...opts.fromLonLat(ll.lng, ll.lat), tolAt()); navigator.vibrate?.(30); }, 550) };
    });
    map.on("touchmove", (e) => { if (hold && (e.originalEvent.touches.length !== 1 || Math.hypot(e.point.x - hold.p.x, e.point.y - hold.p.y) > 8)) cancel(); });
    map.on("touchend", cancel);
    map.on("touchcancel", cancel);
    map.on("movestart", (e) => { if (e.originalEvent?.type !== "touchstart") cancel(); });
  }

  const flagIds = new Set();
  function flagFor(color) {
    const id = `flag-${color}`;
    if (!flagIds.has(id)) { map.addImage(id, flagImage(color), { pixelRatio: 2 }); flagIds.add(id); }
    return id;
  }
  function update() {
    if (!map) return;
    const s = opts.state(), L = opts.toLonLat;
    map.getSource("me").setData(fc([pt(L(s.player.x, s.player.z), { rot: (-s.player.yaw * 180) / Math.PI })]));
    map.getSource("npcs").setData(fc(s.npcs.map(([x, z, m]) => pt(L(x, z), { m: m === "!" ? "！" : m === "?" ? "？" : "" }))));
    map.getSource("peers").setData(fc(s.peers.map((p) => pt(L(p.x, p.z), { name: p.name }))));
    map.getSource("pins").setData(fc(s.pins.map((p) => pt(L(p.x, p.z), { img: flagFor(p.color), label: p.label || "" }))));
    map.getSource("targets").setData(fc(s.targets.map((t) => circle(L(t.x, t.z), t.r, opts.mPerDegX, opts.mPerDegY))));
    map.getSource("species").setData(fc((s.species?.recs || []).map((r) => pt(L(r.x, r.z)))));
  }

  const api = {
    // 開く（初めてのときは MapLibre を読み込む）
    async open() {
      try {
        ready ||= init();
        await ready;
      } catch (e) { ready = null; opts.onError?.(e.message); return false; }
      map.resize();
      update();
      clearInterval(timer);
      timer = setInterval(update, 250);
      return true;
    },
    close() { clearInterval(timer); timer = 0; },
    showAll() { map?.fitBounds(opts.bounds, { padding: 10, duration: 0 }); },
    centerOn(x, z, zoom = 18) { map?.easeTo({ center: opts.toLonLat(x, z), zoom: Math.max(map.getZoom(), zoom) }); },
    // 点がすべて入るように寄せる
    fit(points) {
      if (!map || !points.length) return;
      const ll = points.map((p) => opts.toLonLat(p.x, p.z));
      const lons = ll.map((p) => p[0]), lats = ll.map((p) => p[1]);
      map.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: 50, maxZoom: 18, duration: 0 });
    },
    zoomIn() { map?.zoomIn(); },
    zoomOut() { map?.zoomOut(); },
    get basemap() { return basemap; },
    setBasemap(id) {
      basemap = id;
      if (map) for (const b of BASEMAPS) map.setLayoutProperty(`bm-${b.id}`, "visibility", b.id === id ? "visible" : "none");
    },
    refresh: update,
  };
  return api;
}
