import {progressStorage,readProgress,writeProgress} from "../progress/write.js";
import {postbag,postKey,readPost} from "../progress/postbag.js";
import {profiles} from "./people/profiles.js";
import {peopleDirectory} from "./people/directory.js";
import {recollections} from "./people/recollection.js";
import {relations,tiers as FRIEND_TIERS,openingHint,memories} from "./people/connections.js";
import {speciesPatch,bindingOf} from "../progress/paper-stock.js";
import {bindBook,bookAttrs,bookTrims} from "./bindery.js";
import {owns,finishGoal} from "../progress/keepsakes.js";
import {goalRow,giftRow} from "../ui/keepsake-goal.js";
import {honours,oldRank,rankAt,readHonours} from "../progress/honours.js";
import {achievements} from "../progress/achievements.js";
import {awardEntry,awardPage,legacyAward} from "./award-page.js";
import {DIFFICULTIES,difficultyOrder,hidesName,photoClue,assignedRecords,targetOf,deskFor,
  makeTrail,optionsFor,purpose,bonus,lowerDifficulty,suggestions,maskedTask,distance as photoDistance} from "./assignments.js";
import {requestBenefit,clueFor,clueImage,clueCredit,comparison,photoRequest,parkedPhotos,connectParked,wireOffers,weeklyPicks} from "./request-pages.js";
import {areaIndex,AREA_NAMES,photoLicense} from "../exploration/records.js";
import {participation,identification,projectId as PROJECT_ID} from "../exploration/field-notes.js";
import {credit as requestCredit,photo as itineraryPhoto,credits,photoSource} from "../exploration/elements.js";
import {discreet} from "../exploration/annual-calendar.js";
import {tripInfo,tripLocation,neighbors,travelLinks,fieldHints,outingCard,outdoors} from "./field-itinerary.js";
import {fieldIndex,searchWord} from "../progress/field-index.js";
import {createAtlas} from "../map/survey.js";
import {defaultAtlas,district} from "../map/districts.js";
import {ledgerStrip,albumStrip,progressPage,inSlice,sliceLabel,taxonomy,speciesShelf,wireSpeciesShelf,recentPhotos,leafLabels,lineage} from "./field-shelf.js";
import {practice,answer,reviewPage} from "./field-review.js";
import {recordWindow,lessonPage,wireLesson,timeline,branchOf,firstBranches,relatedStudies} from "./species-learning.js";
import {collectionThemes,memoriesPage} from "./field-collections.js";
import {albumPages,choosePages} from "./album-pages.js";
import {fieldLedger, LEAVES_KEY, readLedger} from "../progress/field-ledger.js";
import {NEAR_RADIUS} from "../shiori/shiori-walk.js";
import { motionPreference } from "../ui/motion.js";
// 生き物クエスト: キャンパスにいる NPC から話を聞き、iNaturalist に記録された生き物を見つけて報告する。
// NPC とクエストに出す生き物は data/quests.json で決める（書き方はそのファイルの「_説明」）。
// 対象は、選んでいる季節に記録があり、プレイヤーが「苦手」に選んでいない分類の種から選ぶ。
// 進み具合（見つけた種・受けているクエスト）は季節ごとにブラウザへ保存する（オンラインの他の人とは共有しない）。
import * as THREE from "three";
import { figureAnchor, residents, neighbours, posture, positionBenches } from "./people/actors.js";
import { passBy, resident } from "./people/presence.js";
import { residentGround, talkDistance, facePlayer } from "./people/ground.js";
import { createNameplates, measureWalkControls } from "./people/nameplates.js";
import { reachesAnchor, roadsideSpot } from "../world/approach.js";
import {appearance} from "./people/wardrobe.js";
import { getLanguage, placeName, speciesName, t } from "../locale/i18n.js";
import { icon, illustratedIcon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { presentCover, printCoverPhoto } from "./cover-preview.js";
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
import { campusCalendar, currentMonth, fieldbookRecord, journalLength, registrationDay, sortCollection } from "./fieldbook.js";
import { weekPeriod, weekPreview, weekPhotos, weekTabs, weekGuide } from "../community/campus-week.js";
import { collectionCounts, createReader, pageOf, reportEntries, wirePager } from "./book-reader.js";
import { createFieldbookPages, dayLabel, monthLabel } from "./fieldbook-pages.js";
import { createBookLinks } from "./book-links.js";
import { menuArtwork as bookArt } from "../ui/walk-menu-art.js";
import { rewardEntry,rewardProgress } from "../walk/walk-rewards.js";
import { openPhotoZoom } from "./photo-zoom.js";
import { createNotebook } from "../exploration/notebook.js";
import { mediaOf } from "../exploration/records.js";
import {photoExchange} from "./photo-exchange.js";
import { createProgress, stories, readable, storyStatus, creditStories } from "./stories/progress.js";
import { storyMenu } from "./stories/conversation.js";
import { birchAccess, createBirchNotebook } from "./stories/birch.js";
import { encounters } from "./encounters.js";
import { dailyRequest, shioriFilter, ordinaryTotal, excludedQuestLabel, firstQuestHint, limitActive, isManualPause, reservedNames, pauseQuest, resumeQuest, resumeBlock } from "./quest-limit.js";
import { questJournal, matchingDiscovery } from "./quest-journal.js";
import { firstMeeting, greetings, questLine, reception, conversationPhoto } from "./npc-dialogue.js";
import { createNpcConversation } from "./npc-conversation.js";
import { inPageBack, bingoEntryPoint } from "../exploration/back-route.js";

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
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, 48, 11); g.fill();
  g.fillStyle = "rgba(13,40,29,.20)"; g.fill();
  g.beginPath(); g.roundRect(1.25, 1.25, w-2.5, 45.5, 10);
  g.lineWidth = 2.2; g.strokeStyle = "#fff8e5"; g.stroke();
  g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(text, 14, 26);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(w / 110, 48 / 110, 1);
  s.position.y = 2.35;
  s.renderOrder=15;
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
  reika:"Reika Kasai", isao:"Isao Michino", lina:"Lina", wakaba:"Wakaba Naraki", komaki:"Mayu Komaki",
};
export const npcDisplayName = (def) => getLanguage() === "ja" ? def.name :
  def.id === "shiori" ? t("シオリさん") : romanizedNpc[def.id] || def.id;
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
const callName = (n) => n.def.call || (n.def.name.endsWith("先生") ? n.def.name.split(" ")[0] + "先生" : withSan(n.def.name.split(" ").pop()));

