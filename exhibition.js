// わたしの小さな企画展（68）: 自分の野帳から1〜3種を選んでポスターにし、コルクの掲示板に貼って全員に見せる。
// 見た人は決まった言葉の反応を押せる（1つの展示に1回、押し直せる）。不適切な展示は報告できる（3件で、開発者が見るまで隠れる）。
// 展示は中継サーバーに保存する（GET/POST /exhibits）。本人の印は、ブラウザーごとの合い鍵。開発者は合言葉をサーバーで確かめる。
// 前に読みこんだ一覧は localStorage に、写真は sw-photos.js（観察写真だけを扱うサービスワーカー）に残し、つながらないときも見返せる。
// 言葉は番号で送る。番号の数は server/src/index.js の EX と同じにすること。
import { icon } from "./icons.js";
import { speciesName } from "./i18n.js";

// ---- 言葉（このゲームはバーチャル。見ているのは、だれかが実際にキャンパスで撮った記録の写真） ----
export const REACTIONS = [
  ["heart", "いいね！"], ["star", "すごい！"], ["search", "知らなかった！"], ["camera", "写真がきれい！"],
  ["telescope", "実際に見てみたい！"], ["target", "探してみる！"], ["check", "実際に見た！"], ["book", "参考になる！"],
];
// タイトル: 0・1 は場所を入れる文
export const TITLES = ["{p}で見つけた", "{p}の生き物", "わたしのお気に入り", "今週の発見", "はじめて見つけた！", "この季節に出会えた",
  "小さな生き物たち", "空を見上げたら", "名前を覚えたい生き物たち", "見分けがむずかしい生き物"];
export const PLACES = ["白樺並木", "成池", "牧場のまわり", "牛舎のまわり", "中央館のまわり", "森の散策路", "畑", "キャンパスのあちこち"];
export const COMMENTS = ["写真がとてもきれい", "色や模様がすてき", "形がおもしろい", "こんな生き物がいるなんて", "名前がおもしろい", "見分け方を覚えたい",
  "似た生き物とくらべてみて", "記録した人に感謝", "実際に見てみたい", "実際に見たことがある！", "今度キャンパスで探してみる！", "見つけたら教えてね"];
// ポスターの見た目
const PAPERS = [["#f6f7f3", "白樺の紙"], ["#fbf3dc", "クリーム"], ["#e3eedb", "うす緑"], ["#dcebf3", "うす空色"], ["#f7e1e4", "さくら"], ["#f1e3b8", "わら色"]];
const FASTS = ["画びょう（赤）", "画びょう（黄）", "画びょう（緑）", "マスキングテープ", "クリップ"];
const LAYOUTS = ["並べる", "散らす", "ポラロイド風"];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const KEY = "exhibitKey", CACHE = "exhibitCache", SEEN = "exhibitSeen";
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 保存できなくても続ける */ } } };
function myKey() {
  let k = ls.get(KEY);
  if (!/^[0-9a-z]{32}$/.test(k || "")) {
    const b = new Uint8Array(32); crypto.getRandomValues(b);
    k = [...b].map((x) => "0123456789abcdefghijklmnopqrstuvwxyz"[x % 36]).join("");
    ls.set(KEY, k);
  }
  return k;
}
const titleText = (t) => (typeof t === "string" ? t : (TITLES[t?.t] || TITLES[2]).replace("{p}", PLACES[t?.p] || PLACES[7]));
const commentText = (c) => (typeof c === "string" ? c : COMMENTS[c] || "");
const medium = (url) => (url ? url.replace(/\/small\./i, "/medium.") : "");

