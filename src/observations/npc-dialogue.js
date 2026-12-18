// せりふと返事だけを決める。クエストの進行や報告の保存は quests.js に任せる。
export const firstMeeting = (met, reports, state) => !met && !reports && state === "none";

export function conversationPhoto(sample, found) {
  if (found?.photo) return { record: found, observed: true };
  return sample?.photo ? { record: sample, observed: false } : null;
}

export function reception(d, returning = false) {
  switch (d.game) {
    case "guide": return returning
      ? { line: "おかえり！　どんな一枚に出会えた？　わたしにも見せて。", reply: "写真を見せる" }
      : { line: "今日はどこを歩こうか。気になること、聞いてね。", reply: "シオリさんと話す" };
    case "tag": return { line: "走るの、好き？　ぼくはね、追いかけながら生き物を探すのに夢中なんだ。", reply: "鬼ごっこの受付へ" };
    case "quiz": return { line: "通学路で見かけたあの子、写真を見たら名前を思い出せるかな？", reply: "クイズの受付へ" };
    default: return { line: "鳥と昆虫と植物で、ひと組。きみなら、どこから探しに行く？", reply: "生き物争奪戦の受付へ" };
  }
}

// 最初は今いる場所の話。依頼を差し替えたときには、元の分類に誘導しない。
const replies = {
  minori: "ここで見られる植物、教えてください",
  koharu: "どの虫をじっくり見てみたいですか？",
  kenta: "森からどんな動物が来るんですか？",
  rin: "水辺で何か探してるんですか？",
  yui: "今、気になっているのは？",
  aki: "地上での観察、手伝いましょうか？",
  kou: "畑のまわり、歩いてみたいです",
  kaede: "どの木が気になりますか？",
  shii: "きのこを探しているんですか？",
  tsubasa: "今も空を見ていたんですか？",
  hibari: "歌いながら飛ぶんですか？　見てみたい！",
  ageha: "今日は何を追いかけてるんですか？",
  hotaru: "どんな虫か、写真で見たいです",
  haruto: "牛舎に、ほかのお客さんも？",
  yuki: "誰の足あとか、気になります",
  sakura: "私も足もとを見てみます",
  morio: "地図に次は何を加えたいですか？",
  midori: "森から来るのはどんな子ですか？",
  seseri: "雨の日にも探してみたいです",
  nagi: "どんな鳥の声ですか？",
  tsumugi: "落ち葉の下、のぞいてみたいです",
  kai: "そっと歩きます。どんな動物が通りますか？",
  hatano: "畑のふちを歩いてみます",
  takumi: "あぜ道の草、見分けてみたいです",
  nana: "今、どんな鳥を待ってるんですか？",
  shizuku: "水ぎわで探してみたいです",
  yuto: "コムギと何か見つけたんですか？",
  akane: "モモ、何のにおいがしたの？",
  ren: "アラシと一緒に何を探しましょう？",
  ryo: "畑の上を飛ぶ鳥、見てみたいです",
  nishimura: "牧草地での調査、手伝えますか？",
  mitsuki: "今日はどんな色を探しましょう？",
  hayate: "学内の端まで行ってみようかな",
  saki: "今度は何を描くんですか？",
  kanata: "何を撮りに来たんですか？",
  jiro: "学生の頃は、ここで何を見ましたか？",
  daichi: "今朝も何か見つけましたか？",
  haru: "お昼休みのうちに、何か探しますか？",
  aoi: "日が暮れる前に、何を探しましょう？",
  fukuro: "夜の林では、何が見られますか？",
  hinata: "通学路で気になる花、ある？",
  taiga: "今いちばん見たい鳥は？",
  minoru: "見回り中に何か見かけましたか？",
  ayane: "どの虫から調べましょう？",
  souta: "今度は花にも注目してみます",
  higashino: "水路のそばで探してみます",
  goro: "畑に来る鳥、見てみたいです",
  shion: "並木で撮った写真、見たいです",
  yuzu: "ダイズ、今日はどこで足を止めたの？",
  sagisawa: "先生、私にも探せるでしょうか？",
  mori: "先生が森で出会いたいのは？",
  mizuki: "先生、水辺で何を調べましょう？",
  oki: "先生と一緒に写真を選びたいです",
  reika: "同じ高さから、どうやって撮るんですか？",
  isao: "写真と日付を確かめましょうか",
  lina: "名前、一緒に読んでみよう",
  wakaba: "戻るときは反対側も見てみます",
  komaki: "先生、最初の一本はどこから？",
};

export function greetings(d, substitute = false) {
  if (d.id === "sora") return [
    ["……あっ、ごめん。今、あの枝の先にね……", "鳥がいたんですか？"],
    ["うん、飛んでっちゃった。ぼく、ソラ。空きコマはここで鳥を探してるんだ。", substitute ? "今日は何を探しましょう？" : "どんな鳥を探してるんですか？"],
  ];
  if (d.id === "maron") return [["ほら、マロンがしっぽを振ってる。散歩中に何か見つけると、こうして教えてくれるの。", "マロン、何を見つけたの？"]];
  if (d.id === "kuro") return [["クロが水ぎわで立ち止まってね。ほら、鼻をひくひくさせてるだろう？", "クロ、何が気になるの？"]];
  return [[d.hello, substitute ? "何か手伝えますか？" : replies[d.id] || "今、何を探しているんですか？"]];
}

export function questLine(d, state, name, { previous, note, familiar, substitute, repeat, hint, blocked } = {}) {
  const teacher = d.name.endsWith("先生");
  const staff = d.id === "minoru";
  const dog = d.kind === "dog" && d.call;
  if (!name) return blocked ? "今日はお願いをお休みするね。また今度、会いに来てね。" : d.none;
  if (state === "found") {
    if (dog) return `${name}だ！　${dog}もうれしそう。ほら、しっぽを振ってるよ。`;
    if (note) return teacher ? `${name}の「${note}」に注目したんだね。よく観察したね。`
      : `${name}だ！　「${note}」に気づいたんだね。もう一度、写真を一緒に見てみよう。`;
    return (d.found||"{sp}を見つけたね。いっしょに野帳に残しておこう。").replaceAll("{sp}", name);
  }
  if (state === "active") {
    if (hint) return teacher ? "地図に印をつけたよ。円の中を、よく観察してごらん。" : "地図に黄色い円を描いたよ。そのあたりを一緒に見てみよう。";
    if (dog) return `${dog}も探してるよ。${name}、見つかった？`;
    if (teacher) return `${name}の調査はどうだい？　手がかりが必要かな？`;
    if (staff) return `見回りの途中でね。${name}、その後どうだった？`;
    return `${name}、見つかった？　${familiar ? "一緒に" : "よかったら"}地図を見てみようか。`;
  }
  if (dog) return `${dog}が気にしてるのは、この写真の${name}みたい。一緒に探してくれる？`;
  if (repeat) return `前に見つけてくれた${name}、もう一度見てきてくれる？`;
  if (substitute) return `今日は、この写真の${name}を探してほしいんだ。手伝ってくれる？`;
  if (previous && previous !== name) {
    if (teacher) return `前に報告してくれた${previous}、覚えているかな。今度はこの写真を見てごらん。`;
    if (staff) return `${previous}の報告、助かったよ。今度はこの生き物を探してくれるかい？`;
    return `${previous}のこと、${familiar ? "今でもよく覚えてるよ！" : "教えてくれてありがとう。"}今度はこの子も探してくれる？`;
  }
  return d.ask.replaceAll("{sp}", name);
}
