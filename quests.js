// 生き物クエスト: キャンパスにいる NPC から話を聞き、iNaturalist に記録された生き物を見つけて報告する。
// 対象の生き物は、実際の観察記録から NPC ごとの得意な分類で選ぶ（記録の多い種から順に）。
// 進み具合はブラウザに保存する（オンラインの他の人とは共有しない）。
import * as THREE from "three";

// NPC。名前は架空。groups: 得意な分類（iNaturalist の iconic taxon）、near: 立っている建物の名前（無ければ学内のどこか）
const NPCS = [
  {
    id: "minori", name: "白樺 ミノリ", role: "循環農学類 3年・植物好き", face: "🌿", style: "junkan",
    groups: ["Plantae"], near: ["酪農学園本館", "同窓生会館"],
    hello: "こんにちは！キャンパスには、思ったよりたくさんの植物が生えてるんだよ。",
    ask: (sp) => `${sp}を見てみたいんだ。どこかで見つけたら教えてくれない？`,
    found: (sp) => `わあ、${sp}を見つけてくれたの！ありがとう！`,
    done: "ぜんぶ見つけてくれたね！植物の名前、ずいぶん覚えたでしょ？",
  },
  {
    id: "sora", name: "鳥居 ソラ", role: "環境共生学類 2年・野鳥観察サークル", face: "🐦", style: "kankyo",
    groups: ["Aves"], near: ["中央館", "学園ホール"],
    hello: "しーっ…今、鳥の声を聞いてたところ。キャンパスは野鳥の楽園なんだ。",
    ask: (sp) => `${sp}を探してるんだけど、なかなか会えなくて。見つけたら教えて！`,
    found: (sp) => `${sp}、いたんだ！いいなあ、ナイス発見！`,
    done: "これでサークルの観察記録もばっちり。また一緒にバードウォッチングしよう！",
  },
  {
    id: "koharu", name: "虫谷 コハル", role: "獣医保健看護学類 1年・虫が大好き", face: "🐞", style: "kango",
    groups: ["Insecta", "Arachnida"], near: ["学生会館別館", "酪農学園大学 学生サービスセンター"],
    hello: "ねえねえ、虫って小さいけど、よく見るとすごくきれいなんだよ！",
    ask: (sp) => `${sp}を探してきてくれないかな？葉っぱの裏とか、よーく見てね。`,
    found: (sp) => `${sp}だ！見つけてくれてありがとう、うれしい！`,
    done: "虫探しの名人だね！次は自分のお気に入りの虫を見つけてみて。",
  },
  {
    id: "kenta", name: "森野 ケンタ", role: "獣医学類 5年・野生動物の研究室", face: "🦊", style: "jui",
    groups: ["Mammalia", "Amphibia", "Reptilia"], near: ["育成舎", "多目的格納庫"],
    hello: "やあ。この大学は森林公園のとなりだから、野生の動物もよく顔を出すんだ。",
    ask: (sp) => `${sp}の様子を調べてるんだ。見かけたら、どこにいたか教えてほしい。`,
    found: (sp) => `${sp}を見つけたんだね。ありがとう、いいデータになるよ。`,
    done: "たくさん協力してくれてありがとう。野生の動物とは、そっと距離をとって付き合おうね。",
  },
];
const QUESTS_PER_NPC = 3;
const TALK_DIST = 3.5;     // 話しかけられる距離 (m)
const FIND_DIST = 10;      // 記録の場所にここまで近づいたら「見つけた」(m)
const SAVE_KEY = "quests";
// 種まで分かっていない記録（「〜科」など）はクエストに使わない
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

