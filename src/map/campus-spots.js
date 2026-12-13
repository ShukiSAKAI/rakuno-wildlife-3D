// キャンパスの3D設置物: 学内の掲示板（4か所・それぞれ別内容）、ミニ解説看板（4か所）、季節の「開花・渡り鳥だより」。
// 近づいて E キー（スマホは下の案内タップ）または 14m 以内で直接タップすると解説・掲示板の窓を開く。
import * as THREE from "three";
import { icon } from "../ui/icons.js";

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
  return s;
}

// 3D の掲示板（屋根つき）またはミニ解説看板
function makeSpotMesh(kind, label) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.9 });
  const boardMat = new THREE.MeshStandardMaterial({ color: kind === "board" ? 0x23392a : 0x3d6b35, roughness: 0.8 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf6f7f3, roughness: 0.9 });

  if (kind === "board") {
    for (const sx of [-0.95, 0.95]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), wood);
      post.position.set(sx, 1.1, 0);
      g.add(post);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 0.1), boardMat);
    frame.position.set(0, 1.55, 0);
    g.add(frame);
    // 紙の掲示イメージ（3枚）
    for (const px of [-0.58, 0, 0.58]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.66, 0.12), paperMat);
      p.position.set(px, 1.55, 0);
      g.add(p);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.12, 0.52), wood);
    roof.position.set(0, 2.24, 0);
    g.add(roof);
    const sp = labelSprite(label, "rgba(35,57,42,.92)");
    sp.position.y = 2.75;
    g.add(sp);
  } else {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.25, 0.1), wood);
    post.position.set(0, 0.62, 0);
    g.add(post);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.08), boardMat);
    plate.position.set(0, 1.22, 0.04);
    plate.rotation.x = -0.38;
    g.add(plate);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.5, 0.09), paperMat);
    face.position.set(0, 1.22, 0.04);
    face.rotation.x = -0.38;
    g.add(face);
    const sp = labelSprite(label, "rgba(61,107,53,.92)");
    sp.position.y = 1.9;
    g.add(sp);
  }
  return g;
}

