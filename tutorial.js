// はじめて遊ぶ人向けの操作の練習（チュートリアル）。
// シオリさんの案内で1つずつ操作を練習し、最後にシオリさんに話しかけて終わる。実際にやってみたら次へ進む。「次へ」でも進められ、「とばす」でいつでもやめられる。
// 一度見終わるか、とばしたら、次からは出さない（スタート画面の「もう一度」で、また見られる）。
const DONE_KEY = "tutorialDone";

// api: { touch, pos() → [x, z], yaw(), sneaking(), detailOpen(), ctrlPicks()（Ctrl+クリックで詳細を開いた回数）, running(),
//        calls()（相棒を呼んだ回数）, riding(), autoMove(), shioriTalks()（シオリさんに話しかけた回数）, nearest() }
export function createTutorial(api) {
  const T = api.touch;
  const steps = [
    {
      core: true,
      title: "シオリさんより",
      text: "ようこそ。案内役のシオリです。まずは歩き方と見回し方を練習しよう。最後に、白樺並木の前にいるわたしに話しかけてね。",
      intro: true,
    },
    {
      core: true,
      title: "歩いてみよう",
      text: T ? "左下のスティックを倒すと歩きます。いちばん端まで倒すと走ります。" : "W A S D（または矢印キー）で歩きます。",
      target: "#stick",
      start: () => { const [x, z] = api.pos(); return { x, z }; },
      done: (s) => { const [x, z] = api.pos(); return Math.hypot(x - s.x, z - s.z) > 5; },
    },
    {
      core: true,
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
      buddy: true, title: "相棒を呼ぼう",
      text: T ? "左下の相棒のボタンを、すばやく2回押す（ダブルタップ）と、相棒の動物が走ってきます。一覧を開いて、ほかの動物を押すと、その動物を相棒にして呼べます。"
        : "Q キーで、相棒の動物を呼べます。画面下の動物の一覧をクリックすると、その動物を相棒にして呼べます（1〜6 キーで選ぶこともできます）。",
      target: "#pick-toggle",
      start: () => ({ n: api.calls() }),
      done: (s) => api.calls() > s.n,
    },
    {
      buddy: true, title: "相棒に乗ろう",
      text: T ? "相棒が来たら、動物をタップするか、下に出る緑の案内（「〇〇に乗る」）をタップすると乗れます。" : "相棒のそばで E キーを押すか、Ctrl を押しながら動物をクリックすると乗れます。",
      target: "#hint, #t-ride",
      done: () => api.riding(),
    },
    {
      buddy: true, title: "降りよう",
      text: T ? "乗っている間は、右下のボタンで降ります。ワシに乗ると空を飛べます。" : "もう一度 E キーを押すと降ります。ワシに乗ると空を飛べます（Space で上昇、C で下降）。",
      target: T ? "#t-ride" : "#hint, #t-ride",
      done: () => !api.riding(),
    },
    {
      title: "忍び足",
      text: T ? "画面を長押ししている間、忍び足でゆっくり進みます。生き物に近づくときに。" : "右クリックを押している間、忍び足でゆっくり進みます。生き物に近づくときに。",
      done: () => api.sneaking(),
    },
    {
      core: true,
      photo: true, title: "生き物を見てみよう",
      // 166: いちばん近い生き物の名前と距離を出して、最初の1種へ迷わず行けるようにする
      text: T ? "色の付いた玉と名札が、生き物の記録です。名札か、右下の ⓘ を押すと、写真と名前が出ます。これで「見た」になります。"
        : "色の付いた玉と名札が、生き物の記録です。F キーか Ctrl+クリックで、写真と名前が出ます。これで「見た」になります。",
      textMore: () => { const n = api.nearest?.(); return n ? `いちばん近いのは「${n.name}」（約${n.d} m）です。` : "近くに名札がなければ、少し歩いてみましょう。"; },
      target: "#t-info",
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
    ...(T ? [
      {
        title: "自動で歩く",
        text: "右下の ▶（光っているボタン）を押すと、向いている方へ歩き続けます。画面をなぞると曲がれます。",
        target: "#t-auto",
        done: () => api.autoMove() === 1,
      },
      {
        title: "自動で走る",
        text: "歩いている間に、同じボタンをもう一度押すと、走り続けます。",
        target: "#t-auto",
        done: () => api.autoMove() === 2,
      },
      {
        title: "止まる",
        text: "止まるときは、光っているボタン（四角）を押します。スティックを動かしても止まります。",
        target: "#t-stop:not([hidden])",
        done: () => api.autoMove() === 0,
      },
    ] : [{
      title: "走る",
      text: "Shift を押している間は走ります。2回すばやく押すと、走りっぱなしになります。",
      done: () => api.running(),
    }]),
    {
      core: true,
      id: "shiori",
      title: "シオリさんに話しかけよう",
      text: T ? "白樺並木の前（はじめの場所）に、緑のケープのシオリさんが立っています。足もとの矢印の方へ歩き、シオリさんをタップするか、下の緑の案内をタップして話しかけましょう。"
        : "白樺並木の前（はじめの場所）に、緑のケープのシオリさんが立っています。足もとの矢印の方へ歩き、そばで E キーを押して話しかけましょう。",
      target: "#hint",
      start: () => ({ n: api.shioriTalks() }),
      done: (s) => api.shioriTalks() > s.n,
      last: true,
    },
  ].filter((s) => !(T && s.pcOnly));
  // 179: はじめての人には、生き物を見るまでの短い練習だけを出す。全部はスタート画面から
  let list = steps;

  const el = document.createElement("div");
  el.id = "tutorial";
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "操作の練習");
  el.innerHTML = `<div class="tu-head"><span class="tu-count"></span><b class="tu-title"></b><button type="button" class="tu-fold" aria-label="たたむ・ひらく"></button></div>
    <p class="tu-done" hidden><span class="tu-done-mark"></span>できた！「OK」を押して次へ進もう</p>
    <p class="tu-text"></p>
    <div class="tu-buttons"><button type="button" class="tu-skip">とばす</button><button type="button" class="tu-next">次へ</button></div>
    <p class="tu-keys">${T ? "" : "<kbd>X</kbd> とばす　<kbd>Z</kbd> 次へ"}</p>`;
  document.body.append(el);
  const $ = (c) => el.querySelector(c);

  let i = -1, state = null, timer = 0, cleared = false;

  function show(n) {
    i = n; cleared = false;
    const s = list[i];
    state = s.start ? s.start() : {};
    $(".tu-count").textContent = `${i + 1} / ${list.length}`;
    $(".tu-title").textContent = s.title;
    $(".tu-text").textContent = s.text + (s.textMore ? ` ${s.textMore()}` : "");
    if (s.last && list !== steps && api.canRide?.() !== false) $(".tu-text").textContent += " 乗る・飛ぶなどの操作は、スタート画面の「操作の練習をぜんぶ見る」で練習できます。";
    $(".tu-next").textContent = s.intro ? "はじめる" : s.last ? "あとで話す" : s.done ? "とばして次へ" : "OK";
    $(".tu-skip").hidden = !!s.last;
    $(".tu-done").hidden = true;
    el.classList.remove("cleared");
    glow();
  }
  // 押すボタンを光らせる（できたら消す）。ボタンは作り直されることがあるので、毎回付け直す
  function glow() {
    for (const b of document.querySelectorAll(".tu-glow")) b.classList.remove("tu-glow");
    const s = list[i];
    if (i < 0 || !s?.target || !T) return;
    if (cleared) { document.querySelector("#tutorial .tu-next")?.classList.add("tu-glow"); return; }
    for (const sel of s.target.split(",")) {
      const b = document.querySelector(sel.trim());
      if (b && b.getClientRects().length > 0 && !b.closest("[hidden]")) { b.classList.add("tu-glow"); if (s.target.includes("#t-more") && sel.includes("#t-more")) continue; break; }
    }
    // 「…」の中のボタン: メニューが開いていれば中のボタン、閉じていれば「…」を光らせる
    if (s.target.includes("#t-more")) {
      const menuOpen = !document.getElementById("t-more-menu")?.hidden;
      document.getElementById("t-more")?.classList.toggle("tu-glow", !menuOpen);
      const inner = document.querySelector(s.target.split(",")[1].trim());
      inner?.classList.toggle("tu-glow", menuOpen);
    }
  }
  function finish() {
    clearInterval(timer); timer = 0;
    for (const b of document.querySelectorAll(".tu-glow")) b.classList.remove("tu-glow");
    el.hidden = true; i = -1;
    if (api.savePractice?.() !== false && !api.progressPreview?.()) try { localStorage.setItem(DONE_KEY, "1"); } catch {}
  }
  function next() {
    if (i < 0) return;
    if (i + 1 >= list.length) finish(); else show(i + 1);
  }
  // やってみたらチェックの印を付けて、少し置いてから次へ
  function check() {
    glow();
    placeFold();
    const s = list[i];
    if (s?.textMore && !cleared) { const tx = `${s.text} ${s.textMore()}`; if ($(".tu-text").textContent !== tx) $(".tu-text").textContent = tx; }
    if (!s || cleared || !s.done || !s.done(state)) return;
    if (s.last) { finish(); return; } // シオリさんの窓が開いているので、練習の窓はすぐ閉じる
    cleared = true;
    el.classList.add("cleared");
    $(".tu-done").hidden = false;
    $(".tu-next").textContent = i + 2 >= list.length ? "OK" : "OK（次へ）";
    setFold(false); // たたんでいても、できたことが見えるように開く
    glow();
  }

  // 窓をたたむ（タイトルだけの細い帯にする）。たたんでいても、やってみれば次へ進む
  function placeFold() {
    if (!el.classList.contains("folded")) { el.style.top = el.style.right = el.style.left = ""; return; }
    const anchor = [document.getElementById("t-pause"), document.getElementById("minimap")].find((a) => a && a.getClientRects().length > 0);
    if (!anchor) return;
    const r = anchor.getBoundingClientRect();
    el.style.top = `${r.bottom + 8}px`;
    el.style.right = `${innerWidth - r.right}px`;
    el.style.left = "auto";
  }
  const setFold = (on) => { el.classList.toggle("folded", on); $(".tu-fold").textContent = on ? "ひらく" : "たたむ"; placeFold(); };
  setFold(false);
  $(".tu-head").onclick = (e) => { e.stopPropagation(); setFold(!el.classList.contains("folded")); };
  $(".tu-next").onclick = next;
  $(".tu-skip").onclick = finish;
  // PC: マウスが固定されているとボタンを押せないので、キーでも進められるようにする
  addEventListener("keydown", (e) => {
    if (i < 0 || e.target.closest?.("input, textarea")) return;
    if (e.code === "KeyX") finish();
    else if (e.code === "KeyZ") next();
  });

  return {
    get seen() { try { return api.progressPreview?.() || localStorage.getItem(DONE_KEY) === "1"; } catch { return false; } },
    get running() { return i >= 0; },
    stop() { if (i >= 0) finish(); },
    get step() { return i >= 0 ? list[i]?.id || "" : ""; },
    start(full = false, afterIntro = false) {
      list = steps.filter(s => (full || s.core) && (!s.buddy || api.canRide?.() !== false) && !(afterIntro && s.intro));
      if (afterIntro) list = list.map(s => s.photo ? {
        ...s, title: "木と目が合った", done: () => api.sawPhoto(),
        text: T ? "矢印をたどり、近くの写真をタップしてみてね。" : "矢印をたどり、写真の近くで F キーを押してね。",
        textMore: () => api.photoHint(),
      } : s.last ? { ...s, title: "シオリさんのところへ", text: api.returnHint() } : s);
      if (afterIntro && api.sawPhoto()) list = list.filter(s => s.last);
      el.hidden = false;
      show(0);
      clearInterval(timer);
      timer = setInterval(check, 200);
    },
  };
}