// obs: 観察記録（x, z, name, sci, iconic, photo, photoCredit, date, id）、buildings: 学内の名前のある建物（name, cx, cz）
// ui: { showToast, showBubble, openPanel, closePanel, showDetail }
export function createQuests({ scene, makePerson, heightAt, obs, buildings, spotNear, ui }) {
  // ---- 対象の生き物を決める（NPC ごとに、記録の多い種から順に） ----
  const bySpecies = new Map();
  for (const o of obs) {
    if (!o.photo || !o.name || !JP.test(o.name) || NOT_SPECIES.test(o.name)) continue;
    const k = o.name;
    if (!bySpecies.has(k)) bySpecies.set(k, []);
    bySpecies.get(k).push(o);
  }
  const used = new Set();
  const nearestBuilding = (x, z) => buildings.reduce((b, f) => { const d = Math.hypot(f.cx - x, f.cz - z); return d < b.d ? { f, d } : b; }, { f: null, d: Infinity });
  const months = (list) => {
    const n = {};
    for (const o of list) { const m = Number(o.date?.slice(5, 7)); if (m) n[m] = (n[m] || 0) + 1; }
    return Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([m]) => Number(m)).sort((a, b) => a - b);
  };
  const npcs = NPCS.map((def) => {
    const list = [...bySpecies.entries()]
      .filter(([k, v]) => def.groups.includes(v[0].iconic) && !used.has(k))
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, QUESTS_PER_NPC)
      .map(([name, records]) => {
        used.add(name);
        const cx = records.reduce((s, o) => s + o.x, 0) / records.length, cz = records.reduce((s, o) => s + o.z, 0) / records.length;
        const b = nearestBuilding(records[0].x, records[0].z);
        return { name, sci: records[0].sci, records, sample: records.find((o) => o.grade === "research") || records[0], cx, cz, months: months(records), where: b.f && b.d < 250 ? b.f.name : null };
      });
    // 立つ場所: 指定の建物のそば（無ければ学内の建物のどれか）
    const home = def.near.map((n) => buildings.find((f) => f.name === n)).find(Boolean) || buildings[(NPCS.indexOf(def) * 7) % buildings.length];
    const spot = home && spotNear(home) || [0, 0];
    const mesh = makePerson(def.style);
    mesh.position.set(spot[0], heightAt(spot[0], spot[1]), spot[1]);
    const label = labelSprite(def.name); mesh.add(label);
    const marks = { "!": markSprite("！", "#ffd23a"), "?": markSprite("？", "#9be36b") };
    for (const m of Object.values(marks)) { m.visible = false; mesh.add(m); }
    scene.add(mesh);
    return { def, quests: list, mesh, marks, home: home?.name, yaw: Math.random() * Math.PI * 2, greeted: false, phase: 0 };
  });

  // ---- 進み具合: { npcId: { step: 何番目のクエストか, state: "none" | "active" | "found" } } ----
  let save = {};
  try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { save = {}; }
  const st = (n) => (save[n.def.id] ||= { step: 0, state: "none" });
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* 保存できなくても続ける */ } };
  const current = (n) => n.quests[st(n).step];
  const doneCount = () => npcs.reduce((s, n) => s + st(n).step, 0);

  // ---- 会話の窓 ----
  const el = document.getElementById("quest");
  const logEl = document.getElementById("questlog");
  let talking = null;
  function targetCard(q) {
    const o = q.sample;
    const hint = [
      q.where ? `📍 「${esc(q.where)}」のあたりで記録されているよ` : "📍 キャンパスのどこかで記録されているよ",
      q.months.length ? `🗓 ${q.months.join("月・")}月の記録が多いよ` : "",
      `🗺 ミニマップの黄色い円のあたりを探してみて`,
    ].filter(Boolean).map((t) => `<li>${t}</li>`).join("");
    return `<div class="q-target"><img src="${esc(o.photo)}" alt="${esc(q.name)}の写真" />
      <div><b>${esc(q.name)}</b><i>${esc(q.sci || "")}</i><ul>${hint}</ul>
      <small>写真 ${esc(o.photoCredit || "")}（iNaturalist）</small></div></div>`;
  }
  function open(n) {
    talking = n;
    const s = st(n), q = current(n), d = n.def;
    let body, buttons;
    if (!q) {
      body = `<p>${esc(d.done)}</p>`;
      buttons = [["閉じる", close]];
      ui.showBubble(n.mesh, "ありがとう！");
    } else if (s.state === "none") {
      body = `<p>${esc(d.hello)}</p><p>${esc(d.ask(q.name))}</p>${targetCard(q)}`;
      buttons = [["引き受ける", () => { s.state = "active"; persist(); ui.showToast(`🔍 クエスト開始：${q.name}を探そう`); close(); }], ["あとで", close]];
      ui.showBubble(n.mesh, "ちょっといいかな？");
    } else if (s.state === "active") {
      body = `<p>${esc(q.name)}、見つかった？</p>${targetCard(q)}`;
      buttons = [["探してくる", close], ["やめる", () => { s.state = "none"; persist(); close(); }]];
      ui.showBubble(n.mesh, "どうだった？");
    } else {
      s.step++; s.state = "none"; persist();
      const next = current(n);
      body = `<p>${esc(d.found(q.name))}</p><p class="q-reward">🏅 見つけた生き物：${doneCount()}種類</p>${next ? `<p>また頼みたいことができたら、声をかけるね。</p>` : `<p>${esc(d.done)}</p>`}`;
      buttons = [["どういたしまして", close]];
      ui.showBubble(n.mesh, "ありがとう！");
      n.mesh.userData.playGesture("joy");
    }
    el.innerHTML = `<div class="q-head"><span class="q-face">${d.face}</span><div><b>${esc(d.name)}</b><small>${esc(d.role)}</small></div></div>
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
    const rows = npcs.filter((n) => current(n) && st(n).state !== "none").map((n) => {
      const q = current(n), found = st(n).state === "found";
      return `<div class="${found ? "found" : ""}">${found ? "✅" : "🔍"} ${esc(q.name)}${found ? `を見つけた！${esc(n.def.name.split(" ")[0])}さんに報告しよう` : `を探す（${esc(n.def.name.split(" ")[0])}さん）`}</div>`;
    });
    logEl.innerHTML = rows.join("");
  }
  // 見つけた（記録の詳細を見た、または記録の場所に近づいた）
  function markFound(n, q) {
    st(n).state = "found"; persist();
    ui.showToast(`🎉 ${q.name}を見つけた！${n.def.name.split(" ")[0]}さんに報告しよう`, 3500);
    renderLog();
  }
  renderLog();

  return {
    // いちばん近い、話しかけられる NPC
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
    // 記録の詳細を開いたとき
    onDetail(o) {
      for (const n of npcs) { const q = current(n); if (q && st(n).state === "active" && o.name === q.name) markFound(n, q); }
    },
    // ミニマップに描く、探している生き物のあたり
    targets() {
      return npcs.filter((n) => current(n) && st(n).state === "active").map((n) => ({ x: current(n).cx, z: current(n).cz, r: 40 }));
    },
    npcPositions() { return npcs.map((n) => [n.mesh.position.x, n.mesh.position.z, st(n).state === "found" ? "?" : current(n) && st(n).state === "none" ? "!" : ""]); },
    // 毎フレーム: 近くに来た人の方を向き、頭の上の印を出す。記録の場所に近づいたら「見つけた」
    update(dt, px, pz, t) {
      for (const n of npcs) {
        const s = st(n), q = current(n);
        const dx = px - n.mesh.position.x, dz = pz - n.mesh.position.z, d = Math.hypot(dx, dz);
        const want = d < 9 ? Math.atan2(-dx, -dz) : n.yaw;
        let dy = want - n.mesh.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        n.mesh.rotation.y += dy * Math.min(1, dt * 4);
        // 近づいてきたら手を振って呼ぶ（クエストがあるときだけ、近づくたびに 1 回）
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