// ctx: { scene, buildings, waterPolys, heightAt, isFree, occupied, home, obs, seasonNow, photoAttrs, showDetail, warpToObs, panelOpened, panelClosed }
export function createCampusSpots(ctx) {
  const spots = [];
  const occupied = (ctx.occupied || []).map((p) => [p[0], p[1]]);
  const isClear = (x, z) => ctx.isFree(x, z)
    && spots.every((s) => Math.hypot(s.x - x, s.z - z) > 5)
    && occupied.every(([ox, oz]) => Math.hypot(ox - x, oz - z) > 5);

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
        if (isClear(x, z)) return [x, z];
      }
    }
    return [f.cx, f.maxZ + extraDist + 4];
  }
  function findClearNear(x0, z0) {
    for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [5, 3], [-5, 3], [5, -3], [-5, -3]]) {
      if (isClear(x0 + dx, z0 + dz)) return [x0 + dx, z0 + dz];
    }
    return [x0, z0];
  }

  const byName = (name) => ctx.buildings.find((b) => b.name === name);
  const infoOffices = ctx.buildings.filter((b) => b.name === "案内所")
    .sort((a, b) => Math.hypot(a.cx - ctx.home.x, a.cz - ctx.home.z) - Math.hypot(b.cx - ctx.home.x, b.cz - ctx.home.z));

  const placeSpot = (def, pt) => {
    if (!pt) return;
    const [x, z] = pt;
    const y = ctx.heightAt(x, z);
    const mesh = makeSpotMesh(def.kind, def.short);
    mesh.position.set(x, y, z);
    if (Number.isFinite(def.rot)) mesh.rotation.y = def.rot; // 向きを決めた掲示板（企画展は道路と平行）
    const idx = spots.length;
    mesh.traverse((o) => { o.userData.spotIndex = idx; });
    ctx.scene.add(mesh);
    spots.push({ ...def, x, z, mesh });
  };

  // ---- 掲示板（59）× 4か所（それぞれ別内容） ----
  placeSpot({ id: "board-hall", kind: "board", short: "掲示板（新着）", title: "酪農学園ホール前 掲示板：今週の新着記録" }, findNearBuilding(byName("酪農学園ホール"), 5));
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
    id: "sign-barn", kind: "sign", short: "解説：牛舎と牧草地", title: "牛舎・牧草地の解説看板",
    body: "大学の実習農場では乳牛の飼育や牧草の栽培が行われています。開けた牧草地や畑のまわりは、林とはちがう鳥や昆虫、草花が見つかる大切な環境です。実際のキャンパスでは牛舎や畑の中には入らず、道の外から観察しましょう。",
  }, findNearBuilding(byName("インテリジェント牛舎"), 6));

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
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "掲示板・解説看板");
  document.body.append(panel);
  for (const ev of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) panel.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  function close() {
    if (panel.hidden) return;
    panel.hidden = true;
    ctx.panelClosed?.();
  }

  function renderSpotContent(spot) {
    const recommended = ctx.obs.filter((o) => ctx.recommendObservation?.(o) !== false);
    let inner = "";
    let pickList = [];
    if (spot.id === "board-hall") {
      // 今週の新着記録（なければ最新の登録記録5件）
      const recent = recommended.filter((o) => o.photo && o.added).sort((a, b) => (b.added > a.added ? 1 : -1)).slice(0, 5);
      pickList = recent;
      inner = `<p>iNaturalist「酪農学園大学の生き物マップ」に最近登録された観察記録です。押すとその記録の場所へワープして見られます。</p>
        <ul class="sp-list">${recent.map((o, i) => `<li><button type="button" class="sp-rec" data-i="${i}">
          <img ${ctx.photoAttrs(o.photo, "64px", "medium")} alt="" />
          <span><b>${esc(o.name)}</b><small>${esc(o.added)} 登録・${esc(o.user || "")}</small></span>
        </button></li>`).join("")}</ul>`;
    } else if (spot.id === "board-kurosawa") {
      const s = ctx.seasonNow?.() || "spring";
      const b = SEASON_BULLETINS[s] || SEASON_BULLETINS.spring;
      const seasonal = recommended.filter((o) => o.photo && b.months.includes(Number(o.date?.slice(5, 7)))).slice(0, 4);
      pickList = seasonal;
      inner = `<div class="sp-season"><h4>${icon("leaf")} ${esc(b.title)}</h4><p>${esc(b.lead)}</p><p class="sp-tip">${icon("star")} ${esc(b.tip)}</p></div>
        <h4>この季節の代表的な記録</h4>
        <ul class="sp-list">${seasonal.map((o, i) => `<li><button type="button" class="sp-rec" data-i="${i}">
          <img ${ctx.photoAttrs(o.photo, "64px", "medium")} alt="" />
          <span><b>${esc(o.name)}</b><small>${esc(o.date || "")}</small></span>
        </button></li>`).join("")}</ul>`;
    } else if (spot.id === "board-info1") {
      const rState = riddleState();
      inner = `<p>酪農学園大学 いきもの散歩へようこそ！初めての方は、次の順番で歩くのがおすすめです。</p>
        <ol class="sp-steps">
          <li><b>白樺並木コース</b>を歩いて、キャンパスの雰囲気と操作に慣れる</li>
          <li>頭に「！」の出ている人から<b>生き物クエスト</b>を受けて野帳（図鑑）を埋める</li>
          <li>酪農学園本館のそばの<b>問野 コトハ</b>（生き物クイズ）や、中央館のそばの<b>競野 ハヤト</b>（生き物争奪戦）に挑戦する</li>
        </ol>
        <div class="sp-riddle-box">
          <h4>${icon("search")} キャンパスのなぞ解き散歩（全4問）</h4>
          <p>手がかりを読んで、キャンパスの名所を順番に巡るミニゲームです。</p>
          ${rState.step >= RIDDLES.length ? "<p>全問クリア</p>" : ""}
          <button type="button" class="sp-riddle-start">${icon("play")} ${rState.active ? "なぞ解き散歩をやり直す" : "なぞ解き散歩をはじめる"}</button>
        </div>`;
    } else if (spot.id === "board-info2") {
      const pastureObs = recommended.filter((o) => o.photo && o.name).slice(0, 3);
      pickList = pastureObs;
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

    panel.innerHTML = `<div class="sp-head"><b>${icon(spot.kind === "board" ? "book" : "info")} ${esc(spot.title)}</b><button type="button" class="sp-close" aria-label="閉じる">×</button></div>
      <p class="draft-notice">${icon("info")} ※ この文章はテスト用の仮のものです。不自然な表現を含め、正式公開までに見直して修正します。</p>
      <div class="sp-body">${inner}</div>
      <div class="sp-buttons"><button type="button" class="sp-close-btn">閉じる</button></div>`;
    panel.querySelectorAll(".sp-close, .sp-close-btn").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); close(); }));
    panel.querySelectorAll(".sp-rec").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      const o = pickList[Number(b.dataset.i)];
      if (o) { close(); ctx.warpToObs?.(o, "元の看板"); }
    }));
    panel.querySelector(".sp-riddle-start")?.addEventListener("click", (e) => {
      e.stopPropagation();
      close();
      startRiddleWalk();
    });
  }

  // ---- なぞ解き散歩（50）: キャンパスの4か所を手がかりで巡る ----
  const RIDDLE_KEY = "riddleWalk1";
  const centralBld = byName("中央館");
  const barnBld = byName("インテリジェント牛舎");
  const pondPt = mainPond?.[0];
  const RIDDLES = [
    { name: "白樺並木", x: ctx.home.x, z: ctx.home.z, r: 18, clue: "白い幹がならぶ大学のシンボル。春は新緑、冬は雪景色が映える並木道の入口へ向かおう。" },
    centralBld ? { name: "中央館", x: centralBld.cx, z: centralBld.cz, r: 30, clue: "キャンパスの中でひときわ高くそびえる建物。屋上からは大学じゅうを見渡せる場所のそばへ行こう。" } : null,
    pondPt ? { name: "成池", x: pondPt[0], z: pondPt[1], r: 28, clue: "水鳥やトンボ、水辺の草花が集まる、大学構内の静かな池のほとりへ向かおう。" } : null,
    barnBld ? { name: "インテリジェント牛舎", x: barnBld.cx, z: barnBld.cz, r: 32, clue: "乳牛たちが暮らし、牧草地が広がる実習エリア。インテリジェント牛舎のそばへ向かおう。" } : null,
  ].filter(Boolean);

  let riddle = (() => {
    try {
      const s = JSON.parse(localStorage.getItem(RIDDLE_KEY) || "null");
      if (s && typeof s === "object") return { active: !!s.active, step: Number(s.step) || 0 };
    } catch { /* 無視 */ }
    return { active: false, step: 0 };
  })();
  let riddleBeforePreview = null;
  const saveRiddle = () => { if (!riddleBeforePreview) try { localStorage.setItem(RIDDLE_KEY, JSON.stringify(riddle)); } catch { /* 無視 */ } };
  const riddleState = () => riddle;

  const riddleHud = document.createElement("div");
  riddleHud.id = "riddle-hud";
  riddleHud.hidden = true;
  document.getElementById("hud")?.append(riddleHud);
  for (const ev of ["click", "pointerdown"]) riddleHud.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  function renderRiddleHud() {
    if (!riddle.active || riddle.step >= RIDDLES.length) { riddleHud.hidden = true; return; }
    const cur = RIDDLES[riddle.step];
    riddleHud.hidden = false;
    riddleHud.innerHTML = `<div class="rh-head"><b>${icon("search")} なぞ解き散歩（${riddle.step + 1}/${RIDDLES.length}）</b><button type="button" class="rh-stop" aria-label="なぞ解きをやめる">×</button></div>
      <p>${esc(cur.clue)}</p>`;
    riddleHud.querySelector(".rh-stop").onclick = (e) => {
      e.stopPropagation();
      riddle.active = false;
      saveRiddle();
      renderRiddleHud();
      ctx.showToast?.("なぞ解き散歩をやめました", 2000);
    };
  }
  function startRiddleWalk() {
    riddle = { active: true, step: 0 };
    saveRiddle();
    renderRiddleHud();
    ctx.showToast?.("なぞ解き散歩スタート！左上の手がかりを読んで場所を探そう", 3600);
  }
  renderRiddleHud();

  function open(spot) {
    if (spot.id === "board-exhibit") { ctx.openExhibition?.(); return; }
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
      if (e.code === "Escape" || e.code === "Enter") { close(); e.preventDefault(); }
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
