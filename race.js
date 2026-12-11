// グループの「早探しゲーム」: お題の生き物を、いちばん最初に近くでタップ（観察）した人が1問取る。決めた数（1・3・5・10問）を先に取った人が優勝。
// だれが最初かは、中継サーバーが決める（「見つけた」の知らせが最初に届いた人）。始めた人も、ほかの人と同じように遊べる。
// 1問ごとにスコアの窓を出し、全員が閉じるか 1分30秒たったら次のお題へ。お題が出て5分たったら、全員にヒントを出す。
// 始める前に、全員が「準備OK」を押すのを待つ（ry）。
// 中継サーバーを通る知らせ: rg（始める）/ ry（準備OK）/ rh（見つけた → サーバーが rr「だれが取ったか」を全員に返す）/ rc（スコアの窓を閉じた）/ rq（やめる）
import { icon } from "./icons.js";
import { speciesName, t } from "./i18n.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const NEAR = 8;           // お題の生き物を「見つけた」とする距離 (m)
const HINT_AFTER = 300;   // ヒントを出すまでの時間（秒）
const NEXT_AFTER = 90;    // スコアの窓を閉じない人がいても、次へ進むまでの時間（秒）

const NEAR_HINT = 25;      // お題の記録にこの距離まで近づいたら「このあたりにいるかも」と知らせる (m)
// 種（seed）から決まる乱数。全員が同じ種から同じお題の順番を作る
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// ctx: { net: () => net, obs, showToast, photoAttrs, withSan, placeName(x, z), panelOpened, panelClosed, npcName,
//        addToBook(自分が見つけた生き物), roundStarted(), warp(x, z) }
export function createRace(ctx) {
  const { obs, showToast, photoAttrs, withSan } = ctx;
  // game: { g, need, list, k, scores, names, phase: "play" | "score" | "done", roundStart, hint, closed, scoreAt }
  let game = null;
  let pingCache = { name: null, list: [] }; // いまのお題の記録（近づいたときの音のため。お題が変わったら作り直す）
  const myId = () => ctx.net().myId;
  const nameOf = (id) => (id === myId() ? "あなた" : withSan(game?.names.get(id) || "グループの人"));
  const members = () => [myId(), ...ctx.net().positions().filter((p) => p[5]).map((p) => p[4])];

  // ---- 窓（話しかけたとき・スコア）と、ゲーム中の表示（画面の上） ----
  const panel = document.createElement("div");
  panel.id = "race-panel"; panel.hidden = true; panel.setAttribute("role", "dialog");
  document.body.append(panel);
  const hud = document.createElement("div");
  hud.id = "race-hud"; hud.hidden = true;
  document.body.append(hud);

  function show(html, buttons) {
    panel.innerHTML = `<div class="rc-head">${icon("medal")} <b>${ctx.npcName ? esc(ctx.npcName) : "早探しゲーム"}</b>${ctx.npcName ? "<small>早探しゲームの係</small>" : ""}</div><div class="rc-body">${html}</div>
      <div class="rc-buttons">${buttons.map(([t], i) => `<button type="button" data-i="${i}">${t}</button>`).join("")}</div>`;
    panel.querySelectorAll("button").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); buttons[Number(b.dataset.i)][1](); }));
    if (panel.hidden) { panel.hidden = false; ctx.panelOpened?.(); }
  }
  function hidePanel() {
    if (panel.hidden) return;
    panel.hidden = true;
    ctx.panelClosed?.();
  }
  function quit() {
    send({ t: "rq", g: game.g });
    end("ゲームをやめました");
  }
  // 窓を閉じる（外をタップしたときも）。スコアの窓なら「閉じた」と知らせる
  function close() {
    if (panel.hidden || (game?.phase === "ready" && !game.ready.has(myId()))) return;
    hidePanel();
    if (game?.phase === "score") closedScore();
    else if (game?.phase === "done") game = null, render();
  }

  // ---- 係に話しかけた ----
  function open() {
    const net = ctx.net();
    if (!net.online || !net.groupSize) {
      show(`<p>やあ！ここでは、グループのみんなで「早探しゲーム」ができるよ。</p>
        <p>お題の生き物を、いちばん最初に近く（${NEAR}m 以内）でタップした人が1問取る。先に決めた数を取った人の優勝だ。</p>
        <p class="rc-note">オンラインにして、だれかとグループを組んでから来てね。</p>`, [["わかった", close]]);
      return;
    }
    if (game?.phase === "ready") {
      showReady();
      return;
    }
    if (game && game.phase !== "done") {
      show(`<p>いま早探しゲームの最中だよ（${game.need}問先取）。</p>${scoreHtml()}`,
        [["ゲームをやめる", quit], ["つづける", close]]);
      return;
    }
    show(`<p>グループのみんなで「早探しゲーム」をしよう！</p>
      <p>お題の生き物を、いちばん最初に近く（${NEAR}m 以内）でタップした人が1問取る。5分たっても見つからないときは、みんなにヒントを出すよ。何問先取にする？</p>
      <p class="rc-note">グループの全員（${net.groupSize + 1}人）に、すぐに始まりの合図が届くよ。</p>`,
      [["やめておく", close], ...[1, 3, 5, 10].map((n) => [`${n}問先取`, () => start(n)])]);
  }

  // ---- 始める ----
  // お題の一覧: 記録が1件でもある生き物を名前の順に並べ、種から決まる順番に混ぜる（全員が同じ一覧になる）
  function listFrom(seed) {
    const names = [...new Set(obs.map((o) => o.name))].sort();
    const r = seeded(seed);
    for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
    return names.slice(0, 200);
  }
  function start(need) {
    const msg = { t: "rg", g: Math.random().toString(36).slice(2, 10), need, seed: 1 + Math.floor(Math.random() * 2147483645) };
    send(msg);
    begin(msg, myId());
  }
  function begin(m, from) {
    game = { g: m.g, need: m.need, list: listFrom(m.seed), near: false, k: 0, scores: new Map(), names: new Map(), phase: "ready", roundStart: 0, hint: null, closed: new Set(), scoreAt: 0, ready: new Set() };
    for (const p of ctx.net().positions()) if (p[5]) game.names.set(p[4], p[2]);
    game.from = from;
    showReady();
    render();
  }
  // ---- 準備: 全員が「準備OK」を押したら始める ----
  function showReady() {
    if (!game || game.phase !== "ready") return;
    const list = members().map((id) => `<li>${esc(nameOf(id))}<b>${game.ready.has(id) ? "準備OK" : "準備中…"}</b></li>`).join("");
    const mine = game.ready.has(myId());
    show(`<p class="rc-result">早探しゲーム（${game.need}問先取）</p>
      <p>${game.from === myId() ? "ゲームを用意しました。" : `${esc(nameOf(game.from))}が、ゲームをしようと呼んでいるよ。`}全員が「準備OK」を押したら、お題が出てスタート！</p>
      <ul class="rc-scores rc-ready">${list}</ul>`,
      [["やめる", quit], mine ? ["散歩に戻る", close] : ["準備OK", () => {
        // クリック直後に見回しに戻す。仲間からの通信が届くまで待つと、PC ではマウスを固定できない。
        hidePanel();
        setReady(myId());
        send({ t: "ry", g: game.g });
      }]]);
  }
  setInterval(() => { if (game?.phase === "ready" && game.ready.has(myId())) send({ t: "ry", g: game.g }); }, 3000);
  function setReady(id) {
    if (!game || game.phase !== "ready") return;
    game.ready.add(id);
    checkStart();
  }
  // 全員が準備OKなら始める（抜けた人がいたときも見直す）
  function checkStart() {
    if (!game || game.phase !== "ready") return;
    if (members().every((x) => game.ready.has(x))) {
      game.phase = "play"; game.roundStart = performance.now();
      hidePanel();
      ctx.roundStarted?.();
      showToast(`早探しゲーム開始！第1問：${game.list[0]}を探そう！`, 3200);
    } else if (!panel.hidden || !game.ready.has(myId())) showReady();
    render();
  }

  // ---- 見つけた ----
  // 生き物を観察（タップ）したとき（main.js から）。お題の生き物を近くでタップしたら、中継サーバーに知らせる
  function onObserve(o, px, pz) {
    if (!game || game.phase !== "play" || o.name !== game.list[game.k]) return;
    if (Math.hypot(o.x - px, o.z - pz) > NEAR) { showToast(`お題の${o.name}だ！もっと近く（${NEAR}m 以内）でタップしよう`, 2400); return; }
    send({ t: "rh", g: game.g, k: game.k, x: o.x, z: o.z });
  }
  // だれが取ったか（中継サーバーから。自分が取ったときも届く）→ スコアの窓
  function won(m) {
    if (!game || m.g !== game.g || m.k !== game.k || game.phase !== "play") return;
    const name = game.list[m.k];
    game.scores.set(m.w, (game.scores.get(m.w) || 0) + 1);
    const winner = game.scores.get(m.w) >= game.need;
    game.phase = winner ? "done" : "score";
    game.closed = new Set(); game.scoreAt = performance.now();
    const who = esc(nameOf(m.w));
    // 見つけた本人が個人の野帳に書き、共有野帳にも知らせる
    if (m.w === myId()) ctx.addToBook?.(name);
    const at = Number.isFinite(m.x) && Number.isFinite(m.z) ? { x: m.x, z: m.z } : null;
    ctx.hideDetail?.(); // 見つけたときに開いた生き物の窓を閉じ、結果の窓を見えるようにする
    show(`<p class="rc-result">${winner ? `${icon("medal")} 優勝：${who}！` : `第${m.k + 1}問は${who}が取った！`}</p>
      <p>お題：<b>${esc(name)}</b>（${at ? `「${esc(ctx.placeName?.(at.x, at.z) || "キャンパス")}」のあたりで見つけた` : "見つけた場所は不明"}）</p>${scoreHtml()}
      ${winner ? "" : `<p class="rc-note">全員がこの窓を閉じるか、1分30秒たったら、次のお題に進むよ。</p>`}`,
      [...(at ? [[`${icon("here")} 見つけた場所へワープ`, () => { ctx.warp?.(at.x, at.z); close(); }]] : []), ["閉じる", close]]);
    render();
  }
  // スコアの窓を閉じた → 全員が閉じたら次へ
  function closedScore() {
    if (!game || game.phase !== "score" || game.closed.has(myId())) return;
    game.closed.add(myId());
    send({ t: "rc", g: game.g, k: game.k });
    checkNext();
    render();
  }
  function checkNext() {
    if (game?.phase === "score" && members().every((id) => game.closed.has(id))) next();
  }
  function next() {
    if (!game || game.phase !== "score") return;
    game.k++; game.phase = "play"; game.roundStart = performance.now(); game.hint = null; game.near = false;
    if (game.k >= game.list.length) { end("お題がなくなったので、ゲームを終わります"); return; }
    hidePanel();
    ctx.roundStarted?.();
    showToast(`第${game.k + 1}問：${game.list[game.k]}を探そう！`, 2600);
    render();
  }
  function end(text) {
    if (!game) return;
    game = null;
    hidePanel();
    showToast(text, 3000);
    render();
  }

  // ---- 時間: ヒント（5分）と、スコアの窓の自動で次へ（1分30秒） ----
  setInterval(() => {
    if (!game) return;
    const now = performance.now();
    if (game.phase === "play" && !game.hint && now - game.roundStart >= HINT_AFTER * 1000) {
      // 全員が同じヒントになるよう、記録の一覧の最初の1件を使う
      const o = obs.find((r) => r.name === game.list[game.k]);
      if (o) {
        game.hint = { x: o.x, z: o.z, r: 45, place: ctx.placeName?.(o.x, o.z) || "キャンパス" };
        showToast(`ヒント：${game.list[game.k]}は「${game.hint.place}」のあたりで記録されているよ。地図の円を探そう！`, 5000);
      }
    }
    if (game.phase === "score" && now - game.scoreAt >= NEXT_AFTER * 1000) next();
    render();
  }, 1000);

  // ---- 表示 ----
  function scoreHtml() {
    if (!game) return "";
    const ids = new Set([...members(), ...game.scores.keys()]);
    return `<ul class="rc-scores">${[...ids].sort((a, b) => (game.scores.get(b) || 0) - (game.scores.get(a) || 0))
      .map((id) => `<li>${esc(nameOf(id))}<b>${game.scores.get(id) || 0}</b></li>`).join("")}</ul>`;
  }
  const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
  function render() {
    if (!game) { hud.hidden = true; return; }
    const target = game.list[game.k];
    const sample = obs.find((o) => o.name === target && o.photo) || obs.find((o) => o.name === target);
    const now = performance.now();
    let status;
    if (game.phase === "play") status = game.hint
      ? `${icon("map")} ${esc(t("「{place}」のあたりで記録されているよ", { place: t(game.hint.place) }))}`
      : esc(t("ヒントまで {time}", { time: mmss(Math.max(0, HINT_AFTER - (now - game.roundStart) / 1000)) }));
    else if (game.phase === "ready") status = esc(t("準備OK {count}", { count: `${game.ready.size}/${members().length}` }));
    else if (game.phase === "score") status = esc(t("次のお題まで {time}", { time: mmss(Math.max(0, NEXT_AFTER - (now - game.scoreAt) / 1000)) }));
    else status = esc(t("ゲーム終了"));
    if (game.phase === "ready") {
      const html = `<div><div class="rh-title">${esc(t("早探しゲーム"))} · ${esc(t("{count}問先取", { count: game.need }))}</div><div class="rh-status">${status}</div></div>`;
      if (hud._html !== html) { hud._html = html; hud.innerHTML = html; }
      hud.hidden = false;
      return;
    }
    const html = `${sample?.photo && game.phase === "play" ? `<img ${photoAttrs(sample.photo, "80px")} alt="" />` : ""}<div><div class="rh-title">${esc(t("早探しゲーム"))} · ${esc(t("第{round}問", { round: game.k + 1 }))}</div>
      <div class="rh-target">${icon("search")} ${esc(speciesName(sample, target))}</div><div class="rh-status">${status}</div>${scoreHtml()}</div>`;
    if (hud._html !== html) { hud._html = html; hud.innerHTML = html; }
    hud.hidden = false;
  }

  // ---- 通信 ----
  function send(m) { try { ctx.net().sendTeam(m); } catch { /* つながっていないときは何もしない */ } }
  function onTeam(m, fromName) {
    if (game && m.id !== myId()) game.names.set(m.id, fromName);
    if (m.t === "rg") {
      // ほぼ同時に別々に用意したときは、番号（g）の小さいほうに全員がそろえる。遊んでいる最中の誘いは受けない
      if (game && (game.phase === "play" || game.phase === "score" || (game.phase === "ready" && game.g < m.g))) return;
      begin(m, m.id); game.names.set(m.id, fromName); render();
    }
    else if (m.t === "rr") won(m);
    else if (m.t === "ry") { if (game && m.g === game.g) setReady(m.id); }
    else if (m.t === "rc") { if (game?.phase === "score" && m.g === game.g && m.k === game.k) { game.closed.add(m.id); checkNext(); render(); } }
    else if (m.t === "rq") { if (game && m.g === game.g) end(`${withSan(fromName)}がゲームをやめました`); }
  }
  function groupChanged(ids) {
    if (game && !ids.length) end("グループがなくなったので、ゲームを終わります");
    else { checkNext(); checkStart(); } // 抜けた人がいたら、残った人がそろっているか見直す
  }

  // 毎フレーム（main.js から）: お題の記録の近くに来たら知らせる（クエストと同じ）
  function update(px, pz) {
    if (!game || game.phase !== "play") return;
    const target = game.list[game.k];
    const near = obs.some((o) => o.name === target && Math.hypot(o.x - px, o.z - pz) < NEAR_HINT);
    if (near && !game.near) showToast(`このあたりに${target}がいるかも…目印を探して、近くでタップしよう`, 3000);
    if (near) game.near = true;
    else if (!obs.some((o) => o.name === target && Math.hypot(o.x - px, o.z - pz) < NEAR_HINT * 2)) game.near = false;
  }

  return {
    open, onObserve, onTeam, groupChanged, close, update,
    get panelOpen() { return !panel.hidden; },
    // ゲームの最中か（矢印を消すため）
    get active() { return !!game; },
    // 地図に出すヒントの円
    targets() { return game?.hint && game.phase === "play" ? [{ x: game.hint.x, z: game.hint.z, r: game.hint.r }] : []; },
    // お題の生き物の記録（近づくと、クエストと同じ「あたたかい・つめたい」の音を鳴らすため）
    pingTargets() {
      if (game?.phase !== "play") return [];
      const name = game.list[game.k];
      if (pingCache.name !== name) pingCache = { name, list: obs.filter((o) => o.name === name) };
      return pingCache.list;
    },
  };
}
