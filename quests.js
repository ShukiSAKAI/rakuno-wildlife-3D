// 生き物クエスト: キャンパスにいる NPC から話を聞き、iNaturalist に記録された生き物を見つけて報告する。
// NPC とクエストに出す生き物は data/quests.json で決める（書き方はそのファイルの「_説明」）。
// 対象は、選んでいる季節に記録があり、プレイヤーが「苦手」に選んでいない分類の種から選ぶ。
// 進み具合（見つけた種・受けているクエスト）は季節ごとにブラウザへ保存する（オンラインの他の人とは共有しない）。
import * as THREE from "three";
import { icon } from "./icons.js";

const TALK_DIST = 3.5;     // 話しかけられる距離 (m)
const OBSERVE_DIST = 8;    // 記録の目印をここまで近くで観察（詳細を開く）したら「見つけた」(m)
const NEAR_HINT = 20;      // ここまで近づいたら「このあたりにいるかも」と知らせる (m)
const SAVE_KEY = "quests3";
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
  return s;
}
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
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fill = (t, sp) => String(t || "").replaceAll("{sp}", sp);
const nameHash = (t) => { let h = 2166136261; for (const ch of t) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };
const callName = (n) => (n.def.name.endsWith("先生") ? n.def.name.split(" ")[0] + "先生" : n.def.name.split(" ").pop() + "さん");

