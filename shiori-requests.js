// シオリさんのお願い（15こ）。順に1つずつ出し、かなったらシオリさんに報告すると次が出る。
// 判定に使う ctx: { bookCount, doneTotal（かなえた頼みごとの数）, badges（{ 分類: 5段階の数 }）, posters（貼ったポスターの数）,
//   seen: [{ t, places: ["pond" など], group: "Aves" など }]（生き物の写真を開いた記録）,
//   friends: [{ id, call, count, tier }], friendNeed(tier) → 回数, friendOf(id) → { tier }, nearestNpc() → { id, call, ... } }
// 報酬: title（野帳の表紙の称号）, posters（貼れるポスターの枚数）, item（衣装）, story（看板の話）, gesture（しぐさ）,
//   intro（新しい人の紹介）, stamps（スタンプ帳）。まだできていない報酬も、受け取った印だけ先に残す。
// せりふは仮の文。

// 仲良しの段階の名前（quests.js の FRIEND_TIERS と同じ順）
const TIER_NAME = ["はじめまして", "顔見知り", "なかよし", "親友"];

const seenAfter = (ctx, st, ok) => ctx.seen.some((s) => s.t > st.t && ok(s));

export const REQUESTS = [
  { id: "see1", text: "まずは、生き物を1つ見てきてくれる？ 名札を見つけたら、近くで写真を開いてね。",
    check: (ctx, st) => seenAfter(ctx, st, () => true),
    reward: { title: "見習い調査員", stamps: true }, thanks: "ありがとう。これで、あなたも調査の仲間だね。" },
  { id: "quest1", text: "頭に「！」の出ている人がいたら、その人の頼みを1つかなえてあげて。",
    start: (ctx) => ({ done: ctx.doneTotal }), check: (ctx, st) => ctx.doneTotal > st.done,
    thanks: "きっと喜んでいたよ。見つけた生き物の話、あとで聞かせてね。" },
  { id: "pond", text: "成池のまわりで、生き物を1つ見てきて。池のふちと、少し離れた草地とで、見つかる生き物はちがうかな？",
    check: (ctx, st) => seenAfter(ctx, st, (s) => s.places.includes("pond")),
    reward: { item: "boots", story: "pond" }, thanks: "水辺に行くなら、長靴があると安心だね。成池の話も、看板に書いておいたよ。" },
  { id: "poster", text: "本館の白樺並木側の掲示板に、ポスターを1枚貼ってみて。あなたが見た生き物を、ほかの人にも見せてあげよう。",
    check: (ctx) => ctx.posters >= 1,
    reward: { posters: 2 }, thanks: "すてきなポスターだね。これからは、2枚まで貼れるようにしておくね。" },
  { id: "friend1", friend: 1,
    check: (ctx, st) => (ctx.friendOf(st.target)?.tier || 0) >= 1, thanks: "顔見知りになれたね。また話しに行ってあげて。" },
  { id: "central", text: "中央館のそばで、鳥を1つ見てきて。建物のまわりの木や屋根の上では、どんな鳥が休んでいるかな？",
    check: (ctx, st) => seenAfter(ctx, st, (s) => s.places.includes("central") && s.group === "Aves"),
    reward: { story: "central" }, thanks: "中央館のまわりにも、鳥はけっこういるでしょう。中央館の話も、看板に書いておいたよ。" },
  { id: "silver", text: "野帳のどれかのバッジを、シルバーに上げてみて。",
    check: (ctx) => Object.values(ctx.badges).some((v) => v >= 2),
    reward: { gesture: 1 }, thanks: "シルバー、おめでとう。お祝いに、新しいしぐさを教えるね。" },
  { id: "done10", text: "頼みごとを、あわせて10かなえてみて。",
    check: (ctx) => ctx.doneTotal >= 10,
    reward: { intro: "mystery" }, thanks: "10もかなえたんだね。今度、生き物にくわしい人を紹介するね。" },
  { id: "forest", text: "森の散策路で、きのこか植物を1つ見てきて。木の根もとと、明るい道ばたとでは、生えているものがちがうかな？",
    check: (ctx, st) => seenAfter(ctx, st, (s) => s.places.includes("forest") && (s.group === "Fungi" || s.group === "Plantae")),
    thanks: "森の中は、足もとにもいろいろあるね。" },
  { id: "friend2", friend: 2,
    check: (ctx, st) => (ctx.friendOf(st.target)?.tier || 0) >= 2,
    reward: { gesture: 2 }, thanks: "なかよしになれたね。お祝いに、もう1つしぐさを教えるね。" },
  { id: "swf", text: "南西の圃場で、生き物を1つ見てきて。畑のまわりの生き物は、森や池とどうちがうかな？",
    check: (ctx, st) => seenAfter(ctx, st, (s) => s.places.includes("swf")),
    thanks: "圃場のほうまで行ってくれたんだね。" },
  { id: "gold2", text: "ゴールドのバッジを、2つ集めてみて。",
    check: (ctx) => Object.values(ctx.badges).filter((v) => v >= 3).length >= 2,
    reward: { title: "一人前の調査員" }, thanks: "ゴールドが2つ。もう一人前の調査員だね。" },
  { id: "done40", text: "頼みごとを、あわせて40かなえてみて。",
    check: (ctx) => ctx.doneTotal >= 40,
    reward: { posters: 3 }, thanks: "40も。みんな助かっているよ。ポスターは3枚まで貼れるようにしておくね。" },
  { id: "friend3", friend: 3,
    check: (ctx, st) => (ctx.friendOf(st.target)?.tier || 0) >= 3, thanks: "親友になれたなんて、すごいね。" },
  { id: "stamps", text: "スタンプ帳のスタンプを、全部集めてみて。",
    soon: true, check: (ctx) => !!ctx.stampsAll,
    reward: { item: "match", title: "シオリさんの助手" }, thanks: "全部集めたんだね。わたしとおそろいの小物、使ってね。今日から、わたしの助手だよ。" },
];