// config: data/quests.json の中身。obs: 観察記録（x, z, name, sci, iconic, photo, photoCredit, date, grade）
// buildings: 学内の名前のある建物（name, cx, cz, minX, maxX, minZ, maxZ）
// isFree(x, z): 人が立てる場所か。occupied: すでに何かがいる場所 [[x, z], ...]（牛など）
// inSeason(o, season): 記録がその季節のものか。ui: { showToast, showBubble, openPanel, closePanel, showDetail, groupName, showOnMap,
//   questsChanged(list)（受けているクエストが変わった。グループに知らせる）, teamQuests() → [{ id, name, list: [{ n, r }] }], sendFound(生き物, x, z) }
// areas: { forest, field, pasture, water } → 多角形（[x, z] の点の列）の配列。inArea(x, z): NPC を置いてよい範囲（大学の敷地）
// roads: 道（[x, z] の点の列）の配列。toXZ(経度, 緯度) → [x, z]。home: 白樺並木の前（はじめの場所）
export function createQuests({ scene, makePerson, makeDog, initialSeason, heightAt, siteSurvey, playerFeetY, obs, fetched, buildings, isFree, blocked, occupied = [], inSeason, config, ui, dev = false, areas = {}, inArea = () => true, roads = [], toXZ = null, homeXZ = null, clearPath = () => true }) {
  const storage=progressStorage();
  const storyProgress = createProgress(storage, text => ui.showToast(text, 3000));
  const birch = createBirchNotebook(storage);
  const trialBirch = dev ? createBirchNotebook(null) : null;
  const meetings = encounters(storage, obs);
  function requestsFor(name) {
    return npcs.filter(n => unlocked(n) && current(n)?.name === name)
      .map(n => ({who:callName(n), state:state(n), distance:obsDist(level(n), diffFor(n))}));
  }
  function requestText(row) {
    if (row.state === "found") return row.who + "に報告しよう";
    if (row.state === "active") return row.who + "のお願い・" + row.distance + "m以内で写真を開こう";
    return row.who + "が探しているよ。写真を控えると後で報告できるよ";
  }
  function firstNoteEntry() {
    const o=ui.walk?.firstNote,entry=o&&meetings.seen.get(o.name);
    return o&&entry?.o===o&&photoLicense(o)&&visibleName(o.name)&&!avoid.has(o.iconic)&&
      !maskedNames().has(o.name)&&!progressBeforePreview?entry:null;
  }
  function firstNotePage({o,time}){
    return `<section class="fl-first-note"><h3>最初の出会い　${esc(o.name)}</h3>
      <p>ゲームで出会った日　${dayLabel(registrationDay(time))}</p>
      <figure>${itineraryPhoto(o)}
      <figcaption>学内での観察　${dayLabel(o.date)}<br>${photoSource(o,"写真")}</figcaption></figure>
      <p>${lineage(o).includes(o.name)?"この仲間まで分かったことも、立派な発見です。":""}散歩日記に残しました。写真図鑑の登録種数には含めません。</p>
      ${!doneCount()?`<button type="button" class="fl-link" data-first-desk="journal">${icon("quest")} 次の依頼を選ぶ</button>`:""}</section>`;
  }
  function meetingHistory() {
    const hidden=maskedNames();
    const rows = [...meetings.seen.values()].reverse().filter(({o}) => visibleName(o.name)&&
      !hidden.has(o.name)&&!avoid.has(o.iconic)&&photoLicense(o));
    if (!rows.length) return "";
    return `<details class="meet-log"><summary>出会った生き物　${rows.length}件</summary>
      <p>ゲームで初めて写真を開いた日です。科や属までの記録も見返せます。</p>
      <div class="meet-list">${rows.map(({o,time}) => `<button type="button" data-meeting="${esc(o.id)}">
      <span>${esc(speciesName(o))}<small>${new Date(time).toLocaleDateString(getLanguage())}</small></span>
        <small>${book[o.name] ? "野帳に登録済み" : groupOfName.has(o.name)?"未登録":"日記の記録"}</small></button>`).join("")}</div></details>`;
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
  const { footAt, solidAt, walkable } = residentGround(heightAt, siteSurvey);
  const onMap = (x,z)=>isFree(x,z) && inArea(x,z) && clearPath(x,z) && !areas.water?.some(p=>pip(x,z,p));
  const canStand = (x,z)=>onMap(x,z) && !solidAt(x,z);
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
      if (reachesAnchor(r[k],r[k+1],A,3)) segs.push([...r[k],...r[k+1]]);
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
      if (A && !p.some((v,k)=>reachesAnchor(v,p[(k+1)%p.length],A,5))) return false;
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
        if (!near(x,z,A) || !isFree(x,z)) continue;
        if (!taken.every(([a, b]) => Math.hypot(a - x, b - z) > 15)) continue;
        taken.push([x, z]);
        return [x, z];
      }
    }
    return null;
  }
  // 散歩の道のり: いまの場所から walk m 先までの、建物にぶつからない向きを探す（行ったり来たりする）
  function walkPath(sx, sz, dist, rand, school, anchor) {
    // 見つからなければ、距離を短くして探し直す
    for (let t = 0; t < 72; t++) {
      const L = dist * [1, 0.7, 0.45][Math.floor(t / 24)];
      const a = school ? Math.atan2(sx-school.cx,sz-school.cz)+(rand()-.5)*1.86 : rand()*Math.PI*2;
      const ex = sx + Math.sin(a) * L, ez = sz + Math.cos(a) * L;
      if (anchor && !near(ex, ez, anchor)) continue;
      let ok = true;
      const steps = Math.max(10,Math.ceil(L));
      for (let k = 1; k <= steps && ok; k++) {
        const x = sx + (ex - sx) * k / steps, z = sz + (ez - sz) * k / steps;
        ok = onMap(x,z) &&
          (!school||!taken.some(([a,b])=>(a!==sx||b!==sz)&&Math.hypot(a-x,b-z)<3.3));
      }
      if (ok && walkable(sx, sz, ex, ez, onMap)) return [[sx, sz], [ex, ez]];
    }
    return null;
  }
  const npcs = (config.npcs || []).map((def, i) => {
    const style = def.style;
    const rand = seeded(1000 + i * 7919);
    const homes = (def.near || []).map((n) => buildings.find((f) => f.name === n)).filter(Boolean);
    // 目安の場所: anchor（[経度, 緯度]）か "home"（白樺並木）。radius m のまわりに置く
    const A = def.anchor === "home" && homeXZ ? { x: homeXZ[0], z: homeXZ[1], r: def.radius || 60 }
      : Array.isArray(def.anchor) && toXZ ? (([x, z]) => ({ x, z, r: def.radius || 150 }))(toXZ(def.anchor[0], def.anchor[1])) : null;
    let spot = null, home = null, where = null;
    // 道の本数が変わっても、指定した待ち合わせ先（出発点からの東・南の距離）を優先する。
    if (Array.isArray(def.at) && homeXZ) {
      const [hx, hz] = [homeXZ[0] + def.at[0], homeXZ[1] + def.at[1]];
      for (let r = 0; r <= 6 && !spot; r += 1.5) for (let k = 0; k < 8 && !spot; k++) {
        const x = hx + Math.cos(k * Math.PI / 4) * r, z = hz + Math.sin(k * Math.PI / 4) * r;
        if (isFree(x, z) && (!def.place || taken.every(([u,v])=>Math.hypot(x-u,z-v)>4))) spot = [x,z];
        if (r === 0) break;
      }
      if (spot && def.place) taken.push(spot);
      else if (spot) where = def.spotName || "白樺並木";
    }
    if (!spot && def.place) spot = placeIn(def.place, rand, def.side, A);
    if (!spot && A && def.place && def.place!=="road") spot=placeRoad(rand,A);
    if (where) { /* 置き場所の名前は決まっている */ } else if (spot) {
      const nb = nearestBuilding(spot[0], spot[1]).f;
      where = def.spotName || (nb ? (PLACE_LABEL[def.place] ? `${nb.name}近くの${PLACE_LABEL[def.place]}` : `${nb.name}の近く`) : PLACE_LABEL[def.place] || "キャンパス");
    } else {
      for (const h of [...homes, buildings[(i * 7) % buildings.length]]) { spot = placeNear(h); if (spot) { home = h; break; } }
    }
    spot ||= [0, 0];
    const safeSpot = roadsideSpot(spot, A ? (x,z)=>near(x,z,A) && canStand(x,z) : canStand, taken);
    if (safeSpot !== spot) {
      const i = taken.findIndex(([x,z])=>x===spot[0] && z===spot[1]);
      if (i>=0) taken[i]=safeSpot;
      spot=safeSpot;
    }
    // 犬からの依頼（kind: "dog"）: 話しかける相手は犬。飼い主（style）がそばについて歩く
    const isDog = def.kind === "dog";
    const mesh = isDog ? makeDog(def.breed) : figureAnchor(i);
    mesh.position.set(spot[0], footAt(spot[0], spot[1]), spot[1]);
    const labelColor = def.color || (def.chance !== undefined ? "rgba(176,124,8,.95)" : def.unlockAfter ? "rgba(110,40,140,.9)" : isDog ? "rgba(150,60,40,.88)" : "rgba(120,70,10,.85)");
    const label = labelSprite(npcDisplayName(def), labelColor);
    if (isDog) label.position.y = 0.95;
    mesh.add(label);
    // 連れ: 人には散歩中の犬（def.dog）、犬には飼い主
    const buddy = isDog ? figureAnchor(i) : def.dog ? makeDog(def.dog) : null;
    if (buddy) {
      buddy.position.set(spot[0] + 1.2, footAt(spot[0] + 1.2, spot[1], mesh.position.y), spot[1]);
      scene.add(buddy);
      buddy.traverse((o) => { o.userData.npcIndex = i; });
    }
    const school=home&&["hotaru","haruto","yuki","hibari"].includes(def.id)?home:null;
    const path = def.walk||school ? walkPath(spot[0],spot[1],def.walk||10,rand,school,A) : null;
    const marks = { "!": markSprite("!", "#ffd23a"), "?": markSprite("?", "#9be36b"), ...(def.game === "quiz" ? { g: markSprite("Q", "#c7b0ff") } : def.game === "guide" ? { g: markSprite("i", "#9be36b") } : def.game ?{ g: markSprite("★", "#7fd8ff") } : {}) };
    for (const m of Object.values(marks)) { m.visible = false; mesh.add(m); }
    // 見つけたあと、報告しに行く人の上に立つ緑の光の柱（遠くからでも見える）
    const beam = new THREE.Mesh(BEAM_GEO, new THREE.MeshBasicMaterial({ color: 0x8be35b, transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    beam.visible = false;
    mesh.add(beam);
    marks.beam = beam;
    scene.add(mesh);
    mesh.traverse((o) => { o.userData.npcIndex = i; });
    return { def, cands: [], blocked: false, mesh, marks, label, labelColor, where: where || home?.name || "キャンパス",
      yaw: home ? Math.atan2(home.cx-spot[0],home.cz-spot[1]) : (i * 2.4) % (Math.PI * 2), greeted: false,
      isDog, buddy, path, leg: 1, pause: 0, phase: 0, bphase: 0, markY: isDog ? 1.35 : 3.55,
      // めったに出ない人: 遊ぶたびに、この確率で現れる（開発者モードでは必ず）
      lucky: dev || def.chance === undefined || Math.random() < def.chance, style };
  });

  neighbours(npcs,canStand,footAt);
  const npcNameplates = createNameplates(npcs);
  const cast=residents(npcs,makePerson);
  cast.season(initialSeason,ui.weather?.());
  positionBenches(npcs,blocked && ((x,z)=>blocked(x,z) || !canStand(x,z)),occupied,footAt);
  let nextHello=0;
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
    const q=makeQuest(name,records);
    questCache.set(name,q);
    return q;
  }
  function makeQuest(name,records) {
    // ヒントの丸の中心: 記録が離れた場所に分かれていると、平均ではどちらでもない所に丸が出てしまう。
    // まわり 60m にいちばん多く記録がある記録を選び、その 60m 以内の記録の平均にする（丸の中に必ず記録が入る）
    const near = (a) => records.filter((o) => Math.hypot(o.x - a.x, o.z - a.z) <= 60);
    const core = records.reduce((best, o) => { const c = near(o).length; return c > best.c ? { o, c } : best; }, { o: records[0], c: 0 }).o;
    const group = near(core);
    const cx = group.reduce((s, o) => s + o.x, 0) / group.length, cz = group.reduce((s, o) => s + o.z, 0) / group.length;
    const b = nearestBuilding(cx, cz);
    const q = { name, sci: records[0].sci, iconic: records[0].iconic, records, sample: records.find((o) => o.grade === "research") || records[0], cx, cz, months: topMonths(records), where: b.f && b.d < 250 ? b.f.name : null };
    return q;
  }
  function build() {
    all = new Map();
    questCache.clear();
    for (const o of obs) {
      if (!field.byId.has(o.id) || !inSeason(o, season)) continue;
      if (!all.has(o.name)) all.set(o.name, []);
      all.get(o.name).push(o);
    }
    const ok = (k) => !avoid.has(all.get(k)[0].iconic);
    // 人ごとの好みの順（記録の多い＝見つけやすい順。レア NPC は記録の少ない順）
    const prefs = new Map();
    for (const n of npcs) {
      n._assigned=null;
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
  const field=fieldIndex(obs,exclude);
  const groupOfName=field.groups;
  let leaves=fieldLedger(field,()=>book,readLedger());
  let bookRevision=0,coverRevision=0,awards=null,pendingAwards=false,awardView="",legacyRank=0;
  function requestAwards() {
    if(!awards||pendingAwards||progressBeforePreview||ui.walk?.event)return;
    pendingAwards=true;
    queueMicrotask(()=>{if(pendingAwards&&!progressBeforePreview&&!ui.walk?.event)assess();});
  }
  function persistLeaves() {
    if (progressBeforePreview || ui.walk?.event || !leaves.dirty) return;
    bookRevision++;
    writeProgress({[LEAVES_KEY]:JSON.stringify(leaves.data)});
    leaves.saved();
    requestAwards();
  }
  persistLeaves();
  // 控え、物語、以前の版から引き継いだ依頼も、進行中は別の人の候補に出さない。
  let assignedNames = new Set();
  const persist = () => {
    assignedNames = reservedNames(save[season]);
    if (progressBeforePreview || ui.walk?.event) return;
    bookRevision++;
    const changes={[SAVE_KEY]:JSON.stringify(save),[BOOK_KEY]:JSON.stringify(book)};
    if(leaves.dirty)changes[LEAVES_KEY]=JSON.stringify(leaves.data);
    const saved=writeProgress(changes);
    leaves.saved();
    requestAwards();
    return saved;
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
  function assigned(n,s,name) {
    if(n._assigned?.plan===s.trail && n._assigned.step===s.trail.step)return n._assigned;
    const itinerary=assignedRecords(s,name,field,o=>!avoid.has(o.group)&&!avoid.has(o.iconic),o=>inSeason(o,season));
    if(!itinerary)return null;
    const q=makeQuest(name,[targetOf(s.trail,itinerary)]);
    n._assigned={...q,itinerary,step:s.trail.step,plan:s.trail};
    return n._assigned;
  }
  function canResume(n, s, name) {
    if (!matchingDiscovery(s,name,field,leaves.data,avoid)) return false;
    if(s.trail?.name===name)return !!assigned(n,s,name);
    // 人の追加で担当の配分が変わっても、引き受けた約束は元の相手が覚えている。
    // 今も写真があり、苦手な分類から外れている間だけ再開できる。
    if (name !== s.active && name !== s.paused) return false;
    if (s.story === name && !stories[n.def.id]) return false;
    return !!all.get(name)?.some(o=>!avoid.has(o.group)&&!avoid.has(o.iconic) && (s.story!==name || readable(o)));
  }
  const current = (n) => {
    const s = st(n);
    if(s.active && s.trail?.name===s.active)return assigned(n,s,s.active);
    if (s.active && canResume(n,s,s.active)) return quest(s.active);
    if (s.paused || !n.cands.length) return null;
    if (n._names !== assignedNames || n._choices !== n.cands || n._after !== s.done.length) {
      n._names=assignedNames; n._choices=n.cands; n._after=s.done.length;
      n._free=n.cands.filter(k=>!assignedNames.has(k));
      n._pending=n._free.filter(k=>!s.done.includes(k));
    }
    const pending=n._pending;
    if (!pending.length) return n._free.length ? quest(n._free[s.done.length % n._free.length]) : null;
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
      if (!progressBeforePreview) writeProgress({[SPOT_KEY]:JSON.stringify(spots)});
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
    showWindow(n, `<p>${esc(q.name)}を見つけたね！よく見て、なにに気づいた？</p><p class="q-recall-help q-notice">一つ選ぶと、野帳に残るよ</p>`,
      [...set.map(([k, label]) => [label, () => { notes[q.name] = k; if (!progressBeforePreview) writeProgress({[NOTE_KEY]:JSON.stringify(notes)}); ui.showToast(`野帳に「${label}」を書いたよ`, 2200); close(); }]),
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
  const friendCount = (n) => progressBeforePreview && !n.def.game ? FRIEND_TIERS.at(-1)[0] :
    Object.values(save).reduce((a, bySeason) => a + (bySeason[n.def.id]?.done?.length || 0), 0);
  const friendTier = (n) => { const c = friendCount(n); let k = 0; FRIEND_TIERS.forEach(([min], i) => { if (c >= min) k = i; }); return k; };
  function friendOffers(waiting) {
    const known=waiting.filter(n=>!n.def.game && friendTier(n)>=1);
    if(!known.length || !canRequest())return "";
    return `<details class="rq-park"><summary>${icon("heart")} 顔見知りの人から　${known.length}人</summary>
      <p>1回報告すると次のお願いを下見できます。3回で手紙で報告、6回でここから受注。10回で名前も選べます。</p>
      ${known.map(n=>`<details data-next-request="${esc(n.def.id)}"><summary>${esc(callName(n))}　
        <small>報告${friendCount(n)}回　${friendTier(n)>=3?"ここで受けられます":"下見"}</small></summary>
        <div class="rq-options"></div></details>`).join("")}</details>`;
  }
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
      if (!progressBeforePreview && !ui.walk?.event) writeProgress({[GIFT_KEY]:JSON.stringify(gifts)});
    }
    return item;
  }
  // 親しくなったときの窓の中身（開発者用の見本でも使う）
  const friendUpHtml = (n, k, item) => `<div class="q-friendup">${icon("heart")} <b>${esc(callName(n))}と「${esc(FRIEND_TIERS[k][1])}」になった！</b>
      <p>${esc(FRIEND_LINES[k])}</p><p class="q-gift">${giftIcon(item)}<span>おみやげ「${esc(item)}」をもらった。「出会った人たち」でいつでも見られるよ。</span></p></div>`;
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
  // 現行の図鑑と、過去の掲載を含む登録数を区別する。
  const collectionProgress=()=>({...leaves.counts().species,finished:!!leaves.data.milestones.species});
  // ひみつの人は、報告の数がたまると現れる（開発者モードでは、はじめから現れる）
  // 話しかけたことのある人（一覧では、話しかけるまで名前を「？？？」にする）
  const MET_KEY = "questMet";
  let met = new Set((() => { try { const v = JSON.parse(localStorage.getItem(MET_KEY)); return Array.isArray(v) ? v : []; } catch { return []; } })());
  const canWritePost=()=>!progressBeforePreview&&!ui.walk?.event;
  const post=postbag(readPost(),v=>writeProgress({[postKey]:JSON.stringify(v)}),canWritePost);
  const knownPerson=n=>met.has(n.def.id) || n.def.game==="guide" && !!(ui.walk?.seen || ui.walk?.reported) ||
    friendCount(n)>0;
  function remember(n) {
    if(met.has(n.def.id)||ui.walk?.event)return;
    met.add(n.def.id);
    if(canWritePost())writeProgress({[MET_KEY]:JSON.stringify([...met])});
  }
  // シークレット: 先生（報告の数で現れる）と、時間で現れる人。会うまでは一覧にも出さない
  const secret = (n) => !!(n.def.unlockAfter || n.def.hours);
  const revealed = (n) => dev || !n.def.unlockAfter || doneCount() >= n.def.unlockAfter;
  // 時間で出る人（hours: [何時から, 何時まで]。夜をまたいでもよい）。ゲームの時刻で決める
  const inHours = ([a, b], h) => (a <= b ? h >= a && h < b : h >= a || h < b);
  const present = (n) => dev || (n.lucky && (!n.def.hours || inHours(n.def.hours, ui.hour?.() ?? 12)));
  // いまキャンパスにいる人。クエストを受けている途中の人は、条件に合わないときも残す（報告できるように）
  const unlocked = (n) => !!progressBeforePreview || (revealed(n) && present(n)) ||
    !!(st(n).active && current(n)?.name === st(n).active);
  const activeCount = () => ordinaryTotal(save[season]);
  const canRequest=()=>!ui.walk?.event && (!ui.walk || ui.walk.freeStart || ui.walk.reported);
  const busy=()=>activeCount()>=MAX_ACTIVE;
  const sameActive=name=>assignedNames.has(name);
  const visibleRecord=o=>o && field.byId.get(o.id)===o && visibleName(o.name) && !avoid.has(o.iconic);
  const deposited=name=>leaves.rows(name).find(o=>leaves.entry("held",o)&&visibleRecord(o));
  const requestContext={
    get touch(){return ui.touch;},
    desk(o) {
      const n=npcs.find(n=>st(n).paused===o.name);
      if(n)return {person:n,busy:true,active:false,paused:true};
      return deskFor(o,npcs.filter(n=>unlocked(n)&&(!secret(n)||met.has(n.def.id)||st(n).active)),st,ui.playerXZ?.());
    },
    who:callName,where:n=>n.def.game==="guide"?"白樺並木":n.where,
    found:n=>!!st(n).found,
    // 自分で開いた写真はそのまま報告待ちになる。共有された写真は現地で開くまで対象外。
    full:o=>busy()&&!(visibleRecord(o)&&leaves.entry("seen",o)),
    held:o=>leaves.entry("held",o),
    hold(o) { if(canRequest()&&visibleRecord(o)&&leaves.hold(o))persistLeaves(); },
    list(key) {
      if(!canRequest())return [];
      return Object.keys(leaves.data[key]).map(id=>field.byId.get(+id))
        .filter(o=>visibleRecord(o)&&leaves.entry(key,o)&&!book[o.name])
        .sort((a,b)=>leaves.data[key][b.id].t-leaves.data[key][a.id].t);
    },
    take(o) {
      if(!canRequest()||!visibleRecord(o)||!leaves.entry("seen",o)||book[o.name]||sameActive(o.name))return;
      this.hold(o);
      const dest=this.desk(o);
      if(!dest.person||dest.active||dest.busy||!this.held(o))return;
      acceptQuest(st(dest.person),o.name,false,makeTrail("held",[o]));
      if(!journalEl.hidden)renderJournal();
      renderLog();
    }
  };
  function photoActions(box,o) {
    const pos=ui.playerXZ?.();
    if(!canRequest() || !visibleRecord(o) || book[o.name] || !leaves.entry("seen",o)
      || !(photoDistance(o,pos)<=NEAR_RADIUS) || sameActive(o.name))return;
    photoRequest(box,o,requestContext);
  }
  // 下見から会いに行ったときだけ、同じ依頼を最初に提示する。引き受けるまで保存しない。
  let visitingOffer=null;
  function fillOffers(panel,n,remote,letter=null,specialOnly=false) {
    const tier=friendTier(n);
    if(!canRequest()||!unlocked(n)||n.def.game||st(n).active||st(n).paused||remote&&tier<1&&!specialOnly)return;
    wireOffers(panel,{
      options:()=>optionsFor({n,quest,leaves,pos:ui.playerXZ?.(),allowed:name=>!sameActive(name)}),
      mode:diff(),specify:tier>=4,canTake:(!remote||tier>=3)&&!busy(),
      who:getLanguage()==="ja"?callName(n):npcDisplayName(n.def),t,speciesName,hiddenHint,difficultyName,
      study:specialOnly?3:letter?.study,owned:leaves.owns,registered:leaves.registered,
      walkTo(plan){visitingOffer={n,plan,season};if(letter)close();else closeJournal();ui.guidePerson?.(n.def.id,getLanguage()==="ja"?callName(n):npcDisplayName(n.def));},
      choose(plan) {
        if(!panel.isConnected||!plan||!canRequest()||!unlocked(n)||st(n).active||
          busy()||sameActive(plan.name)||!n.cands.includes(plan.name)||remote&&friendTier(n)<3)return;
        if(!acceptQuest(st(n),plan.name,false,plan))return;
        if(letter){renderLog();letter.accepted();return;}
        if(remote){renderJournal();renderLog();}else close();
      }
    });
  }

  // ---- 会話の窓 ----
  const el = document.getElementById("quest");
  el.classList.add("sheet"); // 下からせり上がる窓（sheet.js）
  const logEl = document.getElementById("questlog");
  const journalEl = document.getElementById("journal");
  let talking = null;
  let talkOrigin = null, journalOrigin = null;
  const prevButton = (className,label="戻る") => `<button type="button" class="paper-prev ${className}" aria-label="前の画面に戻る">${icon("back")} ${label}</button>`;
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
  // 受注時に見た手がかりより後から難しくしても、追加点は増やさない。
  const DIFF_KEY = "questDiff";
  let diffMode = (() => { try { return localStorage.getItem(DIFF_KEY) || "auto"; } catch { return "auto"; } })();
  const DIFF_NAMES=DIFFICULTIES, DIFF_ORDER=difficultyOrder;
  // 図鑑での出現頻度の「ふつう」と、依頼の難しさの「ふつう」は別の訳を使う。
  const difficultyName=d=>d==="normal" && getLanguage()!=="ja" ? t("標準の難しさ") : t(DIFF_NAMES[d]);
  if(!DIFF_ORDER.includes(diffMode))diffMode="auto";
  const diff = () => diffMode!=="auto" ? diffMode : doneCount()<3 ? "first" : doneCount()<8 ? "easy" : doneCount()<18 ? "normal" : "hard";
  const EASE_MIN = [5, 10];
  const easeSteps = (n) => {
    const s = st(n);
    if (diffMode !== "auto" || !s.active || s.found) return 0;
    if (!s.at) { s.at = Date.now(); persist(); } // 前の版で受けたクエストは、今から数える
    const min = (Date.now() - (s.hintStart||s.at)) / 60000;
    return min >= EASE_MIN[1] ? 2 : min >= EASE_MIN[0] ? 1 : 0;
  };
  const diffFor = (n) => { const d = diff(); if (!n) return d; return DIFF_ORDER[Math.max(0, DIFF_ORDER.indexOf(d) - easeSteps(n))]; };
  const obsDist = (lv, d = diff()) => Math.max(3, observeDist(lv) + ({first:4,easy:2,normal:0,hard:-2,expert:-2}[d] || 0));
  function hintVisibility(q,n,level,difficulty) {
    const hidden=maskedTask(difficulty,q.plan?.kind);
    return {lv:level, month:!hidden&&!!q.months.length, place:!hidden};
  }
  const clueOf=(q,n)=>clueFor(q.sample,diffFor(n),q.plan?.kind);
  function requestLabel(q,n) {
    const clue=clueOf(q,n);
    if (!clue.hidden) return speciesName(q.sample,q.name);
    return getLanguage()==="ja" ? clue.title : t("名前を伏せたお願い");
  }
  function hiddenHint(clue) {
    if (getLanguage()==="ja") return esc(clue.hint);
    // 文字数と末尾の文字は和名のヒント。分類名とその一文字だけは原文を残す。
    const group=esc(t("分類（日本語）"))+` <bdi translate="no">${esc(clue.group)}</bdi>`;
    const clueText=clue.piece ? t("写真の一部") : t("和名は{n}文字",{n:clue.letters});
    const last=clue.last ? " · "+esc(t("最後の文字"))+` <bdi translate="no">${esc(clue.last)}</bdi>` : "";
    return group+" · "+esc(clueText)+last;
  }
  function hints(q,map,level=0,d=diff(),n=null) {
    const clue=clueFor(q.sample,d,q.plan?.kind);
    const place=AREA_NAMES[areaIndex(q.sample)];
    const habitat=HABITAT_LABEL[habitatOfPoint(q.sample.x,q.sample.z)];
    const distance=obsDist(level,d);
    const observe=getLanguage()!=="ja" ? t("目印から {distance} m 以内で、写真をクリックかタップして観察しよう",{distance}) :
      `${distance}m以内に近づき、${ui.touch?"目印をタップしよう":"目印を画面中央の点に合わせてクリックしよう"}`;
    const lines=[
      q.plan ? esc(purpose(q.plan,q.itinerary,t)) : "",
      clue.hidden?hiddenHint(clue):"",
      d==="first" ? icon("star")+" 黄色い光の柱のところで目印を開こう。" : "",
      d==="first" || d==="easy" ? icon("here")+" "+esc(d==="first" && q.where ? t("{place}の近く",{place:placeName(q.where)}) : place) : "",
      d==="normal" ? icon("leaf")+" "+esc(t("{habitat}で記録されたよ。",{habitat:t(habitat)})) : "",
      !clue.hidden && q.months.length?icon("clock")+" "+esc(t("記録の多い月"))+"　"+esc(monthNames(q.months)):"",
      q.plan && !clue.hidden && q.sample.date ? esc(t("この写真の観察日　{date}",{date:q.sample.date})) : "",
      map ? icon("map")+" "+esc(t("ミニマップの黄色い円のあたりを探してみて")) : "",
      icon("search")+" "+esc(observe),
    ];
    return lines.filter(Boolean).map(text=>`<li>${text}</li>`).join("");
  }
  // ヒントの段階の印（場所・月・地図・光）。出ているものだけ塗る
  const hintPips = (q, n) => {
    const d = diffFor(n), { month, place } = hintVisibility(q, n, level(n), d);
    const on = [["here", "場所", place], ["clock", "月", month],
      ["map", "地図", !!st(n).hint || d === "first"], ["star", "光", d === "first"]];
    return `<span class="q-pips" aria-label="出ているヒント">${on.map(([ic, label, o]) => `<span class="q-pip ${o ? "on" : ""}" title="${esc(o ? t(label) : t("{hint}（まだ）",{hint:t(label)}))}">${icon(ic)}<small>${esc(label)}</small></span>`).join("")}</span>`;
  };
  const monthNames = (months) => months.map((month) =>
    new Intl.DateTimeFormat(getLanguage(), { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, month - 1, 1)))
  ).join(", ");
  const starRow = (lv) => `<span class="q-stars" title="${esc(t("むずかしさ"))} ${stars(lv)} / 5">${esc(t("むずかしさ"))} ${icon("star").repeat(stars(lv))}</span>`;
  function targetCard(q,map=false,lv=0,n=null) {
    const clue=clueOf(q,n), mode=diffFor(n);
    return `<div class="q-target">${n&&clue.show?"":clueImage(q.sample,clue)}
      <div><b>${esc(requestLabel(q,n))}</b>${clue.hidden?"":`<i class="sci">${esc(q.sci||"")}</i>${findTag(q.name)}`}
      <small>${esc(difficultyName(mode))}</small><ul>${hints(q,map,lv,mode,n)}</ul>
      ${clueCredit(q.sample,clue)}
      ${clue.show?ui.askShiori?.(q.sample,true)||"":""}</div></div>`;
  }

  // 新しい種が野帳に入ったとき: 場所と時間帯のスタンプを残し、画面の側（記念カードの演出）へ知らせる
  function newInBook(name, b, place, firstReport=false) {
    // 報告の直後に野帳で開く一枚を、報告画面の間に用意しておく。
    warmPhoto(bookRecord(name)?.photo, "large");
    const st = ui.stampNow?.();
    if (st) b.st = place ? { ...st, p: place } : st;
    persist();
    const gain = growth.register(name);
    notebook.outfit.milestone(bookRecord(name));
    if(canWritePost())ui.onNewSpecies?.({ name, b:{...b}, count: speciesCount(), gain, firstReport });
    return gain;
  }
  function showWindow(n, body, buttons, page = null) {
    el.classList.remove("pp","pp-large");
    el.setAttribute("aria-label","クエスト");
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
  // 報告の2日後から、同じ人とは3日に一度まで。復習に点はつけない。
  const recall=recollections({
    book:()=>book,leaves:()=>leaves,field,visible:visibleRecord,masked:()=>maskedNames(),
    label:name=>spName(name),windowFor:showWindow,next:n=>open(n),noticed:noticeLabel,
    letters:()=>post.data.letters,photoAttrs,preview:()=>!!progressBeforePreview || !!ui.walk?.event
  });
  function visit(n) {
    if (!el.hidden && !el.classList.contains("closing")) return;
    if (n.def.game && state(n)!=="found") {
      remember(n);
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
      const actions=[[reply,proceed]];
      if(!returning&&getLanguage()==="ja"&&n.def.game!=="guide"){
        actions.push(["立ち話",()=>directory.talk(n,()=>visit(n))]);
      }
      actions.push(["また今度",close]);
      showWindow(n, "", actions,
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
    const previous = remembered(n);
    const line = ja ? questLine(n.def, now, q?.name, {
      familiar, previous, note:q && noticeLabel(q.name, q.iconic), hint:s.hint,
      substitute:n.subst, repeat:q && isRepeat(n, q), blocked:n.blocked,
    }) : !q ? t(n.blocked ? "苦手な生き物を除くと、今は頼めるクエストがありません。" : "今は頼めるクエストがありません。")
      : t(now === "none" ? "探してほしい生き物：{name}" : now === "active" ? "探している生き物：{name}" : "報告を野帳に記録しました：{name}", { name });
    const page = { ...face, ...speaker(n), beat, familiar, line };
    if (!q) return page;
    const photo = conversationPhoto(q.sample, found);
    const record = photo?.record;
    page.record=record;
    const report = now === "found";
    const { month, place } = hintVisibility(q, n, lv, diffFor(n));
    const caption = report ? [record?.date, record?.user].filter(Boolean).join("　")
      : s.hint ? t("ミニマップの黄色い円のあたりを探してみて")
      : month ? t("記録の多い月") + "　" + monthNames(q.months)
      : place && q.where ? placeName(q.where) : q.sci;
    const label = report ? (photo?.observed ? "野帳に記録した一枚" : "参考写真")
      : now === "active" ? "探している生き物" : withSan(callName(n)) + "のお願い";
    page.card = { name, label:ja ? label : t(photo?.observed ? "見つけた" : "参考写真"), url:record?.photo, caption };
    if(!report) {
      const clue=clueOf(q,n);
      if(clue.hidden || !clue.show) {
        page.line = clue.hidden ? "手がかりから探してみて。困ったら、いつでもヒントを出せるよ。" :
          `${name}を探してみよう。記録された環境や月が手がかりだよ。`;
        page.card = {name:requestLabel(q,n),label,piece:clue.piece,clue:true,url:clue.piece?record?.photo:null,
          caption:clue.hidden?clue.hint:HABITAT_LABEL[habitatOfPoint(q.sample.x,q.sample.z)]+"　"+monthNames(q.months)};
      }
    } else if(!page.line)page.line=`${name}を見つけたね。いっしょに野帳に残しておこう。`;
    const atLimit=now==="none"&&busy()&&!deposited(q.name);
    if(now==="none"&&!s.paused&&!atLimit){
      if(q.plan)page.line=purpose(q.plan,q.itinerary);
      page.benefit=requestBenefit(clueOf(q,n).hidden,q.itinerary||[q.sample],leaves.registered,leaves.owns);
    }
    page.more = report ? (ja ? milestone || "野帳の記録とお礼" : t("報告")) : now === "none" ? "ほかのお願い・手がかり" : "手がかりを見る";
    page.friend = ja ? friendHtml(n) : "";
    if (report && record) {
      page.extra = `<small class="npc-credit" translate="no">${photoSource(record,t("写真"))}　${esc(record.date || "")}</small>`;
    }
    if (atLimit) {
      page.warning = `<p class="q-warn">${esc(questLimitHint())}</p>`;
    }
    return page;
  }
  const noticeSlot=n=>"quest-"+n.def.id;
  function acceptQuest(s,name,story=false,plan=null) {
    if(s.active || s.paused || sameActive(name))return false;
    const held=!story && (!plan || plan.kind==="held" || plan.kind==="free") &&
      (plan?.kind==="held"?field.byId.get(plan.refs[0].id):deposited(name));
    if(!held && !story && busy())return false;
    if(held && !leaves.entry("held",held))return false;
    if(held)plan=makeTrail("held",[held]);
    if(plan && !assignedRecords({trail:plan},name,field,visibleRecord,o=>inSeason(o,season)))return false;
    delete s.manualPause; delete s.foundMedia;
    delete s.trail; delete s.fo; delete s.story; delete s.eased; delete s.sh; delete s.inSaid;
    if(plan)s.trail=plan;
    const owner=npcs.find(n=>st(n)===s);
    s.active=name; s.found=!!held; s.hint=false;
    delete s.hintStart;
    s.at=owner?post.nextReference(owner.def.id,season):Date.now(); s.challenge=diff();
    if(held){s.fo=held.id;s.foundMedia=mediaOf(held);}
    if(story)s.story=name;
    const masked=!story && !held && maskedTask(s.challenge,plan?.kind);
    if(!masked)leaves.identify(name);
    persist();
    if(owner)post.request(owner.def.id,season,s,masked);
    const target=masked?"手がかりをもとに探そう":name+"を探そう";
    ui.showToast(held ? "控えた"+name+"を報告しよう。緑の矢印の先で待っているよ。" :
      story ? `物語のお願いを受けました。${target}` : `お願いを受けました。${target}（${activeCount()}/${MAX_ACTIVE}）`,2400,owner&&noticeSlot(owner));
    return true;
  }
  const storyRecords = () => field.list.filter(visibleRecord);
  function storyEntry(n) {
    const id = n.def.id, story = stories[id];
    if (!story || getLanguage() !== "ja" || ui.walk?.event || progressBeforePreview) return null;
    const {status} = storyStatus(id,storyProgress,friendCount(n));
    return { title:story.title, label:status, run() {
      offeringQuest = false;
      const s = st(n);
      const reserved = reservedNames(save[season]);
      storyMenu({
        id, progress:storyProgress, reports:friendCount(n), close,
        onFinish:()=>{
          if(progressBeforePreview || ui.walk?.event)return 0;
          stampAction("story");
          return creditStories(storyProgress,awards);
        },
        anchor:n.mesh.position, records:storyRecords(),
        inBook:name => !!book[name] && !book[name].shown,
        current:() => ({season,name:s.active}),
        available:(o,active) => all.has(o.name) && inSeason(o,season) && JP.test(o.name) && !NOT_SPECIES.test(o.name) &&
          (active.name ? active.name === o.name : !reserved.has(o.name)),
        accept(o) {
          if (s.active === o.name) return;
          if (s.active || s.paused) return "前のお願いが残っているよ。先にそちらを終わらせよう。";
          if(!acceptQuest(s, o.name, true))return "別の人から同じお願いを受けていないか、先に確かめよう。";
        },
        show(content,buttons) {
          showWindow(n,"",buttons,{...speaker(n),beat:"reply",pair:false,line:content.line,story:content});
        },
      });
    }};
  }
  function reportFromLetter(n,reference,back) {
    if(!n||!canRequest()||state(n)!=="found"||friendTier(n)<QUICK_REPORT_TIER||
      Number(st(n).at||0)!==Number(reference))return;
    open(n,null,true);
    if(!el.hidden)talkOrigin=back||null;
  }
  function open(n, face = null, remote=false) {
    if (n.def.game && state(n)!=="found") { ui.openGame?.(n); return; }
    if (ui.walk && !ui.walk.buddy && !ui.walk.reported) {
      ui.showToast("まずは白樺並木のシオリさんに、見つけた写真を見せよう"); return;
    }
    if (!journalEl.hidden) closeJournal(true);
    if(st(n).paused && canManage()) {
      remember(n);
      openJournal();
      journal.focus(n.def.id);
      return;
    }
    if (state(n) === "none" && el.hidden) {
      const due=recall.due(n);
      if (due) { talking=n; recall.show(n,due); return; }
    }
    talking = n;
    const introduce = face?.pair && !met.has(n.def.id);
    remember(n);
    const s=st(n), d=n.def, now=state(n);
    const plan=visitingOffer?.n===n && visitingOffer.season===season && now==="none" && !s.paused && !busy() ? visitingOffer.plan : null;
    const preferred=plan && !sameActive(plan.name) && n.cands.includes(plan.name) &&
      assignedRecords({trail:plan},plan.name,field,visibleRecord,o=>inSeason(o,season)) && assigned(n,{trail:plan},plan.name);
    const q=preferred||current(n);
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
    if(visitingOffer?.n===n)visitingOffer=null;
    offeringQuest = !!q && now === "none";
    let body, buttons, found, milestone,reply,points;
    const lv = level(n);
    if (!q) {
      body = n.blocked ? `<p>${esc(d.hello)}</p><p>今は、きみの苦手な生き物しか頼めるものがないんだ。また今度ね。</p>` : `<p>${esc(d.hello)}</p><p>${esc(d.none)}</p>`;
      buttons = [["閉じる", close]];
      ui.showBubble(n.mesh, "こんにちは！");
    } else if (now === "none") {
      const full = !!s.paused || (busy() && !deposited(q.name));
      const again = isRepeat(n, q) ? `<p class="q-again">前に見つけてくれた${esc(q.name)}、もう一度見てきてくれないかな？</p>` : "";
      const eventTag = n.eventSp === q.name ? `<p class="q-event">${icon("leaf")} 季節のお題：${esc(q.name)}は、この大学では${SEASON_LABEL[season] || ""}にしか記録されていない生き物だよ。今の季節のうちに探してみよう。</p>` : "";
      const subst = n.subst ? `<p class="q-again">いつも頼んでいる生き物は、きみの苦手なものだから、今は代わりに${esc(q.name)}を頼むね。</p>` : "";
      const len = questLength(q);
      const lenTag = len === "short" ? `<p class="q-len short">${icon("clock")} 短いクエスト：今いる所から近くに記録があるよ</p>` : len === "long" ? `<p class="q-len long">${icon("star")} 長いクエスト：大学内の記録が少ない、めずらしい生き物だよ</p>` : "";
      const link = n._link && !again ? `<p class="q-link">${icon("leaf")} 前に見つけてくれた${esc(n._link)}と同じあたり${q.where ? `（「${esc(placeName(q.where))}」）` : ""}で記録されている生き物だよ。同じ場所で、どんなふうに暮らしているのかな？</p>` : "";
      const request = face ? "" : again || `<p>${esc(fill(d.ask, q.name))}</p>`;
      body = `${face ? "" : `<p>${esc(d.hello)}</p>`}${subst}${eventTag}${request}${link}${lenTag}${targetCard(q, false, lv, face && n)}${full && !face ? `<p class="q-warn">${esc(questLimitHint())}</p>` : ""}`;
      if(clueOf(q,n).hidden)body=targetCard(q,false,lv,face&&n);
      if(!full&&!busy())body=`<section class="rq-choices"><b>ほかのお願いから選ぶ</b><div class="rq-options"></div></section>`+body;
      buttons = full ? [[esc(t("依頼一覧を開く")), () => {
        const period=season, back=talkOrigin;
        openJournal(()=>{
          if(period!==season || st(n)!==s || s.active || s.paused || !canRequest() || state(n)!=="none")return;
          open(n,face);
          if(!el.hidden)talkOrigin=back;
        });
      }],["あとで",close]] : [[preferred?"このお願いを受ける":deposited(q.name)?"控えた写真で受ける":"引き受ける", () => { if(acceptQuest(s,q.name,false,preferred?plan:null))close();else ui.showToast("今の条件で受けられるお願いを選び直そう。"); }], ["あとで", close]];
      if (!ui.touch) ui.showBubble(n.mesh, "ちょっといいかな？");
    } else if (now === "active") {
      const question = face ? "" : `<p>${esc(requestLabel(q,n))}、見つかった？${s.hint ? "" : "<br>見つからなかったら、ヒントをあげるよ。"}</p>`;
      body = question + targetCard(q, s.hint, lv, face && n);
      buttons = [["探してくる", close],
        ...(s.hint ? [] : [[`${icon("map")} ヒントをもらう`, () => { useMapHint(n); open(n, face); }]]),
        ...(canHold(n)?[['<span class="j-talk-hold">'+esc(t("中断する"))+'</span>', () => journal.change(n,"hold",el)]]:[]),
        ...(canManage()?[[esc(t("取り消す")), () => journal.change(n,"drop",el)]]:[])];
      ui.showBubble(n.mesh, "どうだった？");
    } else {
      const first = !book[q.name] || Boolean(book[q.name].shown); // 見せてもらっただけの種は、自分の初めての発見として扱う
      const before = achieved();
      const beforeRank=rankOf().name;
      const friendBefore = friendTier(n);
      const reference=s.at||post.nextReference(d.id,season);
      ui.dismissToast?.(noticeSlot(n));
      delete s.hintStart;
      const assisted = !!(s.hint || s.eased);
      const challenge=bonus(s);
      const src = s.fo == null ? null : q.records.find(r => r.id === s.fo) || obs.find(o => o.id === s.fo && o.name === q.name);
      found = src;
      if (!progressBeforePreview && !ui.walk?.event) storyProgress.report(d.id,season,q.name,src);
      if (s.story === q.name) delete s.story;
      if (assisted) s.as = (s.as || 0) + 1;
      s.done.push(q.name); s.active = null; s.found = false; s.hint = false; delete s.at; delete s.eased; delete s.sh; delete s.inSaid;
      delete s.trail; delete s.challenge;
      const firstHelp = ui.walk && !ui.walk.freeStart && doneCount() === 1;
      const b = (book[q.name] ||= { t: Date.now(), npc: d.id, n: 0 }); b.n++;
      if (b.shown) { delete b.shown; delete b.by; b.npc = d.id; b.t = Date.now(); } // 見せてもらった種を自分で報告したら、自分の発見にする
      if (Number.isInteger(s.fo)) { b.o = s.fo; delete s.fo; } // 見せてと頼まれたときに見せる記録
      delete s.foundMedia;
      const entries=q.itinerary?.length>1?q.itinerary:[src];
      for(const [i,o] of entries.entries()){
        const result=leaves.register(q.name,o,"report",first&&b.n===1&&i===0);
        if(!first&&result&&canWritePost())ui.onExtraPhoto?.(result);
      }
      if(src && challenge && !leaves.data.challenges[src.id]) {
        leaves.data.challenges[src.id]=challenge;
        leaves.change();
      }
      persist();
      if (first) newInBook(q.name, b);
      if(src)notebook.report(src);
      const friend=profiles[d.id]?.friend,degree=friendTier(n);
      reply=post.report({who:d.id,season,reference,name:q.name,record:src?.id,part:src && mediaOf(src),
        remote,degree:degree>friendBefore?degree:0,friend,known:npcs.some(p=>p.def.id===friend&&knownPerson(p))});
      ui.teamReported?.(q.name); // グループで歩いているときは、共有野帳にも記録する
      const after = achieved();
      const ups = TRACKS.filter((tr) => after[tr.id].level > before[tr.id].level);
      const nextRank=rankOf().name,rankUp=nextRank!==beforeRank?nextRank:null;
      const received=assess();
      points=received;
      const total = doneCount();
      const rare = npcs.find((r) => r.def.unlockAfter === total);
      const lvAfter = level(n);
      const up = stars(lvAfter) > stars(lv) ? `<p class="q-level">次からは、もう少しむずかしい生き物を頼むね（むずかしさ ${icon("star").repeat(stars(lvAfter))}）</p>` : "";
      const helpedNote = assisted ? `<p class="q-assisted">${icon("map")} ヒントを使って見つけたよ。次は、ヒントなしでも挑戦してみてね（ヒントを使うと、むずかしさの上がり方がゆっくりになります）</p>` : "";
      body = `<p class="q-reward">${icon("medal")} ${first ? `野帳に「${esc(q.name)}」を登録しました。${speciesCount()}種類目です。` : `見つけた生き物　${speciesCount()}種類`}</p>
        ${up}${helpedNote}${notes[q.name] ? `<p class="q-note">${icon("book")} 気づいたこと　${esc(noticeLabel(q.name,q.iconic))}</p>`:""}
        ${src&&photoLicense(src)?`<div class="q-source"><p>${icon("photo")} ${esc(withSan(src.user||"観察者"))}が${src.date?esc(src.date)+"に":""}学内で記録した一枚です。</p></div>`:""}`
        + (received>0?`<p class="q-reward">${icon("gift")} 調査ポイント　＋${received}点</p>`:"")
        + (ups.length||rankUp ? `<div class="q-levelup"><p class="lu-title">レベルアップ！</p><ul>${ups.map((tr) => badgeHtml(tr, after[tr.id], "pop")).join("")}</ul>${rankUp ? `<p class="lu-rank">調査員ランクが「${esc(rankUp)}」になった！</p>` : ""}${(() => {
          const items = TRACKS.filter((tr) => after[tr.id].old > before[tr.id].old).flatMap((tr) => ui.unlocksAt?.(tr.id, after[tr.id].old) || []);
          return items.length ? `<p class="lu-items">${icon("hanger")} 新しく着られるようになった：${items.map(esc).join("・")}（スタート画面の「着替える」から）</p>` : "";
        })()}</div>` : "")
        + (firstHelp ? `<p class="q-len short">${icon("paw")} 相棒と歩けるようになったよ。${ui.touch ? "左の相棒ボタンを2回タップしてね。" : "Q キーで呼んでね。"} ほかの人の頼みも自由に選べるよ。</p>` : "")
        + friendUp(n, friendBefore)
        + (rare ? `<p class="q-rare">${icon("star")} 「${esc(rare.where)}」のそばに、${esc(rare.def.name)}が現れたみたい…！</p>` : "");
      if(q.itinerary?.length>1)body+=comparison(q.itinerary);
      buttons = [["どういたしまして", close]];
      if (canWritePost() && canMarkPage(q.name) && !maskedNames().has(q.name)) {
        buttons.push([getLanguage()==="ja" ? "野帳で見る" : esc(t("野帳を開く")), () => {
          if (bookEl.hidden) toggleBook();
          if (!bookEl.hidden) readSpecies(q.name);
        }]);
      }
      if(!remote)ui.showBubble(n.mesh, "ありがとう！");
      milestone = firstHelp ? "相棒と歩けるようになったよ" : ups.length ? "レベルアップ！" : friendTier(n) > friendBefore ? "おみやげをもらったよ" : "";
      if(!remote)n.figure?.userData.playGesture?.("joy");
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
        ${activeCount() >= MAX_ACTIVE ? `<p class="q-warn">${esc(questLimitHint())}</p>` : ""}`;
      else if (now === "active") body = `<p>${esc(t("探している生き物：{name}", { name: speciesName(q.sample, q.name) }))}</p>${targetCard(q, s.hint, lv)}`;
      else body = `<p class="q-reward">${icon("medal")} ${esc(t("報告を野帳に記録しました：{name}", { name: speciesName(q.sample, q.name) }))}</p>`;
    }
    if(getLanguage()!=="ja" && now!=="found" && q && clueOf(q,n).hidden)body=targetCard(q,s.hint,lv,face&&n);
    if(getLanguage()==="ja"&&(face||reply||q&&!n.def.game)) {
      const page=questPage(n,q,s,now,lv,found,milestone,face,buttons.length);
      if(now==="found"&&!remote){
        if(page.card&&page.record)page.card.caption=page.record.date||"";
        page.points=points;
        page.gift=reply?.degree?gifts.find(g=>g.npc===d.id&&g.tier===reply.degree)?.item:null;
      }
      if(!reply)page.storyEntry=storyEntry(n);
      directory.greeting(n,page,remote?reply:null,body,buttons,talkOrigin);
      renderLog();return;
    }
    if (face) {
      const page = questPage(n, q, s, now, lv, found, milestone, face, buttons.length);
      page.storyEntry = storyEntry(n);
      showWindow(n, body, buttons, page);
    } else showWindow(n, body, buttons);
    const choices=el.querySelector(".rq-options");
    if(choices)fillOffers(choices,n,false);
    renderLog();
  }
  function useMapHint(n) {
    const s = st(n);
    if (s.hint) return;
    s.hint = true; persist();
    ui.showToast(`ミニマップの黄色い円のあたりに記録があるよ`,3500,noticeSlot(n));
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

  function personPanel({n,title,body,back,rail="",face=false,large=false,actions=[]}) {
    conversation.end();
    const opening=el.hidden||el.classList.contains("closing");
    resetSheet(el);
    talkOrigin=back||null;
    talking=face?n:null;
    offeringQuest=!!(face&&actions.length&&state(n)==="none");
    el.classList.add("pp");
    el.classList.toggle("pp-large",large);
    el.setAttribute("aria-label",title);
    el.innerHTML=`<div class="q-head">${prevButton("q-previous")}<b>${esc(title)}</b>
      <button type="button" class="q-close" aria-label="閉じる">${icon("close")}</button></div>${rail}
      <div class="pp-read">${body}</div>
      ${actions.length?`<div class="q-buttons">${actions.map(([label],i)=>
        `<button type="button" class="${i?"":"primary"}" data-i="${i}">${i?"":"<kbd>Enter</kbd>"}${label}</button>`).join("")}</div>`:""}`;
    el.querySelector(".paper-prev").onclick=previousTalk;
    el.querySelector(".q-close").onclick=close;
    for(const b of el.querySelectorAll(".q-buttons [data-i]"))b.onclick=e=>{
      e.stopPropagation();
      if(!el.hidden&&el.contains(b)&&!el.classList.contains("closing"))actions[+b.dataset.i][1]();
    };
    el.hidden=false;
    if(opening)ui.openPanel();
    return el.querySelector(".pp-read");
  }
  const showPersonName=name=>field.byName.has(name)&&visibleName(name)&&field.byName.get(name).some(visibleRecord);
  const remembered=n=>memories({id:n.def.id,inSeason:season,saves:save,book,papers:post.data.letters,allow:showPersonName});
  const directory=peopleDirectory({
    post,people:npcs,panel:personPanel,get:id=>npcs.find(n=>n.def.id===id),
    st,state,known:knownPerson,here:unlocked,call:callName,where:requestContext.where,
    persist:canWritePost,wear:()=>ui.season?.()||initialSeason,season:()=>season,
    weather:()=>ui.weather?.(),hour:()=>ui.hour?.()??12,
    hint:n=>openingHint(n,doneCount(),unlocked(n),appearance(n)),remembered,notice:noticeLabel,
    count:friendCount,relation:n=>relations(friendCount(n)),
    distance:n=>photoDistance(n.mesh.position,ui.playerXZ?.()),
    allow:showPersonName,visibleRecord,byId:id=>field.byId.get(id),
    reported:(n,key,name)=>!!(book[name]&&!book[name].shown&&save[key]?.[n.def.id]?.done?.includes(name)),
    visible:n=>current(n)&&!clueOf(current(n),n).hidden,
    label:n=>st(n).paused?t(isManualPause(st(n))?"自分で中断":"自動休止"):
      state(n)==="found"?st(n).active:current(n)?requestLabel(current(n),n):"お願い",
    like(n){
      const name=profiles[n.def.id]?.favourite;
      if(!name||!showPersonName(name)||leaves.state(name)==="unknown")return null;
      const o=leaves.cover(name);
      return {name,record:o&&visibleRecord(o)&&leaves.available(o)?o:null};
    },
    gifts:n=>gifts.filter(g=>g.npc===n.def.id),gift:giftIcon,
    present:n=>talking===n,canRequest,busy,
    canReport:n=>state(n)==="found"&&friendTier(n)>=QUICK_REPORT_TIER&&canRequest(),
    report:reportFromLetter,
    offers:n=>!n.def.game&&canRequest()&&unlocked(n)&&!st(n).paused&&state(n)==="none"&&friendTier(n)>=1,
    options:(p,n,letter)=>fillOffers(p,n,true,letter),
    faceOptions:(p,n)=>fillOffers(p,n,false),
    story:n=>storyEntry(n)?storyStatus(n.def.id,storyProgress,friendCount(n)):null,
    storyEntry,
    resume(n,back){
      if(state(n)!=="active")return;
      talkOrigin=back;
      open(n,{pair:false});
    },
    begin(n,back){
      const entry=storyEntry(n);
      if(!entry||talking!==n)return;
      talkOrigin=back;
      entry.run();
    },
    journal(back,n){
      openJournal(back);
      if(n&&!journalEl.hidden)journal.focus(n.def.id);
    },
    map(n,back){
      const {x,z}=n.mesh.position;
      close();ui.openMap?.({x,z,r:14},back);
    },
    heading:()=>ui.journalGoal?.(),
    go(n){
      close();ui.guidePerson?.(n.def.id,knownPerson(n)?callName(n):"まだ会っていない人");
    },
  });
  // ---- グループで一緒にクエスト ----
  // 自分が受けているクエスト（グループの人に知らせる）
  let lastShared = "";
  const shareable = n=>unlocked(n) && state(n)==="active" && !clueOf(current(n),n).hidden;
  const courseReady = n=>shareable(n) && (st(n).hint || diffFor(n)==="first");
  // 既にミニマップに出ている範囲だけを開く。ヒントの使用や難しさは変えない。
  const canMapRequest=n=>courseReady(n)&&!discreet(current(n).name);
  const hidesParkedName = s=>!s.found && (hidesName(diff()) || maskedTask(s.challenge,s.trail?.kind));
  const parkedTitle = (s,name)=>hidesParkedName(s) ? t("名前を伏せたお願い") :
    getLanguage()==="ja" ? name : speciesName(all.get(name)?.[0],name);
  function questLimitHint() {
    return t("探索中の依頼は{n}件までです。生き物を見つけるか、依頼を中断すると次の依頼を受けられます。",{n:MAX_ACTIVE});
  }
  const canManage=()=>canRequest()&&!progressBeforePreview;
  const canHold=n=>canManage()&&!!st(n).active&&!st(n).paused&&st(n).story!==st(n).active;
  const resumeOptions=n=>({eligible:canManage()&&!!st(n).paused&&canResume(n,st(n),st(n).paused),manual:true});
  const resumeReason=n=>resumeBlock(save[season],st(n),MAX_ACTIVE,resumeOptions(n));
  function pauseHint(n) {
    const s=st(n);
    const label=excludedQuestLabel(all.get(s.paused),avoid);
    if (label) {
      if (hidesParkedName(s)) return t("「ゲーム設定」の「クエスト」で「苦手な生き物」を確認してください。");
      return t("続けたいときは「ゲーム設定」の「クエスト」で、「苦手な生き物」の「{group}」を外してください。",{group:t(label)});
    }
    const reason=resumeReason(n);
    if(reason==="full")return questLimitHint();
    if(reason==="same")return t("同じ生き物の依頼を報告すると再開できます。");
    if(reason)return t("今は対象の写真を確認できません。進み具合は残ります。");
    return s.found?t("もう見つけています。再開すると報告できます。"):t("写真と回答を残したまま、続きから探せます。");
  }
  // 班へのお知らせは従来どおり5件まで。物語の依頼より、通常の探索を優先する。
  const activeList=()=>npcs.filter(shareable)
    .sort((a,b)=>Number(st(a).active===st(a).story)-Number(st(b).active===st(b).story))
    .slice(0,MAX_ACTIVE).map(n=>({n:current(n).name,r:n.def.name,lv:level(n),h:!!st(n).hint}));
  function shareActive() {
    const list = activeList();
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
    const left = npcs.filter(courseReady).map((n) => ({ n, q: current(n) }));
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
  function coopFound(name, by, mine) {
    if (!coop || !coop.ns.includes(name) || coop.found[name]) return;
    coop.found[name] = by;
    if (mine?.name===name) (coop.photos ||= {})[name]=mine;
    const done = coop.ns.filter((k) => coop.found[k]).length;
    if (done >= 3) {
      const added = [];
      for (const k of coop.ns) if (!book[k] && groupOfName.has(k)) {
        const mine=coop.photos?.[k];
        book[k]={t:Date.now(),npc:null,n:0,coop:true,...(mine?{o:mine.id}:{by:coop.found[k]})};
        leaves.register(k,mine,"coop",true);
        added.push(k);
      }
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
  let warmEl = null, warmLevel = 0;
  function showWarm(k) {
    if (k == null) { if (warmEl && !warmEl.hidden) warmEl.hidden = true; return; }
    if (!warmEl) {
      warmEl = document.createElement("div"); warmEl.className = "q-warm"; warmEl.setAttribute("role", "status");
      // スマホは、左上の列のクエストの一覧のすぐ上に置く（画面の上のまん中は、ほかの表示とぶつかるので使わない）
      if (ui.touch && logEl.parentElement) logEl.before(warmEl); else document.body.append(warmEl);
    }
    const lv = Math.min(5, 1 + Math.floor(k * 5));
    if (warmEl.hidden) warmEl.hidden = false;
    if (lv === warmLevel) return;
    warmLevel = lv;
    const word = lv >= 5 ? "すぐ近く" : lv >= 4 ? "あたたかい" : lv >= 2 ? "少しあたたかい" : "まだつめたい";
    warmEl.innerHTML = `<span>${word}</span><i>${"<b></b>".repeat(lv)}${"<em></em>".repeat(5 - lv)}</i>`;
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
      if (!(s.hint || diffFor(n) === "first")) continue;
      const a = hintArea(n);
      if (Math.hypot(px - a.x, pz - a.z) > a.r) { inCircle.delete(n.def.id); continue; }
      if (!inCircle.has(n.def.id)) {
        inCircle.set(n.def.id, now);
        if (!s.inSaid) { s.inSaid = true; persist(); ui.showToast(`ヒントの丸に入ったよ。目印を探してみよう`,3000,noticeSlot(n)); }
      } else if (!s.sh && now - inCircle.get(n.def.id) >= SHRINK_MIN * 60000) {
        // 丸の中の記録のうち、中心にいちばん近いものと、もとの中心のまん中を新しい中心にする（その記録は必ず中に入る）
        const inside = q.records.filter((o) => Math.hypot(o.x - a.x, o.z - a.z) <= a.r);
        const o = (inside.length ? inside : q.records).reduce((b, x) => (Math.hypot(x.x - a.x, x.z - a.z) < Math.hypot(b.x - a.x, b.z - a.z) ? x : b));
        const cx = (o.x + a.x) / 2, cz = (o.z + a.z) / 2;
        s.sh = [Math.round(cx), Math.round(cz), Math.max(15, Math.round(Math.max(a.r / 2, Math.hypot(o.x - cx, o.z - cz) + 6)))];
        persist();
        ui.showToast(`なかなか見つからないね。ヒントの丸を小さくしたよ`,3200,noticeSlot(n));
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
    if(course?.stops.slice(course.i).some(stop=>!npcs.some(n=>n.def.id===stop.npc && courseReady(n) &&
      current(n).records.some(o=>o.x===stop.x && o.z===stop.z))))course=null;
    shareActive();
    const requests = npcs.filter(n => unlocked(n) && ["active","found"].includes(state(n)));
    requests.sort((a,b)=>Number(!!st(b).found)-Number(!!st(a).found));
    const ready=requests.filter(n=>st(n).found).length;
    if (ui.touch) {
      const n=requests[0], found=n && state(n)==="found", q=n && current(n);
      const picture=q && (found || clueOf(q,n).show) && !q.sample?.photoRestricted && q.sample?.photo;
      const name=q ? (found ? speciesName(q.sample,q.name) : requestLabel(q,n)) : "";
      const label=name ? (found ? name+"を報告" : name+"を探す") : t("クエスト");
      const thumb=picture ? `<img ${photoAttrs(picture,"32px")} alt="">` : icon(found?"check":"quest");
      let mobile=document.getElementById("t-quest");
      if(!mobile){
        mobile=document.createElement("button");
        mobile.id="t-quest";
        mobile.onclick=e=>{e.stopPropagation();toggleJournal();};
        document.getElementById("hud-bar").after(mobile);
      }
      mobile.classList.toggle("has-request",!!q);
      mobile.innerHTML=`${thumb}<span>${esc(label)}</span>${requests.length>1?"<b>+"+(requests.length-1)+"</b>":""}<i aria-hidden="true">›</i>`;
      const img=mobile.querySelector("img");
      if (img) img.onerror=()=>{
        // 季節や依頼の切り替えで置き換え済みの写真には触れない。
        if (img.parentElement !== mobile) return;
        img.insertAdjacentHTML("afterend",icon(found?"check":"quest"));
        img.remove();
      };
    }
    logEl.innerHTML = `<div class="ql-buttons"><button type="button" id="journal-btn">${icon("quest")} ${esc(t("クエスト"))} ${activeCount()}/${MAX_ACTIVE}${ready?" · "+esc(t("報告待ち"))+" "+ready:""}<kbd>J</kbd></button><button type="button" id="book-btn">${icon("book")} 野帳を開く<kbd>K</kbd></button></div>` + requests.slice(0,MAX_ACTIVE).map((n) => {
      const q = current(n), found = state(n) === "found";
      const label = t(found ? "{name}を見つけた。{person}に報告しよう" : "探す：{name}（依頼：{person}）", {
        name: found ? speciesName(q.sample,q.name) : requestLabel(q,n), person: getLanguage() === "ja" ? callName(n) : npcDisplayName(n.def),
      });
      const quick = found && friendTier(n) >= QUICK_REPORT_TIER ? `<button type="button" class="ql-report" data-report="${esc(n.def.id)}" data-ref="${Number(st(n).at)||0}">手紙で報告</button>` : "";
      return `<div class="${found ? "found" : ""}">${found ? icon("check") : icon("search")} ${esc(label)}${quick}</div>`;
    }).join("");
    logEl.querySelectorAll("[data-report]").forEach(b=>b.onclick=e=>{
      e.stopPropagation();
      if(!b.isConnected||!logEl.contains(b)||logEl.hidden)return;
      reportFromLetter(npcs.find(n=>n.def.id===b.dataset.report),b.dataset.ref,null);
    });
    logEl.querySelector("#journal-btn").onclick = (e) => { e.stopPropagation(); toggleJournal(); };
    logEl.querySelector("#book-btn").onclick = (e) => { e.stopPropagation(); toggleBook(); };
  }

  // ---- クエストの確認画面（J キー / クエストのボタン） ----
  // 受けているクエストの、いちばん近い目印までの距離（m）
  const nearestDist = (q) => { const p = ui.playerXZ?.(); if (!p) return null; return Math.round(Math.min(...q.records.map((o) => Math.hypot(o.x - p.x, o.z - p.z)))); };
  let journalSort = "near"; // near: 近い順 / taken: 受けた順
  const SEASON_LABEL = { spring: "春", summer: "夏", autumn: "秋", winter: "冬", all: "季節を決めない" };
  const journal=questJournal(journalEl,{
    people:npcs,st,esc,t,icon,max:MAX_ACTIVE,total:activeCount,season:()=>season,
    name:n=>parkedTitle(st(n),st(n).active||st(n).paused),who:n=>npcDisplayName(n.def),
    canHold,blocked:resumeReason,hint:pauseHint,limitHint:questLimitHint,manage:canManage,
    confirm:askConfirm,persist,close,talking:n=>talking===n&&!el.hidden&&!el.classList.contains("closing"),
    resume(n){
      const s=st(n);
      if(!resumeQuest(save[season],s,MAX_ACTIVE,resumeOptions(n)))return false;
      lowerDifficulty(s,diff());
      s.hintStart=Date.now();
      return true;
    },
    cancel:(n,period,name)=>storyProgress.cancel(n.def.id,period,name),
    clearNotice:n=>{ui.dismissToast?.(noticeSlot(n));inCircle.delete(n.def.id);},
    refresh(){renderLog();renderJournal();},
    notify:message=>ui.showToast(message,3800,"quest-activity"),
  });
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
        ${art ? scenePrint(art) : nearby ? illustration("compass") : icon("person")}
        <span><b>${title}</b><small>${what ? label+" ・ " : ""}${esc(placeName(spot))}</small></span>
        <span class="j-to">${going ? icon("close")+t("案内を終了") : icon("here")+(meters == null ? "" : meters+"m")}</span></button>`;
    };
    const closest = list.filter(n=>!st(n).paused && current(n)).sort((a,b)=>distance(a)-distance(b))[0];
    const line=(symbol,label,note)=>`${illustratedIcon(symbol)}<span><b>${esc(label)}</b><small>${esc(note)}</small></span>${icon("right")}`;
    return `<h3 data-j-more tabindex="-1">${empty?"次の依頼を選ぶ":"ほかの依頼"}</h3>
      ${empty && closest ? row(closest,true) : ""}
      <div class="j-routes">
        <button type="button" class="j-directions" data-j-main>${line("talk","メイン","シオリさんと歩く八つの章")}</button>
        <details class="j-directory"><summary>${line("person","通常の依頼","依頼主を選ぶ　"+list.length+"人")}</summary>
          ${friendOffers(waiting)}
          <button type="button" class="j-course-btn" data-j-advice>${icon("talk")} シオリさんに今週の分野を相談する</button>
          <div class="j-locations">${list.map(n=>row(n)).join("")||t("今はいないよ")}</div>
        </details>
        <details class="j-directory" data-j-special="${esc(closest?.def.id||"")}"><summary>${line("search","特別な依頼","生き物当て・別の年の写真・二地点を巡る")}</summary>
          ${closest?`<p>${esc(t("{place}で受けられるお願い。この人に{count}回報告して「{tier}」になると、ここでも受けられます。",{
            place:placeName(closest.where),count:FRIEND_TIERS[3][0],tier:t(FRIEND_TIERS[3][1]),
          }))}</p><div class="rq-options"></div>`:"いまは頼める人がいません。引き受けた依頼を確認してみよう。"}
        </details>
        <button type="button" class="j-directions" data-j-research>${line("telescope","研究プロジェクト","野帳の写真を比べて気づいたことを残す")}</button>
        ${notebook.seasons.allowed()?`<button type="button" class="j-directions" data-letter>${line("leaf","季節の依頼",notebook.seasons.info())}</button>`:""}
      </div>
      <details class="j-directory"><summary>${icon("compass")} 練習・クイズ・対戦の受付</summary>
        <div class="j-hosts">${npcs.filter(n=>n.def.game).map(n=>row(n)).join("")}</div></details>`;
  }
  function resumeJournal() {
    const restore=readingPlace(journalEl), origin=journalOrigin, restoreGroup=journal.remember();
    const weekly=journalEl.querySelector(".rq-days")?.open;
    return () => {
      openJournal(origin);
      restoreGroup();
      if(weekly) {
        const pane=journalEl.querySelector(".rq-days");
        if(pane){pane.open=true;openPicks(pane);}
      }
      restore(journalEl);
    };
  }
  function openPicks(pane) {
    const target=pane.querySelector(".rq-calendar");
    const hidden=maskedNames(),allowed=o=>visibleRecord(o)&&!hidden.has(o.name);
    const picks=suggestions(leaves,allowed);
    target.innerHTML=weeklyPicks(picks,ui.weeklyRecords(),o=>inSeason(o,season),name=>goList.includes(name),notebook.study.focus());
    target.onclick=e=>{
      const b=e.target.closest("button");
      if(!b || !target.contains(b))return;
      e.stopPropagation();
      const o=field.byId.get(Number(b.dataset.rowView||b.dataset.rowKeep));
      if(b.dataset.rowView && allowed(o)&&!maskedNames().has(o.name))return ui.showDetail(o,true);
      if(b.dataset.rowKeep && allowed(o)&&!maskedNames().has(o.name)) {
        if(addGo(o.name)){b.textContent="追加済み";b.setAttribute("aria-label",o.name+"を追加済み");b.disabled=true;}
        return;
      }
      const id=b.dataset.visitWeek;
      if(id==="focus")return from(resumeJournal(),()=>notebook.show("study/week"));
      if(id)from(resumeJournal(),()=>openBookAt(id==="season"||id==="go"?id:"new",null,id));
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
    const otherSeason = Object.entries(save).filter(([k]) => k !== season).flatMap(([k, by]) => npcs.filter((n) => by[n.def.id]?.active||by[n.def.id]?.paused)
      .map((n) => ({ k, n, name:parkedTitle(by[n.def.id],by[n.def.id].active||by[n.def.id].paused) })));
    const paused = npcs.filter((n) => st(n).paused).map((n) => ({ n, name: parkedTitle(st(n),st(n).paused) }));
    const waiting = npcs.filter((n) => !st(n).paused && unlocked(n) && state(n) === "none");
    const topic = notebook.study.focus();
    if (topic) waiting.sort((a,b)=>Number(current(b)?.sample?.iconic===topic)-Number(current(a)?.sample?.iconic===topic));
    const rare = npcs.filter((n) => n.def.unlockAfter && !revealed(n));
    const total = doneCount();
    journalEl.innerHTML = `<div class="j-head">${prevButton("j-back","<span>戻る</span>")}<b>${illustration("quest")} クエスト</b><span>${icon("medal")} ${esc(t("見つけた生き物 {count}種類", { count: speciesCount() }))}</span><button type="button" data-how aria-label="クエストの使い方">${icon("info")}</button><button type="button" class="j-close" aria-label="閉じる">${icon("close")}</button></div>
      ${journal.navigation(mine,paused)}
      ${!mine.length&&!paused.length ? guideRibbon("quest", ui.touch) : ""}
      ${parkedPhotos(requestContext)}
      ${journal.parked()}
      ${mine.length > 1 ? `<div class="j-sort" role="group" aria-label="並べ方"><button type="button" data-sort="near" class="${journalSort === "near" ? "on" : ""}" aria-pressed="${journalSort === "near"}">近い順</button><button type="button" data-sort="taken" class="${journalSort === "taken" ? "on" : ""}" aria-pressed="${journalSort === "taken"}">受けた順</button></div>` : ""}
      ${mine.length ? mine.map((n) => {
        const q = current(n), found = state(n) === "found", dist = distOf.get(n);
        const ts = shareable(n) && teamSpots.get(q.name);
        const clue=clueOf(q,n);
        const last=found && field.byId.get(st(n).fo) || q.sample;
        return `<div class="j-card j-task ${found ? "found" : ""}" data-quest-state="${journal.stage(n)}" data-quest-person="${esc(n.def.id)}" tabindex="-1">${clueImage(last,found?{show:true}:clue)}<div>
          <b>${found ? icon("check") : icon("search")} ${esc(found?speciesName(last,q.name):requestLabel(q,n))}</b>${found||!clue.hidden?`<i class="sci">${esc(q.sci||"")}</i>`:""}
          <p>${esc(t(found ? "見つけた！「{place}」のそばの{name}に報告しよう" : "依頼：{name}（「{place}」のそば）", {
            name: found && getLanguage() === "ja" ? callName(n) : npcDisplayName(n.def), place: placeName(n.where),
          }))}</p>
          ${found?requestCredit(last):clueCredit(last,clue)}
          </div><div class="j-action">
          ${found?`<button type="button" class="rq-next" data-j-go="${esc(n.def.id)}">${icon("here")} 報告先へ案内</button>`:""}
          ${found && friendTier(n) >= QUICK_REPORT_TIER ? `<button type="button" class="j-report" data-report="${esc(n.def.id)}" data-ref="${Number(st(n).at)||0}">${icon("letter")||icon("book")} 手紙で報告する（${esc(callName(n))}となかよしだから）</button>` : ""}
          ${!found && canMapRequest(n) ?
            `<button type="button" class="rq-next j-area" data-j-area="${esc(n.def.id)}">${icon("map")}<span>地図で黄色い円を見る${dist!=null?`<small>最寄りの目印まで 約${dist}m</small>`:""}</span></button>` :
            !found && dist!=null ? `<p class="j-dist">${icon("here")} いちばん近い目印まで 約${dist}m</p>` : ""}
          ${found||clue.show?ui.askShiori?.(last,true)||"":""}
          ${canHold(n)?`<button type="button" data-hold-request="${esc(n.def.id)}">${icon("pause")} ${esc(t("中断する"))}</button>`:""}
          ${!found && ts ? `<p class="j-teamspot">${icon("online")} ${esc(withSan(ts.by))}が見つけてくれた場所（${agoText(ts.t)}）が、地図に黄色い小さな円で出ています。そこへ行って、近くで観察しよう</p>` : ""}
          ${!found && st(n).eased && diffMode === "auto" ? `<p class="j-eased">${icon("star")} なかなか見つからないので、ヒントを増やしたよ（いまの難しさ「${esc(difficultyName(diffFor(n)))}」）</p>` : ""}
          ${found ? "" : `<details class="j-clues"${mine.length===1?" open":""}><summary>手がかり<small>${esc(difficultyName(diffFor(n)))}</small>${findTag(q.name)}</summary>${hintPips(q, n)}<ul>${hints(q, st(n).hint, level(n), diffFor(n), n)}</ul></details>${st(n).hint || diffFor(n) === "first" ? "" : `<button type="button" class="j-hint" data-npc="${esc(n.def.id)}">${icon("map")} ヒント：地図に場所を出す<small>使うと、この人のむずかしさの上がり方がゆっくりになります</small></button>`}`}</div></div>`;
      }).join("") : ""}
      ${(() => {
        const active = mine.filter(courseReady);
        if (course) {
          return `<h3>${icon("here")} 散歩のコース</h3><ol class="j-course">${course.stops.map((s, j) => `<li class="${j < course.i ? "done" : j === course.i ? "now" : ""}"><b>${esc(s.n)}</b><small>${j === course.i ? `次の地点。着いたら ①見る ②「${esc(noticeHint(s.n))}」に気づく ③記録する` : j < course.i ? "見つけた" : ""}</small></li>`).join("")}</ol><button type="button" class="j-course-btn" data-course="stop">コースをやめる</button>`;
        }
        return active.length >= 2 ? `<button type="button" class="j-course-btn" data-course="make">${icon("here")} 受けているクエストを、近い順にまわる散歩コースを作る</button>` : "";
      })()}
      ${coop ? `<h3>${icon("online")} 協力クエスト（${esc(withSan(coop.by))}が開始）</h3><ul class="j-coop">${coop.ns.map((k) => `<li class="${coop.found[k] ? "done" : ""}">${coop.found[k] ? icon("check") : icon("search")} ${esc(k)}${coop.found[k] ? `<small>${esc(coop.found[k] === "あなた" ? "あなた" : withSan(coop.found[k]))}が見つけた</small>` : ""}</li>`).join("")}</ul>`
        : ui.inGroup?.() ? `<button type="button" class="j-course-btn" data-coop="1">${icon("online")} グループで協力クエストを始める（近くの3種を、だれかが見つければOK）</button>` : ""}
      ${otherSeason.length ? `<h3>${esc(t("ほかの季節の依頼"))}</h3><ul class="j-paused">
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
      ${mine.length ? `<details class="j-recap"><summary>${illustration("notes")}お願いの進め方</summary>${guideRibbon("quest", ui.touch)}</details>` : ""}
      ${journalDirections(waiting, !mine.length)}
      ${canRequest()?`<details class="rq-park rq-days"><summary>${icon("leaf")} 今週、学内で探したい生き物</summary><div class="rq-calendar"></div></details>`:""}
      <p class="j-rare">${icon("star")} ほかにも、ときどきしか現れない人や、ひみつの人がいるみたい…</p>
      <p class="j-help"><kbd>Esc</kbd> 戻る　<kbd>J</kbd> 閉じる</p>`;
    connectParked(journalEl,requestContext,o=>ui.showDetail(o,true));
    const daily=journalEl.querySelector(".rq-days");
    // 復帰時は resumeJournal が先に中身と開き具合を戻す。遅れて届く toggle で上書きしない。
    if(daily)daily.ontoggle=()=>{
      const calendar=daily.querySelector(".rq-calendar");
      if(!daily.open)calendar.replaceChildren();
      else if(!calendar.firstChild)openPicks(daily);
    };
    for(const panel of journalEl.querySelectorAll("[data-next-request]")) {
      const n=waiting.find(n=>n.def.id===panel.dataset.nextRequest);
      panel.ontoggle=()=>{if(n&&panel.open)fillOffers(panel.querySelector(".rq-options"),n,true);};
    }
    place?.(journalEl);
    journalEl.querySelector(".j-back").onclick = journalBack;
    journalEl.querySelector(".j-close").onclick = (e) => { e.stopPropagation(); closeJournal(); };
    journalEl.querySelector("[data-how]").onclick = e => { e.stopPropagation(); ui.how?.("quest"); };
    journalEl.querySelector("[data-j-main]").onclick=e=>{
      e.stopPropagation();
      const back=resumeJournal();
      closeJournal(true);
      ui.openShiori(back,"request");
    };
    journalEl.querySelector("[data-j-research]").onclick=e=>{
      e.stopPropagation();
      from(resumeJournal(),()=>notebook.show("study/projects"));
    };
    const special=journalEl.querySelector("[data-j-special]");
    special.ontoggle=()=>{
      if(!special.open)return;
      const n=waiting.find(n=>n.def.id===special.dataset.jSpecial);
      if(n)fillOffers(special.querySelector(".rq-options"),n,true,null,true);
    };
    for(const b of journalEl.querySelectorAll("[data-j-area]"))b.onclick=()=>{
      const n=npcs.find(x=>x.def.id===b.dataset.jArea);
      if(!n||!canMapRequest(n))return;
      const back=resumeJournal();
      closeJournal(true);
      ui.showQuestArea(requestLabel(current(n),n),hintArea(n),back);
    };
    for (const b of journalEl.querySelectorAll("[data-j-go]")) b.onclick = e => {
      e.stopPropagation();
      const n = npcs.find(x=>x.def.id===b.dataset.jGo);
      if (!n) return;
      // 未対面なら、行き先に「まだ話していない人」ではなく一覧と同じ場所を使う。
      const call = n.def.game || met.has(n.def.id)
        ? (getLanguage() === "ja" ? withSan(callName(n)) : npcDisplayName(n.def))
        : placeName(n.where);
      closeJournal();
      ui.guidePerson?.(n.def.id, call);
    };
    journalEl.querySelector("[data-j-advice]")?.addEventListener("click",e=>{e.stopPropagation();from(resumeJournal(),()=>notebook.show("study/week"));});
    journalEl.querySelector("[data-letter]")?.addEventListener("click",e=>{e.stopPropagation();from(resumeJournal(),()=>notebook.show("letters"));});
    journal.connect();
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
    journalEl.querySelectorAll("[data-report]").forEach(b=>b.onclick=e=>{
      e.stopPropagation();
      if(!b.isConnected||!journalEl.contains(b)||journalEl.hidden)return;
      reportFromLetter(npcs.find(n=>n.def.id===b.dataset.report),b.dataset.ref,resumeJournal());
    });
    journalEl.querySelectorAll("[data-sort]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); journalSort = b.dataset.sort; renderJournal(); }));
    journalEl.querySelectorAll(".j-hint").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      const n = npcs.find((x) => x.def.id === b.dataset.npc);
      if (n) { useMapHint(n); renderJournal(); }
    }));
  }
  function toggleJournal() { if (journalEl.hidden) openJournal(); else closeJournal(); }
  function openJournal(origin = null) {
    const hint = firstQuestHint(ui.walk);
    if (hint) { ui.showToast(hint, 3600); return; }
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
  ui.bindGuide?.(bookEl);
  // スマホの目次を開いているとき: 目次の外（本文）を押したら、本文の操作はせずに目次だけを閉じる。Esc でも閉じる
  bookEl.addEventListener("click", (e) => {
    if (!bookEl.classList.contains("toc-open") || e.target.closest(".fb-sections, .fb-menu")) return;
    e.stopPropagation(); e.preventDefault();
    setToc(false);
  }, true);
  bookEl.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && bookEl.classList.contains("toc-open")) { e.stopPropagation(); e.preventDefault(); setToc(false); }
    if (!e.target.matches(".fb-sec[data-sec], .fb-sec[data-book-investigation]")) return;
    const tabs = [...bookEl.querySelectorAll(".fb-sec[data-sec], .fb-sec[data-book-investigation]")];
    const i = tabs.indexOf(e.target);
    const next = { ArrowUp:i-1, ArrowDown:i+1, ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:tabs.length-1 }[e.key];
    if (!Number.isInteger(next)) return;
    e.preventDefault();
    e.stopPropagation();
    tabs[(next+tabs.length)%tabs.length].focus();
  });
  // 名前 → 写真のある記録（季節に関係なく探す）
  const calendar = campusCalendar(obs);
  const recordPeriod=recordWindow(calendar,fetched);
  const publicRecords = name => calendar.get(name)?.records || [];
  const located = o => Number.isFinite(o.x) && Number.isFinite(o.z);
  const sampleOf = name => {
    const list = publicRecords(name);
    return list.find(o => o.grade === "research" && o.photo) || list.find(o => o.photo);
  };
  const npcName = (id) => npcs.find((n) => n.def.id === id)?.def.name || "";
  let bookPage = null; // 種のページを開いているときは、その名前
  // ---- 図鑑としての集計: 大学で記録された種（季節に関係なく。写真があり、和名で種まで分かっているもの） ----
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
  // 学内で探せる記録数だけを使う。地域全体の件数は参考資料として別に示す。
  const findability=new Map(field.names.map(name=>[name,String(field.level(name))])), hokkaidoOf=new Map();
  let lowGroups = [];
  const GROUP_JA = { Plantae: "植物", Aves: "鳥", Insecta: "昆虫", Arachnida: "クモのなかま", Mollusca: "貝・カタツムリのなかま", Fungi: "きのこ", Amphibia: "カエルなどの両生類", Reptilia: "ヘビ・トカゲなどの爬虫類", Mammalia: "けもの（哺乳類）", Actinopterygii: "魚" };
  const pc = (x) => `${x >= 0.1 ? Math.round(x * 100) : (x * 100).toFixed(1)}%`;
  const lowGroupsHtml = () => lowGroups.length ? `<div class="fb-low"><b>${icon("search")} 記録が少ないなかま</b>
    <p>北海道全体の iNaturalist の記録とくらべて、この大学ではまだ記録が少ないなかまです。ここを記録すると、大学の生き物の様子がもっと分かるようになります。</p>
    <ul>${lowGroups.map((r) => `<li><b>${esc(GROUP_JA[r.g])}</b>：北海道では記録の ${pc(r.hs)}、大学では ${pc(r.cs)}</li>`).join("")}</ul></div>` : "";
  fetch("data/hokkaido-counts.json").then((r) => r.json()).then((d) => {
    for (const [name, list] of recsByName) {
      const h = d.counts?.[list[0].spId || list[0].taxonId];
      if (h != null) hokkaidoOf.set(name, h);
    }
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
  }).catch(() => {});
  const findTag = (name) => { const k = findability.get(name); return k ? `<span class="q-find" title="学内の目印が少ないほど大きな数字です。実際の希少度とは異なります">探しにくさ ${k} / 5</span>` : ""; };
  const habitatsOfName = new Map();
  const recordPlace=new Map();
  const searchTextOfName = new Map();
  for (const [name, list] of recsByName) {
    const counts = {}, set = new Set();
    for (const o of publicRecords(name)) {
      if (!located(o)) continue;
      const h = habitatOfPoint(o.x, o.z);
      recordPlace.set(o.id,h);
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
  const makeAtlas=data=>createAtlas(leaves,o=>recordPlace.get(o.id)||"other",data,entries=>{
    if(!progressBeforePreview&&!ui.walk?.event){writeProgress(entries);requestAwards();}
  });
  let atlas=makeAtlas();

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
    writeProgress({[BINGO_SEEN_KEY]:JSON.stringify(bingoSeen)});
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
    if (changed && (progressBeforePreview||ui.walk?.event)) try { best = JSON.parse(localStorage.getItem(bestKey) || "{}"); } catch { best = {}; }
    else if (changed) writeProgress({[bestKey]:JSON.stringify(best)});
    return out;
  }
  const achieved = badgeLevels;
  // これまでに届いたランクも下限として使う。全種登録は現在または過去の野帳だけで判定する。
  function minimumRank(lv) {
    const xs = Object.entries(lv).filter(([id]) => id !== "foot").map(([, x]) => x);
    const sum = xs.reduce((a, x) => a + Math.min(x.old, x.oldMax), 0), max = xs.reduce((a, x) => a + x.oldMax, 0) || 1;
    return oldRank[Math.min(oldRank.length-1,Math.floor((sum/max)*oldRank.length))];
  }
  function rankOf() {
    const {species}=leaves.counts();
    return rankAt(species.got,species.total,!!leaves.data.milestones.species,Math.max(awards?.data.rank||0,legacyRank));
  }
  function makeAwards(raw=readHonours()){
    return honours({raw,evaluate:achievements,priorGift:key=>key.startsWith("shiori.")?ui.priorGift?.(key):notebook.earned(key),save(entries){
      if(!progressBeforePreview&&!ui.walk?.event)writeProgress(entries);
    }});
  }
  function assess() {
    if(!awards)return 0;
    pendingAwards=false;
    atlas.review();
    if(!progressBeforePreview&&!ui.walk?.event)creditStories(storyProgress,awards);
    let quiz=0,days=0;
    try {
      quiz=JSON.parse(readProgress("quizStats1"))?.totalCorrect||0;
      days=JSON.parse(readProgress("playDays"))?.length||0;
    } catch { /* 記録のあるものだけを数える */ }
    const people=npcs.map(friendCount).filter((v,i)=>v||!npcs[i].def.game);
    const gained=awards.refresh({book,leaves,atlas,minimum:legacyRank,people,contacts:people.length,
      met:met.size,reports:doneCount(),quiz,days,bingo:notebook.bingoStamps});
    const final=leaves.data.milestones.species;
    if(final&&canWritePost())post.invitation("shiori",final.n);
    if(canWritePost())finishGoal(awards);
    return gained;
  }
  function stampAction(key,n=1){
    if(progressBeforePreview||ui.walk?.event||!awards)return;
    awards.event(key,n);
    requestAwards();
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

  let filtersOpen = false, lastPage = null;
  let bookTab = "all"; // 図鑑で選んでいる分類（"all" はすべて）
  let bookQuery = ""; // 検索文字列
  const reader = createReader(storage);
  let bookFilter = reader.view === "missing" ? "unfound" : "found"; // 状態絞り込み: found | all | unfound | month
  let bookFind="all", orderBy="latest", treePath=[], slice="", countTab="volume", notePage=0, albumPage=0;
  let review=null, reviewGroup="";
  let publication={view:"list"};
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
  const weekPositions=new Map();
  const readingPage=()=>bookEl.querySelector(".lf-leaves")||bookEl.querySelector(".fb-page");
  function pageState() {
    const page = readingPage();
    return {
      bookSec,bookPage,bookTab,bookQuery,bookFilter,bookFind,bookHabitat,journalIndex,selectedMonth,dayPage,weekTab,weekPage,
      view:reader.view,hint:reader.hint,index:reader.index,notebook:notebook.snapshot(),filtersOpen,
      orderBy,treePath,slice,countTab,notePage,albumPage,review:review && structuredClone(review),reviewGroup,awardView,
      publication:structuredClone(publication),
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
    filtersOpen=!!s.filtersOpen;
    reader.setView(s.view,s.hint);
    ({orderBy,treePath,slice,countTab,notePage,albumPage,review,reviewGroup,awardView}=s);
    publication=s.publication;
    reader.index=s.index;
    notebook.restore(s.notebook);
    renderBook();
    const page = readingPage();
    if (!page) return;
    page.querySelectorAll("details").forEach((d,i)=>{ d.open=!!s.open[i]; });
    page.scrollTop = s.scroll;
  }
  const visibleName = name => !avoid.has(groupOf(name));
  const pages = createFieldbookPages({
    walk: ui.walk,
    esc, photoAttrs, record: bookRecord, visible: visibleName, canShowFirst:o=>visibleName(o.name)&&!avoid.has(o.iconic)&&!maskedNames().has(o.name), calendar, saved: name => goList.includes(name),canKeep:o=>canWritePost()&&visibleRecord(o),
  });
  const coverKey = "rakuno-fieldbook-cover";
  function resumeSection() {
    return SECTIONS.some(sec=>sec[0]===reader.last && showSection(sec)) ? reader.last : "zukan";
  }
  const shouldShowCover = () => ui.alwaysCover?.() === true;
  function photoPosition(value) {
    return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50;
  }
  function coverZoom() {
    return Number.isFinite(cover.zoom) ? Math.max(100, Math.min(300, cover.zoom)) : 100;
  }
  const coverColors = { green: "緑", paper: "白樺模様", cow: "牛柄", brown: "茶色" };
  let cover = { title: "", color: "green", species: "" };
  try {
    const saved = JSON.parse(readProgress(coverKey));
    if (saved && Object.hasOwn(coverColors, saved.color)) cover = saved;
  } catch { /* 読み込めないときは標準の表紙を使う */ }
  // 表紙には最近の印だけを一列に押す。合計には以前登録した種も含める。
  const MARK_ICON = { Plantae: "leaf", Aves: "star", Insecta: "flower", Fungi: "tree", Mammalia: "paw" };
  function coverMarksHtml() {
    const names = Object.keys(book).filter(visibleName).sort((a, b) => (book[a].t || 0) - (book[b].t || 0));
    if (!names.length) return "";
    const shown = names.slice(-8);
    return `<div class="fb-cover-marks"><span aria-hidden="true">${shown.map((n) => {
      const g = recsByName.get(n)?.[0]?.iconic;
      return `<span class="cm cm-${esc(MARK_ICON[g] ? g : "other")}">${icon(MARK_ICON[g] || "paw")}</span>`;
    }).join("")}</span><small>これまでに ${names.length}種</small></div>`;
  }
  function coverRecord(latest) {
    const favorite = cover.species || "";
    const favoriteRecord = visibleName(favorite) && (publicRecords(favorite).find(o => o.photo && o.photo === cover.photo) || sampleOf(favorite));
    if (favoriteRecord) return favoriteRecord;
    // 最初の案内では、報告した一枚をそのまま表紙にも置く。自分で選んだ表紙は残す。
    const first = ui.firstCover?.();
    if (first && visibleName(first.name)) {
      const record = publicRecords(first.name).find(o => o.id === first.id);
      if (record) return record;
    }
    const recent=(latest ?? recentPhotos(leaves,visibleName,1))[0];
    if(recent)return recent;
    const today = ui.todayPick?.()?.obs;
    return today && visibleName(today.name) && !maskedNames().has(today.name)
      ? publicRecords(today.name).find(o => o.id === today.id) : null;
  }
  function ownerTitle() {
    // 持ち主が付けた名前は、文ごとの自動翻訳に渡さない。
    const name = ui.bookOwner?.();
    return name ? t("{owner}の野帳", {owner:name==="ゲスト" ? t("ゲスト") : name}) : t("わたしの野帳");
  }
  const canMarkPage=name=>Object.hasOwn(book,name)&&visibleName(name)&&!book[name].shown;
  const paper=()=>bindingOf(notebook.outfit.binding,{canWear:o=>owns(awards,o),canVisit:canMarkPage});
  function bindery({key,returnTo}={}){
    if(pendingAwards)assess();
    const current=awards;
    bindBook({outfit:notebook.outfit,a:current,title:ownerTitle(),cover:cover.color,record:coverRecord(),
      x:photoPosition(cover.x),y:photoPosition(cover.y),zoom:coverZoom()/100,canVisit:canMarkPage,
      names:()=>Object.keys(book).filter(canMarkPage).map(name=>({name,loved:!!leaves.data.favorites[name]}))
        .sort((a,b)=>b.loved-a.loved||a.name.localeCompare(b.name,"ja")),
      ok:()=>!progressBeforePreview&&!ui.walk?.event&&awards===current,
      key,returnTo(saved){
        if(!bookEl.hidden&&bookSec==="cover"){
          restorePage(pageState());
          bookEl.querySelector("[data-bind]")?.focus({preventScroll:true});
        }
        returnTo?.();
        if(saved)ui.showToast("野帳の装丁を替えました",1500);
      }});
  }
  function bookCoverHtml(latest) {
    const record = coverRecord(latest);
    const b=paper();
    const title=b.title||ownerTitle();
    const rank = awards?.label || notebook.outfit.title() || ui.bookTitle?.();
    return `<div class="fb-cover fb-cover-${b.fabric?"custom":cover.color}"${notebook.outfit.attrs(b)}${bookAttrs(b)}>
      <span class="wx-cover-texture" aria-hidden="true"><i></i></span>
      ${bookTrims(b)}
      <h3 translate="no">${icon("leaf")} ${esc(title)}</h3>
      ${rank ? `<p class="fb-cover-rank" translate="no">${esc(t("称号　{title}", {title:t(rank)}))}</p>` : ""}
      ${record?.photo ? `<figure>
        <button type="button" class="fb-cover-photo" aria-label="表紙をめくる">
          <span class="fb-photo-wait" aria-hidden="true">${icon("leaf")}</span>
          <img style="--photo-anchor:${photoPosition(cover.x)}% ${photoPosition(cover.y)}%; --photo-zoom:${coverZoom() / 100}" alt="${esc(speciesName(record, record.name))}" />
        </button>
        <figcaption>${esc(speciesName(record, record.name))}${record.date ? `<small>学内での観察日 <time>${dayLabel(record.date)}</time></small>` : ""}</figcaption>
      </figure>` : ""}
      ${notebook.study.label(record)}
      ${notebook.seasons.strip()}
      <div class="fb-cover-actions">
        <button type="button" class="fb-open-cover">${icon("book")} 表紙をめくる</button>
        <button type="button" class="fb-settings-open" aria-label="表紙の設定"${progressBeforePreview||ui.walk?.event?" hidden":""}>${icon("settings")}</button>
        <details class="fb-cover-info"><summary aria-label="表紙の情報と操作">${icon("info")}</summary>
          <div class="fb-cover-info-panel">
            ${record?.photo ? `<p>${esc(speciesName(record, record.name))}${record.date ? `<br>${esc(record.date)}` : ""}</p>${requestCredit(record,true)}` : "<p>写真図鑑の写真を選んで、表紙に飾れます。</p>"}
          </div>
        </details>
      </div>${coverMarksHtml()}</div>`;
  }
  function coverEditorHtml() {
    return `<dialog class="fb-cover-editor" aria-label="表紙の設定">
      <header><button type="button" class="fb-settings-close">${icon("back")} 戻る</button><b>表紙の設定</b><button type="button" class="fb-settings-exit" aria-label="閉じる">${icon("close")}</button></header>
      <form>
      <div class="fb-framing-stage">
        <div class="fb-framing-preview" aria-label="写真の位置と拡大率を調整"></div>
        <div class="fb-frame-credit" translate="no"></div>
        <p class="fb-framing-help">${ui.touch?"指で移動、2本の指で拡大・縮小":"ドラッグで移動、ホイールで拡大・縮小"}</p>
        <label class="fb-cover-zoom">拡大<input type="range" name="zoom" aria-label="写真の拡大率" min="100" max="300" value="${coverZoom()}"><output>${coverZoom()}%</output></label>
        <details class="fb-adjust"><summary>位置を細かく調整</summary>
          <label>左右 <input type="range" name="x" min="0" max="100" value="${photoPosition(cover.x)}"></label>
          <label>上下 <input type="range" name="y" min="0" max="100" value="${photoPosition(cover.y)}"></label>
        </details>
      </div>
      <div class="fb-framing-picks">
      <h3>${illustration("photo")}表紙の一枚</h3>
      ${paper().fabric?"<small>装丁の素材を外すと、下の色を使います。</small>":""}
      <label>色 <select name="color">${Object.entries(coverColors).map(([key, label]) =>
        `<option value="${key}" ${cover.color === key ? "selected" : ""}>${label}</option>`).join("")}</select></label>
      <label>検索 <input type="search" name="query" placeholder="種名の一部でも"></label>
      <details class="fb-group-filter"><summary>分類で絞る <span>すべて</span></summary>
        <div class="fb-cover-groups" role="group" aria-label="分類群"></div>
      </details>
      <small class="fb-cover-matches" aria-live="polite"></small>
      <label>生き物 <select name="species"><option value="">今日の一枚</option>${[...calendar.keys()].filter(name => visibleName(name) && sampleOf(name)).sort((a, b) => a.localeCompare(b, "ja")).map((name) =>
        `<option value="${esc(name)}" ${cover.species === name ? "selected" : ""}>${esc(speciesName(sampleOf(name), name))}</option>`).join("")}</select></label>
      <label>写真 <select name="photo"></select></label>
      <details class="fb-presets"><summary>${illustration("album")}表紙を保存・呼び出す</summary>
      <label>保存した表紙 <select name="preset"></select></label>
      <label>表紙の名前 <input name="presetName" maxlength="24"></label>
      <div class="fb-preset-actions"><button type="button" class="fb-preset-save">名前を付けて保存</button><button type="button" class="fb-preset-delete">削除</button></div>
      <p role="status"></p></details>
      </div>
      </form>
    </dialog>`;
  }
  function wireBookCover() {
    const openIndex = () => changeBookSection("zukan");
    const owner=bookEl.querySelector("[data-book-owner]");
    if(owner){
      ui.ownerPicture(owner.querySelector("canvas"));
      owner.onclick=()=>ui.observerCard(putBookAside("[data-book-owner]"));
    }
    bookEl.querySelector(".fb-cover").onclick = event => {
      if (!event.target.closest("button, .fb-cover-info")) openIndex();
    };
    bookEl.querySelector(".fb-open-cover").onclick = openIndex;
    bookEl.querySelector("[data-bind]").onclick=()=>bindery();
    bookEl.querySelector("[data-present]").onclick=e=>{
      const record=coverRecord();
      const b=paper();
      presentCover({
        button:e.currentTarget, binding:b, color:cover.color, attrs:notebook.outfit.attrs(b),
        title:b.title||ownerTitle(), rank:awards?.label||notebook.outfit.title()||ui.bookTitle?.(),
        record, label:record ? speciesName(record,record.name) : "",
        anchor:`${photoPosition(cover.x)}% ${photoPosition(cover.y)}%`, zoom:coverZoom()/100,
        counts:leaves.counts(),
      });
    };
    const heldPage=bookEl.querySelector("[data-pressed-page]");
    if(heldPage)heldPage.onclick=()=>{
      const name=paper().page;
      if(name&&canMarkPage(name))openSearchPage(name);
    };
    const photo = bookEl.querySelector(".fb-cover-photo");
    if (photo) {
      photo.onclick = openIndex;
      printCoverPhoto(photo,coverRecord()?.photo);
    }
    bookEl.querySelector(".fb-settings-open").onclick = () => {
      if(progressBeforePreview||ui.walk?.event)return;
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
      if(!records.length)fields.photo.add(new Option("自動で選択",""));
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
      const count=species.options.length-1;
      dialog.querySelector(".fb-cover-matches").textContent=!count?"該当する生き物がいません。名前や分類を変えてみてください。":
        group||query?`生き物の候補　${count}種`:"";
      listPhotos();
    }
    const groupBar = dialog.querySelector(".fb-cover-groups");
    for (const key of ["", ...new Set(options.slice(1).map((option) => groupOf(option.value)))]) {
      const button = document.createElement("button");
      button.type = "button";
      button.title = key ? ui.groupName?.({ group: key }) || key : "すべての分類群";
      button.innerHTML=(icons[key]?icon(icons[key]):"")+esc(key?button.title:"すべて");
      button.setAttribute("aria-label", button.title);
      button.setAttribute("aria-pressed", String(!key));
      button.onclick = () => {
        group = key;
        dialog.querySelector(".fb-group-filter summary span").textContent=key?button.title:"すべて";
        for (const item of groupBar.children) item.setAttribute("aria-pressed", String(item === button));
        filterSpecies();
      };
      groupBar.append(button);
    }
    listPhotos();
    const presetsKey = "rakuno-fieldbook-presets";
    let presets = [];
    try {
      const saved = JSON.parse(readProgress(presetsKey));
      if (Array.isArray(saved)) presets = saved.filter(o=>typeof o?.name==="string"&&Object.hasOwn(coverColors,o?.cover?.color));
    } catch { /* 空の表紙一覧から始める */ }
    function refreshPresets(selected = "") {
      fields.preset.replaceChildren(new Option("選択してください", ""), ...presets.map((item) => new Option(item.name, item.name)));
      fields.preset.value = selected;
      dialog.querySelector(".fb-preset-delete").disabled = !selected;
    }
    function reportSave(saved,message="") {
      form.querySelector("[role=status]").textContent = saved ? message :
        "端末に保存できません。閉じる前に「散歩のデータ」からファイルに書き出してください。";
    }
    function savePresets(next, selected) {
      if(progressBeforePreview||ui.walk?.event)return;
      presets = next;
      refreshPresets(selected);
      reportSave(writeProgress({[presetsKey]:JSON.stringify(next)}),selected?"表紙の一覧に保存しました。":"一覧から削除しました。");
    }
    refreshPresets();
    dialog.querySelector(".fb-preset-save").onclick = () => {
      const name = fields.presetName.value.trim();
      if (!name) {
        form.querySelector("[role=status]").textContent="保存する表紙の名前を入力してください。";
        fields.presetName.focus();return;
      }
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
      const record=coverRecord();
      dialog.querySelector(".fb-frame-credit").innerHTML=record?`<b>${esc(speciesName(record,record.name))}</b> ${photoSource(record)}`:"";
      const image = photoButton?.querySelector("img")?.cloneNode();
      if (image) image.hidden=false;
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
    let bindingChanged=false;
    form.addEventListener("input", (event) => {
      let name = event.target.name;
      if (name === "query" || name === "presetName" || progressBeforePreview || ui.walk?.event) return;
      if (name === "preset") {
        const preset = presets.find((item) => item.name === fields.preset.value);
        refreshPresets(fields.preset.value);
        if (!preset) return;
        cover = { ...preset.cover };
        fields.presetName.value = preset.name;
        group = "";
        dialog.querySelector(".fb-group-filter summary span").textContent="すべて";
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
      if (name === "species" || name === "preset") notebook.study.favorite(coverRecord());
      reportSave(writeProgress({[coverKey]:JSON.stringify(cover)}));
      if(!["x","y","zoom"].includes(name))coverRevision++;
      if(!bindingChanged){bindingChanged=true;stampAction("binding");}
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
  const bookLinks = createBookLinks({
    ui, esc, local:canWritePost, putBookAside, setToc, photoAttrs, art:bookArt,
    visible:o=>(visibleRecord(o) || firstNoteEntry()?.o===o) && !maskedNames().has(o.name),
    registered:o=>!!book[o.name] && leaves.available(o) || !!ui.walk?.reported && firstNoteEntry()?.o===o,
  });
  const bookChapters = [
    { id:"photos", name:"わたしの野帳", pages:[
      ["cover", "book", "表紙"], ["diary", "clock", "散歩日記"], ["zukan", "photo", "写真図鑑"],
      ["tally","chart","集めた記録"],["go", "walk", "見に行く"],
    ] },
    { id:"next", name:"振り返りと記念", pages:[
      ["albums","photo","アルバム"],
      ["season", "leaf", "季節の野帳"], ["study", "telescope", "見比べる"],
      ["review","search","写真で練習"], ["bingo", "star", "ビンゴ"],
      ["rank", "medal", "ランク"], ["stamp", "here", "スタンプ"],
    ] },
  ];
  const SECTIONS = bookChapters.flatMap(chapter => chapter.pages);
  // 210: 開発者モードで、タブを減らした野帳を試す（ビンゴはランクのタブの中から開く）
  let fewTabs = (() => { try { return localStorage.getItem("fewTabs") === "1"; } catch { return false; } })();
  // スタンプ帳はシオリさんから受け取った人の目次にだけ出す。
  const showSection = ([id]) => id === "bingo" ? !fewTabs : id !== "stamp" || ui.stampsOwned?.();
  // 見出しの「目次」で絵付きの章を開く。解放前のページは以前と同じ条件で除く。
  const chapterArt = {cover:"book",diary:"diary",zukan:"photo",tally:"chart",go:"boot",albums:"album",
    season:"season",study:"compare",review:"lens",bingo:"play",rank:"medal",stamp:"stamp"};
  function sectionCount(id) {
    if(id==="tally")return leaves.counts().records.got+"件";
    if(id==="albums")return Object.keys(leaves.data.albums).length+"冊";
    if (id === "diary") return (journalLength(book, visibleName)||(ui.walk?.reported&&firstNoteEntry()?1:0)) + (getLanguage() === "ja" ? "頁" : "");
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
      return `<button type="button" role="tab" aria-selected="${bookSec === id}" data-sec="${id}" class="fb-sec fb-sec-${id} ${bookSec === id ? "on" : ""}">${bookArt(chapterArt[id])}<span class="fb-sec-name">${name}</span>${n !== "" ? `<small>${n}</small>` : ""}</button>`;
    };
    const previous = lastPage && lastPage!==bookSec && SECTIONS.find(p=>p[0]===lastPage && showSection(p));
    const resume = previous ? `<button type="button" class="fb-continue" data-last-page>${bookArt(chapterArt[lastPage])} 続きから　${previous[2]}</button>` : "";
    // タブは一続き。見出しは押さなくても、矢印キーで別の章に進める。
    return `<nav class="fb-sections" role="tablist" aria-orientation="vertical" aria-label="野帳の目次" data-title="${t("目次")}">${resume}${bookChapters.map(chapter =>
      `<div class="fb-chapter" role="presentation" data-chapter="${chapter.id}">
        <span class="fb-chapter-title" aria-hidden="true">${t(chapter.name)}</span>
        ${chapter.pages.filter(showSection).map(p=>tab(p)+(p[0]==="zukan"?bookLinks.index():"")).join("")}
      </div>`).join("")}</nav>`;
  }
  // 紙面と操作処理は共用。相談、掲示板、班の窓には個人の野帳の目次を出さない。
  function currentDesk(section=bookSec, path=notebook.route) {
    if (section === "new") return ["board","学内の記録"];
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
    return `<button type="button" class="fb-back fb-previous" aria-label="前の画面に戻る">${icon("back")}<span>戻る</span></button>`;
  }
  const bookHead = () => {
    const desk = currentDesk();
    if (desk) return deskHead(desk);
    const cur = SECTIONS.find(([id]) => id === bookSec);
    const pageName = bookSec === "study" ? ({
      "souvenirs":"記念切手", "study/growth":"成長帳", "study/list":"登録した生き物", "study/projects":"研究", "study/outfit":"肩書き",
    })[notebook.route] : null;
    const title = `<b class="fb-title-book">${icon("book")} ${getLanguage()==="ja" ? esc(ui.bookOwner?.() || "わたし") + "の野帳" : t("野帳")}</b><b class="fb-title-sec">${bookPage ? "生き物の記録" : pageName || cur[2]}</b>`;
    return `<div class="fb-head">${backButton()}<button type="button" class="fb-menu" aria-label="目次を開く" aria-expanded="false">${icon("menu")}<b>${t("目次")}</b></button>
      ${!bookPage && (bookSec==="cover" || bookSec==="zukan") ? `<i class="fb-scene fb-scene-${bookSec}" aria-hidden="true"></i>` : ""}${title}
      <button type="button" class="fb-saved-link">${icon("walk")} 見に行く <span>${sectionCount("go")}</span></button>
      <button type="button" data-how aria-label="野帳の使い方">${icon("info")}</button>
      <button type="button" class="fb-close" aria-label="閉じる">${icon("close")}</button></div>${sectionTabsHtml()}`;
  };
  // 目次の開閉（閉じるときは 0.15 秒で引っこめる）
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
  let carryObserver;
  function wireBook() {
    wireTrips();
    for(const b of bookEl.querySelectorAll("[data-month-save]"))b.onclick=()=>{
      const o=field.byId.get(+b.dataset.monthSave);
      if(!canWritePost()||!visibleRecord(o)||maskedNames().has(o.name)||!addGo(o.name))return;
      b.textContent="追加済み";b.setAttribute("aria-label",o.name+"を追加済み");b.disabled=true;
      const count=bookEl.querySelector(".fb-saved-link span");
      if(count)count.textContent=sectionCount("go");
    };
    const pick=key=>{
      if(!canWritePost())return;
      if(key?.startsWith("paper."))return bindery({key,returnTo:()=>restorePage(pageState())});
      const back=putBookAside();
      if(!key)return ui.openShiori(back,"reward");
      ui.fitting({key,shop:true,returnTo:back});
    };
    for(const b of bookEl.querySelectorAll("[data-goal-open]"))b.onclick=()=>pick(b.dataset.goalOpen);
    bookEl.querySelector("[data-goal-clear]")?.addEventListener("click",()=>{
      if(canWritePost()&&awards.setGoal(""))restorePage(pageState());
    });
    for(const b of bookEl.querySelectorAll("[data-make-album]"))b.onclick=()=>{
      const id=+b.dataset.makeAlbum;
      const o=field.byId.get(id);
      if(o&&leaves.available(o)&&visibleName(o.name))moveAlbum(choosePages("","",[id]));
    };
    for(const b of bookEl.querySelectorAll("[data-award]"))b.onclick=()=>{
      rememberPage();
      notebook.reset();
      awardView=b.dataset.award;bookSec="rank";bookPage=null;
      renderBook();
    };
    const carry=bookEl.querySelector(".aw-history");
    if(carry) {
      carry.querySelector("[data-aw-read]").onclick=()=>{awards.dismiss();carry.remove();};
      // 表紙の下までスクロールして実際に読めたときだけ、次の表示を省く。
      if(typeof IntersectionObserver!=="undefined"){
        const first=awards;
        carryObserver=new IntersectionObserver(([e],observer)=>{
          if(e?.isIntersecting&&e.intersectionRatio>=.4&&carry.isConnected&&!bookEl.hidden&&first===awards){
            first.dismiss();observer.disconnect();
          }
        },{threshold:.4});
        carryObserver.observe(carry);
      }
    }
    if(awardView&&bookSec==="rank") {
      const hide=bookEl.querySelector("[data-title-hide]");
      if(hide)hide.onchange=()=>{awards.hide(hide.checked);ui.refreshTitle?.();};
      for(const b of bookEl.querySelectorAll("button[data-title]"))b.onclick=()=>{
        const scroll=bookEl.querySelector(".fb-page").scrollTop;
        if(!awards.title(awards.data.title===b.dataset.title?"":b.dataset.title))return;
        ui.refreshTitle?.();
        renderBook();
        const page=bookEl.querySelector(".fb-page");
        page.scrollTop=scroll;
        ui.showToast(awards.label?"称号を「"+awards.label+"」にしました":"称号を外しました",1800);
      };
    }
    bookEl.querySelector(".fb-close").onclick = (e) => { e.stopPropagation(); closeBook(); };
    bookEl.querySelector("[data-how]")?.addEventListener("click",e=>{e.stopPropagation();ui.how?.("book");});
    bookEl.classList.remove("toc-open", "toc-closing");
    const nav = bookEl.querySelector(".fb-sections");
    const menu = bookEl.querySelector(".fb-menu");
    bookEl.querySelector("[data-last-page]")?.addEventListener("click",()=>{
      const id=lastPage;
      if(resumeBook?.bookSec===id && !resumeBook.notebook.route) {
        rememberPage();
        restorePage(resumeBook);
        bookEl.querySelector(".fb-menu")?.focus({preventScroll:true});
      } else changeBookSection(id);
    });
    if (menu && !bookPage && ["zukan","cover","diary","go"].includes(bookSec)) {
      const links=[["zukan","写真図鑑"],["diary","散歩日記"],["go","見に行く"]];
      bookEl.insertAdjacentHTML("beforeend",`<nav class="fb-ribbons" aria-label="野帳のよく使うページ">${links.map(([id,label])=>
        `<button type="button" data-ribbon="${id}" ${id===bookSec?'aria-current="page"':""}>
          ${bookArt(chapterArt[id])}${label}${id==="go"&&sectionCount(id)?`<span>${sectionCount(id)}</span>`:""}
        </button>`).join("")}${bookLinks.ribbon()}</nav>`);
      for(const b of bookEl.querySelectorAll("[data-ribbon]")) b.onclick=()=>changeBookSection(b.dataset.ribbon);
    }
    bookLinks.wire(bookEl);
    if (menu) menu.onclick = (e) => { e.stopPropagation(); setToc(!bookEl.classList.contains("toc-open")); };
    bookEl.querySelectorAll(".fb-sec[data-sec]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); changeBookSection(b.dataset.sec); }));
    bookEl.querySelector(".fb-saved-link")?.addEventListener("click", () => changeBookSection("go"));
    bookEl.querySelector(".fb-back")?.addEventListener("click", goBackInBook);
    for (const b of bookEl.querySelectorAll("[data-ledger]")) b.onclick=()=>changeBookSection(b.dataset.ledger);
    if(bookSec==="tally" && !bookPage) {
      for(const b of bookEl.querySelectorAll("[data-count-tab]")) b.onclick=()=>{
        if(countTab===b.dataset.countTab)return;
        rememberPage();
        countTab=b.dataset.countTab;
        notePage=0;
        renderBook();
      };
      wirePager(bookEl,index=>{rememberPage();notePage=index;renderBook();});
      for(const b of bookEl.querySelectorAll("[data-slice]")) b.onclick=()=>{
        rememberPage();
        slice=b.dataset.slice;
        treePath=[];
        bookSec="zukan";bookTab=bookFind=bookHabitat="all";bookQuery="";
        bookFilter=["registered","photos","complete"].includes(slice)?"found":"all";
        reader.setView("album");
        renderBook();
      };
      for(const b of bookEl.querySelectorAll("[data-request-thanks]"))b.onclick=()=>{
        const id=b.dataset.requestThanks,back=returnToBook();
        closeBook(true);
        ui.openShiori(back,id?{thanks:id}:"request");
      };
      for(const b of bookEl.querySelectorAll("[data-field-note]"))b.onclick=()=>{
        const name=b.dataset.fieldNote;
        if(!book[name] || !visibleName(name))return;
        rememberPage();bookPage=name;albumPage=0;
        renderBook();
      };
    }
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
    if (!book[card.dataset.name]) return openSearchPage(card.dataset.name);
    readSpecies(card.dataset.name);
  });
  function readSpecies(name) {
    rememberPage();
    reader.mark(name);
    albumPage=0;
    bookPage = name;
    renderBook();
    bookEl.querySelector(".fb-back")?.focus({ preventScroll:true });
  }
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
    const from=bookPage, slot=bookSec==="bingo" && notebook.snapshot();
    restorePage(previous);
    const tile=slot?.route==="bingo/slot" && bookSec==="bingo" && bookEl.querySelectorAll(".wx-board .wx-tile")[slot.value];
    const origin=tile || from && bookEl.querySelector(`[data-name="${CSS.escape(from)}"]`);
    (origin || bookEl.querySelector(".fb-back"))?.focus({preventScroll:true});
  }
  function changeBookSection(next, animate = true) {
    if (next === bookSec && !bookPage && !notebook.route && !awardView &&
        (next!=="albums"||publication.view==="list")) { setToc(false); return; }
    rememberPage();
    awardView="";
    notebook.reset();
    dayPage=0;
    if(next==="review"){review=null;reviewGroup="";}
    if(next==="albums")publication={view:"list"};
    if(next==="zukan"){treePath=[];slice="";}
    bookSec = next;
    bookPage = null;
    renderBook();
    bookEl.scrollTop = 0;
    const tab = bookEl.querySelector(`.fb-sec[data-sec="${next}"]`);
    const focus = next === "cover" ? bookEl.querySelector(".fb-open-cover")
      : tab?.getClientRects().length ? tab : bookEl.querySelector(".fb-menu");
    focus?.focus({preventScroll:true});
    if(animate)turnPaper();
  }
  // 未発見の札では、ビンゴで自分が選んだ一枚を優先する。
  // 写真が非公開になったときや、後から同定が変わったときは同種の公開記録を使う。
  function unfoundRecord(name) {
    const mine=leaves.rows(name).find(o=>leaves.entry("seen",o)||leaves.entry("shared",o));
    if(mine)return mine;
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
    const selection=bookEl.querySelector(".fb-selection");
    const view=bookEl.querySelector(".reader-tabs [aria-pressed=true]");
    const criteria=[
      reader.view!=="album" && view?.textContent, bookQuery.trim(),
      bookTab!=="all" && bookEl.querySelector(".fb-class").selectedOptions[0]?.textContent,
      slice && sliceLabel(slice), ...active.map(b=>b.firstChild.textContent.trim())
    ].filter(Boolean);
    selection.hidden=!criteria.length;
    selection.querySelector("span").textContent=[...new Set(criteria)].join(" · ");
    const curMonth = currentMonth();
    const q = searchWord(bookQuery);
    const masked=maskedNames();
    let names;
    if (bookFilter === "found") {
      names = Object.keys(book);
    } else {
      const merged = new Set([...groupOfName.keys(), ...Object.keys(book)]);
      names = [...merged];
    }
    const filtered = names.filter((name) => {
      if (avoid.has(groupOf(name))) return false;
      if (!inSlice(leaves,name,slice))return false;
      if (bookFilter==="partial" && !(book[name] && leaves.rows(name).some(o=>!leaves.owns(o))))return false;
      if (bookFilter==="favorite" && !leaves.data.favorites[name])return false;
      if (bookFilter==="complete" && leaves.state(name)!=="complete")return false;
      if (bookFilter==="seen" && leaves.state(name)!=="seen")return false;
      if (bookFilter==="new" && !leaves.summary(name).added)return false;
      if (bookFilter==="shared" && leaves.state(name)!=="shared")return false;
      if (bookFilter === "unfound" && book[name]) return false;
      if (bookFilter === "month" && !calendar.get(name)?.counts[curMonth-1]) return false;
      if (bookTab !== "all" && groupOf(name) !== bookTab) return false;
      if (bookHabitat !== "all" && !habitatsOfName.get(name)?.set.has(bookHabitat)) return false;
      if (bookFind !== "all" && findability.get(name) !== bookFind) return false;
      if (q) {
        if (!book[name] && masked.has(name))return false;
        let txt = searchTextOfName.get(name);
        if (!txt) { const o = sampleOf(name); txt = toHira([name, speciesName(o, name), o?.nameEn, o?.sci].filter(Boolean).join(" ")); }
        if (!txt.includes(q) && !field.words.get(name)?.includes(q)) return false;
      }
      return true;
    });
    sortCollection(filtered, orderBy, {leaves, field, book, recsByName});
    const {rows,pager,page}=pageOf(filtered,reader.index);
    reader.index=page;
    const shownPictures=[];
    const textOnly=reader.view==="list";
    const cardFor = (name) => {
      const b = book[name];
      const o = b ? bookRecord(name) : unfoundRecord(name);
      if (b) {
        if(!textOnly && o?.photo)shownPictures.push(o);
        const note=b.shown ? "見せてもらった" : reader.view==="album" ? "" :
          reader.view==="guide" ? [ui.groupName?.(o),o?.sci].filter(Boolean).join(" · ") :
          b.t ? dayLabel(registrationDay(b.t))+" 登録" : "";
        return pages.card(name,{note,textOnly,large:reader.view==="album",photo:o,status:leaves.summary(name),favorite:leaves.data.favorites[name],
          physical:!!notebook.fieldDates[name]?.length,fresh:b.t>Date.now()-7*864e5 && !reader.seen.has(name)});
      }
      const hab=habitatsOfName.get(name);
      const ms=topMonths(publicRecords(name));
      const seen=bingoSeen[name], pic=o;
      const state=masked.has(name)?"unknown":leaves.state(name), hidden=state==="unknown";
      const hint=(reader.view==="missing" && reader.hint) || hidden || state==="named";
      if(!textOnly && !hint && pic?.photo)shownPictures.push(pic);
      const where=[hab && HABITAT_LABEL[hab.primary],ms.length ? monthNames(ms)+"に記録" : ""].filter(Boolean).join(" · ");
      const label=hidden ? (ui.groupName?.(o) || "学内の生き物")+"　No."+String(field.names.indexOf(name)+1).padStart(3,"0") : speciesName(o,name);
      if(textOnly)return `<button type="button" class="fb-card fl-ruled" data-unfound="${esc(name)}">
        <span><b>${esc(label)}</b><small>${esc(where || "学内に記録あり")}</small></span>
        <span class="fl-row-count">${leafLabels[state]}</span></button>`;
      return `<button type="button" class="fb-card fb-print fb-unfound" data-unfound="${esc(name)}">
        <span class="fb-frame">${icon(hint?"search":"photo")}${!hint && pic?.photo ? `<img data-preview="${esc(pic.photo)}" ${photoAttrs(pic.photo,"(max-width:520px) 45vw, 182px","medium")} loading="lazy" decoding="async" alt="">` : ""}</span>
        <b>${esc(label)}</b><small>${leafLabels[state]}</small><small>${esc(where || "学内に記録あり")}</small>${seen?`<small>ビンゴで見た</small>`:""}</button>`;
    };
    const cards=reader.view==="family"?"":rows.map(cardFor).join("");
    const foundAll = Object.keys(book).length;
    const refined = q || slice || bookHabitat !== "all" || bookFind !== "all" || bookFilter !== "found";
    const complete = !slice && bookFilter==="unfound" && !q && bookHabitat==="all" && bookFind==="all" &&
      [...groupOfName].every(([name,group])=>book[name] || (bookTab!=="all" && group!==bookTab));
    const emptyMsg = complete ? (bookTab==="all" ? "野帳の全種類がそろいました！" : "この分類は全部そろいました！") : refined ? "条件にあう生き物は見つかりませんでした。検索や絞りこみを変えてみてね。"
      : esc(t("この分類は、まだ見つけていません。"));
    const kept = !filtered.length && !refined && !foundAll ? bookLinks.records(true) : "";
    resEl.innerHTML = filtered.length && reader.view==="family"?taxonomy(filtered,leaves,treePath,cardFor):filtered.length
      ? `<div class="reader-total"><span>${t("{count}種類", {count:filtered.length})}</span>${pager}</div><div class="fb-grid reader-${reader.view}${reader.view==="missing" && reader.hint?" reader-list":""}">${cards}</div>${pager}`
      : !refined && !foundAll ? kept + pages.firstPage(ui.walk?.reported && firstNoteEntry()?.o.name, !!kept) : `<p class="fb-empty">${emptyMsg}</p>`;
    if (reader.view === "album" && !refined && filtered.length === 1 && foundAll === 1 && ui.walk?.reported && !doneCount()) {
      resEl.insertAdjacentHTML("beforeend", `<button type="button" class="fb-next-step" data-first-desk="journal">${illustration("quest")}次の依頼を選ぶ</button>`);
    }
    if (kept) bookLinks.wire(bookEl);
    if(shownPictures.length)resEl.insertAdjacentHTML("beforeend",credits(shownPictures));
    for(const b of resEl.querySelectorAll("[data-branch],[data-ancestor]")) b.onclick=()=>{
      rememberPage();
      treePath=b.dataset.branch?[...treePath,b.dataset.branch]:treePath.slice(0,+b.dataset.ancestor);
      renderBookResults(true);
      resEl.closest(".fb-page").scrollTop=0;
    };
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
      openSearchPage(name);
    }));
  }
  function wireReview(allowed){
    const area=bookEl.querySelector(".fl-review");
    const chooser=area?.querySelector("[data-review-group]");
    if(chooser)chooser.onchange=()=>{reviewGroup=chooser.value;renderBook();};
    for(const thumb of area?.querySelectorAll(".fl-recall-photo img")||[]) {
      thumb.onerror=()=>{thumb.hidden=true;};
      if(thumb.complete&&!thumb.naturalWidth)thumb.onerror();
    }
    const img=area?.querySelector("figure img");
    if(img) {
      const problem=area.querySelector("[data-unavailable]");
      const options=area.querySelector(".fl-options");
      const paint=ok=>{
        problem.hidden=ok;
        img.parentElement.hidden=!ok;
        // 写真が見えないまま解答を押させない。読み直しと次の一枚は常に使える。
        if(options)options.hidden=!ok;
      };
      img.onerror=()=>paint(false);
      img.onload=()=>paint(true);
      if(img.complete)paint(!!img.naturalWidth);
    }
    for(const b of bookEl.querySelectorAll("[data-drill],[data-answer]"))b.onclick=()=>{
      const mode=b.dataset.drill;
      const q=review?.queue[review.i];
      if(mode==="reset")review=null;
      else if(mode==="next")review.i++;
      else if(mode==="retry"){if(img)img.src=img.src;return;}
      else if(mode==="whole")q.whole=true;
      else if(mode==="show")q.shown=true;
      else if(["quiz","hide","crop","review","season"].includes(mode)){
        rememberPage();
        review=practice(leaves,allowed,mode,reviewGroup);
      } else if(q) {
        const o=field.byId.get(q.id);
        const picked=q.options[+b.dataset.answer];
        const ok=mode==="yes" || picked===o?.name;
        if(!answer(leaves,review,ok))return;
        if(!ok && picked)q.wrong=picked;
        persistLeaves();
        if(ok)notebook.study.correct(o);
      }
      renderBook();
    };
  }
  function renderDates() {
    const diary = bookSec === "diary";
    const groups = diary && pages.days(book);
    if (diary) journalIndex = Math.min(journalIndex, Math.max(0, groups.length - 1));
    const memory=diary&&ui.walk?.reported&&firstNoteEntry();
    const note=memory&&!journalIndex&&!dayPage?firstNotePage(memory):"";
    const body = diary ? (!groups.length&&note?note:pages.diary(groups, journalIndex, dayPage)+note) : pages.season(book, selectedMonth, dayPage,maskedNames());
    const rewards = diary ? rewardEntry({
      collection:collectionProgress(),
      count:speciesCount(), event:ui.walk.event, reported:ui.walk.reported, firstSeen:ui.walk.seen && !ui.walk.reported && !ui.walk.freeStart,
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
        if(record && visibleName(record.name)&&!maskedNames().has(record.name))ui.showDetail(record,true);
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
  function moveAlbum(next,replace=false,top=0,slot=null){
    if(!replace)rememberPage();
    notebook.reset();
    bookPage=null;bookSec="albums";publication=next;
    renderBook();
    const page=readingPage();
    page.scrollTop=top;
    if(slot!=null)page.querySelectorAll(".lf-sort article")[slot]?.scrollIntoView({block:"nearest"});
  }
  function renderAlbum(){
    const head=publication.share?deskHead(["book","写真を見せる"]):bookHead();
    bookEl.innerHTML=`${head}<div class="fb-page lf-page"></div>`;
    albumPages(bookEl.querySelector(".lf-page"),publication,{
      leaves,visible:visibleName,canGuide:awards.has("guide"),save:persistLeaves,
      move:moveAlbum,edit:!progressBeforePreview&&!ui.walk?.event,
      book:()=>changeBookSection("zukan"),toast:ui.showToast,zoom:openPhotoZoom,
      previous:()=>bookTrail.length?goBackInBook():moveAlbum({view:"list"},true),
    });
    wireBook();
  }
  // ほかの窓から開いた最初のページでは、紙面の「戻る」も開いた窓へ戻るので、行き先の名前を出さない。
  function renderBook() {
    carryObserver?.disconnect();
    bookEl.dataset.stock=paper().stock||"";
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
    if (bookPage && visibleName(bookPage) && (book[bookPage] || field.byName.has(bookPage))) {
      return book[bookPage]?renderSpecies(bookPage):renderUnregistered(bookPage);
    }
    bookPage = null;
    if(bookSec==="albums")return renderAlbum();
    if(bookSec==="tally"||bookSec==="review"){
      const tally=bookSec==="tally";
      const masked=maskedNames(),allowed=name=>visibleName(name)&&!masked.has(name);
      const collection=!tally?null:countTab==="themes"?collectionThemes(leaves,allowed):
        ["cards","postage","thanks"].includes(countTab)?memoriesPage(leaves,allowed,countTab,notePage,ui.requestThanks?.()||[]):null;
      bookEl.innerHTML=`${bookHead()}<div class="fb-page fb-page-${bookSec}">${tally ?
        progressPage(leaves,allowed,notebook.fieldDates,countTab,notePage,collection) : reviewPage(leaves,allowed,review,reviewGroup,ui.askShiori)}</div>`;
      wireBook();
      if(!tally)wireReview(allowed);
      return;
    }
    if (bookSec === "cover") {
      if(pendingAwards)assess();
      if(canWritePost())finishGoal(awards);
      const marked=paper().page;
      const latest=recentPhotos(leaves,visibleName);
      const tip=!progressBeforePreview && !ui.walk?.event && ui.walkAdvice?.();
      const roadmap=rewardProgress({count:speciesCount(),collection:collectionProgress(),event:ui.walk?.event,reported:ui.walk?.reported});
      bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-cover">
        <div class="fl-open">${bookCoverHtml(latest)}<div class="fl-paper">
          ${bookLinks.records()}
          <div class="fb-show-actions">
            <button type="button" data-bind>${illustration("stamp")}装丁を変える</button>
            <button type="button" data-present>${bookArt("friends")}人に見せる</button>
          </div>
          ${legacyAward(awards)}
          ${ledgerStrip(leaves,rankOf().name,roadmap.text,speciesCount(),ui.walk?.event)}
          ${canWritePost()&&canRequest()?goalRow(awards):""}
          ${marked?`<button type="button" class="fl-link" data-pressed-page>${illustration("book")} ${esc(marked)}<small>しおりのページ</small></button>`:""}
          ${ui.ownerPicture&&!progressBeforePreview&&!ui.walk?.event?
            `<button type="button" class="fl-link fl-owner" data-book-owner>
              <canvas width="112" height="112" aria-hidden="true"></canvas>
              <span>わたしの調査員証<small>${esc(awards.label||awards.metrics.rank.name)}</small></span>
              <i aria-hidden="true"></i>
            </button>`:""}
          <details class="fb-next-steps">
            <summary>${illustration("sign")}次の散歩と最近の写真</summary>
            ${tip?`<button type="button" class="fl-link" data-cover-next>${icon("compass")}<span>次に何をする？<small>${esc(tip.note)}</small></span><i aria-hidden="true"></i></button>`:""}
            ${albumStrip(leaves,latest,notebook.fieldDates)}
            ${travelLinks(atlas,speciesCount(),currentMonth())}
            ${speciesCount()?"":guideRibbon("book",ui.touch)}
          </details>
        </div></div>
      </div>`;
      for (const b of bookEl.querySelectorAll("[data-leaf]")) b.onclick=()=>changeBookSection(b.dataset.leaf);
      bookEl.querySelector("[data-cover-next]")?.addEventListener("click",()=>{
        const {key}=ui.walkAdvice();
        if(key==="journal")return openJournal();
        if(key==="first")return readSpecies(ui.walk.photo("first").name);
        if(key==="go")return changeBookSection("go");
        const back=returnToBook();
        closeBook(key==="shiori");
        ui.followAdvice(key,back);
      });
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
      return renderRank(lv, rankOf(), foundAll, totalAll);
    }
    const groupsShown = Object.entries(groupCounts).filter(([, x]) => x.total > 0 || x.found > 0).sort((a, b) => b[1].total - a[1].total);
    if (bookTab !== "all" && (!groupCounts[bookTab] || avoid.has(bookTab))) bookTab = "all";
    const cur = bookTab === "all" ? { found: foundAll, total: totalAll } : groupCounts[bookTab];
    const curMonth = currentMonth();
    const STATUS_FILTERS = [["found","登録済み"],["all","すべて"],["unfound","未登録"],["seen","未報告"],
      ["shared","教えてもらった"],["partial","集めかけ"],["complete","完成"],["favorite","お気に入り"],["new","新着"],["month",t("{season}の記録",{season:monthLabel(curMonth)})]];
    const tp = ui.todayPick?.();
    const tpHtml = tp?.obs?.photo && visibleName(tp.obs.name) && !maskedNames().has(tp.obs.name) &&
      publicRecords(tp.obs.name).some(o => o.id === tp.obs.id) ? `<div class="today-pick fb-today">
        <span class="fb-frame">${icon("photo")}<img data-preview="${esc(tp.obs.photo)}" loading="lazy" decoding="async" ${photoAttrs(tp.obs.photo, "84px", "medium")} alt="" /></span>
        <div class="tp-body">
          <span class="tp-label">${icon("star")} 今日の一枚（${esc(tp.reason)}）</span>
          <b>${esc(speciesName(tp.obs, tp.obs.name))}</b>${tp.obs.sci ? `<i class="sci">${esc(tp.obs.sci)}</i>` : ""}
          <small>観察日　${dayLabel(tp.obs.date)}</small>
          <span class="wx-credit">${photoSource(tp.obs)}</span>
          <button type="button" class="tp-warp">${icon("here")}<span>場所をのぞいてみる</span><small>30秒後に戻る</small></button>
        </div>
      </div>` : "";
    bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-zukan">
      <div class="gp-toolbar">
        <button type="button" data-ledger="cover">${bookArt("book")}表紙</button>
        <button type="button" data-ledger="tally" aria-label="集めた記録 ${foundAll}種">${illustration("chart")}${foundAll}種</button>
        <button type="button" data-gp-filter aria-controls="gp-options" aria-expanded="${filtersOpen}">${illustration("lens")}検索・表示</button>
      </div>
      <section id="gp-options" ${filtersOpen?"":"hidden"}>
      ${reader.controls()}
      ${slice?`<button class="fl-breadcrumb" data-clear-slice>${esc(sliceLabel(slice))}　絞り込みを解除 ${icon("close")}</button>`:""}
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
        <label class="fl-order">並べ方 <select data-fl-order>
          ${Object.entries({latest:"登録が新しい順",oldest:"登録が古い順",kana:"五十音順",many:"学内記録が多い順",level:"探しにくい順",missing:"未収集が多い順"})
            .map(([k,label])=>`<option value="${k}" ${orderBy===k?"selected":""}>${label}</option>`).join("")}</select></label>
        <div class="fb-pills fb-finds" role="group" aria-label="ゲームでの探しにくさ">
          ${["all","1","2","3","4","5"].map(id=>`<button type="button" data-find="${id}" class="${bookFind === id ? "on" : ""}">${id==="all"?"探しにくさ　すべて":id}</button>`).join("")}
        </div>
        <p class="reader-note">目印が少ないほど大きな数字です。実際の希少度とは異なります。</p>
        ${tpHtml}
        </details>
      </div>
      </section>
      <div class="fb-selection" hidden><span></span><button type="button" data-reset-search>${icon("close")}解除</button></div>
      <div class="fb-results"></div>
      <p class="j-help"><kbd>Esc</kbd> 戻る　<kbd>K</kbd> 閉じる</p></div>`;
    wireBook();
    bookEl.querySelector("[data-clear-slice]")?.addEventListener("click",()=>{
      rememberPage();slice="";treePath=[];reader.index=0;renderBook();
    });
    bookEl.querySelector("[data-gp-filter]").onclick=e=>{
      filtersOpen=!filtersOpen;
      e.currentTarget.setAttribute("aria-expanded",String(filtersOpen));
      bookEl.querySelector("#gp-options").hidden=!filtersOpen;
    };
    bookEl.querySelector("[data-reset-search]").onclick=()=>{
      rememberPage();
      bookQuery=slice="";
      treePath=[];
      bookFilter="found";
      bookTab=bookFind=bookHabitat="all";
      reader.setView("album");
      filtersOpen=false;
      renderBook();
      bookEl.querySelector("[data-gp-filter]").focus({preventScroll:true});
    };
    bookEl.querySelector("[data-fl-order]").onchange=e=>{orderBy=e.target.value;renderBookResults(true);};
    for (const btn of bookEl.querySelectorAll("[data-layout],[data-hint]")) {
      btn.onclick=()=>{
        if(btn.getAttribute("aria-pressed")==="true")return;
        rememberPage();
        const view=btn.dataset.layout || "missing";
        const keepPage=![reader.view,view].some(v=>v==="missing" || v==="family");
        const previousPage=reader.index;
        const fromMissing=reader.view==="missing";
        treePath=[];
        reader.setView(view,btn.hasAttribute("data-hint") ? btn.dataset.hint==="1" : reader.hint);
        if(keepPage)reader.index=previousPage;
        if(view==="missing")bookFilter="unfound";
        else if(fromMissing)bookFilter="found";
        renderBook();
      };
    }
    bookEl.querySelector(".fb-class").onchange = e => {
      reader.index=0;
      bookTab = e.target.value;
      treePath=[];
      const open = bookEl.querySelector(".fb-refine").open;
      renderBook();
      bookEl.querySelector(".fb-refine").open = open;
      bookEl.querySelector(".fb-class").focus({ preventScroll:true });
    };
    const searchEl = bookEl.querySelector(".fb-search");
    const clearEl = bookEl.querySelector(".fb-search-clear");
    const syncSearch = () => {
      treePath=[];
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
    const hidden=maskedNames();
    const entries=[...(shared?.entries??[])].filter(([name])=>showPersonName(name)&&!hidden.has(name));
    entries.sort(([a], [b]) => a.localeCompare(b, "ja"));
    const empty = !shared?.active ? "仲間が報告した生き物も、ここで見られます。"
      : !shared.ready ? "いま接続している中継サーバーは共有野帳に対応していません。"
      : "班の仲間がクエストで報告した生き物がここに並びます。";
    const list=entries.map(([name,people])=>{
      // 受け取る前に、他の人が撮った同種の写真を仲間の一枚として表示しない。
      const sharedPhoto=leaves.rows(name).find(o=>leaves.entry("shared",o)&&visibleRecord(o));
      const o=sharedPhoto||leaves.cover(name);
      const others=[...people].filter(([id])=>id!==shared.self);
      const askTo=others.find(([id])=>shared.online?.has(id));
      const waiting=exchange.pending(name);
      const request=askTo&&!ui.walk?.event&&!progressBeforePreview?
        `<button type="button" class="fb-ask" data-ask="${esc(name)}" data-to="${esc(askTo[0])}"${waiting?" disabled":""}>${waiting?"返事を待っています":o?"もう一度頼む":"写真を頼む"}</button>`:"";
      return `<li class="fb-group-entry">
        ${o?`<button type="button" class="fb-received" data-gift-photo="${o.id}" aria-label="${esc(spName(name))}の写真を見る"><img ${photoAttrs(o.photo,"56px","medium")} alt="" loading="lazy"></button>`:`<span class="fb-group-picture">${icon("photo")}</span>`}
        <div><b>${esc(spName(name))}</b>
          <div class="fb-group-people">
            ${people.has(shared.self)?'<span class="fb-group-self">自分の記録</span>':""}
            ${others.map(([,by])=>`<span class="fb-group-peer">${icon("online")} ${esc(by)}の記録</span>`).join("")}
          </div>
          ${o?`<small>${sharedPhoto?"教えてもらった写真":"自分の野帳"}　${photoSource(o)}</small>`:""}
          ${request}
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
    for(const b of ul.querySelectorAll("[data-ask]"))b.onclick=async()=>{
      const {ask:name,to}=b.dataset;
      const who=shared.entries.get(name)?.get(to);
      if(!who||!await askConfirm({title:spName(name)+"の写真を頼む？",
        body:withSan(who)+"にだけ、あなたの名前とお願いが届きます。",ok:"頼む",cancel:"戻る"}))return;
      const now=ui.groupBook?.();
      if(!now?.online?.has(to)||now.entries.get(name)?.get(to)!==who){
        ui.showToast("相手が班を離れたため、お願いは送りませんでした。",2900);return;
      }
      exchange.ask(name,to);
    };
    for(const b of ul.querySelectorAll("[data-gift-photo]"))b.onclick=()=>{
      const o=field.byId.get(+b.dataset.giftPhoto);
      if(visibleRecord(o)&&!maskedNames().has(o.name)&&(leaves.available(o)||leaves.entry("shared",o)))ui.showDetail(o,true);
    };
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
      <div class="fb-bingo-grid">${gridHtml}</div>${credits(shownPhotos)}</details>`);
  }
  // 観察レポート書き出し（57）: 授業やふりかえり用の文章コピー・CSV ダウンロード
  const printable = () => reportEntries(book, visibleName, maskedNames());
  const noReport = () => ui.showToast(Object.keys(book).length ?
    "今は書き出せる記録がありません。非表示の生き物は除きます。" : "まだ野帳に記録された生き物がありません", 2600);
  function buildReportRows() {
    return printable().map(([name, b]) => {
      const o = sampleOf(name) || recsByName.get(name)?.[0];
      const hab = habitatsOfName.get(name);
      const ms = topMonths(publicRecords(name));
      const date = b.shown ? "" : registrationDay(b.t);
      return {
        name,
        sci: o?.sci || "",
        group: o ? ui.groupName?.(o) || "" : "",
        habitat: hab ? HABITAT_LABEL[hab.primary] || "" : "",
        months: ms.length ? ms.map((m) => `${m}月`).join("・") : "",
        date,
        count: b.shown ? 0 : b.n || 1,
      };
    });
  }
  function copyReportText() {
    const rows = buildReportRows();
    if (!rows.length) return noReport();
    const d = new Date();
    const head = `酪農学園大学 いきもの散歩 観察レポート（${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}・${rows.length}種）`;
    const body = rows.map((r, i) => `${i + 1}. ${r.name}${r.sci ? ` (${r.sci})` : ""}｜${r.group || "その他"}｜主な環境：${r.habitat || "—"}｜多い月：${r.months || "—"}｜${r.count ? "ゲームでの登録日　"+(r.date || "—") : "仲間に見せてもらった記録"}`).join("\n");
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
    if (!rows.length) return noReport();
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
  let playDays = (() => { try { const v = JSON.parse(readProgress("playDays") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } })();
  // 記録を始める前の日も、野帳に書いた日は遊んだ日として入れる（1回だけ）
  let filled = false;
  try { filled = localStorage.getItem("playDaysFilled") === "1"; } catch { /* 無視 */ }
  if (!filled) {
    for (const b of Object.values(book)) if (b?.t && !b.shown) { const k = dayKey(new Date(b.t)); if (!playDays.includes(k)) playDays.push(k); }
    writeProgress({["playDaysFilled"]:"1"});
  }
  playDays.sort();
  if (!filled || !playDays.includes(dayKey(new Date()))) {
    if (!playDays.includes(dayKey(new Date()))) playDays.push(dayKey(new Date()));
    playDays = playDays.slice(-800);
    writeProgress({["playDays"]:JSON.stringify(playDays)});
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
    const moves=mobility.air;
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
      ${moves.reach?`<details class="aw-keys"><summary>散歩の技</summary>
        ${moves.leap?"<p>いつものジャンプで四段目まで高く跳べます。</p>":""}
        <p>糸は90m先まで届きます。${moves.chain?"糸が離れる前に次の木を向くと、続けてもう一度掛かります。":""}</p>
      </details>`:""}
      <ul>${rows}</ul>
      <p>右の生き物を図鑑に登録すると、星がついて能力がさらに伸びます。</p>
      <label><input type="checkbox" class="gr-toggle" ${useGrowth ? "checked" : ""}><span>${dev ? "散歩で上の4つの能力を使う" : "散歩で能力を使う"}</span></label>
    </section>`;
  }
  function renderRank(lv, rank, foundAll, totalAll) {
    assess();
    if(awardView) {
      bookEl.innerHTML=`${bookHead()}<div class="fb-page fb-page-rank">${awardPage(awards,awardView,ui.product)}</div>`;
      wireBook();return;
    }
    const badges = TRACKS.map((tr) => badgeHtml(tr, lv[tr.id])).join("");
    bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-rank">
      ${awardEntry(awards)}
      ${growthHtml(totalAll)}
      ${notebook.progressLinks()}
      <p class="fb-help">遊んだ日のカレンダーは、白樺並木の前のシオリさんの「散歩のふりかえり」で見られます。</p>
      ${fewTabs ? `<p><button type="button" class="fb-open-bingo">${icon("star")} ビンゴを開く</button></p>` : ""}
      <div class="fb-summary-row">
        <button type="button" class="fb-summary-btn">${icon("photo")} 散歩のまとめカードを作る</button>
        <p>ゲーム内の記録を書き出す</p>
        ${printable().length < Object.keys(book).length ? "<p>非表示の生き物はカードとレポートに載せません。登録数は変わりません。</p>" : ""}
        <button type="button" class="fb-export-btn" data-exp="text">${icon("book")} 文章をコピー</button>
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
      if (!progressBeforePreview) writeProgress({walkAbilities:useGrowth?"on":"off"});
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
      const waiting=(weekTab==="field"||weekTab==="added") && week.asOf<week.from;
      body=weekPeriod(week,weekTab)+`<div class="reader-tabs week-tabs" role="group" aria-label="記録の日付">
        ${weekTabs.map(([id,label])=>`<button type="button" data-week="${id}" aria-pressed="${weekTab===id}">${label}</button>`).join("")}</div>
        ${earlier ? "" : `<p class="reader-note">${weekGuide(week,weekTab)}</p>`}
        ${entries.length ? pager+weekPhotos(rows,weekTab==="added",week.from)+pager :
          `<p class="week-empty">${waiting?"今週の記録は、次の更新を待ってね。":"今のところ、この期間の記録はありません。"}</p>${earlier ? weekPreview(week,true):""}`}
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
        <p>学内で出会った生き物を iNaturalist に記録してみよう。公開した記録がゲームに登場することもあります。</p>
        <p>${participation}</p>
        <p class="fb-manner">${icon("info")} 生き物に近づきすぎず、触れずに観察しよう。立ち入り禁止の場所や、牛舎・畑の中には入らないでね。</p>
        <details class="fb-topic"><summary>${icon("web")} はじめて記録する人へ</summary>
          <ol class="fb-steps">
            <li><b>アカウントを作る</b>下の利用規約で年齢などの条件を確認して、公式アプリかサイトで登録します。</li>
          <li><b>学内プロジェクトに参加する</b>「酪農学園大学の生き物マップ」のページで参加を選びます。</li>
          <li><b>自分で投稿する</b>写真や音、観察した日時と場所、公開範囲を確かめて、公式アプリかサイトで投稿します。</li>
          </ol>
        <p class="fb-links"><a href="${projUrl}" target="_blank" rel="noopener">${icon("link")} プロジェクトのページを開く</a>
          <a href="https://www.inaturalist.org/" target="_blank" rel="noopener">${icon("web")} iNaturalist を開く</a>
          <a href="https://www.inaturalist.org/pages/terms" target="_blank" rel="noopener">${icon("info")} 利用規約（使える年齢などの条件）</a></p>
        </details>
        <details class="fb-topic"><summary>${icon("camera")} 写真の撮り方と道具</summary>${findGuideHtml()}</details>
        <details class="fb-topic fb-ask"><summary>${icon("talk")} 名前が分からないとき</summary>
        <ul>
          <li>${identification}</li>
          <li>絞り込めないときは、無理に種名を付けずに投稿できます。</li>
          <li><a href="https://forum.inaturalist.org/" target="_blank" rel="noopener">iNaturalist のフォーラム</a>（英語）で聞く。</li>
          <li>学内では、授業の先生や、生き物を調べている先輩に写真を見せて聞いてみる。</li>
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
    // 分類とページ送りは一つの一覧の中の操作。戻る一回で元の掲示板や依頼に戻す。
    wirePager(bookEl,index=>{
      weekPage=index;
      renderBookExtra();
      bookEl.querySelector(".reader-pager select")?.focus({preventScroll:true});
    });
    for(const b of bookEl.querySelectorAll("[data-week]")) b.onclick=()=>{
      if(b.dataset.week===weekTab) return;
      weekPositions.set(weekTab,weekPage);
      weekTab=b.dataset.week;
      weekPage=weekPositions.get(weekTab)??0;
      renderBookExtra();
      bookEl.querySelector('[data-week][aria-pressed="true"]').focus({preventScroll:true});
    };
    for(const b of bookEl.querySelectorAll("[data-record]")) b.onclick=()=>{
      const o=[...week[weekTab],...week.photos].find(o=>o.id===+b.dataset.record);
      if(o) ui.showDetail(o,true);
    };
  }
  // 未確認の記録は地図の一区画まで。依頼で伏せた名前や場所が検索結果から分からないようにする。
  const maskedNames=()=>new Set(npcs.flatMap(n=>{
    const s=st(n);
    if(s.paused && hidesParkedName(s))return [s.paused];
    return state(n)==="active"&&clueOf(current(n),n).hidden?[s.active]:[];
  }));
  const shioriRecords=()=>shioriFilter(avoid,maskedNames());
  const tripRows=name=>leaves.rows(name).filter(visibleRecord);
  const tripKnown=o=>leaves.available(o)||leaves.entry("seen",o);
  function searching(name) {
    const person=npcs.find(n=>st(n).active===name);
    return person&&state(person)==="active"?person:null;
  }
  function canChart(o) {
    const n=searching(o.name);
    if(n && (clueOf(current(n),n).hidden || (!st(n).hint&&diffFor(n)!=="first")))return false;
    return visibleRecord(o)&&tripLocation(o)&&(book[o.name]||tripKnown(o));
  }
  function openSearchPage(name) {
    if(!visibleName(name))return;
    rememberPage();
    bookPage=name;
    albumPage=0;
    renderBook();
    bookEl.querySelector(".fb-back")?.focus({preventScroll:true});
  }
  function findAgain(name,known) {
    const available=tripRows(name);
    const n=searching(name),hidden=n&&clueOf(current(n),n).hidden;
    if(hidden)return `<p class="fi-clues">名前を伏せたお願いの途中だよ。クエストにある手がかりで探してみよう。</p>`;
    const rows=available.filter(o=>!leaves.owns(o));
    const record=rows.find(tripKnown)||rows.find(o=>leaves.entry("shared",o))||rows[0]||available[0];
    if(!record)return `<p class="fi-clues">いまは探せる写真がありません。これまでの記録は手元に残ります。</p>`;
    const {person,active,busy}=requestContext.desk(record);
    const registered=!!book[name];
    const mayOpen=canRequest(),mayMap=available.some(canChart);
    const desk=known&&person&&mayOpen ? (getLanguage()==="ja" ?
      callName(person)+"（"+requestContext.where(person)+"）" :
      npcDisplayName(person.def)+" ("+placeName(requestContext.where(person))+")") : "";
    const canSee=!registered&&(tripKnown(record)||leaves.entry("shared",record));
    const take=!registered&&!active&&person&&!busy&&mayOpen&&!requestContext.full(record)&&leaves.entry("seen",record);
    return fieldHints({name,record,registered,mayMap,known,canSee,desk,take,asked:active,remaining:rows.length,
      trip:tripInfo(rows.length?rows:available,atlas,currentMonth()),mayOpen,done:active&&requestContext.found(person)});
  }
  function renderUnregistered(name) {
    const state=leaves.state(name);
    const unknown=(state==="unknown"&&!(bookSec==="go"&&goList.includes(name)))||maskedNames().has(name);
    const known=!unknown&&["seen","shared"].includes(state);
    const caption=unknown?`${ui.groupName?.(sampleOf(name))||"学内の生き物"}　No.${String(field.names.indexOf(name)+1).padStart(3,"0")}`:spName(name);
    const pic=known&&unfoundRecord(name);
    bookEl.innerHTML=`${bookHead()}<div class="fb-page fi-start">
      <h3>${icon("search")} ${esc(caption)}</h3>
      ${pic?.photo?`<figure>${itineraryPhoto(pic,{large:true})}<figcaption>${requestCredit(pic)}</figcaption></figure>`:""}
      ${findAgain(name,!unknown)}
      ${known?`<button type="button" class="fb-go" data-pack="${esc(name)}">${goLabel(name)}</button>`:""}
      ${travelLinks(atlas,speciesCount(),currentMonth())}</div>`;
    wireBook();
  }
  function wireTrips() {
    for(const b of bookEl.querySelectorAll("[data-trip-map],[data-land],[data-course],[data-noted],[data-claim],[data-trace],[data-trip-quests],[data-pack],[data-trip-picture]")){
      b.onclick=e=>{
        e.stopPropagation();
        const d=b.dataset;
        if(d.land)return ui.browseMap(d.land,currentMonth(),putBookAside());
        if(d.course){closeBook();ui.startCourse(d.course);return;}
        if(d.tripMap){
          const list=tripRows(d.tripMap).filter(canChart);
          if(list.length)ui.showOnMap?.(d.tripMap,list,putBookAside());
          else ui.showToast("今は場所の手がかりがありません");
          return;
        }
        if(d.trace)return openSearchPage(d.trace);
        if(d.pack){if(toggleGo(d.pack))restorePage(pageState());return;}
        if(d.tripQuests!=null)return openJournal();
        const o=field.byId.get(Number(d.noted||d.claim||d.tripPicture));
        if(!visibleRecord(o)||maskedNames().has(o.name))return;
        if(d.noted)return notebook.show("study/dates",o.id);
        if(d.tripPicture)return ui.showDetail(o,true);
        if(d.claim){requestContext.take(o);restorePage(pageState());}
      };
    }
  }
  function bookRecord(name) {
    return leaves.cover(name) || fieldbookRecord(publicRecords(name), book[name]?.o);
  }
  function entryNote(b) {
    if (b.shown) return b.by ? `${withSan(b.by)}に見せてもらった` : "見せてもらった";
    if (b.hunt) return "生き物争奪戦で発見";
    if (b.race) return `早探しで${b.by || "仲間"}が発見`;
    if (b.coop) return b.by ? `協力クエストで${b.by}が発見` : "協力クエストで発見";
    const npc = npcs.find(n => n.def.id === b.npc);
    return npc ? t("{name}の依頼", {name:npcDisplayName(npc.def)}) :
      b.by ? `仲間の${b.by}が報告` : "";
  }
  function goLabel(name) {
    return goList.includes(name) ? `${icon("check")} 見に行くリストから外す` : `${icon("walk")} 見に行くリストに入れる`;
  }
  function isFirstLeaf(name) {
    return !!name && ui.walk?.reported && !ui.walk.event && !ui.walk.freeStart &&
      ui.walk.photo("first")?.name===name && !!book[name] && !book[name].shown && visibleName(name);
  }
  function renderSpecies(name) {
    const b = book[name];
    const recs = publicRecords(name);
    const o = bookRecord(name);
    const habList = (habitatsOfName.get(name)?.sorted || []).slice(0, 2).map(([h, v]) => `${esc(HABITAT_LABEL[h] || h)}（${v}件）`).join("、");
    const hidden=maskedNames(),canStudy=!progressBeforePreview&&!ui.walk?.event&&!hidden.has(name);
    const debut=canStudy?firstBranches(leaves,book,name):[];
    // 通常の依頼の印は報告時のもの。学内の撮影場所や、初めて目印を開いた位置とは区別する。
    const showArea=!hidden.has(name)&&!discreet(name);
    const place=showArea&&o&&tripLocation(o)&&b.st?.p;
    const stamp=[place && placeName(place,"キャンパス"),b.st?.tod && t(b.st.tod)].filter(Boolean).join("・");
    const stampLabel=t(b.npc&&b.npc!=="shiori"?"ゲームで報告":"ゲームの記念印");
    const hasRequest=npcs.some(n=>st(n).active===name||st(n).paused===name);
    const displayName = speciesName(o, name);
    const label = esc(displayName);
    const details = [entryNote(b), b.n > 1 ? `報告 ${b.n}回` : "", spots[name]?.length > 1 ? `${spots[name].length}か所で発見` : ""].filter(Boolean).join("・");
    // 再報告すると保存中の写真番号は更新される。初回の一枚だとは断定しない。
    const reference = o?.photo && !leaves.available(o);
    const taxon = o?.taxonId;
    const taxonUrl = taxon ? `https://www.inaturalist.org/taxa/${taxon}` : `https://www.inaturalist.org/search?q=${encodeURIComponent(o?.sci || name)}`;
    const campusUrl = `https://www.inaturalist.org/observations?project_id=${PROJECT_ID}&${taxon ? `taxon_id=${taxon}` : `taxon_name=${encodeURIComponent(o?.sci || name)}`}`;
    bookEl.innerHTML = `${bookHead()}<div class="fb-page fb-page-detail">
      <div class="fb-species">
        <figure>
          <div class="fb-nameplate"><h3>${label}</h3>${o?.sci && o.sci !== displayName ? `<i class="sci" lang="la">${esc(o.sci)}</i>` : ""}</div>
          ${o?.photo ? `<button type="button" class="fb-enlarge" aria-label="${label}の写真を拡大">
            <img class="fb-main" alt="${label}" /><span>${icon("search")} 拡大</span></button>
            <figcaption>${reference ? "<b>参考写真</b> " : ""}${t("学内での観察")}　${dayLabel(o.date)}
              ${o.user ? `<br>観察者　<span translate="no">${esc(o.user)}</span>` : ""}
              <br><span translate="no">${photoSource(o,t("写真"))}</span>
              ${o.id ? `<br><a href="${new URL("/observations/" + encodeURIComponent(o.id), campusUrl).href}" target="_blank" rel="noopener">${icon("link")} 観察記録を見る</a>` : ""}
            </figcaption>` : `<p class="fb-no-image">${icon("photo")} 写真がありません</p>`}
        </figure>
        <div class="fb-info">
          <p class="fb-registration">${t(b.shown ? "見せてもらった日" : "野帳に登録した日")}　${dayLabel(registrationDay(b.t))}
            ${details ? `<small>${esc(details)}</small>` : ""}${stamp ? `<span class="fb-stamp">${icon("here")} ${stampLabel}　${esc(stamp)}</span>` : ""}</p>
          ${debut.length?`<small class="fl-debut" data-keep-original>${esc(t("{ranks}を初めて野帳に記録しました。",{ranks:debut.map(rank=>t(rank)).join("・")}))}</small>`:""}
          ${isFirstLeaf(name) && !doneCount() ? `<button type="button" class="fl-link" data-first-desk="journal">${icon("quest")} 次の依頼を選ぶ</button>` : ""}
      ${lessonPage(leaves,name,canStudy,hidden)}
          ${recs.length || goList.includes(name) ? `<button type="button" class="fb-go" aria-pressed="${goList.includes(name)}">${goLabel(name)}</button>` : ""}
          ${ui.askShiori?.(o,false) || ""}
          ${pages.monthStrip(name)}
          ${notebook.study.species(name)}
          ${timeline(leaves,name,recs,recordPeriod,notebook.fieldDates,showArea)}
          ${relatedStudies(leaves,name,notebook.projectReports,hasRequest,hidden)}
          <details class="fl-reference"><summary>${icon("book")} 分類・記録と関連資料</summary>
          <dl>
            <dt>分類</dt><dd>${esc(o ? ui.groupName?.(o) || "" : "")}</dd>
            <dt>大学内の記録</dt><dd>${recs.length}</dd>
            ${hokkaidoOf.has(name) ? `<dt>北海道での記録</dt><dd>${hokkaidoOf.get(name).toLocaleString()}</dd>` : ""}
            ${findability.has(name) ? `<dt>ゲーム内</dt><dd>${findTag(name)}<small>目印の数で決まります。実際の希少度とは異なります。</small></dd>` : ""}
            ${habList ? `<dt>よく見られる環境</dt><dd>${habList}</dd>` : ""}
            ${notes[name] ? `<dt>気づいたこと</dt><dd>${esc(noticeLabel(name))}</dd>` : ""}
          </dl>
          <div class="fb-actions">

            ${o?.photo ? `<button type="button" class="fb-share">${icon("photo")} 友だちに教える札を作る</button>` : ""}
            <a class="fb-link" href="${esc(taxonUrl)}" target="_blank" rel="noopener">${icon("web")} iNaturalist で種のページを見る</a>
            <a class="fb-link" href="${esc(campusUrl)}" target="_blank" rel="noopener">${icon("link")} この大学の記録を iNaturalist で見る</a>
          </div></details>
        </div>
      </div>
      ${speciesShelf(name,leaves,notebook.fieldDates,albumPage)}
      ${nameOriginHtml(name)}${triviaBlockHtml(name)}
      ${findAgain(name,true)}
      <p class="j-help"><kbd>K</kbd> で閉じる　<kbd>Esc</kbd> で戻る</p></div>`;
    wireBook();
    wireLesson(bookEl,leaves,name,persistLeaves,canStudy);
    for(const b of bookEl.querySelectorAll("[data-relatives]"))b.onclick=()=>{
      const path=branchOf(leaves,name,b.dataset.relatives);
      if(!path||maskedNames().has(name))return;
      rememberPage();bookPage=null;notebook.reset();
      treePath=path;bookSec="zukan";bookTab=bookFind=bookHabitat=bookFilter="all";bookQuery=slice="";
      reader.setView("family");reader.index=0;renderBook();
    };
    for(const b of bookEl.querySelectorAll("[data-study-link]"))b.onclick=()=>{
      if(!maskedNames().has(name))notebook.show("study/projects/"+b.dataset.studyLink);
    };
    wireSpeciesShelf(bookEl,leaves,name,{
      patch:progressBeforePreview||ui.walk?.event?null:notebook.outfit,
      save:persistLeaves,
      refresh:()=>restorePage(pageState()),zoom:o=>ui.showDetail?.(o,true),
      recall:id=>{
        rememberPage();
        notebook.reset();
        reviewGroup="";review=practice(leaves,visibleName,"hide","",id);
        bookSec="review";bookPage=null;renderBook();
      },
      turn:i=>{rememberPage();albumPage=i;restorePage(pageState());},
    });
    if (o?.photo) {
      const photo = bookEl.querySelector(".fb-main");
      const enlarge = bookEl.querySelector(".fb-enlarge");
      const zoomLabel = enlarge.getAttribute("aria-label");
      const caption = enlarge.querySelector("span");
      function load() {
        enlarge.classList.remove("needs-photo");
        enlarge.disabled = true;
        enlarge.setAttribute("aria-busy","true");
        enlarge.removeAttribute("aria-label");
        caption.textContent = t("写真を読み込み中");
        showWalkPhoto(photo, o.photo, "large");
      }
      photo.onerror = () => {
        enlarge.classList.add("needs-photo");
        enlarge.removeAttribute("aria-busy");
        enlarge.removeAttribute("aria-label");
        caption.textContent = t("写真を読み込めませんでした");
        const retry = document.createElement("b");
        retry.textContent = t("再読み込み");
        caption.append(retry);
        enlarge.disabled = false;
      };
      photo.onload = () => {
        enlarge.classList.remove("needs-photo");
        enlarge.removeAttribute("aria-busy");
        enlarge.setAttribute("aria-label", zoomLabel);
        caption.innerHTML = `${icon("search")} ${t("拡大")}`;
        enlarge.disabled = false;
      };
      enlarge.onclick = () => photo.naturalWidth ? openPhotoZoom(photo, speciesName(o, name)) : load();
      load();
    }
    bookEl.querySelector(".fb-share")?.addEventListener("click", () => ui.makeShareCard?.(o, name));
    markRead(name); // 種のページで読んだ豆知識も、しおりにたまる（159）
    bookEl.querySelector(".fb-go")?.addEventListener("click", e => {
      toggleGo(name);
      const button = e.currentTarget;
      button.setAttribute("aria-pressed", String(goList.includes(name)));
      button.innerHTML = goLabel(name);
      for (const count of bookEl.querySelectorAll(".fb-saved-link span, .fb-sec-go small")) count.textContent = sectionCount("go");
    });
  }

  // ---- 見に行くリスト（98）・本物を見つけたら（105） ----
  // ゲームで知った生き物を、現実のキャンパスで探す手がかりにする。リストはこの端末だけに保存する
  const GO_KEY = "goList", GO_MAX = 50;
  let goList = (() => { try { const v = JSON.parse(localStorage.getItem(GO_KEY) || "[]"); return Array.isArray(v) ? v.filter((n) => typeof n === "string").slice(0, GO_MAX) : []; } catch { return []; } })();
  const saveGo = () => progressBeforePreview || ui.walk?.event || writeProgress({[GO_KEY]:JSON.stringify(goList)});
  function addGo(name, quiet = false) {
    if (!recsByName.has(name)) return false;
    if (!goList.includes(name)) {
      if(goList.length>=GO_MAX) {
        ui.showToast("見に行くリストは50種までです。外す一枚を選んでください。",3000);
        return false;
      }
      goList = [name,...goList];
      if (!saveGo())return true; // 容量が戻ったら writeProgress から再試行する。
    }
    if (!quiet) ui.showToast(`${spName(name)}を「見に行く」に入れました`, 2200);
    return true;
  }
  function toggleGo(name) {
    if (!goList.includes(name)) return addGo(name);
    goList = goList.filter(n => n !== name);
    if(saveGo())ui.showToast(`${spName(name)}をリストから外しました`, 2000);
    return true;
  }
  const goRecs = name => tripRows(name).filter(tripLocation);
  // 105・180・181・192・194: 本物を見つけたときの記録のしかた
  const findGuideHtml = () => `<div class="fb-guide"><b>${icon("camera")} 学内で見つけたら</b>
    <p class="fb-help">現地ではゲームを閉じて大丈夫です。あとで投稿できるように、観察の日時と場所を控えておこう。</p>
    <ol><li><b>写真や音を残す</b> 自分で撮った写真や録音を使います。例えば、同じ場所で一羽の鳥を続けて撮ったら、写真は一つの記録にまとめよう。</li>
      <li><b>日時と地図を確かめる</b> 写真の日時にずれがあれば直します。地図の円には、観察した場所が入るようにします。場所があいまいなときは、無理に円を小さくしません。</li>
      <li><b>植えた木や飼育中の動物</b> 人が植えた並木や、飼っている牛や馬には、飼育・栽培の印を付けます。</li></ol>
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
  function goCard(name,saved,month,trip) {
    const rows=tripRows(name);
    const record=leaves.cover(name)||rows.find(tripKnown)||rows.find(o=>leaves.entry("shared",o))||rows[0];
    return outingCard({name,label:spName(name),record,saved,month,trip:trip||tripInfo(rows,atlas,month),
      known:rows.some(tripKnown),mayMap:rows.some(canChart),dates:notebook.fieldDates[name]||[],registered:!!book[name]});
  }
  function commonNames(recommend) {
    return field.names.filter(n=>recommend(n)&&!goList.includes(n))
      .map(n=>[n,goRecs(n).length]).filter(([,c])=>c>0)
      .sort((a,b)=>b[1]-a[1]).slice(0,12).sort(([a],[b])=>Number(!!book[a])-Number(!!book[b])).slice(0,6).map(([n])=>n);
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
    const hidden=maskedNames();
    const recommend=n=>visibleName(n)&&!hidden.has(n);
    const month=currentMonth(),saved=goList.filter(recommend);
    const trips=new Map(saved.map(n=>[n,tripInfo(tripRows(n),atlas,month)]));
    const current=saved.filter(n=>trips.get(n).now);
    const read=readNames().filter(recommend);
    const area=neighbors(saved,tripRows,atlas,month,o=>visibleRecord(o)&&recommend(o.name));
    const list=ns=>`<ul class="go-list fi-list go-saved">${ns.map(n=>goCard(n,true,month,trips.get(n))).join("")}</ul>`;
    const body = `${outdoors(month,current.length)}
      ${current.length?list(current):""}
      ${current.length<saved.length?`<h4>別の月の手がかり</h4>${list(saved.filter(n=>!trips.get(n).now))}`:""}
      ${!saved.length?`<p class="fb-empty">写真図鑑で気になる一枚を開き、「見に行くリストに入れる」を押してみよう。</p>`:""}
      ${area.length?`<h4>同じエリアで、${month}月に記録された仲間</h4>
      <ul class="go-list fi-list">${area.map(({o})=>goCard(o.name,false,month,tripInfo([o],atlas,month))).join("")}</ul>`:""}
      <button type="button" class="go-join trail-advice">${scenePrint("shiori")}<span><b>シオリさんに聞く</b>
        <small>記録のしかたと、外で探すこつ</small></span>${icon("back")}</button>
      ${travelLinks(atlas,speciesCount(),month)}
      <h4>${icon("book")} 豆知識のしおり</h4>
      ${read.length ? `<p class="fb-help">見つけたときや種のページで読んだ豆知識です。生き物クイズの「豆知識から」でも出ます。</p>
        <div class="tv-list">${read.map((n) => `<details class="tv-item"><summary>${esc(spName(n))}</summary>${triviaBlockHtml(n, { title: false })}</details>`).join("")}</div>`
        : `<p class="fb-empty">新しい生き物を見つけると、豆知識がここにたまります。</p>`}
      <h4>${icon("search")} よく見るけど、名前を知らない？</h4>
      <p class="fb-help">大学で記録がいちばん多い生き物です。毎日すれ違っているかもしれません。</p>
      <ul class="go-list fi-list">${commonNames(recommend).map(n=>goCard(n,false,month)).join("")}</ul>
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
    const next=shouldShowCover() ? "cover" : "zukan";
    if (!canOpenBook(next)) return;
    const resume=next===resumeBook?.bookSec && next!=="cover" && !resumeBook.notebook.route ? resumeBook : null;
    openBookAt(next,resume);
  }
  // 区切りを指定して開く（左下の iNaturalist のボタンなど）
  function openBookAt(sec,resume=null,initialWeek="field") {
    if (!canOpenBook(sec)) return;
    if (bookEl.hidden) {
      const previous=resumeSection();
      lastPage=previous!==sec && previous!=="cover" ? previous : null;
      bookTrail.length=0;
      journalIndex = tocScroll = dayPage = weekPage = 0;
      weekPositions.clear();
      weekTab=weekTabs.some(([id])=>id===initialWeek)?initialWeek:"field";
      selectedMonth = currentMonth();
    }
    bookSec = sec;
    if(sec==="albums"&&!resume)publication={view:"list"};
    awardView="";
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
    if(!resume&&!currentDesk())turnPaper(true);
  }
  // 見出しと周囲を固定したまま、紙面の端だけを浅くめくる。操作は待たせない。
  function turnPaper(open=false) {
    if(motionPreference.matches)return;
    const leaf=bookEl.querySelector(".fb-page");
    leaf?.animate([
      {transform:open?"perspective(1400px) rotateY(5deg)":"scaleX(.984)",transformOrigin:"left center",opacity:.83},
      {transform:"none",transformOrigin:"left center",opacity:1}
    ],{duration:open?200:138,easing:"ease-out"});
  }
  function putBookAside(selector) {
    const anchor=()=>selector&&bookEl.querySelector(selector);
    // 押した瞬間の CSS の動きを除き、紙面の上端からの距離で覚える。
    const relativeTop=row=>row.offsetTop-readingPage().scrollTop;
    const y=anchor()&&relativeTop(anchor());
    const back=returnToBook();
    closeBook(true);
    // 初めて読んだお知らせが片付いた場合も、出発した行を元の高さに戻す。
    return !selector?back:()=>{
      back();
      const row=anchor(),page=readingPage();
      if(page&&row&&Number.isFinite(y)){
        page.scrollTop+=relativeTop(row)-y;
        row.focus({preventScroll:true});
      }
    };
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
    carryObserver?.disconnect();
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
    if (button.dataset.firstDesk === "diary") return changeBookSection("diary");
    if (button.dataset.firstDesk === "journal") {
      if (bookPage||button.closest(".fl-first-note")) ui.leaveBookPractice?.();
      return openJournal();
    }
    const back=returnToBook();
    closeBook(true);
    ui.openShiori(back);
  });
  // 画面の操作（歩く・見回す）に、野帳の中のクリックやスクロールが伝わらないようにする
  for (const t of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) bookEl.addEventListener(t, (e) => e.stopPropagation(), { passive: true });

  const spName=name=>speciesName(sampleOf(name),name);
  const readingGroup=()=>!bookEl.hidden && bookSec==="group" && !notebook.groupExtra;
  const exchange=photoExchange({
    ui,person:withSan,label:spName,
    allowed:name=>!ui.walk?.event && !progressBeforePreview && showPersonName(name) && !maskedNames().has(name),
    owned:name=>leaves.cover(name),lookup:id=>field.byId.get(id),
    refresh(){if(readingGroup())renderGroupBook();},
    receive(o,fromName,preview,slot){
      if(!visibleRecord(o))return;
      if(!preview&&leaves.share(o))persistLeaves();
      // 手紙・メモの入力中や散歩に戻った後は、勝手に次の画面を開かない。
      if(preview||readingGroup()){
        if(!preview)renderGroupBook();
        if(document.getElementById("detail").hidden)ui.showDetail(o,true);
      }
      const note=preview?"お試しなので、記録は増えません。":book[o.name]?"野帳にある生き物です。":
        "「教えてもらった生き物」に控えたよ。ゲームで見つけて報告しよう。";
      ui.showToast(`${withSan(fromName)}が${spName(o.name)}を見せてくれました。${note}`,3900,slot);
    }
  });
  function refreshGroupIfOpen(){
    exchange.members(ui.groupBook?.()?.online);
    if(readingGroup())renderGroupBook();
  }
  function markFound(n, q, o, inline) {
    st(n).found = true;
    if (o) { st(n).fo = o.id; st(n).foundMedia = mediaOf(o); }
    persist();
    const k = o ? addSpot(q.name, o) : 0;
    const where = k >= 2 ? `（${k}か所めで見つけた！）` : "";
    const quick = friendTier(n) >= QUICK_REPORT_TIER ? "に「手紙で報告」できるよ" : "に報告しよう。緑の矢印と光の柱が目印だよ";
    ui.dismissToast?.(noticeSlot(n));
    if (!inline) ui.showToast(`${q.name}を見つけた！${where}${callName(n)}${quick}`,4500,noticeSlot(n));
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
    // 先に全員の条件を見直し、枠が空いたら自動休止した依頼だけを戻す。
    for (const n of npcs) {
      const s = st(n);
      if (s.active && !canResume(n,s,s.active)) {
        ui.showToast(t("「{name}」はお休み中。続け方は「クエスト」で確認してね。",{name:parkedTitle(s,s.active)}),3800,noticeSlot(n));
        pauseQuest(s);
      }
    }
    for (const n of npcs) {
      const s=st(n);
      if (s.paused && !isManualPause(s) && canManage() &&
          resumeQuest(save[season],s,MAX_ACTIVE,{eligible:canResume(n,s,s.paused)})) {
        // s.at は手紙と依頼を結ぶ受付番号。再開時にはヒントの時計だけを戻す。
        lowerDifficulty(s,diff()); s.hintStart = Date.now();
        ui.showToast(t("「{name}」を再開したよ。",{name:parkedTitle(s,s.active)}),3200,noticeSlot(n));
      }
    }
    // 旧データで上限を超えた通常依頼のうち、古いものから休止する。
    const over = limitActive(save[season], MAX_ACTIVE);
    if (over.length) ui.showToast(t("依頼を{count}件、自動で休止しました。空きができたら「クエスト」から再開できます。",{count:over.length}),4200,"quest-limit");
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
    openJournal,
    projectSource(){
      const hidden=maskedNames();
      return {meta:atlas.details,owned:leaves.available,restricted:!!(hidden.size||avoid.size),
        rows:field.list.filter(o=>visibleRecord(o)&&!hidden.has(o.name))};
    },
    canOpen:canOpenBook,keepBingoPhoto,stampAction,
    gift:condition=>canWritePost()?giftRow(awards,condition):"",
    onGift(){if(canWritePost())finishGoal(awards);},
    completionMark:name=>Object.hasOwn(leaves.data.completed,name)&&visibleName(name)&&book[name]?
      speciesPatch(name,field.volumesByName.get(name)):null,
    completedPages:()=>Object.keys(leaves.data.completed).filter(name=>visibleName(name)&&book[name]).sort((a,b)=>a.localeCompare(b,"ja")),
    goBack(path,withinBook=false) {
      const way=inPageBack({previous:bookTrail.at(-1),origin:!withinBook && !!bookOrigin,target:path});
      if (way==="origin") returnOrigin();
      else if (way==="history") goBackInBook();
      return way!=="target";
    },
    beforeRoute(path,v) {
      if(path==="bingo" && bookSec==="bingo" && !bookPage){
        bookTrail.length=bingoEntryPoint(bookTrail);
        return;
      }
      const prev=notebook.snapshot();
      if (path!==prev.route || v!==prev.value) rememberPage();
    },
    el:bookEl,ui,obs,dev,book:()=>book,section:()=>bookSec,open:openBookAt,close:closeBook,putBookAside,refresh:renderBook,addGo,
    coverName:()=>cover.species,
    canRegister:o=>groupOfName.has(o.name),
    learnedFromGroup(o){
      if(!ui.walk?.event && !progressBeforePreview && groupOfName.has(o.name) && visibleName(o.name) && leaves.share(o))persistLeaves();
    },
    requests:name=>npcs.filter(n=>unlocked(n) && (met.has(n.def.id) || !secret(n)) && current(n)?.name===name)
      .map(n=>({id:n.def.id,who:callName(n),state:state(n),where:n.where,distance:obsDist(level(n),diffFor(n))})),
    requestText,
    giver:id=>{const n=npcs.find(n=>n.def.id===id && unlocked(n));return n?{x:n.mesh.position.x,z:n.mesh.position.z}:null;},
    seasonReport(o) {
      if (!o || progressBeforePreview || ui.walk?.event || !groupOfName.has(o.name) || !visibleName(o.name)) return false;
      const old=book[o.name],first=!old||!!old.shown;
      if (first) book[o.name]={t:Date.now(),npc:"shiori",n:1,o:o.id};
      else { old.n=(old.n||0)+1;old.o=o.id; }
      const result=leaves.register(o.name,o,"season",first);
      if(result&&!first)ui.onExtraPhoto?.(result);
      if(first) newInBook(o.name,book[o.name],ui.place(o.x,o.z).near);
      else persist();
      notebook.report(o);
      ui.teamReported?.(o.name);
      return true;
    },
    saveCover(o) {
      if (progressBeforePreview || ui.walk?.event) { ui.showToast("この散歩では表紙を保存しません。");return false; }
      const next={...cover,species:o.name,photo:o.photo,x:50,y:50,zoom:100};
      writeProgress({[coverKey]:JSON.stringify(next)});
      cover=next;
      coverRevision++;
      stampAction("binding");
      return true;
    },
    offerings:()=>npcs.filter(n=>unlocked(n) && state(n)==="none" && (met.has(n.def.id) || !secret(n)))
      .map(n=>({id:n.def.id,o:current(n)?.sample,who:callName(n),where:n.where,x:n.mesh.position.x,z:n.mesh.position.z}))
      .filter(r=>r.o && visibleName(r.o.name)),
    onPage:o=>leaves.available(o),canSaveForWalk:canWritePost,savedForWalk:name=>goList.includes(name),
    tripPlace:o=>tripLocation(o)?district(atlas.details.get(o.id)?.zone)?.short||"学内":"学内",
    allowed:o=>!avoid.has(o.group), available:o=>inSeason(o,season),
    preview:()=>!!progressBeforePreview, wanted:()=>npcs.filter(n=>state(n)==="active").map(n=>current(n).name),
  });
  const restoredAwards=readHonours();
  legacyRank=restoredAwards?0:minimumRank(badgeLevels());
  awards=makeAwards(restoredAwards);
  assess();
  return {
    notebook,stampAction,bindery,maskedNames,shioriRecords,
    get honours(){if(pendingAwards)assess();return awards;},
    get localProgress(){return !progressBeforePreview&&!ui.walk?.event;},
    get leaves(){return leaves;},
    people:directory.open,
    person:(id,back)=>directory.profile(id,back),
    get unreadLetters(){return canWritePost()?post.unread:0;},
    get lettersRead(){return canWritePost()?post.data.letters.length-post.unread:0;},
    // 見に行くリスト（98・129）: 名札から入れる
    addToGoList(name, quiet = false) { return addGo(name, quiet); },
    birchStory() {
      const mode = birchAccess(speciesCount(), ui.walk?.event, dev, progressBeforePreview);
      if (!mode || getLanguage() !== "ja") return null;
      return {notebook:mode === "save" ? birch : trialBirch, preview:mode === "preview", records:storyRecords};
    },
    onGoList: name => goList.includes(name),
    onShowMe:exchange.handle,photoNotice:exchange.notice,replyRecord:exchange.reply,updatePhotoNotice:exchange.update,
    devShowMe(){
      if(!dev)return;
      const o=field.list.find(o=>!book[o.name]&&visibleRecord(o));
      if(o)exchange.preview(o);
      return Object.keys(leaves.data.shared).length;
    },
    setDevProgressPreview(enabled) {
      if (!dev || enabled === Boolean(progressBeforePreview)) return;
      notebook.preview(enabled);
      if (enabled) {
        progressBeforePreview = { book, save, met, gifts, bingo, growth, useGrowth, leaves, atlas, awards };
        const now = Date.now();
        book = { ...structuredClone(book) };
        for (const name of groupOfName.keys()) book[name] ||= { t: now, npc: "", n: 1 };
        leaves=fieldLedger(field,()=>book,structuredClone(leaves.data));
        atlas=makeAtlas(structuredClone(atlas.data));
        awards=makeAwards(structuredClone(awards.data));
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
        ({ book, save, met, gifts, bingo, growth, useGrowth, leaves, atlas, awards } = progressBeforePreview);
        progressBeforePreview = null;
      }
      bookRevision++;rebuild();assess();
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
      met.clear();gifts=[];post.reset();recall.reset();
      if(canWritePost())writeProgress({[MET_KEY]:"[]",[GIFT_KEY]:"[]"});
      leaves=fieldLedger(field,()=>book,null);
      atlas=makeAtlas(defaultAtlas());atlas.save();
      legacyRank=0;awards=makeAwards(null);assess();
      leaves.change();
      growth = createGrowth(groupOf); persist();
      for (const n of npcs) n.greeted = false;
      rebuild();
    },
    nearby(px, pz) {
      const feet = playerFeetY?.();
      let best = null, bd = TALK_DIST;
      const returning = ui.returningToShiori?.();
      for (const n of npcs) {
        if (!unlocked(n)) continue;
        const d = talkDistance(n.mesh.position, px, pz, feet);
        // 最初の報告だけ、並木の入口に戻った位置（先輩から約5m）から呼びかけられる。
        if (returning && n.def.game === "guide" && d <= 6) { best = n; break; }
        if (d < bd) { bd = d; best = n; }
      }
      return best && { x: best.mesh.position.x, y: best.mesh.position.y, z: best.mesh.position.z, name: npcDisplayName(best.def), call: getLanguage() === "ja" ? best.def.call : undefined, talk: () => visit(best) };
    },
    get open() { return !el.hidden || !journalEl.hidden || !bookEl.hidden; },
    get bookOpen() { return !bookEl.hidden; },
    // クエストの難しさ（設定画面から）
    get difficulty() { return diffMode; },
    get difficultyNow() { return DIFF_NAMES[diff()]; },
    setDifficulty(v) {
      if(v!=="auto"&&!DIFF_ORDER.includes(v))return;
      diffMode=v;
      for (const batch of Object.values(save)) for(const s of Object.values(batch))lowerDifficulty(s,diff());
      persist();
      if(!journalEl.hidden)renderJournal();
      writeProgress({[DIFF_KEY]:v});
      renderLog();
    },
    // 難しさ「かんたん」で光らせる目印（受けていて、まだ見つけていないクエストの記録）
    glowTargets() {
      const out = [];
      for (const n of npcs) if (unlocked(n) && state(n) === "active" && diffFor(n) === "first") for (const o of current(n).records) { out.push(o); if (out.length >= 40) return out; }
      return out;
    },
    // ---- 開発者用: 条件を満たさなくても見られるように ----
    // 親しさの段階: [段階の番号, 名前] の一覧と、NPC の一覧（クエストをくれる人だけ）
    devFriendTiers: FRIEND_TIERS.map(([, name], i) => [i, name]).slice(1),
    devNpcs: () => npcs.filter((n) => !n.def.game).map((n) => [n.def.id, n.def.name]),
    // 確認用: 協力クエストを始める（グループにいなくても）
    devCoop() { startCoop(); return coop; },
    // 確認用: 次に話しかけたとき、思い出すクイズを出す
    devRecall(id) { const n=npcs.find(x=>x.def.id===id); if(n){recall.force(id);open(n);} },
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
    get cardRevision(){return bookRevision+awards.revision+coverRevision;},
    chooseTitle(back){
      if(!canOpenBook("rank"))return back();
      from(back,()=>{
        bookSec="rank";awardView="shelves";openBook();
      });
    },
    cardCover(){
      // 自動で替わる一枚、表紙の自由な名前やしおりを挟んだページは公開しない。
      const o=cover.species && visibleName(cover.species) && cover.photo ?
        leaves.rows(cover.species).find(v=>v.photo===cover.photo && leaves.available(v)):null;
      return {color:cover.color,binding:paper(),photo:o||null};
    },
    visibleRecord,
    readInvitation() {
      const mail=post.data.letters.find(l=>l.who==="shiori"&&l.kind==="invitation");
      if(mail)post.read(mail.n);
    },
    canTalk(id,x,z) {
      const n=npcs.find(n=>n.def.id===id);
      return !!n && unlocked(n) && talkDistance(n.mesh.position, x, z, playerFeetY?.()) <= CLICK_TALK_DIST;
    },
    // 目次にも常に「戻る」があるため、練習には表示中のページそのものを返す。
    firstLeaf() {
      const name=ui.walk?.photo("first")?.name;
      return isFirstLeaf(name) && !reader.seen.has(name) && !doneCount() ? name : "";
    },
    openFirstLeaf(back) {
      const name=ui.walk?.photo("first")?.name;
      const regular=isFirstLeaf(name);
      if (!regular && !(ui.walk?.reported&&firstNoteEntry())) return false;
      const show=()=>{ openBookAt("diary"); if(regular)readSpecies(name); };
      if(back)from(back,show);
      else show();
      return true;
    },
    firstNoteEntry,hasHeldPhoto:()=>requestContext.list("held").length>0,
    practicePage() {
      if(bookEl.hidden || bookEl.dataset.desk)return {book:"",species:false,bookDesk:!bookEl.hidden};
      const path=notebook.route;
      const bookTopic=bookSec==="tally"&&countTab==="themes"?"collect":
        bookSec==="review"&&review?.mode==="hide"&&review.queue[review.i]?"remember":
        bookSec==="rank"&&awardView==="wallet"?"points":
        path==="study/projects"?"research":path==="bingo/new/duo"?"together":"";
      return {book:bookSec,species:!!bookPage,bookTopic};
    },
    get atlas(){return atlas;},
    survey(){
      const tasks=[];
      for(const n of npcs)if(unlocked(n)&&state(n)==="active"){
        const q=current(n),mode=diffFor(n),clue=clueOf(q,n);
        tasks.push({
          name:q.name,who:callName(n),id:n.def.id,records:q.records,
          hidden:clue.hidden,locate:!!st(n).hint||mode==="first",mode,
        });
      }
      return {leaves,tasks,atlas,desk:requestContext.desk,who:callName,where:requestContext.where,allowed:visibleRecord,requests:requestContext,canRequest};
    },
    observerPhotos: () => Object.keys(book).filter(visibleName).sort((a,b)=>book[b].t-book[a].t)
      .flatMap(name=>leaves.rows(name).filter(leaves.available)),
    quizRecords(includeHigher=false) {
      const hidden=maskedNames();
      if(includeHigher)return obs.filter(o=>photoLicense(o)&&visibleName(o.name)&&!avoid.has(o.iconic)&&!hidden.has(o.name));
      return field.list.filter(o=>visibleRecord(o) && !hidden.has(o.name));
    },
    firstPageTime: () => Object.values(book).reduce((min,b)=>b?.t>0 && b.t<min?b.t:min,Infinity),
    chosenCoverId: () => cover.species && visibleName(cover.species) ? publicRecords(cover.species)[0]?.id : undefined,
    prepareCover: () => shouldShowCover() ? warmPhoto(coverRecord()?.photo, "medium", true) : null,
    // 名札の「まだ野帳にない」印と、野帳ボタンの数字に使う
    inBook: (name) => Boolean(book[name]),
    hasRecord: o=>leaves.owns(o),
    hasPhoto: o=>leaves.available(o),
    fieldSummary: name=>name ? leaves.summary(name) : leaves.counts(),
    requestsFor, requestText, photoActions, remember:meetings.remember,
    met: name => meetings.seen.has(name),
    bookCount: () => speciesCount(),
    collectionProgress,
    registrationPhoto(name,id){
      if(!canWritePost()||!book[name]||book[name].shown||!visibleName(name))return null;
      const o=field.byId.get(id);
      const record=o&&o.name===name&&visibleRecord(o)&&leaves.available(o)?o:null;
      return {label:record?speciesName(record,name):name,record};
    },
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
      const q = current(n), found=state(n)==="found", name=q && (found?q.name:requestLabel(q,n));
      return {id:n.def.id, name, photo:q&&(found||clueOf(q,n).show)?q.sample.photo:null,
        call:callName(n), accepted:!!q && st(n).active===q.name,
        found, x:n.mesh.position.x, z:n.mesh.position.z};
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
      return dailyRequest(all,book,ev?.eventSp,shioriRecords(),nameHash);
    },
    // 報告と進行中の相談を優先。新たに紹介する人は、実際に会いに行ける近さで選ぶ。
    nextStep(preferred) {
      if (!canRequest()) return {text:"並木で開いた写真、わたしの野帳と並べてみない？",notes:true};
      const p = ui.playerXZ?.();
      const distance = n => p ? Math.hypot(n.mesh.position.x-p.x,n.mesh.position.z-p.z) : 0;
      const list = npcs.filter(n=>!n.def.game && unlocked(n) && (st(n).active || !secret(n) || knownPerson(n)))
        .sort((a,b)=>Number(b.def.id===preferred)-Number(a.def.id===preferred) || distance(a)-distance(b));
      const found = list.find(n=>state(n)==="found");
      const person = n=>({id:n.def.id,call:getLanguage()==="ja"?callName(n):npcDisplayName(n.def)});
      if (found) return {text:`${callName(found)}に、見つけた一枚を見せに行こう。報告したら、一緒に野帳を開いてみてね。`,
        person:person(found),journal:true};
      const active = list.find(n=>state(n)==="active");
      if (active) return {text:`${callName(active)}と約束した「${requestLabel(current(active),active)}」、どこで見つかりそう？　クエストで手がかりを確かめてみよう。`,journal:true};
      if (busy()) return {text:"まずは、引き受けたお願いを確かめてみようか。",journal:true};
      const next = list.find(n=>state(n)==="none" && !st(n).paused && !sameActive(current(n).name));
      if (next) return {text:`${next.where?next.where+"の近くにいる":""}${callName(next)}${knownPerson(next)?"に、また会いに行こうか。":"を紹介するね。"}頭の上の「！」が目印だよ。${ui.walk&&!ui.walk.buddy?"最初のお手伝いが終わると、相棒と歩けるよ。":""}`,
        person:person(next)};
      return {text:"野帳を開いて、次の一枚を探してみようか。写真のすみっこにも、季節の手がかりがあるよ。",book:true};
    },
    recordWithShiori(o, place, firstReport=false) {
      const name = o.name;
      if (ui.walk?.event || !visibleRecord(o) || !shioriRecords()(o) || book[name]) return false;
      book[name] = { t: Date.now(), npc: "shiori", n: 1, o: o.id };
      leaves.register(name,o,"shiori",true);
      addSpot(name, o);
      return { gain: newInBook(name, book[name], place, firstReport) };
    },
    canKeepHunt: name => groupOfName.has(name),
    canAddPhoto(o) {
      if(progressBeforePreview || ui.walk?.event || !o || !visibleName(o.name) || !leaves.registered(o.name))return false;
      const now=field.byId.get(o.id);
      return !!now && now.name===o.name && now.photo===o.photo && !!photoLicense(o) && !leaves.owns(now);
    },
    addPhotos(rows,rule) {
      if(!Array.isArray(rows) || rows.length<1 || rows.length>3 || rows.some(o=>!this.canAddPhoto(o)) ||
        new Set(rows.map(o=>o.id)).size!==rows.length)return false;
      for(const o of rows){
        const result=leaves.register(o.name,o,rule==="hunt"?"hunt":"tag");
        if(result)ui.onExtraPhoto?.(result);
      }
      persistLeaves();
      if(!bookEl.hidden)renderBook();
      return true;
    },
    recordHunt(name, place, id) {
      const o=field.byId.get(id);
      if (progressBeforePreview || (ui.walk && ui.walk.access("hunt") !== "full") || o?.name!==name || !visibleName(name) || !groupOfName.has(name) || book[name]) return false;
      book[name] = { t: Date.now(), npc: null, n: 0, hunt: true, o:id };
      leaves.register(name,o,"hunt",true);
      newInBook(name, book[name], place);
      if (!bookEl.hidden) renderBook();
      return true;
    },
    // 季節に合わせて、人の服装を変える
    setWear(season, weather) {
      cast.season(season, weather);
      if (siteSurvey) for (const n of npcs) {
        const p = n.mesh.position;
        p.y = footAt(p.x, p.z, p.y);
      }
    },
    // グループの人が、自分の探している生き物を見つけた（受けた本人がそこへ行って観察すると完了）
    teamFound(name, x, z, by) {
      const n = npcs.find((n) => shareable(n) && current(n).name === name);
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
      const d = talkDistance(n.mesh.position, px, pz, playerFeetY?.());
      if (d <= CLICK_TALK_DIST) visit(n);
      else ui.showToast(`${callName(n)}に話しかけるには、もう少し近づこう（あと${Math.ceil(d - CLICK_TALK_DIST)}m）`, 2200);
      return true;
    },
    // 会話の窓・確認画面が開いているときのキー。処理したら true
    key(e) {
      if((journalEl.contains(e.target)||el.contains(e.target))&&e.target?.matches?.("input,select,textarea")) {
        if(e.code==="Escape"){e.preventDefault();e.target.blur();}
        return true;
      }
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
    toggleJournal, openJournal,
    toggleBook, openBookAt, from,
    findabilityOf: (name) => findability.get(name) || null,
    firstOfYear: () => firstOfYear().map((o) => spName(o.name)),
    activeCount: () => activeCount(),
    activeList,
    resumeJob() {
      if (!canRequest()) return;
      // 報告できる写真を先に案内し、名前が伏せられた依頼では手がかりだけを表示する。
      const jobs=npcs.filter(n=>st(n).active && unlocked(n));
      const n=jobs.find(n=>state(n)==="found") || jobs.find(n=>state(n)==="active");
      if (n) {
        const who=getLanguage()==="ja" ? callName(n) : npcDisplayName(n.def);
        const item=current(n);
        return {place:"journal",text:state(n)==="found" ?
          t("{name}に写真を報告",{name:who}) :
          t("{who}の依頼　「{what}」を探す",{who,what:requestLabel(item,n)})};
      }
      const paused=npcs.find(n=>isManualPause(st(n)));
      if(paused)return {place:"journal",text:t("中断した依頼を確認する")};
      const hidden=maskedNames();
      const choices=goList.filter(name=>!hidden.has(name) && showPersonName(name));
      const month=currentMonth();
      // 野帳と同じ順序で今月の手がかりを先に。すでに撮った一枚も現地で探せる。
      const next=choices.find(name=>tripInfo(tripRows(name),atlas,month).now)||choices[0];
      if (next) {
        const what=spName(next);
        return {place:"wish",what,text:t("見に行くリスト　{what}",{what})};
      }
    },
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
      rank: rankOf().name,
      found: Object.keys(book).length,
      total: collection().total,
      recent: printable().slice(0, 8).map(([name]) => ({
        name, group: ui.groupName?.({ group: groupOf(name) }) || "",
      })),
    }),
    // 記録の詳細を開いたとき。対象の生き物を近くで観察していれば「見つけた」、遠ければ近づくよう知らせる
    onCoop(m, fromName) {
      if (m.t === "cs") { coop = { k: m.k, ns: m.ns, found: {}, by: fromName }; ui.showToast(`${withSan(fromName)}が協力クエストを始めたよ：${m.ns.join("・")}。だれかが見つければOK（クエストの一覧で確認）`, 4500); renderLog(); if (!journalEl.hidden) renderJournal(); }
      else if (m.t === "cf" && coop && coop.k === m.k) coopFound(m.n, fromName);
    },
    onDetail(o, px, pz, inline = false) {
      if(!inline || ui.walk?.event || !o?.photo || avoid.has(o.group))return {found:false};
      const distance=Math.hypot(o.x-px,o.z-pz);
      const collected=leaves.openNearby(o,distance,NEAR_RADIUS);
      if(collected)addSpot(o.name,o);
      persistLeaves();
      let foundNow = false;
      if (coop && coop.ns.includes(o.name) && !coop.found[o.name] && Math.hypot(o.x - px, o.z - pz) <= obsDist(0)) {
        ui.sendTeam?.({ t: "cf", k: coop.k, n: o.name });
        coopFound(o.name, "あなた",o);
      }
      if (distance<=NEAR_RADIUS) notebook.observe(o);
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
        if(q.plan && o.id!==q.sample.id) {
          if(q.itinerary[0]?.id!==o.id || q.step===0)ui.showToast("同じ種の別の記録だね。お願いの一枚はクエストで確かめられるよ。",3000,noticeSlot(n));
          continue;
        }
        const d = Math.hypot(o.x - px, o.z - pz), od = obsDist(level(n), diffFor(n));
        if (d<=od && q.itinerary?.length>1 && q.step===0) {
          q.plan.step=1;
          st(n).hint=false;
          n.hinted=false;
          persist();renderLog();
          ui.showToast("一枚目を控えたよ。次は二枚目の記録を探そう。",3000,noticeSlot(n));
          continue;
        }
        if (d <= od) { markFound(n, q, o, inline); foundNow = true; }
        else ui.showToast(`${q.name}だ！もっと近くで観察しよう（あと${Math.ceil(d - od)}m）`,2500,noticeSlot(n));
      }
      return {found:foundNow,collected};
    },
    targets() {
      // 自動で簡単になったら、一度だけ知らせる
      for (const n of npcs) {
        if (!unlocked(n) || state(n) !== "active") continue;
        const k = easeSteps(n), s = st(n);
        if (k > (s.eased || 0) && DIFF_ORDER.indexOf(diffFor(n)) < DIFF_ORDER.indexOf(diff())) { // 実際に難しさが下がったときだけ
          s.eased = k; persist();
          ui.showToast(`なかなか見つからないので、ヒントを増やしたよ（難しさ「${DIFF_NAMES[diffFor(n)]}」）`,4000,noticeSlot(n));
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
      const hintAreas = npcs.filter((n) => unlocked(n) && state(n) === "active" && (st(n).hint || diffFor(n) === "first")).map(hintArea);
      // グループの人が見つけた場所（自分がまだ見つけていないクエストだけ）
      const spots = npcs.filter((n) => shareable(n) && teamSpots.has(current(n).name)).map((n) => ({ ...teamSpots.get(current(n).name), r: 10 }));
      // グループの人が地図のヒントを使ったクエストも、同じ円を出す
      const teamAreas = (ui.teamQuests?.() || []).flatMap((t) => t.list.filter((tq) => tq.h).map((tq) => [quest(tq.n), tq.lv || 0]))
        .filter(([q]) => q).map(([q, lv]) => ({ x: q.cx, z: q.cz, r: hintRadius(lv) }));
      const courseArea = course && course.stops[course.i] ? [{ x: course.stops[course.i].x, z: course.stops[course.i].z, r: 12 }] : [];
      const coopAreas = coop ? coop.ns.filter((k) => !coop.found[k]).map(quest).filter(Boolean).map((q) => ({ x: q.cx, z: q.cz, r: hintRadius(2) })) : [];
      return [...hintAreas, ...spots, ...teamAreas, ...courseArea, ...coopAreas];
    },
    // 見つけたあと、報告しに行く人（画面の端の緑の矢印・地図の緑の輪）
    reportTargets() {
      return npcs.filter((n) => unlocked(n) && state(n) === "found").map((n) => ({ x: n.mesh.position.x, z: n.mesh.position.z, name: getLanguage()==="ja"?callName(n):npcDisplayName(n.def) }));
    },
    gameDesks:()=>npcs.filter(n=>n.def.game==="tag"||n.def.id==="taikai").map(n=>[n.mesh.position.x,n.mesh.position.z]),
    // 未解放の人も含め、看板や動物を重ねない。遊びの進み具合で場所が変わらないようにする。
    meetingPlaces:()=>npcs.map(n=>[n.mesh.position.x,n.mesh.position.z]),
    npcPositions() {
      return npcs.filter(unlocked).map((n) => {
        const s = state(n);
        const gkind = n.def.game === "quiz" ? "quiz" : n.def.game === "guide" ? "guide" : n.def.game ? "game" : "";
        const gname = gkind === "quiz" ? `${npcDisplayName(n.def)}（生き物クイズ）`
          : gkind === "guide" ? `${npcDisplayName(n.def)}（案内役）`
          : n.def.game === "tag" ? `${npcDisplayName(n.def)}（生き物収集鬼ごっこ）`
          : gkind === "game" ? `${npcDisplayName(n.def)}（生き物争奪戦）` : npcDisplayName(n.def);
        return [n.mesh.position.x, n.mesh.position.z, n.def.game ? "" : s === "found" ? "?" : s === "none" ? "!" : "", knownPerson(n) || n.def.game ? gname : "", gkind, n.def.game === "tag" ? "鬼ごっこ" : gkind==="game" ? "争奪戦" : "", n.def.id];
      });
    },
    // 毎フレーム: 近くに来た人の方を向き、頭の上の印を出す。記録の場所に近づいたら「見つけた」
    get fewTabs() { return fewTabs; },
    setFewTabs(v) { fewTabs = !!v; writeProgress({fewTabs:v?"1":"0"}); if(!bookEl.hidden)renderBook(); },
    npcNameplates,
    measureWalkControls,
    get beep() { return beepOn; },
    setBeep(v) { beepOn = !!v; writeProgress({[BEEP_KEY]:v ? "1" : "0"}); },
    update(dt, px, pz, t, frustum, shadowCenter, shadowRadius=0, throughLens=false, eye=null) {
      hintTick(px, pz, t);
      cast.prepare(eye?.x??px,eye?.z??pz,throughLens,unlocked);
      const feet = playerFeetY?.();
      for (const n of npcs) {
        const shown = unlocked(n);
        const s = shown && state(n);
        personBounds.center.copy(n.mesh.position);
        // 報告先の光の柱は遠くからでも見える。
        const draw = shown && (s === "found" || talking === n || n.figure && (!frustum || frustum.intersectsSphere(personBounds)
          || (shadowRadius > 0 && personBounds.center.distanceToSquared(shadowCenter) < shadowRadius * shadowRadius)));
        drawPerson(n.mesh, draw);
        if (n.buddy) drawPerson(n.buddy, draw);
        n.mesh.visible = shown;
        if (n.buddy) n.buddy.visible = shown;
        if (!shown) continue;
        const q = current(n);
        let dx = px - n.mesh.position.x, dz = pz - n.mesh.position.z, d = talkDistance(n.mesh.position, px, pz, feet);
        // 散歩: 道のりを行ったり来たりする。近くに人がいるときや話しているときは立ち止まる
        let mv = 0;
        if (n.path && s!=="found" && d >= 9 && talking !== n && Math.abs(dx) < 300 && Math.abs(dz) < 300) {
          const [tx, tz] = n.path[n.leg], ex = tx - n.mesh.position.x, ez = tz - n.mesh.position.z, e = Math.hypot(ex, ez);
          if (n.pause > 0) n.pause -= dt;
          else if (e < 0.3) { n.leg ^= 1; n.pause = 2 + Math.random() * 4; }
          else {
            mv = Math.min(e, (n.isDog ? 1.2 : 1.0) * dt);
            n.mesh.position.x += (ex / e) * mv; n.mesh.position.z += (ez / e) * mv;
            n.mesh.position.y = footAt(n.mesh.position.x, n.mesh.position.z, n.mesh.position.y);
            n.yaw = Math.atan2(-ex, -ez);
            dx = px - n.mesh.position.x; dz = pz - n.mesh.position.z; d = talkDistance(n.mesh.position, px, pz, feet);
          }
        }
        const facing = facePlayer(dx, dz, n.mesh.rotation.y);
        const want = (d < 9 || talking === n) && !n.idle.seated ? facing : n.yaw;
        let dy = want - n.mesh.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        n.mesh.rotation.y += dy * Math.min(1, dt * 4);
        const quiet = ui.touch && (throughLens || eye && eye.y - n.mesh.position.y > 12);
        const bubble=n.mesh.userData.chatBubble?.sprite;
        if(bubble)bubble.visible=!throughLens && !quiet;
        n.label.visible = !throughLens && (!ui.touch || (!quiet && d < 16));
        if (d < 7 && !n.greeted && !quiet && q && s !== "active" && !throughLens && !talking) {
          n.greeted = true;
          if (!n.isDog && !n.idle.habit && !motionPreference.matches) n.greetAt = t;
          if(t>=nextHello && (!ui.touch || (!met.has(n.def.id) && !n.saidHello) || (s==="found" && n.saidReport!==q.name))) {
            n.saidHello=true;
            if(s==="found")n.saidReport=q.name;
            ui.showBubble(n.mesh,n.isDog?"ワン！":s==="found"?"見つかった？":friendTier(n)>=2?"あ、また来てくれたね！":n.idle.seated?"ひと休み？":"おーい！");
            const msg=n.mesh.userData.chatBubble?.sprite;
            if(msg)msg.position.y=n.label.position.y+.63;
            nextHello=t+5;
          }
        }
        if (d > 14) n.greeted = false;
        // シオリさん: 報告できるお願いがあれば「？」、まだ聞いていないお願いがあれば「！」（shiori.js が決める）
        const mark = s==="found" ? "?" : n.def.game === "guide" ? ui.guideMark?.() || null : s === "none" ? "!" : null;
        n.marks.beam.visible = !throughLens && s === "found";
        if (s === "found") n.marks.beam.material.opacity = 0.35 + Math.sin(t * 4) * 0.15;
        for (const [k, m] of Object.entries(n.marks)) {
          if (k === "beam") continue;
          m.visible = !throughLens && ((k === "g" && !(n.def.game === "guide" && mark)) || (k === mark && talking !== n));
          m.position.y = n.markY + Math.sin(t * 3) * 0.08;
        }
        n.phase += mv * (n.isDog ? 9 : 2.2);
        // 画面の外でも移動と近くの依頼は続ける。手足や表情だけを休ませる。
        if (draw) {
          const toPlayer = facing;
          let relYaw = toPlayer - n.mesh.rotation.y;
          relYaw = Math.atan2(Math.sin(relYaw), Math.cos(relYaw));
          if (n.isDog) n.mesh.userData.animate(n.phase, mv > 0 ? 0.45 : 0, t);
          else if(n.figure) {
            const rise = Number.isFinite(feet) ? feet - n.mesh.position.y : 0;
            n.idle.lookPitch = d < 9 && !n.idle.seated ? Math.atan2(rise, Math.max(1, Math.hypot(dx, dz))) : 0;
            posture(n,t,dt,d,relYaw,mv>0,talking===n);
            if (resident(n.def.id) && d < 74) {
              passBy(n, dt, d, throughLens || quiet || mv || talking || motionPreference.matches, ui, met.has(n.def.id));
            }
            if (n.greetAt != null) {
              if (t-n.greetAt > 1.6 || mv || talking === n || motionPreference.matches) n.greetAt = null;
              else greet(n.figure.userData.rig, t-n.greetAt, n.style === "shiori");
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
          b.position.y = footAt(b.position.x, b.position.z, b.position.y);
          n.bphase += bm * (n.isDog ? 2.2 : 9);
          if (draw && n.isDog) {
            let bRel = Math.atan2(-(px - b.position.x), -(pz - b.position.z)) - b.rotation.y;
            bRel = Math.atan2(Math.sin(bRel), Math.cos(bRel));
            posture(n,t,dt,d,bRel,bm>.003,talking===n);
          }
          else if (draw) b.userData.animate(n.bphase, bm > 0.003 ? 0.45 : 0, t);
        }
        // 記録の近くに来たら、いるかもしれないことだけ知らせる（通り過ぎるだけでは見つけたことにしない）
        if (s === "active") {
          const near = q.records.some((o) => Math.hypot(o.x - px, o.z - pz) < NEAR_HINT);
          if (near && !n.hinted) {
            n.hinted = true;
            const next = ui.touch ? "写真の目印を探そう" : "目印を中央に合わせてクリック";
            ui.showToast(`${requestLabel(q,n)}はこの近くかも。${next}`,3000,noticeSlot(n));
          }
          if (!near && q.records.every((o) => Math.hypot(o.x - px, o.z - pz) > NEAR_HINT * 2)) n.hinted = false;
        }
      }
    },
  };
}
