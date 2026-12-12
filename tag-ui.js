// 生き物収集鬼ごっこ。部屋と試合の状態は呼び出し側が持ち、操作だけを返す。
import { icon } from "./icons.js";
import { closeSheet, resetSheet, swipeToClose } from "./sheet.js";

const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[c]);
const skills = [
  ["hide", "leaf", "隠密", "Q", "姿を隠す"],
  ["sense", "search", "察知", "R", "相手の気配を探る"],
  ["web", "spider", "糸", "F", "建物に糸を掛ける"],
  ["jump", "jump", "跳ぶ", "Space", "大ジャンプ。空中では押し続けて滑空"],
  ["dive", "land", "急降下", "C", "空中から急降下する"],
  ["boost", "run", "加速", "Shift", "押し続けて加速する"],
];
const time = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const row = (attr, symbol, title, note) => `<button type="button" class="tag-row" ${attr}>
  ${icon(symbol)}<b>${title}</b><small>${note}</small></button>`;

// 長押しと同時押しに対応。キャンセルや画面切り替えで押しっぱなしにしない。
function bindControls(root, hold, action) {
  const held = new Map();
  function release(event) {
    const button = held.get(event.pointerId);
    if (!button) return;
    held.delete(event.pointerId);
    button.classList.remove("pressed");
    hold(button.dataset.skill, false);
  }
  function clear() {
    for (const pointerId of held.keys()) release({ pointerId });
  }
  for (const button of root.querySelectorAll("[data-skill]")) {
    const key = button.dataset.skill;
    if (key === "hide" || key === "sense") {
      button.onclick = () => action(key);
      continue;
    }
    button.onpointerdown = e => {
      if (e.button !== 0 || button.classList.contains("pressed")) return;
      e.preventDefault();
      if (e.isTrusted) button.setPointerCapture(e.pointerId);
      held.set(e.pointerId, button);
      button.classList.add("pressed");
      hold(key, true);
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = release;
    // 支援技術からのクリックは短い押下にする。スティック操作中に
    // mobile-ui.js が発行する2本目の指の click は、pointerdown と二重に処理しない。
    button.onclick = e => { if (e.isTrusted && !e.detail) { hold(key, true); hold(key, false); } };
  }
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", () => { if (document.hidden) clear(); });
  return clear;
}

export function createTagUI({ touch, join, leave, back, hold, action }) {
  const panel = document.createElement("section");
  panel.id = "tag-panel";
  panel.className = "sheet";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "tag-title");
  panel.translate = false;
  panel.hidden = true;
  panel.innerHTML = `<div class="sheet-grip"></div>
    <header>${icon("run")}<h2 id="tag-title">生き物収集鬼ごっこ</h2>
      <button type="button" class="tag-close" aria-label="閉じる">${icon("close")}</button>
    </header><div class="tag-page"></div>`;
  const page = panel.querySelector(".tag-page");
  panel.querySelector(".tag-close").onclick = leave;
  swipeToClose(panel, "header", leave);
  panel.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const list = [...panel.querySelectorAll("button, input, summary")].filter(el => !el.disabled && el.offsetWidth);
    if (document.activeElement === list.at(e.shiftKey ? 0 : -1)) {
      e.preventDefault();
      list.at(e.shiftKey ? -1 : 0).focus();
    }
  });

  const hud = document.createElement("div");
  hud.id = "tag-hud";
  hud.hidden = true;
  hud.translate = false;
  hud.innerHTML = `
    <div class="tag-score">
      <div class="tag-top">
        <b class="tag-role" role="status"></b>
        <strong class="tag-clock" role="timer"></strong>
        <span>${icon("leaf")}<b class="tag-count"></b>件</span>
      </div>
      <div class="tag-power">持久力<span role="meter" aria-label="持久力" aria-valuemin="0" aria-valuemax="100"><i></i></span><b></b></div>
    </div>
    <div class="tag-readout">
      <div class="tag-oni" hidden></div>
      <div class="tag-radar" hidden></div>
      <div class="tag-notice" role="status" hidden></div>
    </div>
    <button type="button" aria-label="試合を退出" class="tag-exit">${icon("close")}退出</button>
    <div class="tag-skills">${skills.map(([key, symbol, text, shortcut, label]) =>
      `<button type="button" data-skill="${key}" aria-label="${label}" title="${label}">
        ${touch ? icon(symbol) : `<kbd>${shortcut}</kbd>`}<span>${text}</span>
      </button>`).join("")}</div>`;
  hud.querySelector(".tag-exit").onclick = leave;
  // シートの外を触れたとき、背後の人や画面の操作に届かないようにする。
  const shield = document.createElement("div");
  shield.id = "tag-shield";
  document.body.append(panel, shield, hud);
  const clearControls = bindControls(hud, hold, action);
  const role = hud.querySelector(".tag-role"), clock = hud.querySelector(".tag-clock");
  const count = hud.querySelector(".tag-count"), meter = hud.querySelector('[role="meter"]');
  const speed = hud.querySelector(".tag-power b"), oniName = hud.querySelector(".tag-oni");
  const radar = hud.querySelector(".tag-radar"), notice = hud.querySelector(".tag-notice");
  const keys = Object.fromEntries([...hud.querySelectorAll("[data-skill]")].map(b => [b.dataset.skill, b]));

  function showPage(view, html, selector) {
    clearControls();
    hud.hidden = true;
    resetSheet(panel);
    panel.dataset.view = view;
    page.innerHTML = html;
    panel.hidden = false;
    page.scrollTop = 0;
    panel.querySelector(selector)?.focus({ preventScroll: true });
  }
  function menu(error = "") {
    showPage("menu", `
      ${error ? `<p class="tag-error" role="alert">${escape(error)}</p>` : ""}
      <p class="tag-intro">札に近づくだけで生き物の記録を集められます。鳥なら空中制御、クモなら糸の力が伸びます。<b>逃げた時間がいちばん長い人</b>が勝ちです。</p>
      <div class="tag-index">
        ${row('data-mode="public"', "online", "みんなと対戦", "公開・2〜6人")}
        ${row('data-mode="private"', "lock", "友達と対戦", "合言葉で集合")}
        ${row('data-mode="solo"', "person", "ひとりで練習", "すぐに開始")}
      </div>
      <details class="tag-help">
        <summary>遊び方と操作</summary>
        <p>試合は2分。最初の15秒は記録を集める時間です。鬼ごっこが始まってからも集められます。札の位置は試合用で、集めた記録は野帳に残りません。</p>
        <p>鬼が相手に触れると交代します。交代直後の3秒間はタッチできません。同点なら集めた記録の多い人が勝ちです。</p>
        <p>建物を向き、「糸」が緑になったら押し続けてみよう。屋上の縁に引き寄せられ、離すとその勢いで飛べます。</p>
        <p>「跳ぶ」を押し続けると、空中で滑空します。すぐに地面へ戻りたいときは「急降下」。加速や糸を休むと持久力が戻ります。</p>
        <p>「隠密」で姿を隠し、「察知」で相手の気配を探れます。洞察力が伸びると遠くの札も見えます。</p>
        ${touch ? "" : `<p>移動は WASD、視点はマウス、退出は Esc です。</p>
          <dl class="tag-pairs">${skills.map(([, , name, key]) => `<div><dt>${name}</dt><dd>${key}</dd></div>`).join("")}</dl>`}
      </details>`, "[data-mode=public]");
    for (const b of page.querySelectorAll("[data-mode]")) {
      b.onclick = () => b.dataset.mode === "private" ? friends() : join(b.dataset.mode, "");
    }
  }

  function friends() {
    showPage("friends", `
      <form>
        <label for="tag-pass">${icon("lock")} 友達との合言葉</label>
        <p id="tag-help">4〜20文字で決めてください。同じ合言葉を入力した人が同じ部屋に入ります。ほかで使うパスワードは避けてください。</p>
        <input id="tag-pass" type="password" autocomplete="off" maxlength="128" aria-describedby="tag-help tag-error" required>
        <p id="tag-error" class="tag-error" role="alert" hidden></p>
        <button type="submit" class="tag-join">友達の部屋に入る</button>
      </form>
      ${row("data-back", "back", "戻る", "部屋の選択へ")}`, "input");
    page.querySelector("[data-back]").onclick = () => menu();
    const field = page.querySelector("input"), error = page.querySelector(".tag-error");
    page.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const pass = field.value.trim().normalize("NFC");
      const n = [...pass].length;
      if (n < 4 || n > 20 || /[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/u.test(pass)) {
        error.textContent = "合言葉は前後の空白を除いて4〜20文字で入力してください。";
        error.hidden = false;
        field.focus();
        return;
      }
      field.value = "";
      join("private", pass);
    };
  }

  function lobby({ names, wait, privateRoom }) {
    if (panel.dataset.view !== "lobby" || panel.hidden || panel.classList.contains("closing")) {
      showPage("lobby", `
        <div class="tag-wait">${icon(privateRoom ? "lock" : "online")}
          <span>${privateRoom ? "友達の部屋" : "公開の部屋"}</span><strong></strong></div>
        <p class="tag-state" role="status"></p>
        <ul class="tag-members"></ul>
        <p>最初の15秒で生き物の記録を集めよう。建物の方を向いて「糸」を押し続けると屋上に引き寄せられます。</p>
        ${row("data-quit", "back", "部屋を出る", "散歩へ戻る")}`, "[data-quit]");
      page.querySelector("[data-quit]").onclick = leave;
    }
    put(page.querySelector(".tag-wait strong"), `${names.length} / 6人`);
    put(page.querySelector(".tag-state"), !names.length ? "接続しています…"
      : wait == null ? "あと1人で始まります" : `あと${Math.max(0, Math.ceil(wait))}秒で出発`);
    const members = page.querySelector(".tag-members");
    if (members.children.length !== names.length || names.some((name, i) => name !== members.children[i].textContent)) {
      members.innerHTML = names.map(name => `<li>${icon("person")}${escape(name)}</li>`).join("");
    }
  }

  function play() {
    closeSheet(panel);
    hud.hidden = false;
  }
  function put(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }
  function line(el, text) {
    const hidden = !text;
    if (text) put(el, text);
    if (el.hidden !== hidden) el.hidden = hidden;
  }
  function update(s) {
    if (hud.hidden) return;
    const chase = s.phase === "chase";
    const roleText = chase ? s.it ? "鬼" : "逃げる" : s.phase === "prep" ? "準備" : "収集";
    put(role, roleText);
    role.classList.toggle("it", chase && s.it);
    put(clock, time(Math.max(0, Math.ceil(s.seconds))));
    put(count, String(s.count));
    const fuel = Math.round(100 * Math.max(0, Math.min(1, s.energy / s.maxEnergy)));
    meter.setAttribute("aria-valuenow", String(fuel));
    meter.firstChild.style.transform = `scaleX(${fuel / 100})`;
    meter.classList.toggle("low", fuel < 20);
    put(speed, `${Math.round(s.speed)} m/s`);
    let tip = s.phase === "gather" ? "記録に近づいて集めよう"
      : touch ? "まもなくスタート" : "画面をクリックして視点を操作";
    if (chase) tip = s.oni ? `鬼　${s.oni}` : "鬼から逃げよう";
    if (chase && s.it) tip = "相手にタッチ！";
    line(oniName, tip);
    line(radar, s.radar);
    line(notice, s.notice);
    keys.web.classList.toggle("tag-ready", s.canHook || s.hooked);
    keys.web.classList.toggle("tag-used", s.hooked);
    keys.boost.classList.toggle("tag-used", !!s.boosting);
    keys.jump.classList.toggle("tag-used", !!s.gliding);
    keys.dive.classList.toggle("tag-used", !!s.diving);
    put(keys.web.lastElementChild, s.hooked ? "引く" : "糸");
    put(keys.jump.lastElementChild, s.grounded ? "跳ぶ" : "滑空");
    keys.dive.classList.toggle("tag-idle", s.grounded);
    for (const [id, label] of [["hide", "隠密"], ["sense", "察知"]]) {
      const left = s[id + "Left"], cooldown = s[id + "Cooldown"];
      keys[id].disabled = left > 0 || cooldown > 0;
      keys[id].classList.toggle("tag-used", left > 0);
      put(keys[id].lastElementChild, left > 0 ? `${label}中` : cooldown > 0 ? `${Math.ceil(cooldown)}秒` : label);
    }
  }

  function result({ rows, reason, stats = [] }) {
    const noCards = rows.some(r => r.me && r.n === 0);
    showPage("result", `
      <div class="tag-wait">${icon("medal")}<b>${reason === "alone" ? "相手が退出したため終了" : "試合結果"}</b></div>
      <table>
        <thead><tr><th>参加者</th><th>逃げた時間</th><th>記録</th></tr></thead>
        <tbody>${rows.map((r, i) => `<tr class="${r.me ? "tag-me" : ""}">
          <th scope="row">${i + 1}　${escape(r.name)}${r.me ? "（自分）" : ""}</th>
          <td>${(r.ms / 1000).toFixed(1)}秒</td><td>${escape(r.n)}件</td></tr>`).join("")}</tbody>
      </table>
      ${noCards ? "<p>次は生き物の札に近づいて、能力を伸ばしてみよう。</p>"
        : stats.length ? `<details class="tag-help"><summary>今回伸びた能力</summary>
        <dl class="tag-pairs">${stats.map(s => `<div><dt>${escape(s.label)}</dt><dd>${escape(s.value)}</dd></div>`).join("")}</dl></details>` : ""}
      ${row("data-back", "shuffle", "もう一度遊ぶ", "部屋を選ぶ")}
      ${row("data-quit", "walk", "散歩に戻る", "")}`, "[data-back]");
    page.querySelector("[data-back]").onclick = back;
    page.querySelector("[data-quit]").onclick = leave;
  }

  function close() {
    clearControls();
    hud.hidden = true;
    const field = page.querySelector("input");
    if (field) field.value = "";
    closeSheet(panel, () => page.replaceChildren());
  }
  return { menu, lobby, play, update, result, close };
}
