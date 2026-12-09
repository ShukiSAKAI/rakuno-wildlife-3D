// データ取得スクリプト: node scripts/fetch-data.mjs
// iNaturalist（観察記録）・OpenStreetMap（建物・道・水域・林）・国土地理院（標高）を取得し data/ に保存する。
import { writeFile, mkdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const PROJECT_ID = 265479; // 酪農学園大学の生き物マップ
const PLACE_ID = 224150;   // Rakuno Gakuen University
const UA = "rakuno-wildlife-demo/0.1 (campus 3D demo)";
const OUT = new URL("../data/", import.meta.url);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJSON(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: { "User-Agent": UA, ...(opts.headers || {}) },
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

// ---------- 1. 場所（大学の範囲） ----------
const place = (await getJSON(`https://api.inaturalist.org/v1/places/${PLACE_ID}`)).results[0];
const bb = place.bounding_box_geojson.coordinates[0];
const lons = bb.map((c) => c[0]), lats = bb.map((c) => c[1]);
const M = 0.004; // 周囲に少し余白
const bbox = {
  west: Math.min(...lons) - M, east: Math.max(...lons) + M,
  south: Math.min(...lats) - M, north: Math.max(...lats) + M,
};
console.log("bbox", bbox);

// ---------- 2. iNaturalist 観察記録 ----------
// 死骸の記録はゲームに出さない（キャンパスの生き物を楽しむゲームなので）。
// 1) iNaturalist の注記「Alive or Dead」（17）が「Dead」（19）の記録 2) data/excluded-observations.json に番号を書いた記録
const isDead = (o) => (o.annotations || []).some((a) => a.controlled_attribute_id === 17 && a.controlled_value_id === 19);
const excluded = new Set(existsSync(new URL("excluded-observations.json", OUT))
  ? JSON.parse(await readFile(new URL("excluded-observations.json", OUT), "utf8")).ids || [] : []);
let skippedDead = 0;
const obs = [];
const speciesIds = new Set(); // 173: 種の位まで決まった記録の種（北海道の記録数を取る）
let idAbove = 0;
for (;;) {
  const url = `https://api.inaturalist.org/v1/observations?project_id=${PROJECT_ID}` +
    `&per_page=200&order_by=id&order=asc&id_above=${idAbove}&locale=ja`;
  const d = await getJSON(url);
  if (!d.results.length) break;
  for (const o of d.results) {
    idAbove = o.id;
    if (!o.location) continue;
    if (isDead(o) || excluded.has(o.id)) { skippedDead++; continue; }
    const [lat, lng] = o.location.split(",").map(Number);
    const t = o.taxon || {};
    // 亜種・変種・品種の記録は、上の種（min_species_taxon_id）の番号でも数える（例：亜種エゾアカゲラ → アカゲラ）
    const below = ["subspecies", "variety", "form", "infrahybrid"].includes(t.rank);
    const spId = t.rank === "species" ? t.id : below ? t.min_species_taxon_id : null;
    if (spId) speciesIds.add(spId);
    // 写真は CC ライセンス（license_code あり）のものだけ使う。null は「全権利保持」なので表示しない
    const p = (o.photos || []).find((x) => x.license_code && !x.hidden);
    const anyPhoto = (o.photos || []).length > 0;
    obs.push({
      id: o.id,
      lat, lng,
      obscured: !!o.obscured || o.geoprivacy === "obscured",
      name: t.preferred_common_name || t.name || o.species_guess || "不明",
      sci: t.name || "",
      taxonId: t.id || null,
      ...(below && spId ? { spId } : {}),          // 上の種の番号（北海道の記録数と、見つけやすさを種で合わせて数える）                      // iNaturalist の種のページ（/taxa/番号）を開くため
      iconic: t.iconic_taxon_name || "Unknown",
      date: o.observed_on || "",
      added: (o.created_at || "").slice(0, 10),   // iNaturalist に登録された日（野帳の「今週の新着」に使う）
      photo: p ? p.url.replace("square", "small") : null,
      photoCredit: p ? p.attribution : null,        // 例: "(c) 名前, some rights reserved (CC BY-NC)"
      photoRestricted: !p && anyPhoto,              // 写真はあるが使えないライセンス
      user: o.user?.login || "",
      grade: o.quality_grade,
      ...(o.captive ? { captive: true } : {}), // 182: 植えたもの・飼っているもの
    });
  }
  console.log("observations", obs.length, "/", d.total_results, "（死骸などで外した記録", skippedDead, "件）");
  await sleep(1100); // API への負荷を抑える（1秒1リクエスト程度）
}

// ---------- 2b. 北海道全体の記録数（173: 見つけやすさの印） ----------
// どこにでもいる種ほど大学では記録されにくいので、北海道（place 13078）の記録数とくらべる。
// 数は毎日少しずつ変わるため、取り直すのは7日に1回か、大学に新しい種が増えたときだけにする。
const HOKKAIDO = 13078;
{
  const file = new URL("hokkaido-counts.json", OUT);
  const old = existsSync(file) ? JSON.parse(await readFile(file, "utf8")) : null;
  const ids = [...speciesIds].sort((a, b) => a - b);
  const fresh = old && old.groups && Date.now() - Date.parse(old.fetched) < 7 * 864e5 && ids.every((id) => id in old.counts);
  if (fresh) console.log("hokkaido-counts.json: まだ新しいので取り直さない");
  else {
    const counts = {};
    for (let i = 0; i < ids.length; i += 200) {
      const part = ids.slice(i, i + 200);
      const d = await getJSON(`https://api.inaturalist.org/v1/observations/species_counts?place_id=${HOKKAIDO}&per_page=500&taxon_id=${part.join(",")}`);
      for (const r of d.results) if (part.includes(r.taxon.id)) counts[r.taxon.id] = r.count;
      await sleep(1100);
    }
    for (const id of ids) counts[id] ??= 0;
    // 220: なかま（iconic taxon）ごとの北海道の記録数。大学で記録の少ないなかまを見つけるのに使う
    const groups = {};
    for (const g of ["Plantae", "Aves", "Insecta", "Arachnida", "Mollusca", "Fungi", "Amphibia", "Reptilia", "Mammalia", "Actinopterygii"]) {
      const d = await getJSON(`https://api.inaturalist.org/v1/observations?place_id=${HOKKAIDO}&iconic_taxa=${g}&per_page=0`);
      groups[g] = d.total_results;
      await sleep(1100);
    }
    await writeFile(file, JSON.stringify({ fetched: new Date().toISOString(), place: HOKKAIDO, counts, groups }));
    console.log("hokkaido-counts.json", Object.keys(counts).length, "種");
  }
}

// --obs-only: 観察記録だけ更新して終わる（地図・標高の取り直しは数分かかるため）
if (process.argv.includes("--obs-only")) {
  // 記録の中身が前と同じなら書き換えない（取得した日時だけ変わって、自動更新が毎日コミットしないように）
  const file = new URL("observations.json", OUT);
  if (existsSync(file)) {
    const old = JSON.parse(await readFile(file, "utf8"));
    if (JSON.stringify(old.observations) === JSON.stringify(obs)) {
      console.log("observations.json: 変更なし");
      process.exit(0);
    }
  }
  await writeFile(file, JSON.stringify({ fetched: new Date().toISOString(), bbox, observations: obs }));
  console.log("observations.json を更新しました（--obs-only）");
  process.exit(0);
}

// ---------- 3. OpenStreetMap ----------
const q = `[out:json][timeout:60];
(
  way["building"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  relation["building"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["building:part"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["highway"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["natural"~"water|wood"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["landuse"~"forest|grass|meadow|farmland"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["waterway"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
);
out geom tags;`;
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
// Overpass が使えないときの代替: OSM 本体の API を小さな範囲に分けて取得し、Overpass と同じ形に組み立てる
async function fetchOsmViaMainApi(b) {
  const nodes = new Map(), ways = new Map(), rels = new Map();
  async function grab(w, s, e, n) {
    const res = await fetch(`https://api.openstreetmap.org/api/0.6/map.json?bbox=${w},${s},${e},${n}`, {
      headers: { "User-Agent": UA }, signal: AbortSignal.timeout(120_000),
    });
    if (res.status === 400) { // 点が多すぎる → 4 分割
      const mx = (w + e) / 2, my = (s + n) / 2;
      for (const [a, b2, c, d] of [[w, s, mx, my], [mx, s, e, my], [w, my, mx, n], [mx, my, e, n]]) await grab(a, b2, c, d);
      return;
    }
    if (!res.ok) throw new Error(`${res.status} OSM API`);
    for (const el of (await res.json()).elements) {
      if (el.type === "node") nodes.set(el.id, el);
      else if (el.type === "way") ways.set(el.id, el);
      else rels.set(el.id, el);
    }
    console.log("osm api tile ok", ways.size, "ways");
    await sleep(1000);
  }
  await grab(b.west, b.south, b.east, b.north);
  const geom = (way) => {
    const g = way.nodes.map((id) => nodes.get(id)).filter(Boolean).map((nd) => ({ lat: nd.lat, lon: nd.lon }));
    return g.length === way.nodes.length ? g : null;
  };
  const elements = [];
  for (const w of ways.values()) elements.push({ type: "way", tags: w.tags, geometry: geom(w) });
  for (const r of rels.values()) {
    const members = r.members
      .filter((m) => m.type === "way" && ways.has(m.ref))
      .map((m) => ({ role: m.role, geometry: geom(ways.get(m.ref)) }));
    elements.push({ type: "relation", tags: r.tags, members });
  }
  return { elements };
}

// 取得済みの生データがあれば再利用（OSM を直したあとは --refresh-osm を付けて取り直す）
const RAW = new URL("../data/osm-raw.json", import.meta.url);
let osm = existsSync(RAW) && !process.argv.includes("--refresh-osm") ? JSON.parse(await readFile(RAW, "utf8")) : null;
if (osm) console.log("osm: data/osm-raw.json を再利用");
for (let attempt = 0; attempt < 3 && !osm; attempt++) {
  const url = OVERPASS[attempt % OVERPASS.length];
  try {
    osm = await getJSON(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "data=" + encodeURIComponent(q),
    });
  } catch (e) {
    console.warn("overpass failed:", e.message);
    await sleep(3000);
  }
}
if (!osm) {
  console.log("Overpass が使えないため OSM 本体の API で取得します");
  osm = await fetchOsmViaMainApi(bbox);
}
await mkdir(OUT, { recursive: true });
await writeFile(RAW, JSON.stringify(osm));
const features = { buildings: [], roads: [], water: [], woods: [], fields: [], waterways: [] };
for (const el of osm.elements) {
  const tags = el.tags || {};
  const rings = el.type === "way"
    ? [el.geometry]
    : (el.members || []).filter((m) => m.role === "outer" && m.geometry).map((m) => m.geometry);
  for (const g of rings) {
    if (!g) continue;
    const pts = g.map((p) => [p.lon, p.lat]);
    if (tags.building || tags["building:part"]) {
      const lv = parseFloat(tags["building:levels"]);
      const h = parseFloat(tags.height);
      // 渡り廊下などの「宙に浮いた部分」: building:min_level（何階分あいているか）や min_height (m)
      const minLv = parseFloat(tags["building:min_level"]);
      const minH = parseFloat(tags.min_height) || (minLv ? minLv * 3.5 : 0);
      features.buildings.push({ pts, name: tags.name || "", height: h || (lv ? lv * 3.5 : null), minHeight: minH || 0, kind: tags.building || "part", part: !!tags["building:part"] && !tags.building });
    } else if (tags.highway) features.roads.push({ pts, kind: tags.highway, name: tags.name || "", ...(tags.tunnel ? { tunnel: tags.tunnel } : {}) });
    else if (tags.waterway) features.waterways.push({ pts });
    else if (tags.natural === "water") features.water.push({ pts });
    else if (tags.natural === "wood" || tags.landuse === "forest") features.woods.push({ pts });
    else if (tags.landuse) features.fields.push({ pts, kind: tags.landuse });
  }
}
console.log("osm", Object.fromEntries(Object.entries(features).map(([k, v]) => [k, v.length])));

// ---------- 4. 国土地理院 標高タイル（DEM5A、無い所は DEM10B） ----------
const Z = 15;
const lon2x = (lon) => ((lon + 180) / 360) * 2 ** Z;
const lat2y = (lat) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** Z;
};
const x0 = Math.floor(lon2x(bbox.west)), x1 = Math.floor(lon2x(bbox.east));
const y0 = Math.floor(lat2y(bbox.north)), y1 = Math.floor(lat2y(bbox.south));
const W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256;
const grid = new Array(W * H).fill(null);
async function tile(layer, x, y) {
  const res = await fetch(`https://cyberjapandata.gsi.go.jp/xyz/${layer}/${Z}/${x}/${y}.txt`, { headers: { "User-Agent": UA } });
  if (!res.ok) return null;
  return (await res.text()).trim().split("\n").map((l) => l.split(",").map((v) => (v === "e" ? null : +v)));
}
// 5m の標高は場所によって種類が違う（A: 航空レーザー、B・C: 航空写真など）。キャンパスは B だけ。
// 10m（DEM10B）はズーム14までしか配信されていないので、1つ上の階層のタイルから読む
async function tile10(x, y) {
  const t = await tile("dem10b", x >> 1, y >> 1);
  if (!t) return null;
  const ox = (x & 1) * 128, oy = (y & 1) * 128;
  return Array.from({ length: 256 }, (_, j) => Array.from({ length: 256 }, (_, i) => t[oy + (j >> 1)]?.[ox + (i >> 1)] ?? null));
}
const demSource = {};
for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
  const layers = [await tile("dem5a", tx, ty), await tile("dem5b", tx, ty), await tile("dem5c", tx, ty), await tile10(tx, ty)];
  const names = ["dem5a", "dem5b", "dem5c", "dem10b"];
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    let v = null;
    for (let k = 0; k < layers.length && v == null; k++) {
      v = layers[k]?.[j]?.[i] ?? null;
      if (v != null) demSource[names[k]] = (demSource[names[k]] || 0) + 1;
    }
    grid[((ty - y0) * 256 + j) * W + (tx - x0) * 256 + i] = v;
  }
  await sleep(200);
}
console.log("標高の出どころ（マス数）", demSource, "欠損", grid.filter((v) => v == null).length);
// 欠損を周囲の平均で埋める
const valid = grid.filter((v) => v != null);
const mean = valid.reduce((s, v) => s + v, 0) / valid.length;
for (let i = 0; i < grid.length; i++) if (grid[i] == null) grid[i] = mean;
// 2 ピクセルおきに間引いて軽くする（約 7m 間隔）
const S = 2, w = W / S, h = H / S;
const small = [];
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) small.push(Math.round(grid[j * S * W + i * S] * 10) / 10);
const n = 2 ** Z;
const dem = {
  w, h, data: small,
  west: (x0 / n) * 360 - 180, east: ((x1 + 1) / n) * 360 - 180,
  north: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y0) / n))) * 180) / Math.PI,
  south: (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y1 + 1)) / n))) * 180) / Math.PI,
};
console.log("dem", w, "x", h, "min", small.reduce((a, b) => Math.min(a, b)), "max", small.reduce((a, b) => Math.max(a, b)));

await mkdir(OUT, { recursive: true });
await writeFile(new URL("observations.json", OUT), JSON.stringify({ fetched: new Date().toISOString(), bbox, observations: obs }));
await writeFile(new URL("osm.json", OUT), JSON.stringify(features));
await writeFile(new URL("dem.json", OUT), JSON.stringify(dem));
await writeFile(new URL("boundary.json", OUT), JSON.stringify(place.geometry_geojson));
console.log("done");
