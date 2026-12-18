import { motionPreference } from "../ui/motion.js";
import { icon } from "../ui/icons.js";
import { photoSource } from "../exploration/elements.js";
import { playShiori } from "../audio/sounds.js";
import { showWalkPhoto, warmPhoto } from "../walk/walk-photos.js";
import { openPhotoZoom } from "../observations/photo-zoom.js";
import { birchAlbum, birds, chapters, features, hobby, stages } from "../observations/stories/birch.js";

const choices = {kite:"トビ", hawk:"ハイタカ", buzzard:"ノスリ", hobby};
const firstLine = "白い幹の向こうに、鳥が一羽。";
const sequence = Object.keys(stages);
const response = {
  "翼の先":"わたし、翼を広げたときの幅ばかり見てた。先っぽまで、指でなぞってみようか。",
  "尾の形":"じゃあ、尾の先までたどってみよう。止まっているときと飛ぶときで、どう見えるかな。",
  "胸の模様":"あの日は空がまぶしくて、色までは思い出せないな。写真を大きくして見ようか。",
};

export function birchLabel({notebook, preview}) {
  const step = notebook.state.step;
  return preview ? "試し読み" : step === "spread" ? "二日分を読み返す" :
    step === "opening" ? "先輩の野帳" : "つづき・" + chapters[stages[step]];
}

// 見本の鳥は学内の写真がない。二つの輪郭を並べた野帳のスケッチだけに使う。
const sketches = `<details class="birch-sketch"><summary>似た翼のスケッチを見る</summary>
  <svg viewBox="0 0 320 86" role="img" aria-label="下から見た翼の輪郭。左はチゴハヤブサ、右はハリオアマツバメ">
    <path d="M80 8 Q75 9 74 21 Q38 17 5 49 Q40 35 53 38 L73 42 L75 54 L71 74 Q80 77 89 74 L85 54 L87 42 L107 38 Q120 35 155 49 Q122 17 86 21 Q85 9 80 8"/>
    <path d="M240 10 Q234 11 233 22 C200 22 177 47 165 69 Q198 39 231 43 L235 56 L234 68 L246 68 L245 56 L249 43 Q282 39 315 69 C303 47 280 22 247 22 Q246 11 240 10"/>
    <path fill="var(--paper)" d="M235 21 Q240 14 245 21 L240 27Z M232 47 L240 53 L248 47 L245 56 L240 60 L235 56Z"/>
  </svg><div><b>チゴハヤブサ</b><b>ハリオアマツバメ</b></div>
  <p>ハリオアマツバメも学内で見た人がいるんだって。手元に学内の写真がないから、形を描いてみたよ。</p>
</details>`;

// 元の大きさで全体を見せる。写真の読み込みや拡大は答えを選ぶ操作と分ける。
function attachPhoto(button, o, refresh) {
  const img = button.querySelector("img"), status = button.querySelector("span");
  function load() {
    img.hidden = true;
    button.disabled = true;
    refresh();
    status.textContent = "読み込み中…";
    showWalkPhoto(img,o.photo);
  }
  img.onload = () => {
    img.hidden = button.disabled = false;
    refresh();
    status.textContent = "拡大";
    button.setAttribute("aria-label", o.name + "の写真を拡大");
  };
  img.onerror = () => {
    if (img.getAttribute("src") !== o.photo) { img.src = o.photo; return; }
    img.hidden = true;
    button.disabled = false;
    refresh();
    status.textContent = "写真を読み直す";
    button.setAttribute("aria-label", o.name + "の写真を読み直す");
  };
  button.onclick = () => img.hidden ? load() : openPhotoZoom(img,o.name);
  load();
}

