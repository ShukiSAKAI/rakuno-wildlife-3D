// 生き物収集鬼ごっこ。部屋と試合の状態は呼び出し側が持ち、操作だけを返す。
import { icon } from "./icons.js";
import { closeSheet, resetSheet, swipeToClose } from "./sheet.js";
import { bindTagControls } from "./tag-controls.js";
import { openFieldnotes } from "./tag-fieldnotes.js";

const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[c]);
const skills = [
  ["hide", "leaf", "隠密", "Q", "姿を隠す"],
  ["sense", "search", "察知", "R", "相手の気配を探る"],
  ["web", "spider", "糸", "F", "建物に糸を掛ける", "左クリック"],
  ["jump", "jump", "跳ぶ", "Space", "大ジャンプ。空中では押し続けて滑空"],
  ["dive", "land", "急降下", "C", "空中から急降下する"],
  ["boost", "run", "ダッシュ", "Shift", "押し続けてダッシュする", "右クリック"],
];
const time = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const row = (attr, symbol, title, note) => `<button type="button" class="tag-row" ${attr}>
  ${icon(symbol)}<b>${title}</b><small>${note}</small></button>`;

export function createTagUI({ touch, canvas, turn, join, leave, back, hold, action, groupName, observationLink }) {
  const panel = document.createElement("section");
  panel.id = "tag-panel";
  panel.className = "sheet";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "tag-title");
  panel.translate = false;
  panel.hidden = true;
  panel.innerHTML = `<div class="sheet-grip"></div>
    <header>${icon("run")}<button type="button" class="tag-return" hidden>${icon("back")}<span></span></button>
      <h2 id="tag-title">生き物収集鬼ごっこ</h2>
      <button type="button" class="tag-close" aria-label="閉じる">${icon("close")}</button>
    </header><div class="tag-page"></div>`;
  const page = panel.querySelector(".tag-page");
  const title = panel.querySelector("#tag-title"), previous = panel.querySelector(".tag-return");
  function goBack() {
    if (panel.hidden || !previous.onclick) return false;
    previous.onclick();
    return true;
  }
  panel.querySelector(".tag-close").onclick = leave;
  swipeToClose(panel, "header", leave);
  panel.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const list = [...panel.querySelectorAll("button, input, summary, a[href]")].filter(el => !el.disabled && el.offsetWidth);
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
        <b class="tag-role"></b>
        <strong class="tag-clock" role="timer"></strong>
        <span>${icon("leaf")}<b class="tag-count"></b>件</span>
      </div>
      <div class="tag-power">
        <div class="tag-stamina"><span>持久力</span><div role="meter" aria-label="持久力" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>
        <b class="tag-speed"></b>
      </div>
    </div>
    <div class="tag-readout">
      <div class="tag-oni" role="status" aria-atomic="true" hidden>
        <span class="tag-stamp">${icon("paw")}<b></b></span>
        <div><strong></strong><span></span><bdi></bdi></div>
      </div>
      <div class="tag-radar" hidden></div>
      <div class="tag-notice" role="status" hidden></div>
    </div>
    <button type="button" aria-label="試合を退出" class="tag-exit">${icon("close")}退出</button>
    <div class="tag-skills">${skills.map(([key, symbol, text, shortcut, label, mouse]) => {
      const hint = mouse ? `${mouse}長押し / ${shortcut}` : shortcut;
      const title = touch ? (key === "web" ? "タップして糸を掛ける" : label) : `${label}（${hint}）`;
      return `<button type="button" data-skill="${key}" aria-label="${title}" title="${title}">
        ${touch ? icon(symbol) : `<kbd>${hint}</kbd>`}<span>${text}</span>
      </button>`;
    }).join("")}</div>`;
  hud.querySelector(".tag-exit").onclick = leave;
  // シートの外を触れたとき、背後の人や画面の操作に届かないようにする。
  const shield = document.createElement("div");
  shield.id = "tag-shield";
  document.body.append(panel, shield, hud);
  const clearControls = bindTagControls(hud, { touch, canvas, turn, hold, action });
  const role = hud.querySelector(".tag-role"), clock = hud.querySelector(".tag-clock");
  const count = hud.querySelector(".tag-count"), meter = hud.querySelector('[role="meter"]');
  const stamina = hud.querySelector(".tag-stamina"), speed = hud.querySelector(".tag-speed");
  const badge = hud.querySelector(".tag-oni");
  const stamp = badge.querySelector(".tag-stamp b"), headline = badge.querySelector("strong");
  const tip = badge.querySelector("strong + span"), oniName = badge.querySelector("bdi");
  let lastOni;
  const radar = hud.querySelector(".tag-radar"), notice = hud.querySelector(".tag-notice");
  const keys = Object.fromEntries([...hud.querySelectorAll("[data-skill]")].map(b => [b.dataset.skill, b]));

  function showPage(view, html, selector, nav) {
    clearControls();
    hud.hidden = true;
    resetSheet(panel);
    panel.dataset.view = view;
    title.textContent = nav?.title || "生き物収集鬼ごっこ";
    previous.hidden = !nav;
    previous.onclick = nav?.back || null;
    previous.lastElementChild.textContent = nav?.label || "";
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
        ${touch ? `<p>向いた方に自動で走ります。画面をなぞって方向を変えよう。「ダッシュ」を押したまま指を動かしても曲がれます。</p>
          <p>建物を向いて「糸」が緑になったら、タップして屋上へ。途中で「離す」をタップすると、その勢いで飛べます。</p>`
          : `<p>建物を向き、「糸」が緑になったら押し続けてみよう。屋上の縁に引き寄せられ、離すとその勢いで飛べます。</p>`}
        <p>「跳ぶ」を押し続けると、空中で滑空します。すぐに地面へ戻りたいときは「急降下」。ダッシュや糸を休むと持久力が戻ります。</p>
        <p>姿を隠すなら「隠密」、相手の気配を探るなら「察知」。洞察力が伸びると遠くの札も見えます。</p>
        ${touch ? "" : `<p>移動は WASD、退出は Esc です。画面をクリックするとマウスが画面内に固定され、動かすと視点が変わります。</p>
          <p>マウスの左ボタンを長押しで糸、右ボタンを長押しでダッシュ。最初のクリックから使えます。</p>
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
        <p>最初の15秒で生き物の記録を集めよう。${touch
          ? "画面をなぞって進む方向を変えます。糸はタップで掛け、もう一度タップすると離せます。ダッシュは長押しです。"
          : "建物の方を向いて「糸」を押し続けると屋上に引き寄せられます。"}</p>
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
    lastOni = null;
    badge.hidden = true;
    stamina.hidden = !touch;
    hud.hidden = false;
  }
  function placeMeter({x,y,z}) {
    // 壁際などで頭が画面外に出たときは残量を左上に戻す。
    const onScreen = z > -1 && z < 1 && Math.abs(x) < .8 && y < .86 && y > -.75;
    stamina.classList.toggle("overhead", onScreen);
    stamina.style.transform = onScreen
      ? `translate3d(${Math.round((x+1)*innerWidth/2)}px,${Math.round((1-y)*innerHeight/2)}px,0) translate(-50%,-100%)` : "";
    if (stamina.hidden) stamina.hidden = false;
  }
  function put(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }
  function line(el, text) {
    const hidden = !text;
    if (text) put(el, text);
    if (el.hidden !== hidden) el.hidden = hidden;
  }
  // 交代時は鬼の名前の札を広げる。自分が逃げ続けていても、鬼が替われば知らせる。
  function showRole(s) {
    const chase = s.phase === "chase";
    const label = chase ? (s.it ? "あなたが鬼" : "あなたは逃げる") : (s.phase === "prep" ? "準備" : "収集");
    put(role, label);
    role.classList.toggle("it", chase && s.it);
    badge.classList.toggle("it", chase && s.it);
    if (badge.hidden) badge.hidden = false;
    badge.classList.toggle("tag-reveal", chase && s.roleLeft > 0);
    if (chase && s.oniId !== lastOni) {
      put(stamp, lastOni == null ? "開始" : "交代");
      lastOni = s.oniId;
    }
    put(headline, chase ? label + "！" : "");
    let message = s.phase === "gather" ? "記録に近づいて集めよう"
      : touch ? "自動で走ります。なぞって方向転換" : "画面をクリックして視点を操作";
    if (chase) message = s.oni ? "鬼は " : "鬼から逃げよう";
    if (chase && s.it) message = "相手を追ってタッチ！";
    put(tip, message);
    put(oniName, chase && !s.it ? s.oni || "" : "");
  }
  function update(s) {
    if (hud.hidden) return;
    showRole(s);
    put(clock, time(Math.max(0, Math.ceil(s.seconds))));
    put(count, String(s.count));
    const fuel = Math.round(100 * Math.max(0, Math.min(1, s.energy / s.maxEnergy)));
    meter.setAttribute("aria-valuenow", String(fuel));
    meter.firstChild.style.transform = `scaleX(${fuel / 100})`;
    meter.classList.toggle("low", fuel < 22 || s.exhausted);
    put(stamina.firstElementChild, s.exhausted ? "回復中" : "持久力");
    put(speed, `${Math.round(s.speed)} m/s`);
    line(radar, s.radar);
    line(notice, s.notice);
    keys.web.classList.toggle("tag-ready", s.canHook || s.hooked);
    keys.web.classList.toggle("tag-used", s.hooked);
    keys.boost.classList.toggle("tag-used", !!s.boosting);
    keys.jump.classList.toggle("tag-used", !!s.gliding);
    keys.dive.classList.toggle("tag-used", !!s.diving);
    put(keys.web.lastElementChild, s.hooked ? (touch ? "離す" : "引く") : "糸");
    if (touch) {
      const label = s.hooked ? "タップして糸を離す" : "タップして糸を掛ける";
      if (keys.web.getAttribute("aria-pressed") !== String(s.hooked)) {
        keys.web.title = label;
        keys.web.setAttribute("aria-label", label);
        keys.web.setAttribute("aria-pressed", String(s.hooked));
      }
    }
    put(keys.jump.lastElementChild, s.grounded ? "跳ぶ" : "滑空");
    keys.dive.classList.toggle("tag-idle", s.grounded);
    for (const [id, label] of [["hide", "隠密"], ["sense", "察知"]]) {
      const left = s[id + "Left"], cooldown = s[id + "Cooldown"];
      keys[id].disabled = left > 0 || cooldown > 0;
      keys[id].classList.toggle("tag-used", left > 0);
      put(keys[id].lastElementChild, left > 0 ? `${label}中` : cooldown > 0 ? `${Math.ceil(cooldown)}秒` : label);
    }
  }

  function result(data, returning = false) {
    const { rows, reason, stats = [], finds = [] } = data;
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
      ${finds.length ? row("data-finds", "book", "集めた生き物を見る", finds.length+"種類") : ""}
      ${row("data-back", "shuffle", "もう一度遊ぶ", "部屋を選ぶ")}
      ${row("data-quit", "walk", "散歩に戻る", "")}`, returning ? "[data-finds]" : "[data-back]");
    if (finds.length) page.querySelector("[data-finds]").onclick = () => {
      const top = page.scrollTop;
      const expanded = !!page.querySelector("details[open]");
      openFieldnotes(finds, { showPage, page, groupName, observationLink, escape, toResult: () => {
        result(data, true);
        if (expanded) page.querySelector("details").open = true;
        page.scrollTop = top;
      }});
    };
    page.querySelector("[data-back]").onclick = back;
    page.querySelector("[data-quit]").onclick = leave;
  }

  function close() {
    clearControls();
    previous.onclick = null;
    hud.hidden = true;
    const field = page.querySelector("input");
    if (field) field.value = "";
    closeSheet(panel, () => page.replaceChildren());
  }
  return { menu, lobby, play, update, placeMeter, result, goBack, close };
}
