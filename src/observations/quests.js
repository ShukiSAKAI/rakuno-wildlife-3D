import { motionPreference } from "../ui/motion.js";
// 生き物クエスト: キャンパスにいる NPC から話を聞き、iNaturalist に記録された生き物を見つけて報告する。
// NPC とクエストに出す生き物は data/quests.json で決める（書き方はそのファイルの「_説明」）。
// 対象は、選んでいる季節に記録があり、プレイヤーが「苦手」に選んでいない分類の種から選ぶ。
// 進み具合（見つけた種・受けているクエスト）は季節ごとにブラウザへ保存する（オンラインの他の人とは共有しない）。
import * as THREE from "three";
import { disposeModel } from "../characters/model-resources.js";
import { getLanguage, placeName, speciesName, t } from "../locale/i18n.js";
import { icon } from "../ui/icons.js";
import { askConfirm } from "../ui/confirm.js";
import { confirmCopy } from "../ui/confirm-copy.js";
import { scenePrint, pictureSteps } from "../ui/trail-guide.js";
import { BASE, TRAITS, XP, boostText, createGrowth, walkMobility } from "./growth.js";
import {guideRibbon} from "../ui/walk-manual.js";
import { closeSheet, resetSheet, swipeToClose, readingPlace } from "../ui/sheet.js";
import { playPing } from "../audio/sounds.js";
import { markRead, nameOriginHtml, readNames, triviaBlockHtml } from "./trivia.js";
import { glossaryHtml, term } from "./glossary.js";
import { levelOf, stepsFor, tierClass, tierLabel } from "./badges.js";
import { pointInPoly as pip } from "../world/building-space.js";
import { warmPhoto, showWalkPhoto } from "../walk/walk-photos.js";
import { greet } from "../characters/conversation-gesture.js";
import { campusCalendar, currentMonth, fieldbookRecord, journalLength, registrationDay } from "./fieldbook.js";
import { weekHero, weekPhotos, weekTabs, weekGuide } from "../community/campus-week.js";
import { collectionCounts, createReader, pageOf, wirePager } from "./book-reader.js";
import { createFieldbookPages, dayLabel, monthLabel } from "./fieldbook-pages.js";
import { rewardEntry } from "../walk/walk-rewards.js";
import { openPhotoZoom } from "./photo-zoom.js";
import { createNotebook } from "../exploration/notebook.js";
import { mediaOf } from "../exploration/records.js";
import { credits as bingoCredits, photoSource } from "../exploration/elements.js";
import { createProgress, stories, readable } from "./stories/progress.js";
import { storyMenu } from "./stories/conversation.js";
import { birchAccess, createBirchNotebook } from "./stories/birch.js";
import { encounters } from "./encounters.js";
import { activeTotal, limitActive } from "./quest-limit.js";
import { firstMeeting, greetings, questLine, reception, conversationPhoto } from "./npc-dialogue.js";
import { createNpcConversation } from "./npc-conversation.js";
import { inPageBack } from "../exploration/back-route.js";

const TALK_DIST = 3.5;     // 話しかけるボタンが出る距離 (m)
const CLICK_TALK_DIST = 14; // 人をクリック・タップして話しかけられる距離 (m)
const MAX_CANDS = 40;      // 1人が頼む生き物の候補の数（多すぎると、だぶりなく配れないため）
// ---- だんだん難しく: 同じ人に報告した回数（レベル）で、ヒントと観察の距離を変える ----
// レベル 0〜1: 場所・季節のヒントあり、8m まで近づけば観察できる
// レベルが上がるほど、記録の少ない種になり、季節 → 場所の順にヒントが消え、近づく距離が短く、地図の円が大きくなる
const observeDist = (lv) => Math.max(3, 8 - Math.floor(lv / 2));
const BEAM_GEO = new THREE.CylinderGeometry(0.6, 0.6, 80, 12, 1, true).translate(0, 42, 0);
const hintRadius = (lv) => 30 + Math.min(lv, 8) * 6;
const stars = (lv) => Math.min(5, 1 + Math.floor(lv / 2));
const NEAR_HINT = 20;      // ここまで近づいたら「このあたりにいるかも」と知らせる (m)
const SAVE_KEY = "quests3";
const BOOK_KEY = "fieldbook1"; // 野帳: クエストで見つけた生き物 { 名前: { t: 見つけた時刻, npc: 頼んだ人の id, n: 報告した回数 } }
// 種まで分かっていない記録（「〜科」など）は自動で選ぶときに使わない
const NOT_SPECIES = /(界|門|綱|目|科|属|亜綱|亜目|上科|族)$/;
const JP = /[ぁ-んァ-ヶ一-龠]/;