// config: data/quests.json の中身。obs: 観察記録（x, z, name, sci, iconic, photo, photoCredit, date, grade）
// buildings: 学内の名前のある建物（name, cx, cz, minX, maxX, minZ, maxZ）
// isFree(x, z): 人が立てる場所か。occupied: すでに何かがいる場所 [[x, z], ...]（牛など）
// inSeason(o, season): 記録がその季節のものか。ui: { showToast, showBubble, openPanel, closePanel }
export function createQuests({ scene, makePerson, heightAt, obs, buildings, isFree, occupied = [], inSeason, config, ui }) {
  const PER = config.perNpc || 3;
  const MAX_ACTIVE = config.maxActive || 5;
  const exclude = new Set(config.exclude || []);
  let avoid = new Set();   // プレイヤーが苦手に選んだ分類
  let season = "all";
  const nearestBuilding = (x, z) => buildings.reduce((b, f) => { const d = Math.hypot(f.cx - x, f.cz - z); return d < b.d ? { f, d } : b; }, { f: null, d: Infinity });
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
  const npcs = (config.npcs || []).map((def, i) => {
    const homes = (def.near || []).map((n) => buildings.find((f) => f.name === n)).filter(Boolean);
    let spot = null, home = null;
    for (const h of [...homes, buildings[(i * 7) % buildings.length]]) { spot = placeNear(h); if (spot) { home = h; break; } }
    spot ||= [0, 0];
    const mesh = makePerson(def.style);
    mesh.position.set(spot[0], heightAt(spot[0], spot[1]), spot[1]);
    mesh.add(labelSprite(def.name, def.unlockAfter ? "rgba(110,40,140,.9)" : "rgba(120,70,10,.85)"));
    const marks = { "!": markSprite("！", "#ffd23a"), "?": markSprite("？", "#9be36b") };
    for (const m of Object.values(marks)) { m.visible = false; mesh.add(m); }
    scene.add(mesh);
    return { def, quests: [], blocked: false, mesh, marks, where: home?.name || "キャンパス", yaw: (i * 2.4) % (Math.PI * 2), greeted: false };
  });

  // ---- 季節と苦手な分類に合わせて、NPC ごとのクエスト（探す生き物）を決める ----
  function build() {
    const all = new Map();   // 季節に記録のある種（苦手な分類も含む）
    for (const o of obs) {
      if (!o.photo || !o.name || exclude.has(o.name) || !inSeason(o, season)) continue;
      if (!all.has(o.name)) all.set(o.name, []);
      all.get(o.name).push(o);
    }
    const ok = (k) => !avoid.has(all.get(k)[0].iconic);
    const used = new Set();
    const quest = (name) => {
      const records = all.get(name);
      used.add(name);
      const cx = records.reduce((s, o) => s + o.x, 0) / records.length, cz = records.reduce((s, o) => s + o.z, 0) / records.length;
      const b = nearestBuilding(records[0].x, records[0].z);
      return { name, sci: records[0].sci, iconic: records[0].iconic, records, sample: records.find((o) => o.grade === "research") || records[0], cx, cz, months: topMonths(records), where: b.f && b.d < 250 ? b.f.name : null };
    };
    const auto = (n) => [...all.entries()]
      .filter(([k, v]) => (n.def.groups || []).includes(v[0].iconic) && !used.has(k) && JP.test(k) && !NOT_SPECIES.test(k));
    // 名前で決めてある NPC → レア NPC（記録の少ない順）→ ふつうの NPC（記録の多い順）の順に選ぶ（同じ種がだぶらないように）
    const order = [...npcs.filter((n) => n.def.species), ...npcs.filter((n) => !n.def.species && n.def.pick === "rare"), ...npcs.filter((n) => !n.def.species && n.def.pick !== "rare")];
    for (const n of order) {
      let cands;
      if (n.def.species) cands = n.def.species.filter((sp) => all.has(sp) && !used.has(sp));
      else {
        const list = auto(n);
        // 同じ数のときは、名前から決まる乱数で並べる（五十音順に偏らないように。毎回同じ順になる）
        list.sort((a, b) => (n.def.pick === "rare" ? a[1].length - b[1].length : b[1].length - a[1].length) || nameHash(a[0]) - nameHash(b[0]));
        cands = list.map(([k]) => k);
      }
      n.blocked = cands.length > 0 && cands.every((k) => !ok(k)); // 苦手な分類しか無いので頼めない
      n.quests = cands.filter(ok).slice(0, PER).map(quest);
    }
  }

  // ---- 進み具合: { 季節: { npcId: { done: [見つけて報告した種], active: 受けている種 | null, found: 見つけたか, hint: 地図のヒントを使ったか } } } ----
  let save = {};
  try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { save = {}; }
  const st = (n) => ((save[season] ||= {})[n.def.id] ||= { done: [], active: null, found: false });
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* 保存できなくても続ける */ } };
  // いま頼まれている（または頼まれる）クエスト
  const current = (n) => {
    const s = st(n);
    return n.quests.find((q) => q.name === s.active) || n.quests.find((q) => !s.done.includes(q.name));
  };
  const state = (n) => { const s = st(n), q = current(n); return !q ? "done" : s.active === q.name ? (s.found ? "found" : "active") : "none"; };
  const doneCount = () => Object.values(save).reduce((s, bySeason) => s + Object.values(bySeason).reduce((a, x) => a + (x.done?.length || 0), 0), 0);
  const unlocked = (n) => !n.def.unlockAfter || doneCount() >= n.def.unlockAfter;
  const activeCount = () => npcs.filter((n) => unlocked(n) && ["active", "found"].includes(state(n))).length;

  // ---- 会話の窓 ----
  const el = document.getElementById("quest");
  const logEl = document.getElementById("questlog");
  const journalEl = document.getElementById("journal");
  let talking = null;
  // map: 地図のヒント（ミニマップの黄色い円）を使っているか
  const hints = (q, map) => [
    q.where ? `${icon("here")} 「${esc(q.where)}」のあたりで記録されているよ` : `${icon("here")} キャンパスのどこかで記録されているよ`,
    q.months.length ? `${icon("clock")} ${q.months.join("月・")}月の記録が多いよ` : "",
    map ? `${icon("map")} ミニマップの黄色い円のあたりを探してみて` : "",
    `${icon("search")} 見つけたら、${OBSERVE_DIST}m 以内に近づいて目印を観察しよう（PC は F キーか Ctrl+クリック、スマホは ${icon("info")} か目印をタップ）`,
  ].filter(Boolean).map((t) => `<li>${t}</li>`).join("");
  const targetCard = (q, map = false) => `<div class="q-target"><img src="${esc(q.sample.photo)}" alt="${esc(q.name)}の写真" />
      <div><b>${esc(q.name)}</b><i>${esc(q.sci || "")}</i><ul>${hints(q, map)}</ul>
      <small>写真 ${esc(q.sample.photoCredit || "")}（iNaturalist）</small></div></div>`;

  function showWindow(n, body, buttons) {
    const d = n.def;
    el.innerHTML = `<div class="q-head"><span class="q-face">${(icon(d.face) || icon("smile"))}</span><div><b>${esc(d.name)}</b><small>${esc(d.role || "")}</small></div></div>
      <div class="q-body">${body}</div>
      <div class="q-buttons">${buttons.map(([t], i) => `<button type="button" data-i="${i}" class="${i ? "" : "primary"}">${i ? "" : "<kbd>Enter</kbd>"}${t}</button>`).join("")}</div>`;
    el.querySelectorAll(".q-buttons button").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); buttons[Number(b.dataset.i)][1](); }));
    if (el.hidden) { el.hidden = false; ui.openPanel(); }
  }
  function open(n) {
    if (!journalEl.hidden) closeJournal(true);
    talking = n;
    const s = st(n), q = current(n), d = n.def, now = state(n);
    let body, buttons;
    if (!q) {
      body = n.quests.length ? `<p>${esc(d.done)}</p>` : n.blocked ? `<p>${esc(d.hello)}</p><p>今は、きみの苦手な生き物しか頼めるものがないんだ。また今度ね。</p>` : `<p>${esc(d.hello)}</p><p>${esc(d.none)}</p>`;
      buttons = [["閉じる", close]];
      ui.showBubble(n.mesh, n.quests.length ? "ありがとう！" : "こんにちは！");
    } else if (now === "none") {
      const full = activeCount() >= MAX_ACTIVE;
      body = `<p>${esc(d.hello)}</p><p>${esc(fill(d.ask, q.name))}</p>${targetCard(q)}${full ? `<p class="q-warn">受けられるクエストは ${MAX_ACTIVE} つまで。ほかのクエストを報告してから、また来てね。</p>` : ""}`;
      buttons = full ? [["わかった", close]] : [["引き受ける", () => { s.active = q.name; s.found = false; persist(); ui.showToast(`クエスト開始：${q.name}を探そう（${activeCount()}/${MAX_ACTIVE}）`); close(); }], ["あとで", close]];
      ui.showBubble(n.mesh, "ちょっといいかな？");
    } else if (now === "active") {
      body = `<p>${esc(q.name)}、見つかった？${s.hint ? "" : "<br>見つからなかったら、ヒントをあげるよ。"}</p>${targetCard(q, s.hint)}`;
      buttons = [["探してくる", close],
        ...(s.hint ? [] : [[`${icon("map")} ヒントをもらう`, () => { useMapHint(n); open(n); }]]),
        ["やめる", () => { s.active = null; s.found = false; s.hint = false; persist(); close(); }]];
      ui.showBubble(n.mesh, "どうだった？");
    } else {
      s.done.push(q.name); s.active = null; s.found = false; s.hint = false; persist();
      const next = current(n);
      const total = doneCount();
      const rare = npcs.find((r) => r.def.unlockAfter === total);
      body = `<p>${esc(fill(d.found, q.name))}</p><p class="q-reward">${icon("medal")} 見つけた生き物：${total}種類</p>${next ? "<p>また頼みたいことができたら、声をかけるね。</p>" : `<p>${esc(d.done)}</p>`}`
        + (rare ? `<p class="q-rare">${icon("star")} 「${esc(rare.where)}」のそばに、${esc(rare.def.name)}が現れたみたい…！</p>` : "");
      buttons = [["どういたしまして", close]];
      ui.showBubble(n.mesh, "ありがとう！");
      n.mesh.userData.playGesture("joy");
      if (rare) ui.showToast(`珍しい人が現れた！${rare.def.name}（${rare.where}のそば）`, 5000);
    }
    showWindow(n, body, buttons);
    renderLog();
  }
  function useMapHint(n) {
    const s = st(n);
    if (s.hint) return;
    s.hint = true; persist();
    ui.showToast(`ヒント：ミニマップの黄色い円のあたりに${current(n).name}がいるよ`, 3500);
  }
  function close() {
    if (el.hidden) return;
    el.hidden = true;
    talking = null;
    ui.closePanel();
    renderLog();
  }
  function renderLog() {
    logEl.innerHTML = `<button type="button" id="journal-btn">${icon("quest")} クエスト ${activeCount()}/${MAX_ACTIVE}<kbd>J</kbd></button>` + npcs.filter((n) => unlocked(n) && ["active", "found"].includes(state(n))).map((n) => {
      const q = current(n), found = state(n) === "found";
      return `<div class="${found ? "found" : ""}">${found ? icon("check") : icon("search")} ${esc(q.name)}${found ? `を見つけた！${esc(callName(n))}に報告しよう` : `を探す（${esc(callName(n))}）`}</div>`;
    }).join("");
    logEl.querySelector("#journal-btn").onclick = (e) => { e.stopPropagation(); toggleJournal(); };
  }

  // ---- クエストの確認画面（J キー / クエストのボタン） ----
  function renderJournal() {
    const mine = npcs.filter((n) => unlocked(n) && ["active", "found"].includes(state(n)));
    const waiting = npcs.filter((n) => unlocked(n) && state(n) === "none");
    const rare = npcs.filter((n) => n.def.unlockAfter && !unlocked(n));
    const total = doneCount();
    journalEl.innerHTML = `<div class="j-head"><b>${icon("quest")} クエスト</b><span>${icon("medal")} 見つけた生き物 ${total}種類</span><button type="button" class="j-close" aria-label="閉じる">×</button></div>
      <h3>受けているクエスト（${mine.length}/${MAX_ACTIVE}）</h3>
      ${mine.length ? mine.map((n) => {
        const q = current(n), found = state(n) === "found";
        return `<div class="j-card ${found ? "found" : ""}"><img src="${esc(q.sample.photo)}" alt="" /><div>
          <b>${found ? icon("check") : icon("search")} ${esc(q.name)}</b><i>${esc(q.sci || "")}</i>
          <p>${found ? `見つけた！「${esc(n.where)}」のそばの${esc(callName(n))}に報告しよう` : `依頼：${esc(n.def.name)}（「${esc(n.where)}」のそば）`}</p>
          ${found ? "" : `<ul>${hints(q, st(n).hint)}</ul>${st(n).hint ? "" : `<button type="button" class="j-hint" data-npc="${esc(n.def.id)}">${icon("map")} ヒント：地図に場所を出す</button>`}`}</div></div>`;
      }).join("") : "<p class='j-empty'>まだ受けていないよ。頭に「！」の出ている人に話しかけてみよう。</p>"}
      <h3>話しかけるとクエストをくれる人（${waiting.length}人）</h3>
      <ul class="j-npcs">${waiting.map((n) => `<li>${(icon(n.def.face) || icon("smile"))} ${esc(n.def.name)} <small>${esc(n.def.role || "")}・「${esc(n.where)}」のそば</small></li>`).join("") || "<li>今はいないよ</li>"}</ul>
      ${rare.map((n) => `<p class="j-rare">${icon("star")} ひみつの人：クエストをあと${n.def.unlockAfter - total}こ報告すると、だれかが現れるかも…</p>`).join("")}
      <p class="j-help"><kbd>J</kbd> / <kbd>Esc</kbd> で閉じる</p>`;
    journalEl.querySelector(".j-close").onclick = (e) => { e.stopPropagation(); closeJournal(); };
    journalEl.querySelectorAll(".j-hint").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      const n = npcs.find((x) => x.def.id === b.dataset.npc);
      if (n) { useMapHint(n); renderJournal(); }
    }));
  }
  function toggleJournal() { if (journalEl.hidden) openJournal(); else closeJournal(); }
  function openJournal() {
    if (!el.hidden) close();
    renderJournal();
    journalEl.hidden = false;
    ui.openPanel();
  }
  function closeJournal(silent) {
    if (journalEl.hidden) return;
    journalEl.hidden = true;
    if (!silent) ui.closePanel();
  }

  function markFound(n, q) {
    st(n).found = true; persist();
    ui.showToast(`${q.name}を見つけた！${callName(n)}に報告しよう`, 3500);
    renderLog();
  }
  function rebuild() {
    build();
    // 受けていたクエストが今の条件で出せなくなったら、受けていないことにする
    for (const n of npcs) { const s = st(n); if (s.active && !n.quests.some((q) => q.name === s.active)) { s.active = null; s.found = false; s.hint = false; } }
    if (talking) close();
    renderLog();
    if (!journalEl.hidden) renderJournal();
  }

  return {
    setSeason(s) { season = s; rebuild(); },
    setAvoid(groups) { avoid = new Set(groups); rebuild(); },
    // 進み具合（すべての季節の、見つけた生き物・受けているクエスト）を消す
    reset() { save = {}; persist(); for (const n of npcs) n.greeted = false; rebuild(); },
    nearby(px, pz) {
      let best = null, bd = TALK_DIST;
      for (const n of npcs) {
        if (!unlocked(n)) continue;
        const d = Math.hypot(n.mesh.position.x - px, n.mesh.position.z - pz);
        if (d < bd) { bd = d; best = n; }
      }
      return best && { name: best.def.name, talk: () => open(best) };
    },
    get open() { return !el.hidden || !journalEl.hidden; },
    // 会話の窓・確認画面が開いているときのキー。処理したら true
    key(e) {
      if (!journalEl.hidden) {
        if (e.code === "KeyJ" || e.code === "Escape" || e.code === "Enter") { closeJournal(); e.preventDefault(); }
        return true;
      }
      if (el.hidden) {
        if (e.code === "KeyJ" && !e.repeat) { openJournal(); return true; }
        return false;
      }
      if (e.code === "Enter") el.querySelector(".q-buttons button")?.click();
      else if (e.code === "Escape") close();
      else return true;
      e.preventDefault();
      return true;
    },
    close() { close(); closeJournal(); },
    toggleJournal,
    // 記録の詳細を開いたとき。対象の生き物を近くで観察していれば「見つけた」、遠ければ近づくよう知らせる
    onDetail(o, px, pz) {
      for (const n of npcs) {
        const q = current(n);
        if (!q || state(n) !== "active" || o.name !== q.name) continue;
        const d = Math.hypot(o.x - px, o.z - pz);
        if (d <= OBSERVE_DIST) markFound(n, q);
        else ui.showToast(`${q.name}だ！もっと近くで観察しよう（あと${Math.ceil(d - OBSERVE_DIST)}m）`, 2500);
      }
    },
    targets() {
      return npcs.filter((n) => unlocked(n) && state(n) === "active" && st(n).hint).map((n) => ({ x: current(n).cx, z: current(n).cz, r: 40 }));
    },
    npcPositions() {
      return npcs.filter(unlocked).map((n) => { const s = state(n); return [n.mesh.position.x, n.mesh.position.z, s === "found" ? "?" : s === "none" ? "!" : ""]; });
    },
    // 毎フレーム: 近くに来た人の方を向き、頭の上の印を出す。記録の場所に近づいたら「見つけた」
    update(dt, px, pz, t) {
      for (const n of npcs) {
        const shown = unlocked(n);
        n.mesh.visible = shown;
        if (!shown) continue;
        const s = state(n), q = current(n);
        const dx = px - n.mesh.position.x, dz = pz - n.mesh.position.z, d = Math.hypot(dx, dz);
        const want = d < 9 ? Math.atan2(-dx, -dz) : n.yaw;
        let dy = want - n.mesh.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        n.mesh.rotation.y += dy * Math.min(1, dt * 4);
        if (d < 8 && !n.greeted && q && s !== "active") { n.greeted = true; n.mesh.userData.playGesture("wave"); ui.showBubble(n.mesh, s === "found" ? "見つかった？" : "おーい！"); }
        if (d > 14) n.greeted = false;
        const mark = s === "found" ? "?" : s === "none" ? "!" : null;
        for (const [k, m] of Object.entries(n.marks)) {
          m.visible = k === mark && talking !== n;
          m.position.y = 3.55 + Math.sin(t * 3) * 0.08;
        }
        n.mesh.userData.animate(0, 0);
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
