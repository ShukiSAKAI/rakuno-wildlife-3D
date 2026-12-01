// 生き物クエスト: キャンパスにいる NPC から話を聞き、iNaturalist に記録された生き物を見つけて報告する。
// NPC とクエストに出す生き物は data/quests.json で決める（書き方はそのファイルの「_説明」）。
// 対象は、選んでいる季節に記録のある種から選ぶ。進み具合は季節ごとにブラウザへ保存する（オンラインの他の人とは共有しない）。
import * as THREE from "three";

const TALK_DIST = 3.5;     // 話しかけられる距離 (m)
const FIND_DIST = 10;      // 記録の場所にここまで近づいたら「見つけた」(m)
const SAVE_KEY = "quests2";
// 種まで分かっていない記録（「〜科」など）は自動で選ぶときに使わない
const NOT_SPECIES = /(界|門|綱|目|科|属|亜綱|亜目|上科|族)$/;
const JP = /[ぁ-んァ-ヶ一-龠]/;

function labelSprite(text) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  g.font = "bold 32px system-ui, sans-serif";
  const w = Math.ceil(g.measureText(text).width) + 28;
  c.width = w; c.height = 48;
  g.font = "bold 32px system-ui, sans-serif";
  g.fillStyle = "rgba(120,70,10,.85)"; g.beginPath(); g.roundRect(0, 0, w, 48, 14); g.fill();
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
const firstName = (n) => n.def.name.split(" ").pop();

