// 全体図（N キー / ミニマップを押す）を、MapLibre GL JS（地図を表示する部品）で描く。
// 背景は OpenStreetMap と地理院タイル（rakuno-ikimono-map と同じ4種類）。生き物の記録は場所だけ（分類の色の点。種名は出さない）。
// 建物と看板・自分・クエストの人・オンラインの人・目印・ヒントの円・野帳から選んだ種の記録を重ねる。
// MapLibre は重いので、全体図を初めて開いたときに読み込む。
import { getLanguage, placeName, t } from "../locale/i18n.js";
import { applyMapKey } from "./map-key.js";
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
// 色覚に配慮: NPC はひし形（◆）、対戦・クイズ係は四角バッジ（■）にして、生き物の記録（●）と形で区別する
function diamondImage(fill) {
  const c = document.createElement("canvas"); c.width = c.height = 36;
  const g = c.getContext("2d");
  g.translate(18, 18);
  g.beginPath(); g.moveTo(0, -12); g.lineTo(12, 0); g.lineTo(0, 12); g.lineTo(-12, 0); g.closePath();
  g.fillStyle = fill; g.fill();
  g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke();
  g.strokeStyle = "rgba(28,29,27,.45)"; g.lineWidth = 1; g.stroke();
  return g.getImageData(0, 0, 36, 36);
}
function badgeImage(fill, ch) {
  const c = document.createElement("canvas"); c.width = c.height = 40;
  const g = c.getContext("2d");
  g.fillStyle = fill; g.strokeStyle = "#fff"; g.lineWidth = 3;
  g.beginPath(); g.roundRect(5, 5, 30, 30, 6); g.fill(); g.stroke();
  g.fillStyle = "#fff"; g.font = "bold 18px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(ch, 20, 21);
  return g.getImageData(0, 0, 40, 40);
}

