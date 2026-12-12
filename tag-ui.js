// 生き物収集鬼ごっこと生き物争奪戦。部屋と試合の状態は呼び出し側が持ち、操作だけを返す。
import { icon } from "./icons.js";
import { closeSheet, resetSheet, swipeToClose } from "./sheet.js";
import { bindTagControls } from "./tag-controls.js";
import { openFieldnotes } from "./tag-fieldnotes.js";
import { POINTS } from "./tag-match.js";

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
const ruleName = rule => rule === "hunt" ? "生き物争奪戦" : rule === "grow" ? "増え鬼" : "通常戦";
const huntIntro = `<p>学内で生き物が見つかった場所を巡って、<b>鳥・昆虫・植物の札を1枚ずつ</b>集めよう。2分間でいちばん得点の高い人が優勝です。</p>
  <p>試合後は集めた生き物から1種だけ選んで野帳に登録できます。</p>`;
const huntHelp = `<p>札は早い者勝ち。近づくと自動で拾います。鳥・昆虫・植物がそろったら1組完成。すぐに次の組を集めよう。</p>
  <dl class="tag-pairs hunt-pairs">
    <div><dt>空いている枠に札が入る</dt><dd>2点</dd></div>
    <div><dt>お題に合う</dt><dd>＋4点</dd></div>
    <div><dt>遠征（半径50mにほかの記録が3件以下）</dt><dd>＋4点</dd></div>
    <div><dt>1組そろう</dt><dd>＋12点</dd></div>
  </dl>
  <p>鳥の枠にはどの鳥でも入ります。たとえばお題が「スズメ目」なら、スズメ目の鳥を拾うとさらに4点。枠が埋まっていても、もっと点の高い札を拾うと点数の差だけ得点できます。</p>
  <p>同点なら組数の多い人が上位です。組数も同じなら同じ順位です。</p>
  <p>枠に入らない札でも試合中の能力が伸びます。試合が終わると能力は元に戻ります。</p>`;

// 鬼が5人になっても操作の場所まで名簿が伸びないようにする。同名の人を区別する末尾の番号は残す。
function nameParts(names, full) {
  const limit = full.length <= 24 ? Infinity : [0, 12, 10, 7, 5, 4][names.length];
  return names.map((name, i) => {
    const chars = Array.from(name);
    const short = chars.length <= limit ? name : chars.slice(0, limit-2).join("") + "…" + chars.at(-1);
    const span = document.createElement("span");
    span.textContent = short + (i < names.length-1 ? "、" : "");
    return span;
  });
}

