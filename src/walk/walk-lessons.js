// ひとつの課題につき、いま試す操作はひとつ。判定に使う値は散歩中のものを受け取る。
import { WALK_GOALS } from "../shiori/shiori-walk.js";

export function lessonLock(id, s) {
  if (id === "basics") return "";
  if (id === "tag" || id === "hunt") {
    if (s[id]) return "";
    return s.event ? "写真を一枚見ると遊べます" : "野帳にあと" + Math.max(0, WALK_GOALS[id] - s.count) + "種類";
  }
  if (["buddy","flight","tour"].includes(id) && !s.buddy) return "依頼を1件報告";
  if (id === "jump" && !s.multi) return "野帳に30種類";
  if (id === "web" && !s.web) return "野帳に100種類";
  if (!s.reported && !s.legacy) return "最初の報告後";
  if (id==="remember" && !s.count) return "写真を1枚登録";
  return "";
}

// 初回は野帳から次の依頼まで。その先の練習は目次や解放時の案内から選ぶ。
export function nextWalkLesson(id, available, done) {
  const route = ["book","quest"];
  const at = route.indexOf(id);
  if (at < 0) return;
  return route.slice(at+1).find(key => !done[key] && !lessonLock(key,available));
}

export function walkLessons(touch) {
  const key = (pc, mobile) => touch ? mobile : pc;
  const step = (title, text, check, focus, goal) => ({ title, text, check, focus, goal });
  const chapter = (id, title, icon, steps) => ({ id, title, icon, steps });
  const home = () => step("並木の入口に戻ろう", key("L を押してみて。迷ったときも白樺並木の前に戻れるよ。", "右下の「道具」を開いて「並木に戻る」を押そう。白樺並木の前に戻れるよ。"),
    (s,b) => s.homes > b.homes, "#t-more,#tool-home");
  const talk = key("そばで E を押そう。","近づいて、話しかけるボタンを押そう。");
  const openBook = key("K を押して野帳を開こう。", "右下の「野帳」を押そう。");
  const openJournal = key("J を押してみて。","左上の依頼欄を押してね。");
  const section = (id,title,why) => step("「"+title+"」を開こう",
    s => why + (s.book ? "「"+title+"」に切り替えてみよう。" : openBook), s=>s.book === id && !s.species, ".fb-sec-"+id);
  // 寄り道は目次から選び、本物のページで確かめる。交換、採点、班への送信は求めない。
  const visit=(id,title,glyph,page,label,selector,action,tip)=>({
    ...chapter(id,title,glyph,[
      step("野帳を開こう",openBook,s=>!!s.book,"#t-book"),
      section(page,label,""),
      step(title,action,s=>s.book===page&&!s.species&&s.bookTopic===id,selector),
      step("散歩に戻ろう",tip+" 読んだら右上の × で閉じよう。",s=>!s.book&&!s.bookDesk,".fb-close")
    ]),page
  });
  const call = key("Q で口笛を吹くと、相棒が来てくれるよ。","左下の「相棒」をすばやく2回押すと、相棒が来るよ。");
  const ride = key("近くに来たら E で乗ろう。","近くに来たら、相棒か右の「乗る」を押そう。");
  const stopRide = key("E をもう一度押すと降りられるよ。","右の「降りる」を押すと降りられるよ。");
  const landingHint = s => {
    if (s.landing) return key("着陸中だよ。E で取り消せるよ。","着陸中だよ。「取消」で飛行に戻れるよ。");
    if (!s.canLand) return key("地面に着いたら E で降りよう。","地面に着いたら「降りる」を押そう。");
    return key("E で着陸。もう一度押すと取り消せるよ。","「着陸」を押そう。「取消」で飛行に戻れるよ。");
  };
  const travel = (id,title,detail) => step(title, detail + key("近づいて E で読もう。","近づいて「読む」を押そう。"),
    s=>s.spot === id, "#t-ride", id);
  const game = (id,title,person,aim,rules) => chapter(id,title,id === "tag" ? "run" : "leaf",[
    step("受付へ行こう", person+"が受付だよ。"+talk,s=>s.desk === id, "#t-ride", id),
    step("まずはひとりで",aim + " 受付で写真の「遊び方を見る」を押してみよう。",s=>s.desk === id && (s.controls || s.solo), "[data-guide]",id),
    step("札を取ってみよう", rules + " 受付に戻り「ひとりで練習」を選んでね。",s=>s.solo && s.desk === id && s.picked, '[data-mode="solo"]',id),
    step("結果を見返そう",id === "tag" ? "最後に、集めた写真と得点の内訳を見てみよう。" : "完走すると、集めた未登録の生き物から1種類を野帳に残せるよ。",s=>s.desk === id && s.result, "",id),
    step("散歩に戻ろう","試合を終えたら、受付を閉じよう。友達とは合言葉を決めて同じ部屋に入れるよ。",s=>!s.desk)
  ]);
  return [
    chapter("basics","最初の一枚まで","leaf",[]),
    chapter("book","野帳をめくる","book",[
      step("自分の野帳を開こう",openBook+" さっきの一枚を一緒に探そう。",s=>!!s.book,"#t-book"),
      section("diary","散歩日記","登録した日ごとに、出会った生き物が並ぶよ。"),
      step("写真を見返そう","日記の写真を一枚開いてみて。大学では何月に見つかったのかな？",
        s=>s.book==="diary" && (s.species || s.bookPhoto===false),".fb-card[data-name]"),
      step("日記に戻ろう","本物に会いたい子は「見に行く」に残せるよ。読み終えたら「戻る」を押そう。",
        s=>s.book==="diary" && !s.species,".fb-back"),
      section("zukan","写真図鑑","名前や分類から探すこともできるよ。"),
      section("season","季節の野帳","今の季節に学内で見つかった生き物を見てみよう。"),
      section("go","見に行く","次の散歩で探したい子は、ここで見返せるよ。"),
      section("rank","ランク","写真を報告すると、散歩の能力が育つんだ。"),
      step("散歩を続けよう", key("K か右上の × で野帳を閉じよう。","右上の × で野帳を閉じよう。")+"次は依頼を選ぼう。",s=>!s.book,".fb-close")
    ]),
    chapter("quest","依頼を受けて報告する","quest",[
      step("頼みごとを聞こう",s=>s.job ? s.job.call+"がいるよ。"+talk : "今は受けられる依頼がないみたい。"+key("Z で次の練習に進もう。","練習の「操作」から「依頼をとばす」を押そう。"),s=>!!s.job?.accepted,"#t-ride","job"),
      step("依頼の写真を確認",openJournal+" 探す生き物と、頼んだ人がわかるよ。",s=>s.journal,"#t-quest"),
      step("写真の手がかり","名前と写真を覚えたら窓を閉じよう。迷ったらここで地図のヒントも探せるよ。",s=>!s.journal,".j-close"),
      step("生き物を探そう",s=>s.job ? "「"+s.job.name+"」の印に近づいて写真を開こう。"+openJournal+" 依頼の条件も確認できるよ。" : "依頼が変わったら、もう一度受けよう。",s=>s.job?.found),
      step("依頼した人に報告",s=>(s.job?.call || "依頼した人")+"に写真を見せよう。"+talk,s=>s.reportedJob,"#t-ride","job")
    ]),
    visit("collect","テーマ別に集める","leaf","tally","集めた記録","[data-count-tab=themes]",
      "「テーマ」を開こう。","北海道の生き物や渡り鳥の中に、野帳に残した子はいるかな？"),
    visit("remember","写真で名前を思い出す","photo","review","写真で練習","[data-drill=hide]",
      "「名前を隠して思い出す」を選んでね。","形や色を見て、分かるところまでで大丈夫。名前を確かめた後の自己採点は自由だよ。"),
    visit("points","ごほうびとポイント","gift","rank","ランク","[data-award=wallet]",
      "調査ポイントの数字を押そう。","どんな遊びで点が増えたかな？　欲しい品は目標に一つだけ選べるよ。"),
    visit("research","研究テーマを探す","telescope","study","見比べる",'[data-v="study/projects"]',
      "「研究プロジェクト」を開いてみよう。","比べてみたいテーマはある？　野帳にある写真をそのまま使えるよ。"),
    visit("together","班で協力する","together","bingo","ビンゴ",'[data-v="bingo/new/duo"]',
      "「班で協力」を開いてみよう。","写真係は見た目を、地図係は探す場所を伝えよう。今は始めなくていいよ。"),
    chapter("pace","走る・忍び足・戻る","run",[
      step("並木で走ってみよう",key("Shift を押しながら W で数歩走ろう。","左下の丸を端まで倒して走ろう。"),
        (s,b)=>s.ran-b.ran>=1.8,"#stick"),
      ...(touch ? [
        step("自動で歩く","左手を離し、右下の「道具」から「自動歩行」を押そう。向いた方へ進むよ。",s=>s.auto>0,"#t-more,#tool-auto"),
        step("自動で走る","左の「走る」を押そう。画面をなぞると曲がれるよ。",s=>s.auto===2,"#t-pace"),
        step("その場で止まる","左下の「停止」を押そう。スティックを動かしても止まるよ。",s=>s.auto===0,"#t-stop")
      ] : [
        step("走る速さに固定","いったん手を離して、Shift をトン、トンと2回。次は W だけで走れるよ。",s=>s.lock),
        step("固定したまま走る","Shift から手を離し、W だけで走ってみて。W を離すと止まるよ。",(s,b)=>s.lock && s.lockRan-b.lockRan>=1.5),
        step("歩く速さに戻す","もう一度、Shift をすばやく2回押して固定を解除しよう。",s=>!s.lock)
      ]),
      step("音を立てずに近づこう",key("移動キーを離して右クリックを長押し。ゆっくり前へ進むよ。","スティックを離し、景色を長押ししてみて。忍び足で前に進むよ。"),(s,b)=>s.crept-b.crept>=0.25),
      home()
    ]),
    chapter("buddy","相棒を呼ぶ・乗る・変える","paw",[
      step("相棒を呼ぼう",call,(s,b)=>s.calls>b.calls || s.onBuddy,"#pick-toggle"),
      step("相棒に乗ろう",ride+" 来なければもう一度呼んでみて。",s=>s.onBuddy,"#t-ride","buddy"),
      step("背中から降りる",stopRide,s=>!s.riding,"#t-ride"),
      step("別の相棒を選ぶ",key("1〜4 の数字を押して、今とは違う動物を選ぼう。数字を2回押すと呼べるよ。","「相棒」を1回押し、一覧で今とは違う動物を選ぼう。"),(s,b)=>s.kind!==b.kind,"#pick-toggle")
    ]),
    chapter("flight","ワシと空を飛ぶ","eagle",[
      step("ワシを選ぶ",key("5 でオジロワシ、6 でオオワシ。どちらかを選んでみよう。","「相棒」を1回押し、オジロワシかオオワシを選ぼう。"),s=>s.eagle,"#pick-toggle"),
      step("空へ飛び立とう",key("Q でワシを呼んでね。","")+ride+" 乗ると自然に前へ進むよ。",s=>s.flying,"#t-ride","buddy"),
      step("並木を上から見よう",key("Space を押して少し上昇しよう。","右下の「上昇」を少し長く押そう。"),(s,b)=>s.climbed-b.climbed>=0.18,"#t-jump"),
      step("ゆっくり旋回",key("A か D を押して、並木が横に見えるまで曲がってみよう。","スティックを左右に倒して曲がろう。"),(s,b)=>s.turned-b.turned>=0.14,"#stick"),
      step("前へ加速",key("W で加速、S で減速できるよ。少し加速してみて。","スティックを前に倒すと加速、手前で減速。少し加速しよう。"),(s,b)=>s.accelerated-b.accelerated>=0.2,"#stick"),
      step("高さを下げる",key("C を押して、少し下降しよう。","案内の下の景色を、指で下になぞってみよう。"),(s,b)=>s.descended-b.descended>=0.12),
      step("着陸しよう",landingHint,s=>!s.riding,"#t-ride"),
      home()
    ]),
    chapter("tour","ワシの自動遊覧","tour",[
      step("行き先を選ぼう",key("T で遊覧飛行の行き先を開こう。","右下の「道具」から「遊覧飛行」を開こう。")+" ワシを呼ぶ前でも使えるよ。",s=>s.tourMenu || s.touring,"#t-more,#tool-tour"),
      step("上空から校舎を探そう","「大学をぐるっと巡る」を選んでみよう。ほかの行き先を選んでもいいよ。",s=>s.touring,"[data-go=loop]"),
      step("自分で飛んでみよう", key("もう一度 T を押すと、自分で操れるよ。","「手動へ」を押すか、左のスティックを動かそう。"),s=>!s.touring,"#flight-manual"),
      step("好きな場所で降りる",landingHint,s=>!s.riding,"#t-ride"),
      home()
    ]),
    chapter("places","掲示板と案内板を読む","here",[
      travel("board-exhibit","生き物掲示板","並木の入口の掲示板には、みんなが作ったポスターが並ぶよ。"),
      travel("sign-birches","並木の解説看板","白樺並木の看板には、この道を歩くヒントがあるよ。"),
      travel("board-info1","正門側の案内板","案内所の掲示板で散歩のコースを調べよう。")
    ]),
    chapter("map","視点・地図・写真の印","map",[
      step("目線を変えよう",key("V で視点を変えてみて。ホイールで距離も調整できるよ。","「道具」の「視点」で目線を変えよう。指2本でカメラの距離も変えられるよ。"),(s,b)=>s.view!==b.view,"#t-more,#tool-view"),
      step("全体図を開こう",key("N を押してみよう。","右上のミニマップを押してみて。隠しているときは左上の情報から「学内の地図」を開こう。")+" 現在地と白樺並木を見比べよう。",s=>s.map,"#minimap"),
      step("今いる場所を探す","右の的のボタンを押してみて。自分の位置が真ん中に戻るよ。",(s,b)=>s.centered>b.centered,"#bm-me"),
      step("季節で見比べる","つまみか月の一覧で、気になる月を選ぼう。",s=>s.map && s.month>0,"#bm-cal-month"),
      step("一年分に戻す","点が集まるのはどのあたりかな？ 「すべて」で一年分に戻そう。",s=>s.map && !s.month,"#bm-cal-all"),
      step("地図を閉じよう",key("N か右上の × で散歩に戻ろう。","右上の × で散歩に戻ろう。"),s=>!s.map,"#bigmap-close"),
      ...(touch ? [step("左上の情報を開く","天気の左の位置の印で、場所や分類を見られるよ。押してみよう。",s=>s.hudOpen,"#hud-toggle")] : []),
      step("写真の印を選ぶ",key("Ctrl を押しながら左上の「分類で絞りこむ」を押そう。","左上にある「分類で絞りこむ」を押そう。")+" 探したい仲間だけに絞れるよ。",s=>s.filters,"#filters-toggle"),
      step("絞り込みを閉じる",key("印が見つからないときは分類も確かめてね。絞り込みを閉じて Ctrl を離そう。","左上の × で情報を閉じよう。"),s=>touch ? !s.hudOpen : !s.filters,touch ? "#hud-toggle" : "#filters-toggle")
    ]),
    chapter("observe","写真を拡大して見比べる","photo",[
      step("印の写真を開こう",key("写真に8mまで近づいて左クリック。Ctrl を押しながら印を直接選んでもいいよ。","写真の印に8mまで近づいて押そう。そばの景色を押してもいいよ。"),s=>s.detail, "", "photo"),
      step("模様を拡大しよう",key("Ctrl を押しながら、開いた写真をクリック。ホイールで拡大できるよ。","写真をもう一度押し、指2本で広げてみよう。"),s=>s.zoom,"#d-photo"),
      step("シオリさんに聞く","拡大を閉じて「シオリさんに聞く」を押そう。何月の記録が多いかな？",s=>s.ask,"#d-guide button"),
      step("散歩に戻ろう",key("シオリさんのページを閉じて、Esc で写真を閉じよう。","シオリさんのページと写真を × で閉じよう。"),s=>!s.detail&&!s.ask)
    ]),
    game("tag","生き物収集鬼ごっこ","カケルさん","鬼はタッチ、逃げる人は距離を取ろう。どちらも札で得点できるよ。","札に近づくと自動で取れるよ。"),
    game("hunt","生き物争奪戦","ハヤトさん","鳥・昆虫・植物の写真を1枚ずつ集めると1組だよ。","写真に近づいて先に取ろう。"),
    chapter("field","見に行く前の準備","leaf",[
      step("野帳から始めよう",openBook,s=>!!s.book || s.recordGuide,"#t-book"),
      section("go","見に行く","次の散歩で探したい子を思い出してみて。"),
      step("記録のしかたを聞こう","「シオリさんに聞く」を押してみよう。",s=>s.recordGuide,".go-join"),
      step("現地で見つけたら","写真と場所、日付を残すと見返せるよ。読み終えたら右上の × で閉じよう。",s=>!s.recordGuide && !s.book,".fb-close")
    ]),
    chapter("wildlife","動物を呼ぶ・見送る","call",[
      step("どんな動物が来るかな",key("R を押すと近くの動物がついてくるよ。","「道具」の「呼び寄せる」を押すと、近くの動物がついてくるよ。"),s=>s.followers>0,"#t-more,#tool-call"),
      step("森へ帰そう",key("もう一度 R で見送ろう。","もう一度「道具」から「呼び寄せる」を押して見送ろう。")+" 本物の野生動物は呼び寄せず、離れた所からそっと見守ってね。",s=>s.followers===0,"#t-more,#tool-call")
    ]),
    chapter("portrait","しぐさと記念写真","camera",[
      step("手を振ってみよう",key("G を押してしぐさの一覧を開いてね。","右下の「道具」から「しぐさ」を押そう。")+" 好きなしぐさであいさつしてみよう。",s=>s.gestures,"#t-more,#tool-gesture"),
      step("好きなしぐさを選ぶ","しぐさを一つ選んでみよう。",s=>!s.gestures),
      step("並木を背景に",key("V で自分が見える視点にして Y を押そう。","「道具」の「視点」で自分が見えるようにして、「記念撮影」を押そう。")+" グループで開くと集合写真になるよ。",s=>s.portrait,"#t-more,#tool-photo"),
      step("記念写真を撮る","ポーズを選ぶとタイマーが始まるよ。撮り直しもできるし、撮らずに閉じても大丈夫。",s=>!s.portrait,".ph-close")
    ]),
    ...(touch ? [] : [chapter("keys","ジャンプと操作の早見表","controls",[
      step("段差を越えてみよう","Space を軽く押して、すぐに離してね。",(s,b)=>s.jumps>b.jumps),
      step("よく使う操作","今度は Space を長押し。操作の輪が出たら、マウスを動かさずに手を離そう。",s=>s.quick),
      step("操作の輪を閉じる","Space を離そう。次からはマウスを動かして選べるよ。",s=>!s.quick),
      step("困ったときは","H を押すと、キーと操作をいつでも見返せるよ。",s=>s.help),
      step("散歩を続けよう","H か × で早見表を閉じよう。",s=>!s.help)
    ])]),
    chapter("jump","空中でもう一度跳ぶ","jump",[
      step("空中ジャンプ",key("Space を短く押し、着地する前にもう一度押そう。","「跳ぶ」を空中でもう一度押してね。")+" 75種類で三段、150種類で四段まで跳べるよ。",(s,b)=>s.double-b.double>=0.5,"#t-hop")
    ]),
    chapter("web","木や校舎に糸を掛ける","spider",[
      step("枝や屋上を見上げる",key("木や建物に近づいて F を長押ししよう。","木や建物に近づいて「糸」を押そう。"),s=>s.hooked,"#t-web"),
      step("好きな所で離れる",key("F を離すと、糸が外れるよ。","もう一度「糸」を押して外そう。"),s=>!s.hooked,"#t-web")
    ])
  ];
}