// opts: {
//   container, toLonLat(x, z) → [lon, lat], fromLonLat(lon, lat) → [x, z], mPerDegX, mPerDegY,
//   bounds: [[西, 南], [東, 北]]（全体を表示する範囲）, buildings: [{ name, pts: [[lon, lat], ...] }],
//   signs: [{ x, z, short, title }]（掲示板・解説看板）,
//   state() → { player: { x, z, yaw }, npcs: [[x, z, "!"|"?"|""]], peers: [{ x, z, name }],
//                pins: [{ x, z, color, label }], targets: [{ x, z, r }], species: { name, recs: [{ x, z }] } | null,
//                obs: [{ x, z, color }]（生き物の記録の場所。絞り込みが変わったときだけ別の配列にする） },
//   onPin(x, z, tol) — 右クリック・長押しで目印（tol: 同じ所とみなす距離 m）, onError(message)
// }
export function createBigMap(opts) {
  let map = null, ready = null, timer = 0, basemap = "osm";
  let opened = 0, layersReady = false;
  const hiddenLayers = new Set();
  let placePopup = null;
  const visibleBasemap = () => getLanguage() === "ja" ? basemap : "gsi-photo";
  const buildingData = () => fc(opts.buildings.map((b) => ({
    type: "Feature", geometry: { type: "Polygon", coordinates: [b.pts] },
    properties: { name: b.name, display: placeName(b.name, "キャンパスの建物") },
  })));
  function updateLanguage() {
    if (!map?.getSource("buildings")) return;
    map.getSource("buildings").setData(buildingData());
    for (const base of BASEMAPS) map.setLayoutProperty(`bm-${base.id}`, "visibility", base.id === visibleBasemap() ? "visible" : "none");
    placePopup?.remove();
  }
  document.addEventListener("languagechange", updateLanguage);
  // 場所を選ぶ（目印を置く・遊覧飛行の行き先）: 次の1回のタップで呼ぶ。pickedAt は建物の名前の吹き出しを出さないため
  let pickCb = null, pickedAt = 0;

  async function init() {
    await loadMapLibre();
    const ml = window.maplibregl;
    const sources = {}, layers = [];
    for (const b of BASEMAPS) {
      sources[`bm-${b.id}`] = { type: "raster", tiles: b.tiles, tileSize: 256, maxzoom: b.maxzoom, attribution: b.attribution };
      layers.push({ id: `bm-${b.id}`, type: "raster", source: `bm-${b.id}`, layout: { visibility: b.id === visibleBasemap() ? "visible" : "none" } });
    }
    map = new ml.Map({
      container: opts.container,
      style: { version: 8, glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf", sources, layers },
      bounds: opts.bounds, fitBoundsOptions: { padding: 10 },
      // 回転できる（スマホは2本指でひねる、PC は右ドラッグか Ctrl を押しながらドラッグ）。傾けるのはなし
      maxZoom: 20, minZoom: 12, pitchWithRotate: false, touchPitch: false, maxPitch: 0,
      attributionControl: { compact: true },
      // 日本語の文字は端末の書体で描く
      localIdeographFontFamily: "'Zen Kaku Gothic New', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', sans-serif",
    });
    // 北に戻すボタン（地図が回っているときに押すと北が上に戻る）
    map.addControl(new ml.NavigationControl({ showZoom: false, showCompass: true, visualizePitch: false }), "bottom-left");
    await new Promise((ok) => map.on("load", ok));
    map.addImage("me-arrow", arrowImage(), { pixelRatio: 2 });
    map.addImage("npc-diamond", diamondImage("#b8740a"), { pixelRatio: 2 });
    map.addImage("npc-game-badge", badgeImage("#2c6fa8", "★"), { pixelRatio: 2 });
    map.addImage("npc-quiz-badge", badgeImage("#6b4fa3", "Q"), { pixelRatio: 2 });
    map.addImage("sign-badge", badgeImage("#23392a", "掲"), { pixelRatio: 2 });

    // 建物（名前のあるもの）: 薄く塗り、拡大すると名前を出す。押すと名前を出す
    map.addSource("buildings", {
      type: "geojson",
      data: buildingData(),
    });
    map.addLayer({ id: "bld-fill", type: "fill", source: "buildings", paint: { "fill-color": "#b5553f", "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0.15, 18, 0.3] } });
    map.addLayer({ id: "bld-line", type: "line", source: "buildings", paint: { "line-color": "#8a3a2a", "line-width": ["interpolate", ["linear"], ["zoom"], 14, 0.5, 18, 1.5] } });
    map.addLayer({
      id: "bld-label", type: "symbol", source: "buildings", minzoom: LABEL_MIN_ZOOM,
      layout: { "text-field": ["get", "display"], "text-font": ["Open Sans Semibold"], "text-size": ["interpolate", ["linear"], ["zoom"], 16, 11, 19, 14], "text-max-width": 7, "text-padding": 2 },
      paint: { "text-color": "#5a2216", "text-halo-color": "rgba(255,255,255,.95)", "text-halo-width": 1.6 },
    });
    // 建物のない広い場所や名前のない主要建物の名前タグ
    map.addSource("area-labels", {
      type: "geojson",
      data: fc([
        pt([141.5062, 43.0684], { name: "南西の圃場" }),
        pt([141.50275, 43.07094], { name: "とわの森三愛高等学校" }),
      ]),
    });
    map.addLayer({
      id: "area-label", type: "symbol", source: "area-labels", minzoom: 13.5,
      layout: { "text-field": ["get", "name"], "text-font": ["Open Sans Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 14, 12, 17, 15], "text-padding": 2 },
      paint: { "text-color": "#2f5d34", "text-halo-color": "rgba(255,255,255,.95)", "text-halo-width": 2 },
    });
    // 看板と人が近くにいるときは、タップした場所に近い目印の名前を出す。
    const markerAt = (p) => {
      const hits = map.queryRenderedFeatures([[p.x - 12, p.y - 12], [p.x + 12, p.y + 12]], {
        layers:["sign-mark","npc-quiz","npc-game","npcs","npc-report","npc-report-label","npc-game-label","npc-quiz-label","npc-mark"],
      });
      const distance = (f) => map.project(f.geometry.coordinates).dist(p);
      return hits.sort((a, b) => distance(a) - distance(b))[0];
    };
    map.on("click", (e) => {
      if (pickCb || performance.now() - pickedAt < 400) return;
      const marker = markerAt(e.point);
      if (marker?.properties.person && opts.person?.(marker.properties.person)) return;
      const building = marker ? null : map.queryRenderedFeatures(e.point, { layers: ["bld-fill"] })[0];
      if (!marker && !building) return;
      const name = marker ? marker.properties.title || marker.properties.name || t("まだ話していない人")
        : placeName(building.properties.name, "キャンパスの建物");
      placePopup?.remove();
      placePopup = new ml.Popup({ offset: marker ? 10 : 6, closeButton: false, className: "bm-popup" })
        .setLngLat(marker ? marker.geometry.coordinates : e.lngLat).setHTML(escapeHtml(name)).addTo(map);
    });
    for (const layer of ["sign-mark", "npcs", "bld-fill"]) {
      map.on("mouseenter", layer, () => { if (!pickCb) map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", layer, () => { if (!pickCb) map.getCanvas().style.cursor = ""; });
    }
    // 場所を選んでいるとき: タップした所（と、そこにある建物の名前）を返す
    map.on("click", (e) => {
      if (!pickCb) return;
      const cb = pickCb; pickCb = null; pickedAt = performance.now();
      map.getCanvas().style.cursor = "";
      const name = map.queryRenderedFeatures(e.point, { layers: ["bld-fill"] })[0]?.properties?.name || "";
      cb(...opts.fromLonLat(e.lngLat.lng, e.lngLat.lat), name);
    });

    map.addSource("signs", { type: "geojson", data: fc(opts.signs.map((s) => pt(opts.toLonLat(s.x, s.z), { short: s.short, title: s.title }))) });

    // 動くもの（0.25 秒ごとに更新）
    for (const id of ["obs", "trail", "route", "gps", "targets", "species", "npcs", "peers", "pins", "me"]) map.addSource(id, { type: "geojson", data: fc([]) });
    // 生き物の記録（場所だけ。分類の色）
    map.addLayer({
      id: "obs", type: "circle", source: "obs",
      paint: { "circle-color": ["get", "c"], "circle-radius": ["interpolate", ["linear"], ["zoom"], 13, 2, 16, 3.5, 19, 6],
        "circle-stroke-color": "rgba(255,255,255,.85)", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 13, 0.4, 17, 1], "circle-opacity": 0.9 },
    });
    // 散歩の足あと（歩いたルートを薄い緑の破線で出す）
    map.addLayer({
      id: "trail", type: "line", source: "trail",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#3d6b35", "line-width": 3, "line-opacity": 0.78, "line-dasharray": [2, 1.5] },
    });
    map.addLayer({ id:"route", type:"line", source:"route",
      layout:{"line-cap":"round","line-join":"round"},paint:{"line-color":"#a95725","line-width":3.5} });
    map.addLayer({ id: "targets-fill", type: "fill", source: "targets", paint: { "fill-color": "rgba(255,210,60,.3)" } });
    map.addLayer({ id: "targets-line", type: "line", source: "targets", paint: { "line-color": "rgba(255,190,0,.95)", "line-width": 2 } });
    map.addLayer({ id: "species", type: "circle", source: "species", paint: { "circle-color": "#2e9b4f", "circle-radius": 7, "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
    map.addLayer({ id: "sign-mark", type: "symbol", source: "signs",
      layout: { "icon-image": "sign-badge", "icon-allow-overlap": true, "icon-ignore-placement": true } });
    map.addLayer({ id: "sign-name", type: "symbol", source: "signs", minzoom: 17,
      layout: { "text-field": ["get", "short"], "text-font": ["Open Sans Semibold"], "text-size": 11, "text-anchor": "top", "text-offset": [0, .9] },
      paint: { "text-color": "#23392a", "text-halo-color": "#fff", "text-halo-width": 1.6 } });
    // 報告しに行く人（見つけたあと）: 緑の大きな輪と「報告」の文字
    map.addLayer({ id: "npc-report", type: "circle", source: "npcs", filter: ["==", ["get", "m"], "？"], paint: { "circle-color": "rgba(139,227,91,.45)", "circle-radius": 16, "circle-stroke-color": "#2f9e3a", "circle-stroke-width": 3 } });
    map.addLayer({
      id: "npc-report-label", type: "symbol", source: "npcs", filter: ["==", ["get", "m"], "？"],
      layout: { "text-field": "報告", "text-font": ["Open Sans Bold"], "text-size": 14, "text-offset": [0, 1.9], "text-allow-overlap": true },
      paint: { "text-color": "#1d5e23", "text-halo-color": "#fff", "text-halo-width": 2 },
    });
    // 対戦・クイズの係: 四角バッジ（■）。拡大時だけ短い目印を出す（名前はタップ時に表示）
    map.addLayer({ id: "npc-game", type: "symbol", source: "npcs", filter: ["==", ["get", "kind"], "game"], layout: { "icon-image": "npc-game-badge", "icon-allow-overlap": true } });
    map.addLayer({
      id: "npc-game-label", type: "symbol", source: "npcs", minzoom: LABEL_MIN_ZOOM, filter: ["==", ["get", "kind"], "game"],
      layout: { "text-field": ["get", "gameLabel"], "text-font": ["Open Sans Semibold"], "text-size": 11, "text-offset": [0, 1.4], "text-allow-overlap": true },
      paint: { "text-color": "#1a4d78", "text-halo-color": "#fff", "text-halo-width": 1.8 },
    });
    map.addLayer({ id: "npc-quiz", type: "symbol", source: "npcs", filter: ["==", ["get", "kind"], "quiz"], layout: { "icon-image": "npc-quiz-badge", "icon-allow-overlap": true } });
    map.addLayer({
      id: "npc-quiz-label", type: "symbol", source: "npcs", minzoom: LABEL_MIN_ZOOM, filter: ["==", ["get", "kind"], "quiz"],
      layout: { "text-field": "クイズ", "text-font": ["Open Sans Semibold"], "text-size": 11, "text-offset": [0, 1.4], "text-allow-overlap": true },
      paint: { "text-color": "#4b3578", "text-halo-color": "#fff", "text-halo-width": 1.8 },
    });
    // 通常のクエスト NPC: ひし形（◆）にして生き物の記録（●）と形で区別する
    map.addLayer({ id: "npcs", type: "symbol", source: "npcs", filter: ["all", ["!=", ["get", "kind"], "game"], ["!=", ["get", "kind"], "quiz"]], layout: { "icon-image": "npc-diamond", "icon-allow-overlap": true } });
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
    // 現地散歩モード（GPS）の現在地（青い丸と外側の輪）
    map.addLayer({
      id: "gps-ring", type: "circle", source: "gps",
      paint: { "circle-color": "rgba(31, 111, 209, .22)", "circle-radius": 14, "circle-stroke-color": "#1f6fd1", "circle-stroke-width": 1.5 },
    });
    map.addLayer({
      id: "gps-dot", type: "circle", source: "gps",
      paint: { "circle-color": "#1f6fd1", "circle-radius": 6, "circle-stroke-color": "#fff", "circle-stroke-width": 2 },
    });

    // 目印: 右クリック（PC）・長押し（スマホ）
    const tolAt = () => { const b = map.getBounds(); return (b.getEast() - b.getWest()) * opts.mPerDegX * 0.04; };
    // 右ドラッグは回転に使うので、右ボタンを押した所から動いていたら目印は置かない
    let rightDown = null;
    map.getCanvasContainer().addEventListener("mousedown", (e) => { if (e.button === 2) rightDown = [e.clientX, e.clientY]; });
    map.on("contextmenu", (e) => {
      e.preventDefault();
      const o = e.originalEvent;
      if (rightDown && Math.hypot(o.clientX - rightDown[0], o.clientY - rightDown[1]) > 5) { rightDown = null; return; }
      rightDown = null;
      opts.onPin(...opts.fromLonLat(e.lngLat.lng, e.lngLat.lat), tolAt());
    });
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
    layersReady = true;
    for (const name of hiddenLayers) applyMapKey(map, name, false);
  }

  const flagIds = new Set();
  function flagFor(color) {
    const id = `flag-${color}`;
    if (!flagIds.has(id)) { map.addImage(id, flagImage(color), { pixelRatio: 2 }); flagIds.add(id); }
    return id;
  }
  let lastObs = null;
  function update() {
    if (!layersReady) return;
    const s = opts.state(), L = opts.toLonLat;
    // 記録は数が多いので、絞り込みが変わったときだけ描き直す
    if (s.obs !== lastObs) {
      lastObs = s.obs;
      map.getSource("obs").setData(fc((s.obs || []).map((o) => pt(L(o.x, o.z), { c: o.color }))));
    }
    map.getSource("me").setData(fc([pt(L(s.player.x, s.player.z), { rot: (-s.player.yaw * 180) / Math.PI })]));
    map.getSource("npcs").setData(fc(s.npcs.map(([x, z, m, name, kind, gameLabel, person]) => pt(L(x, z), { person: person || "", gameLabel: gameLabel || "", m: m === "!" ? "！" : m === "?" ? "？" : "", name: name || "", kind: kind || "" }))));
    map.getSource("peers").setData(fc(s.peers.map((p) => pt(L(p.x, p.z), { name: p.name }))));
    map.getSource("pins").setData(fc(s.pins.map((p) => pt(L(p.x, p.z), { img: flagFor(p.color), label: p.label || "" }))));
    map.getSource("targets").setData(fc(s.targets.map((t) => circle(L(t.x, t.z), t.r, opts.mPerDegX, opts.mPerDegY))));
    map.getSource("species").setData(fc((s.species?.recs || []).map((r) => pt(L(r.x, r.z)))));
    const lines = (s.trail || []).filter((seg) => seg.length >= 2).map((seg) => seg.map(([x, z]) => L(x, z)));
    map.getSource("trail").setData(fc(lines.length ? [{ type: "Feature", geometry: { type: "MultiLineString", coordinates: lines }, properties: {} }] : []));
    map.getSource("route").setData(fc(s.route?.length>1?[{type:"Feature",geometry:{
      type:"LineString",coordinates:s.route.map(([x,z])=>L(x,z)),
    },properties:{}}]:[]));
    map.getSource("gps").setData(fc(s.gps ? [pt(L(s.gps.x, s.gps.z))] : []));
  }

  const api = {
    // 開く（初めてのときは MapLibre を読み込む）
    async open() {
      const attempt = ++opened;
      try {
        ready ||= init();
        await ready;
      } catch (e) {
        ready = null;
        if (attempt === opened) opts.onError?.(e.message);
        return false;
      }
      if (attempt !== opened) return false;
      map.resize();
      update();
      clearInterval(timer);
      timer = setInterval(update, 250);
      return true;
    },
    closePopup() {
      if (!placePopup?.isOpen()) return false;
      placePopup.remove();
      return true;
    },
    close() { opened++; clearInterval(timer); timer = 0; placePopup?.remove(); },
    showLayer(name,visible) {
      if (visible) hiddenLayers.delete(name);
      else hiddenLayers.add(name);
      if (!layersReady) return;
      placePopup?.remove();
      applyMapKey(map,name,visible);
    },
    showAll() { map?.fitBounds(opts.bounds, { padding: 10, duration: 0, bearing: 0 }); },
    location() {
      if(!map||!layersReady)return null;
      const center=map.getCenter();
      const [x,z]=opts.fromLonLat(center.lng,center.lat);
      const a=map.project(center),b=map.project(opts.toLonLat(x+100,z));
      return {x,z,scale:Math.hypot(b.x-a.x,b.y-a.y)/100,angle:-map.getBearing()*Math.PI/180};
    },
    restore({x,z,scale,angle}) {
      const pos=api.location();
      if(!pos?.scale||!(scale>0))return api.showAll();
      map.jumpTo({center:opts.toLonLat(x,z),zoom:map.getZoom()+Math.log2(scale/pos.scale),bearing:-angle*180/Math.PI});
    },
    centerOn(x, z, zoom = 18) { map?.easeTo({ center: opts.toLonLat(x, z), zoom: Math.max(map.getZoom(), zoom) }); },
    // 点がすべて入るように寄せる
    fit(points) {
      if (!map || !points.length) return;
      const ll = points.map((p) => opts.toLonLat(p.x, p.z));
      const lons = ll.map((p) => p[0]), lats = ll.map((p) => p[1]);
      map.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: {top:30,right:85,bottom:43,left:36}, maxZoom: 18, duration: 0 });
    },
    zoomIn() { map?.zoomIn(); },
    zoomOut() { map?.zoomOut(); },
    get basemap() { return visibleBasemap(); },
    setBasemap(id) {
      basemap = id;
      if (layersReady) updateLanguage();
    },
    refresh: update,
    // 次の1回のタップで場所を選ぶ: cb(x, z, 建物の名前)
    pick(cb) { pickCb = cb; if (map) map.getCanvas().style.cursor = "crosshair"; },
    cancelPick() { pickCb = null; if (map) map.getCanvas().style.cursor = ""; },
    get picking() { return !!pickCb; },
  };
  return api;
}
