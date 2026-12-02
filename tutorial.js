// はじめて遊ぶ人向けの操作の練習（チュートリアル）。
// 1つずつ操作を案内し、実際にやってみたら次へ進む。「次へ」でも進められ、「とばす」でいつでもやめられる。
// 一度見終わるか、とばしたら、次からは出さない（スタート画面の「もう一度」で、また見られる）。
const DONE_KEY = "tutorialDone";

// api: { touch, pos() → [x, z], yaw(), sneaking(), detailOpen(), ctrlPicks()（Ctrl+クリックで詳細を開いた回数）, running() }
export function createTutorial(api) {
  const T = api.touch;
  const steps = [
    {
      title: "歩いてみよう",
      text: T ? "左下のスティックを倒すと歩きます。いちばん端まで倒すと走ります。" : "W A S D（または矢印キー）で歩きます。",
      start: () => { const [x, z] = api.pos(); return { x, z }; },
      done: (s) => { const [x, z] = api.pos(); return Math.hypot(x - s.x, z - s.z) > 5; },
    },
    {
      title: "見回してみよう",
      text: T ? "画面を指でなぞると、まわりを見回せます。" : "マウスを動かすと、まわりを見回せます。",
      start: () => ({ y: api.yaw(), turned: 0, last: api.yaw() }),
      done: (s) => {
        const y = api.yaw();
        let d = y - s.last; d = Math.atan2(Math.sin(d), Math.cos(d));
        s.turned += Math.abs(d); s.last = y;
        return s.turned > 1.2;
      },
    },
    {
      title: "忍び足",
      text: T ? "画面を長押ししている間、忍び足でゆっくり進みます。生き物に近づくときに。" : "右クリックを押している間、忍び足でゆっくり進みます。生き物に近づくときに。",
      done: () => api.sneaking(),
    },
    {
      title: "生き物を見てみよう",
      text: T ? "色の付いた玉が、生き物の記録です。右下の ⓘ を押すと、いちばん近い生き物の写真と名前が出ます。"
        : "色の付いた玉が、生き物の記録です。F キーで、いちばん近い生き物の写真と名前が出ます。",
      done: () => api.detailOpen(),
    },
    // PC だけ: Ctrl でマウスのカーソルを出し、目印をクリックして選ぶ
    {
      pcOnly: true,
      title: "マウスで目印を選ぶ",
      text: "Ctrl を押すと、マウスのカーソルが出ます。Ctrl を押したまま、見たい目印（色の付いた玉や写真）をクリックすると、その生き物の詳細が出ます。Ctrl を放して画面をクリックすると、歩く操作に戻ります。",
      start: () => ({ n: api.ctrlPicks() }),
      done: (s) => api.ctrlPicks() > s.n,
    },
    {
      title: T ? "自動で進む" : "走る",
      text: T ? "右下の ▶ を押すと、向いている方へ歩き続けます。もう一度で走り、もう一度で止まります。"
        : "Shift を押している間は走ります。2回すばやく押すと、走りっぱなしになります。",
      done: () => api.running(),
    },
    {
      title: "準備できました",
      text: T ? "頭に「！」の出ている人に話しかけると、生き物探しを頼まれます。ほかの操作は、右上の一時停止ボタン（丸に縦線2本）から「操作の一覧」で見られます。"
        : "頭に「！」の出ている人に話しかけると、生き物探しを頼まれます。ほかの操作は H キーで見られます。",
      last: true,
    },
  ].filter((s) => !(T && s.pcOnly));

  const el = document.createElement("div");
  el.id = "tutorial";
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "操作の練習");
  el.innerHTML = `<div class="tu-head"><span class="tu-count"></span><b class="tu-title"></b></div>
    <p class="tu-text"></p>
    <div class="tu-buttons"><button type="button" class="tu-skip">とばす</button><button type="button" class="tu-next">次へ</button></div>
    <p class="tu-keys">${T ? "" : "<kbd>X</kbd> とばす　<kbd>Z</kbd> 次へ"}</p>`;
  document.body.append(el);
  const $ = (c) => el.querySelector(c);

  let i = -1, state = null, timer = 0, cleared = false;

  function show(n) {
    i = n; cleared = false;
    const s = steps[i];
    state = s.start ? s.start() : {};
    $(".tu-count").textContent = `${i + 1} / ${steps.length}`;
    $(".tu-title").textContent = s.title;
    $(".tu-text").textContent = s.text;
    $(".tu-next").textContent = s.last ? "はじめる" : "次へ";
    $(".tu-skip").hidden = !!s.last;
    el.classList.remove("cleared");
  }
  function finish() {
    clearInterval(timer); timer = 0;
    el.hidden = true; i = -1;
    try { localStorage.setItem(DONE_KEY, "1"); } catch {}
  }
  function next() {
    if (i < 0) return;
    if (i + 1 >= steps.length) finish(); else show(i + 1);
  }
  // やってみたらチェックの印を付けて、少し置いてから次へ
  function check() {
    const s = steps[i];
    if (!s || cleared || !s.done || !s.done(state)) return;
    cleared = true;
    el.classList.add("cleared");
    setTimeout(() => { if (cleared && steps[i] === s) next(); }, 900);
  }

  $(".tu-next").onclick = next;
  $(".tu-skip").onclick = finish;
  // PC: マウスが固定されているとボタンを押せないので、キーでも進められるようにする
  addEventListener("keydown", (e) => {
    if (i < 0 || e.target.closest?.("input, textarea")) return;
    if (e.code === "KeyX") finish();
    else if (e.code === "KeyZ") next();
  });

  return {
    get seen() { try { return localStorage.getItem(DONE_KEY) === "1"; } catch { return false; } },
    get running() { return i >= 0; },
    start() {
      el.hidden = false;
      show(0);
      clearInterval(timer);
      timer = setInterval(check, 200);
    },
  };
}
