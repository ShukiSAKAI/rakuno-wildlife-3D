// シオリさんと見つけた写真を囲んで話す。お願いとは別に、好きな順で選べる。
import { icon } from "../ui/icons.js";
import { photoSource } from "../exploration/elements.js";
import { photoLicense, pictureCaption } from "../exploration/records.js";
import { getLanguage, placeName, speciesName, t } from "../locale/i18n.js";
import { XP, boostText } from "../observations/growth.js";
import { birchSpace, WALK_GOALS } from "./shiori-walk.js";

const topics = [
  ["first", "tree", "野帳の一枚目"],
  ["month", "clock", "その写真、いつのだろう"],
  ["central", "bird", "中央館で見上げたら"],
  ["pond", "leaf", "池から十歩"],
  ["wish", "map", "次の通学路で"],
  ["return", "talk", "おかえり、どうだった？"],
];
const reply = {
  face: "この前の木、今日はどんな顔に見えた？",
  line: "横じまかあ。わたしも帰りに、隣の木と見比べてみようかな。",
  shape: "次に見たときも、形が手がかりになりそうだね。",
  place: "写真の背景を覚えておくと、探す場所の見当がつくね。",
  unsure: "今はわからなくてもいいよ。わたしも一緒に探すからね。",
  same: "似てるところを見つけたんだね。同じ月に、また見てみよう。",
  different: "見え方が変わったのは、どこだろう。次に通るのが楽しみだね。",
  high: "次は枝の先から、幹の方まで目でたどってみよう。",
  low: "足もとにも目を向けてくれたんだね。",
  water: "池の近くが気になったんだね。次は水面の動きにも注目してみてね。",
  grass: "今度は道のどちら側に草が多いか、見てみよう。",
  found: "わたしにも教えてくれてありがとう。見つけた場所と日付も残しておくと、来年の手がかりになるよ。",
  missed: "見つからない日もあるよ。写真の月を見て、また通りかかったときに探してみよう。",
};
export function createShioriNotes({ api, paint, esc, close, wire, report, back, follow, elsewhere }) {
  const walk = api.walk;
  const answer = walk.answers;
  function nextMonth(first) {
    return first?.name==="シラカンバ" ? birchSpace(first,api.honours?.().metrics.leaves,api.canShow) : null;
  }
  function pair(first) {
    const space=nextMonth(first);
    return space ? `<div class="sn-space"><b>${space.month}月の一枚</b>
      <span>${icon("leaf")} ${space.missing}月は空欄</span></div>`+
      line(`同じシラカンバでも、${space.missing}月はどんな姿かな。別の名札でその月の写真を開くと、ここに残せるよ。いつか探してみよう。`) : "";
  }
  const line = text => `<p class="sh-line">${esc(text)}</p>`;
  const row = (id, label, note = "", mark = "leaf") =>
    `<button type="button" class="sh-row sn-row" data-note="${esc(id)}"><i class="sh-print">${icon(mark)}</i><span>${esc(label)}</span><small>${esc(note)}</small></button>`;
  function place(o) {
    const label = !o.moved && !o.obscured ? api.place(o) : "";
    if (getLanguage() === "ja") return label || "学内";
    const building = /^([A-Z]?\d+)号館付近$/.exec(label || "");
    return building ? t("{building}号館付近", {building:building[1]}) : placeName(label, "キャンパス");
  }
  function when(o) {
    const month = Number(o.date?.slice(5,7));
    if (!(month >= 1 && month <= 12)) return t("観察月不明");
    return new Intl.DateTimeFormat(getLanguage(), {month:"long"}).format(new Date(2024, month-1, 1));
  }
  const nameOf = o => getLanguage() === "ja" ? o.name : speciesName(o);
  const show = o => photoLicense(o) && api.canShow?.(o)!==false;
  function card(o) {
    if (!show(o)) return "";
    const name = esc(nameOf(o));
    return `<figure class="sn-card">
      <img loading="lazy" ${api.photoAttrs(esc(o.photo), "158px", "medium")} alt="${name}" translate="no">
      <figcaption><b translate="no">${name}</b><span translate="no">${esc(when(o))} · ${esc(place(o))}</span>
        <small translate="no">${photoSource(o,t("写真"))}</small>
        ${api.fieldGuide?.entry(o, false) || ""}
        <a href="${esc(api.observationLink(o))}" target="_blank" rel="noopener">観察記録を見る ${icon("link")}</a>
      </figcaption></figure>`;
  }
  function title(id) { return id === "desks" ? "対戦の受付" : topics.find(t => t[0] === id)?.[2] || "一緒に歩こう"; }
  function introduction() {
    if (walk.buddy) return "";
    const next = api.nextPerson();
    if (!next) return "";
    const person = getLanguage() === "ja" ? next.call : t(next.name || next.call);
    return line(t("今度は{person}の頼みを一つ聞いてみて。終わったら相棒とも歩けるよ。", {person})) +
      row("friend", next.name || next.call, "矢印を出す", "here");
  }
  function reportSummary(written) {
    if (!written.length) return "";
    const gains = written.map(r => r.gain).filter(Boolean);
    const level = gains.filter(g => g.levelUp).at(-1);
    const caption = gains.length ? `　+${XP * gains.length} XP${level ? "　Lv."+level.level : ""}` : "";
    const skills = gains.filter(g => g.skill).map(g => `<p><b>${esc(t("「{skill}」を覚えた！", { skill: t(g.skill) }))}</b></p>`).join("");
    return `${skills}<details class="sn-report"><summary>野帳に残した${written.length}種類${caption}</summary>
      ${written.map(({photo,gain}) => card(photo) + (gain ?
        `<p>${icon(gain.trait.icon)} ${esc(gain.trait.label)}　計${boostText(gain.trait.id,gain.value)}</p>` : "")).join("")}
    </details>`;
  }
  function deskRow(mode) {
    const npc = api.desk(mode);
    if (!npc) return "";
    const game = mode === "tag" ? "鬼ごっこ" : "争奪戦";
    const invite = walk.access(mode) === "invite";
    const label = getLanguage() === "ja" ? game+"の"+npc.call+"へ" :
      t(mode === "tag" ? "鬼ごっこの受付へ" : "生き物争奪戦の受付へ");
    return row("desk:"+mode, label, invite ? "招待で参加" : "矢印を出す", "here");
  }
  function list() {
    const n = api.bookCount();
    const pending = walk.pending();
    let html = pending.length ? row("report", "写真をまとめて報告する", t("{count}種類", {count:pending.length}), "book") : "";
    html += introduction();
    const more = Object.entries(WALK_GOALS).find(([,goal]) => goal > n);
    if (more && !walk.freeStart) {
      const [game, goal] = more;
      const hint = game === "tag" ? "鳥や草花、違う仲間も探してみよう。" : "今度は水辺にも寄ってみようか。";
      html += line(`野帳は今${n}種類。あと${goal-n}種類で${game === "tag" ? "鬼ごっこ" : "生き物争奪戦"}も遊べるよ。${hint}`);
    }
    if (!walk.freeStart && n >= WALK_GOALS.tag) {
      html += deskRow(n >= WALK_GOALS.hunt ? "hunt" : "tag");
    }
    html += '<div class="sh-rows">' + topics.map(([id,mark,name]) => {
      const note = answer[id] ? "話した" : id === "return" && !answer.wish ? "一枚選んだら" :
        walk.photo(id) && (id !== "pond" || walk.photo("shore")) ? "写真あり" : "";
      return row(id, name, note, mark);
    }).join("") + "</div>";
    return html;
  }
  function page(id, message = "", written = [], firstReport = false) {
    const first = walk.photo("first") || walk.recent()[0];
    const answers = (...options) => '<div class="sh-rows">' +
      [...options,["unsure","まだわからない"]].map(([k,v]) =>
        row("say:"+k, v, answer[id] === k ? "選んだ答え" : id === "first" && !walk.reported ? "報告" : "", "talk")).join("") + "</div>";
    const guide = (key, label) => {
      const o = api.candidate(key);
      return o ? row("guide:"+key, label, nameOf(o), "here") :
        line("今の絞り込みでは近くに写真がないみたい。別の季節の写真も見てみよう。") + card(api.alternate(key)) +
        row("filters", "写真の絞り込みを見直す", "", "settings");
    };
    let html = message ? line(message) : "";
    if (walk.event) {
      html += walk.seen ? line("最初の一枚、見つけたね。今日はどっちで遊ぼうか？") + card(first) +
        row("game:tag", "生き物収集鬼ごっこ", "体験会", "run") + row("game:hunt", "生き物争奪戦", "体験会", "leaf") :
        line("近くの生き物の写真を一枚開いて、ここに戻ってきてね。") + guide("first","写真を探しに行く");
      html += row("exit","体験を終える","いつもの散歩へ","walk");
    } else if (id === "desks") {
      html += line("案内してほしい人を選んでね。友達に招かれたら、受付で同じ合言葉を入れてみて。") +
        deskRow("tag") + deskRow("hunt");
    } else if (firstReport) {
      html += reportSummary(written) + pair(first) + line("さっきの一枚、散歩日記に残っているかな？　一緒に開いてみよう。") +
        row("practice","野帳を開く","散歩日記へ","book");
    } else if (id === "list") {
      if (answer.return === "found") html += row("record", "実際に見つけたときの記録のしかた", "シオリさんに聞く", "camera");
      html += reportSummary(written) + list();
    } else if (!first) {
      html += line("白い幹の黒い模様、見つけられそう？　ほかに気になるものがあったら、その写真を見せてね。") +
        guide("first", "一緒に探す");
    } else if (id === "first") {
      const tree = first.name === "シラカンバ";
      if (!walk.reported) html += line(`おかえり！　最初の一枚は「${first.name}」なんだね。ちょっと見せて。`);
      html += card(first) + (walk.reported ? pair(first) : "") +
        line(tree ? "あの白い幹、近くで見ると黒い模様があるね。きみには何に見えた？" : "この一枚の、どこが気になった？") +
        (tree ? answers(["face","顔みたい"],["line","横じまみたい"]) : answers(["shape","生き物の形"],["place","写っている場所"]));
    } else if (id === "month") {
      html += card(first) + line(`今、散歩しているのは${api.month()}月。写真の中と、並木から見える景色。草や木は同じ色かな？`) +
        answers(["same","似た色だった"],["different","色が違った"]);
    } else if (id === "central") {
      const o = walk.photo("central");
      html += o ? card(o) + line("この鳥をもう一度探すなら、最初にどこを見る？") +
        answers(["high","枝や屋根の上"],["low","草地や足もと"]) :
        line("中央館のそばで鳥の写真を探してきて。鳥の後ろには何が写っているかな？") + guide("central","中央館の鳥を探す");
    } else if (id === "pond") {
      const pond = walk.photo("pond"), shore = walk.photo("shore");
      html += card(pond) + card(shore);
      html += pond && shore ? line("池に近い一枚と、少し離れた一枚。きみが気になるのはどっち？") +
        answers(["water","池に近い方"],["grass","少し離れた方"]) :
        line("成池の近くと、少し離れた道ばた。二枚の写真を見比べてみたいな。") +
        (pond ? "" : guide("pond","池の近くへ")) + (shore ? "" : guide("shore","池から少し離れた場所へ"));
    } else if (id === "wish") {
      const choices = [...new Map([first, ...walk.recent()].map(o => [o.name, o])).values()];
      html += line("いつもの道を通るとき、何を探してみたい？　一枚選んで「見に行くリスト」に残そう。") +
        choices.map(o => card(o) + row("wish:"+o.id, o.name+"を見に行く", answer.wish === o.id ? "選んだ一枚" : "", "map")).join("");
    } else if (id === "return") {
      const o = walk.find(answer.wish);
      html += o ? card(o) + line("おかえり。前に選んだ一枚、実際のキャンパスではどうだった？") +
        answers(["found","見つけたよ"],["missed","見つからなかった"]) + row("bye","今度行ってみる","","walk") :
        line("今度見に行きたい生き物を、一緒に選んでみよう。") + row("wish",title("wish"),"","map");
    }
    if (!walk.event && id !== "list" && walk.reported) html += row("list","ほかのお願いを見る","","quest");
    const heading = firstReport ? "野帳の一枚目" : walk.event ? "体験会" : title(id);
    paint(`<h3 class="sh-title" tabindex="-1">${heading}</h3>${html}${firstReport ? "" : back}`);
    wire(null,()=>page(id,message,written,firstReport));
    const root = document.getElementById("shiori");
    root.querySelector(".sh-title").focus({preventScroll:true});

    for (const button of root.querySelectorAll("[data-note]")) button.onclick = e => {
      e.stopPropagation();
      const [act,arg] = button.dataset.note.split(":");
      if (act === "say" || act === "report") {
        if (act === "say") walk.answer(id, arg);
        const before = api.bookCount();
        const firstPage = id === "first" && !walk.reported;
        const added = firstPage || act === "report" ? report(firstPage) : [];
        const n = added.length;
        const thanks = firstPage && n === 1 ? "" :
          n ? `野帳に${n}種類、書き込んだよ。` : "";
        const response = arg === "face" ? "わたしも顔に見えたよ。今度は、どんな顔に会えるかな？" :
          reply[arg] || "一緒に見てくれてありがとう。";
        const after = api.bookCount();
        const unlocked = walk.freeStart ? "" :
          before < WALK_GOALS.hunt && after >= WALK_GOALS.hunt ? "これで生き物争奪戦にも参加できるよ！　そうだ、わたしの野帳の「あの日の鳥」も一緒に見てくれる？" :
          before < WALK_GOALS.tag && after >= WALK_GOALS.tag ? "鬼ごっこで遊べるようになったよ！" : "";
        if (firstPage && walk.reported) {
          const src = show(first) ? document.querySelector("#shiori .sn-card img")?.currentSrc || first.photo : "";
          const diaryOnly=!!walk.firstNote&&!n;
          const stamp = (diaryOnly?"散歩日記に最初の出会い":n > 1 ? `野帳に${n}種類を登録` : "野帳の一枚目") +
            (added[0]?.gain ? "　+"+XP*n+" XP" : "");
          const space=nextMonth(first);
          const guided = api.firstReport({
            name:first?.name || "最初の一枚", src, source:src?pictureCaption(first):"",
            reply:space && arg==="face" ? "ほんとだ。顔に見えてきたよ。" : response, stamp, diaryOnly,
            gain:added.find(item => item.photo.name === first?.name)?.gain,
            note:unlocked, space
          });
          if (guided) return close();
        }
        page("list", response + thanks + unlocked, added, firstPage && walk.reported);
      } else if (act === "practice") {
        elsewhere(back=>api.openBook("diary",back));
      } else if (act === "wish" && arg) {
        const o = walk.find(Number(arg));
        if (!o || !api.addGo(o.name)) return page(id, "保存できなかったよ。あとでもう一度試してね。");
        if (answer.wish !== o.id) walk.answer("return", null);
        walk.answer("wish", o.id);
        page("list", `${when(o)}に${place(o)}で記録された${o.name}をリストに入れたよ。今度会ったとき、聞かせてね。`);
      } else if (act === "guide" || act === "friend" || act === "desk") {
        const target = act === "desk" ? api.desk(arg) : act === "friend" ? api.nextPerson() : api.candidate(arg);
        if (!target) return page(id, "今は見つからないみたい。ほかのお願いを選んでみよう。");
        if (act !== "desk") walk.begin(true);
        close();
        api.guide(target, act === "guide" ? arg : null);
      } else if (act === "game") { elsewhere(back=>api.game(arg,back)); }
      else if (act === "record") { elsewhere(back=>api.openBook("join",back)); }
      else if (act === "exit") api.exit();
      else if (act === "filters") { close(true); api.filters(); }
      else if (act === "bye") close();
      else if (act !== id) follow(()=>page(act));
    };
  }
  return { page, card, recall: () => reply[answer.first] };
}