// 仲良しのお願いで名指しする人: 話したことのある人のうち、次の段階までの回数がいちばん少ない人。いなければ近くの人
export function pickFriend(tier, ctx) {
  const need = ctx.friendNeed(tier);
  const cands = ctx.friends.filter((f) => f.tier < tier).sort((a, b) => (need - a.count) - (need - b.count));
  return cands[0] || (ctx.friends.find((f) => f.tier >= tier) ? null : ctx.nearestNpc());
}

// お願いを受けたときの様子を覚える（あとで「受けたあとに」を判定するため）
export function startRequest(i, ctx, now = Date.now()) {
  const r = REQUESTS[i];
  const st = { t: now, ...(r.start ? r.start(ctx) : {}) };
  if (r.friend) {
    const f = pickFriend(r.friend, ctx);
    if (f) { st.target = f.id; st.call = f.call; }
  }
  return st;
}

export function isDone(i, st, ctx) {
  const r = REQUESTS[i];
  if (!r || r.soon) return false;
  if (r.friend && !st.target) return true; // 名指しできる人がいない（もう全員その段階）なら、かなったことにする
  return !!r.check(ctx, st);
}

// お願いの文（名指しの人の名前を入れる）
export function requestText(i, st) {
  const r = REQUESTS[i];
  if (r.text) return r.text;
  const who = st?.call || "だれか";
  return `${who}と「${TIER_NAME[r.friend]}」になってみて。${who}の頼みをかなえて、報告しに行くと、仲良くなれるよ。`;
}

// 1〜n 番のお願いの報酬をまとめる（今遊んでいる人には 15 まで全部）
export function rewardsUpTo(n) {
  const out = { titles: [], posters: 1, items: [], stories: [], gestures: [], intros: [], stamps: false };
  for (const r of REQUESTS.slice(0, n)) {
    const w = r.reward || {};
    if (w.title) out.titles.push(w.title);
    if (w.posters) out.posters = Math.max(out.posters, w.posters);
    if (w.item) out.items.push(w.item);
    if (w.story) out.stories.push(w.story);
    if (w.gesture) out.gestures.push(w.gesture);
    if (w.intro) out.intros.push(w.intro);
    if (w.stamps) out.stamps = true;
  }
  return out;
}

// 報酬を、窓に出す言葉にする
const ITEM_NAME = { boots: "長靴（着替えで使える）", match: "シオリさんとおそろいの小物" };
const STORY_NAME = { pond: "成池の看板の話", central: "中央館の看板の話" };
export function rewardLines(w = {}) {
  const l = [];
  if (w.title) l.push(`称号「${w.title}」（野帳の表紙に付く）`);
  if (w.stamps) l.push("スタンプ帳（準備中。できたら野帳に増えるよ）");
  if (w.posters) l.push(`掲示板に貼れるポスターが ${w.posters}枚に`);
  if (w.item) l.push(ITEM_NAME[w.item] + (w.item === "match" ? "（準備中）" : ""));
  if (w.story) l.push(`${STORY_NAME[w.story]}（準備中）`);
  if (w.gesture) l.push("新しいしぐさ（準備中）");
  if (w.intro) l.push("生き物にくわしい人の紹介（準備中）");
  return l;
}