// config: data/quests.json の中身。obs: 観察記録（x, z, name, sci, iconic, photo, photoCredit, date, grade）
// buildings: 学内の名前のある建物（name, cx, cz）。inSeason(o, season): 記録がその季節のものか
// ui: { showToast, showBubble, openPanel, closePanel }
export function createQuests({ scene, makePerson, heightAt, obs, buildings, spotNear, inSeason, config, ui }) {
  const PER = config.perNpc || 3;
  const exclude = new Set(config.exclude || []);
  const nearestBuilding = (x, z) => buildings.reduce((b, f) => { const d = Math.hypot(f.cx - x, f.cz - z); return d < b.d ? { f, d } : b; }, { f: null, d: Infinity });
  const topMonths = (list) => {
    const n = {};
    for (const o of list) { const m = Number(o.date?.slice(5, 7)); if (m) n[m] = (n[m] || 0) + 1; }
    return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([m]) => Number(m)).sort((a, b) => a - b);
  };

  // ---- NPC を置く ----
  const npcs = (config.npcs || []).map((def, i) => {
    const home = (def.near || []).map((n) => buildings.find((f) => f.name === n)).find(Boolean) || buildings[(i * 7) % buildings.length];
    // 同じ建物に 2 人いるときは、反対側に立たせる
    const others = (config.npcs || []).slice(0, i).filter((d) => (d.near || [])[0] === (def.near || [])[0]).length;
    const spot = (home && spotNear(home, others)) || [0, 0];
    const mesh = makePerson(def.style);
    mesh.position.set(spot[0], heightAt(spot[0], spot[1]), spot[1]);
    mesh.add(labelSprite(def.name));
    const marks = { "!": markSprite("！", "#ffd23a"), "?": markSprite("？", "#9be36b") };
    for (const m of Object.values(marks)) { m.visible = false; mesh.add(m); }
    scene.add(mesh);
    return { def, quests: [], mesh, marks, yaw: (i * 2.4) % (Math.PI * 2), greeted: false };
  });

  // ---- 季節に合わせて、NPC ごとのクエスト（探す生き物）を決める ----
  let season = "all";
  function build() {
    const bySpecies = new Map();
    for (const o of obs) {
      if (!o.photo || !o.name || exclude.has(o.name) || !inSeason(o, season)) continue;
      if (!bySpecies.has(o.name)) bySpecies.set(o.name, []);
      bySpecies.get(o.name).push(o);
    }
    const used = new Set();
    const quest = (name) => {
      const records = bySpecies.get(name);
      used.add(name);
      const cx = records.reduce((s, o) => s + o.x, 0) / records.length, cz = records.reduce((s, o) => s + o.z, 0) / records.length;
      const b = nearestBuilding(records[0].x, records[0].z);
      return { name, sci: records[0].sci, records, sample: records.find((o) => o.grade === "research") || records[0], cx, cz, months: topMonths(records), where: b.f && b.d < 250 ? b.f.name : null };
    };
    // 名前で決めてある NPC を先に、それから自動で選ぶ NPC（同じ種がだぶらないように）
    for (const n of npcs) {
      if (!n.def.species) continue;
      n.quests = n.def.species.filter((sp) => bySpecies.has(sp) && !used.has(sp)).slice(0, PER).map(quest);
    }
    for (const n of npcs) {
      if (n.def.species) continue;
      n.quests = [...bySpecies.entries()]
        .filter(([k, v]) => (n.def.groups || []).includes(v[0].iconic) && !used.has(k) && JP.test(k) && !NOT_SPECIES.test(k))
        .sort((a, b) => b[1].length - a[1].length)
        .slice(0, PER)
        .map(([k]) => quest(k));
    }
  }

  // ---- 進み具合: { 季節: { npcId: { step, state: "none" | "active" | "found" } } } ----
  let save = {};
  try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { save = {}; }
  const st = (n) => ((save[season] ||= {})[n.def.id] ||= { step: 0, state: "none" });
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* 保存できなくても続ける */ } };
  const current = (n) => n.quests[st(n).step];
  const doneCount = () => Object.values(save).reduce((s, bySeason) => s + Object.values(bySeason).reduce((a, x) => a + x.step, 0), 0);

  // ---- 会話の窓 ----
  const el = document.getElementById("quest");
  const logEl = document.getElementById("questlog");
  let talking = null;
  function targetCard(q) {
    const o = q.sample;
    const hint = [
      q.where ? `📍 「${esc(q.where)}」のあたりで記録されているよ` : "📍 キャンパスのどこかで記録されているよ",
      q.months.length ? `🗓 ${q.months.join("月・")}月の記録が多いよ` : "",
      "🗺 ミニマップの黄色い円のあたりを探してみて",
    ].filter(Boolean).map((t) => `<li>${t}</li>`).join("");
    return `<div class="q-target"><img src="${esc(o.photo)}" alt="${esc(q.name)}の写真" />
      <div><b>${esc(q.name)}</b><i>${esc(q.sci || "")}</i><ul>${hint}</ul>
      <small>写真 ${esc(o.photoCredit || "")}（iNaturalist）</small></div></div>`;
  }
  function open(n) {
    talking = n;
    const s = st(n), q = current(n), d = n.def;
    let body, buttons;
    if (!n.quests.length) {
      body = `<p>${esc(d.hello)}</p><p>${esc(d.none)}</p>`;
      buttons = [["閉じる", close]];
      ui.showBubble(n.mesh, "こんにちは！");
    } else if (!q) {
      body = `<p>${esc(d.done)}</p>`;
      buttons = [["閉じる", close]];
      ui.showBubble(n.mesh, "ありがとう！");
    } else if (s.state === "none") {
      body = `<p>${esc(d.hello)}</p><p>${esc(fill(d.ask, q.name))}</p>${targetCard(q)}`;
      buttons = [["引き受ける", () => { s.state = "active"; persist(); ui.showToast(`🔍 クエスト開始：${q.name}を探そう`); close(); }], ["あとで", close]];
      ui.showBubble(n.mesh, "ちょっといいかな？");
    } else if (s.state === "active") {
      body = `<p>${esc(q.name)}、見つかった？</p>${targetCard(q)}`;
      buttons = [["探してくる", close], ["やめる", () => { s.state = "none"; persist(); close(); }]];
      ui.showBubble(n.mesh, "どうだった？");
    } else {
      s.step++; s.state = "none"; persist();
      const next = current(n);
      body = `<p>${esc(fill(d.found, q.name))}</p><p class="q-reward">🏅 見つけた生き物：${doneCount()}種類</p>${next ? "<p>また頼みたいことができたら、声をかけるね。</p>" : `<p>${esc(d.done)}</p>`}`;
      buttons = [["どういたしまして", close]];
      ui.showBubble(n.mesh, "ありがとう！");
      n.mesh.userData.playGesture("joy");
    }
    el.innerHTML = `<div class="q-head"><span class="q-face">${esc(d.face || "🙂")}</span><div><b>${esc(d.name)}</b><small>${esc(d.role || "")}</small></div></div>
      <div class="q-body">${body}</div>
      <div class="q-buttons">${buttons.map(([t], i) => `<button type="button" data-i="${i}" class="${i ? "" : "primary"}">${i ? "" : "<kbd>Enter</kbd>"}${t}</button>`).join("")}</div>`;
    el.querySelectorAll(".q-buttons button").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); buttons[Number(b.dataset.i)][1](); }));
    el.hidden = false;
    ui.openPanel();
    renderLog();
  }
  function close() {
    el.hidden = true;
    talking = null;
    ui.closePanel();
    renderLog();
  }
  function renderLog() {
    logEl.innerHTML = npcs.filter((n) => current(n) && st(n).state !== "none").map((n) => {
      const q = current(n), found = st(n).state === "found";
      return `<div class="${found ? "found" : ""}">${found ? "✅" : "🔍"} ${esc(q.name)}${found ? `を見つけた！${esc(firstName(n))}さんに報告しよう` : `を探す（${esc(firstName(n))}さん）`}</div>`;
    }).join("");
  }
  function markFound(n, q) {
    st(n).state = "found"; persist();
    ui.showToast(`🎉 ${q.name}を見つけた！${firstName(n)}さんに報告しよう`, 3500);
    renderLog();
  }
  function setSeason(s) {
    season = s;
    build();
    // 保存してあった段階が、今の季節のクエストの数を超えていたら丸める
    for (const n of npcs) { const x = st(n); if (x.step > n.quests.length) x.step = n.quests.length; if (!current(n)) x.state = "none"; }
    if (talking) close();
    renderLog();
  }

  return {
    setSeason,
    nearby(px, pz) {
      let best = null, bd = TALK_DIST;
      for (const n of npcs) { const d = Math.hypot(n.mesh.position.x - px, n.mesh.position.z - pz); if (d < bd) { bd = d; best = n; } }
      return best && { name: best.def.name, talk: () => open(best) };
    },
    get open() { return !el.hidden; },
    // 会話の窓が開いているときのキー（Enter: 最初のボタン、Esc: 閉じる）。処理したら true
    key(e) {
      if (el.hidden) return false;
      if (e.code === "Enter") el.querySelector(".q-buttons button")?.click();
      else if (e.code === "Escape") close();
      else return true;
      e.preventDefault();
      return true;
    },
    close,
    onDetail(o) {
      for (const n of npcs) { const q = current(n); if (q && st(n).state === "active" && o.name === q.name) markFound(n, q); }
    },
    targets() {
      return npcs.filter((n) => current(n) && st(n).state === "active").map((n) => ({ x: current(n).cx, z: current(n).cz, r: 40 }));
    },
    npcPositions() { return npcs.map((n) => [n.mesh.position.x, n.mesh.position.z, st(n).state === "found" ? "?" : current(n) && st(n).state === "none" ? "!" : ""]); },
    update(dt, px, pz, t) {
      for (const n of npcs) {
        const s = st(n), q = current(n);
        const dx = px - n.mesh.position.x, dz = pz - n.mesh.position.z, d = Math.hypot(dx, dz);
        const want = d < 9 ? Math.atan2(-dx, -dz) : n.yaw;
        let dy = want - n.mesh.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        n.mesh.rotation.y += dy * Math.min(1, dt * 4);
        if (d < 8 && !n.greeted && q && s.state !== "active") { n.greeted = true; n.mesh.userData.playGesture("wave"); ui.showBubble(n.mesh, s.state === "found" ? "見つかった？" : "おーい！"); }
        if (d > 14) n.greeted = false;
        const mark = s.state === "found" ? "?" : q && s.state === "none" ? "!" : null;
        for (const [k, m] of Object.entries(n.marks)) {
          m.visible = k === mark && talking !== n;
          m.position.y = 3.55 + Math.sin(t * 3) * 0.08;
        }
        n.mesh.userData.animate(0, 0);
        if (q && s.state === "active" && q.records.some((o) => Math.hypot(o.x - px, o.z - pz) < FIND_DIST)) markFound(n, q);
      }
    },
  };
}