function labelSprite(text, bg) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  g.font = "bold 32px system-ui, sans-serif";
  const w = Math.ceil(g.measureText(text).width) + 28;
  c.width = w; c.height = 48;
  g.font = "bold 32px system-ui, sans-serif";
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, 48, 14); g.fill();
  g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(text, 14, 26);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(w / 110, 48 / 110, 1);
  s.position.y = 2.35;
  s.userData.nameTag = true; // 名前のタグ（写真で消せるように）
  return s;
}
const romanizedNpc = {
  minori: "Minori Shirakaba", sora: "Sora Torii", koharu: "Koharu Mushitani", kenta: "Kenta Morino",
  rin: "Rin Sawai", yui: "Yui Hanada", aki: "Aki Sorano", kou: "Ko Tabata", kaede: "Kaede Kinoshita",
  shii: "Shii Kinno", tsubasa: "Tsubasa Haneda", hibari: "Hibari Nonomura", ageha: "Ageha Chono",
  hotaru: "Hotaru Ishikawa", haruto: "Haruto Maki", yuki: "Yuki Kitahara", sakura: "Sakura Nemoto",
  morio: "Morio Iwata", midori: "Midori Miyama", seseri: "Sesera Ogawa", nagi: "Nagi Kobayashi",
  tsumugi: "Tsumugi Kinoshita", kai: "Kai Yamabe", hatano: "Natsume Hatano", takumi: "Takumi Azegami",
  nana: "Nana Makiba", shizuku: "Shizuku Mizuno", yuto: "Yuto Inukai", akane: "Akane Sanpomichi",
  ren: "Ren Kitakaze", maron: "Maron", kuro: "Kuro", ryo: "Ryo Nishihata", nishimura: "Haruki Nishimura",
  mitsuki: "Mitsuki Nohara", hayate: "Hayate Tono", saki: "Saki Hatano", kanata: "Kanata Kirino",
  jiro: "Jiro Makino", daichi: "Daichi Hashirino", haru: "Haru Hinata", aoi: "Aoi Yugure",
  fukuro: "Fukuro Yoruno", hinata: "Hinata Miyama", taiga: "Taiga Torii", minoru: "Minoru Minamida",
  ayane: "Ayane Matsuura", souta: "Sota Hatanaka", higashino: "Ibuki Higashino", goro: "Goro Kitahara",
  shion: "Shion Kabasawa", yuzu: "Yuzu Namiki", sagisawa: "Seiji Saginuma", mori: "Genta Mori",
  mizuki: "Aya Mizuki", oki: "Hajime Oki", taikai: "Hayato Serino", quiz_guide: "Kotoha Tono",
  tag_guide: "Tag · Kakeru",
};
export const npcDisplayName = (def) => getLanguage() === "ja" ? def.name : romanizedNpc[def.id] || def.id;
// 頭の上の「！」（クエストあり）と「？」（報告できる）
function markSprite(ch, color) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  g.font = "bold 56px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 8; g.strokeStyle = "#5a3a00"; g.strokeText(ch, 32, 36);
  g.fillStyle = color; g.fillText(ch, 32, 36);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(0.6, 0.6, 1);
  return s;
}
// iNaturalist の写真は同じ場所に大きさ違いがある（small 240px・medium 500px・large 1024px）。
// 画面に出す大きさに合わせて、ブラウザに選ばせる（スマホの高精細な画面でも粗くならないように）
// max: いちばん大きくて "medium"（500px）か "large"（1024px）。表示を速くしたい所は "medium"
export function photoAttrs(url, sizes = "100vw", max = "large") {
  if (!url || !/\/small\.(jpe?g|png)/i.test(url)) return `src="${url || ""}"`;
  const at = (s) => url.replace(/\/small\./i, `/${s}.`);
  return `src="${at("medium")}" srcset="${at("small")} 240w, ${at("medium")} 500w${max === "large" ? `, ${at("large")} 1024w` : ""}" sizes="${sizes}"`;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fill = (t, sp) => String(t || "").replaceAll("{sp}", sp);
const nameHash = (t) => { let h = 2166136261; for (const ch of t) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };
// 名前に「さん」を付ける。名前の最後がもう「さん」「先生」なら付けない（「Aさんさん」にしない）
export const withSan = (s) => (/(さん|先生)$/.test(String(s).trim()) ? String(s).trim() : `${String(s).trim()}さん`);
const callName = (n) => n.def.call || (n.def.name.endsWith("先生") ? n.def.name.split(" ")[0] + "先生" : n.def.name.split(" ").pop() + "さん");

// config: data/quests.json の中身。obs: 観察記録（x, z, name, sci, iconic, photo, photoCredit, date, grade）
// buildings: 学内の名前のある建物（name, cx, cz, minX, maxX, minZ, maxZ）
// isFree(x, z): 人が立てる場所か。occupied: すでに何かがいる場所 [[x, z], ...]（牛など）
// inSeason(o, season): 記録がその季節のものか。ui: { showToast, showBubble, openPanel, closePanel, showDetail, groupName, showOnMap,
//   questsChanged(list)（受けているクエストが変わった。グループに知らせる）, teamQuests() → [{ id, name, list: [{ n, r }] }], sendFound(生き物, x, z) }
// areas: { forest, field, pasture, water } → 多角形（[x, z] の点の列）の配列。inArea(x, z): NPC を置いてよい範囲（大学の敷地）
// roads: 道（[x, z] の点の列）の配列。toXZ(経度, 緯度) → [x, z]。home: 白樺並木の前（はじめの場所）
export function createQuests({ scene, makePerson, makeDog, seasonalStyle, initialSeason, heightAt, obs, buildings, isFree, occupied = [], inSeason, config, ui, dev = false, areas = {}, inArea = () => true, roads = [], toXZ = null, homeXZ = null }) {
  const storyProgress = createProgress(localStorage, text => ui.showToast(text, 3000));
  const birch = createBirchNotebook(localStorage);
  const trialBirch = dev ? createBirchNotebook(null) : null;
  const meetings = encounters(localStorage, obs);
  function requestsFor(name) {
    return npcs.filter(n => unlocked(n) && current(n)?.name === name)
      .map(n => ({who:callName(n), state:state(n), distance:obsDist(level(n), diffFor(n))}));
  }
  function requestText(row) {
    if (row.state === "found") return row.who + "に報告しよう";
    if (row.state === "active") return row.who + "のお願い・" + row.distance + "m以内で写真を開こう";
    return row.who + "に話しかけてお願いを受けたら、もう一度探そう";
  }
  function meetingHistory() {
    const rows = [...meetings.seen.values()].reverse().filter(({o}) => visibleName(o.name));
    if (!rows.length) return "";
    return `<details class="meet-log"><summary>出会った生き物　${rows.length}種</summary>
      <p>初めて写真を開いた日です。お願いは受けた後に現地で写真を開くと進みます。</p>
      <div class="meet-list">${rows.map(({o,time}) => `<button type="button" data-meeting="${esc(o.id)}">
      <span>${esc(o.name)}<small>${new Date(time).toLocaleDateString("ja-JP")}</small></span>
      <small>${book[o.name] ? "野帳に登録済み" : "未登録"}</small></button>`).join("")}</div></details>`;
  }
  const MAX_ACTIVE = config.maxActive || 5;
  const exclude = new Set(config.exclude || []);
  let avoid = new Set();   // プレイヤーが苦手に選んだ分類
  let season = "all";
  function nearestBuilding(x,z) {
    let best = Infinity, f = null;
    for (const item of buildings) {
      const d = (item.cx-x)**2 + (item.cz-z)**2;
      if (d < best) { f = item; best = d; }
    }
    return {f, d:Math.sqrt(best)};
  }
  const topMonths = (list) => {
    const n = {};
    for (const o of list) { const m = Number(o.date?.slice(5, 7)); if (m) n[m] = (n[m] || 0) + 1; }
    return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([m]) => Number(m)).sort((a, b) => a - b);
  };

  // ---- NPC を置く。建物のまわりで、ほかの NPC や動物と 4m 以上離れた所を探す ----
  const taken = occupied.map((p) => [...p]);
  function placeNear(f) {
    for (const dist of [5, 8, 11, 14]) {
      const cands = [[f.cx, f.maxZ + dist], [f.cx, f.minZ - dist], [f.maxX + dist, f.cz], [f.minX - dist, f.cz],
        [f.maxX + dist * 0.7, f.maxZ + dist * 0.7], [f.minX - dist * 0.7, f.minZ - dist * 0.7], [f.maxX + dist * 0.7, f.minZ - dist * 0.7], [f.minX - dist * 0.7, f.maxZ + dist * 0.7]];
      for (const [x, z] of cands) if (isFree(x, z) && taken.every(([a, b]) => Math.hypot(a - x, b - z) > 4)) { taken.push([x, z]); return [x, z]; }
    }
    return null;
  }
  // ---- 林の中・畑の端・牧草地のふち・池のそばに置く（def.place）。だれが遊んでも同じ場所になるよう、乱数は NPC ごとに決まった値から作る ----
  const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const PLACE_LABEL = { forest: "林", field: "畑", pasture: "牧草地", water: "池", road: "道" };
  // 大学の建物の広がり（西側・東側を決めるのと、auto で場所を探す範囲に使う）
  const bx = buildings.flatMap((f) => [f.minX, f.maxX]), bz = buildings.flatMap((f) => [f.minZ, f.maxZ]);
  const box = { x0: Math.min(...bx) - 60, x1: Math.max(...bx) + 60, z0: Math.min(...bz) - 60, z1: Math.max(...bz) + 60 };
  const midX = (box.x0 + box.x1) / 2;
  // auto: ほかの NPC からいちばん離れた場所（人のいない所）を選ぶ
  function placeEmpty(rand, side) {
    let best = null, bd = 0;
    for (let t = 0; t < 2500; t++) {
      const x = box.x0 + rand() * (box.x1 - box.x0), z = box.z0 + rand() * (box.z1 - box.z0);
      if (side === "west" && x > midX) continue;
      if (side === "east" && x < midX) continue;
      if (!inArea(x, z) || !isFree(x, z)) continue;
      const d = Math.min(...taken.map(([a, b]) => Math.hypot(a - x, b - z)));
      if (d > bd) { bd = d; best = [x, z]; }
    }
    if (best) taken.push(best);
    return best;
  }
  // 目安の場所（anchor）のまわり r m の中か。目安がなければ、大学の敷地の中か
  const near = (x, z, A) => (A ? Math.hypot(x - A.x, z - A.z) <= A.r : inArea(x, z));
  // 道沿い: 道のすぐ脇（3m 横）に立つ
  function placeRoad(rand, A) {
    const segs = [];
    for (const r of roads) for (let k = 0; k + 1 < r.length; k++) {
      const [ax, az] = r[k], [bx, bz] = r[k + 1];
      if (!A || Math.hypot((ax + bx) / 2 - A.x, (az + bz) / 2 - A.z) <= A.r) segs.push([ax, az, bx, bz]);
    }
    for (let t = 0; t < 600 && segs.length; t++) {
      const [ax, az, bx, bz] = segs[Math.floor(rand() * segs.length)];
      const f = rand(), len = Math.hypot(bx - ax, bz - az) || 1;
      const sgn = rand() < 0.5 ? 1 : -1;
      const x = ax + (bx - ax) * f - ((bz - az) / len) * 3 * sgn, z = az + (bz - az) * f + ((bx - ax) / len) * 3 * sgn;
      if (!near(x, z, A) || !isFree(x, z)) continue;
      if (!taken.every(([a, b]) => Math.hypot(a - x, b - z) > 12)) continue;
      taken.push([x, z]);
      return [x, z];
    }
    return null;
  }
  function placeIn(kind, rand, side, A) {
    if (kind === "auto") return placeEmpty(rand, side);
    if (kind === "road") return placeRoad(rand, A);
    const midZ = (box.z0 + box.z1) / 2;
    const polys = (areas[kind] || []).filter((p) => p.length > 2).filter((p) => {
      const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
      if (A && Math.hypot(cx - A.x, cz - A.z) > A.r + 150) return false;
      if (!side) return true;
      // x は東、z は南
      return { west: cx < midX, east: cx > midX, northeast: cx > midX && cz < midZ, southwest: cx < midX && cz > midZ }[side] ?? true;
    });
    if (!polys.length) return null;
    // 林は、ふちから少し中に入った所。畑・牧草地・池は、ふちのすぐ外（あぜ道や岸）
    const inward = kind === "forest" ? 5 : kind === "water" ? -4 : -2.5;
    for (let t = 0; t < 800; t++) {
      const p = polys[Math.floor(rand() * polys.length)];
      const k = Math.floor(rand() * p.length), [ax, az] = p[k], [bx, bz] = p[(k + 1) % p.length];
      const f = rand(), x0 = ax + (bx - ax) * f, z0 = az + (bz - az) * f;
      const len = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / len, nz = (bx - ax) / len;
      for (const sgn of [1, -1]) {
        const x = x0 + nx * inward * sgn, z = z0 + nz * inward * sgn;
        if (pip(x, z, p) !== (kind === "forest")) continue;
        if (!(A ? Math.hypot(x - A.x, z - A.z) <= A.r + 150 : inArea(x, z)) || !isFree(x, z)) continue;
        if (!taken.every(([a, b]) => Math.hypot(a - x, b - z) > 15)) continue;
        taken.push([x, z]);
        return [x, z];
      }
    }
    return null;
  }
  // 散歩の道のり: いまの場所から walk m 先までの、建物にぶつからない向きを探す（行ったり来たりする）
  function walkPath(sx, sz, dist, rand) {
    // 見つからなければ、距離を短くして探し直す
    for (let t = 0; t < 72; t++) {
      const L = dist * [1, 0.7, 0.45][Math.floor(t / 24)];
      const a = rand() * Math.PI * 2, ex = sx + Math.sin(a) * L, ez = sz + Math.cos(a) * L;
      let ok = true;
      for (let k = 1; k <= 10 && ok; k++) { const x = sx + (ex - sx) * k / 10, z = sz + (ez - sz) * k / 10; ok = isFree(x, z) && inArea(x, z); }
      if (ok) return [[sx, sz], [ex, ez]];
    }
    return null;
  }
  function outfitFor(def, season) {
    if (!seasonalStyle || !season || def.uniform) return def.style;
    const k = [...def.id].reduce((sum, c) => sum + c.charCodeAt(0), 0);
    return seasonalStyle(def.style, season, k);
  }
  const npcs = (config.npcs || []).map((def, i) => {
    const style = outfitFor(def, initialSeason);
    const rand = seeded(1000 + i * 7919);
    const homes = (def.near || []).map((n) => buildings.find((f) => f.name === n)).filter(Boolean);
    // 目安の場所: anchor（[経度, 緯度]）か "home"（白樺並木）。radius m のまわりに置く
    const A = def.anchor === "home" && homeXZ ? { x: homeXZ[0], z: homeXZ[1], r: def.radius || 60 }
      : Array.isArray(def.anchor) && toXZ ? (([x, z]) => ({ x, z, r: def.radius || 150 }))(toXZ(def.anchor[0], def.anchor[1])) : null;
    let spot = def.place ? placeIn(def.place, rand, def.side, A) : null, home = null, where = null;
    // at: はじめの場所からのずれ [dx, dz]（m）。ふさがっていれば、まわりの空いた所へ
    if (!spot && Array.isArray(def.at) && homeXZ) {
      const [hx, hz] = [homeXZ[0] + def.at[0], homeXZ[1] + def.at[1]];
      for (let r = 0; r <= 6 && !spot; r += 1.5) for (let k = 0; k < 8 && !spot; k++) {
        const x = hx + Math.cos(k * Math.PI / 4) * r, z = hz + Math.sin(k * Math.PI / 4) * r;
        if (isFree(x, z)) spot = [x, z];
        if (r === 0) break;
      }
      if (spot) where = def.spotName || "白樺並木";
    }
    if (where) { /* 置き場所の名前は決まっている */ } else if (spot) {
      const nb = nearestBuilding(spot[0], spot[1]).f;
      where = def.spotName || (nb ? (PLACE_LABEL[def.place] ? `${nb.name}近くの${PLACE_LABEL[def.place]}` : `${nb.name}の近く`) : PLACE_LABEL[def.place] || "キャンパス");
    } else {
      for (const h of [...homes, buildings[(i * 7) % buildings.length]]) { spot = placeNear(h); if (spot) { home = h; break; } }
    }
    spot ||= [0, 0];
    // 犬からの依頼（kind: "dog"）: 話しかける相手は犬。飼い主（style）がそばについて歩く
    const isDog = def.kind === "dog";
    const mesh = isDog ? makeDog(def.breed) : makePerson(style);
    mesh.position.set(spot[0], heightAt(spot[0], spot[1]), spot[1]);
    const labelColor = def.color || (def.chance !== undefined ? "rgba(176,124,8,.95)" : def.unlockAfter ? "rgba(110,40,140,.9)" : isDog ? "rgba(150,60,40,.88)" : "rgba(120,70,10,.85)");
    const label = labelSprite(npcDisplayName(def), labelColor);
    if (isDog) label.position.y = 0.95;
    mesh.add(label);
    // 連れ: 人には散歩中の犬（def.dog）、犬には飼い主
    const buddy = isDog ? makePerson(style) : def.dog ? makeDog(def.dog) : null;
    if (buddy) {
      buddy.position.set(spot[0] + 1.2, heightAt(spot[0] + 1.2, spot[1]), spot[1]);
      scene.add(buddy);
      buddy.traverse((o) => { o.userData.npcIndex = i; });
    }
    const path = def.walk ? walkPath(spot[0], spot[1], def.walk, rand) : null;
    const marks = { "!": markSprite("!", "#ffd23a"), "?": markSprite("?", "#9be36b"), ...(def.game === "quiz" ? { g: markSprite("Q", "#c7b0ff") } : def.game === "guide" ? { g: markSprite("i", "#9be36b") } : def.game ?{ g: markSprite("★", "#7fd8ff") } : {}) };
    for (const m of Object.values(marks)) { m.visible = false; mesh.add(m); }
    // 見つけたあと、報告しに行く人の上に立つ緑の光の柱（遠くからでも見える）
    const beam = new THREE.Mesh(BEAM_GEO, new THREE.MeshBasicMaterial({ color: 0x8be35b, transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    beam.visible = false;
    mesh.add(beam);
    marks.beam = beam;
    scene.add(mesh);
    mesh.traverse((o) => { o.userData.npcIndex = i; });
    return { def, cands: [], blocked: false, mesh, marks, label, labelColor, where: where || home?.name || "キャンパス", yaw: (i * 2.4) % (Math.PI * 2), greeted: false,
      isDog, buddy, path, leg: 1, pause: 0, phase: 0, bphase: 0, markY: isDog ? 1.35 : 3.55,
      // めったに出ない人: 遊ぶたびに、この確率で現れる（開発者モードでは必ず）
      lucky: dev || def.chance === undefined || Math.random() < def.chance, style };
  });

  // 画面外でも散歩や依頼の進行は続ける。体・名札・連れが視野に入る前に描画へ戻す。
  const personBounds = new THREE.Sphere(new THREE.Vector3(), 10);
  function drawPerson(mesh, draw) {
    // visible だけでは、非表示中も手足や服の座標が毎フレーム計算される。
    if (draw && !mesh.parent) scene.add(mesh);
    if (!draw && mesh.parent === scene) scene.remove(mesh);
  }

  // ---- 季節と苦手な分類に合わせて、NPC ごとに頼む生き物の候補（易しい順）を決める ----
  let all = new Map();   // 季節に記録のある種（苦手な分類も含む）
  const questCache = new Map();
  function quest(name) {
    if (questCache.has(name)) return questCache.get(name);
    const records = all.get(name);
    if (!records) return null;
    // ヒントの丸の中心: 記録が離れた場所に分かれていると、平均ではどちらでもない所に丸が出てしまう。
    // まわり 60m にいちばん多く記録がある記録を選び、その 60m 以内の記録の平均にする（丸の中に必ず記録が入る）
    const near = (a) => records.filter((o) => Math.hypot(o.x - a.x, o.z - a.z) <= 60);
    const core = records.reduce((best, o) => { const c = near(o).length; return c > best.c ? { o, c } : best; }, { o: records[0], c: 0 }).o;
    const group = near(core);
    const cx = group.reduce((s, o) => s + o.x, 0) / group.length, cz = group.reduce((s, o) => s + o.z, 0) / group.length;
    const b = nearestBuilding(cx, cz);
    const q = { name, sci: records[0].sci, iconic: records[0].iconic, records, sample: records.find((o) => o.grade === "research") || records[0], cx, cz, months: topMonths(records), where: b.f && b.d < 250 ? b.f.name : null };
    questCache.set(name, q);
    return q;
  }
  function build() {
    all = new Map();
    questCache.clear();
    for (const o of obs) {
      if (!o.photo || !o.name || exclude.has(o.name) || !inSeason(o, season)) continue;
      if (!all.has(o.name)) all.set(o.name, []);
      all.get(o.name).push(o);
    }
    const ok = (k) => !avoid.has(all.get(k)[0].iconic);
    // 人ごとの好みの順（記録の多い＝見つけやすい順。レア NPC は記録の少ない順）
    const prefs = new Map();
    for (const n of npcs) {
      let list;
      if (n.def.species) list = n.def.species.filter((sp) => all.has(sp));
      else {
        const l = [...all.entries()].filter(([k, v]) => (n.def.groups || []).includes(v[0].iconic) && JP.test(k) && !NOT_SPECIES.test(k));
        // 同じ数のときは、名前から決まる乱数で並べる（五十音順に偏らないように。毎回同じ順になる）
        l.sort((a, b) => (n.def.pick === "rare" ? a[1].length - b[1].length : b[1].length - a[1].length) || nameHash(a[0]) - nameHash(b[0]));
        list = l.map(([k]) => k);
      }
      n.blocked = list.length > 0 && list.every((k) => !ok(k)); // 苦手な分類しか無いので頼めない
      n.subst = false;
      if (n.blocked && !n.def.species) {
        // 苦手な分類しか無い人は、ほかの分類（苦手でないもの）から、記録の多い順に代わりの生き物を頼む
        list = [...all.entries()].filter(([k, v]) => !avoid.has(v[0].iconic) && JP.test(k) && !NOT_SPECIES.test(k))
          .sort((a, b) => b[1].length - a[1].length || nameHash(a[0]) - nameHash(b[0])).map(([k]) => k);
        n.subst = list.length > 0;
      }
      prefs.set(n, list.filter(ok));
      n.cands = [];
    }
    // 同じ種をほかの人とだぶらせないよう、名前で決めてある人 → レア → ふつうの人の順に、1種ずつ順番に配る
    const order = [...npcs.filter((n) => n.def.species), ...npcs.filter((n) => !n.def.species && !n.subst && n.def.pick === "rare"), ...npcs.filter((n) => !n.def.species && !n.subst && n.def.pick !== "rare"), ...npcs.filter((n) => n.subst)];
    const used = new Set(), pos = new Map(order.map((n) => [n, 0]));
    for (let more = true; more;) {
      more = false;
      for (const n of order) {
        const list = prefs.get(n);
        let k = pos.get(n);
        while (k < list.length && used.has(list[k])) k++;
        if (k < list.length && n.cands.length < MAX_CANDS) { n.cands.push(list[k]); used.add(list[k]); more = true; }
        pos.set(n, k + 1);
      }
    }
    // 206: 季節のお題。この季節にしか記録のない種（2件以上）のうち、いちばん記録の多い種を、
    // その分類の人の最初のお願いにする。季節を決めない設定のときは出さない
    for (const n of npcs) n.eventSp = null;
    if (season !== "all") {
      const only = [...all.entries()]
        .filter(([k, v]) => v.length >= 2 && JP.test(k) && !NOT_SPECIES.test(k) && !avoid.has(v[0].iconic)
          && obs.every((o) => o.name !== k || inSeason(o, season)))
        .sort((a, b) => b[1].length - a[1].length || nameHash(a[0]) - nameHash(b[0]));
      for (const [k, v] of only) {
        const n = npcs.find((x) => !x.def.species && !x.subst && (x.def.groups || []).includes(v[0].iconic));
        if (!n) continue;
        for (const x of npcs) x.cands = x.cands.filter((c) => c !== k);
        n.cands.unshift(k); n.eventSp = k;
        break;
      }
    }
  }

  // ---- 進み具合: { 季節: { npcId: { done: [見つけて報告した種], active: 受けている種 | null, found: 見つけたか, hint: 地図のヒントを使ったか } } } ----
  let save = {};
  try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { save = {}; }
  const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  if (!isObj(save)) save = {}; // 保存データの形が崩れていても、始められるようにする
  const st = (n) => {
    if (!isObj(save[season])) save[season] = {};
    const x = save[season][n.def.id];
    return isObj(x) ? x : (save[season][n.def.id] = { done: [], active: null, found: false });
  };
  // 野帳（季節をまたいで、見つけた生き物を覚えておく）
  let book = {};
  let progressBeforePreview = null;
  try { book = JSON.parse(localStorage.getItem(BOOK_KEY)) || {}; } catch { book = {}; }
  // 野帳ができる前に見つけていた生き物も、野帳に入れる
  for (const bySeason of Object.values(save)) for (const [id, x] of Object.entries(bySeason)) for (const name of x.done || []) book[name] ||= { t: 0, npc: id, n: 1 };
  let bookRevision=0;
  const persist = () => {
    if (progressBeforePreview || ui.walk?.event) return;
    bookRevision++;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); localStorage.setItem(BOOK_KEY, JSON.stringify(book)); } catch { /* 保存できなくても続ける */ }
  };
  // その人に報告した回数（レベル）。多いほど難しいクエストになる
  // ヒント（地図・自動で簡単になった）を使って報告した分は、2回で1つと数える
  const level = (n) => { const s = st(n); return Math.max(0, s.done.length - Math.floor((s.as || 0) / 2)); };
  // いま頼まれている（または次に頼まれる）クエスト。まだ見つけていない種を易しい順に。全部見つけたら、もう一度探してもらう
  // C2: 今いる場所から200m 以内に記録がある種を選びやすくする。C3: 短いクエスト（近く・記録が多い）と長いクエスト（めずらしい）
  const NEAR_M = 200, PICK_POOL = 5, LINK_M = 150;
  const nearOf = (q, p) => (p ? Math.min(...q.records.map((o) => Math.hypot(o.x - p.x, o.z - p.z))) : Infinity);
  const questLength = (q, p = ui.playerXZ?.()) => (q.records.length <= 2 ? "long" : nearOf(q, p) <= NEAR_M && q.records.length >= 3 ? "short" : "");
  // 物語の対象は受注中だけ候補に加え、通常の配分を変えない。
  function canResume(n, s, name) {
    if (s.story !== name) return n.cands.includes(name);
    return !!stories[n.def.id] && all.get(name)?.some(o => readable(o) && !avoid.has(o.iconic));
  }
  const current = (n) => {
    const s = st(n);
    if (s.active && canResume(n,s,s.active)) return quest(s.active);
    if (!n.cands.length) return null;
    const pending = n.cands.filter((k) => !s.done.includes(k));
    if (!pending.length) return quest(n.cands[s.done.length % n.cands.length]);
    if (n.eventSp && pending.includes(n.eventSp)) return quest(n.eventSp); // 206: 季節のお題を先に
    // 毎フレーム呼ばれるので、選んだ結果を2秒おぼえておく
    const now = performance.now();
    if (n._pick && now - n._pickT < 2000 && pending.includes(n._pick) && n._pickLen === (s.len || "")) { n._link = n._pickLink; return quest(n._pick); }
    const p = ui.playerXZ?.();
    const pool = pending.slice(0, PICK_POOL).map(quest).filter(Boolean);
    let q = pool[0];
    // C6: 前に報告した種と同じあたり（150m 以内）で記録されている種を、次に頼む
    const last = s.done.length ? quest(s.done[s.done.length - 1]) : null;
    const linked = last && !s.len ? pool.filter((x) => Math.hypot(x.cx - last.cx, x.cz - last.cz) <= LINK_M) : [];
    n._link = null;
    if (linked.length) { q = linked[0]; n._link = last.name; }
    else if (s.len === "long") q = [...pool].sort((a, b) => a.records.length - b.records.length)[0];
    else {
      const near = pool.filter((x) => nearOf(x, p) <= NEAR_M);
      if (near.length) q = s.len === "short" ? [...near].sort((a, b) => b.records.length - a.records.length)[0] : near[0];
    }
    n._pick = q?.name; n._pickT = now; n._pickLen = s.len || ""; n._pickLink = n._link;
    return q || quest(pending[0]);
  };
  // ---- 見つけた場所（種ごと）。60m 以上はなれた場所は、別の場所として数える ----
  const SPOT_KEY = "spots1", SPOT_GAP = 60;
  let spots = (() => { try { return JSON.parse(localStorage.getItem(SPOT_KEY) || "{}") || {}; } catch { return {}; } })();
  function addSpot(name, o) {
    const list = (spots[name] ||= []);
    if (list.every(([x, z]) => Math.hypot(x - o.x, z - o.z) > SPOT_GAP)) {
      list.push([Math.round(o.x), Math.round(o.z)]);
      if (!progressBeforePreview) try { localStorage.setItem(SPOT_KEY, JSON.stringify(spots)); } catch { /* 保存できなくても続ける */ }
    }
    return list.length;
  }
  // 親しさ「なかよし」（3回報告）から、見つけたその場で報告できる
  const QUICK_REPORT_TIER = 2;
  // ---- B2: 見つけたときに「なにに気づいた？」を1つ選ぶ ----
  const NOTE_KEY = "notice1";
  let notes = (() => { try { return JSON.parse(localStorage.getItem(NOTE_KEY) || "{}") || {}; } catch { return {}; } })();
  const NOTICE_SETS = {
    Plantae: [["color", "花や実の色"], ["leaf", "葉の形"], ["place", "生えていた場所"], ["around", "まわりの植物"]],
    Aves: [["move", "鳴き声や動き"], ["color", "色や模様"], ["place", "いた場所（木・地面・水べ）"], ["flock", "群れか1羽か"]],
    Fungi: [["color", "色や形"], ["size", "大きさ"], ["place", "生えていた所（木・土・落ち葉）"], ["around", "まわりの様子"]],
    _: [["color", "色や模様"], ["size", "大きさ"], ["place", "いた場所"], ["doing", "していたこと（食べる・飛ぶ など）"]],
  };
  // 「色」「場所」などの保存キーは分類ごとに意味が異なる。
  function noticeLabel(name, iconic = all.get(name)?.[0]?.iconic || obs.find(o => o.name === name)?.iconic) {
    const key = notes[name];
    return (NOTICE_SETS[iconic] || NOTICE_SETS._).find(([k]) => k === key)?.[1] || key;
  }
  function askNotice(n, q) {
    const set = NOTICE_SETS[q.iconic] || NOTICE_SETS._;
    talking = n;
    showWindow(n, `<p>${esc(q.name)}を見つけたね！よく見て、なにに気づいた？</p><p class="q-recall-help">1つ選ぶと、野帳に残るよ</p>`,
      [...set.map(([k, label]) => [label, () => { notes[q.name] = k; if (!progressBeforePreview) try { localStorage.setItem(NOTE_KEY, JSON.stringify(notes)); } catch { /* 保存できなくても続ける */ } ui.showToast(`野帳に「${label}」を書いたよ`, 2200); close(); }]),
       ["あとで", close]]);
  }
  // 見つけたときは生き物の詳細が開いているので、詳細を閉じてから「なにに気づいた？」を聞く（窓が重ならないように）
  function askNoticeLater(n, q) {
    const detailEl = document.getElementById("detail");
    const tryAsk = (left) => {
      if (st(n).active !== q.name || notes[q.name]) return; // もう報告した・もう書いた
      if (detailEl && !detailEl.hidden) { if (left > 0) setTimeout(() => tryAsk(left - 1), 400); return; } // 2分ほど待つ
      if (el.hidden && bookEl.hidden && journalEl.hidden) askNotice(n, q);
    };
    tryAsk(300);
  }
  const isRepeat = (n, q) => st(n).done.includes(q.name);
  // ---- NPC との親しさ: その人に報告した回数（季節をまたいで数える）で段階が上がる ----
  const FRIEND_TIERS = [[0, "はじめまして"], [1, "顔見知り"], [3, "なかよし"], [6, "親友"], [10, "大の仲よし"]];
  const friendCount = (n) => progressBeforePreview && !n.def.game ? FRIEND_TIERS.at(-1)[0] :
    Object.values(save).reduce((a, bySeason) => a + (bySeason[n.def.id]?.done?.length || 0), 0);
  const friendTier = (n) => { const c = friendCount(n); let k = 0; FRIEND_TIERS.forEach(([min], i) => { if (c >= min) k = i; }); return k; };
  function friendHtml(n) {
    const c = friendCount(n), k = friendTier(n), next = FRIEND_TIERS[k + 1];
    return `<span class="q-friend">${icon("heart").repeat(Math.max(1, k))} ${FRIEND_TIERS[k][1]}${next ? `<small>（「${next[1]}」まで、あと${next[0] - c}回の報告）</small>` : ""}</span>`;
  }
  // 親しくなったときのおみやげ（その人の得意な分類で変える）。段階 1〜4 で1つずつ
  const GIFTS = {
    Plantae: ["押し花のしおり", "木の実のかざり", "葉っぱのスケッチ", "とっておきの花の種"],
    Aves: ["拾った鳥の羽根", "鳥の声のメモ帳", "手作りの巣箱の模型", "愛用の双眼鏡ストラップ"],
    Insecta: ["抜けがらのお守り", "虫の観察ルーペ", "蝶の模様のハンカチ", "標本箱のミニチュア"],
    Mammalia: ["どんぐりのストラップ", "足あとの型", "けもの道の地図", "使いこんだフィールドノート"],
    Fungi: ["きのこのイラストカード", "胞子の模様のしおり", "落ち葉の小箱", "秘密のきのこスポットのメモ"],
    Amphibia: ["カエルの折り紙", "雨音の録音", "水辺の小石", "雨の日のお守り"],
    other: ["手書きのお礼のカード", "キャンパスの絵はがき", "お気に入りの観察メモ", "いつものお守り"],
  };
  // おみやげの見た目（アイコンと色）
  const GIFT_LOOK = {
    "押し花のしおり": ["flower", "#d96b8f"], "木の実のかざり": ["tree", "#9a6b3f"], "葉っぱのスケッチ": ["leaf", "#4f8a3c"], "とっておきの花の種": ["sakura", "#e48aa8"],
    "拾った鳥の羽根": ["bird", "#5a86b8"], "鳥の声のメモ帳": ["book", "#3d7fa8"], "手作りの巣箱の模型": ["here", "#a0703c"], "愛用の双眼鏡ストラップ": ["telescope", "#4a5f78"],
    "抜けがらのお守り": ["bug", "#b08a3c"], "虫の観察ルーペ": ["search", "#3c8a7a"], "蝶の模様のハンカチ": ["butterfly", "#c86ab8"], "標本箱のミニチュア": ["chart", "#7a6a4f"],
    "どんぐりのストラップ": ["paw", "#8a5a2f"], "足あとの型": ["paw", "#6f5a48"], "けもの道の地図": ["map", "#5f7f4f"], "使いこんだフィールドノート": ["book", "#5f6f3f"],
    "きのこのイラストカード": ["mushroom", "#c0583c"], "胞子の模様のしおり": ["mushroom", "#8a6aa8"], "落ち葉の小箱": ["leaf", "#c07a2f"], "秘密のきのこスポットのメモ": ["map", "#8a4f3c"],
    "カエルの折り紙": ["frog", "#3f9a5a"], "雨音の録音": ["drop", "#3f7fbf"], "水辺の小石": ["drop", "#6f8a9a"], "雨の日のお守り": ["rain", "#4f6fa8"],
    "手書きのお礼のカード": ["heart", "#d1607a"], "キャンパスの絵はがき": ["photo", "#3f8aa8"], "お気に入りの観察メモ": ["book", "#7a6a3f"], "いつものお守り": ["star", "#c9a227"],
  };
  const giftIcon = (item) => { const [ic, c] = GIFT_LOOK[item] || ["gift", "#b0435a"]; return `<span class="gift-art" style="--gc:${c}">${icon(ic) || icon("gift")}</span>`; };
  const GIFT_KEY = "npcGifts";
  let gifts = (() => { try { return JSON.parse(localStorage.getItem(GIFT_KEY)) || []; } catch { return []; } })();
  const FRIEND_LINES = ["", "また会えたね。きみの名前、覚えたよ。", "いつもありがとう。きみと探すの、楽しいな。", "もうすっかり親友だね。とっておきの話を教えてあげる。", "きみがいてくれて、ほんとうによかった。これからもよろしくね！"];
  function giveGift(n, k) {
    const list = GIFTS[(n.def.groups || [])[0]] || GIFTS.other;
    const item = list[k - 1] || list[list.length - 1];
    if (!gifts.some((g) => g.npc === n.def.id && g.tier === k)) {
      gifts.push({ npc: n.def.id, tier: k, item, t: Date.now() });
      if (!progressBeforePreview) try { localStorage.setItem(GIFT_KEY, JSON.stringify(gifts)); } catch { /* 保存できなくても続ける */ }
    }
    return item;
  }
  // 親しくなったときの窓の中身（開発者用の見本でも使う）
  const friendUpHtml = (n, k, item) => `<div class="q-friendup">${icon("heart")} <b>${esc(callName(n))}と「${esc(FRIEND_TIERS[k][1])}」になった！</b>
      <p>${esc(FRIEND_LINES[k])}</p><p class="q-gift">${giftIcon(item)}<span>おみやげ「${esc(item)}」をもらった（野帳の「ランクとバッジ」で見られる）</span></p></div>`;
  function friendUp(n, before) {
    const k = friendTier(n);
    if (k <= before || k < 1) return "";
    const item = giveGift(n, k);
    // 日本語では窓の中に書くので、吹き出しは重ねない（ほかの言語は窓の中身が短いので、吹き出しで知らせる）
    if (getLanguage() !== "ja") ui.showToast(`${callName(n)}と「${FRIEND_TIERS[k][1]}」になった！おみやげ「${item}」をもらった`, 4500);
    return friendUpHtml(n, k, item);
  }
  const state = (n) => { const s = st(n), q = current(n); return !q ? "done" : s.active === q.name ? (s.found ? "found" : "active") : "none"; };
  const doneCount = () => Object.values(save).reduce((s, bySeason) => s + Object.values(bySeason).reduce((a, x) => a + (x.done?.length || 0), 0), 0);
  const speciesCount = () => Object.keys(book).length;
  // ひみつの人は、報告の数がたまると現れる（開発者モードでは、はじめから現れる）
  // 話しかけたことのある人（一覧では、話しかけるまで名前を「？？？」にする）
  const MET_KEY = "questMet";
  let met = new Set((() => { try { const v = JSON.parse(localStorage.getItem(MET_KEY)); return Array.isArray(v) ? v : []; } catch { return []; } })());
  // シークレット: 先生（報告の数で現れる）と、時間で現れる人。会うまでは一覧にも出さない
  const secret = (n) => !!(n.def.unlockAfter || n.def.hours);
  const revealed = (n) => dev || !n.def.unlockAfter || doneCount() >= n.def.unlockAfter;
  // 時間で出る人（hours: [何時から, 何時まで]。夜をまたいでもよい）。ゲームの時刻で決める
  const inHours = ([a, b], h) => (a <= b ? h >= a && h < b : h >= a || h < b);
  const present = (n) => dev || (n.lucky && (!n.def.hours || inHours(n.def.hours, ui.hour?.() ?? 12)));
  // いまキャンパスにいる人。クエストを受けている途中の人は、条件に合わないときも残す（報告できるように）
  const unlocked = (n) => !!progressBeforePreview || (revealed(n) && (present(n) || (st(n).active && current(n)?.name === st(n).active)));
  const activeCount = () => npcs.filter((n) => unlocked(n) && ["active", "found"].includes(state(n))).length;

  // ---- 会話の窓 ----
  const el = document.getElementById("quest");
  el.classList.add("sheet"); // 下からせり上がる窓（sheet.js）
  const logEl = document.getElementById("questlog");
  const journalEl = document.getElementById("journal");
  let talking = null;
  let talkOrigin = null, journalOrigin = null;
  const prevButton = className => `<button type="button" class="paper-prev ${className}" aria-label="前の画面に戻る">${icon("back")} 戻る</button>`;
  function previousTalk() {
    if (el.classList.contains("closing")) return;
    const back=talkOrigin;
    close();
    back?.();
  }
  let offeringQuest = false;
  const conversation = createNpcConversation(el, ui.conversation, close);
  // map: 地図のヒント（ミニマップの黄色い円）を使っているか
  // lv: その人のレベル。上がるほどヒントが減る（季節 → 場所の順に消える）
  // ---- クエストの難しさ: auto（報告の数で かんたん → ふつう → むずかしい）/ easy / normal / hard ----
  // かんたん: 対象の目印が光る・地図の円がはじめから出る・観察の距離 +4m
  // むずかしい: 場所と月のヒントを出さない・観察の距離 -2m
  const DIFF_KEY = "questDiff";
  let diffMode = (() => { try { return localStorage.getItem(DIFF_KEY) || "auto"; } catch { return "auto"; } })();
  const DIFF_NAMES = { easy: "かんたん", normal: "ふつう", hard: "むずかしい" };
  const diff = () => (diffMode !== "auto" ? diffMode : doneCount() < 5 ? "easy" : doneCount() < 15 ? "normal" : "hard");
  // 自動のとき、引き受けてから長く見つからないクエストは、1段ずつ簡単にする（5分で1段、10分で「かんたん」）
  const DIFF_ORDER = ["easy", "normal", "hard"];
  const EASE_MIN = [5, 10];
  const easeSteps = (n) => {
    const s = st(n);
    if (diffMode !== "auto" || !s.active || s.found) return 0;
    if (!s.at) { s.at = Date.now(); persist(); } // 前の版で受けたクエストは、今から数える
    const min = (Date.now() - s.at) / 60000;
    return min >= EASE_MIN[1] ? 2 : min >= EASE_MIN[0] ? 1 : 0;
  };
  const diffFor = (n) => { const d = diff(); if (!n) return d; return DIFF_ORDER[Math.max(0, DIFF_ORDER.indexOf(d) - easeSteps(n))]; };
  const obsDist = (lv, d = diff()) => Math.max(3, observeDist(lv) + ({ easy: 4, normal: 0, hard: -2 }[d] || 0));
  // 引き受けてからの分（前の版で受けたものは、今から数える）
  const minutesOn = (n) => { const s = st(n); if (!s.active) return 0; if (!s.at) { s.at = Date.now(); persist(); } return (Date.now() - s.at) / 60000; };
  const RELAX_MONTH_MIN = 10;
  // 会話の写真、説明、クエスト一覧の印で、手がかりの出し方をそろえる。
  function hintVisibility(q, n, level, difficulty) {
    const lv = difficulty === "hard" ? Math.max(level, 6) : difficulty === "easy" ? 0 : level;
    const relaxMonth = difficulty === "hard" && n && minutesOn(n) >= RELAX_MONTH_MIN;
    return { lv, month:(lv < 4 || relaxMonth) && q.months.length > 0, place:lv < 6 };
  }
  const hints = (q, map, level = 0, d = diff(), n = null) => {
    const { lv, month, place } = hintVisibility(q, n, level, d);
    return [
    d === "easy" ? `${icon("star")} 難しさ「かんたん」：探している生き物の目印に、光の柱が立っているよ` : "",
    `${icon("here")} ${esc(!place ? t("どこで見たかは、もう教えないよ。自分で探してみて") : q.where ? t("「{place}」のあたりで記録されているよ", { place: placeName(q.where) }) : t("キャンパスのどこかで記録されているよ"))}`,
    month ? `${icon("clock")} ${esc(t("記録の多い月"))}: ${esc(monthNames(q.months))}${lv >= 4 ? esc(t("（10分たったので教えるね）")) : ""}` : "",
    map ? `${icon("map")} ${esc(t("ミニマップの黄色い円のあたりを探してみて"))}` : "",
    `${icon("search")} ${esc(t("目印から {distance} m 以内で、写真をクリックかタップして観察しよう", { distance: obsDist(lv, d) }))}`,
  ].filter(Boolean).map((t) => `<li>${t}</li>`).join(""); };
  // ヒントの段階の印（場所・月・地図・光）。出ているものだけ塗る
  const hintPips = (q, n) => {
    const d = diffFor(n), { month, place } = hintVisibility(q, n, level(n), d);
    const on = [["here", "場所", place], ["clock", "月", month],
      ["map", "地図", !!st(n).hint || d === "easy"], ["star", "光", d === "easy"]];
    return `<span class="q-pips" aria-label="出ているヒント">${on.map(([ic, label, o]) => `<span class="q-pip ${o ? "on" : ""}" title="${esc(label)}${o ? "" : "（まだ）"}">${icon(ic)}<small>${esc(label)}</small></span>`).join("")}</span>`;
  };
  const monthNames = (months) => months.map((month) =>
    new Intl.DateTimeFormat(getLanguage(), { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, month - 1, 1)))
  ).join(", ");
  const starRow = (lv) => `<span class="q-stars" title="${esc(t("むずかしさ"))} ${stars(lv)} / 5">${esc(t("むずかしさ"))} ${icon("star").repeat(stars(lv))}</span>`;
  const targetCard = (q, map = false, lv = 0, n = null) => `<div class="q-target">${n ? "" : `<img ${photoAttrs(q.sample.photo, "120px")} alt="${esc(speciesName(q.sample, q.name))}" />`}
      <div><b>${esc(speciesName(q.sample, q.name))}</b><i class="sci">${esc(q.sci || "")}</i>${starRow(lv)}${findTag(q.name)}<ul>${hints(q, map, lv, diffFor(n), n)}</ul>
      <small>${esc(t("写真"))} <span translate="no">${esc(q.sample.photoCredit || "")}</span>（iNaturalist）</small>
      ${ui.askShiori?.(q.sample, true) || ""}</div></div>`;

  // 新しい種が野帳に入ったとき: 場所と時間帯のスタンプを残し、画面の側（記念カードの演出）へ知らせる
  function newInBook(name, b, place) {
    // 報告の直後に野帳で開く一枚を、報告画面の間に用意しておく。
    warmPhoto(bookRecord(name)?.photo, "large");
    const st = ui.stampNow?.();
    if (st) b.st = place ? { ...st, p: place } : st;
    persist();
    const gain = growth.register(name);
    notebook.outfit.milestone(bookRecord(name));
    ui.onNewSpecies?.({ name, b, count: speciesCount(), gain });
    return gain;
  }
  function showWindow(n, body, buttons, page = null) {
    const d = n.def;
    const action = ([label], i) => `<button type="button" data-i="${i}" class="${i ? "" : "primary"}">${i ? "" : "<kbd>Enter</kbd>"}${label}</button>`;
    if (page) {
      // 「別のお願い」は手がかりとともに開く。返事とキャンセルはいつでも選べる。
      const swap = page.beat === "offer" && buttons.length > 2;
      const actions = buttons.map(action);
      if (swap) page.extra = `<div class="npc-alternate">${actions.splice(1, buttons.length - 2).join("")}</div>`;
      conversation.show(n, page, body, actions.join(""));
      el.insertAdjacentHTML("afterbegin",prevButton("npc-previous"));
    } else {
      conversation.end();
      el.innerHTML = `<div class="sheet-grip" aria-hidden="true"></div><div class="q-head">${prevButton("q-previous")}<span class="q-face">${(icon(d.face) || icon("smile"))}</span><div><b>${esc(npcDisplayName(d))}</b>${getLanguage() === "ja" && d.role ? `<small>${esc(d.role)}</small>` : ""}${d.game ? "" : friendHtml(n)}</div><button type="button" class="q-close" aria-label="閉じる">${icon("close")}</button></div>
      <div class="q-body">${body}</div>
      <div class="q-buttons">${buttons.map(action).join("")}</div>`;
    }
    el.querySelector(".paper-prev").onclick = previousTalk;
    el.querySelector(".q-close")?.addEventListener("click", close);
    el.querySelectorAll("button[data-i]").forEach(b => b.onclick = e => {
      e.stopPropagation();
      if (el.contains(b) && !el.classList.contains("closing")) buttons[Number(b.dataset.i)][1]();
    });
    if (el.hidden || el.classList.contains("closing")) { const was = el.hidden || el.classList.contains("closing"); resetSheet(el); el.hidden = false; if (was) ui.openPanel(); }
  }
  // ---- D1: 思い出すクイズ。この人に報告して2日以上たった種を、写真から思い出す（3日に1回まで・点はつけない） ----
  const RECALL_KEY = "recall1", RECALL_AFTER = 2 * 86400000, RECALL_GAP = 3 * 86400000;
  let recall = (() => { try { return JSON.parse(localStorage.getItem(RECALL_KEY) || "{}") || {}; } catch { return {}; } })();
  const saveRecall = () => { if (!progressBeforePreview) try { localStorage.setItem(RECALL_KEY, JSON.stringify(recall)); } catch { /* 保存できなくても続ける */ } };
  let forceRecall = null; // 確認用
  function recallDue(n) {
    if (forceRecall === n.def.id) { forceRecall = null; const any = Object.keys(book).find((k) => obs.some((o) => o.name === k && o.photo)); if (any) return any; }
    const now = Date.now();
    if (now - (recall._last?.[n.def.id] || 0) < RECALL_GAP) return null;
    return Object.entries(book).filter(([k, b]) => b.npc === n.def.id && b.t && now - b.t >= RECALL_AFTER && now - (recall[k] || 0) >= RECALL_GAP && obs.some((o) => o.name === k && o.photo))
      .sort((a, b) => (recall[a[0]] || a[1].t) - (recall[b[0]] || b[1].t))[0]?.[0] || null;
  }
  function showRecall(n, name) {
    const recs = obs.filter((o) => o.name === name && o.photo);
    const pic = recs.find((o) => o.id !== sampleOf(name)?.id) || recs[0]; // 前に見たのと別の写真
    const label = spName(name);
    const iconic = pic.iconic;
    const others = [...new Set(obs.filter((o) => o.name !== name && o.iconic === iconic && JP.test(o.name) && !NOT_SPECIES.test(o.name)).map((o) => o.name))];
    const fromBook = Object.keys(book).filter((k) => k !== name && others.includes(k));
    const pool = [...fromBook, ...others.filter((k) => !fromBook.includes(k))];
    const pickDistractors = () => { const out = []; for (const k of pool) { if (out.length >= 2) break; if (Math.random() < 0.6 || pool.length - pool.indexOf(k) <= 2 - out.length) out.push(k); } return out; };
    const finish = (ok) => {
      recall[name] = Date.now(); (recall._last ||= {})[n.def.id] = Date.now(); saveRecall();
      const where = spots[name]?.length ? `${spots[name].length}か所で見つけた` : "";
      const note = notes[name] ? `きみは「${noticeLabel(name)}」に気づいていたね` : "";
      showWindow(n, `<p>${ok ? "そう、" : "これは"}<b>${esc(label)}</b>${ok ? "だよ！よく覚えてたね。" : "だよ。また見に行ってみてね。"}</p>
        <div class="q-recall"><img ${photoAttrs(pic.photo, "120px", "medium")} alt="${esc(label)}" /><p>${esc([book[name]?.t ? `${new Date(book[name].t).toLocaleDateString(getLanguage(), { month: "numeric", day: "numeric" })}に見つけた` : "", where, note].filter(Boolean).join("・"))}</p></div>`,
        [["つづける", () => open(n)]]);
    };
    const choose = () => {
      const opts = [name, ...pickDistractors()].sort(() => Math.random() - 0.5);
      showWindow(n, `<p>どれだと思う？</p><div class="q-recall"><img ${photoAttrs(pic.photo, "120px", "medium")} alt="" /></div>`,
        opts.map((k) => [spName(k), () => finish(k === name)]));
    };
    const first = label.slice(0, 1);
    showWindow(n, `<p>前に見つけてくれた生き物だよ。名前を思い出せるかな？</p>
      <div class="q-recall"><img ${photoAttrs(pic.photo, "120px", "medium")} alt="" /><p>手がかり：「${esc(first)}」で始まる ${label.length}文字</p></div>
      <p class="q-recall-help">まず頭の中で思い出してから、答えを見てね（まちがえても大丈夫）</p>`,
      [["思い出した！答えを見る", () => showWindow(n, `<p>答えは <b>${esc(label)}</b>。合ってた？</p>`, [["合ってた", () => finish(true)], ["ちがった", () => finish(false)]])],
       ["選択肢を見る", choose], ["今はやめる", () => { recall[name] = Date.now(); saveRecall(); open(n); }]]);
  }
  function visit(n) {
    if (!el.hidden && !el.classList.contains("closing")) return;
    if (n.def.game) {
      const returning = n.def.game === "guide" && (ui.returningToShiori?.() || ui.walk?.seen && !ui.walk.reported);
      const { line, reply } = reception(n.def, returning);
      const proceed = () => {
        resetSheet(el);
        el.hidden = true;
        talking = null;
        conversation.end();
        ui.closePanel();
        ui.openGame?.(n, () => visit(n));
      };
      talking = n;
      offeringQuest = false;
      showWindow(n, "", [[reply, proceed], ["また今度", close]],
        { ...speaker(n), beat:"welcome", pair:false, line, familiar:n.def.game === "guide" });
      return;
    }
    open(n, { pair:firstMeeting(met.has(n.def.id), friendCount(n), state(n)) });
  }
  function speaker(n) {
    const d = n.def;
    if (getLanguage() !== "ja") return { speaker:npcDisplayName(d) };
    if (n.isDog) return { speaker:d.role.split("（")[0], role:`${d.call}の飼い主` };
    return { speaker:d.game === "tag" ? d.call : d.name, role:d.role?.split(/[・（]/)[0] };
  }
  function questPage(n, q, s, now, lv, found, milestone, face, buttonCount) {
    const ja = getLanguage() === "ja", familiar = friendTier(n) >= 2;
    const beat = now === "none" ? "offer" : now;
    const name = q && speciesName(q.sample, q.name);
    // 季節をまたいだら、この人に報告して野帳に残った一枚を思い出す。
    const previous = s.done.filter(visibleName).at(-1) || (friendCount(n) && Object.keys(book).reverse().find(name => book[name].npc === n.def.id && visibleName(name)));
    const line = ja ? questLine(n.def, now, q?.name, {
      familiar, previous, note:q && noticeLabel(q.name, q.iconic), hint:s.hint,
      substitute:n.subst, repeat:q && isRepeat(n, q), blocked:n.blocked,
    }) : !q ? t(n.blocked ? "苦手な生き物を除くと、今は頼めるクエストがありません。" : "今は頼めるクエストがありません。")
      : t(now === "none" ? "探してほしい生き物：{name}" : now === "active" ? "探している生き物：{name}" : "報告を野帳に記録しました：{name}", { name });
    const page = { ...face, ...speaker(n), beat, familiar, line };
    if (!q) return page;
    const photo = conversationPhoto(q.sample, found);
    const record = photo?.record;
    const report = now === "found";
    const { month, place } = hintVisibility(q, n, lv, diffFor(n));
    const caption = report ? [record?.date, record?.user].filter(Boolean).join("　")
      : s.hint ? t("ミニマップの黄色い円のあたりを探してみて")
      : month ? t("記録の多い月") + "　" + monthNames(q.months)
      : place && q.where ? placeName(q.where) : q.sci;
    const label = report ? (photo?.observed ? "野帳に記録した一枚" : "参考写真")
      : now === "active" ? "探している生き物" : withSan(callName(n)) + "のお願い";
    page.card = { name, label:ja ? label : t(photo?.observed ? "見つけた" : "参考写真"), url:record?.photo, caption };
    page.more = report ? (ja ? milestone || "野帳の記録とお礼" : t("報告")) : now === "none" && buttonCount > 2 ? "手がかり・ほかのお願い" : "手がかりを見る";
    page.friend = ja ? friendHtml(n) : "";
    if (report && record) {
      page.extra = `<small class="npc-credit" translate="no">${esc(t("写真"))}　${esc(record.photoCredit || record.user || "")}　${esc(record.date || "")}</small>`;
    }
    if (now === "none" && activeCount() >= MAX_ACTIVE) {
      page.warning = `<p class="q-warn">${esc(t("同時に引き受けられるクエストは5つまでです。"))}</p>`;
    }
    return page;
  }
  function acceptQuest(s, name, story = false) {
    s.active = name; s.found = false; s.at = Date.now();
    delete s.eased; delete s.sh; delete s.inSaid; delete s.fo;
    if (story) s.story = name;
    persist();
    ui.showToast(`クエスト開始：${name}を探そう（${activeCount()}/${MAX_ACTIVE}）`);
  }
  const storyRecords = () => obs.filter(o => !exclude.has(o.name) && !avoid.has(o.iconic) && visibleName(o.name));
  function storyEntry(n) {
    const id = n.def.id, story = stories[id];
    if (!story || getLanguage() !== "ja" || ui.walk?.event || progressBeforePreview) return null;
    const row = storyProgress.get(id);
    const status = row.work ? "つづき" : row.done.length === story.episodes.length ? "読み返す" : "お話を聞く";
    return { title:story.title, label:status, run() {
      offeringQuest = false;
      const s = st(n);
      const reserved = new Set(npcs.filter(x => x !== n).map(x => st(x).active).filter(Boolean));
      storyMenu({
        id, progress:storyProgress, reports:friendCount(n), close,
        anchor:n.mesh.position, records:storyRecords(),
        inBook:name => !!book[name] && !book[name].shown,
        current:() => ({season,name:s.active}),
        available:(o,active) => all.has(o.name) && inSeason(o,season) && JP.test(o.name) && !NOT_SPECIES.test(o.name) &&
          (active.name ? active.name === o.name : !reserved.has(o.name)),
        accept(o) {
          if (s.active === o.name) return;
          if (s.active || s.paused) return "前のお願いが残っているよ。先にそちらを終わらせよう。";
          if (activeTotal(save[season]) >= MAX_ACTIVE) return "お願いがいっぱいだね。ひとつ報告したら、またここから始めよう。";
          acceptQuest(s, o.name, true);
        },
        show(content,buttons) {
          showWindow(n,"",buttons,{...speaker(n),beat:"reply",pair:false,line:content.line,story:content});
        },
      });
    }};
  }
  function open(n, face = null) {
    if (n.def.game) { ui.openGame?.(n); return; }
    if (ui.walk && !ui.walk.buddy) {
      if (!ui.walk.reported) { ui.showToast("まずは白樺並木のシオリさんに、見つけた写真を見せよう"); return; }
      const other = npcs.find(x => x !== n && !x.def.game && unlocked(x) && st(x).active);
      if (other) { ui.showToast(`まずは${withSan(callName(other))}の頼みをかなえよう`); return; }
    }
    if (!journalEl.hidden) closeJournal(true);
    if (state(n) === "none" && el.hidden) { const due = recallDue(n); if (due) { talking = n; showRecall(n, due); return; } }
    talking = n;
    const introduce = face?.pair && !met.has(n.def.id);
    if (!met.has(n.def.id)) { met.add(n.def.id); if (!progressBeforePreview && !ui.walk?.event) try { localStorage.setItem(MET_KEY, JSON.stringify([...met])); } catch { /* 保存できなくても続ける */ } }
    const s = st(n), q = current(n), d = n.def, now = state(n);
    if (introduce && q && now === "none") {
      offeringQuest = false;
      const pages = getLanguage() === "ja" ? greetings(d, n.subst)
        : [["学内で探している生き物がいるんだ。手を貸してくれる？", "次へ"]];
      const endIntro = () => open(n, face);
      const say = i => {
        const [line, reply] = pages[i];
        const next = i + 1 < pages.length ? () => say(i + 1) : endIntro;
        showWindow(n, "", [[esc(reply), next]], {
          ...speaker(n), ...face, line, beat:i ? "reply" : "hello", skip:pages.length > i + 1 && endIntro,
        });
      };
      warmPhoto(q.sample.photo, "medium");
      say(0);
      return;
    }
    offeringQuest = !!q && now === "none";
    let body, buttons, found, milestone;
    const lv = level(n);
    if (!q) {
      body = n.blocked ? `<p>${esc(d.hello)}</p><p>今は、きみの苦手な生き物しか頼めるものがないんだ。また今度ね。</p>` : `<p>${esc(d.hello)}</p><p>${esc(d.none)}</p>`;
      buttons = [["閉じる", close]];
      ui.showBubble(n.mesh, "こんにちは！");
    } else if (now === "none") {
      const full = activeCount() >= MAX_ACTIVE;
      const again = isRepeat(n, q) ? `<p class="q-again">前に見つけてくれた${esc(q.name)}、もう一度見てきてくれないかな？</p>` : "";
      const eventTag = n.eventSp === q.name ? `<p class="q-event">${icon("leaf")} 季節のお題：${esc(q.name)}は、この大学では${SEASON_LABEL[season] || ""}にしか記録されていない生き物だよ。今の季節のうちに探してみよう。</p>` : "";
      const subst = n.subst ? `<p class="q-again">いつも頼んでいる生き物は、きみの苦手なものだから、今は代わりに${esc(q.name)}を頼むね。</p>` : "";
      const len = questLength(q);
      const lenTag = len === "short" ? `<p class="q-len short">${icon("clock")} 短いクエスト：今いる所から近くに記録があるよ</p>` : len === "long" ? `<p class="q-len long">${icon("star")} 長いクエスト：大学内の記録が少ない、めずらしい生き物だよ</p>` : "";
      const link = n._link && !again ? `<p class="q-link">${icon("leaf")} 前に見つけてくれた${esc(n._link)}と同じあたり${q.where ? `（「${esc(placeName(q.where))}」）` : ""}で記録されている生き物だよ。同じ場所で、どんなふうに暮らしているのかな？</p>` : "";
      const request = face ? "" : again || `<p>${esc(fill(d.ask, q.name))}</p>`;
      body = `${face ? "" : `<p>${esc(d.hello)}</p>`}${subst}${eventTag}${request}${link}${lenTag}${targetCard(q, false, lv, face && n)}${full && !face ? `<p class="q-warn">受けられるクエストは ${MAX_ACTIVE} つまで。ほかのクエストを報告してから、また来てね。</p>` : ""}`;
      const swap = [["short", "近くの短いのにする"], ["long", "めずらしい長いのにする"]].filter(([k]) => k !== len && !again)
        .map(([k, label]) => [label, () => { s.len = k; n._pick = null; persist(); open(n, face); }]);
      buttons = full ? [["わかった", close]] : [["引き受ける", () => { acceptQuest(s,q.name); close(); }], ...swap, ["あとで", close]];
      ui.showBubble(n.mesh, "ちょっといいかな？");
    } else if (now === "active") {
      const question = face ? "" : `<p>${esc(q.name)}、見つかった？${s.hint ? "" : "<br>見つからなかったら、ヒントをあげるよ。"}</p>`;
      body = question + targetCard(q, s.hint, lv, face && n);
      buttons = [["探してくる", close],
        ...(s.hint ? [] : [[`${icon("map")} ヒントをもらう`, () => { useMapHint(n); open(n, face); }]]),
        ["やめる", () => {
          if (!progressBeforePreview && !ui.walk?.event) storyProgress.cancel(d.id,season,q.name);
          if (s.story === q.name) delete s.story;
          s.active = null; s.found = false; s.hint = false;
          delete s.fo; delete s.at; delete s.eased; delete s.sh; delete s.inSaid;
          persist(); close();
        }]];
      ui.showBubble(n.mesh, "どうだった？");
    } else {
      const first = !book[q.name] || Boolean(book[q.name].shown); // 見せてもらっただけの種は、自分の初めての発見として扱う
      const before = achieved();
      const friendBefore = friendTier(n);
      const assisted = !!(s.hint || s.eased);
      const src = s.fo == null ? null : q.records.find(r => r.id === s.fo) || obs.find(o => o.id === s.fo && o.name === q.name);
      found = src;
      if (!progressBeforePreview && !ui.walk?.event) storyProgress.report(d.id,season,q.name,src);
      if (s.story === q.name) delete s.story;
      if (assisted) s.as = (s.as || 0) + 1;
      s.done.push(q.name); s.active = null; s.found = false; s.hint = false; delete s.at; delete s.eased; delete s.sh; delete s.inSaid;
      const firstHelp = ui.walk && !ui.walk.freeStart && doneCount() === 1;
      const b = (book[q.name] ||= { t: Date.now(), npc: d.id, n: 0 }); b.n++;
      if (b.shown) { delete b.shown; delete b.by; b.npc = d.id; b.t = Date.now(); } // 見せてもらった種を自分で報告したら、自分の発見にする
      if (Number.isInteger(s.fo)) { b.o = s.fo; delete s.fo; } // 見せてと頼まれたときに見せる記録
      persist();
      if (first) newInBook(q.name, b);
      notebook.report(src||q.sample);
      ui.teamReported?.(q.name); // グループで歩いているときは、共有野帳にも記録する
      const after = achieved();
      const ups = TRACKS.filter((tr) => after[tr.id].level > before[tr.id].level);
      const rankUp = rankOf(after).name !== rankOf(before).name ? rankOf(after).name : null;
      const total = doneCount();
      const rare = npcs.find((r) => r.def.unlockAfter === total);
      const lvAfter = level(n);
      const up = stars(lvAfter) > stars(lv) ? `<p class="q-level">次からは、もう少しむずかしい生き物を頼むね（むずかしさ ${icon("star").repeat(stars(lvAfter))}）</p>` : "";
      const helpedNote = assisted ? `<p class="q-assisted">${icon("map")} ヒントを使って見つけたよ。次は、ヒントなしでも挑戦してみてね（ヒントを使うと、むずかしさの上がり方がゆっくりになります）</p>` : "";
      body = `<p>${esc(fill(d.found, q.name))}</p><p class="q-reward">${icon("medal")} ${first ? `野帳に「${esc(q.name)}」を書きこんだ！（${speciesCount()}種類め）` : `見つけた生き物：${speciesCount()}種類`}</p>${up}${helpedNote}${notes[q.name] ? `<p class="q-note">${icon("book")} きみが気づいたこと：${esc(noticeLabel(q.name, q.iconic))}</p>` : ""}${src ? `<div class="q-source">${face ? "" : `<img ${photoAttrs(src.photo, "96px", "medium")} alt="" />`}<p>${icon("photo")} きみが見つけたのは、${esc(withSan(src.user || "だれか"))}が${src.date ? `${esc(src.date.replace(/^(\d+)-0?(\d+)-0?(\d+).*/, "$1年$2月$3日"))}に` : ""}記録した${esc(q.name)}だよ。実際にここで見た人がいるんだね（iNaturalist）</p></div>` : ""}<p>また話しかけてね。次の生き物を頼みたいんだ。</p>`
        + (ups.length ? `<div class="q-levelup"><p class="lu-title">レベルアップ！</p><ul>${ups.map((tr) => badgeHtml(tr, after[tr.id], "pop")).join("")}</ul>${rankUp ? `<p class="lu-rank">調査員ランクが「${esc(rankUp)}」になった！</p>` : ""}${(() => {
          const items = TRACKS.filter((tr) => after[tr.id].old > before[tr.id].old).flatMap((tr) => ui.unlocksAt?.(tr.id, after[tr.id].old) || []);
          return items.length ? `<p class="lu-items">${icon("hanger")} 新しく着られるようになった：${items.map(esc).join("・")}（スタート画面の「着替える」から）</p>` : "";
        })()}</div>` : "")
        + (firstHelp ? `<p class="q-len short">${icon("paw")} 相棒と歩けるようになったよ。${ui.touch ? "左の相棒ボタンを2回タップしてね。" : "Q キーで呼んでね。"} ほかの人の頼みも自由に選べるよ。</p>` : "")
        + friendUp(n, friendBefore)
        + (rare ? `<p class="q-rare">${icon("star")} 「${esc(rare.where)}」のそばに、${esc(rare.def.name)}が現れたみたい…！</p>` : "");
      buttons = [["どういたしまして", close]];
      ui.showBubble(n.mesh, "ありがとう！");
      milestone = firstHelp ? "相棒と歩けるようになったよ" : ups.length ? "レベルアップ！" : friendTier(n) > friendBefore ? "おみやげをもらったよ" : "";
      n.mesh.userData.playGesture?.("joy");
      // レベルアップ・珍しい人は、日本語では窓の中に書いてあるので、吹き出し（トースト）は重ねて出さない
      if (getLanguage() !== "ja") {
        if (rare) ui.showToast(`珍しい人が現れた！${rare.def.name}（${rare.where}のそば）`, 5000);
        else if (ups.length) ui.showToast(`レベルアップ！ ${ups.map((tr) => `${tr.name} ${after[tr.id].label}`).join("・")}`, 4000);
      }
    }
    if (getLanguage() !== "ja") {
      // 日本語の登場人物ごとの台詞とは別に、クエストの状態に応じた案内を各言語で出す。
      if (!q) body = `<p>${esc(t(n.blocked ? "苦手な生き物を除くと、今は頼めるクエストがありません。" : "今は頼めるクエストがありません。"))}</p>`;
      else if (face && now !== "found") body = targetCard(q, now === "active" && s.hint, lv, n);
      else if (now === "none") body = `<p>${esc(t("探してほしい生き物：{name}", { name: speciesName(q.sample, q.name) }))}</p>${targetCard(q, false, lv)}
        ${activeCount() >= MAX_ACTIVE ? `<p class="q-warn">${esc(t("同時に引き受けられるクエストは5つまでです。"))}</p>` : ""}`;
      else if (now === "active") body = `<p>${esc(t("探している生き物：{name}", { name: speciesName(q.sample, q.name) }))}</p>${targetCard(q, s.hint, lv)}`;
      else body = `<p class="q-reward">${icon("medal")} ${esc(t("報告を野帳に記録しました：{name}", { name: speciesName(q.sample, q.name) }))}</p>`;
    }
    if (face) {
      const page = questPage(n, q, s, now, lv, found, milestone, face, buttons.length);
      page.storyEntry = storyEntry(n);
      showWindow(n, body, buttons, page);
    } else showWindow(n, body, buttons);
    renderLog();
  }
  function useMapHint(n) {
    const s = st(n);
    if (s.hint) return;
    s.hint = true; persist();
    ui.showToast(`ヒント：ミニマップの黄色い円のあたりに${current(n).name}がいるよ`, 3500);
  }
  function close() {
    if (!closeSheet(el, conversation.end)) return;
    talkOrigin = null;
    talking = null;
    offeringQuest = false;
    ui.closePanel();
    renderLog();
  }
  swipeToClose(el, ".q-head", close);
  // ---- グループで一緒にクエスト ----
  // 自分が受けているクエスト（グループの人に知らせる）
  let lastShared = "";
  function shareActive() {
    const list = npcs.filter((n) => unlocked(n) && state(n) === "active").map((n) => ({ n: current(n).name, r: n.def.name, lv: level(n), h: !!st(n).hint }));
    const key = JSON.stringify(list);
    if (key !== lastShared) { lastShared = key; ui.questsChanged?.(list); }
  }
  // グループの人が見つけた場所: { 生き物の名前: { x, z, by } }（地図に印を出す。完了するには、本人がそこへ行って観察する）
  const teamSpots = new Map();
  const TEAM_SPOT_MS = 30 * 60000;
  const teamHintSeen = new Set();
  // ---- ヒントの丸: 入ったら知らせ、中で5分見つからなければ小さくする（A2）。近づくと音で知らせる（A8） ----
  const nz = (s) => s.z;
  const SHRINK_MIN = 5;
  const BEEP_KEY = "questBeep";
  let beepOn = (() => { try { return localStorage.getItem(BEEP_KEY) !== "0"; } catch { return true; } })();
  const inCircle = new Map(); // npc id → 丸に入った時刻
  let nextPing = 0;
  function hintArea(n) {
    const q = current(n), s = st(n), r = hintRadius(level(n));
    if (s.sh) return { x: s.sh[0], z: s.sh[1], r: s.sh[2] };
    return { x: q.cx, z: q.cz, r };
  }
  // ---- D3: クエストをまわる散歩のコース（準備 → 出会い（見る・気づく・記録する）→ ふりかえり） ----
  let course = null; // { stops: [{ n: 種名, x, z, npc }], i: 次の地点, arrived: bool }
  function makeCourse() {
    const p = ui.playerXZ?.() || { x: 0, z: 0 };
    const left = npcs.filter((n) => unlocked(n) && state(n) === "active").map((n) => ({ n, q: current(n) }));
    const stops = [];
    let at = p;
    while (left.length) {
      // 今いる所からいちばん近い記録へ（近い順につなぐ）
      let best = null;
      for (const it of left) for (const o of it.q.records) { const d = Math.hypot(o.x - at.x, o.z - at.z); if (!best || d < best.d) best = { it, o, d }; }
      stops.push({ n: best.it.q.name, x: best.o.x, z: best.o.z, npc: best.it.n.def.id, d: Math.round(best.d) });
      at = best.o; left.splice(left.indexOf(best.it), 1);
    }
    course = stops.length ? { stops, i: 0, arrived: false } : null;
    return course;
  }
  const noticeHint = (name) => { const q = quest(name); return (NOTICE_SETS[q?.iconic] || NOTICE_SETS._)[0][1]; };
  function courseStep(name) {
    if (!course) return;
    const k = course.stops.findIndex((s, j) => j >= course.i && s.n === name);
    if (k < 0) return;
    course.i = k + 1; course.arrived = false;
    if (course.i >= course.stops.length) {
      // ふりかえり: 気づいたことを並べる
      const lines = course.stops.map((s) => `<li><b>${esc(s.n)}</b>：${notes[s.n] ? `「${esc(noticeLabel(s.n))}」に気づいた` : "気づいたことは、まだ書いていない"}</li>`).join("");
      const n = npcs.find((x) => x.def.id === course.stops.at(-1).npc);
      course = null;
      if (n) { talking = n; showWindow(n, `<p>${icon("medal")} 散歩コースを歩ききったね！ふりかえってみよう。</p><ul class="q-course-sum">${lines}</ul><p class="q-recall-help">いちばん印象に残った生き物はどれ？ 同じ場所でも、季節や時間を変えると、ちがう生き物に会えるよ。</p>`, [["閉じる", close]]); }
    } else {
      const nx = course.stops[course.i];
      ui.showToast(`次の地点：${nx.n}（約${Math.round(Math.hypot(nx.x - (ui.playerXZ?.()?.x || 0), nx.z - (ui.playerXZ?.()?.z || 0)))}m）。地図の小さな黄色い円へ`, 3500);
    }
    if (!journalEl.hidden) renderJournal();
  }
  // ---- E2: グループの協力クエスト（3種を、グループのだれかが見つければよい） ----
  let coop = null; // { k, ns: [3つ], found: { 名前: 見つけた人 }, by }
  function startCoop() {
    const p = ui.playerXZ?.() || { x: 0, z: 0 };
    const cand = [...all.keys()].filter((k) => JP.test(k) && !NOT_SPECIES.test(k) && !avoid.has(all.get(k)[0].iconic))
      .map((k) => ({ k, d: Math.min(...all.get(k).map((o) => Math.hypot(o.x - p.x, o.z - p.z))), c: all.get(k).length }))
      .filter((x) => x.c >= 2 && x.k.length <= 32).sort((a, b) => a.d - b.d).slice(0, 12);
    if (cand.length < 3) { ui.showToast("近くに、協力クエストにできる生き物が足りません", 2600); return; }
    const ns = cand.sort(() => Math.random() - 0.5).slice(0, 3).map((x) => x.k);
    coop = { k: 1 + Math.floor(Math.random() * 2147483000), ns, found: {}, by: "あなた" };
    ui.sendTeam?.({ t: "cs", k: coop.k, ns });
    ui.showToast(`協力クエストを始めたよ：${ns.join("・")}。グループのだれかが見つければOK`, 4000);
    renderLog(); if (!journalEl.hidden) renderJournal();
  }
  function coopFound(name, by) {
    if (!coop || !coop.ns.includes(name) || coop.found[name]) return;
    coop.found[name] = by;
    const done = coop.ns.filter((k) => coop.found[k]).length;
    if (done >= 3) {
      const added = [];
      for (const k of coop.ns) if (!book[k] && groupOfName.has(k)) { book[k] = { t: Date.now(), npc: null, n: 0, coop: true, ...(coop.found[k] !== "あなた" ? { by: coop.found[k] } : {}) }; added.push(k); }
      persist();
      for (const k of added) newInBook(k, book[k]);
      ui.showToast(`協力クエスト達成！ ${coop.ns.map((k) => `${k}（${coop.found[k]}）`).join("・")}。野帳に書きこんだよ`, 5000);
      coop = null;
      renderLog(); if (!journalEl.hidden) renderJournal();
      return 5000;
    }
    ui.showToast(`協力クエスト：${by === "あなた" ? "" : withSan(by) + "が"}${name}を見つけた！（${done}/3）`, 3200);
    renderLog(); if (!journalEl.hidden) renderJournal();
    return 3200; // 知らせを出している時間（ms）。続けて出す知らせは、このあとにする
  }
  let warmEl = null;
  function showWarm(k) {
    if (k == null) { if (warmEl) warmEl.hidden = true; return; }
    if (!warmEl) {
      warmEl = document.createElement("div"); warmEl.className = "q-warm"; warmEl.setAttribute("role", "status");
      // スマホは、左上の列のクエストの一覧のすぐ上に置く（画面の上のまん中は、ほかの表示とぶつかるので使わない）
      if (ui.touch && logEl.parentElement) logEl.before(warmEl); else document.body.append(warmEl);
    }
    const lv = Math.min(5, 1 + Math.floor(k * 5));
    const word = lv >= 5 ? "すぐ近く" : lv >= 4 ? "あたたかい" : lv >= 2 ? "少しあたたかい" : "まだつめたい";
    const html = `<span>${word}</span><i>${"<b></b>".repeat(lv)}${"<em></em>".repeat(5 - lv)}</i>`;
    if (warmEl.innerHTML !== html) warmEl.innerHTML = html;
    warmEl.hidden = false;
  }
  function hintTick(px, pz, t) {
    // 散歩のコース: 次の地点（30m 以内）に着いたら、見る・気づく・記録するを知らせる
    if (course) {
      const nx = course.stops[course.i];
      if (nx && !course.arrived && Math.hypot(nx.x - px, nz(nx) - pz) <= 30) {
        course.arrived = true;
        ui.showToast(`${nx.n}の地点に着いたよ。①まわりをよく見る ②「${noticeHint(nx.n)}」に気づく ③目印で観察して記録しよう`, 5000);
      }
    }
    const now = Date.now();
    let nearest = Infinity;
    for (const n of npcs) {
      if (!unlocked(n) || state(n) !== "active") { inCircle.delete(n.def.id); continue; }
      const q = current(n), s = st(n);
      nearest = Math.min(nearest, ...q.records.map((o) => Math.hypot(o.x - px, o.z - pz)));
      if (!(s.hint || diffFor(n) === "easy")) continue;
      const a = hintArea(n);
      if (Math.hypot(px - a.x, pz - a.z) > a.r) { inCircle.delete(n.def.id); continue; }
      if (!inCircle.has(n.def.id)) {
        inCircle.set(n.def.id, now);
        if (!s.inSaid) { s.inSaid = true; persist(); ui.showToast(`ヒントの丸に入ったよ。${q.name}は、この丸の中で記録されているよ`, 3000); }
      } else if (!s.sh && now - inCircle.get(n.def.id) >= SHRINK_MIN * 60000) {
        // 丸の中の記録のうち、中心にいちばん近いものと、もとの中心のまん中を新しい中心にする（その記録は必ず中に入る）
        const inside = q.records.filter((o) => Math.hypot(o.x - a.x, o.z - a.z) <= a.r);
        const o = (inside.length ? inside : q.records).reduce((b, x) => (Math.hypot(x.x - a.x, x.z - a.z) < Math.hypot(b.x - a.x, b.z - a.z) ? x : b));
        const cx = (o.x + a.x) / 2, cz = (o.z + a.z) / 2;
        s.sh = [Math.round(cx), Math.round(cz), Math.max(15, Math.round(Math.max(a.r / 2, Math.hypot(o.x - cx, o.z - cz) + 6)))];
        persist();
        ui.showToast(`なかなか見つからないね。ヒントの丸を小さくしたよ`, 3200);
      }
    }
    // あたたかい・つめたい: 60m 以内に入ると、近いほど早く高く鳴る（スマホは少し震える）
    // 212: 音を消していても分かるように、同じ近さを画面の目盛りでも見せる
    showWarm(beepOn && nearest <= 60 && !ui.panelOpen?.() ? 1 - nearest / 60 : null);
    if (beepOn && nearest <= 60 && t >= nextPing && !ui.panelOpen?.()) {
      const k = 1 - nearest / 60;
      playPing(k);
      if (ui.touch && navigator.vibrate) try { navigator.vibrate(15 + Math.round(25 * k)); } catch { /* 震えなくても続ける */ }
      nextPing = t + 0.35 + (1 - k) * 1.6;
    }
  } // 知らせ済みの「グループの人のヒント」
  // 仲間のクエストを手伝った（見つけた場所を知らせた）生き物。同じものを何度も知らせない
  const helped = new Set();
  function renderLog() {
    shareActive();
    logEl.innerHTML = `<div class="ql-buttons"><button type="button" id="journal-btn">${icon("quest")} ${esc(t("クエスト"))} ${activeCount()}/${MAX_ACTIVE}<kbd>J</kbd></button><button type="button" id="book-btn">${icon("book")} 野帳を開く<kbd>K</kbd></button></div>` + npcs.filter((n) => unlocked(n) && ["active", "found"].includes(state(n))).map((n) => {
      const q = current(n), found = state(n) === "found";
      const label = t(found ? "{name}を見つけた。{person}に報告しよう" : "探す：{name}（依頼：{person}）", {
        name: speciesName(q.sample, q.name), person: getLanguage() === "ja" ? callName(n) : npcDisplayName(n.def),
      });
      const quick = found && friendTier(n) >= QUICK_REPORT_TIER ? `<button type="button" class="ql-report" data-report="${esc(n.def.id)}">その場で報告</button>` : "";
      return `<div class="${found ? "found" : ""}">${found ? icon("check") : icon("search")} ${esc(label)}${quick}</div>`;
    }).join("");
    logEl.querySelectorAll("[data-report]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const n = npcs.find((x) => x.def.id === b.dataset.report); if (n) { if (!journalEl.hidden) closeJournal(true); open(n); } }));
    logEl.querySelector("#journal-btn").onclick = (e) => { e.stopPropagation(); toggleJournal(); };
    logEl.querySelector("#book-btn").onclick = (e) => { e.stopPropagation(); toggleBook(); };
  }

  // ---- クエストの確認画面（J キー / クエストのボタン） ----
  // 受けているクエストの、いちばん近い目印までの距離（m）
  const nearestDist = (q) => { const p = ui.playerXZ?.(); if (!p) return null; return Math.round(Math.min(...q.records.map((o) => Math.hypot(o.x - p.x, o.z - p.z)))); };
  let journalSort = "near"; // near: 近い順 / taken: 受けた順
  const SEASON_LABEL = { spring: "春", summer: "夏", autumn: "秋", winter: "冬", all: "季節を決めない" };
  const agoText = (ts) => { const m = Math.floor((Date.now() - ts) / 60000); return m < 1 ? "今" : `${m}分前`; };
  // 依頼者を探す道案内。生き物の位置や、まだ会っていない人の名前はここでは明かさない。
  function journalDirections(waiting, empty) {
    const pos = ui.playerXZ?.();
    const distance = n => pos ? Math.round(Math.hypot(n.mesh.position.x-pos.x,n.mesh.position.z-pos.z)) : null;
    const list = waiting.filter(n => !n.def.game && (met.has(n.def.id) || !secret(n)));
    const games = {guide:["shiori","操作練習"],tag:["tag","生き物収集鬼ごっこ"],quiz:["quiz","生き物クイズ"]};
    const row = (n, nearby=false) => {
      const [art, what] = n.def.game ? games[n.def.game] || ["hunt","生き物争奪戦"] : [];
      const knows = art || met.has(n.def.id);
      const label = knows ? esc(npcDisplayName(n.def)) : t("まだ話していない人");
      const title = nearby ? t("近くの人に会いに行く") : what ? t(what) : label;
      const spot = n.def.game === "guide" || n.def.game === "tag" ? "白樺並木" : n.where;
      const meters = distance(n);
      const going = ui.journalGoal?.() === n.def.id;
      return `<button type="button" class="j-directions${nearby?" j-near":""}" data-j-go="${esc(n.def.id)}" aria-pressed="${going}">
        ${art ? scenePrint(art) : icon(nearby ? "compass" : "person")}
        <span><b>${title}</b><small>${what ? label+" ・ " : ""}${esc(placeName(spot))}</small></span>
        <span class="j-to">${going ? icon("close")+t("案内を終了") : icon("here")+(meters == null ? "" : meters+"m")}</span></button>`;
    };
    const closest = empty && pos && list.filter(n => current(n)).sort((a,b) => distance(a)-distance(b))[0];
    return `${closest ? row(closest,true) : ""}
      <details class="j-directory"><summary>${icon("person")} ${esc(t("話しかけるとクエストをくれる人"))} (${list.length})</summary>
        <div class="j-locations">${list.map(n=>row(n)).join("") || t("今はいないよ")}</div>
      </details>
      <h3>${icon("compass")} ${t("行きたい場所を選ぶと矢印で案内")}</h3>
      <div class="j-hosts">${npcs.filter(n=>n.def.game).map(n=>row(n)).join("")}</div>`;
  }
  function resumeJournal() {
    const restore=readingPlace(journalEl), origin=journalOrigin;
    return () => {
      openJournal(origin);
      restore(journalEl);
    };
  }
  function journalBack() {
    const back=journalOrigin;
    closeJournal(!!back);
    back?.();
  }
  function renderJournal() {
    const place=journalEl.hidden ? null : readingPlace(journalEl);
    let mine = npcs.filter((n) => unlocked(n) && ["active", "found"].includes(state(n)));
    const distOf = new Map(mine.map((n) => [n, nearestDist(current(n))]));
    if (journalSort === "near") mine = [...mine].sort((a, b) => (distOf.get(a) ?? Infinity) - (distOf.get(b) ?? Infinity));
    else mine = [...mine].sort((a, b) => (st(a).at || 0) - (st(b).at || 0));
    // ほかの季節で受けているクエスト（その季節に戻ると続けられる）と、今の条件で止めているクエスト
    const otherSeason = Object.entries(save).filter(([k]) => k !== season).flatMap(([k, by]) => npcs.filter((n) => by[n.def.id]?.active).map((n) => ({ k, n, name: by[n.def.id].active })));
    const paused = npcs.filter((n) => st(n).paused).map((n) => ({ n, name: st(n).paused }));
    const waiting = npcs.filter((n) => unlocked(n) && state(n) === "none");
    const topic = notebook.study.focus();
    if (topic) waiting.sort((a,b)=>Number(current(b)?.sample?.iconic===topic)-Number(current(a)?.sample?.iconic===topic));
    const rare = npcs.filter((n) => n.def.unlockAfter && !revealed(n));
    const total = doneCount();
    journalEl.innerHTML = `<div class="j-head">${prevButton("j-back")}<b>${icon("quest")} クエスト</b><span>${icon("medal")} ${esc(t("見つけた生き物 {count}種類", { count: speciesCount() }))}</span><button type="button" class="j-close" aria-label="閉じる">×</button></div>
      ${!mine.length ? guideRibbon("quest", ui.touch) : ""}
      ${notebook.seasons.allowed()?`<button type="button" class="j-course-btn" data-letter>${icon("leaf")} ${esc(notebook.seasons.info())}</button>`:""}
      <h3>${esc(t("受けているクエスト"))} (${mine.length}/${MAX_ACTIVE})</h3>
      ${mine.length > 1 ? `<div class="j-sort" role="group" aria-label="並べ方"><button type="button" data-sort="near" class="${journalSort === "near" ? "on" : ""}">近い順</button><button type="button" data-sort="taken" class="${journalSort === "taken" ? "on" : ""}">受けた順</button></div>` : ""}
      ${mine.length ? mine.map((n) => {
        const q = current(n), found = state(n) === "found", dist = distOf.get(n);
        const ts = teamSpots.get(q.name);
        return `<div class="j-card ${found ? "found" : ""}"><img ${photoAttrs(q.sample.photo, "120px")} alt="" /><div>
          <b>${found ? icon("check") : icon("search")} ${esc(speciesName(q.sample, q.name))}</b><i class="sci">${esc(q.sci || "")}</i>
          <p>${found ? `見つけた！「${esc(n.where)}」のそばの${esc(callName(n))}に報告しよう` : `依頼：${esc(n.def.name)}（「${esc(n.where)}」のそば）`}</p>
          ${ui.askShiori?.(q.sample, true) || ""}
          ${found && friendTier(n) >= QUICK_REPORT_TIER ? `<button type="button" class="j-report" data-report="${esc(n.def.id)}">${icon("check")} その場で報告する（${esc(callName(n))}となかよしだから）</button>` : ""}
          ${!found && dist != null ? `<p class="j-dist">${icon("here")} いちばん近い目印まで 約${dist}m</p>` : ""}
          ${!found && ts ? `<p class="j-teamspot">${icon("online")} ${esc(withSan(ts.by))}が見つけてくれた場所（${agoText(ts.t)}）が、地図に黄色い小さな円で出ています。そこへ行って、近くで観察しよう</p>` : ""}
          ${!found && st(n).eased && diffMode === "auto" ? `<p class="j-eased">${icon("star")} なかなか見つからないので、ヒントを増やしたよ（いまの難しさ「${esc(DIFF_NAMES[diffFor(n)])}」）</p>` : ""}
          ${found ? "" : `${starRow(level(n))}${findTag(q.name)}${hintPips(q, n)}<ul>${hints(q, st(n).hint, level(n), diffFor(n), n)}</ul>${st(n).hint || diffFor(n) === "easy" ? "" : `<button type="button" class="j-hint" data-npc="${esc(n.def.id)}">${icon("map")} ヒント：地図に場所を出す<small>使うと、この人のむずかしさの上がり方がゆっくりになります</small></button>`}`}</div></div>`;
      }).join("") : `<div class="j-first">
        <button type="button" class="j-course-btn" data-j-advice>${icon("talk")} シオリさんに今週の分野を相談する</button>
      </div>`}
      ${(() => {
        const active = mine.filter((n) => state(n) === "active");
        if (course) {
          return `<h3>${icon("here")} 散歩のコース</h3><ol class="j-course">${course.stops.map((s, j) => `<li class="${j < course.i ? "done" : j === course.i ? "now" : ""}"><b>${esc(s.n)}</b><small>${j === course.i ? `次の地点。着いたら ①見る ②「${esc(noticeHint(s.n))}」に気づく ③記録する` : j < course.i ? "見つけた" : ""}</small></li>`).join("")}</ol><button type="button" class="j-course-btn" data-course="stop">コースをやめる</button>`;
        }
        return active.length >= 2 ? `<button type="button" class="j-course-btn" data-course="make">${icon("here")} 受けているクエストを、近い順にまわる散歩コースを作る</button>` : "";
      })()}
      ${coop ? `<h3>${icon("online")} 協力クエスト（${esc(withSan(coop.by))}が開始）</h3><ul class="j-coop">${coop.ns.map((k) => `<li class="${coop.found[k] ? "done" : ""}">${coop.found[k] ? icon("check") : icon("search")} ${esc(k)}${coop.found[k] ? `<small>${esc(coop.found[k] === "あなた" ? "あなた" : withSan(coop.found[k]))}が見つけた</small>` : ""}</li>`).join("")}</ul>`
        : ui.inGroup?.() ? `<button type="button" class="j-course-btn" data-coop="1">${icon("online")} グループで協力クエストを始める（近くの3種を、だれかが見つければOK）</button>` : ""}
      ${paused.length || otherSeason.length ? `<h3>止めているクエスト</h3><ul class="j-paused">
        ${paused.map(({ n, name }) => `<li>${icon("clock")} ${esc(name)} <small>（${esc(n.def.name)}の依頼）今の条件では記録がないので止めています。条件を戻すと続けられます</small></li>`).join("")}
        ${otherSeason.map(({ k, n, name }) => `<li>${icon("clock")} ${esc(name)} <small>（${esc(n.def.name)}の依頼）「${esc(SEASON_LABEL[k] || k)}」で受けたクエスト。季節を「${esc(SEASON_LABEL[k] || k)}」にすると続けられます</small></li>`).join("")}
      </ul>` : ""}
      ${(() => {
        const team = ui.teamQuests?.() || [];
        if (!team.length) return "";
        return `<h3>グループの人のクエスト（見つけたら近くで観察すると、場所を知らせられます。完了できるのは受けた人だけ）</h3>${team.map((t) => t.list.map((tq) => {
          const q = quest(tq.n), giver = npcs.find((n) => n.def.name === tq.r);
          if (!q) return `<p class="j-team"><b>${esc(withSan(t.name))}</b>：${esc(tq.n)}<small>（${esc(tq.r)}の依頼）</small></p>`;
          return `<div class="j-card j-teamcard"><img ${photoAttrs(q.sample.photo, "120px")} alt="" /><div>
            <b>${icon("online")} ${esc(speciesName(q.sample, q.name))}</b><i class="sci">${esc(q.sci || "")}</i>
            <p>${esc(withSan(t.name))}が受けたクエスト／依頼：${esc(tq.r)}${giver ? `（「${esc(giver.where)}」のそば）` : ""}</p>
            ${starRow(tq.lv || 0)}<ul>${hints(q, !!tq.h, tq.lv || 0)}</ul></div></div>`;
        }).join("")).join("")}`;
      })()}
      ${mine.length ? guideRibbon("quest", ui.touch) : ""}
      ${journalDirections(waiting, !mine.length)}
      <p class="j-rare">${icon("star")} ほかにも、ときどきしか現れない人や、ひみつの人がいるみたい…</p>
      <p class="j-help"><kbd>Esc</kbd> 戻る　<kbd>J</kbd> 閉じる</p>`;
    place?.(journalEl);
    journalEl.querySelector(".j-back").onclick = journalBack;
    journalEl.querySelector(".j-close").onclick = (e) => { e.stopPropagation(); closeJournal(); };
    for (const b of journalEl.querySelectorAll("[data-j-go]")) b.onclick = e => {
      e.stopPropagation();
      const n = npcs.find(x=>x.def.id===b.dataset.jGo);
      if (!n) return;
      const call = getLanguage() !== "ja" && (n.def.game || met.has(n.def.id)) ? npcDisplayName(n.def)
        : n.def.game || met.has(n.def.id) ? withSan(callName(n)) : t("お願いを聞く");
      closeJournal();
      ui.guidePerson?.(n.def.id, call);
    };
    journalEl.querySelector("[data-j-advice]")?.addEventListener("click",e=>{e.stopPropagation();from(resumeJournal(),()=>notebook.show("study/week"));});
    journalEl.querySelector("[data-letter]")?.addEventListener("click",e=>{e.stopPropagation();from(resumeJournal(),()=>notebook.show("letters"));});
    journalEl.querySelectorAll("[data-course]").forEach((b) => (b.onclick = async (e) => {
      e.stopPropagation();
      if (b.dataset.course === "make") {
        const c = makeCourse();
        if (c) {
          // 準備: 歩き出す前に、今日まわる生き物と、見るところを確かめる
          ui.showToast(`散歩コースを作ったよ（${c.stops.length}か所）。最初は${c.stops[0].n}（約${c.stops[0].d}m）。地図の小さな黄色い円へ`, 4000);
        }
      } else {
        if (!await askConfirm(confirmCopy("stopCourse"))) return;
        course = null;
      }
      renderJournal();
    }));
    journalEl.querySelectorAll("[data-coop]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); startCoop(); }));
    journalEl.querySelectorAll("[data-report]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const n = npcs.find((x) => x.def.id === b.dataset.report); if (n) { const back=resumeJournal(); open(n); if(!el.hidden) talkOrigin=back; } }));
    journalEl.querySelectorAll("[data-sort]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); journalSort = b.dataset.sort; renderJournal(); }));
    journalEl.querySelectorAll(".j-hint").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      const n = npcs.find((x) => x.def.id === b.dataset.npc);
      if (n) { useMapHint(n); renderJournal(); }
    }));
  }
  function toggleJournal() { if (journalEl.hidden) openJournal(); else closeJournal(); }
  function openJournal(origin = null) {
    if (ui.walk && !ui.walk.reported && !ui.walk.freeStart) { ui.showToast("並木で最初の写真をシオリさんに報告しよう"); return; }
    if (!el.hidden) close();
    journalOrigin = bookEl.hidden ? origin : returnToBook();
    if (!bookEl.hidden) closeBook(true);
    renderJournal();
    journalEl.scrollTop = 0;
    journalEl.hidden = false;
    ui.openPanel();
  }
  function closeJournal(silent) {
    if (journalEl.hidden) return;
    journalEl.hidden = true;
    journalOrigin = null;
    if (!silent) ui.closePanel();
  }

  // ---- 野帳: クエストで見つけた生き物を、図鑑のように見返す（K キー / 野帳のボタン） ----
  const bookEl = document.createElement("div");
  bookEl.id = "fieldbook"; bookEl.hidden = true;
  bookEl.setAttribute("role", "dialog"); bookEl.setAttribute("aria-label", "野帳（見つけた生き物）");
  const backdrop = document.createElement("div");
  backdrop.className = "fb-backdrop";
  document.body.append(backdrop,bookEl);
  // スマホの目次を開いているとき: 目次の外（本文）を押したら、本文の操作はせずに目次だけを閉じる。Esc でも閉じる
  bookEl.addEventListener("click", (e) => {
    if (!bookEl.classList.contains("toc-open") || e.target.closest(".fb-sections, .fb-menu")) return;
    e.stopPropagation(); e.preventDefault();
    setToc(false);
  }, true);
  bookEl.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && bookEl.classList.contains("toc-open")) { e.stopPropagation(); e.preventDefault(); setToc(false); }
    if (!e.target.matches(".fb-sec[data-sec]")) return;
    const tabs = [...bookEl.querySelectorAll(".fb-sec[data-sec]")];
    const i = tabs.indexOf(e.target);
    const next = { ArrowUp:i-1, ArrowDown:i+1, Home:0, End:tabs.length-1 }[e.key];
    if (!Number.isInteger(next)) return;
    e.preventDefault();
    e.stopPropagation();
    tabs[(next+tabs.length)%tabs.length].focus();
  });
  // 名前 → 写真のある記録（季節に関係なく探す）
  const calendar = campusCalendar(obs);
  const publicRecords = name => calendar.get(name)?.records || [];
  const located = o => Number.isFinite(o.x) && Number.isFinite(o.z);
  const sampleOf = name => {
    const list = publicRecords(name);
    return list.find(o => o.grade === "research" && o.photo) || list.find(o => o.photo);
  };
  const PROJECT_ID = 265479; // iNaturalist の「酪農学園大学の生き物マップ」
  const npcName = (id) => npcs.find((n) => n.def.id === id)?.def.name || "";
  let bookPage = null; // 種のページを開いているときは、その名前
  // ---- 図鑑としての集計: 大学で記録された種（季節に関係なく。写真があり、和名で種まで分かっているもの） ----
  const groupOfName = new Map();
  for (const o of obs) if (o.photo && o.name && !exclude.has(o.name) && JP.test(o.name) && !NOT_SPECIES.test(o.name) && !groupOfName.has(o.name)) groupOfName.set(o.name, o.group || "Other");
  const groupOf = (name) => groupOfName.get(name) || sampleOf(name)?.group || "Other";
  let growth = createGrowth(groupOf, Object.keys(book));
  let useGrowth = true;
  try { useGrowth = localStorage.getItem("walkAbilities") !== "off"; } catch { /* 今回だけ */ }

  // ---- B・D: 検索・環境・月ごとの集計 ----
  const toHira = (s) => String(s || "").replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).toLowerCase();
  const HABITATS = [["all", "全環境"], ["forest", "林"], ["pasture", "牧草地・畑"], ["water", "水辺（池）"], ["building", "建物まわり"]];
  const HABITAT_LABEL = { forest: "林", pasture: "牧草地・畑", water: "水辺（池）", building: "建物まわり", other: "道のそばなど" };
  const nearWater = (x, z) => (areas.water || []).some((pts) => pip(x, z, pts) || pts.some(([px, pz]) => Math.hypot(px - x, pz - z) <= 22));
  function habitatOfPoint(x, z) {
    if (nearWater(x, z)) return "water";
    if ((areas.forest || []).some((pts) => pip(x, z, pts))) return "forest";
    if ((areas.pasture || []).some((pts) => pip(x, z, pts)) || (areas.field || []).some((pts) => pip(x, z, pts))) return "pasture";
    if (nearestBuilding(x, z).d < 45) return "building";
    return "other";
  }
  const recsByName = new Map();
  for (const o of obs) {
    if (!o.name) continue;
    let list = recsByName.get(o.name);
    if (!list) { list = []; recsByName.set(o.name, list); }
    list.push(o);
  }
  // 173: 見つけやすさ。北海道全体の記録数（7割）と大学の記録数（3割）の順位を混ぜ、3つに分ける。
  // 大学の数だけだと、どこにでもいる種ほど記録されず、まれな種ほど記録されるかたよりが出るため
  let findability = new Map(), hokkaidoOf = new Map();
  let lowGroups = [];
  const GROUP_JA = { Plantae: "植物", Aves: "鳥", Insecta: "昆虫", Arachnida: "クモのなかま", Mollusca: "貝・カタツムリのなかま", Fungi: "きのこ", Amphibia: "カエルなどの両生類", Reptilia: "ヘビ・トカゲなどの爬虫類", Mammalia: "けもの（哺乳類）", Actinopterygii: "魚" };
  const pc = (x) => `${x >= 0.1 ? Math.round(x * 100) : (x * 100).toFixed(1)}%`;
  const lowGroupsHtml = () => lowGroups.length ? `<div class="fb-low"><b>${icon("search")} 記録が少ないなかま</b>
    <p>北海道全体の iNaturalist の記録とくらべて、この大学ではまだ記録が少ないなかまです。ここを記録すると、大学の生き物の様子がもっと分かるようになります。</p>
    <ul>${lowGroups.map((r) => `<li><b>${esc(GROUP_JA[r.g])}</b>：北海道では記録の ${pc(r.hs)}、大学では ${pc(r.cs)}</li>`).join("")}</ul></div>` : "";
  fetch("data/hokkaido-counts.json").then((r) => r.json()).then((d) => {
    // 亜種まで決まった記録は、種まで決まった記録と合わせる（大学の数も、種の番号ごとに足す）
    const spKey = (list) => list[0].spId || list[0].taxonId;
    const campusBySp = new Map();
    for (const list of recsByName.values()) { const k = spKey(list); campusBySp.set(k, (campusBySp.get(k) || 0) + list.length); }
    const rows = [];
    for (const [name, list] of recsByName) {
      const k = spKey(list), h = d.counts?.[k];
      if (h != null) { rows.push({ name, h, c: campusBySp.get(k) }); hokkaidoOf.set(name, h); }
    }
    const pct = (key) => { const s = [...rows].sort((a, b) => a[key] - b[key]); s.forEach((r, i) => { r[key + "p"] = s.length > 1 ? i / (s.length - 1) : 0.5; }); };
    pct("h"); pct("c");
    const m = new Map();
    for (const r of rows) { const v = 0.7 * r.hp + 0.3 * r.cp; m.set(r.name, v >= 2 / 3 ? "easy" : v < 1 / 3 ? "rare" : "mid"); }
    findability = m;
    // 220: 北海道全体にくらべて、大学で記録の少ないなかま（北海道で1%以上のなかまだけを見る）
    if (d.groups) {
      const hTot = Object.values(d.groups).reduce((x, y) => x + y, 0), cTot = obs.length || 1, cBy = {};
      for (const o of obs) cBy[o.iconic] = (cBy[o.iconic] || 0) + 1;
      lowGroups = Object.entries(d.groups)
        .filter(([g, h]) => GROUP_JA[g] && h / hTot >= 0.01)
        .map(([g, h]) => ({ g, hs: h / hTot, cs: (cBy[g] || 0) / cTot }))
        .map((r) => ({ ...r, ratio: r.cs / r.hs }))
        .filter((r) => r.ratio < 0.6).sort((x, y) => x.ratio - y.ratio).slice(0, 3);
    }
    if (!bookEl.hidden && bookSec === "zukan") renderBook();
  }).catch(() => {});
  const FIND_NAMES = { easy: "見つけやすい", mid: "ふつう", rare: "まれ" };
  const findTag = (name) => { const k = findability.get(name); return k ? `<span class="q-find q-find-${k}" title="北海道全体と大学の記録の多さから決めています">${esc(t(FIND_NAMES[k]))}</span>` : ""; };
  const habitatsOfName = new Map();
  const searchTextOfName = new Map();
  for (const [name, list] of recsByName) {
    const counts = {}, set = new Set();
    for (const o of publicRecords(name)) {
      if (!located(o)) continue;
      const h = habitatOfPoint(o.x, o.z);
      counts[h] = (counts[h] || 0) + 1;
      if (h !== "other") set.add(h);
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const primary = sorted[0]?.[0] || "other";
    if (!set.size) set.add("other");
    habitatsOfName.set(name, { primary, counts, set, sorted });
    const o = sampleOf(name) || list[0];
    searchTextOfName.set(name, toHira([name, speciesName(o, name), o?.nameEn, o?.sci].filter(Boolean).join(" ")));
  }

  // ---- 第2弾 A: 観察ビンゴ（3×3マス） ----
  const BINGO_KEY = "bingo1";
  // ビンゴで見た種。カードを替えても観察番号と写真番号だけを手がかりにその後の公開状態を確認する。
  const BINGO_SEEN_KEY = "bingoSeen1";
  const bingoSeen = (() => { try { return JSON.parse(localStorage.getItem(BINGO_SEEN_KEY) || "{}") || {}; } catch { return {}; } })();
  const BINGO_POOL = [
    { id: "forest-bird", title: "林の鳥", desc: "林で記録された鳥" },
    { id: "forest-plant", title: "林の草木", desc: "林で記録された植物" },
    { id: "water-life", title: "水辺の生き物", desc: "池のまわりで記録された種" },
    { id: "pasture-life", title: "牧草地・畑", desc: "牧草地や畑で記録された種" },
    { id: "bld-bird", title: "建物のそばの鳥", desc: "建物まわりで記録された鳥" },
    { id: "bld-plant", title: "校舎まわりの草花", desc: "建物まわりで記録された植物" },
    { id: "insect", title: "小さな虫", desc: "昆虫の記録を観察" },
    { id: "fungi", title: "森のきのこ", desc: "菌類（きのこ）を観察" },
    { id: "mammal", title: "けものに出会う", desc: "哺乳類の記録を観察" },
    { id: "spring", title: "春の記録", desc: "3〜5月に記録された種" },
    { id: "summer", title: "夏の記録", desc: "6〜8月に記録された種" },
    { id: "autumn", title: "秋・冬の記録", desc: "9〜2月に記録された種" },
    { id: "research", title: "たしかな記録", desc: "研究用グレードの記録" },
    { id: "campus-any", title: "はじめの一歩", desc: "キャンパスで生き物を観察" },
  ];
  const bingoSymbol = {
    "forest-bird":"bird", "forest-plant":"pine", "water-life":"drop", "pasture-life":"wheat", "bld-bird":"bird", "bld-plant":"flower",
    insect:"bug", fungi:"mushroom", mammal:"paw", spring:"sakura", summer:"sun", autumn:"leaf", research:"book", "campus-any":"walk",
  };
  const bingoItem = (id) => BINGO_POOL.find((p) => p.id === id);
  let bingo = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BINGO_KEY) || "null");
      if (saved && Array.isArray(saved.cells) && saved.cells.length === 9 && saved.cells.every((id) => bingoItem(id))) {
        return { cells: saved.cells, done: saved.done && typeof saved.done === "object" ? saved.done : {} };
      }
    } catch { /* 以前の盤がない */ }
    return {cells:[],done:{}};
  })();
  const BINGO_LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  function bingoLines(card) {
    const hit = new Set();
    let count = 0;
    for (const line of BINGO_LINES) {
      if (line.every((idx) => card.done[card.cells[idx]])) {
        count++;
        for (const idx of line) hit.add(idx);
      }
    }
    return { count, cells: hit };
  }
  // 新しい盤に自分で置いた写真だけを展示候補に加える。依頼の報告と野帳の登録は別。
  function keepBingoPhoto(o) {
    if (!o?.name || !o.photo || progressBeforePreview || bingoSeen[o.name]) return;
    bingoSeen[o.name] = {o:o.id,media:mediaOf(o),t:Date.now()};
    try { localStorage.setItem(BINGO_SEEN_KEY,JSON.stringify(bingoSeen)); } catch { /* この散歩中は利用可 */ }
  }
  // 分類ごとの数 { 分類: { found, total } }
  const collection = () => collectionCounts(groupOfName, book, groupOf);
  const tally = () => collection().groups;
  // ---- お題（バッジ）: 見つけるほどレベルアップする。ブロンズ → シルバー → ゴールド → プラチナ → ダイヤ ----
  // 段階は野帳の中身から毎回数えるので、保存しなくてよい。大学で記録された種より多い段階は作らない
  const sumGroups = (t, gs) => gs.reduce((a, g) => a + (t[g]?.found || 0), 0);
  const sumTotal = (t, gs) => gs.reduce((a, g) => a + (t[g]?.total || 0), 0);
  const TRACKS = [
    { id: "all", icon: "medal", name: "生き物屋", unit: "種類", steps: [1, 10, 30, 80, 150], count: (t) => Object.values(t).reduce((a, x) => a + x.found, 0), total: (t) => Object.values(t).reduce((a, x) => a + x.total, 0) },
    { id: "plant", icon: "leaf", name: "草木の友", unit: "種類の植物", steps: [3, 10, 25, 60, 120], count: (t) => sumGroups(t, ["Plantae"]), total: (t) => sumTotal(t, ["Plantae"]) },
    { id: "bird", icon: "bird", name: "バードウォッチャー", unit: "種類の鳥", steps: [2, 5, 12, 25, 45], count: (t) => sumGroups(t, ["Aves"]), total: (t) => sumTotal(t, ["Aves"]) },
    { id: "insect", icon: "bug", name: "虫めがね名人", unit: "種類の昆虫", steps: [2, 6, 15, 40, 80], count: (t) => sumGroups(t, ["Insecta"]), total: (t) => sumTotal(t, ["Insecta"]) },
    { id: "fungi", icon: "mushroom", name: "きのこ探検家", unit: "種類のきのこ", steps: [1, 3, 6, 10, 15], count: (t) => sumGroups(t, ["Fungi"]), total: (t) => sumTotal(t, ["Fungi"]) },
    { id: "beast", icon: "fox", name: "けもの道", unit: "種類の哺乳類", steps: [1, 2, 4, 6, 8], count: (t) => sumGroups(t, ["Mammalia"]), total: (t) => sumTotal(t, ["Mammalia"]) },
    { id: "water", icon: "frog", name: "水辺の観察者", unit: "種類の両生類・爬虫類・魚", steps: [1, 2, 4, 6, 8], count: (t) => sumGroups(t, ["Amphibia", "Reptilia", "Actinopterygii"]), total: (t) => sumTotal(t, ["Amphibia", "Reptilia", "Actinopterygii"]) },
    { id: "foot", icon: "snail", name: "足もと探検家", unit: "種類のクモ・貝のなかま", steps: [1, 3, 6, 10, 15], count: (t) => sumGroups(t, ["Arachnida", "Mollusca"]), total: (t) => sumTotal(t, ["Arachnida", "Mollusca"]) },
    { id: "variety", icon: "telescope", name: "なんでも観察", unit: "つの分類", steps: [2, 4, 6, 8, 10], count: (t) => Object.values(t).filter((x) => x.found > 0).length, total: (t) => Object.values(t).filter((x) => x.total > 0).length },
  ];
  // 段階の数え方: 大学の記録より多い段階は外す（最後の段階は「全部見つける」に置き換える）
  function stepsOf(track, t) {
    const total = track.total(t);
    const st = track.steps.filter((n) => n < total);
    if (st.length < track.steps.length && total > 0) st.push(total);
    return st;
  }
  // 届いた最高の段階（記録が増えて段階の数が変わっても、下げない）。n: 新しい段階、o: 今までの5段階（衣装の解放に使う）
  const bestKey = "rakuno-badge-best";
  let best = {};
  try { best = JSON.parse(localStorage.getItem(bestKey)) || {}; } catch { /* はじめて */ }
  // { 追跡の id: { level（0〜。ダイヤ 3 の上はマスター）, count, next（次の段階に必要な数。上がないなら null）, prev, max（ダイヤ 3 までの段階の数）, label, cls, old } }
  function badgeLevels() {
    const t = tally(), out = {};
    let changed = false;
    for (const tr of TRACKS) {
      const total = tr.total(t), st = stepsFor(tr.steps, total), c = tr.count(t);
      const b = best[tr.id] || { n: 0, o: 0 };
      const r = levelOf(c, st, total, b.n);
      const oldSt = stepsOf(tr, t), old = Math.max(b.o, oldSt.filter((n) => c >= n).length);
      if (r.level > b.n || old > b.o) { best[tr.id] = { n: r.level, o: old }; changed = true; }
      out[tr.id] = { level: r.level, count: c, next: r.next, prev: r.prev, max: st.length, total, label: tierLabel(r.level, st), cls: tierClass(r.level, st), old, oldMax: oldSt.length,
        nextLabel: r.next == null ? null : tierLabel(levelOf(r.next, st, total).level, st) };
    }
    if (changed && progressBeforePreview) try { best = JSON.parse(localStorage.getItem(bestKey) || "{}"); } catch { best = {}; } // 全達成プレビューの間は、届いた段階を保存しない（覚え直す）
    else if (changed) try { localStorage.setItem(bestKey, JSON.stringify(best)); } catch { /* 保存できなくても表示は続ける */ }
    return out;
  }
  const achieved = badgeLevels;
  // 調査員ランク（すべての段階の合計で決める）
  const RANKS = ["見習い", "駆け出し調査員", "調査員", "ベテラン調査員", "フィールドの達人", "キャンパス博士"];
  function rankOf(lv) {
    // ランクは今までの5段階の決まりで数える（段階を細かくしても、今のランクが下がらないように。足もと探検家は入れない）
    const xs = Object.entries(lv).filter(([id]) => id !== "foot").map(([, x]) => x);
    const sum = xs.reduce((a, x) => a + Math.min(x.old, x.oldMax), 0), max = xs.reduce((a, x) => a + x.oldMax, 0) || 1;
    return { sum, max, name: RANKS[Math.min(RANKS.length - 1, Math.floor((sum / max) * RANKS.length))] };
  }
  // バッジ1つ分の HTML
  function badgeHtml(tr, b, extra = "") {
    const pct = b.next && b.next > b.prev ? ((b.count - b.prev) / (b.next - b.prev)) * 100 : 100;
    const nextText = b.next ? `あと${b.next - b.count}${tr.unit}で${b.nextLabel}` : b.total && b.count >= b.total ? "全部見つけた！" : "最高の段階！";
    return `<li class="badge t-${b.cls === "master" ? "diamond t-master" : b.cls} ${extra}" title="${esc(tr.name)}：${b.count}${esc(tr.unit)}">
      <span class="bd-emblem">${icon(tr.icon)}<em>${b.level ? esc(b.label) : "—"}</em></span>
      <span class="bd-text"><b>${esc(tr.name)}</b><small>${esc(b.label)}・${b.count}${esc(tr.unit)}</small>
      <span class="bd-bar"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></span><small class="bd-next">${esc(nextText)}</small></span></li>`;
  }

  let bookTab = "all"; // 図鑑で選んでいる分類（"all" はすべて）
  let bookQuery = ""; // 検索文字列
  const reader = createReader(localStorage);
  let bookFilter = reader.view === "missing" ? "unfound" : "found"; // 状態絞り込み: found | all | unfound | month
  let bookFind = "all"; // 173: 見つけやすさで絞り込み: all | easy | mid | rare
  let bookHabitat = "all"; // 環境絞り込み: all | forest | pasture | water | building
  let bookSec = "diary";
  let journalIndex = 0, selectedMonth = currentMonth();
  const bookTrail = [];
  let resumeBook = null, bookOrigin = null;
  function from(back,action) {
    action();
    if (bookEl.hidden) {back?.();return;}
    bookOrigin=back;
    nameOriginBack();
  }
  let dayPage = 0;
  let weekTab="field", weekPage=0;
  function pageState() {
    const page = bookEl.querySelector(".fb-page");
    return {
      bookSec,bookPage,bookTab,bookQuery,bookFilter,bookFind,bookHabitat,journalIndex,selectedMonth,dayPage,weekTab,weekPage,
      view:reader.view,hint:reader.hint,index:reader.index,notebook:notebook.snapshot(),
      scroll:page?.scrollTop || 0,open:page ? [...page.querySelectorAll("details")].map(d=>d.open) : [],
    };
  }
  function rememberPage() {
    if (bookEl.hidden) return;
    const current=pageState();
    bookTrail.push(current);
    if (bookTrail.length>60) bookTrail.shift();
  }
  function restorePage(s) {
    ({bookSec,bookPage,bookTab,bookQuery,bookFilter,bookFind,bookHabitat,journalIndex,selectedMonth,dayPage,weekTab,weekPage} = s);
    reader.setView(s.view,s.hint);
    reader.index=s.index;
    notebook.restore(s.notebook);
    renderBook();
    const page = bookEl.querySelector(".fb-page");
    if (!page) return;
    page.querySelectorAll("details").forEach((d,i)=>{ d.open=!!s.open[i]; });
    page.scrollTop = s.scroll;
  }
  const visibleName = name => !avoid.has(groupOf(name));
  const pages = createFieldbookPages({
    walk: ui.walk,
    esc, photoAttrs, record: bookRecord, visible: visibleName, calendar, saved: name => goList.includes(name),
  });
  const coverKey = "rakuno-fieldbook-cover";
  function resumeSection() {
    return SECTIONS.some(sec=>sec[0]===reader.last && showSection(sec)) ? reader.last : "diary";
  }
  const shouldShowCover = () => ui.alwaysCover?.() || !reader.today();
  function photoPosition(value) {
    return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50;
  }
  function coverZoom() {
    return Number.isFinite(cover.zoom) ? Math.max(100, Math.min(300, cover.zoom)) : 100;
  }
  const coverColors = { green: "緑", paper: "白樺模様", cow: "牛柄", brown: "茶色" };
  let cover = { title: "", color: "green", species: "" };
  try {
    const saved = JSON.parse(localStorage.getItem(coverKey));
    if (saved && Object.hasOwn(coverColors, saved.color)) cover = saved;
  } catch { /* 読み込めないときは標準の表紙を使う */ }
  // 野帳が埋まっていく絵（152）: 見つけた種の数だけ、分類に合わせた小さな印を表紙に並べる（多いときは 60 個まで）
  const MARK_ICON = { Plantae: "leaf", Aves: "star", Insecta: "flower", Fungi: "tree", Mammalia: "paw" };
  function coverMarksHtml() {
    const names = Object.keys(book).filter(visibleName).sort((a, b) => (book[a].t || 0) - (book[b].t || 0));
    if (!names.length) return "";
    const shown = names.slice(-60);
    return `<div class="fb-cover-marks" aria-label="見つけた生き物 ${names.length}種類">${shown.map((n) => {
      const g = recsByName.get(n)?.[0]?.iconic;
      return `<span class="cm cm-${esc(MARK_ICON[g] ? g : "other")}">${icon(MARK_ICON[g] || "paw")}</span>`;
    }).join("")}${names.length > shown.length ? `<small>+${names.length - shown.length}</small>` : ""}</div>`;
  }
  function coverRecord() {
    const favorite = cover.species || "";
    const favoriteRecord = visibleName(favorite) && (publicRecords(favorite).find(o => o.photo && o.photo === cover.photo) || sampleOf(favorite));
    if (favoriteRecord) return favoriteRecord;
    // 最初の案内では、報告した一枚をそのまま表紙にも置く。自分で選んだ表紙は残す。
    const first = ui.firstCover?.();
    if (first && visibleName(first.name)) {
      const record = publicRecords(first.name).find(o => o.id === first.id);
      if (record) return record;
    }
    const today = ui.todayPick?.()?.obs;
    return today && visibleName(today.name) ? publicRecords(today.name).find(o => o.id === today.id) : null;
  }
  function bookCoverHtml() {
    const record = coverRecord();
    // 持ち主が付けた名前は、文ごとの自動翻訳に渡さない。
    const name = ui.bookOwner?.();
    const title = name ? t("{owner}の野帳", {owner:name==="ゲスト" ? t("ゲスト") : name}) : t("わたしの野帳");
    const rank = notebook.outfit.title() || ui.bookTitle?.();
    return `<div class="fb-cover fb-cover-${cover.color}"${notebook.outfit.attrs()}>
      <span class="wx-cover-texture" aria-hidden="true"><i></i></span>
      <h3 translate="no">${icon("leaf")} ${esc(title)}</h3>
      ${rank ? `<p class="fb-cover-rank" translate="no">${esc(t("称号　{title}", {title:t(rank)}))}</p>` : ""}
      ${record?.photo ? `<figure>
        <button type="button" class="fb-cover-photo" aria-label="表紙をめくる">
          <span class="fb-photo-wait" aria-hidden="true">${icon("leaf")}</span>
          <img style="--photo-anchor:${photoPosition(cover.x)}% ${photoPosition(cover.y)}%; --photo-zoom:${coverZoom() / 100}" alt="${esc(speciesName(record, record.name))}" />
        </button>
        <figcaption>${esc(speciesName(record, record.name))}${record.date ? `<small>学内での観察日　${dayLabel(record.date)}</small>` : ""}</figcaption>
      </figure>` : ""}
      ${notebook.study.label(record)}
      ${notebook.seasons.strip()}
      <div class="fb-cover-actions">
        <button type="button" class="fb-open-cover">${icon("book")} 表紙をめくる</button>
        <button type="button" class="fb-settings-open" aria-label="表紙の設定">${icon("settings")}</button>
        <details class="fb-cover-info"><summary aria-label="表紙の情報と操作">${icon("info")}</summary>
          <div class="fb-cover-info-panel">
            ${record?.photo ? `<p>${esc(speciesName(record, record.name))}${record.date ? `<br>${esc(record.date)}` : ""}<br><bdi translate="no">${esc(record.photoCredit || "")}（iNaturalist）</bdi></p>` : ""}
          </div>
        </details>
      </div>${coverMarksHtml()}</div>`;
  }
  function coverEditorHtml() {
    return `<dialog class="fb-cover-editor" aria-label="表紙の設定">
      <header><button type="button" class="fb-settings-close">${icon("back")} 戻る</button><b>表紙の設定</b><button type="button" class="fb-settings-exit" aria-label="閉じる">${icon("close")}</button></header>
      <div class="fb-framing-preview" aria-label="写真の位置と拡大率を調整"></div>
      <p class="fb-framing-help">ドラッグで位置を調整し、ピンチやホイールで拡大・縮小できます。</p>
      <form>
      <label>色 <select name="color">${Object.entries(coverColors).map(([key, label]) =>
        `<option value="${key}" ${cover.color === key ? "selected" : ""}>${label}</option>`).join("")}</select></label>
      <div class="fb-cover-groups" role="group" aria-label="分類群"></div>
      <label>種名を検索 <input type="search" name="query"></label>
      <label>生き物 <select name="species"><option value="">今日の一枚</option>${[...calendar.keys()].filter(name => visibleName(name) && sampleOf(name)).sort((a, b) => a.localeCompare(b, "ja")).map((name) =>
        `<option value="${esc(name)}" ${cover.species === name ? "selected" : ""}>${esc(speciesName(sampleOf(name), name))}</option>`).join("")}</select></label>
      <label>写真 <select name="photo"></select></label>
      <label>写真の左右 <input type="range" name="x" min="0" max="100" value="${photoPosition(cover.x)}"></label>
      <label>写真の上下 <input type="range" name="y" min="0" max="100" value="${photoPosition(cover.y)}"></label>
      <label>写真の拡大 <span class="fb-cover-zoom"><input type="range" name="zoom" aria-label="写真の拡大率" min="100" max="300" value="${coverZoom()}"><output>${coverZoom()}%</output></span></label>
      <label>保存した表紙 <select name="preset"></select></label>
      <label>表紙の名前 <input name="presetName" maxlength="24"></label>
      <div class="fb-preset-actions"><button type="button" class="fb-preset-save">名前を付けて保存</button><button type="button" class="fb-preset-delete">削除</button></div>
      <p role="status"></p></form>
    </dialog>`;
  }
  function wireBookCover() {
    const openIndex = () => changeBookSection("diary");
    bookEl.querySelector(".fb-cover").onclick = event => {
      if (!event.target.closest("button, .fb-cover-info")) openIndex();
    };
    bookEl.querySelector(".fb-open-cover").onclick = openIndex;
    const photo = bookEl.querySelector(".fb-cover-photo");
    if (photo) {
      photo.onclick = openIndex;
      const image = photo.querySelector("img");
      const reveal = () => {
        photo.classList.toggle("printed",image.naturalWidth>0);
        if (!image.naturalWidth) photo.querySelector(".fb-photo-wait").textContent="写真を読み込めませんでした";
      };
      image.onload = image.onerror = reveal;
      showWalkPhoto(image, coverRecord()?.photo, "large");
      if (image.complete && image.naturalWidth) reveal();
    }
    bookEl.querySelector(".fb-settings-open").onclick = () => {
      if (!bookEl.querySelector(".fb-cover-editor")) {
        bookEl.querySelector(".fb-page").insertAdjacentHTML("beforeend",coverEditorHtml());
        wireEditor();
      }
      bookEl.querySelector(".fb-cover-editor").showModal();
    };
  }
  function wireEditor() {
    const form = bookEl.querySelector(".fb-cover-editor form");
    const dialog = form.closest("dialog");
    const fields = form.elements;
    const species = fields.species;
    const options = [...species.options];
    const icons = { Aves: "bird", Plantae: "leaf", Insecta: "bug", Arachnida: "spider", Mammalia: "paw",
      Reptilia: "snake", Amphibia: "frog", Mollusca: "snail", Fungi: "mushroom" };
    let group = "";
    function listPhotos() {
      const records = publicRecords(species.value).filter(o => o.photo);
      fields.photo.replaceChildren(...records.map((o, i) => new Option(
        [i + 1, o.date, o.user].filter(Boolean).join(" · "), o.photo)));
      fields.photo.disabled = !records.length;
      if (records.some((o) => o.photo === cover.photo)) fields.photo.value = cover.photo;
    }
    function filterSpecies() {
      const query = toHira(fields.query.value.trim().toLowerCase());
      species.replaceChildren(...options.filter((option) => !option.value ||
        ((!group || groupOf(option.value) === group) &&
        (searchTextOfName.get(option.value) || toHira(option.text)).toLowerCase().includes(query))));
      species.value = cover.species || "";
      if (species.selectedIndex < 0) species.selectedIndex = 0;
      listPhotos();
    }
    const groupBar = dialog.querySelector(".fb-cover-groups");
    for (const key of ["", ...new Set(options.slice(1).map((option) => groupOf(option.value)))]) {
      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML = key ? icon(icons[key] || "search") : "全";
      button.title = key ? ui.groupName?.({ group: key }) || key : "すべての分類群";
      button.setAttribute("aria-label", button.title);
      button.setAttribute("aria-pressed", String(!key));
      button.onclick = () => {
        group = key;
        for (const item of groupBar.children) item.setAttribute("aria-pressed", String(item === button));
        filterSpecies();
      };
      groupBar.append(button);
    }
    listPhotos();
    const presetsKey = "rakuno-fieldbook-presets";
    let presets = [];
    try {
      const saved = JSON.parse(localStorage.getItem(presetsKey));
      if (Array.isArray(saved)) presets = saved;
    } catch { /* 空の表紙一覧から始める */ }
    function refreshPresets(selected = "") {
      fields.preset.replaceChildren(new Option("選択してください", ""), ...presets.map((item) => new Option(item.name, item.name)));
      fields.preset.value = selected;
      dialog.querySelector(".fb-preset-delete").disabled = !selected;
    }
    function savePresets(next, selected) {
      try {
        localStorage.setItem(presetsKey, JSON.stringify(next));
        presets = next;
        refreshPresets(selected);
      } catch { form.querySelector("[role=status]").textContent = "表紙の一覧を保存できませんでした。"; }
    }
    refreshPresets();
    dialog.querySelector(".fb-preset-save").onclick = () => {
      const name = fields.presetName.value.trim();
      if (!name) { if(!ui.touch) fields.presetName.focus(); return; }
      if (presets.some((item) => item.name === name)) {
        form.querySelector("[role=status]").textContent = "別の名前を入力してください。";
        return;
      }
      savePresets([...presets, { name, cover: { ...cover } }], name);
    };
    dialog.querySelector(".fb-preset-delete").onclick = async () => {
      const name = fields.preset.value;
      if (!name || !await askConfirm(confirmCopy("deleteCover", { name }))) return;
      savePresets(presets.filter((item) => item.name !== name));
    };
    fields.query.oninput = filterSpecies;
    dialog.querySelector(".fb-settings-close").onclick = () => dialog.close();
    dialog.querySelector(".fb-settings-exit").onclick = () => { dialog.close();closeBook(); };
    dialog.addEventListener("close", () => bookEl.querySelector(".fb-settings-open")?.focus({ preventScroll: true }));
    function bindCoverButtons() {
      const photoButton = bookEl.querySelector(".fb-cover-photo");
      const preview = dialog.querySelector(".fb-framing-preview");
      const image = photoButton?.querySelector("img")?.cloneNode();
      preview.replaceChildren(...(image ? [image] : []));
      preview.hidden = !image;
      dialog.querySelector(".fb-framing-help").hidden = !image;
      if (image) {
        const missed=()=>{
          if (!preview.contains(image)) return;
          const label=document.createElement("span");
          label.className="failed-photo";
          label.textContent="写真を読み込めませんでした";
          preview.replaceChildren(label);
          dialog.querySelector(".fb-framing-help").hidden=true;
        };
        wireCoverPhoto(preview,fields);
        image.onerror=missed;
        if (image.complete && !image.naturalWidth) missed();
      }
    }
    bindCoverButtons();
    form.onsubmit = (event) => event.preventDefault();
    form.addEventListener("input", (event) => {
      let name = event.target.name;
      if (name === "query" || name === "presetName") return;
      if (name === "preset") {
        const preset = presets.find((item) => item.name === fields.preset.value);
        refreshPresets(fields.preset.value);
        if (!preset) return;
        cover = { ...preset.cover };
        fields.presetName.value = preset.name;
        group = "";
        fields.query.value = "";
        for (const choice of groupBar.children) choice.setAttribute("aria-pressed", String(choice === groupBar.firstElementChild));
        filterSpecies();
        fields.color.value = cover.color;
        fields.x.value = photoPosition(cover.x);
        fields.y.value = photoPosition(cover.y);
        fields.zoom.value = coverZoom();
        form.querySelector("output").textContent = `${coverZoom()}%`;
      }
      if (name === "species") { cover.photo = ""; listPhotos(); }
      if (name === "species" || name === "photo") {
        cover.species = species.value;
        cover.photo = fields.photo.value;
      }
      cover.color = fields.color.value;
      cover.x = Number(fields.x.value);
      cover.y = Number(fields.y.value);
      cover.zoom = Number(fields.zoom.value);
      if (name === "x" || name === "y" || name === "zoom") {
        for (const image of bookEl.querySelectorAll(".fb-cover-photo img, .fb-framing-preview img")) {
          image.style.setProperty("--photo-anchor", `${cover.x}% ${cover.y}%`);
          image.style.setProperty("--photo-zoom", coverZoom() / 100);
        }
        form.querySelector("output").textContent = `${coverZoom()}%`;
      } else {
        const template = document.createElement("template");
        template.innerHTML = bookCoverHtml();
        bookEl.querySelector(".fb-cover").replaceWith(template.content.firstElementChild);
        wireBookCover();
        bindCoverButtons();
      }
      try {
        if (name === "species" || name === "preset") notebook.study.favorite(coverRecord());
        localStorage.setItem(coverKey, JSON.stringify(cover));
      } catch {
        form.querySelector("[role=status]").textContent = "表紙を保存できませんでした。";
        return;
      }
    });
  }
  function wireCoverPhoto(button, fields) {
    const image = button.querySelector("img");
    const pointers = new Map();
    let moved = false;
    let origin;
    const distance = () => {
      const [a, b] = pointers.values();
      return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    function resetOrigin() {
      const [a, b = a] = pointers.values();
      origin = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, panX: photoPosition(cover.x),
        panY: photoPosition(cover.y), zoom: coverZoom(), distance: distance() };
    }
    function apply(x, y, zoom) {
      cover.x = photoPosition(x);
      cover.y = photoPosition(y);
      cover.zoom = Math.max(100, Math.min(300, zoom));
      fields.x.value = cover.x;
      fields.y.value = cover.y;
      fields.zoom.value = cover.zoom;
      image.style.setProperty("--photo-anchor", `${cover.x}% ${cover.y}%`);
      image.style.setProperty("--photo-zoom", cover.zoom / 100);
    }
    function saveFraming() { fields.zoom.dispatchEvent(new Event("input", { bubbles: true })); }
    button.onpointerdown = (e) => {
      if (!button.contains(image) || e.button !== 0 || pointers.size >= 2) return;
      if (!pointers.size) moved = false;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (e.isTrusted) button.setPointerCapture(e.pointerId);
      resetOrigin();
      if (pointers.size > 1) moved = true;
    };
    button.onpointermove = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b = a] = pointers.values();
      const dx = (a.x + b.x) / 2 - origin.x, dy = (a.y + b.y) / 2 - origin.y;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true;
      const rect = button.getBoundingClientRect();
      const scale = pointers.size === 2 ? distance() / Math.max(1, origin.distance) : 1;
      apply(origin.panX - dx * 100 / rect.width, origin.panY - dy * 100 / rect.height, origin.zoom * scale);
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = (e) => {
      if (!pointers.delete(e.pointerId)) return;
      if (pointers.size) resetOrigin();
      else if (moved) saveFraming();
    };
    button.oncontextmenu = (e) => e.preventDefault();
    button.onwheel = (e) => {
      if (!button.contains(image)) return;
      e.preventDefault();
      apply(photoPosition(cover.x), photoPosition(cover.y), coverZoom() + (e.deltaY < 0 ? 5 : -5));
      saveFraming();
    };
  }
  const bookChapters = [
    { id:"photos", name:"写真をふりかえる", pages:[
      ["cover", "book", "表紙"], ["diary", "clock", "散歩日記"], ["zukan", "photo", "写真図鑑"], ["season", "leaf", "季節の野帳"],
    ] },
    { id:"next", name:"次に探す", pages:[
      ["study", "telescope", "見比べる"], ["go", "walk", "見に行く"], ["bingo", "star", "ビンゴ"],
    ] },
    { id:"growth", name:"成長と記念", pages:[
      ["rank", "medal", "ランク"], ["stamp", "here", "スタンプ"],
    ] },
  ];
  const SECTIONS = bookChapters.flatMap(chapter => chapter.pages);
  // 210: 開発者モードで、タブを減らした野帳を試す（ビンゴはランクのタブの中から開く）
  let fewTabs = (() => { try { return localStorage.getItem("fewTabs") === "1"; } catch { return false; } })();
  // スタンプ帳はシオリさんから受け取った人の目次にだけ出す。
  const showSection = ([id]) => id === "bingo" ? !fewTabs : id !== "stamp" || ui.stampsOwned?.();
  // 目次（PC はページの左に縦に並べていつも見せる。スマホは見出しの三本線で開く）。行の右に数を出す
  function sectionCount(id) {
    if (id === "diary") return journalLength(book, visibleName) + (getLanguage() === "ja" ? "頁" : "");
    if (id === "zukan") return Object.keys(book).filter(visibleName).length + (getLanguage() === "ja" ? "種" : "");
    if (id === "season") return monthLabel(selectedMonth);
    if (id === "go") return goList.filter(visibleName).length;
    if (id === "stamp") return ui.stampsCount?.() || "";
    if (id === "rank") return `Lv.${growth.state.level}`;
    return "";
  }
  function sectionTabsHtml() {
    const tab = ([id, ic, name]) => {
      const n = sectionCount(id);
      return `<button type="button" role="tab" aria-selected="${bookSec === id}" data-sec="${id}" class="fb-sec fb-sec-${id} ${bookSec === id ? "on" : ""}">${icon(ic)}<span class="fb-sec-name">${name}</span>${n !== "" ? `<small>${n}</small>` : ""}</button>`;
    };
    // タブは一続き。見出しは押さなくても、矢印キーで別の章に進める。
    return `<nav class="fb-sections" role="tablist" aria-orientation="vertical" aria-label="野帳の目次" data-title="${t("目次")}">${bookChapters.map(chapter =>
      `<div class="fb-chapter" role="presentation" data-chapter="${chapter.id}">
        <span class="fb-chapter-title" aria-hidden="true">${t(chapter.name)}</span>
        ${chapter.pages.filter(showSection).map(tab).join("")}
      </div>`).join("")}</nav>`;
  }
  // 紙面と操作処理は共用。相談、掲示板、班の窓には個人の野帳の目次を出さない。
  function currentDesk(section=bookSec, path=notebook.route) {
    if (section === "new") return ["board","今週の記録"];
    if (section === "join") return ["shiori","記録のしかた"];
    if (section === "group") return path === "clubs" || path.startsWith("clubs/")
      ? ["board","観察会・団体"] : ["team","班のしおり"];
    if (section !== "study") return null;
    if (path === "letters" || path.startsWith("letters/")) return ["shiori","季節のお願い"];
    if (path === "study/week") return ["shiori","今週の分野"];
    if (path === "study/ten" || path === "study/album") return ["shiori","十種でめぐる学内案内"];
    return null;
  }
  function deskHead([place,title]) {
    const back = backButton();
    return `<div class="fb-head">${back}<b>${title}</b><button type="button" class="fb-close" aria-label="閉じる">${icon("close")}</button></div>`;
  }
  function backButton() {
    return `<button type="button" class="fb-back fb-previous" aria-label="前の画面に戻る">${icon("back")} 戻る</button>`;
  }
  const bookHead = () => {
    const desk = currentDesk();
    if (desk) return deskHead(desk);
    const cur = SECTIONS.find(([id]) => id === bookSec);
    const title = `<b class="fb-title-book">${icon("book")} ${getLanguage()==="ja" ? esc(ui.bookOwner?.() || "わたし") + "の野帳" : t("野帳")}</b><b class="fb-title-sec">${bookPage ? "生き物の記録" : cur[2]}</b>`;
    return `<div class="fb-head">${backButton()}<button type="button" class="fb-menu" aria-label="目次を開く" aria-expanded="false">${icon("menu")}<b>${t("目次")}</b></button>
      ${title}
      <button type="button" class="fb-saved-link">${icon("walk")} 見に行く <span>${sectionCount("go")}</span></button>
      <button type="button" class="fb-close" aria-label="閉じる">${icon("close")}</button></div>${sectionTabsHtml()}`;
  };
  // スマホの目次: 開く・閉じる（閉じるときは 0.15 秒で引っこめる）
  function setToc(open) {
    const nav = bookEl.querySelector(".fb-sections"), btn = bookEl.querySelector(".fb-menu");
    if (!nav || !btn) { bookEl.classList.remove("toc-open", "toc-closing"); return; }
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "目次を閉じる" : "目次を開く");
    clearTimeout(bookEl._tocTimer);
    if (open) {
      bookEl.scrollTop = 0;
      const head = bookEl.querySelector(".fb-head");
      nav.style.top = `${head.offsetTop + head.offsetHeight}px`;
      bookEl.classList.remove("toc-closing");
      bookEl.classList.add("toc-open");
      (nav.querySelector(".fb-sec.on") || nav.querySelector(".fb-sec"))?.focus();
      return;
    }
    if (!bookEl.classList.contains("toc-open")) return;
    const reduce = motionPreference.matches;
    bookEl.classList.add("toc-closing");
    bookEl._tocTimer = setTimeout(() => bookEl.classList.remove("toc-open", "toc-closing"), reduce ? 0 : 150);
    btn.focus({ preventScroll: true });
  }
  function wireBook() {
    bookEl.querySelector(".fb-close").onclick = (e) => { e.stopPropagation(); closeBook(); };
    bookEl.classList.remove("toc-open", "toc-closing");
    const nav = bookEl.querySelector(".fb-sections");
    const menu = bookEl.querySelector(".fb-menu");
    if (menu) menu.onclick = (e) => { e.stopPropagation(); setToc(!bookEl.classList.contains("toc-open")); };
    bookEl.querySelectorAll(".fb-sec[data-sec]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); changeBookSection(b.dataset.sec); }));
    bookEl.querySelector(".fb-saved-link")?.addEventListener("click", () => changeBookSection("go"));
    bookEl.querySelector(".fb-back")?.addEventListener("click", goBackInBook);
    if (tocScroll && nav) nav.scrollTop = tocScroll;
  }

  let tocScroll = 0;
  bookEl.addEventListener("scroll", e => {
    if (e.target.matches(".fb-sections")) tocScroll = e.target.scrollTop;
  }, true);
  bookEl.addEventListener("error", e => {
    const img = e.target;
    if (!img.matches(".fb-frame img, .go-item img")) return;
    if (img.dataset.preview && img.srcset) {
      img.removeAttribute("srcset");
      img.src = img.dataset.preview;
    } else img.hidden = true;
  }, true);
  bookEl.addEventListener("click", e => {
    const card = e.target.closest(".fb-card[data-name], .go-record[data-name]");
    if (!card) return;
    if (!book[card.dataset.name]) {
      const record = bookRecord(card.dataset.name);
      if (record?.photo) ui.showDetail?.(record,true);
      return;
    }
    rememberPage();
    reader.mark(card.dataset.name);
    bookPage = card.dataset.name;
    renderBook();
    bookEl.querySelector(".fb-back")?.focus({ preventScroll:true });
  });
  function returnOrigin() {
    const next=bookOrigin;
    closeBook(true);
    // 元の窓を開き直せなかったときは、開いたままの扱いを残さない。
    if (next()===false) ui.closePanel();
  }
  function goBackInBook() {
    if (bookEl.classList.contains("toc-open")) return setToc(false);
    const previous = bookTrail.pop();
    if (!previous) {
      if(bookOrigin) return returnOrigin();
      closeBook();
      return;
    }
    const from=bookPage;
    restorePage(previous);
    const origin=from && bookEl.querySelector(`[data-name="${CSS.escape(from)}"]`);
    (origin || bookEl.querySelector(".fb-back"))?.focus({preventScroll:true});
  }
  function changeBookSection(next, animate = true) {
    if (next === bookSec && !bookPage && !notebook.route) { setToc(false); return; }
    rememberPage();
    notebook.reset();
    dayPage=0;
    // 開ききる前にめくったとき、表紙の幅で計算した回転を新しい紙面に残さない。
    bookEl.getAnimations().forEach((motion) => motion.cancel());
    const turning = animate && (bookSec === "cover" || next === "cover");
    const previous = turning && bookSec === "cover" ? bookEl.querySelector(".fb-cover")?.cloneNode(true) : null;
    bookSec = next;
    bookPage = null;
    renderBook();
    bookEl.scrollTop = 0;
    const tab = bookEl.querySelector(`.fb-sec[data-sec="${next}"]`);
    const focus = next === "cover" ? bookEl.querySelector(".fb-open-cover")
      : tab?.getClientRects().length ? tab : bookEl.querySelector(".fb-menu");
    focus?.focus();
    if (motionPreference.matches) return;
    if (!turning) {
      // ほかのタブへ: 紙を1枚めくるように、新しいページが右から寄ってくる（146）
      bookEl.querySelector(".fb-page")?.animate([
        { transform: "perspective(900px) rotateY(-18deg) translateX(14px)", transformOrigin: "left center", opacity: 0.35 },
        { transform: "perspective(900px) rotateY(0deg)", transformOrigin: "left center", opacity: 1 },
      ], { duration: 260, easing: "cubic-bezier(.3,.7,.3,1)" });
      return;
    }
    const page = bookEl.querySelector(".fb-page");
    const options = { duration: 360, easing: "cubic-bezier(.4,.05,.22,1)" };
    const flat = { transform: "perspective(850px) rotateY(0deg)", opacity: 1 };
    const edge = { transform: "perspective(850px) rotateY(-68deg)", opacity: 1, offset: 0.65 };
    const folded = { transform: "perspective(850px) rotateY(-99deg)", opacity: 0 };
    if (next === "cover") {
      page.querySelector(".fb-cover")?.animate([folded, flat], options);
    } else if (previous && page) {
      previous.inert = true;
      previous.setAttribute("aria-hidden", "true");
      previous.classList.add("fb-cover-turning");
      bookEl.append(previous);
      const animation = previous.animate([flat, edge, folded], options);
      animation.finished.then(() => previous.remove(), () => previous.remove());
    }
  }
  // 未発見の札では、ビンゴで自分が選んだ一枚を優先する。
  // 写真が非公開になったときや、後から同定が変わったときは同種の公開記録を使う。
  function unfoundRecord(name) {
    const saved = notebook.bingoRecord(bingoSeen[name]);
    return saved?.name === name ? saved : bookRecord(name);
  }
  // 図鑑の結果部分だけを描き直す（検索入力中にフォーカスや変換が途切れないようにするため）
  function renderBookResults(reset=false) {
    if (reset) reader.index=0;
    const resEl = bookEl.querySelector(".fb-results");
    if (!resEl) return;
    const refine = bookEl.querySelector(".fb-refine");
    const active = [...refine.querySelectorAll("button.on")].filter(b =>
      b.dataset.filter ? b.dataset.filter !== "found" : (b.dataset.hab ?? b.dataset.find) !== "all");
    refine.querySelector("summary small").textContent = active.map(b => b.firstChild.textContent.trim()).join(" · ");
    const curMonth = currentMonth();
    const q = toHira(bookQuery.trim());
    let names;
    if (bookFilter === "found") {
      names = Object.keys(book);
    } else {
      const merged = new Set([...groupOfName.keys(), ...Object.keys(book)]);
      names = [...merged];
    }
    const filtered = names.filter((name) => {
      if (avoid.has(groupOf(name))) return false;
      if (bookFilter === "unfound" && book[name]) return false;
      if (bookFilter === "month" && !calendar.get(name)?.counts[curMonth-1]) return false;
      if (bookTab !== "all" && groupOf(name) !== bookTab) return false;
      if (bookHabitat !== "all" && !habitatsOfName.get(name)?.set.has(bookHabitat)) return false;
      if (bookFind !== "all" && findability.get(name) !== bookFind) return false;
      if (q) {
        let txt = searchTextOfName.get(name);
        if (!txt) { const o = sampleOf(name); txt = toHira([name, speciesName(o, name), o?.nameEn, o?.sci].filter(Boolean).join(" ")); }
        if (!txt.includes(q)) return false;
      }
      return true;
    });
    filtered.sort((a, b) => {
      const ba = book[a], bb = book[b];
      if (ba && bb) return (bb.t || 0) - (ba.t || 0);
      if (ba) return -1;
      if (bb) return 1;
      return (recsByName.get(b)?.length || 0) - (recsByName.get(a)?.length || 0);
    });
    const {rows,pager,page}=pageOf(filtered,reader.index);
    reader.index=page;
    const cards = rows.map((name) => {
      const b = book[name];
      const o = b ? bookRecord(name) : unfoundRecord(name);
      if (b) {
        const note=b.shown ? "見せてもらった" : reader.view==="album" ? "" :
          reader.view==="guide" ? [ui.groupName?.(o),o?.sci].filter(Boolean).join(" · ") :
          b.t ? dayLabel(registrationDay(b.t))+" 登録" : "";
        return pages.card(name,{note,fresh:b.t>Date.now()-7*864e5 && !reader.seen.has(name)});
      }
      const hab=habitatsOfName.get(name);
      const ms=topMonths(publicRecords(name));
      const seen=bingoSeen[name], pic=o;
      const hint=reader.view==="missing" && reader.hint;
      const where=[hab && HABITAT_LABEL[hab.primary],ms.length ? monthNames(ms)+"に記録" : ""].filter(Boolean).join(" · ");
      const label=hint ? ui.groupName?.(o) || "学内の生き物" : speciesName(o,name);
      return `<button type="button" class="fb-card fb-print fb-unfound" data-unfound="${esc(name)}">
        <span class="fb-frame">${icon(hint?"search":"photo")}${!hint && pic?.photo ? `<img data-preview="${esc(pic.photo)}" ${photoAttrs(pic.photo,"(max-width:520px) 45vw, 182px","medium")} loading="lazy" decoding="async" alt="">` : ""}</span>
        <b>${esc(label)}</b><small>${esc(where || "学内に記録あり")}</small>${seen?`<small>ビンゴで見た</small>`:""}</button>`;
    }).join("");
    const foundAll = Object.keys(book).length;
    const refined = q || bookHabitat !== "all" || bookFind !== "all" || bookFilter !== "found";
    const complete = bookFilter==="unfound" && !q && bookHabitat==="all" && bookFind==="all" &&
      [...groupOfName].every(([name,group])=>book[name] || (bookTab!=="all" && group!==bookTab));
    const emptyMsg = complete ? (bookTab==="all" ? "野帳の全種類がそろいました！" : "この分類は全部そろいました！") : refined ? "条件にあう生き物は見つかりませんでした。検索や絞りこみを変えてみてね。"
      : esc(t("この分類は、まだ見つけていません。"));
    resEl.innerHTML = filtered.length
      ? `<div class="reader-total"><span>${t("{count}種類", {count:filtered.length})}</span>${pager}</div><div class="fb-grid reader-${reader.view}${reader.view==="missing" && reader.hint?" reader-list":""}">${cards}</div>${pager}`
      : !refined && !foundAll ? pages.firstPage() : `<p class="fb-empty">${emptyMsg}</p>`;
    wirePager(resEl,index=>{
      rememberPage();
      reader.index=index;
      renderBookResults();
      resEl.closest(".fb-page").scrollTop=0;
      resEl.querySelector(".reader-total select")?.focus({preventScroll:true});
    });
    resEl.querySelectorAll(".fb-card[data-unfound]").forEach((c) => (c.onclick = (e) => {
      e.stopPropagation();
      const name=c.dataset.unfound;
      if(!visibleName(name)) return;
      const record=unfoundRecord(name);
      if (record?.photo) return ui.showDetail(record,true);
      const hab = habitatsOfName.get(name);
      const ms = topMonths(publicRecords(name));
      const hintParts = [hab ? `場所：${HABITAT_LABEL[hab.primary]}` : "", ms.length ? `多い月：${monthNames(ms)}` : ""].filter(Boolean).join("／");
      ui.showToast(`${name} はまだ未発見です（${hintParts || "キャンパス内で記録あり"}）`, 3500);
    }));
  }
  function renderDates() {
    const diary = bookSec === "diary";
    const groups = diary && pages.days(book);
    if (diary) journalIndex = Math.min(journalIndex, Math.max(0, groups.length - 1));
    const body = diary ? pages.diary(groups, journalIndex, dayPage) : pages.season(book, selectedMonth, dayPage);
    const rewards = diary ? rewardEntry({
      count:speciesCount(), event:ui.walk.event, firstSeen:ui.walk.seen && !ui.walk.reported && !ui.walk.freeStart,
      tag:["full","event"].includes(ui.walk.access("tag")),
      hunt:["full","event"].includes(ui.walk.access("hunt")),
    }) : "";
    const insert = diary ? notebook.diary()+meetingHistory() : '<section class="wx">'+notebook.seasons.entry()+'</section>';
    bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-${bookSec}">${body}${rewards}${insert}</div>`;
    bookEl.querySelector(".meet-list")?.addEventListener("click", e => {
      const id = e.target.closest("[data-meeting]")?.dataset.meeting;
      const o = id && obs.find(o => String(o.id) === id);
      if (o) ui.showDetail(o, true);
    });
    wireBook();
    const turn = (delta, selector) => {
      if(delta) rememberPage();
      dayPage=0;
      if (diary) journalIndex += delta;
      else selectedMonth = (selectedMonth + delta + 11) % 12 + 1;
      renderDates();
      const page = bookEl.querySelector(".fb-page");
      (page.querySelector(selector) || page.querySelector("[data-turn]:enabled"))?.focus({preventScroll:true});
      if (!motionPreference.matches) {
        page.animate([{opacity:0.5,transform:`translateX(${Math.sign(delta)*10}px)`},{opacity:1,transform:"none"}], {duration:180});
      }
    };
    wirePager(bookEl,index=>{rememberPage();dayPage=index;renderDates();});
    for(const b of bookEl.querySelectorAll(".fb-next-month [data-record]")){
      b.onclick=()=>{
        const record=obs.find(o=>o.id===+b.dataset.record);
        if(record && visibleName(record.name))ui.showDetail(record,true);
      };
    }
    bookEl.querySelectorAll("[data-turn]").forEach(b => b.onclick = () => turn(+b.dataset.turn, `[data-turn="${b.dataset.turn}"]:enabled`));
    const picker = bookEl.querySelector(".fb-pager select");
    if (picker) picker.onchange = () => turn(+picker.value - selectedMonth, "select");
    const next = bookEl.querySelector("[data-month]");
    if (next) next.onclick = () => turn(+next.dataset.month - selectedMonth, "select");
    bookEl.querySelector("[data-to-diary]")?.addEventListener("click", () => changeBookSection("diary"));
  }
  function renderNotebook() {
    bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-walk">${notebook.content(bookSec)}</div>`;
    wireBook();
  }
  // ほかの窓から開いた最初のページでは、紙面の「戻る」も開いた窓へ戻るので、行き先の名前を出さない。
  function renderBook() {
    drawBook();
    nameOriginBack();
  }
  function nameOriginBack() {
    if (bookEl.hidden || bookTrail.length || !bookOrigin) return;
    for (const b of bookEl.querySelectorAll(".wx-back")) if (b.lastChild?.nodeType === Node.TEXT_NODE) b.lastChild.textContent = "戻る";
  }
  function drawBook() {
    const desk = currentDesk();
    if (!desk && !progressBeforePreview && !notebook.route && !document.documentElement.hasAttribute("data-check-paper")) reader.visit(bookSec);
    if (desk) bookEl.dataset.desk = desk[0];
    else delete bookEl.dataset.desk;
    bookEl.setAttribute("aria-label", desk ? desk[1] : "野帳（見つけた生き物）");
    if (bookPage && book[bookPage] && visibleName(bookPage)) return renderSpecies(bookPage);
    bookPage = null;
    if (bookSec === "cover") {
      bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-cover">
        <div class="reader-tabs cover-tabs" role="group" aria-label="野帳の入口"><button type="button" aria-pressed="true" disabled>表紙</button>
          <button type="button" data-leaf="diary">散歩日記</button><button type="button" data-leaf="zukan">写真図鑑</button>
        </div>${bookCoverHtml()}
        <div class="cover-index"><button type="button" data-leaf="go">${icon("walk")} 見に行く</button>
          <button type="button" data-leaf="zukan">${icon("photo")} 写真図鑑　${sectionCount("zukan")}</button></div>
        ${guideRibbon("book",ui.touch)}
      </div>`;
      for (const b of bookEl.querySelectorAll("[data-leaf]")) b.onclick=()=>changeBookSection(b.dataset.leaf);
      wireBook();
      wireBookCover();
      return;
    }
    if (bookSec === "diary" || bookSec === "season") return renderDates();
    if (bookSec === "study") return renderNotebook();
    if (bookSec === "group") return renderGroupBook();
    if (bookSec === "stamp") {
      bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-stamp">${ui.stampsHtml?.() || ""}<p class="j-help"><kbd>Esc</kbd> 戻る　<kbd>K</kbd> 閉じる</p></div>`;
      wireBook();
      return;
    }
    if (bookSec === "bingo") return renderBingo();
    if (bookSec === "new" || bookSec === "join") return renderBookExtra();
    if (bookSec === "go") return renderGo();
    const { groups:groupCounts, found:foundAll, total:totalAll } = collection();
    const pct = (a, b) => (b ? Math.floor((a / b) * 100) : 0);
    // 割合の表示: 10% 未満は小数1けたまで（少し見つけただけでも進んだのがわかるように）
    const rateText = (a, b) => { const r = b ? (a / b) * 100 : 0; return r > 0 && r < 10 ? (Math.floor(r * 10) / 10).toFixed(1) : String(Math.floor(r)); };
    if (bookSec === "rank") {
      const lv = badgeLevels();
      return renderRank(lv, rankOf(lv), foundAll, totalAll);
    }
    const groupsShown = Object.entries(groupCounts).filter(([, x]) => x.total > 0 || x.found > 0).sort((a, b) => b[1].total - a[1].total);
    if (bookTab !== "all" && (!groupCounts[bookTab] || avoid.has(bookTab))) bookTab = "all";
    const cur = bookTab === "all" ? { found: foundAll, total: totalAll } : groupCounts[bookTab];
    const curMonth = currentMonth();
    const STATUS_FILTERS = [["found", "見つけた"], ["all", "すべて"], ["unfound", "未発見"], ["month", t("{season}の記録", {season:monthLabel(curMonth)})]];
    const tp = ui.todayPick?.();
    const tpHtml = tp?.obs?.photo && visibleName(tp.obs.name) && publicRecords(tp.obs.name).some(o => o.id === tp.obs.id) ? `<div class="today-pick fb-today">
        <img ${photoAttrs(tp.obs.photo, "84px", "medium")} alt="${esc(speciesName(tp.obs, tp.obs.name))}" />
        <div class="tp-body">
          <span class="tp-label">${icon("star")} 今日の一枚（${esc(tp.reason)}）</span>
          <b>${esc(speciesName(tp.obs, tp.obs.name))}</b>${tp.obs.sci ? `<i class="sci">${esc(tp.obs.sci)}</i>` : ""}
          <button type="button" class="tp-warp">${icon("here")}<span>場所をのぞいてみる</span><small>30秒後に戻る</small></button>
        </div>
      </div>` : "";
    bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-zukan">
      ${reader.controls()}
      <div class="reader-progress">
        <div>${bookTab==="all" ? "野帳" : esc(t(ui.groupName?.({group:bookTab})||bookTab))} <b>${cur.found} / ${cur.total} 種</b> ${rateText(cur.found,cur.total)}%</div>
        <div class="fb-bar" role="progressbar" aria-label="野帳の進み具合" aria-valuenow="${cur.found}" aria-valuemin="0" aria-valuemax="${cur.total}"><i style="width:${pct(cur.found,cur.total)}%"></i></div>
      </div>
      <div class="fb-controls">
        <div class="fb-search-wrap">
          ${icon("search")}
          <input type="search" class="fb-search" value="${esc(bookQuery)}" placeholder="種名・学名で検索" aria-label="生き物の名前や学名で検索" />
          <button type="button" class="fb-search-clear" aria-label="検索を消す" ${bookQuery ? "" : "hidden"}>×</button>
        </div>
        <select class="fb-class" aria-label="分類で絞りこむ">
          <option value="all">全分類</option>
          ${groupsShown.filter(([g]) => !avoid.has(g)).map(([g, x]) =>
            `<option value="${esc(g)}" ${bookTab === g ? "selected" : ""}>${esc(t(ui.groupName?.({group:g}) || g))} ${x.found}/${x.total}</option>`).join("")}
        </select>
        <details class="fb-refine">
        <summary>${icon("settings")} 絞り込み <small></small></summary>
        <div class="fb-pills fb-status" role="group" aria-label="見つけたかどうかで絞り込み">
          ${STATUS_FILTERS.map(([id, label]) => `<button type="button" data-filter="${id}" class="${bookFilter === id ? "on" : ""}">${esc(label)}</button>`).join("")}
        </div>
        <div class="fb-pills fb-habitats" role="group" aria-label="環境で絞り込み">
          ${HABITATS.map(([id, label]) => `<button type="button" data-hab="${id}" class="${bookHabitat === id ? "on" : ""}">${esc(label)}</button>`).join("")}
        </div>
        <div class="fb-pills fb-finds" role="group" aria-label="見つけやすさで絞り込み">
          ${[["all", "見つけやすさ：すべて"], ["easy", "見つけやすい"], ["mid", "ふつう"], ["rare", "まれ"]].map(([id, label]) => `<button type="button" data-find="${id}" class="${bookFind === id ? "on" : ""}">${esc(label)}</button>`).join("")}
        </div>
        ${tpHtml}
        </details>
      </div>
      <div class="fb-results"></div>
      <p class="j-help"><kbd>Esc</kbd> 戻る　<kbd>K</kbd> 閉じる</p></div>`;
    wireBook();
    for (const btn of bookEl.querySelectorAll("[data-layout],[data-hint]")) {
      btn.onclick=()=>{
        if(btn.getAttribute("aria-pressed")==="true")return;
        rememberPage();
        const view=btn.dataset.layout || "missing";
        reader.setView(view,btn.hasAttribute("data-hint") ? btn.dataset.hint==="1" : reader.hint);
        bookFilter=view==="missing" ? "unfound" : "found";
        renderBook();
      };
    }
    bookEl.querySelector(".fb-class").onchange = e => {
      reader.index=0;
      bookTab = e.target.value;
      const open = bookEl.querySelector(".fb-refine").open;
      renderBook();
      bookEl.querySelector(".fb-refine").open = open;
      bookEl.querySelector(".fb-class").focus({ preventScroll:true });
    };
    const searchEl = bookEl.querySelector(".fb-search");
    const clearEl = bookEl.querySelector(".fb-search-clear");
    const syncSearch = () => {
      bookQuery = searchEl.value;
      clearEl.hidden = !bookQuery;
      renderBookResults(true);
    };
    searchEl.addEventListener("input", (e) => { if (!e.isComposing) syncSearch(); });
    searchEl.addEventListener("compositionend", syncSearch);
    clearEl.onclick = (e) => { e.stopPropagation(); searchEl.value = ""; syncSearch(); if(!ui.touch) searchEl.focus(); };
    bookEl.querySelectorAll(".fb-status button").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      if ((reader.view==="missing") !== (b.dataset.filter==="unfound")) {
        reader.setView(reader.view==="missing" ? "album" : "missing");
        bookFilter=b.dataset.filter;
        renderBook();
        bookEl.querySelector(".fb-refine").open=true;
        return;
      }
      bookFilter = b.dataset.filter;
      bookEl.querySelectorAll(".fb-status button").forEach((x) => x.classList.toggle("on", x === b));
      renderBookResults(true);
    }));
    bookEl.querySelectorAll(".fb-finds button").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      bookFind = b.dataset.find;
      bookEl.querySelectorAll(".fb-finds button").forEach((x) => x.classList.toggle("on", x === b));
      renderBookResults(true);
    }));
    bookEl.querySelectorAll(".fb-habitats button").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      bookHabitat = b.dataset.hab;
      bookEl.querySelectorAll(".fb-habitats button").forEach((x) => x.classList.toggle("on", x === b));
      renderBookResults(true);
    }));
    bookEl.querySelector(".fb-today .tp-warp")?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (tp?.obs) { closeBook(); ui.warpToObs?.(tp.obs); }
    });
    renderBookResults();
  }
  function renderGroupBook() {
    if (notebook.groupExtra) return renderNotebook();
    const shared = ui.groupBook?.();
    const entries = [...(shared?.entries ?? [])].filter(([name]) => recsByName.has(name) && !avoid.has(groupOf(name)));
    entries.sort(([a], [b]) => a.localeCompare(b, "ja"));
    const empty = !shared?.active ? "仲間が報告した生き物も、ここで見られます。"
      : !shared.ready ? "いま接続している中継サーバーは共有野帳に対応していません。"
      : "班の仲間がクエストで報告した生き物がここに並びます。";
    const list = entries.map(([name, people]) => {
      const o = recsByName.get(name).find((r) => r.photo);
      const others = [...people].filter(([id]) => id !== shared.self);
      const askTo = others.find(([id]) => shared.online?.has(id)); // 頼めるのは、今グループにいる人だけ
      return `<li class="fb-group-entry">
        ${o?.photo ? `<img ${photoAttrs(o.photo, "52px")} alt="" loading="lazy" />` : `<span class="fb-group-picture">${icon("photo")}</span>`}
        <div><b>${esc(speciesName(o, name))}</b>
          <div class="fb-group-people">
            ${people.has(shared.self) ? '<span class="fb-group-self">自分の記録</span>' : ""}
            ${others.map(([, by]) => `<span class="fb-group-peer">${icon("online")} ${esc(by)}の記録</span>`).join("")}
          </div>
          ${askTo ? `<button type="button" class="fb-ask" data-ask="${esc(name)}" data-to="${esc(askTo[0])}"${asking.has(name) ? " disabled" : ""}>${asking.has(name) ? "返事を待っています" : `${icon("photo")} 見せて`}</button>` : ""}
        </div></li>`;
    }).join("");
    const listEl = bookEl.querySelector(".fb-group-list");
    if (!listEl) {
      bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-group">
        ${notebook.content("group")}
        <h3 class="fb-group-total"></h3><p class="fb-group-empty"></p><ul class="fb-group-list"></ul>
      </div>`;
      wireBook();
    } else {
      const top = bookEl.querySelector(".fb-page-group .wx");
      if (top && !top.querySelector("input:focus,textarea:focus,select:focus")) top.outerHTML=notebook.content("group");
    }
    bookEl.querySelector(".fb-group-total").textContent = t("班で見つけた生き物 {n}種類",{n:entries.length});
    const emptyEl = bookEl.querySelector(".fb-group-empty");
    emptyEl.textContent = empty;
    emptyEl.hidden = entries.length > 0;
    const ul = listEl || bookEl.querySelector(".fb-group-list");
    ul.innerHTML = list;
    ul.querySelectorAll("[data-ask]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); askShow(b.dataset.ask, b.dataset.to); }));
  }
  // 掲示板から今週の新着、シオリさんから記録のしかたを開く。
  const firstOfYear = () => ui.weeklyRecords().first.slice(0,12);
  // 観察ビンゴ（3×3マス）の区切り
  function renderBingo() {
    renderNotebook();
    if (!bingo.cells.length || !Object.keys(bingo.done).length || !bookEl.querySelector(".wx-bingo-options")) return;
    const res = bingoLines(bingo);
    const doneCountNow = bingo.cells.filter((id) => bingo.done[id]).length;
    const shownPhotos=[];
    const gridHtml = bingo.cells.map((id, idx) => {
      const item = bingoItem(id) || { title: id, desc: "" };
      const done = bingo.done[id];
      const inLine = res.cells.has(idx);
      const record = done && visibleName(done.name) ? notebook.bingoRecord(done) : null;
      const photo=record?.photo;
      if (photo) shownPhotos.push(record);
      return `<div class="fb-bingo-cell ${done ? "done" : ""} ${inLine ? "line" : ""} ${photo ? "has-photo" : ""}">
        ${photo ? `<img class="fb-bingo-photo" ${photoAttrs(photo, "(max-width: 520px) 30vw, 160px", "medium")} alt="${esc(spName(done.name))}" loading="lazy" />` : ""}
        <span class="fb-bingo-state" data-topic="${esc(id)}">${icon(done ? "check" : bingoSymbol[id] || "star")}</span>
        <b>${esc(item.title)}</b>
        <small>${done && visibleName(done.name) ? esc(spName(done.name)) : esc(item.desc)}</small>
      </div>`;
    }).join("");
    bookEl.querySelector(".wx-bingo-options").insertAdjacentHTML("beforeend",`<details class="reader-legacy">
      <summary>以前のビンゴ　${doneCountNow} / 9 マス · ${res.count}列</summary>
      <p>以前の盤は記念に残してあります。今の散歩でマスが増えることはありません。</p>
      <div class="fb-bingo-grid">${gridHtml}</div>${bingoCredits(shownPhotos)}</details>`);
  }
  // 観察レポート書き出し（57）: 授業やふりかえり用の文章コピー・CSV ダウンロード
  function buildReportRows() {
    return Object.entries(book).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).map(([name, b]) => {
      const o = sampleOf(name) || recsByName.get(name)?.[0];
      const hab = habitatsOfName.get(name);
      const ms = topMonths(publicRecords(name));
      const date = b.t ? new Date(b.t).toISOString().slice(0, 10) : "";
      return {
        name,
        sci: o?.sci || "",
        group: o ? ui.groupName?.(o) || "" : "",
        habitat: hab ? HABITAT_LABEL[hab.primary] || "" : "",
        months: ms.length ? ms.map((m) => `${m}月`).join("・") : "",
        date,
        count: b.n || 1,
      };
    });
  }
  function copyReportText() {
    const rows = buildReportRows();
    if (!rows.length) { ui.showToast("まだ野帳に記録された生き物がありません", 2400); return; }
    const d = new Date();
    const head = `酪農学園大学 いきもの散歩 観察レポート（${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}・${rows.length}種）`;
    const body = rows.map((r, i) => `${i + 1}. ${r.name}${r.sci ? ` (${r.sci})` : ""}｜${r.group || "その他"}｜主な環境：${r.habitat || "—"}｜多い月：${r.months || "—"}｜見つけた日：${r.date || "—"}`).join("\n");
    const text = `${head}\n\n${body}\n`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => ui.showToast(`観察レポート（${rows.length}種）をコピーしました`, 2800))
        .catch(() => ui.showToast("コピーできませんでした。CSV 保存をお試しください", 2800));
    } else {
      ui.showToast("このブラウザではコピーに対応していません。CSV 保存をお試しください", 2800);
    }
  }
  function downloadReportCsv() {
    const rows = buildReportRows();
    if (!rows.length) { ui.showToast("まだ野帳に記録された生き物がありません", 2400); return; }
    const csvEsc = (v) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const header = ["和名", "学名", "分類", "よく見られる環境", "記録の多い月", "見つけた日", "報告回数"].map(csvEsc).join(",");
    const lines = rows.map((r) => [r.name, r.sci, r.group, r.habitat, r.months, r.date, r.count].map(csvEsc).join(","));
    const blob = new Blob(["\uFEFF" + [header, ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    a.href = url; a.download = `rakuno-report-${stamp}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    ui.showToast(`観察レポート（CSV・${rows.length}種）を保存しました`, 2800);
  }
  // ランクとバッジの区切り
  // 202: 野帳の中のカレンダー。遊んだ日、続けて遊んだ日数、その日に野帳に書いた種の数
  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  let playDays = (() => { try { const v = JSON.parse(localStorage.getItem("playDays") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } })();
  // 記録を始める前の日も、野帳に書いた日は遊んだ日として入れる（1回だけ）
  let filled = false;
  try { filled = localStorage.getItem("playDaysFilled") === "1"; } catch { /* 無視 */ }
  if (!filled) {
    for (const b of Object.values(book)) if (b?.t && !b.shown) { const k = dayKey(new Date(b.t)); if (!playDays.includes(k)) playDays.push(k); }
    try { localStorage.setItem("playDaysFilled", "1"); } catch { /* 無視 */ }
  }
  playDays.sort();
  if (!filled || !playDays.includes(dayKey(new Date()))) {
    if (!playDays.includes(dayKey(new Date()))) playDays.push(dayKey(new Date()));
    playDays = playDays.slice(-800);
    try { localStorage.setItem("playDays", JSON.stringify(playDays)); } catch { /* 保存できなくても続ける */ }
  }
  function streakDays() {
    const set = new Set(playDays), d = new Date();
    let n = 0;
    while (set.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function calendarHtml(calShift = 0) { // 0 は今月、-1 は先月（シオリさんの「散歩のふりかえり」で見せる）
    const perDay = {};
    for (const b of Object.values(book)) if (b?.t && !b.shown) { const k = dayKey(new Date(b.t)); perDay[k] = (perDay[k] || 0) + 1; }
    const played = new Set(playDays);
    const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + calShift);
    const y = base.getFullYear(), m = base.getMonth(), days = new Date(y, m + 1, 0).getDate(), lead = base.getDay();
    const today = dayKey(new Date());
    let cells = "", playedN = 0, spN = 0;
    for (let i = 0; i < lead; i++) cells += `<span class="cal-blank"></span>`;
    for (let d = 1; d <= days; d++) {
      const k = dayKey(new Date(y, m, d)), p = played.has(k), n = perDay[k] || 0;
      if (p) playedN++; spN += n;
      cells += `<span class="cal-day${p ? " played" : ""}${k === today ? " today" : ""}" title="${p ? "遊んだ日" : ""}${n ? `・${n}種を書いた` : ""}"><b>${d}</b>${n ? `<small>${n}種</small>` : ""}</span>`;
    }
    const streak = streakDays();
    return `<section class="fb-cal" aria-label="散歩のカレンダー"><div class="cal-head">
        <button type="button" class="cal-prev" aria-label="前の月">前の月</button><b>${y}年${m + 1}月</b>
        <button type="button" class="cal-next" aria-label="次の月" ${calShift >= 0 ? "disabled" : ""}>次の月</button></div>
      <div class="cal-grid">${"日月火水木金土".split("").map((w) => `<i>${w}</i>`).join("")}${cells}</div>
      <p class="cal-sum">この月は ${playedN}日遊んで、${spN}種を野帳に書きました。${streak >= 2 ? `今日まで ${streak}日続けて遊んでいます。` : ""}</p>
      <small class="cal-help">色の付いた日は遊んだ日、数字はその日に野帳に書いた種の数です。</small></section>`;
  }
  function growthHtml(totalAll) {
    const { level, xp, next, stats } = growth.state;
    // 一時的に能力を切っていても、ここには覚えた技を並べる。
    const mobility = walkMobility(growth.state, true, dev);
    const goal = mobility.next;
    const nextMove = dev ? "開発者モードで常に使用可"
      : goal && t("あと{count}種類で{skill}", { count: goal.count - xp / XP, skill: t(goal.label) });
    // 今ある全種を登録しても次のレベルに届かない場合は、図鑑の完成までを示す。
    const target = Math.min(next, Math.max(xp, totalAll * XP));
    const hint = target === next
      ? t("図鑑に新しい種を登録すると経験値が{xp}増えます。あと{left}種類でレベルアップ。", { xp: XP, left: (next - xp) / XP })
      : t("今の図鑑で到達できる最高レベルです。");
    const rows = TRAITS.map(({ id, icon: symbol, label, group, species, bonus, max }) => {
      const { count, special, value } = stats[id];
      const name = speciesName(sampleOf(species) || {}, species);
      return `<li>
        ${icon(symbol)}<b>${esc(t(label))}</b><strong>${boostText(id, value)}</strong>
        <span class="gr-track"><i style="width:${100 * value / (max + bonus)}%"></i></span>
        <small>${esc(t(group))} <span>· ${esc(t("{count}種類", { count }))}</span></small>
        <small class="gr-extra${special ? " earned" : ""}">${special ? icon("star") : ""}${esc(name)} <span>${boostText(id, bonus)}</span></small>
      </li>`;
    }).join("");
    return `<section class="fb-growth">
      <div class="gr-heading"><b>散歩の能力</b><strong>Lv.${level}</strong><span>${xp} / ${target} XP</span></div>
      <div class="gr-track"><i style="width:${target ? xp / target * 100 : 0}%"></i></div>
      <p>${esc(hint)}</p>
      <div class="gr-moves">
        <b>${icon("jump")} ${esc(t(mobility.jumpLabel))}</b>
        ${mobility.web ? `<b>${icon("spider")} ${esc(t("糸"))}</b>` : ""}
        ${nextMove ? `<span>${esc(nextMove)}</span>` : ""}
      </div>
      <ul>${rows}</ul>
      <p>右の生き物を図鑑に登録すると、星がついて能力がさらに伸びます。</p>
      <label><input type="checkbox" class="gr-toggle" ${useGrowth ? "checked" : ""}><span>${dev ? "散歩で上の4つの能力を使う" : "散歩で能力を使う"}</span></label>
    </section>`;
  }
  function renderRank(lv, rank, foundAll, totalAll) {
    const badges = TRACKS.map((tr) => badgeHtml(tr, lv[tr.id])).join("");
    bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-rank">
      <div class="fb-rank">${icon("medal")}<span>調査員ランク</span><b>${esc(t(rank.name))}</b><small>${esc(t("バッジ {sum} / {max} 段階", { sum: rank.sum, max: rank.max }))}</small></div>
      ${growthHtml(totalAll)}
      ${notebook.progressLinks()}
      <p class="fb-help">遊んだ日のカレンダーは、白樺並木の前のシオリさんの「散歩のふりかえり」で見られます。</p>
      ${fewTabs ? `<p><button type="button" class="fb-open-bingo">${icon("star")} ビンゴを開く</button></p>` : ""}
      <div class="fb-summary-row">
        <button type="button" class="fb-summary-btn">${icon("photo")} 散歩のまとめカードを作る</button>
        <button type="button" class="fb-export-btn" data-exp="text">${icon("book")} レポート用に文章コピー</button>
        <button type="button" class="fb-export-btn" data-exp="csv">${icon("chart")} CSV で保存</button>
      </div>
      <p class="fb-help">大学で記録された ${totalAll}種類のうち、${foundAll}種類を見つけました。お題のバッジは、見つけるほどブロンズ → シルバー → ゴールド → プラチナ → ダイヤと上がります。</p>
      <ul class="fb-goals-list">${badges}</ul>
      <h3 class="fb-gifts-title">${icon("gift")} もらったおみやげ（${gifts.length}）</h3>
      ${gifts.length ? `<ul class="fb-gifts">${gifts.slice().sort((a, b) => b.t - a.t).map((g) => { const nn = npcs.find((x) => x.def.id === g.npc);
        return `<li>${giftIcon(g.item)}<b>${esc(g.item)}</b><small>${nn ? `${esc(nn.def.name)}から` : ""}<br>「${esc(FRIEND_TIERS[g.tier]?.[1] || "")}」の記念</small></li>`; }).join("")}</ul>`
        : `<p class="fb-empty">同じ人に何度も報告すると、親しくなっておみやげをもらえるよ。</p>`}
      <p class="j-help"><kbd>Esc</kbd> 戻る　<kbd>K</kbd> 閉じる</p></div>`;
    wireBook();
    bookEl.querySelector(".gr-toggle").onchange = e => {
      useGrowth = e.target.checked;
      if (!progressBeforePreview) try { localStorage.setItem("walkAbilities", useGrowth ? "on" : "off"); } catch { /* 今回だけ */ }
    };
    bookEl.querySelector(".fb-open-bingo")?.addEventListener("click", (e) => { e.stopPropagation(); changeBookSection("bingo"); });
    bookEl.querySelector(".fb-summary-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      ui.makeSummaryCard?.();
    });
    bookEl.querySelector('[data-exp="text"]')?.addEventListener("click", (e) => { e.stopPropagation(); copyReportText(); });
    bookEl.querySelector('[data-exp="csv"]')?.addEventListener("click", (e) => { e.stopPropagation(); downloadReportCsv(); });
  }
  function renderBookExtra() {
    let body;
    if (bookSec === "new") {
      const week=ui.weeklyRecords(), bulletin=ui.seasonBulletin();
      const entries=week[weekTab], {rows,pager}=pageOf(entries,weekPage,18);
      const earlier=weekTab==="field" && !entries.length && week.past.length;
      body=weekHero(week)+`<div class="reader-tabs week-tabs" role="group" aria-label="記録の日付">
        ${weekTabs.map(([id,label])=>`<button type="button" data-week="${id}" aria-pressed="${weekTab===id}">${label}</button>`).join("")}</div>
        <p class="reader-note">${weekGuide(week,weekTab)}</p>
        ${entries.length ? `<div class="reader-total"><b>${entries.length}件</b>${pager}</div>`+weekPhotos(rows,weekTab==="added")+pager :
          `<p class="week-empty">今のところ、この期間の記録はありません。</p>${earlier ? `<h4>過去の${week.month}月の記録</h4>${weekPhotos(week.photos)}`:""}`}
        <div class="fb-season-banner"><b>${icon("leaf")} ${esc(bulletin.title)}</b><p>${esc(bulletin.lead)}</p><small>${icon("star")} ${esc(bulletin.tip)}</small></div>`;
    } else {
      const projUrl = `https://www.inaturalist.org/projects/${PROJECT_ID}`;
      // 188: 慣れた人向けに、名前の決まっていない記録の名前を考える（同定する）入口
      const needId = obs.filter((o) => o.grade === "needs_id").length;
      const identifyHtml = `<div class="fb-identify"><b>${icon("search")} 名前を考えるのを手伝う</b>
        <p>学内の記録のうち、${needId}件が「${term("要同定")}」です。何の生き物か分かったら、${term("同定", "名前を提案する")}ことで、記録が「${term("研究用")}」になる手助けができます。</p>
        <a href="https://www.inaturalist.org/observations/identify?project_id=${PROJECT_ID}&quality_grade=needs_id" target="_blank" rel="noopener">${icon("link")} iNaturalist で、この大学の名前の決まっていない記録を見る</a></div>`;
      body = `${pictureSteps([
        [scenePrint("book"), "見に行く", "時期を調べる"],
        [scenePrint("field", '<i class="trail-key">'+icon("camera")+'</i>'), "外で見つける", "写真を撮る"],
        [scenePrint("walk", '<i class="trail-key">'+icon("web")+'</i>'), "自分で記録", "公式アプリかサイトへ"],
      ])}<div class="fb-join">
        <p>学内で撮った写真を iNaturalist に記録してみよう。プロジェクトに参加すると、公開した記録がゲームに登場することもあります。</p>
        <p class="fb-manner">${icon("info")} 生き物に近づきすぎず、触れずに観察しよう。立ち入り禁止の場所や、牛舎・畑の中には入らないでね。</p>
        <details class="fb-topic"><summary>${icon("web")} はじめて記録する人へ</summary>
          <ol class="fb-steps">
            <li><b>アカウントを作る</b>下の利用規約で年齢などの条件を確認して、公式アプリかサイトで登録します。</li>
            <li><b>学内プロジェクトに参加する</b>「酪農学園大学の生き物マップ」で「参加する」を押します。参加した人の記録が対象です。</li>
            <li><b>自分で投稿する</b>撮った写真と日時、場所、公開範囲を確かめて、公式アプリかサイトで投稿します。生き物の名前が分からなくても大丈夫です。</li>
          </ol>
        <p class="fb-links"><a href="${projUrl}" target="_blank" rel="noopener">${icon("link")} プロジェクトのページを開く</a>
          <a href="https://www.inaturalist.org/" target="_blank" rel="noopener">${icon("web")} iNaturalist を開く</a>
          <a href="https://www.inaturalist.org/pages/terms" target="_blank" rel="noopener">${icon("info")} 利用規約（使える年齢などの条件）</a></p>
        </details>
        <details class="fb-topic"><summary>${icon("camera")} 写真の撮り方と道具</summary>${findGuideHtml()}</details>
        <details class="fb-topic fb-ask"><summary>${icon("talk")} 名前が分からないとき</summary>
        <ul>
          <li>iNaturalist に、名前を空けたまま投稿する。ほかの利用者が名前を考えてくれます。</li>
          <li><a href="https://forum.inaturalist.org/" target="_blank" rel="noopener">iNaturalist のフォーラム</a>（英語）で聞く。</li>
          <li>大学の中なら、授業の先生や、生き物を調べている研究室・サークルの人に、写真を見せて聞いてみる。</li>
        </ul>
        </details>
        <details class="fb-topic"><summary>${icon("chart")} 学内の記録と名前調べ</summary>
          ${projectStatsHtml()}${lowGroupsHtml()}${identifyHtml}
        </details>
        ${glossaryHtml()}
      </div>`;
    }
    bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-${bookSec}">${body}<p class="j-help"><kbd>Esc</kbd> 戻る　<kbd>K</kbd> 閉じる</p></div>`;
    wireBook();
    if (bookSec!=="new") return;
    const week=ui.weeklyRecords();
    wirePager(bookEl,index=>{rememberPage();weekPage=index;renderBookExtra();});
    for(const b of bookEl.querySelectorAll("[data-week]")) b.onclick=()=>{
      if(b.dataset.week===weekTab) return;
      rememberPage();
      weekTab=b.dataset.week;
      weekPage=0;
      renderBookExtra();
      bookEl.querySelector('[data-week][aria-pressed="true"]').focus({preventScroll:true});
    };
    for(const b of bookEl.querySelectorAll("[data-record]")) b.onclick=()=>{
      const o=[...week[weekTab],...week.photos].find(o=>o.id===+b.dataset.record);
      if(o) ui.showDetail(o,true);
    };
  }
  // 種のページ: 写真・名前・大学内の記録の数と場所・多い月。地図で記録の場所を見る／iNaturalist の種のページを開く
  // 見つけた場所の小さな地図（灰色: 大学内の記録、黄色: 自分が見つけた所、四角: 建物）
  let campusBox = null;
  function spotMap(name, recs) {
    if (!campusBox) {
      const xs = obs.map((o) => o.x).filter(Number.isFinite), zs = obs.map((o) => o.z).filter(Number.isFinite);
      xs.sort((a, b) => a - b); zs.sort((a, b) => a - b);
      const q = (a, f) => a[Math.floor((a.length - 1) * f)];
      campusBox = { x0: q(xs, 0.02) - 40, x1: q(xs, 0.98) + 40, z0: q(zs, 0.02) - 40, z1: q(zs, 0.98) + 40 };
    }
    const B = campusBox, W = 320, H = Math.round(W * (B.z1 - B.z0) / (B.x1 - B.x0)) || 200;
    const X = (x) => ((x - B.x0) / (B.x1 - B.x0)) * W, Z = (z) => ((z - B.z0) / (B.z1 - B.z0)) * H;
    const mine = spots[name] || [];
    const bld = buildings.filter((f) => f.maxX > B.x0 && f.minX < B.x1 && f.maxZ > B.z0 && f.minZ < B.z1).map((f) => `<rect x="${X(f.minX).toFixed(1)}" y="${Z(f.minZ).toFixed(1)}" width="${Math.max(1, X(f.maxX) - X(f.minX)).toFixed(1)}" height="${Math.max(1, Z(f.maxZ) - Z(f.minZ)).toFixed(1)}" class="sm-b" />`).join("");
    const dots = recs.filter((o) => Number.isFinite(o.x)).map((o) => `<circle cx="${X(o.x).toFixed(1)}" cy="${Z(o.z).toFixed(1)}" r="2.6" class="sm-r" />`).join("");
    const me = mine.map(([x, z]) => `<circle cx="${X(x).toFixed(1)}" cy="${Z(z).toFixed(1)}" r="6" class="sm-m" />`).join("");
    return `<h4>見つけた場所</h4><figure class="fb-spotmap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)}の記録と、見つけた場所の地図">${bld}${dots}${me}</svg>
      <figcaption><span class="sm-key sm-r"></span>大学内の記録 ${recs.length}件　<span class="sm-key sm-m"></span>きみが見つけた所 ${mine.length}か所</figcaption></figure>`;
  }
  function bookRecord(name) {
    return fieldbookRecord(publicRecords(name), book[name]?.o);
  }
  function entryNote(b) {
    if (b.shown) return b.by ? `${withSan(b.by)}に見せてもらった` : "見せてもらった";
    if (b.hunt) return "生き物争奪戦で発見";
    if (b.race) return `早探しで${b.by || "仲間"}が発見`;
    if (b.coop) return b.by ? `協力クエストで${b.by}が発見` : "協力クエストで発見";
    return npcName(b.npc) ? `${npcName(b.npc)}の依頼` : b.by ? `仲間の${b.by}が報告` : "";
  }
  function goLabel(name) {
    return goList.includes(name) ? `${icon("check")} 見に行くリストから外す` : `${icon("walk")} 見に行くリストに入れる`;
  }
  function renderSpecies(name) {
    const b = book[name];
    const recs = publicRecords(name), locations = recs.filter(located);
    const o = bookRecord(name);
    const photos = recs.filter(r => r !== o && r.photo).slice(0, 6);
    const places = {};
    for (const r of locations) { const nb = nearestBuilding(r.x, r.z); const k = nb.f && nb.d < 250 ? nb.f.name : "キャンパスのはずれ"; places[k] = (places[k] || 0) + 1; }
    const placeList = Object.entries(places).sort((a, c) => c[1] - a[1]).slice(0, 3).map(([k, v]) => `「${esc(k)}」のあたり（${v}件）`).join("、");
    const habList = (habitatsOfName.get(name)?.sorted || []).slice(0, 2).map(([h, v]) => `${esc(HABITAT_LABEL[h] || h)}（${v}件）`).join("、");
    const displayName = speciesName(o, name);
    const label = esc(displayName);
    const details = [entryNote(b), b.n > 1 ? `報告 ${b.n}回` : "", spots[name]?.length > 1 ? `${spots[name].length}か所で発見` : ""].filter(Boolean).join("・");
    // 再報告すると保存中の写真番号は更新される。初回の一枚だとは断定しない。
    const reference = o?.photo && (b.n > 1 || b.o == null || o.id !== b.o);
    const taxon = o?.taxonId;
    const taxonUrl = taxon ? `https://www.inaturalist.org/taxa/${taxon}` : `https://www.inaturalist.org/search?q=${encodeURIComponent(o?.sci || name)}`;
    const campusUrl = `https://www.inaturalist.org/observations?project_id=${PROJECT_ID}&${taxon ? `taxon_id=${taxon}` : `taxon_name=${encodeURIComponent(o?.sci || name)}`}`;
    bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-detail">
      <div class="fb-species">
        <figure>
          ${o?.photo ? `<button type="button" class="fb-enlarge" aria-label="${label}の写真を拡大">
            <img class="fb-main" alt="${label}" /><span>${icon("search")} 拡大</span></button>
            <figcaption>${reference ? "<b>参考写真</b> " : ""}${t("学内での観察")}　${dayLabel(o.date)}
              ${o.user ? `<br>観察者　<span translate="no">${esc(o.user)}</span>` : ""}
              <br><span translate="no">${photoSource(o,t("写真"))}</span>
              ${o.id ? `<br><a href="${new URL("/observations/" + encodeURIComponent(o.id), campusUrl).href}" target="_blank" rel="noopener">${icon("link")} 観察記録を見る</a>` : ""}
            </figcaption>` : `<p class="fb-no-image">${icon("photo")} 写真がありません</p>`}
        </figure>
        <div class="fb-info">
          <h3>${label}</h3>${o?.sci && o.sci !== displayName ? `<i class="sci" lang="la">${esc(o.sci)}</i>` : ""}
          <p class="fb-registration">${t(b.shown ? "見せてもらった日" : "野帳に登録した日")}　${dayLabel(registrationDay(b.t))}
            ${details ? `<small>${esc(details)}</small>` : ""}${b.st ? `<span class="fb-stamp">${icon("here")} ${esc([b.st.p, b.st.tod].filter(Boolean).join("・"))}</span>` : ""}</p>
          ${recs.length || goList.includes(name) ? `<button type="button" class="fb-go" aria-pressed="${goList.includes(name)}">${goLabel(name)}</button>` : ""}
          ${pages.monthStrip(name)}
          ${notebook.study.species(name)}
          <dl>
            <dt>分類</dt><dd>${esc(o ? ui.groupName?.(o) || "" : "")}</dd>
            <dt>大学内の記録</dt><dd>${recs.length}</dd>
            ${hokkaidoOf.has(name) ? `<dt>北海道での記録</dt><dd>${hokkaidoOf.get(name).toLocaleString()}</dd>` : ""}
            ${findability.has(name) ? `<dt>見つけやすさ</dt><dd>${findTag(name)}</dd>` : ""}
            ${habList ? `<dt>よく見られる環境</dt><dd>${habList}</dd>` : ""}
            ${placeList ? `<dt>記録の多い場所</dt><dd>${placeList}</dd>` : ""}
            ${notes[name] ? `<dt>気づいたこと</dt><dd>${esc(noticeLabel(name))}</dd>` : ""}
          </dl>
          <div class="fb-actions">
            ${locations.length ? `<button type="button" class="fb-map">${icon("map")} 地図で記録の場所を見る</button>` : ""}
            ${o?.photo ? `<button type="button" class="fb-share">${icon("photo")} 友だちに教える札を作る</button>` : ""}
            <a class="fb-link" href="${esc(taxonUrl)}" target="_blank" rel="noopener">${icon("web")} iNaturalist で種のページを見る</a>
            <a class="fb-link" href="${esc(campusUrl)}" target="_blank" rel="noopener">${icon("link")} この大学の記録を iNaturalist で見る</a>
          </div>
        </div>
      </div>
      ${nameOriginHtml(name)}${triviaBlockHtml(name)}
      ${locations.length ? spotMap(name, locations) : ""}
      ${photos.length ? `<h4>学内のほかの写真</h4><div class="fb-photos">${photos.map((r) => `<button type="button" class="fb-photo" data-id="${esc(r.id)}"><img ${photoAttrs(r.photo, "120px")} alt="" loading="lazy" /><small>${esc(r.date || "")}</small></button>`).join("")}</div>` : ""}
      <p class="j-help"><kbd>K</kbd> で閉じる　<kbd>Esc</kbd> で戻る</p></div>`;
    wireBook();
    if (o?.photo) {
      const photo = bookEl.querySelector(".fb-main");
      const enlarge = bookEl.querySelector(".fb-enlarge");
      const zoomLabel = enlarge.getAttribute("aria-label");
      photo.onerror = () => {
        enlarge.disabled = true;
        enlarge.removeAttribute("aria-label");
        enlarge.querySelector("span").textContent = t("写真を読み込めませんでした");
      };
      photo.onload = () => {
        if (!enlarge.disabled) return;
        enlarge.setAttribute("aria-label", zoomLabel);
        enlarge.querySelector("span").innerHTML = `${icon("search")} ${t("拡大")}`;
        enlarge.disabled = false;
      };
      enlarge.onclick = () => openPhotoZoom(photo, speciesName(o, name));
      showWalkPhoto(photo, o.photo, "large");
    }
    bookEl.querySelector(".fb-share")?.addEventListener("click", () => ui.makeShareCard?.(o, name));
    bookEl.querySelector(".fb-map")?.addEventListener("click", () => {
      ui.showOnMap?.(name, locations, putBookAside());
    });
    markRead(name); // 種のページで読んだ豆知識も、しおりにたまる（159）
    bookEl.querySelector(".fb-go")?.addEventListener("click", e => {
      toggleGo(name);
      const button = e.currentTarget;
      button.setAttribute("aria-pressed", String(goList.includes(name)));
      button.innerHTML = goLabel(name);
      for (const count of bookEl.querySelectorAll(".fb-saved-link span, .fb-sec-go small")) count.textContent = sectionCount("go");
    });
    // 写真を押すと、その記録の詳細（撮影者・日付・iNaturalist の記録へのリンク）
    bookEl.querySelectorAll(".fb-photo").forEach((p) => (p.onclick = (e) => {
      e.stopPropagation();
      const r = recs.find((x) => String(x.id) === p.dataset.id);
      if (r && ui.showDetail) ui.showDetail(r);
    }));
  }

  // ---- 見に行くリスト（98）・本物を見つけたら（105） ----
  // ゲームで知った生き物を、現実のキャンパスで探す手がかりにする。リストはこの端末だけに保存する
  const GO_KEY = "goList", GO_MAX = 50;
  let goList = (() => { try { const v = JSON.parse(localStorage.getItem(GO_KEY) || "[]"); return Array.isArray(v) ? v.filter((n) => typeof n === "string").slice(0, GO_MAX) : []; } catch { return []; } })();
  const saveGo = () => { try { localStorage.setItem(GO_KEY, JSON.stringify(goList)); return true; } catch { return false; } };
  function addGo(name, quiet = false) {
    if (!recsByName.has(name)) return false;
    if (!goList.includes(name)) {
      const previous = goList;
      goList = [name, ...goList].slice(0, GO_MAX);
      if (!saveGo()) {
        goList = previous;
        if (!quiet) ui.showToast("見に行くリストを保存できませんでした", 2600);
        return false;
      }
    }
    if (!quiet) ui.showToast(`${spName(name)}を「見に行く」に入れました`, 2200);
    return true;
  }
  function toggleGo(name) {
    if (!goList.includes(name)) return addGo(name);
    const previous = goList;
    goList = goList.filter(n => n !== name);
    if (!saveGo()) {
      goList = previous;
      ui.showToast("見に行くリストを保存できませんでした", 2600);
      return false;
    }
    ui.showToast(`${spName(name)}をリストから外しました`, 2000);
    return true;
  }
  const HABITAT_TIP = {
    forest: "林の木の幹や枝先、足もとの落ち葉を見てみよう",
    pasture: "牧草地や畑のふちの草むらを見てみよう（中には入らない）",
    water: "池のまわりの水ぎわを、離れたところから見てみよう",
    building: "建物のまわりの植え込みや壁ぎわを見てみよう",
    other: "道ばたの草や植え込みを見てみよう",
  };
  // 場所をぼかした記録は使わない（正確な場所を出さない）
  const goRecs = name => publicRecords(name).filter(located);
  function goInfo(name) {
    const recs = goRecs(name), places = {};
    for (const r of recs) { const nb = nearestBuilding(r.x, r.z); if (nb.f && nb.d < 250) places[nb.f.name] = (places[nb.f.name] || 0) + 1; }
    const place = Object.entries(places).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
    const hab = habitatsOfName.get(name)?.sorted?.[0]?.[0] || "other";
    return { recs, place, months: topMonths(recs), tip: HABITAT_TIP[hab] || HABITAT_TIP.other };
  }
  // 105・180・181・192・194: 本物を見つけたときの記録のしかた
  const findGuideHtml = () => `<div class="fb-guide"><b>${icon("camera")} 本物を見つけたら</b>
    <p class="fb-help">記録には「いつ・どこで・証拠の写真」の3つが要ります。どれかが欠けると、研究に使いにくくなります。</p>
    <ol><li><b>写真を撮る（証拠）</b>近づきすぎず、何枚か撮れば十分です。</li>
      <li><b>場所と日時はそのまま（どこで・いつ）</b>iNaturalist のアプリで投稿すると、撮った場所と日時が付きます。地図の位置がずれていたら直し、誤差の円はなるべく小さくします。</li>
      <li><b>名前はわからなくてよい</b>ほかの利用者が一緒に考えてくれます。</li>
      <li><b>植えたもの・飼っているものなら</b>花壇の花や並木、牛や馬などは「野生ではない」に印を付けます。</li></ol>
    <details class="fb-tips"><summary>${icon("photo")} 名前が決まりやすい写真の撮り方</summary><ul>
      <li><b>草や木</b>花・葉の表と裏・全体の3枚。木は幹も撮ります。</li>
      <li><b>虫</b>上からと横から。小さい虫は、何かと並べて大きさが分かるように。</li>
      <li><b>鳥</b>遠くてもかまいません。全身が入るように撮ります。</li>
      <li><b>きのこ</b>かさの上・かさの裏・柄の根元。採らずに撮ります。</li>
      <li><b>姿が見えなくても</b>足あと・食べあと・ふん・羽根・抜けがらも記録になります。</li></ul></details>
    <details class="fb-tips"><summary>${icon("telescope")} あると見え方が変わる道具</summary><ul>
      <li><b>ルーペ（虫めがね）</b>花のつくりや葉の毛、小さな虫の模様が見えます。ルーペを目に近づけて持ち、見るものの方を近づけるとピントが合います。</li>
      <li><b>双眼鏡</b>鳥のように近づけない生き物を、おどかさずに見られます。倍率は8倍ほどが手ぶれしにくく、使いやすいです。</li>
      <li><b>スマホのカメラ</b>ズームで遠くを、近くに寄れる設定で小さなものを撮れます。撮った写真を大きくすると、見落としに気づけます。</li>
      <li><b>手帳とえんぴつ</b>見た場所・時間・気づいたことを書きます。えんぴつなら少しぬれても書けます。</li>
      <li>${icon("info")} ルーペや双眼鏡で、太陽を見ないでね。目をいためます。</li></ul>
      <small>この文は仮のものです。あとで確かめて直します</small></details></div>`;
  const GO_MANNER = `<p class="fb-manner">${icon("info")} 採らない・追いかけない・近づきすぎない。立ち入り禁止の場所や、牛舎・畑の中には入らないでね。鳥の巣やひなを見つけたら、近づかず、長く見ないで離れます。巣の場所は人に広めません（iNaturalist で場所をぼかすのも、そのためです）。</p>`;
  function goCard(name, inList) {
    const o = bookRecord(name), g = goInfo(name);
    const where = [g.place && `「${esc(g.place)}」のあたり`, g.months.length && esc(monthNames(g.months))].filter(Boolean).join("・");
    const info = `${o?.photo ? `<img ${photoAttrs(o.photo, "72px")} alt="" loading="lazy" />` : `<span class="fb-nophoto">${icon("photo")}</span>`}
      <span><b>${esc(spName(name))}</b>${where ? `<small>${where}</small>` : ""}${inList && g.recs.length ? `<small class="go-tip">${esc(g.tip)}</small>` : ""}</span>`;
    return `<li class="go-item">
      ${book[name] || o?.photo ? `<button type="button" class="go-record" data-name="${esc(name)}">${info}</button>` : `<div class="go-record">${info}</div>`}
      ${inList ? `<button type="button" class="go-del" data-n="${esc(name)}">外す</button>`
        : goList.includes(name) ? `<span class="go-in">${icon("check")} リスト</span>`
        : `<button type="button" class="go-add" data-n="${esc(name)}">${icon("plus")} リストへ</button>`}</li>`;
  }
  // よく見るけど名前を知らない生き物（102）: 記録の多い順の上位。まだ野帳にない種を先に並べる
  function commonNames(k = 6) {
    const top = [...calendar.keys()].filter(n => visibleName(n) && !goList.includes(n)).map((n) => [n, goRecs(n).length]).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([n]) => n);
    return [...top.filter((n) => !book[n]), ...top.filter((n) => book[n])].slice(0, k);
  }
  // キャンパスの調査プロジェクト（109）: ゲームが持っている毎朝のデータから数える
  function projectStatsHtml() {
    const species = recsByName.size, week = ui.weeklyRecords().added.length;
    return `<div class="fb-project"><b>${icon("chart")} 「酪農学園大学の生き物マップ」の記録</b>
      <p><span class="fp-num">${obs.length}</span>件・<span class="fp-num">${species}</span>種${week ? `（今週 +${week}件）` : ""}</p>
      <p class="fb-help">学内プロジェクトの公開記録を使っています。条件を満たした写真は、更新後に登場することがあります。</p>
      <p class="fb-links"><a href="https://www.inaturalist.org/projects/${PROJECT_ID}" target="_blank" rel="noopener">${icon("link")} プロジェクトに参加する</a></p></div>`;
  }
  function renderGo() {
    const saved = goList.filter(visibleName);
    const read = readNames().filter(visibleName);
    const body = `
      <h4>${icon("walk")} 見に行くリスト</h4>
      <button type="button" class="go-join trail-advice">${scenePrint("shiori")}<span><b>シオリさんに聞く</b>
        <small>記録のしかたと、外で探すこつ</small></span>${icon("back")}</button>
      ${saved.length ? `<p class="fb-help">学内で観察された場所や月を、次の散歩の手がかりに。今も同じ場所にいるとは限りません。</p><ul class="go-list go-saved">${saved.map(n => goCard(n, true)).join("")}</ul>`
        : `<p class="fb-empty">散歩日記や写真図鑑で気になる一枚を開き、「見に行くリストに入れる」を押してみよう。</p>`}
      <h4>${icon("book")} 豆知識のしおり</h4>
      ${read.length ? `<p class="fb-help">見つけたときや種のページで読んだ豆知識です。生き物クイズの「豆知識から」でも出ます。</p>
        <div class="tv-list">${read.map((n) => `<details class="tv-item"><summary>${esc(spName(n))}</summary>${triviaBlockHtml(n, { title: false })}</details>`).join("")}</div>`
        : `<p class="fb-empty">新しい生き物を見つけると、豆知識がここにたまります。</p>`}
      <h4>${icon("search")} よく見るけど、名前を知らない？</h4>
      <p class="fb-help">大学で記録がいちばん多い生き物です。毎日すれ違っているかもしれません。</p>
      <ul class="go-list">${commonNames().map((n) => goCard(n, false)).join("")}</ul>
      ${GO_MANNER}`;
    bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-go">${body}<p class="j-help"><kbd>Esc</kbd> 戻る　<kbd>K</kbd> 閉じる</p></div>`;
    wireBook();
    bookEl.querySelectorAll(".go-add, .go-del").forEach(button => button.onclick = () => {
      const name = button.dataset.n;
      const y = button.closest(".fb-page").scrollTop;
      if (!toggleGo(name)) return;
      renderGo();
      const page = bookEl.querySelector(".fb-page");
      page.scrollTop = y;
      page.querySelector(`[data-n="${CSS.escape(name)}"]`)?.focus({preventScroll:true});
    });
    bookEl.querySelector(".go-join").onclick = (e) => { e.stopPropagation(); changeBookSection("join"); };
  }
  function toggleBook() {
    if (!bookEl.hidden) return closeBook();
    const next=shouldShowCover() ? "cover" : resumeSection();
    if (!canOpenBook(next)) return;
    const resume=next===resumeBook?.bookSec && next!=="cover" && !resumeBook.notebook.route ? resumeBook : null;
    openBookAt(next,resume);
  }
  // 区切りを指定して開く（左下の iNaturalist のボタンなど）
  function openBookAt(sec,resume=null) {
    if (!canOpenBook(sec)) return;
    if (bookEl.hidden) {
      bookTrail.length=0;
      journalIndex = tocScroll = dayPage = weekPage = 0;
      weekTab="field";
      selectedMonth = currentMonth();
    }
    bookSec = sec;
    bookPage = null;
    if (bookEl.hidden) openBook(resume); else renderBook();
  }
  function canOpenBook(section,path=notebook.route) {
    if (!ui.walk || ui.walk.map || (section === "group" && path === "team/leave") ||
        ["board","shiori"].includes(currentDesk(section,path)?.[0])) return true;
    ui.showToast("近くの生き物の写真を一枚開くと、野帳と地図が使えるよ");
    return false;
  }
  function openBook(resume) {
    if (!el.hidden) close();
    bookPage = null;
    if (!journalEl.hidden) closeJournal(true);
    bookEl.hidden = false;
    if (resume) restorePage(resume);
    else renderBook();
    ui.openPanel();
    const menu = bookEl.querySelector(".fb-menu");
    const focus = menu?.getClientRects().length ? menu : bookEl.querySelector(".fb-open-cover,.fb-sec.on") || bookEl.querySelector(".fb-close");
    focus?.focus({preventScroll:true});
    if (!currentDesk()) playBookOpen();
  }
  // 野帳が開く動き（145）: 本の左端を背にして、表紙がめくれて開く。
  // 開き終わりで少しだけ行き過ぎてから戻り（なめらかに減速）、背の側の影が引いていく。
  function playBookOpen() {
    if (motionPreference.matches) return;
    bookEl.getAnimations().forEach((a) => a.cancel());
    const base = getComputedStyle(bookEl).transform; // 画面の中央に置くための位置（端末ごとに違う）
    const half = bookEl.offsetWidth / 2; // 左端を軸にして回す（中心から左端へずらして回し、戻す）
    const at = (t) => `${base === "none" ? "" : base} translateX(${-half}px) ${t} translateX(${half}px)`;
    bookEl.animate([
      { transform: at("perspective(1400px) rotateY(-80deg) scale(.94)"), opacity: 0, offset: 0 },
      { transform: at("perspective(1400px) rotateY(-80deg) scale(.94)"), opacity: 1, offset: 0.06, easing: "cubic-bezier(.35,.1,.25,1)" },
      { transform: at("perspective(1400px) rotateY(6deg) scale(1)"), opacity: 1, offset: 0.7, easing: "ease-in-out" },
      { transform: at("perspective(1400px) rotateY(-1.5deg) scale(1)"), opacity: 1, offset: 0.86, easing: "ease-out" },
      { transform: at("perspective(1400px) rotateY(0deg) scale(1)"), opacity: 1, offset: 1 },
    ], { duration: 390, easing: "linear" });
    const shade = Object.assign(document.createElement("div"), { className: "fb-open-shade" });
    bookEl.append(shade);
    shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: "ease-out", fill: "forwards" })
      .finished.then(() => shade.remove(), () => shade.remove());
  }
  function putBookAside() {
    const back=returnToBook();
    closeBook(true);
    return back;
  }
  function returnToBook() {
    const page=pageState(), trail=bookTrail.slice(), origin=bookOrigin;
    return () => {
      bookOrigin=origin;
      bookTrail.splice(0,bookTrail.length,...trail);
      openBook(page);
    };
  }
  function closeBook(keepFree = false) {
    if (bookEl.hidden) return;
    if (!currentDesk() && bookSec!=="cover" && !progressBeforePreview) {
      resumeBook = bookPage ? bookTrail.at(-1) : pageState();
    }
    bookOrigin=null;
    bookTrail.length=0;
    notebook.reset();
    bookEl.hidden = true;
    if (keepFree !== true) ui.closePanel();
  }
  // 日記と、絞り込みのたびに差し替わる図鑑の両方から同じ報告へ。
  bookEl.addEventListener("click", e => {
    const button = e.target.closest("[data-first-desk]");
    if (!button || bookEl.hidden) return;
    if (button.dataset.firstDesk === "journal") return openJournal();
    const back=returnToBook();
    closeBook(true);
    ui.openShiori(back);
  });
  // 画面の操作（歩く・見回す）に、野帳の中のクリックやスクロールが伝わらないようにする
  for (const t of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) bookEl.addEventListener(t, (e) => e.stopPropagation(), { passive: true });

  // ---- 今のをもう一度見せて（82）: グループタブから仲間に頼み、応じてもらうと、自分の画面にその記録が開く。
  // 見せてもらった種は、日本時間の1日に3種まで野帳に登録する（自分で探す楽しみを残すため）
  const SHOW_LIMIT = 3, SHOW_KEY = "showMeDay";
  const asking = new Map(); // 種の名前 → 待つのをやめるタイマー
  const askedAt = new Map(); // 種の名前 → 頼んだ時刻（返事を受け付けるのは2分まで）
  const jstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  function showCount() { try { const v = JSON.parse(localStorage.getItem(SHOW_KEY) || "{}"); return v.d === jstDay() ? v.c || 0 : 0; } catch { return 0; } }
  function addShowCount() { try { localStorage.setItem(SHOW_KEY, JSON.stringify({ d: jstDay(), c: showCount() + 1 })); } catch { /* 保存できなくても続ける */ } }
  function refreshGroupIfOpen() {
    // 旧来の写真一覧の更新で、別のページで書きかけた招待券などを消さない。
    if (!bookEl.hidden && bookSec === "group" && !notebook.groupExtra) renderGroupBook();
  }
  function askShow(name, to) {
    if (asking.has(name)) return;
    ui.sendTeam?.({ t: "sr", n: name, to });
    askedAt.set(name, Date.now());
    asking.set(name, setTimeout(() => { asking.delete(name); refreshGroupIfOpen(); }, 60000));
    ui.showToast(`${spName(name)}を見せてほしいと頼みました。返事を待っています`, 2500);
    refreshGroupIfOpen();
  }
  const showEl = document.createElement("div");
  showEl.id = "showme"; showEl.hidden = true; showEl.setAttribute("role", "dialog");
  document.body.append(showEl);
  for (const t of ["click", "pointerdown", "mousedown", "touchstart"]) showEl.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  // 頼まれた: 応じるか選ぶ窓
  const spName = (name) => speciesName(sampleOf(name), name);
  function askedToShow(name, fromName, reply, decline = () => {}) {
    showEl.innerHTML = `<p>${icon("photo")} ${esc(withSan(fromName))}が、<b>${esc(speciesName(sampleOf(name), name))}</b>を見せてほしいそうです</p>
      <div class="sm-buttons"><button type="button" class="sm-no">今はやめる</button><button type="button" class="sm-yes">見せる</button></div>`;
    showEl.hidden = false;
    const done = () => { showEl.hidden = true; clearTimeout(showEl._t); };
    showEl._decline?.(); // 前の頼みが開いたままなら、断ったことにする
    showEl._decline = () => { showEl._decline = null; decline(); };
    showEl.querySelector(".sm-yes").onclick = (e) => { e.stopPropagation(); showEl._decline = null; reply(); done(); ui.showToast(`${withSan(fromName)}に${spName(name)}を見せました`, 2200); };
    showEl.querySelector(".sm-no").onclick = (e) => { e.stopPropagation(); showEl._decline?.(); done(); };
    clearTimeout(showEl._t); showEl._t = setTimeout(() => { showEl._decline?.(); done(); }, 60000);
  }
  // 見せてもらった: 記録を開き、上限まで野帳に登録する
  function shownToMe(name, oid, fromName, preview = false) {
    clearTimeout(asking.get(name)); asking.delete(name); askedAt.delete(name); refreshGroupIfOpen();
    if (!recsByName.has(name) || avoid.has(groupOf(name))) return;
    const recs = recsByName.get(name);
    const o = recs.find((r) => r.id === oid) || recs.find((r) => r.photo) || recs[0];
    if (!o) return;
    closeBook();
    ui.showDetail(o);
    const sp = spName(name);
    if (preview) { ui.showToast(`（試し）${withSan(fromName)}が${sp}を見せてくれました。野帳への登録はしません（今日 ${showCount()}/${SHOW_LIMIT}種）`, 3500); return; }
    if (book[name]) { ui.showToast(`${withSan(fromName)}が${sp}を見せてくれました（野帳にはもう入っています）`, 3000); return; }
    if (showCount() >= SHOW_LIMIT) { ui.showToast(`${withSan(fromName)}が${sp}を見せてくれました。今日の登録は${SHOW_LIMIT}種まで。写真は見られます`, 3500); return; }
    book[name] = { t: Date.now(), npc: null, n: 0, by: fromName, shown: true };
    addShowCount(); persist();
    newInBook(name, book[name]);
    ui.showToast(`${withSan(fromName)}が${sp}を見せてくれました。野帳に登録しました（今日 ${showCount()}/${SHOW_LIMIT}種）`, 3500);
  }
  function markFound(n, q, o, inline) {
    st(n).found = true; if (o) st(n).fo = o.id; persist();
    const k = o ? addSpot(q.name, o) : 0;
    const where = k >= 2 ? `（${k}か所めで見つけた！）` : "";
    const quick = friendTier(n) >= QUICK_REPORT_TIER ? `となかよしだから、クエストの列の「その場で報告」から報告できるよ` : `に報告しよう（緑の光の柱と、画面の端の緑の矢印の先にいます）`;
    if (!inline) ui.showToast(`${q.name}を見つけた！${where}${callName(n)}${quick}`, 4500);
    else if (where) ui.showToast(`${q.name}${where}`, 2000);
    courseStep(q.name);
    askNoticeLater(n, q);
    renderLog();
  }
  function rebuild() {
    build();
    if (progressBeforePreview) {
      for (const n of npcs) {
        const state = st(n);
        state.done = [...new Set([...state.done, ...n.cands])];
        state.active = null;
        state.found = false;
      }
    }
    // 受けていたクエストが今の条件で出せなくなったら、受けていないことにする
    for (const n of npcs) {
      const s = st(n);
      if (s.active && !canResume(n,s,s.active)) {
        ui.showToast(`${s.active}は今の条件では記録がないので、クエストを止めておくね。条件を戻すと続けられるよ`, 3800);
        s.paused = s.active; s.active = null; s.found = false;
      } else if (!s.active && s.paused && canResume(n,s,s.paused) && activeTotal(save[season]) < MAX_ACTIVE) { // 会える人かどうかに関係なく、受けている数で上限を守る
        s.active = s.paused; delete s.paused; s.at = Date.now();
        ui.showToast(`止めていたクエスト（${s.active}）を、また探せるようになったよ`, 3200);
      }
    }
    // 上限を超えて受けていたら（前の版の不具合などで）、見つけ済みと新しいものを残し、残りは止めておく
    const over = limitActive(save[season], MAX_ACTIVE);
    if (over.length) ui.showToast(`受けられるクエストは ${MAX_ACTIVE} つまでなので、${over.length} 件を止めておくね。報告して空きができたら、次に遊ぶときにまた続けられるよ`, 4200);
    persist();
    if (talking) close();
    renderLog();
    if (!journalEl.hidden) renderJournal();
  }

  document.addEventListener("languagechange", () => {
    for (const n of npcs) {
      const next = labelSprite(npcDisplayName(n.def), n.labelColor);
      n.label.material.map.dispose();
      n.label.material.map = next.material.map;
      n.label.scale.copy(next.scale);
      next.material.dispose();
    }
    renderLog();
    if (!journalEl.hidden) renderJournal();
    if (!bookEl.hidden) renderBook();
  });

  const notebook=createNotebook({
    canOpen:canOpenBook,keepBingoPhoto,
    goBack(path) {
      const way=inPageBack({previous:bookTrail.at(-1),origin:!!bookOrigin,target:path});
      if (way==="origin") returnOrigin();
      else if (way==="history") goBackInBook();
      return way!=="target";
    },
    beforeRoute(path,v) {
      const prev=notebook.snapshot();
      if (path!==prev.route || v!==prev.value) rememberPage();
    },
    el:bookEl,ui,obs,dev,book:()=>book,section:()=>bookSec,open:openBookAt,close:closeBook,putBookAside,refresh:renderBook,addGo,
    coverName:()=>cover.species,
    canRegister:o=>groupOfName.has(o.name),
    requests:name=>npcs.filter(n=>unlocked(n) && (met.has(n.def.id) || !secret(n)) && current(n)?.name===name)
      .map(n=>({id:n.def.id,who:callName(n),state:state(n),where:n.where,distance:obsDist(level(n),diffFor(n))})),
    requestText,
    giver:id=>{const n=npcs.find(n=>n.def.id===id && unlocked(n));return n?{x:n.mesh.position.x,z:n.mesh.position.z}:null;},
    seasonReport(o) {
      if (!o || progressBeforePreview || ui.walk?.event || !groupOfName.has(o.name) || !visibleName(o.name)) return false;
      const old=book[o.name],first=!old||!!old.shown;
      if (first) book[o.name]={t:Date.now(),npc:"shiori",n:1,o:o.id};
      else { old.n=(old.n||0)+1;old.o=o.id; }
      if(first) newInBook(o.name,book[o.name],ui.place(o.x,o.z).near);
      else persist();
      notebook.report(o);
      ui.teamReported?.(o.name);
      return true;
    },
    saveCover(o) {
      if (progressBeforePreview) { ui.showToast("見本では表紙を保存しません。");return false; }
      const next={...cover,species:o.name,photo:o.photo,x:50,y:50,zoom:100};
      try {localStorage.setItem(coverKey,JSON.stringify(next));cover=next;return true;}
      catch {ui.showToast("表紙を保存できませんでした。");return false;}
    },
    offerings:()=>npcs.filter(n=>unlocked(n) && state(n)==="none" && (met.has(n.def.id) || !secret(n)))
      .map(n=>({id:n.def.id,o:current(n)?.sample,who:callName(n),where:n.where,x:n.mesh.position.x,z:n.mesh.position.z}))
      .filter(r=>r.o && visibleName(r.o.name)),
    allowed:o=>!avoid.has(o.group), available:o=>inSeason(o,season),
    preview:()=>!!progressBeforePreview, wanted:()=>npcs.filter(n=>state(n)==="active").map(n=>current(n).name),
  });
  return {
    notebook,
    // 見に行くリスト（98・129）: 名札から入れる
    addToGoList(name, quiet = false) { return addGo(name, quiet); },
    birchStory() {
      const mode = birchAccess(speciesCount(), ui.walk?.event, dev, progressBeforePreview);
      if (!mode || getLanguage() !== "ja") return null;
      return {notebook:mode === "save" ? birch : trialBirch, preview:mode === "preview", records:storyRecords};
    },
    onGoList: name => goList.includes(name),
    // 今のをもう一度見せて: sr（見せて）・sa（どうぞ）を受け取る
    onShowMe(m, fromName) {
      if (ui.walk?.event) return;
      if (m.t === "sr" && typeof m.n === "string") askedToShow(m.n, fromName,
        () => ui.sendTeam?.({ t: "sa", n: m.n, o: book[m.n]?.o ?? recsByName.get(m.n)?.find((r) => r.photo)?.id ?? null, to: m.id }),
        () => ui.sendTeam?.({ t: "sa", n: m.n, no: 1, to: m.id }));
      else if (m.t === "sa" && typeof m.n === "string") {
        // 自分が頼んだ種の返事だけ受け付ける（頼んでから2分まで）
        if (!(Date.now() - (askedAt.get(m.n) ?? -Infinity) < 120000)) return;
        if (m.no) { clearTimeout(asking.get(m.n)); asking.delete(m.n); askedAt.delete(m.n); refreshGroupIfOpen(); ui.showToast(`${withSan(fromName)}は、今は見せられないそうです`, 2400); return; }
        shownToMe(m.n, m.o, fromName);
      }
    },
    // 開発者用: 頼まれた窓を出し、「見せる」で自分に見せる（まだ野帳にない種を使う）
    devShowMe() {
      if (!dev) return;
      const name = [...recsByName.keys()].find((n) => !book[n] && !avoid.has(groupOf(n)) && recsByName.get(n).some((r) => r.photo));
      if (name) askedToShow(name, "開発者", () => shownToMe(name, null, "開発者", true)); // 試しなので、本物の野帳と1日の数は変えない
      return showCount();
    },
    setDevProgressPreview(enabled) {
      if (!dev || enabled === Boolean(progressBeforePreview)) return;
      notebook.preview(enabled);
      if (enabled) {
        progressBeforePreview = { book, save, met, gifts, bingo, growth, useGrowth };
        const now = Date.now();
        book = { ...structuredClone(book) };
        for (const name of groupOfName.keys()) book[name] ||= { t: now, npc: "", n: 1 };
        growth = createGrowth(groupOf, Object.keys(book));
        save = structuredClone(save);
        met = new Set(npcs.map((n) => n.def.id));
        gifts = structuredClone(gifts);
        for (const n of npcs.filter((npc) => !npc.def.game)) {
          for (let k = 1; k < FRIEND_TIERS.length; k++) giveGift(n, k);
        }
        bingo = { ...bingo, done: Object.fromEntries(bingo.cells.map((id) =>
          [id, bingo.done[id] || { name: "開発者用プレビュー", t: now }])) };
      } else {
        ({ book, save, met, gifts, bingo, growth, useGrowth } = progressBeforePreview);
        progressBeforePreview = null;
      }
      rebuild();
      if (!bookEl.hidden) renderBook();
      if (!journalEl.hidden) renderJournal();
    },
    setSeason(s) { season = s; rebuild(); },
    refreshGroupBook:refreshGroupIfOpen,
    setAvoid(groups) { avoid = new Set(groups); rebuild(); },
    get walkEffects() { return useGrowth ? growth.state.effects : BASE; },
    get walkMobility() { return walkMobility(growth.state, useGrowth, dev); },
    // 進み具合（すべての季節の、見つけた生き物・受けているクエスト）を消す
    reset() {
      save = {}; book = {}; storyProgress.reset(); birch.reset(); trialBirch?.reset();
      growth = createGrowth(groupOf); persist();
      for (const n of npcs) n.greeted = false;
      rebuild();
    },
    nearby(px, pz) {
      let best = null, bd = TALK_DIST;
      const returning = ui.returningToShiori?.();
      for (const n of npcs) {
        if (!unlocked(n)) continue;
        const d = Math.hypot(n.mesh.position.x - px, n.mesh.position.z - pz);
        // 最初の報告だけ、並木の入口に戻った位置（先輩から約5m）から呼びかけられる。
        if (returning && n.def.game === "guide" && d <= 6) { best = n; break; }
        if (d < bd) { bd = d; best = n; }
      }
      return best && { x: best.mesh.position.x, z: best.mesh.position.z, name: npcDisplayName(best.def), call: getLanguage() === "ja" ? best.def.call : undefined, talk: () => visit(best) };
    },
    get open() { return !el.hidden || !journalEl.hidden || !bookEl.hidden; },
    get bookOpen() { return !bookEl.hidden; },
    // クエストの難しさ（設定画面から）
    get difficulty() { return diffMode; },
    get difficultyNow() { return DIFF_NAMES[diff()]; },
    setDifficulty(v) { diffMode = v; try { localStorage.setItem(DIFF_KEY, v); } catch { /* 保存できなくても続ける */ } renderLog(); },
    // 難しさ「かんたん」で光らせる目印（受けていて、まだ見つけていないクエストの記録）
    glowTargets() {
      const out = [];
      for (const n of npcs) if (unlocked(n) && state(n) === "active" && diffFor(n) === "easy") for (const o of current(n).records) { out.push(o); if (out.length >= 40) return out; }
      return out;
    },
    // ---- 開発者用: 条件を満たさなくても見られるように ----
    // 親しさの段階: [段階の番号, 名前] の一覧と、NPC の一覧（クエストをくれる人だけ）
    devFriendTiers: FRIEND_TIERS.map(([, name], i) => [i, name]).slice(1),
    devNpcs: () => npcs.filter((n) => !n.def.game).map((n) => [n.def.id, n.def.name]),
    // 確認用: 協力クエストを始める（グループにいなくても）
    devCoop() { startCoop(); return coop; },
    // 確認用: 次に話しかけたとき、思い出すクイズを出す
    devRecall(id) { forceRecall = id; const n = npcs.find((x) => x.def.id === id); if (n) open(n); },
    // 確認用: その人のクエストを、min 分前に引き受けたことにする
    devAccept(id, min = 0) {
      const n = npcs.find((x) => x.def.id === id), q = n && current(n);
      if (!q) return null;
      const s = st(n); s.active = q.name; s.found = false; s.at = Date.now() - min * 60000; delete s.eased; persist(); renderLog();
      return q.name;
    },
    // 開発者用: 引き受けて見つけた状態にして、報告の窓を開く（達成のときの見た目を確かめる）
    devComplete(id) {
      if (!dev) return null;
      const n = npcs.find((x) => !id ? !x.def.game && unlocked(x) && current(x) : x.def.id === id), q = n && current(n);
      if (!q) return null;
      const s = st(n); s.active = q.name; s.found = true; persist(); talking = n; open(n);
      return q.name;
    },
    // その NPC と、その段階になったときの窓を見る（おみやげももらう）
    devFriendUp(id, k) {
      const n = npcs.find((x) => x.def.id === id);
      if (!n) return;
      talking = n;
      showWindow(n, `<p class="q-dev">開発者用の見本です（実際には、この人に報告したときに出ます）</p>${friendUpHtml(n, k, giveGift(n, k))}`, [["閉じる", close]]);
    },
    // すべての NPC から、すべての段階のおみやげをもらう
    devGiftAll() { let c = 0; for (const n of npcs) if (!n.def.game) for (let k = 1; k < FRIEND_TIERS.length; k++) { const before = gifts.length; giveGift(n, k); c += gifts.length - before; } return c; },
    // 観察者カード用。登録済みの写真と公開を選んだ集計だけを取り出す。
    observerBadges: () => TRACKS.map(({id,icon,name})=>({id,icon,name})),
    get revision(){return bookRevision;},
    observerPhotos: () => Object.keys(book).filter(visibleName).sort((a,b)=>book[b].t-book[a].t)
      .flatMap(name=>publicRecords(name).filter(o=>o.photo)),
    firstPageTime: () => Object.values(book).reduce((min,b)=>b?.t>0 && b.t<min?b.t:min,Infinity),
    chosenCoverId: () => cover.species && visibleName(cover.species) ? publicRecords(cover.species)[0]?.id : undefined,
    prepareCover: () => shouldShowCover() ? warmPhoto(coverRecord()?.photo, "medium", true) : null,
    // 名札の「まだ野帳にない」印と、野帳ボタンの数字に使う
    inBook: (name) => Boolean(book[name]),
    requestsFor, requestText, remember:meetings.remember,
    met: name => meetings.seen.has(name),
    bookCount: () => speciesCount(),
    // ---- シオリさんの役割とお願いに使う ----
    // かなえた頼みごとの数（すべての季節・すべての人）
    doneTotal: () => Object.values(save).reduce((a, bySeason) => a + Object.values(bySeason || {}).reduce((b, x) => b + (x?.done?.length || 0), 0), 0),
    // 話したことのある人と、仲良しの段階。tier は FRIEND_TIERS の番号（1 顔見知り・2 なかよし・3 親友）
    friends: () => npcs.filter((n) => !n.def.game && met.has(n.def.id)).map((n) => ({ id: n.def.id, call: callName(n), count: friendCount(n), tier: friendTier(n), where: n.where })),
    friendNeed: (tier) => FRIEND_TIERS[tier]?.[0] ?? Infinity,
    friendOf: (id) => { const n = npcs.find((x) => x.def.id === id); return n ? { call: callName(n), count: friendCount(n), tier: friendTier(n), where: n.where } : null; },
    practiceJob(id) {
      const eligible = npcs.filter(n => !n.def.game && unlocked(n));
      const selected = eligible.find(n => n.def.id===id);
      const active = eligible.find(n => st(n).active && current(n)?.name===st(n).active);
      let n = selected && (st(selected).active || !active) && current(selected) ? selected : active;
      if (!n) {
        const nearest = this.nearestNpc(true);
        n = eligible.find(item => item.def.id===nearest?.id);
      }
      if (!n) return null;
      const q = current(n), name = q?.name;
      return {id:n.def.id, name, photo:q?.sample.photo, call:callName(n), accepted:!!name && st(n).active===name,
        found:state(n)==="found", x:n.mesh.position.x, z:n.mesh.position.z};
    },
    nearestNpc: (available = false) => {
      const p = ui.playerXZ?.();
      const list = npcs.filter(n => !n.def.game && unlocked(n) && (!available || current(n)));
      if (!p || !list.length) return null;
      const distance = n => Math.hypot(n.mesh.position.x - p.x, n.mesh.position.z - p.z);
      // 最初に引き受けた相手を、道の途中でも案内する。
      const n = (available && list.find(n => st(n).active)) || list.sort((a,b) => distance(a) - distance(b))[0];
      return { id:n.def.id, name:npcDisplayName(n.def), call:callName(n), count:friendCount(n), tier:friendTier(n), where:n.where };
    },
    calendarHtml: (shift) => calendarHtml(shift),
    // 野帳に自分で書いた種（もらった写真は除く）。思い出す一問に使う
    seenNames: () => Object.entries(book).filter(([, b]) => b && !b.shown).map(([k]) => k),
    // 今日のおすすめ: 季節のお題があればそれ、なければ今の季節に記録の多い、まだ野帳にない種
    todayPick() {
      const ev = npcs.find((n) => n.eventSp && !book[n.eventSp] && unlocked(n));
      if (ev) return { name: ev.eventSp, rec: all.get(ev.eventSp)?.[0] || null, event: true };
      const best = [...all.entries()].filter(([k]) => !book[k] && JP.test(k) && !NOT_SPECIES.test(k))
        .sort((a, b) => b[1].length - a[1].length || nameHash(a[0]) - nameHash(b[0]))[0];
      return best ? { name: best[0], rec: best[1][0], event: false } : null;
    },
    // 次に何をすればいい？: 今の進み具合から、次の一歩を1つだけ
    nextStep() {
      const ready = npcs.filter((n) => unlocked(n) && !n.def.game);
      const found = ready.find((n) => state(n) === "found");
      if (found) return `見つけた生き物を、${callName(found)}に報告しに行こう。地図の緑の輪が目印だよ。`;
      if (activeCount() === 0) {
        const n = ready.find((x) => state(x) === "none");
        if (n) return `頭に「！」が出ている人に話しかけて、クエストを受けてみよう。近くだと、${callName(n)}が「${n.where}」のそばにいるよ。`;
      }
      if (activeCount() > 0) return "受けているクエストの生き物を探そう。左上の「クエスト」に、記録された場所と時期のヒントがあるよ。";
      if (speciesCount() < 10) return "まわりの名札を見て、野帳に10種類書きこんでみよう。";
      return "野帳の「ランク」で、もう少しで上がりそうなバッジを探してみよう。";
    },
    recordWithShiori(o, place) {
      const name = o.name;
      if (ui.walk?.event || !groupOfName.has(name) || book[name]) return false;
      book[name] = { t: Date.now(), npc: "shiori", n: 1, o: o.id };
      addSpot(name, o);
      return { gain: newInBook(name, book[name], place) };
    },
    canKeepHunt: name => groupOfName.has(name),
    recordHunt(name, place) {
      if ((ui.walk && ui.walk.access("hunt") !== "full") || !groupOfName.has(name) || book[name]) return false;
      book[name] = { t: Date.now(), npc: null, n: 0, hunt: true };
      newInBook(name, book[name], place);
      if (!bookEl.hidden) renderBook();
      return true;
    },
    // 季節に合わせて、人の服装を変える
    setWear(season) {
      if (!seasonalStyle) return;
      npcs.forEach((n, i) => {
        if (n.def.uniform) return; // 制服のまま（白衣の先生など、決まった服の人）
        const style = outfitFor(n.def, season);
        if (style === n.style) return;
        n.style = style;
        const swap = (old) => {
          const p = makePerson(style);
          p.position.copy(old.position); p.rotation.copy(old.rotation); p.visible = old.visible;
          for (const c of [...old.children]) if (c.isSprite || c === n.marks.beam) p.add(c);
          if (old.parent === scene) { scene.remove(old); scene.add(p); }
          disposeModel(old);
          p.traverse((o) => { o.userData.npcIndex = i; });
          return p;
        };
        if (n.isDog) { if (n.buddy) n.buddy = swap(n.buddy); }
        else n.mesh = swap(n.mesh);
      });
    },
    // グループの人が、自分の探している生き物を見つけた（受けた本人がそこへ行って観察すると完了）
    teamFound(name, x, z, by) {
      const n = npcs.find((n) => unlocked(n) && state(n) === "active" && current(n).name === name);
      if (!n) return;
      teamSpots.set(name, { x, z, by, t: Date.now() });
      ui.showToast(`${withSan(by)}が${name}を見つけてくれた！地図の黄色い小さな円の場所へ行って、近くで観察しよう`, 4500);
      renderLog();
      if (!journalEl.hidden) renderJournal();
    },
    get offeringQuest() { return !el.hidden && offeringQuest; },
    // 画面で人をクリック・タップしたとき（ray: 画面の点からの光線）。人に当たったら話しかける。当たらなければ false
    pick(ray, px, pz) {
      const meshes = npcs.filter(n => n.mesh.parent === scene && unlocked(n)).flatMap((n) => (n.buddy ? [n.mesh, n.buddy] : [n.mesh]));
      const hit = ray.intersectObjects(meshes, true).find((h) => h.object.userData.npcIndex !== undefined);
      if (!hit) return false;
      const n = npcs[hit.object.userData.npcIndex];
      const d = Math.hypot(n.mesh.position.x - px, n.mesh.position.z - pz);
      if (d <= CLICK_TALK_DIST) visit(n);
      else ui.showToast(`${callName(n)}に話しかけるには、もう少し近づこう（あと${Math.ceil(d - CLICK_TALK_DIST)}m）`, 2200);
      return true;
    },
    // 会話の窓・確認画面が開いているときのキー。処理したら true
    key(e) {
      if (!bookEl.hidden) {
        const typing = document.activeElement?.matches("input,textarea,select");
        if (e.code === "Escape" && bookEl.classList.contains("toc-open")) { setToc(false); e.preventDefault(); }
        else if (e.code === "Escape") { if (!e.repeat) goBackInBook(); e.preventDefault(); }
        else if (e.code === "KeyK" && !typing) { closeBook(); e.preventDefault(); }
        return true;
      }
      if (!journalEl.hidden) {
        if (e.code === "Enter" && journalEl.contains(e.target) && e.target.matches("button, summary, a")) return true;
        if (e.code === "Escape") { if (!e.repeat) journalBack(); e.preventDefault(); }
        else if (e.code === "KeyJ" || e.code === "Enter") { closeJournal(); e.preventDefault(); }
        return true;
      }
      if (el.hidden) {
        if (e.code === "KeyJ" && !e.repeat) { openJournal(); return true; }
        if (e.code === "KeyK" && !e.repeat) { toggleBook(); return true; }
        return false;
      }
      if (el.classList.contains("closing")) return true;
      if (e.code === "Tab" && el.classList.contains("npc-talk")) {
        conversation.stepFocus(e.shiftKey);
      } else if (e.code === "Enter") {
        if (el.contains(document.activeElement) && document.activeElement.matches("button, summary, a")) {
          if (e.repeat) e.preventDefault();
          return true;
        }
        if (!e.repeat) el.querySelector(".q-buttons button")?.click();
      }
      else if (e.code === "Escape") { if (!e.repeat) previousTalk(); }
      else return true;
      e.preventDefault();
      return true;
    },
    close() { close(); closeJournal(); closeBook(); },
    toggleJournal,
    toggleBook, openBookAt, from,
    findabilityOf: (name) => findability.get(name) || null,
    firstOfYear: () => firstOfYear().map((o) => spName(o.name)),
    activeCount: () => activeCount(),
    activeList: () => npcs.filter((n) => unlocked(n) && state(n) === "active").map((n) => ({ n: current(n).name, r: n.def.name })),
    // 野帳のバッジの段階（着替えで、着られる服を決めるのに使う）
    // 着替えの衣装の鍵は、今までの5段階（ブロンズ〜ダイヤ）で決まっているので、その段階を返す
    badgeLevels: () => Object.fromEntries(Object.entries(badgeLevels()).map(([k, v]) => [k, v.old])),
    // 開発者用: すべてのバッジの段階と、届くのに必要な数（マスターは 3 まで）
    devBadgeTable: () => {
      const t = tally(), lv = badgeLevels();
      return TRACKS.map((tr, index) => {
        const total = tr.total(t), st = stepsFor(tr.steps, total), m = Math.max(1, Math.ceil(total * 0.05));
        const cells = st.map((n, i) => [tierLabel(i + 1, st), n]);
        if (st.length && st.at(-1) < total) for (let k = 1; k <= 3; k++) { const n = Math.min(total, st.at(-1) + k * m); cells.push([`マスター ${k}`, n]); if (n >= total) break; }
        const current = lv[tr.id];
        return `<details class="dev-badges"${index === 0 ? " open" : ""}>
          <summary>${esc(tr.name)}<small>${esc(current.label)} · ${current.count} / ${total}</small></summary>
          <dl>${cells.map(([label, n]) => `<div><dt>${esc(label)}</dt><dd>${n}</dd></div>`).join("")}</dl>
        </details>`;
      }).join("");
    },
    badgeName: (track, level) => `${TRACKS.find((t) => t.id === track)?.name || track}の${["ブロンズ", "シルバー", "ゴールド", "プラチナ 3", "ダイヤ 3"][level - 1] || ""}`,
    bookNames: () => Object.keys(book),
    npcPosById: (id) => {
      const n = npcs.find((x) => x.def.id === id);
      return n ? { x: n.mesh.position.x, z: n.mesh.position.z, name: npcDisplayName(n.def), where: n.where } : null;
    },
    bingoSummary: () => notebook.bingoSummary(),
    walkSummary: () => ({
      rank: rankOf(badgeLevels()).name,
      found: Object.keys(book).length,
      total: collection().total,
      recent: Object.entries(book).sort((a, b) => (b[1].t || 0) - (a[1].t || 0)).slice(0, 8).map(([name]) => ({
        name, group: ui.groupName?.({ group: groupOf(name) }) || "",
      })),
    }),
    // 記録の詳細を開いたとき。対象の生き物を近くで観察していれば「見つけた」、遠ければ近づくよう知らせる
    onCoop(m, fromName) {
      if (m.t === "cs") { coop = { k: m.k, ns: m.ns, found: {}, by: fromName }; ui.showToast(`${withSan(fromName)}が協力クエストを始めたよ：${m.ns.join("・")}。だれかが見つければOK（クエストの一覧で確認）`, 4500); renderLog(); if (!journalEl.hidden) renderJournal(); }
      else if (m.t === "cf" && coop && coop.k === m.k) coopFound(m.n, fromName);
    },
    onDetail(o, px, pz, inline = false) {
      let foundNow = false;
      if (coop && coop.ns.includes(o.name) && !coop.found[o.name] && Math.hypot(o.x - px, o.z - pz) <= obsDist(0)) {
        ui.sendTeam?.({ t: "cf", k: coop.k, n: o.name });
        coopFound(o.name, "あなた");
      }
      if (inline && Math.hypot(o.x - px, o.z - pz) <= 35) notebook.observe(o);
      // 仲間が探している生き物を、近くで観察した → 見つけた場所をグループに知らせる（自分のクエストの進み具合にはならない）
      const mine = new Set(npcs.filter((n) => unlocked(n) && state(n) === "active").map((n) => current(n).name));
      const team = (ui.teamQuests?.() || []).filter((t) => t.list.some((q) => q.n === o.name));
      if (team.length && !mine.has(o.name) && Math.hypot(o.x - px, o.z - pz) <= 8) {
        const key = `${o.name}@${Math.round(o.x)},${Math.round(o.z)}`;
        if (!helped.has(key)) {
          helped.add(key);
          ui.sendFound?.(o.name, o.x, o.z);
          ui.showToast(`${team.map((t) => withSan(t.name)).join("・")}が探している${o.name}を見つけた！場所を知らせました`, 3500);
        }
      }
      for (const n of npcs) {
        const q = current(n);
        if (!q || state(n) !== "active" || o.name !== q.name) continue;
        const d = Math.hypot(o.x - px, o.z - pz), od = obsDist(level(n), diffFor(n));
        if (d <= od) { markFound(n, q, o, inline); foundNow = true; }
        else ui.showToast(`${q.name}だ！もっと近くで観察しよう（あと${Math.ceil(d - od)}m）`, 2500);
      }
      return {found:foundNow};
    },
    targets() {
      // 自動で簡単になったら、一度だけ知らせる
      for (const n of npcs) {
        if (!unlocked(n) || state(n) !== "active") continue;
        const k = easeSteps(n), s = st(n);
        if (k > (s.eased || 0) && DIFF_ORDER.indexOf(diffFor(n)) < DIFF_ORDER.indexOf(diff())) { // 実際に難しさが下がったときだけ
          s.eased = k; persist();
          ui.showToast(`${current(n).name}がなかなか見つからないので、ヒントを増やしたよ（難しさ「${DIFF_NAMES[diffFor(n)]}」）`, 4000);
          renderLog();
        }
      }
      // 仲間が見つけた場所は30分で消す（動く生き物の古い場所に向かわないように）
      for (const [name, sp] of teamSpots) if (Date.now() - (sp.t || 0) > TEAM_SPOT_MS) teamSpots.delete(name);
      // グループの人が地図のヒントを使ったら、一度だけ知らせる
      for (const tm of ui.teamQuests?.() || []) for (const tq of tm.list) {
        const key = `${tm.id}:${tq.n}`;
        if (tq.h && !teamHintSeen.has(key)) { teamHintSeen.add(key); ui.showToast(`${withSan(tm.name)}が「${tq.n}」の地図のヒントを使ったよ。黄色い円が地図に出ています`, 3500); }
      }
      const hintAreas = npcs.filter((n) => unlocked(n) && state(n) === "active" && (st(n).hint || diffFor(n) === "easy")).map(hintArea);
      // グループの人が見つけた場所（自分がまだ見つけていないクエストだけ）
      const spots = npcs.filter((n) => unlocked(n) && state(n) === "active" && teamSpots.has(current(n).name)).map((n) => ({ ...teamSpots.get(current(n).name), r: 10 }));
      // グループの人が地図のヒントを使ったクエストも、同じ円を出す
      const teamAreas = (ui.teamQuests?.() || []).flatMap((t) => t.list.filter((tq) => tq.h).map((tq) => [quest(tq.n), tq.lv || 0]))
        .filter(([q]) => q).map(([q, lv]) => ({ x: q.cx, z: q.cz, r: hintRadius(lv) }));
      const courseArea = course && course.stops[course.i] ? [{ x: course.stops[course.i].x, z: course.stops[course.i].z, r: 12 }] : [];
      const coopAreas = coop ? coop.ns.filter((k) => !coop.found[k]).map(quest).filter(Boolean).map((q) => ({ x: q.cx, z: q.cz, r: hintRadius(2) })) : [];
      return [...hintAreas, ...spots, ...teamAreas, ...courseArea, ...coopAreas];
    },
    // 見つけたあと、報告しに行く人（画面の端の緑の矢印・地図の緑の輪）
    reportTargets() {
      return npcs.filter((n) => unlocked(n) && state(n) === "found").map((n) => ({ x: n.mesh.position.x, z: n.mesh.position.z, name: callName(n) }));
    },
    gameDesks:()=>npcs.filter(n=>n.def.game==="tag"||n.def.id==="taikai").map(n=>[n.mesh.position.x,n.mesh.position.z]),
    npcPositions() {
      return npcs.filter(unlocked).map((n) => {
        const s = state(n);
        const gkind = n.def.game === "quiz" ? "quiz" : n.def.game === "guide" ? "guide" : n.def.game ? "game" : "";
        const gname = gkind === "quiz" ? `${npcDisplayName(n.def)}（生き物クイズ）`
          : gkind === "guide" ? `${npcDisplayName(n.def)}（案内役）`
          : n.def.game === "tag" ? `${npcDisplayName(n.def)}（生き物収集鬼ごっこ）`
          : gkind === "game" ? `${npcDisplayName(n.def)}（生き物争奪戦）` : npcDisplayName(n.def);
        return [n.mesh.position.x, n.mesh.position.z, n.def.game ? "" : s === "found" ? "?" : s === "none" ? "!" : "", met.has(n.def.id) || n.def.game ? gname : "", gkind, n.def.game === "tag" ? "鬼ごっこ" : "争奪戦"];
      });
    },
    // 毎フレーム: 近くに来た人の方を向き、頭の上の印を出す。記録の場所に近づいたら「見つけた」
    get fewTabs() { return fewTabs; },
    setFewTabs(v) { fewTabs = !!v; try { localStorage.setItem("fewTabs", v ? "1" : "0"); } catch { /* 無視 */ } if (!bookEl.hidden) renderBook(); },
    get beep() { return beepOn; },
    setBeep(v) { beepOn = !!v; try { localStorage.setItem(BEEP_KEY, v ? "1" : "0"); } catch { /* 保存できなくても続ける */ } },
    update(dt, px, pz, t, frustum, shadowCenter, shadowRadius = 0) {
      hintTick(px, pz, t);
      for (const n of npcs) {
        const shown = unlocked(n);
        const s = shown && state(n);
        personBounds.center.copy(n.mesh.position);
        // 報告先の光の柱は遠くからでも見える。
        const draw = shown && (!frustum || s === "found" || talking === n || frustum.intersectsSphere(personBounds)
          || (shadowRadius > 0 && personBounds.center.distanceToSquared(shadowCenter) < shadowRadius * shadowRadius));
        drawPerson(n.mesh, draw);
        if (n.buddy) drawPerson(n.buddy, draw);
        n.mesh.visible = shown;
        if (n.buddy) n.buddy.visible = shown;
        if (!shown) continue;
        const q = current(n);
        let dx = px - n.mesh.position.x, dz = pz - n.mesh.position.z, d = Math.hypot(dx, dz);
        // 散歩: 道のりを行ったり来たりする。近くに人がいるときや話しているときは立ち止まる
        let mv = 0;
        if (n.path && d >= 9 && talking !== n && Math.abs(dx) < 300 && Math.abs(dz) < 300) {
          const [tx, tz] = n.path[n.leg], ex = tx - n.mesh.position.x, ez = tz - n.mesh.position.z, e = Math.hypot(ex, ez);
          if (n.pause > 0) n.pause -= dt;
          else if (e < 0.3) { n.leg ^= 1; n.pause = 2 + Math.random() * 4; }
          else {
            mv = Math.min(e, (n.isDog ? 1.2 : 1.0) * dt);
            n.mesh.position.x += (ex / e) * mv; n.mesh.position.z += (ez / e) * mv;
            n.mesh.position.y = heightAt(n.mesh.position.x, n.mesh.position.z);
            n.yaw = Math.atan2(-ex, -ez);
            dx = px - n.mesh.position.x; dz = pz - n.mesh.position.z; d = Math.hypot(dx, dz);
          }
        }
        const want = d < 9 ? Math.atan2(-dx, -dz) : n.yaw;
        let dy = want - n.mesh.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        n.mesh.rotation.y += dy * Math.min(1, dt * 4);
        if (d < 8 && !n.greeted && q && s !== "active") {
          n.greeted = true;
          if (!n.isDog && !motionPreference.matches) n.greetAt = t;
          ui.showBubble(n.mesh, n.isDog ? "ワン！" : s === "found" ? "見つかった？" : friendTier(n) >= 2 ? "あ、また来てくれたね！" : "おーい！");
        }
        if (d > 14) n.greeted = false;
        // シオリさん: 報告できるお願いがあれば「？」、まだ聞いていないお願いがあれば「！」（shiori.js が決める）
        const mark = n.def.game === "guide" ? ui.guideMark?.() || null : s === "found" ? "?" : s === "none" ? "!" : null;
        n.marks.beam.visible = s === "found";
        if (s === "found") n.marks.beam.material.opacity = 0.35 + Math.sin(t * 4) * 0.15;
        for (const [k, m] of Object.entries(n.marks)) {
          if (k === "beam") continue;
          m.visible = (k === "g" && !(n.def.game === "guide" && mark)) || (k === mark && talking !== n);
          m.position.y = n.markY + Math.sin(t * 3) * 0.08;
        }
        n.phase += mv * (n.isDog ? 9 : 2.2);
        // 画面の外でも移動と近くの依頼は続ける。手足や表情だけを休ませる。
        if (draw) {
          const toPlayer = Math.atan2(-dx, -dz);
          let relYaw = toPlayer - n.mesh.rotation.y;
          relYaw = Math.atan2(Math.sin(relYaw), Math.cos(relYaw));
          const lookExtra = d < 15 ? { lookYaw: relYaw } : null;
          if (n.isDog) n.mesh.userData.animate(n.phase, mv > 0 ? 0.45 : 0, t);
          else {
            n.mesh.userData.animate(n.phase, mv > 0 ? 0.26 : 0, 0, lookExtra);
            if (n.greetAt != null) {
              if (t-n.greetAt > 1.6 || mv || talking === n) n.greetAt = null;
              else greet(n.mesh.userData.rig, t-n.greetAt, n.style === "shiori");
            }
          }
        }
        // 連れ（犬・飼い主）: 横に少しずれて、なめらかについて歩く
        if (n.buddy) {
          const b = n.buddy, yaw = n.mesh.rotation.y;
          const gx = n.mesh.position.x - Math.sin(yaw) * -0.4 + Math.cos(yaw) * 1.1, gz = n.mesh.position.z - Math.cos(yaw) * -0.4 - Math.sin(yaw) * 1.1;
          const bx = gx - b.position.x, bz = gz - b.position.z, bd = Math.hypot(bx, bz);
          let bm = 0;
          if (bd > 0.05) {
            bm = Math.min(bd, Math.min(3, bd * 2) * dt);
            b.position.x += (bx / bd) * bm; b.position.z += (bz / bd) * bm;
            let a = Math.atan2(-bx, -bz) - b.rotation.y;
            if (bm > 0.003) b.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 5);
          } else {
            let a = yaw - b.rotation.y;
            b.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 2);
          }
          b.position.y = heightAt(b.position.x, b.position.z);
          n.bphase += bm * (n.isDog ? 2.2 : 9);
          if (draw && n.isDog) {
            let bRel = Math.atan2(-(px - b.position.x), -(pz - b.position.z)) - b.rotation.y;
            bRel = Math.atan2(Math.sin(bRel), Math.cos(bRel));
            b.userData.animate(n.bphase, bm > 0.003 ? 0.26 : 0, 0, d < 15 ? { lookYaw: bRel } : null);
          }
          else if (draw) b.userData.animate(n.bphase, bm > 0.003 ? 0.45 : 0, t);
        }
        // 記録の近くに来たら、いるかもしれないことだけ知らせる（通り過ぎるだけでは見つけたことにしない）
        if (s === "active") {
          const near = q.records.some((o) => Math.hypot(o.x - px, o.z - pz) < NEAR_HINT);
          if (near && !n.hinted) { n.hinted = true; ui.showToast(`このあたりに${q.name}がいるかも…目印を探して観察しよう`, 3000); }
          if (!near && q.records.every((o) => Math.hypot(o.x - px, o.z - pz) > NEAR_HINT * 2)) n.hinted = false;
        }
      }
    },
  };
}
