// はじめて遊ぶ人向けの操作の練習（チュートリアル）。
// 1つずつ操作を案内し、実際にやってみたら次へ進む。「次へ」でも進められ、「とばす」でいつでもやめられる。
// 一度見終わるか、とばしたら、次からは出さない（スタート画面の「もう一度」で、また見られる）。
const DONE_KEY = "tutorialDone";

// api: { touch, pos() → [x, z], yaw(), sneaking(), detailOpen(), ctrlPicks()（Ctrl+クリックで詳細を開いた回数）, running(),
//        calls()（相棒を呼んだ回数）, riding(), questOpen(), activeQuests(), tourMenuOpen(), homes()（はじめの場所に戻った回数） }
export function createTutorial(api) {
  const T = api.touch;
  const steps = [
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
      title: "相棒を呼ぼう",
      text: T ? "左下の相棒のボタンを、すばやく2回押す（ダブルタップ）と、相棒の動物が走ってきます。一覧を開いて、ほかの動物をダブルタップすると、その動物を相棒にして呼べます。"
        : "Q キーで、相棒の動物を呼べます。画面下の動物の一覧をダブルクリックすると、その動物を相棒にして呼べます（1〜6 キーで選ぶこともできます）。",
      target: "#pick-toggle",
      start: () => ({ n: api.calls() }),
      done: (s) => api.calls() > s.n,
    },
    {
      title: "相棒に乗ろう",
      text: T ? "相棒が来たら、動物をタップするか、下に出る緑の案内（「〇〇に乗る」）をタップすると乗れます。" : "相棒のそばで E キーを押すか、Ctrl を押しながら動物をクリックすると乗れます。",
      target: "#hint, #t-ride",
      done: () => api.riding(),
    },
    {
      title: "降りよう",
      text: T ? "乗っている間は、下の緑の案内（「〇〇から降りる」）か、右下のボタンで降ります。ワシに乗ると空を飛べます。" : "もう一度 E キーを押すと降ります。ワシに乗ると空を飛べます（Space で上昇、C で下降）。",
      target: "#hint, #t-ride",
      done: () => !api.riding(),
    },
    {
      title: "忍び足",
      text: T ? "画面を長押ししている間、忍び足でゆっくり進みます。生き物に近づくときに。" : "右クリックを押している間、忍び足でゆっくり進みます。生き物に近づくときに。",
      done: () => api.sneaking(),
    },
    {
      core: true,
      title: "生き物を見てみよう",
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
      title: "クエスト: 人に話しかけよう",
      text: T ? "頭に「！」が出ている人は、生き物探しを頼みたい人です。ミニマップの「！」を目指して歩き、その人をタップするか、緑の案内をタップして話しかけます。"
        : "頭に「！」が出ている人は、生き物探しを頼みたい人です。ミニマップの「！」を目指して歩き、そばで E キーを押して話しかけます。",
      target: "#hint",
      done: () => api.questOpen(),
    },
    {
      core: true,
      title: "クエストを引き受けよう",
      text: "頼まれた生き物の写真と、記録された場所・時期のヒントが出ます。「引き受ける」を押しましょう（同時に5つまで受けられます）。",
      target: "#quest .q-buttons button.primary",
      done: () => api.activeQuests() > 0,
    },
    {
      core: true,
      title: "クエストの流れ",
      text: T ? "ヒントの場所で、その生き物の目印を見つけて、近くでタップして「見た」にします。見たら、頼んだ人のところへ戻って報告すると、野帳（左上）に書きこまれ、バッジが上がります。グループの人には、見つけた場所を知らせて手伝ってもらえます。"
        : "ヒントの場所で、その生き物の目印を見つけて、近くで F キー（または Ctrl+クリック）で「見た」にします。見たら、頼んだ人のところへ戻って報告すると、野帳（K キー）に書きこまれ、バッジが上がります。グループの人には、見つけた場所を知らせて手伝ってもらえます。",
    },
    {
      title: "遊覧飛行の行き先を選ぼう",
      text: T ? "右下の「…」の中の飛行機のボタンを押すと、遊覧飛行の行き先を選べます。ワシに乗っていなくても、相棒をワシにして飛び立ちます。" : "T キーで、遊覧飛行の行き先を選べます。ワシに乗っていなくても、相棒をワシにして飛び立ちます。",
      target: "#t-more, #t-tour",
      done: () => api.tourMenuOpen(),
    },
    {
      title: "迷ったら戻ろう",
      text: T ? "どこにいるかわからなくなったら、右下の「…」の中の「戻る」で、白樺並木の前（はじめの場所）に戻れます。試してみましょう。"
        : "どこにいるかわからなくなったら、L キーか左下の「戻る」で、白樺並木の前（はじめの場所）に戻れます。試してみましょう。",
      target: "#t-more, #t-home",
      start: () => ({ n: api.homes() }),
      done: (s) => api.homes() > s.n,
    },
    {
      core: true,
      title: "準備できました",
      text: T ? "ほかの操作は、右上の一時停止ボタン（丸に縦線2本）から「操作の一覧」で見られます。チュートリアルは、スタート画面からもう一度見られます。"
        : "ほかの操作は H キーで見られます。チュートリアルは、スタート画面からもう一度見られます。",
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
    if (s.last && list !== steps) $(".tu-text").textContent += " 乗る・飛ぶなどの操作は、スタート画面の「操作の練習をぜんぶ見る」で練習できます。";
    $(".tu-next").textContent = s.last ? "はじめる" : s.done ? "とばして次へ" : "OK";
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
    if (!api.progressPreview?.()) try { localStorage.setItem(DONE_KEY, "1"); } catch {}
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
    start(full = false) {
      list = full ? steps : steps.filter((s) => s.core);
      el.hidden = false;
      show(0);
      clearInterval(timer);
      timer = setInterval(check, 200);
    },
  };
}