function breakdown(r) {
  const seconds = Math.floor(r.ms / 1000);
  const item = (label, count, pts) =>
    `<div><dt>${label}<small>${escape(count)}</small></dt><dd>${pts}点</dd></div>`;
  return `<section class="tag-tally">
    <h3><bdi>${escape(r.name)}${r.me ? "（自分）" : ""}</bdi><span>${escape(r.points)}点</span></h3>
    <dl>
      ${item("逃走", seconds+"秒", seconds*POINTS.second)}
      ${item("タッチ", r.catches+"回", r.catches*POINTS.catch)}
      ${item("札", r.n+"枚", r.n*POINTS.card)}
      ${item("種類", r.unique+"種類", r.unique*POINTS.species)}
      ${item("最初の鬼", r.initial ? "あり" : "なし", r.initial ? POINTS.initial : 0)}
    </dl>
  </section>`;
}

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
    const list = [...panel.querySelectorAll("button, input, select, summary, a[href]")].filter(el => !el.disabled && el.offsetWidth);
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
        <span class="tag-goal"></span>
      </div>
      <div class="tag-power">
        <span class="tag-picks">${icon("leaf")}<b class="tag-count"></b>件</span>
        <div class="tag-stamina"><span>持久力</span><div role="meter" aria-label="持久力" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>
        <b class="tag-speed"></b>
      </div>
    </div>
    <div class="tag-readout">
      <div class="hunt-topics" hidden>
        <div><span>枠</span><span>お題 ＋4点</span><span>得点</span></div>
        ${[["bird","鳥"],["bug","昆虫"],["leaf","植物"]].map(([symbol, label]) =>
          `<div><span>${icon(symbol)}${label}</span><b></b><strong></strong></div>`).join("")}
      </div>
      <div class="tag-oni" role="status" aria-atomic="true" hidden>
        <span class="tag-stamp">${icon("paw")}<b></b></span>
        <div><strong></strong><span></span><bdi></bdi></div>
      </div>
      <div class="tag-radar" hidden></div>
      <div class="tag-special" hidden></div>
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
  const goal = hud.querySelector(".tag-goal"), special = hud.querySelector(".tag-special");
  const count = hud.querySelector(".tag-count"), meter = hud.querySelector('[role="meter"]');
  const stamina = hud.querySelector(".tag-stamina"), speed = hud.querySelector(".tag-speed");
  const badge = hud.querySelector(".tag-oni");
  const topics = hud.querySelector(".hunt-topics");
  const slots = [...topics.querySelectorAll("b")];
  const stamp = badge.querySelector(".tag-stamp b"), headline = badge.querySelector("strong");
  const tip = badge.querySelector("strong + span"), oniName = badge.querySelector("bdi");
  let lastOni, lastSize;
  const radar = hud.querySelector(".tag-radar"), notice = hud.querySelector(".tag-notice");
  const keys = Object.fromEntries([...hud.querySelectorAll("[data-skill]")].map(b => [b.dataset.skill, b]));
  let rule = "normal", chosenCount = 0, want = false;

  function showPage(view, html, selector, nav) {
    clearControls();
    hud.hidden = true;
    resetSheet(panel);
    panel.dataset.view = view;
    title.textContent = nav?.title || "生き物収集鬼ごっこ";
    previous.hidden = !nav?.back;
    previous.onclick = nav?.back || null;
    previous.lastElementChild.textContent = nav?.label || "";
    page.innerHTML = html;
    panel.hidden = false;
    page.scrollTop = 0;
    panel.querySelector(selector)?.focus({ preventScroll: true });
  }
  function menu(error = "", focus, hunt = false) {
    showPage("menu", `
      ${error ? `<p class="tag-error" role="alert">${escape(error)}</p>` : ""}
      ${hunt ? huntIntro : `
      <div class="tag-rules" role="radiogroup" aria-label="試合のルール">
        ${["normal", "grow"].map(id => `<label><input type="radio" name="tag-rule" data-rule="${id}" value="${id}"
          ${id === rule ? "checked" : ""}>${ruleName(id)}</label>`).join("")}
      </div>
      <div class="tag-intro" aria-live="polite">
        <p data-about="normal">タッチで鬼を交代。逃げても、捕まえても、札を集めても得点に。<b>最高得点の人</b>が優勝！</p>
        <p data-about="grow">捕まった人も鬼に。<b>逃げ切った人</b>が優勝！　全員が捕まったら最初の鬼が優勝です。</p>
      </div>
      <label class="tag-want"><input type="checkbox" id="tag-want" ${want ? "checked" : ""}>最初の鬼を希望する</label>`}
      <div class="tag-index">
        ${row('data-mode="public"', "online", "みんなと対戦", "公開・2〜6人")}
        ${row('data-mode="private"', "lock", "友達と対戦", "合言葉で集合")}
        ${row('data-mode="solo"', "person", "ひとりで練習", hunt ? "ハヤトさんと1対1" : "")}
      </div>
      <details class="tag-help">
        <summary>遊び方と操作</summary>
        ${hunt ? huntHelp : `
        <p>試合は2分。最初の15秒はみんなで生き物の札を集めよう。鬼ごっこが始まってからも札は拾えます。鳥なら空中制御、クモなら糸の力が伸びます。</p>
        <p>最初の鬼は希望者を優先。希望者が多ければその中から、足りなければほかの人から抽選で選びます。ひとりで練習するときは自分で決められます。</p>
        <div data-about="normal">
          <p>公開の部屋では、参加者が2〜4人なら鬼は1人、5〜6人なら2人です。同点なら札を多く集めた人が上位で、枚数も同じなら同順位です。</p>
          <dl class="tag-pairs">
            <div><dt>逃げた時間</dt><dd>1秒${POINTS.second}点</dd></div>
            <div><dt>捕まえる</dt><dd>1回${POINTS.catch}点</dd></div>
            <div><dt>札を集める</dt><dd>1枚${POINTS.card}点</dd></div>
            <div><dt>初めての種類</dt><dd>さらに${POINTS.species}点</dd></div>
            <div><dt>最初の鬼</dt><dd>${POINTS.initial}点</dd></div>
          </dl>
        </div>
        <p data-about="grow">公開の部屋では鬼は1人から。捕まったら、ほかの鬼と協力して残りの人を追いかけよう。逃げ切った人が複数いれば同時優勝です。</p>
        <p>タッチした人とされた人は3秒間、次のタッチをお休み。残り60秒で特別な札が1枚現れ、最初に拾った人の能力が大きく伸びます。</p>
        <p>札の位置は試合用です。集めた記録は試合後に見返せますが、野帳には残りません。</p>`}
        ${touch ? `<p>向いた方に自動で走ります。画面をなぞって方向を変えよう。「ダッシュ」を押したまま指を動かしても曲がれます。</p>
          <p>建物を向いて「糸」が緑になったら、タップして屋上へ。途中で「離す」をタップすると、その勢いで飛べます。</p>`
          : `<p>建物を向き、「糸」が緑になったら押し続けてみよう。屋上の縁に引き寄せられ、離すとその勢いで飛べます。</p>`}
        <p>「跳ぶ」を押し続けると、空中で滑空します。すぐに地面へ戻りたいときは「急降下」。ダッシュや糸を休むと持久力が戻ります。</p>
        <p>姿を隠すなら「隠密」、${hunt ? "追加点を狙える札" : "相手の気配"}を探るなら「察知」。洞察力が伸びると遠くの札も見えます。</p>
        ${touch ? "" : `<p>移動は WASD、退出は Esc です。画面をクリックするとマウスが画面内に固定され、動かすと視点が変わります。</p>
          <p>マウスの左ボタンを長押しで糸、右ボタンを長押しでダッシュ。最初のクリックから使えます。</p>
          <dl class="tag-pairs">${skills.map(([, , name, key]) => `<div><dt>${name}</dt><dd>${key}</dd></div>`).join("")}</dl>`}
      </details>`, focus || (hunt ? "[data-mode=public]" : "[data-rule]:checked"), hunt ? {title:ruleName("hunt")} : null);
    function selectRule(value) {
      rule = value;
      for (const el of page.querySelectorAll("[data-about]")) el.hidden = el.dataset.about !== rule;
      put(page.querySelector("[data-mode=solo] small"), rule === "grow" ? "4人戦" : "1対1");
    }
    if (!hunt) {
      selectRule(rule);
      for (const b of page.querySelectorAll("[data-rule]")) b.onchange = () => selectRule(b.value);
      page.querySelector("#tag-want").onchange = e => { want = e.target.checked; };
    }
    for (const b of page.querySelectorAll("[data-mode]")) {
      b.onclick = () => {
        const options = hunt ? { rule:"hunt", count:0, want:false } : { rule, count:0, want };
        if (b.dataset.mode === "private") friends(options);
        else join(b.dataset.mode, "", options);
      };
    }
  }

  function friends(options) {
    const hunt = options.rule === "hunt";
    const backToMenu = () => menu("", "[data-mode=private]", hunt);
    showPage("friends", `
      <form>
        <label for="tag-pass">${icon("lock")} 友達との合言葉</label>
        <p id="tag-help">同じ合言葉で集まろう。4〜20文字で、ほかで使うパスワードは避けてください。</p>
        <input id="tag-pass" type="password" autocomplete="off" maxlength="128" aria-describedby="tag-help tag-error" required>
        <p id="tag-error" class="tag-error" role="alert" hidden></p>
        ${hunt ? "" : `<label for="tag-oni-count" class="tag-setting">${ruleName(rule)}の最初の鬼
          <select id="tag-oni-count" aria-describedby="tag-policy">
            <option value="0">自動（${rule === "grow" ? "1人" : "5人以上で2人"}）</option>
            <option value="1">1人</option>
            <option value="2">2人（3人以上で開始）</option>
          </select>
        </label>
        <p id="tag-policy">ルールと鬼の人数は、最初に入った人の設定にそろいます。</p>`}
        <button type="submit" class="tag-join">友達の部屋に入る</button>
      </form>`, "#tag-pass", {title:"友達と対戦", label:"受付", back:backToMenu});
    const field = page.querySelector("#tag-pass"), error = page.querySelector(".tag-error");
    const setting = page.querySelector("#tag-oni-count");
    if (setting) {
      setting.value = String(chosenCount);
      setting.onchange = () => { chosenCount = Number(setting.value); };
    }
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
      join("private", pass, { ...options, count:Number(setting?.value || 0) });
    };
  }

  function lobby({ names, wait, privateRoom, rule:activeRule, count, oniCount, minPlayers, host, wants = [] }) {
    const hunt = activeRule === "hunt";
    if (hunt) wants = [];
    if (panel.dataset.view !== "lobby" || panel.hidden || panel.classList.contains("closing")) {
      showPage("lobby", `
        <div class="tag-wait">${icon(privateRoom ? "lock" : "online")}
          <span>${privateRoom ? "友達の部屋" : "公開の部屋"}</span><strong></strong></div>
        <div class="tag-room-rule"></div>
        <p class="tag-state" role="status"></p>
        <ul class="tag-members"></ul>
        <p>${hunt ? "札に近づいて鳥・昆虫・植物をそろえよう。" : "最初の15秒で生き物の記録を集めよう。"}${touch
          ? "画面をなぞって進む方向を変えます。糸はタップで掛け、もう一度タップすると離せます。ダッシュは長押しです。"
          : "建物の方を向いて「糸」を押し続けると屋上に引き寄せられます。"}</p>
        ${row("data-quit", "back", "部屋を出る", "散歩へ戻る")}`, "[data-quit]", hunt ? {title:ruleName(activeRule)} : null);
      page.querySelector("[data-quit]").onclick = leave;
    }
    put(page.querySelector(".tag-wait strong"), `${names.length} / 6人`);
    const source = privateRoom && !host ? "（部屋の設定）" : count ? "" : "（自動）";
    line(page.querySelector(".tag-room-rule"), hunt ? "2分間で集めよう。お題に合う札はさらに4点！" : names.length
      ? `${ruleName(activeRule)}　最初の鬼は${oniCount}人${source}` : "");
    put(page.querySelector(".tag-state"), !names.length ? "接続しています…"
      : wait == null ? `あと${minPlayers - names.length}人で始まります` : `あと${Math.max(0, Math.ceil(wait))}秒で出発`);
    const members = page.querySelector(".tag-members");
    if (members.children.length !== names.length || names.some((name, i) => {
      const li = members.children[i];
      return name !== li.querySelector("bdi").textContent || !!wants[i] !== li.classList.contains("wants");
    })) {
      members.innerHTML = names.map((name, i) =>
        `<li class="${wants[i] ? "wants" : ""}">${icon("person")}<bdi>${escape(name)}</bdi>${wants[i] ? "<small>鬼希望</small>" : ""}</li>`).join("");
    }
  }

  function play() {
    closeSheet(panel);
    lastOni = null;
    lastSize = 0;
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
    const names = s.oniNames;
    if (chase && s.oniId !== lastOni) {
      put(stamp, lastOni == null ? "開始" : s.rule === "grow" ? (names.length > lastSize ? "増加" : "変更") : "交代");
      lastOni = s.oniId;
      lastSize = names.length;
    }
    put(headline, chase ? label + "！" : "");
    let message = s.phase === "gather" ? "記録に近づいて集めよう"
      : touch ? "自動で走ります。なぞって方向転換" : "画面をクリックして視点を操作";
    const list = chase && (!s.it || names.length > 1);
    if (chase) message = list ? "鬼は " : "相手を追ってタッチ！";
    put(tip, message);
    const full = list ? names.join("、") : "";
    if (oniName.title !== full) {
      oniName.replaceChildren(...nameParts(list ? names : [], full));
      oniName.title = full;
      oniName.setAttribute("aria-label", full);
    }
  }
  function showHunt(s) {
    const { score, topics: names } = s.hunt;
    put(role, `${score.points}点`);
    put(goal, s.phase === "prep" ? "準備" : `${score.sets}組`);
    put(count, String(score.n));
    for (const [i, topic] of slots.entries()) {
      const points = score.slots[i];
      put(topic, names[i] || "—");
      put(topic.nextElementSibling, points ? `${points}点` : "空き");
      topic.parentElement.classList.toggle("filled", points > 0);
    }
  }
  function update(s) {
    if (hud.hidden) return;
    const hunt = s.rule === "hunt";
    if (hud.dataset.rule !== s.rule) {
      hud.dataset.rule = s.rule;
      topics.hidden = !hunt;
      role.classList.remove("it");
      const label = (hunt ? "追加点を狙える札を探す" : "相手の気配を探る") + (touch ? "" : "（R）");
      keys.sense.title = label;
      keys.sense.setAttribute("aria-label", label);
    }
    if (hunt) showHunt(s);
    else {
      showRole(s);
      const growing = s.rule === "grow";
      put(goal, s.phase === "prep" || (growing && s.phase === "gather")
        ? ruleName(s.rule) : growing ? `逃走${s.remaining}人` : `${s.points}点`);
      put(count, String(s.count));
    }
    put(clock, time(Math.max(0, Math.ceil(s.seconds))));
    const fuel = Math.round(100 * Math.max(0, Math.min(1, s.energy / s.maxEnergy)));
    meter.setAttribute("aria-valuenow", String(fuel));
    meter.firstChild.style.transform = `scaleX(${fuel / 100})`;
    meter.classList.toggle("low", fuel < 22 || s.exhausted);
    put(stamina.firstElementChild, s.exhausted ? "回復中" : "持久力");
    put(speed, `${Math.round(s.speed)} m/s`);
    line(radar, s.radar);
    line(special, s.special ? "特別な札　" + s.special : "");
    line(notice, hunt && s.phase==="prep"
      ? (touch ? "自動で走ります。なぞって方向転換" : "Wで前進。画面をクリックして視点を操作")
      : s.notice);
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
    const { rows, reason, rule:played, stats = [], finds = [] } = data;
    const hunt = played === "hunt";
    const journal = hunt && reason === "time" ? data : null;
    const grow = played === "grow", stopped = reason === "alone" || reason === "disband";
    const winners = rows.filter(r => r.winner).map(r => r.name);
    const headline = stopped ? "参加者の退出で終了。勝敗なし" :
      `${escape(winners.join("、"))}　${winners.length > 1 ? "同時優勝" : "優勝！"}`;
    const noCards = rows.some(r => r.me && r.n === 0);
    showPage("result", `
      <div class="tag-wait" tabindex="-1">${icon("medal")}<b>${headline}</b></div>
      ${grow && !stopped ? `<p class="tag-outcome">${reason === "caught" ? "全員が鬼になりました。" : "逃げ切った人が優勝です。"}得点は個人の活躍を表します。</p>` : ""}
      <table>
        <thead><tr><th>${hunt ? "順位・名前" : ruleName(played)}</th><th>${hunt ? "完成" : "逃げた時間"}</th><th>札</th><th>得点</th></tr></thead>
        <tbody>${rows.map(r => `<tr class="${r.me ? "tag-me" : ""}">
          <th scope="row">${grow || stopped ? "" : escape(r.rank)+"位　"}<bdi>${escape(r.name)}</bdi>${r.me ? "<span>（自分）</span>" : ""}
            ${r.initial ? "<small>最初の鬼</small>" : grow ? `<small>${r.it ? "鬼" : "逃走"}</small>` : ""}</th>
          <td>${hunt ? escape(r.sets)+"組" : (Math.floor(r.ms / 100) / 10).toFixed(1)+"秒"}</td><td>${escape(r.n)}枚</td><td><b>${escape(r.points)}点</b></td></tr>`).join("")}</tbody>
      </table>
      ${hunt ? "" : `<details class="tag-help"><summary>得点の内訳</summary>
        ${rows.map(breakdown).join("")}
      </details>`}
      ${noCards ? "<p>次は生き物の札に近づいて、能力を伸ばしてみよう。</p>"
        : stats.length ? `<details class="tag-help"><summary>今回伸びた能力</summary>
        <dl class="tag-pairs">${stats.map(s => `<div><dt>${escape(s.label)}</dt><dd>${escape(s.value)}</dd></div>`).join("")}</dl></details>` : ""}
      ${journal && finds.length ? `<p role="status">${journal.selected() ? escape(journal.selected())+"を野帳に登録しました。"
        : finds.some(f => journal.eligible(f)) ? "写真を見比べて、野帳に登録する1種を選べます。" : "今回は野帳に新しく登録できる生き物がいません。"}</p>` : ""}
      ${finds.length ? row("data-finds", "book", "集めた生き物を見る", finds.length+"種類") : ""}
      ${row("data-back", "shuffle", "もう一度遊ぶ", "部屋を選ぶ")}
      ${row("data-quit", "walk", "散歩に戻る", "")}`, returning ? "[data-finds]" : ".tag-wait", hunt ? {title:ruleName(played)} : null);
    if (finds.length) page.querySelector("[data-finds]").onclick = () => {
      const top = page.scrollTop;
      const expanded = [...page.querySelectorAll("details")].map(el => el.open);
      openFieldnotes(finds, { showPage, page, groupName, observationLink, escape, journal, toResult: () => {
        result(data, true);
        page.querySelectorAll("details").forEach((el,i) => { el.open = expanded[i]; });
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
    const field = page.querySelector("#tag-pass");
    if (field) field.value = "";
    closeSheet(panel, () => page.replaceChildren());
  }
  return { menu, lobby, play, update, placeMeter, result, goBack, close };
}
