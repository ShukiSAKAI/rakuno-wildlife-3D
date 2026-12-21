import {writeProgress} from "../progress/write.js";
// キャンパスの3D設置物: 学内の掲示板（4か所・それぞれ別内容）、ミニ解説看板（4か所）、季節の「開花・渡り鳥だより」。
// 近づいて E キー（スマホは下の案内タップ）または 14m 以内で直接タップすると解説・掲示板の窓を開く。
import * as THREE from "three";
import { makeNoticeBoard } from "./notice-art.js";
import { closeSheet, resetSheet, swipeToClose } from "../ui/sheet.js";
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { askConfirm } from "../ui/confirm.js";

const READ_DIST = 5.0;
const CLICK_DIST = 14.0;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// 季節ごとの「開花・渡り鳥だより」（51）
export const SEASON_BULLETINS = {
  spring: {
    title: "春の開花・渡り鳥だより",
    lead: "雪解けとともに白樺並木や林の足元で春の草花が咲きはじめ、夏鳥のさえずりが聞こえる季節です。",
    tip: "季節のお題：林のふちや並木道で、春（3〜5月）に記録された植物や小鳥を2種類見つけてみよう。",
    months: [3, 4, 5],
  },
  summer: {
    title: "夏の森・草原だより",
    lead: "牧草地や林がいちばん緑濃くなる時期。池のまわりと牧草地で、どんな観察記録があるか見比べてみよう。",
    tip: "季節のお題：池のまわりや牧草地のそばで、夏（6〜8月）に記録された生き物を探してみよう。",
    months: [6, 7, 8],
  },
  autumn: {
    title: "秋の紅葉・渡り鳥だより",
    lead: "木の実が目立ちはじめ、冬に向けて移動する渡り鳥がキャンパスに立ち寄る季節です。",
    tip: "季節のお題：林の中で、秋（9〜11月）に記録された生き物を探してみよう。",
    months: [9, 10, 11],
  },
  winter: {
    title: "冬の雪原・冬鳥だより",
    lead: "葉が落ちた林では小鳥の姿を見つけやすくなります。雪の上の足あとや、冬ならではの鳥の記録に注目です。",
    tip: "季節のお題：冬の時期（12〜2月）に記録された鳥や哺乳類を野帳や全体図で探してみよう。",
    months: [12, 1, 2],
  },
};

function labelSprite(text, bg) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  g.font = "bold 28px sans-serif";
  const w = Math.ceil(g.measureText(text).width) + 24;
  c.width = w; c.height = 42;
  g.font = "bold 28px sans-serif";
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, 42, 10); g.fill();
  g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(text, 12, 22);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.set(w / 120, 42 / 120, 1);
  // 看板のそばでも文字が画面を覆わないよう、縦・横の両方で上限を決める。
  const view = new THREE.Vector3();
  s.onBeforeRender = (_renderer, _scene, camera) => {
    const depth = -view.setFromMatrixPosition(s.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z;
    const projection = camera.projectionMatrix.elements;
    const k = Math.min(1 / 120, 1.48 * depth / (projection[0] * w), .114 * depth / (projection[5] * 42));
    if (k > 0 && s.scale.x !== k * w) {
      s.scale.set(k * w, k * 42, 1);
      s.updateMatrixWorld();
    }
  };
  return s;
}

// 3D の掲示板（屋根つき）またはミニ解説看板
function makeSpotMesh({ id, kind, short }) {
  const large = kind === "board";
  const g = makeNoticeBoard(id, large);
  const sp = labelSprite(short, large ? "rgba(35,57,42,.92)" : "rgba(61,107,53,.92)");
  sp.position.y = large ? 2.75 : 1.9;
  g.add(sp);
  return g;
}