export function openBirchStory({api, el, paint, esc, wire, dayKey, story, lookUp}) {
  api.lookUp?.prepare?.();
  const {notebook,preview} = story;
  const album = birchAlbum(story.records(),notebook.state.photos);
  const available = Object.keys(choices).filter(key => album[key]);
  const pair = (a,b) => [...new Set([a,b,...available].filter(k => album[k]))].slice(0,2);
  let replay = false, editing = false;
  const line = s => `<p class="sh-line">${esc(s)}</p>`;
  const note = s => `<p class="birch-note">${esc(s)}</p>`;
  const hint = (s,...keys) => keys.every(k => album[k]?.original)
    ? `<p class="birch-note" data-needs="${keys.join(" ")}" hidden>${esc(s)}</p>` : "";
  function photos(...keys) {
    const visible = keys.filter(k => album[k]);
    if (!visible.length) return note("今は写真を開けないみたい。わたしの野帳で続きを読もうか");
    return `<div class="birch-album">${visible.map(key => {
      const o = album[key].record;
      return `<figure><button type="button" class="birch-photo" data-photo="${key}">
        <img alt="${esc(o.name)}" hidden><span></span></button>
        <figcaption><b>${esc(o.name)}</b> <time>${esc(o.date)}</time>
        <small translate="no">${photoSource(o)}</small></figcaption></figure>`;
    }).join("")}</div>` + (visible.some(k => !album[k].original) ? note("前の写真に代えて、同じ種類の別の記録を開いています。") : "");
  }
  const oldPage = name => `<section class="birch-leaf"><h4>入学した日</h4><p>${firstLine}</p>
    ${name ? `<small>たぶん、この子</small><b>${esc(name)}</b>` : `<b>名前　<span aria-label="空欄"></span></b>`}</section>`;
  function render(step) {
    const state = notebook.state;
    const chapter = stages[step];
    const primary = (label, pick) => `<button type="button" class="birch-next" data-pick="${esc(pick ?? "")}">${esc(label)}</button>`;
    const row = (s, label, action = "pick", symbol = "bird") =>
      `<button type="button" class="sh-row sn-row" data-${action}="${esc(s)}">${icon(symbol)}<span>${esc(s)}</span><small>${esc(label)}</small></button>`;
    let html = "", advance = "", title = chapters[chapter];
    if (step === "opening") {
      html = oldPage() + line("入学式の帰りに、ここで書いたの。鳥の名前、今も空欄のままなんだ。") +
        line("あのとき、白い幹の向こうをすうっと横切ったんだ。小鳥じゃなかったと思う。きみも一緒に探してくれる？");
      advance = primary("学内の写真を広げる");
      for (const k of pair("kite","hawk")) warmPhoto(album[k].record.photo);
    } else if (step === "first") {
      const keys = pair("kite","hawk");
      html = line(keys.length ? "並木で足を止めたら、どの鳥をもう少し見てみたい？" : "鳥の名前は空けておいて、覚えている形からたどろうか。") +
        photos(...keys);
      if (!replay && keys.length) {
        html += keys.map(k => row(choices[k],"気になる")).join("");
        advance = '<button type="button" class="birch-next" data-pick="" data-skip-photo hidden>写真を待たずに話を聞く</button>';
      } else advance = primary(replay && state.first ? state.first + "を選んだ" : "形を思い出す");
    } else if (step === "look") {
      const selected = available.find(k => choices[k] === state.first);
      const keys = pair(selected,"buzzard");
      html = line((state.first ? state.first + "が気になったんだね。" : "") +
        (keys.length === 2 ? "二枚を見比べてみよう。最初にどこに目がいく？" : "次に鳥を見たら、どこに注目したい？")) +
        photos(...keys);
      if (!replay) html += features.map(f => row(f,"ここを見る","pick","search")).join("");
      else advance = primary("前に選んだのは「" + state.feature + "」");
    } else if (step === "yuzu") {
      title = "ユズさんの一枚";
      html = line(state.feature + "かあ。" + response[state.feature]) +
        line("ユズさんね、ダイズとの散歩で、足元だけじゃなくて木のてっぺんも見るようになったんだって。") +
        photos("hawk") + hint("枝の先から、尾がすっと出ているね。","hawk");
      advance = primary("シオンさんの写真へ");
    } else if (step === "shion") {
      title = "シオンさんの二枚";
      const both = album.kite && album.far;
      if (!both) title = "シオンさんの一枚";
      html = line(both ? "シオンさんが選んだのは、どっちもトビ。同じ種類でも、こんなに違って見えるんだね。" :
        "シオンさんはいつも同じ場所で写真を撮るんだって。わたしも、あの木の下からもう一度見てみたいな。") +
        photos("kite","far") + hint("遠くの一羽でも、翼の先が指みたいに分かれて見えるかな。","kite","far");
      advance = primary("ソラさんの写真へ");
    } else if (step === "sora") {
      title = album.turn && album.buzzard ? "ソラさんの二枚" : "ソラさんの一枚";
      html = line("ソラさんに、鳥を見失ったら、最後に見えた枝に目を戻してみてって言われたの。") +
        photos("turn","buzzard") + line("……あ、思い出した。あの日、枝のすき間から見えた翼は、もっと細くて、先がとがってた。");
      advance = primary("細い翼の鳥を探す");
      if (album.hobby) warmPhoto(album.hobby.record.photo);
    } else if (step === "memory") {
      const other = album.buzzard ? "buzzard" : "kite";
      html = line("わたしがいちばん近いと思うのは、チゴハヤブサ。きみが気にしてた「" + state.feature + "」も、もう一度見てみよう。") +
        photos("hobby",other) + hint("写真の左上を拡大してみて。空を切るような翼、わかるかな。","hobby") +
        line("成鳥なら、おなかの縦じまや、脚の付け根の赤茶色も目印になるよ。あの日のわたしには、そこまで見えなかったな。") + sketches;
      advance = primary("入学した日のページへ");
    } else if (step === "pencil") {
      html = oldPage(editing ? state.candidate : null) + line("あの日の写真は残ってないから、「たぶん、この子」って鉛筆で書こう。きみなら、どの名前を残す？");
      if (replay) advance = primary("たぶん、" + state.candidate);
      else html += birds.map(n => row(n,editing && state.candidate === n ? "今の候補" : n === hobby ? "先輩の候補" : "この鳥にする")).join("");
    } else if (step === "sky") {
      title = "物語のなかの夏の並木";
      html = line("……あっ、あの枝の向こう。きみにも見える？") +
        (motionPreference.matches ? "" : '<button type="button" data-again>もう一度見上げる</button>');
      advance = primary("学内の写真で確かめる");
    } else if (step === "today") {
      html = line("あの細い翼！　写真のチゴハヤブサにそっくりだったね。今日は、ふたりで見た鳥の名前を書こう。") +
        photos("hobby") + note("並木での出会いは物語の一場面です。学内の写真の日付は、実際の観察日です。");
      advance = primary(replay ? "二日分のページへ" : "今日の名前を書き込む");
    } else {
      title = "白い幹の向こうに";
      const [year,month,day] = state.day.split("-").map(Number);
      html = `<div class="birch-spread">${oldPage(state.candidate)}
        <section class="birch-leaf"><h4>${year}年${month}月${day}日</h4><p>今日は、ふたりでちゃんと見たね。</p>
        <small>並木で見た鳥</small><b>${state.today}</b></section></div>` +
        line("あの日のわたしに教えてあげたいな。この空欄のおかげで、一緒に空を見上げる友だちができたよって。") +
        note("物語の記念のページです。野帳の登録数や、実際に観察した記録には加わりません。");
      if (available.length && !preview) {
        html += `<details class="birch-list"><summary>${icon("walk")}見に行くリストに残す</summary>` +
          available.map(k => row(choices[k],api.onGoList(choices[k]) ? "登録済み" : "追加","wish","walk")).join("") + "</details>";
      }
      html += row("あの日の候補を選び直す","","edit","book") + row("最初から読み返す","","read","play");
      advance = '<button type="button" class="birch-next sh-back">ほかの話を聞く</button>';
    }
    const sky = step === "sky";
    paint(`<article class="birch-story" data-step="${step}">
      <header tabindex="-1"><h3>${title}</h3><small>${preview ? "試し読み　" : replay ? "読み返し　" : ""}${chapter+1} / 5</small></header>
      ${notebook.failed ? note("保存できませんでした。今の散歩では続けられます。") : ""}
      ${html}
      <footer>${advance}<button type="button" class="sh-bye">${step === "spread" ? "またね" : "また今度"}</button></footer>
    </article>`);
    const root = el.querySelector(".birch-story");
    const on = (attr, fn) => root.querySelectorAll("[data-" + attr + "]").forEach(b => {
      b.onclick = () => { if (root.isConnected) fn(b.dataset[attr],b); };
    });
    wire();
    const frames = [...root.querySelectorAll("[data-photo]")];
    function refresh() {
      const ready = frames.filter(b => !b.querySelector("img").hidden).map(b => b.dataset.photo);
      for (const h of root.querySelectorAll("[data-needs]")) {
        h.hidden = !h.dataset.needs.split(" ").every(k => ready.includes(k));
      }
      const skip = root.querySelector("[data-skip-photo]");
      if (skip) skip.hidden = ready.length > 0 || frames.some(b => b.disabled);
    }
    for (const b of frames) attachPhoto(b,album[b.dataset.photo].record,refresh);
    on("pick", value => {
      if (editing) {
        notebook.changeCandidate(value);
        editing = false;
        render("spread");
      } else if (replay) {
        const next = sequence[sequence.indexOf(step) + 1];
        if (next === "spread") replay = false;
        render(next);
      } else {
        notebook.advance(step, album, value || null, dayKey());
        render(notebook.state.step);
      }
    });
    on("read", () => { replay = true; render("opening"); });
    on("again", () => render("sky"));
    on("edit", () => { editing = true; render("pencil"); });
    for (const section of root.querySelectorAll("details")) {
      section.ontoggle = () => {
        if (section.open) section.scrollIntoView({block:"nearest"});
      };
    }
    on("wish", (name,b) => {
      const label = b.querySelector("small");
      label.setAttribute("aria-live","polite");
      label.textContent = api.addGo(name) ? "登録済み" : "保存できませんでした";
    });
    if (sky) lookUp();
    root.querySelector("header").focus({preventScroll:true});
    playShiori(step === "spread" ? "found" : "page");
  }
  render(notebook.state.step);
}