// ctx: { relay: wss の URL, obs: 観察記録, showDetail(o), myName(), dev, showToast, panelOpened, panelClosed }
export function createExhibition(ctx) {
  const base = ctx.relay.replace(/^ws/, "http").replace(/\/ws$/, "/exhibits");
  const devPass = () => (ctx.dev ? ls.get("devMode") : null);
  const byName = new Map();
  for (const o of ctx.obs) if (o.photo) { if (!byName.has(o.name)) byName.set(o.name, []); byName.get(o.name).push(o); }
  const recOf = (name, oid) => { const l = byName.get(name) || []; return l.find((o) => o.id === oid) || l.find((o) => o.grade === "research") || l[0]; };
  const book = () => { try { return JSON.parse(localStorage.getItem("fieldbook1") || "{}"); } catch { return {}; } };

  // 写真の保存係（観察写真だけ）。つながらないときも、前に見たポスターの写真を出せるように
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("./sw-photos.js").catch(() => {});
  const keepPhotos = (urls) => { try { navigator.serviceWorker?.controller?.postMessage({ t: "keep", urls }); } catch { /* 残せなくても続ける */ } };

  let data = null, offline = false, mode = "board", draft = null;
  const panel = document.createElement("div");
  panel.id = "exhibit"; panel.hidden = true; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "わたしの小さな企画展");
  document.body.append(panel);
  for (const t of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) panel.addEventListener(t, (e) => e.stopPropagation(), { passive: true });

  async function load() {
    try {
      const q = new URLSearchParams({ k: myKey() }); const d = devPass();
      // 合言葉は URL に入れない（記録に残らないよう、見出しで送る）
      const r = await fetch(`${base}?${q}`, { cache: "no-store", headers: d ? { "X-Dev": d } : {} });
      if (!r.ok) throw new Error(String(r.status));
      data = await r.json(); offline = false;
      ls.set(CACHE, JSON.stringify(data));
      keepPhotos(data.list.flatMap((e) => e.items.map((it) => medium(recOf(it.n, it.o)?.photo))).filter(Boolean));
    } catch {
      offline = true;
      try { data = JSON.parse(ls.get(CACHE) || "null"); } catch { data = null; }
      data ||= { list: [], mine: null, my: {}, dev: false };
    }
    return data;
  }
  async function send(body) {
    const d = devPass();
    try {
      const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ k: myKey(), ...(d ? { dev: d } : {}), ...body }) });
      const j = await r.json();
      if (!r.ok || j.error) { ctx.showToast(j.error === "too many" ? "少し待ってから、もう一度試してね" : "うまく送れませんでした", 2400); return false; }
      data = j; offline = false; ls.set(CACHE, JSON.stringify(data));
      return true;
    } catch { ctx.showToast("中継サーバーにつながらないので、あとで試してね", 2600); return false; }
  }

  // ---- ポスター ----
  function posterHtml(e, i) {
    const look = e.dev ? { a: e.look?.a ?? -2, p: -1, f: 3, l: e.look?.l ?? 0 } : e.look || { a: 0, p: 0, f: 0, l: 0 };
    const mine = data.mine === e.id, myR = data.my?.[e.id];
    const items = e.items.map((it, k) => {
      const o = recOf(it.n, it.o);
      return `<figure class="ex-ph" style="--r:${look.l === 1 ? (k % 2 ? 4 : -3) : 0}deg">
        <button type="button" data-show="${i}:${k}" aria-label="${esc(speciesName(o, it.n))}の記録を見る">${o?.photo ? `<img src="${esc(medium(o.photo))}" alt="" loading="lazy" />` : icon("photo")}</button>
        <figcaption><b>${esc(speciesName(o, it.n))}</b>${commentText(it.c) ? `<span>${esc(commentText(it.c))}</span>` : ""}</figcaption></figure>`;
    }).join("");
    const counts = REACTIONS.map(([ic, label], r) => (e.r?.[r] ? `<span class="ex-count${myR === r ? " mine" : ""}">${icon(ic)} ${esc(label)} <b>${e.r[r]}</b></span>` : "")).join("");
    const devTools = data.dev ? `<div class="ex-devtools"><span class="ex-devtag">開発者</span>
        <button type="button" data-pick="${i}">${e.pick ? "おすすめを外す" : "おすすめにする"}</button>
        ${e.rep ? `<span>報告 ${e.rep}件</span><button type="button" data-ok="${i}">問題なし（出し直す）</button>` : ""}
        ${mine ? "" : `<button type="button" data-del="${i}">取り下げる</button>`}</div>` : "";
    return `<article class="ex-poster${e.dev ? " dev" : ""}${mine ? " own" : ""} fast-${look.f} lay-${look.l}" style="--a:${look.a}deg;--paper:${look.p < 0 ? "#e9defa" : PAPERS[look.p]?.[0] || PAPERS[0][0]}" tabindex="0">
      ${e.pick ? `<span class="ex-pick" title="おすすめ">${icon("star")}</span>` : ""}
      ${e.dev ? `<span class="ex-devband">開発者</span>` : ""}
      <h3>${esc(titleText(e.title))}</h3>
      <div class="ex-items">${items}</div>
      <p class="ex-by">${esc(e.name || "ゲスト")}${mine ? "（あなた）" : ""}${e.held ? `<span class="ex-held">確認中（報告があったため、今はほかの人に見えていません）</span>` : ""}</p>
      ${counts ? `<div class="ex-counts">${counts}</div>` : ""}
      ${mine ? `<div class="ex-own"><button type="button" data-edit>差し替える</button><button type="button" data-drop>取り下げる</button></div>`
        : `<div class="ex-react"><span>反応する</span>${REACTIONS.map(([ic, label], r) => `<button type="button" data-react="${i}:${r}" class="${myR === r ? "on" : ""}" aria-pressed="${myR === r}">${icon(ic)} ${esc(label)}</button>`).join("")}
          ${e.reported ? `<small class="ex-reported">報告しました</small>` : `<button type="button" class="ex-report" data-report="${i}">不適切な展示を報告</button>`}</div>`}
      ${devTools}
    </article>`;
  }
  function render() {
    if (mode === "make") return renderMake();
    const list = data?.list || [];
    panel.innerHTML = `<div class="ex-head"><b>${icon("photo")} わたしの小さな企画展</b><button type="button" class="ex-close" aria-label="閉じる">×</button></div>
      <p class="ex-lead">野帳で見つけた生き物を、ポスターにして貼れます（一人1枚）。見た人は反応を押せます。${offline ? `<br><b>中継サーバーにつながらないので、前に読みこんだ展示を出しています。</b>` : ""}</p>
      <div class="ex-tools"><button type="button" class="ex-make">${icon("plus")} ${data?.mine ? "自分のポスターを差し替える" : "自分のポスターを作る"}</button>
        ${data?.dev ? `<span class="ex-devtag">開発者モード</span>` : ""}</div>
      <div class="ex-cork">${list.length ? list.map(posterHtml).join("") : `<p class="ex-empty">まだポスターがありません。最初の1枚を貼ってみよう</p>`}</div>`;
    wire(list);
  }
  function wire(list) {
    panel.querySelector(".ex-close").onclick = (e) => { e.stopPropagation(); close(); };
    panel.querySelector(".ex-make").onclick = (e) => { e.stopPropagation(); startMake(); };
    const at = (s) => { const [i, k] = s.split(":").map(Number); return [list[i], k]; };
    panel.querySelectorAll("[data-show]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const [ex, k] = at(b.dataset.show); const o = recOf(ex.items[k].n, ex.items[k].o); if (o) ctx.showDetail(o); }));
    panel.querySelectorAll("[data-react]").forEach((b) => (b.onclick = async (e) => {
      e.stopPropagation(); if (offline) return ctx.showToast("中継サーバーにつながらないので、あとで試してね", 2400);
      const [ex, r] = at(b.dataset.react);
      if (await send({ op: "react", id: ex.id, r: data.my?.[ex.id] === r ? -1 : r })) { render(); panel.querySelector(`[data-react="${b.dataset.react}"]`)?.classList.add("pop"); }
    }));
    panel.querySelectorAll("[data-report]").forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      b.outerHTML = `<span class="ex-confirm">このポスターを不適切として報告しますか？ <button type="button" data-report-yes="${b.dataset.report}">報告する</button></span>`;
      panel.querySelector(`[data-report-yes="${b.dataset.report}"]`).onclick = async (ev) => { ev.stopPropagation(); const [ex] = at(b.dataset.report); if (await send({ op: "report", id: ex.id })) { ctx.showToast("報告しました。ありがとうございます", 2200); render(); } };
    }));
    panel.querySelector("[data-edit]")?.addEventListener("click", (e) => { e.stopPropagation(); startMake(); });
    panel.querySelector("[data-drop]")?.addEventListener("click", async (e) => {
      e.stopPropagation(); if (await send({ op: "del" })) { ctx.showToast("ポスターを取り下げました", 2000); render(); }
    });
    for (const [attr, op] of [["pick", "pick"], ["ok", "ok"], ["del", "del"]]) panel.querySelectorAll(`[data-${attr}]`).forEach((b) => (b.onclick = async (e) => {
      e.stopPropagation(); const ex = list[Number(b.dataset[attr])];
      if (await send({ op, id: ex.id, on: !ex.pick })) render();
    }));
  }

  // ---- 作る画面（選ぶたびに見本が変わる） ----
  function startMake() {
    const names = Object.keys(book()).filter((n) => byName.has(n));
    if (!names.length) { ctx.showToast("野帳に生き物が入ると、企画展を作れます", 2600); return; }
    if (offline) { ctx.showToast("中継サーバーにつながらないので、あとで試してね", 2400); return; }
    const cur = data.list.find((e) => e.id === data.mine);
    draft = cur ? JSON.parse(JSON.stringify({ title: cur.title, items: cur.items, look: cur.look || { a: -3, p: 0, f: 0, l: 0 } }))
      : { title: { t: 2, p: 0 }, items: [{ n: names[0], o: book()[names[0]]?.o ?? null, c: 0 }], look: { a: -3, p: 0, f: 0, l: 0 } };
    if (!data.dev) { // 開発者モードで書いた自由な文は、ふつうのモードでは選べる文に戻す（そのままだとサーバーが受け取らない）
      if (typeof draft.title === "string") draft.title = { t: 2, p: 0 };
      for (const it of draft.items) if (typeof it.c === "string") it.c = 0;
    }
    mode = "make"; renderMake();
  }
  function renderMake() {
    const names = Object.keys(book()).filter((n) => byName.has(n)).sort((a, b) => a.localeCompare(b, "ja"));
    const dev = !!data?.dev;
    const sel = (list, v, attr) => list.map((x, i) => `<option value="${i}"${v === i ? " selected" : ""}>${esc(Array.isArray(x) ? x[1] : x)}</option>`).join("");
    const free = typeof draft.title === "string";
    const preview = posterHtml({ id: "preview", name: ctx.myName() || "ゲスト", title: draft.title, items: draft.items, look: draft.look, dev, r: [] }, -1);
    panel.innerHTML = `<div class="ex-head"><button type="button" class="ex-back">${icon("back")} 掲示板にもどる</button><button type="button" class="ex-close" aria-label="閉じる">×</button></div>
      <div class="ex-make-grid">
        <div class="ex-form">
          <h3>タイトル</h3>
          ${dev ? `<label class="ex-devfield"><span class="ex-devtag">開発者</span> 自由な文 <input type="text" maxlength="30" data-f="tfree" value="${free ? esc(draft.title) : ""}" placeholder="空なら下の文から選ぶ" /></label>` : ""}
          <div class="ex-row"><select data-f="t">${sel(TITLES.map((x) => x.replace("{p}", "〈場所〉")), free ? -1 : draft.title.t)}</select>
            ${!free && draft.title.t <= 1 ? `<select data-f="p" aria-label="場所">${sel(PLACES, draft.title.p)}</select>` : ""}</div>
          <h3>展示する生き物（1〜3種）</h3>
          ${draft.items.map((it, k) => `<div class="ex-item">
            <select data-f="n${k}" aria-label="生き物">${names.map((n) => `<option value="${esc(n)}"${n === it.n ? " selected" : ""}>${esc(speciesName(recOf(n), n))}</option>`).join("")}</select>
            ${dev ? `<input type="text" maxlength="40" data-f="cfree${k}" value="${typeof it.c === "string" ? esc(it.c) : ""}" placeholder="開発者: 自由なコメント" />` : ""}
            <select data-f="c${k}" aria-label="コメント">${sel(COMMENTS, typeof it.c === "number" ? it.c : -1)}</select>
            ${draft.items.length > 1 ? `<button type="button" data-rm="${k}" aria-label="この生き物を外す">${icon("minus")}</button>` : ""}</div>`).join("")}
          ${draft.items.length < 3 ? `<button type="button" class="ex-add">${icon("plus")} 生き物を足す</button>` : ""}
          <h3>ポスターの見た目</h3>
          ${dev ? `<p class="ex-devnote"><span class="ex-devtag">開発者</span> 開発者のポスターは、紫の紙とテープに決まっています</p>` : ""}
          <label class="ex-angle">貼る角度 <input type="range" min="-8" max="8" step="1" data-f="a" value="${draft.look.a}" /> <output>${draft.look.a}°</output><button type="button" class="ex-straight">まっすぐ</button></label>
          ${dev ? "" : `<div class="ex-swatches" role="radiogroup" aria-label="紙の色">${PAPERS.map(([c, n], i) => `<button type="button" data-paper="${i}" style="--c:${c}" class="${draft.look.p === i ? "on" : ""}" aria-label="${esc(n)}" aria-pressed="${draft.look.p === i}"></button>`).join("")}</div>
          <div class="ex-row"><label>留め方 <select data-f="f">${sel(FASTS, draft.look.f)}</select></label></div>`}
          <div class="ex-row"><label>写真の並べ方 <select data-f="l">${sel(LAYOUTS, draft.look.l)}</select></label></div>
          <div class="ex-submit"><button type="button" class="ex-post">${icon("check")} 掲示板に貼る</button></div>
          <p class="ex-note">ポスターは、このブラウザーからだけ差し替え・取り下げできます。最後に貼ってから60日たつと、自動で下ろされます。</p>
        </div>
        <div class="ex-preview"><h3>見本</h3>${preview}</div>
      </div>`;
    const re = () => renderMake();
    panel.querySelector(".ex-close").onclick = (e) => { e.stopPropagation(); close(); };
    panel.querySelector(".ex-back").onclick = (e) => { e.stopPropagation(); mode = "board"; render(); };
    // 角度のつまみは、動かしている間は見本だけを変える（作り直すとつまみが消えて動かせなくなる）
    const range = panel.querySelector('[data-f="a"]');
    range.addEventListener("input", () => {
      draft.look.a = Number(range.value); range.nextElementSibling.textContent = `${draft.look.a}°`;
      panel.querySelector(".ex-preview .ex-poster")?.style.setProperty("--a", `${draft.look.a}deg`);
    });
    panel.querySelectorAll("[data-f]").forEach((el) => el.dataset.f !== "a" && el.addEventListener(el.type === "text" ? "change" : "input", () => {
      const f = el.dataset.f, v = el.value;
      if (f === "tfree") draft.title = v.trim() ? v.trim().slice(0, 30) : { t: 2, p: 0 };
      else if (f === "t") draft.title = { t: Number(v), p: typeof draft.title === "object" ? draft.title.p : 0 };
      else if (f === "p") draft.title.p = Number(v);
      else if (/^n\d$/.test(f)) { const k = Number(f[1]); draft.items[k].n = v; draft.items[k].o = book()[v]?.o ?? null; }
      else if (/^cfree\d$/.test(f)) { const k = Number(f[5]); draft.items[k].c = v.trim() ? v.trim().slice(0, 40) : 0; }
      else if (/^c\d$/.test(f)) draft.items[Number(f[1])].c = Number(v);
      else draft.look[f] = Number(v);
      re();
    }));
    panel.querySelector(".ex-straight").onclick = (e) => { e.stopPropagation(); draft.look.a = 0; re(); };
    panel.querySelectorAll("[data-paper]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); draft.look.p = Number(b.dataset.paper); re(); }));
    panel.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); draft.items.splice(Number(b.dataset.rm), 1); re(); }));
    panel.querySelector(".ex-add")?.addEventListener("click", (e) => {
      e.stopPropagation(); const n = names.find((x) => !draft.items.some((it) => it.n === x)) || names[0];
      draft.items.push({ n, o: book()[n]?.o ?? null, c: 0 }); re();
    });
    panel.querySelector(".ex-post").onclick = async (e) => {
      e.stopPropagation();
      const ex = { name: ctx.myName() || "ゲスト", title: draft.title, items: draft.items, look: draft.look };
      if (await send({ op: "put", ex })) {
        // 差し替えても反応は残るので、今の合計を「見た」ことにする（古い反応を新しいと知らせない）
        const me = data.list.find((x) => x.id === data.mine); ls.set(SEEN, String((me?.r || []).reduce((a, b) => a + b, 0))); mode = "board"; ctx.showToast("ポスターを掲示板に貼りました", 2200); render(); }
    };
  }

  async function open() {
    mode = "board";
    panel.innerHTML = `<div class="ex-head"><b>${icon("photo")} わたしの小さな企画展</b></div><p class="ex-lead">読みこんでいます…</p>`;
    if (panel.hidden) { panel.hidden = false; ctx.panelOpened?.(); }
    await load(); if (!panel.hidden) render();
  }
  function close() { if (panel.hidden) return; panel.hidden = true; ctx.panelClosed?.(); }
  // 遊び始めたとき: 自分のポスターへの反応が増えていたら知らせる
  async function checkNews() {
    await load();
    if (offline || !data.mine) return;
    const e = data.list.find((x) => x.id === data.mine);
    const total = (e?.r || []).reduce((a, b) => a + b, 0), seen = Number(ls.get(SEEN) || 0);
    if (total > seen) ctx.showToast(`あなたの企画展に、新しく反応が${total - seen}つ届きました（酪農学園本館の白樺並木側の掲示板）`, 4500);
    ls.set(SEEN, String(total));
  }
  return { open, close, checkNews, get isOpen() { return !panel.hidden; } };
}