// ctx: { scene, buildings, waterPolys, heightAt, insideBuilding, isFree, occupied, home, obs, seasonNow, photoAttrs, showDetail, warpToObs, panelOpened, panelClosed }
export function createCampusSpots(ctx) {
  const spots = [];
  const occupied = (ctx.occupied || []).map((p) => [p[0], p[1]]);
  const unoccupied = (x, z) => !ctx.insideBuilding(x,z)
    && spots.every((s) => Math.hypot(s.x - x, s.z - z) > 5)
    && occupied.every(([ox, oz]) => Math.hypot(ox - x, oz - z) > 5);
  const isClear = (x,z) => unoccupied(x,z) && ctx.isFree(x,z);

  function findNearBuilding(f, extraDist = 5) {
    if (!f) return null;
    for (const dist of [extraDist, extraDist + 3, extraDist + 6, extraDist + 9]) {
      const cands = [
        [f.cx, f.maxZ + dist], [f.cx, f.minZ - dist],
        [f.maxX + dist, f.cz], [f.minX - dist, f.cz],
        [f.maxX + dist * 0.7, f.maxZ + dist * 0.7], [f.minX - dist * 0.7, f.maxZ + dist * 0.7],
        [f.maxX + dist * 0.7, f.minZ - dist * 0.7], [f.minX - dist * 0.7, f.minZ - dist * 0.7],
      ];
      for (const [x, z] of cands) {
        // 広い棟の反対側に回る前に、元の並びから数歩離れた路肩を探す。
        if (!unoccupied(x,z)) continue;
        const place = findClearNear(x,z,6);
        if (place) return place;
      }
    }
    return findClearNear(f.cx, f.maxZ + extraDist + 4);
  }
  function findClearNear(x0, z0, radius=18) {
    if (isClear(x0,z0)) return [x0,z0];
    for (let r=1; r<=radius; r++) for (let i=0; i<16; i++) {
      const x=x0+r*Math.cos(i*Math.PI/8), z=z0+r*Math.sin(i*Math.PI/8);
      if (isClear(x,z)) return [x,z];
    }
    return null;
  }

  const byName = (name) => ctx.buildings.find((b) => b.name === name);
  const infoOffices = ctx.buildings.filter((b) => b.name === "案内所")
    .sort((a, b) => Math.hypot(a.cx - ctx.home.x, a.cz - ctx.home.z) - Math.hypot(b.cx - ctx.home.x, b.cz - ctx.home.z));

  const placeSpot = (def, pt) => {
    if (!pt) return;
    const [x, z] = pt;
    const y = ctx.heightAt(x, z);
    const mesh = makeSpotMesh(def);
    mesh.position.set(x, y, z);
    if (Number.isFinite(def.rot)) mesh.rotation.y = def.rot; // 向きを決めた掲示板（企画展は道路と平行）
    const idx = spots.length;
    mesh.traverse((o) => { o.userData.spotIndex = idx; });
    ctx.scene.add(mesh);
    spots.push({ ...def, x, z, mesh });
  };

  // ---- 掲示板（59）× 4か所（それぞれ別内容） ----
  placeSpot({ id: "board-hall", kind: "board", short: "掲示板（新着）", title: "酪農学園ホール前 掲示板：新着の観察記録" }, findNearBuilding(byName("酪農学園ホール"), 5));
  placeSpot({ id: "board-kurosawa", kind: "board", short: "掲示板（季節）", title: "黒澤記念講堂前 掲示板：季節の開花・渡り鳥だより" }, findNearBuilding(byName("黒澤記念講堂"), 5));
  placeSpot({ id: "board-info1", kind: "board", short: "掲示板（案内）", title: "案内所（正門側） 掲示板：キャンパス散歩ガイド" }, findNearBuilding(infoOffices[0], 4));
  // 企画展（68）: 酪農学園本館の白樺並木側の入口あたり。場所と向きは main.js が決める
  if (ctx.exhibitSpot) placeSpot({ id: "board-exhibit", kind: "board", short: "生き物掲示板", title: "生き物掲示板", rot: ctx.exhibitSpot.rot }, [ctx.exhibitSpot.x, ctx.exhibitSpot.z]);
  placeSpot({ id: "board-info2", kind: "board", short: "掲示板（マナー）", title: "案内所（牧場側） 掲示板：観察マナーと農場の生き物" }, findNearBuilding(infoOffices[1] || infoOffices[0], 5));

  // ---- ミニ解説看板（56）× 4か所 ----
  placeSpot({
    id: "sign-birches", kind: "sign", short: "解説：白樺並木", title: "白樺並木の解説看板",
    body: "酪農学園大学の象徴である白樺並木です。春は新緑、夏は木陰、秋は黄葉、冬は白い幹と雪景色と、四季の変化を間近に感じられます。並木沿いの木々ではシジュウカラやハシブトガラなどの小鳥がよく観察されています。",
  }, findClearNear(ctx.home.x + 5, ctx.home.z - 2));

  placeSpot({
    id: "sign-barn", kind: "sign", rot: -0.84, short: "解説：牛舎と牧草地", title: "牛舎・牧草地の解説看板",
    body: "大学の実習農場では乳牛の飼育や牧草の栽培が行われています。開けた牧草地や畑のまわりは、林とはちがう鳥や昆虫、草花が見つかる大切な環境です。実際のキャンパスでは牛舎や畑の中には入らず、道の外から観察しましょう。",
  }, (ctx.farmRoad && findClearNear(...ctx.farmRoad,6)) || findNearBuilding(byName("フリーストール牛舎"), 6));

  // 大学構内の池（成池）のほとり
  const mainPond = (ctx.waterPolys || []).slice().sort((a, b) => b.length - a.length)[0];
  if (mainPond && mainPond.length) {
    const [px, pz] = mainPond[0];
    placeSpot({
      id: "sign-pond", kind: "sign", short: "解説：成池", title: "成池（なりいけ）の解説看板",
      body: "大学構内にある成池（なりいけ）のほとりです。池や水辺のまわりには、水鳥・トンボ・カエル・水辺の植物など、林や校舎まわりとは異なる生き物が集まります。全体図や野帳の「水辺（池）」絞り込みで、どんな種が記録されているか見比べてみましょう。",
      // 222: 水辺の注意
      caution: "水辺では、岸に近づきすぎない・身をのり出さない。足もとがぬかるんでいたら、近づかずに離れて見ましょう。水や泥にさわったら、あとで手を洗いましょう。",
    }, findClearNear(px + 3, pz + 3));
  }

  placeSpot({
    id: "sign-wildlife", kind: "sign", short: "解説：野生動物医学", title: "野生動物医学センター 解説看板",
    body: "北海道の豊かな野生動物と人との共存を研究する施設です。キタキツネはエキノコックス症の寄生虫を持つことがあるため、絶対に近づいたりえさをあげたりしないでください。また、アライグマなどの外来種問題についても学ぶことができます。",
  }, findNearBuilding(byName("野生動物医学センター"), 6));

  // パネル（モーダル）
  const panel = document.createElement("div");
  panel.id = "spot-panel";
  panel.className = "sheet";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "掲示板・解説看板");
  document.body.append(panel);
  for (const ev of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) panel.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  function close() {
    if (closeSheet(panel)) ctx.panelClosed?.();
  }
  swipeToClose(panel, ".sp-head", close);

  function renderSpotContent(spot) {
    const recommended = ctx.obs.filter((o) => ctx.recommendObservation?.(o) !== false);
    let inner = "";
    let pickList = [];
    const records = (items, caption) => items.length ? `<p class="sp-invite">${icon("here")} 写真を選ぶと、記録された場所へ移動します。</p>
      <ul class="sp-list">${items.map((o, i) => `<li><button type="button" class="sp-rec" data-i="${i}">
        <span class="sp-thumb">${icon("photo")}<img ${ctx.photoAttrs(o.photo, "64px", "medium")} alt="" /></span>
        <span><b>${esc(o.name)}</b><small translate="no">${esc(caption(o))}</small></span>
      </button></li>`).join("")}</ul>` : "<p>今は表示できる記録がありません。</p>";
    if (spot.id === "board-hall") {
      // 登録の新しい順。今週だけとは限らない。
      const recent = recommended.filter((o) => o.photo && o.added).sort((a, b) => (b.added > a.added ? 1 : -1)).slice(0, 5);
      pickList = recent;
      inner = records(recent, o => `${o.added} 登録${o.user ? "・" + o.user : ""}`)
        + "<p class=\"sp-source\">iNaturalist「酪農学園大学の生き物マップ」より</p>";
    } else if (spot.id === "board-kurosawa") {
      const s = ctx.seasonNow?.() || "spring";
      const b = SEASON_BULLETINS[s] || SEASON_BULLETINS.spring;
      const seasonal = recommended.filter((o) => o.photo && b.months.includes(Number(o.date?.slice(5, 7)))).slice(0, 4);
      pickList = seasonal;
      inner = `<div class="sp-season"><h4>${icon("leaf")} ${esc(b.title)}</h4><p>${esc(b.lead)}</p><p class="sp-tip">${icon("star")} ${esc(b.tip)}</p></div>
        <h4>この季節の観察記録</h4>${records(seasonal, o => o.date || "")}`;
    } else if (spot.id === "board-info1") {
      const rState = riddleState();
      inner = `<ol class="sp-steps">
          <li><b>並木を歩く</b>白樺並木でシオリさんと一緒に、最初の一枚を探そう。</li>
          <li><b>野帳に残す</b>「！」がついた人のお願いを聞こう。見つけたら、その人に報告してね。</li>
          <li><b>遊びに挑戦する</b>酪農学園本館のコトハさんは生き物クイズ、中央館のハヤトさんは生き物争奪戦の受付だよ。</li>
        </ol>
        <div class="sp-riddle-box">
          <h4>${illustration("clue")} なぞ解き散歩（全${RIDDLES.length}問）</h4>
          <p>手がかりから次の場所を探そう。着いたら、近くにある生き物の写真も見てみてね。</p>
          ${rState.step >= RIDDLES.length ? "<p>全問クリア</p>" : ""}
          <button type="button" class="sp-riddle-start">${icon("play")} ${rState.active ? "なぞ解き散歩をやり直す" : "なぞ解き散歩をはじめる"}</button>
        </div>`;
    } else if (spot.id === "board-info2") {
      inner = `<div class="sp-manner">${icon("info")} <b>実際のキャンパスでの観察マナー</b>
          <ul>
            <li>野生動物（キタキツネ・エゾリス・野鳥など）に近づきすぎず、えさをあげない</li>
            <li>牛舎・畑・立ち入り禁止エリアには入らず、通路から観察する</li>
            <li>歩きスマホをせず、立ち止まって安全を確かめてから画面を見る</li>
          </ul>
        </div>
        <p>農場のまわりでは、牧草地ならではの草花や鳥、昆虫が観察されています。</p>`;
    } else {
      inner = `<p class="sp-text">${esc(spot.body)}</p>${spot.caution ? `<p class="sp-caution">${icon("info")} <b>注意</b> ${esc(spot.caution)}</p>` : ""}`;
    }

    const mark={
      "board-hall":"photo","board-kurosawa":"season","board-info1":"sign","board-info2":"boot",
      "sign-birches":"tree","sign-barn":"buddy","sign-wildlife":"songbird","sign-pond":"Insecta",
    }[spot.id];
    const [place, topic] = spot.title.split("：");
    const title = topic || place.replace(/(の| )?解説看板$/, "");
    panel.innerHTML = `<div class="sheet-grip" aria-hidden="true"></div>
      <div class="sp-head"><button type="button" class="paper-prev" aria-label="戻る">${icon("back")}<span>戻る</span></button>
        <div><b>${esc(title)}</b></div>
        <button type="button" class="sp-close" aria-label="閉じる">×</button></div>
      <div class="sp-body"><p class="sp-location">${illustration(mark || "info")}${esc(topic ? place : "キャンパスの解説看板")}</p>${inner}<p class="draft-notice">この案内文は仮のものです。公開までに内容を見直します。</p></div>`;
    panel.querySelector(".paper-prev").onclick = panel.querySelector(".sp-close").onclick = close;
    panel.querySelectorAll(".sp-thumb img").forEach(img => { img.onerror = () => { img.hidden = true; }; });
    panel.querySelectorAll(".sp-rec").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      const o = pickList[Number(b.dataset.i)];
      if (o) { close(); ctx.warpToObs?.(o, "元の看板"); }
    }));
    panel.querySelector(".sp-riddle-start")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (riddle.active && !await askConfirm({
        title:"最初のなぞからやり直す？",body:"今の手がかりと進み具合はリセットされます。",
        ok:"やり直す",cancel:"このまま続ける",
      })) return;
      if (panel.hidden || panel.dataset.spot!==spot.id) return;
      close();
      startRiddleWalk();
    });
  }

  // ---- なぞ解き散歩（50）: キャンパスの4か所を手がかりで巡る ----
  const RIDDLE_KEY = "riddleWalk1";
  const centralBld = byName("中央館");
  const barnSign = spots.find(s => s.id === "sign-barn");
  const pondPt = mainPond?.[0];
  const RIDDLES = [
    { name: "白樺並木", x: ctx.home.x, z: ctx.home.z, r: 18, clue: "白い幹がならぶ大学のシンボル。春は新緑、冬は雪景色が映える並木道の入口へ向かおう。" },
    centralBld ? { name: "中央館", x: centralBld.cx, z: centralBld.cz, r: 30, clue: "キャンパスの中でひときわ高くそびえる建物。屋上からは大学じゅうを見渡せる場所のそばへ行こう。" } : null,
    pondPt ? { name: "成池", x: pondPt[0], z: pondPt[1], r: 28, clue: "水鳥やトンボ、水辺の草花が集まる、大学構内の静かな池のほとりへ向かおう。" } : null,
    barnSign ? { name: "牛舎と牧草地", x: barnSign.x, z: barnSign.z, r: 24, clue: "片側に牧草地、反対側に乳牛のいる牛舎。正門から続く並木道で、農場の解説看板を探そう。" } : null,
  ].filter(Boolean);

  let riddle = (() => {
    try {
      const s = JSON.parse(localStorage.getItem(RIDDLE_KEY) || "null");
      if (s && Number.isInteger(s.step) && s.step>=0 && s.step<=RIDDLES.length)
        return { active: !!s.active && s.step<RIDDLES.length, step:s.step };
    } catch { /* 無視 */ }
    return { active: false, step: 0 };
  })();
  let riddleBeforePreview = null;
  const saveRiddle = () => {
    if (!riddleBeforePreview) writeProgress({[RIDDLE_KEY]:JSON.stringify(riddle)});
  };
  const riddleState = () => riddle;

  const riddleHud = document.createElement("div");
  riddleHud.id = "riddle-hud";
  riddleHud.hidden = true;
  document.getElementById("hud")?.append(riddleHud);
  for (const ev of ["click", "pointerdown"]) riddleHud.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  let tucked=false;
  function renderRiddleHud() {
    if (!riddle.active || riddle.step >= RIDDLES.length) { riddleHud.hidden = true; return; }
    const cur = RIDDLES[riddle.step];
    riddleHud.hidden = false;
    riddleHud.innerHTML = `<div class="rh-head">
      <button type="button" class="rh-fold" aria-controls="riddle-clue">
        ${illustration("clue")}<span>なぞ解き <b>${riddle.step+1}/${RIDDLES.length}</b></span>
      </button>
      <button type="button" class="rh-stop" aria-label="なぞ解き散歩をやめる">やめる</button></div>
      <p id="riddle-clue">${esc(cur.clue)}</p>`;
    const fold=riddleHud.querySelector(".rh-fold"),hint=riddleHud.querySelector("p"),stop=riddleHud.querySelector(".rh-stop");
    function refresh(){
      fold.setAttribute("aria-expanded",String(!tucked));
      fold.setAttribute("aria-label",`なぞ解き ${riddle.step+1}問目の手がかりを${tucked?"開く":"たたむ"}`);
      hint.hidden=stop.hidden=tucked;
    }
    fold.onclick=()=>{tucked=!tucked;refresh();};
    refresh();
    stop.onclick = async (e) => {
      e.stopPropagation();
      if(!await askConfirm({title:"なぞ解き散歩をやめる？",body:"次に案内所から始めると、また最初のなぞからになります。",
        ok:"散歩をやめる",cancel:"続ける"}) || !stop.isConnected || !riddle.active)return;
      riddle.active = false;
      saveRiddle();
      renderRiddleHud();
      ctx.showToast?.("なぞ解き散歩をやめました", 2000);
    };
  }
  function startRiddleWalk() {
    tucked = false;
    riddle = { active: true, step: 0 };
    saveRiddle();
    renderRiddleHud();
    ctx.showToast?.("なぞ解き散歩スタート！左上の手がかりを読んで場所を探そう", 3600);
  }
  renderRiddleHud();

  function open(spot) {
    if (spot.id === "board-exhibit") { ctx.openExhibition?.(); return; }
    resetSheet(panel);
    panel.dataset.spot = spot.id;
    renderSpotContent(spot);
    panel.hidden = false;
    ctx.panelOpened?.();
  }

  return {
    setDevProgressPreview(enabled) {
      if (enabled && !riddleBeforePreview) {
        riddleBeforePreview = riddle;
        riddle = { active: false, step: RIDDLES.length };
      } else if (!enabled && riddleBeforePreview) {
        riddle = riddleBeforePreview;
        riddleBeforePreview = null;
      }
      renderRiddleHud();
    },
    nearby(px, pz) {
      let best = null, bd = READ_DIST;
      for (const s of spots) {
        const d = Math.hypot(s.x - px, s.z - pz);
        if (d < bd) { bd = d; best = s; }
      }
      return best && { x: best.x, z: best.z, name: best.short, open: () => open(best) };
    },
    pick(ray, px, pz) {
      const meshes = spots.map((s) => s.mesh);
      const hit = ray.intersectObjects(meshes, true).find((h) => h.object.userData.spotIndex !== undefined);
      if (!hit) return false;
      const s = spots[hit.object.userData.spotIndex];
      const d = Math.hypot(s.x - px, s.z - pz);
      if (d <= CLICK_DIST) open(s);
      return true;
    },
    key(e) {
      if (panel.hidden) return false;
      if (e.code === "Escape" || (e.code === "Enter" && !panel.contains(e.target))) { close(); e.preventDefault(); }
      return true;
    },
    close,
    update(px, pz) {
      if (!riddle.active || riddle.step >= RIDDLES.length) return;
      const cur = RIDDLES[riddle.step];
      if (Math.hypot(cur.x - px, cur.z - pz) <= cur.r) {
        riddle.step += 1;
        if (riddle.step >= RIDDLES.length) {
          riddle.active = false;
          saveRiddle();
          renderRiddleHud();
          ctx.showToast?.(`なぞ解き散歩 全${RIDDLES.length}問クリア！（最後は「${cur.name}」でした）`, 5000);
        } else {
          saveRiddle();
          renderRiddleHud();
          ctx.showToast?.(`なぞ解き 第${riddle.step}問クリア！「${cur.name}」に着いたよ。次の手がかりを見よう`, 4000);
        }
      }
    },
    startRiddleWalk,
    get isOpen() { return !panel.hidden; },
    get reading() { return panel.hidden ? "" : panel.dataset.spot; },
    list: () => spots.map(({ id, short, title, x, z }) => ({ id, short, title, x, z })),
  };
}
