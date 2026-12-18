import { stories, readable, selectTarget, album, savedPhoto } from "./progress.js";

// ここでは会話と選択を進める。受注と報告は通常のクエストに任せる。
export function storyMenu({id, progress, reports, show, close, records, available, accept, current, inBook, anchor, onFinish, leave=close}) {
  const story = stories[id], row = progress.get(id);
  const past = row.done;
  const visible = records.filter(readable);
  const photo = key => visible.find(o => o.id === key);
  const title = i => "第" + (i+1) + "話　" + story.episodes[i].title;
  const later = ["また今度",leave];
  const back = ["目次へ",menu];
  function menu() {
    const actions = story.episodes.map((ep,i) => {
      const left = ep.reports - reports;
      const label = i < past.length ? "読み返す" : i > past.length ? "前の話のあと" :
        left > 0 ? "あと" + left + "回報告" : row.work ? "つづき" : "読む";
      return {title:title(i), label, disabled:i > past.length || i === past.length && left > 0,
        run:() => read(i)};
    });
    const next = actions[past.length];
    const buttons = next && !next.disabled
      ? [["第" + (past.length+1) + "話" + (row.work ? "のつづき" : "を読む"),next.run],later]
      : past.length ? [["最初から読み返す",actions[0].run],later] : [later];
    show({line:next?.disabled ? "次のお話は、もう少し一緒に探してからにしよう。" : "今日は、どの話にする？",
      title:story.title, rows:actions,note:past.length+" / "+actions.length+"話　写真を見るだけでは野帳の登録は増えません。"},buttons);
  }
  function read(i) {
    const episode = story.episodes[i];
    if (!episode || i > past.length || i === past.length && reports < episode.reports) return;
    const replay = past[i];
    const context = {past};
    const text = line => typeof line === "function" ? line(context) : line;
    const display = (line, buttons, photos = []) => show({line,title:title(i),photos},buttons);
    const unavailable = () => display("今は写真をそろえられないみたい。ほかの季節や、表示する生き物の設定も見てみてね。",[back,later]);
    const ending = (result,points=0) => {
      const next = story.episodes[i+1];
      const left = next && next.reports - reports;
      const note = !next ? "全"+story.episodes.length+"話を読みました"+(points ? "　調査ポイント ＋"+points+"点" : "") :
        left > 0 ? "この人のお願いをあと" + left + "回報告すると、次のお話が読めます" : "次のお話も読めます";
      const more=next && left<=0 && !replay ? ["次の話へ",()=>read(i+1)] : back;
      show({title:title(i),line:episode.end(result),note:replay ? "読み返し" : note},[more,["またね",leave]]);
    };
    function decide(hint = false) {
      const previous = savedPhoto(past[0],0,visible);
      let photos;
      if (replay) photos = replay.ids.map((_,k) => savedPhoto(replay,k,visible,!!episode.plates || id === "shion" && i > 0)).filter(Boolean);
      else if (episode.hunt) {
        const found = photo(row.work.observed) || visible.find(o => o.name === row.work.name);
        photos = i === 1 ? [previous,found].filter(Boolean) : [found].filter(Boolean);
      } else photos = album(id,i,past,visible,inBook);
      if (photos.length < (i === 0 ? 1 : 2)) return unavailable();
      const expected = replay?.ids ?? (episode.plates ? null : episode.hunt ? (i ? [past[0].ids[0],row.work.observed] : [row.work.observed]) : past[i-1]?.ids);
      const note = expected?.some((key,k) => photos[k]?.id !== key)
        ? "前の写真が見られないので、別の写真を使っています" : "";
      const prompt = episode.hint && photos[0].id !== 324685554
        ? "この写真のシジュウカラ、どこにいるかな？　写真を大きくしてみて。" : text(episode.prompt);
      if (replay) {
        show({line:prompt,title:title(i),photos,note},[["前の答え「" + replay.pick + "」",()=>ending(replay)],back]);
        return;
      }
      const choose = index => {
        const result = progress.finish(id,i,photos,index);
        if (result) ending(result,onFinish?.(id,i));
      };
      const canHint = episode.hint && photos[0].id === 324685554;
      const choices = episode.choices.map((label,index) => [episode.photoLabel?.(photos[index]) ?? label,()=>choose(index)]);
      if (canHint && !hint) choices.push(["ヒント",()=>{progress.stage(id,"hint");decide(true);}]);
      show({line:hint && canHint ? episode.hint : prompt,title:title(i),photos,needsPhotos:true,note},[...choices,later]);
    }
    function task() {
      const active = current();
      if (row.work.stage === "seek" && active.season !== row.work.season) {
        display("前に引き受けたときと、記録の季節が違うみたい。元の設定に戻したら続けよう。",[back,later]);
        return;
      }
      const previous = savedPhoto(past[0],0,visible);
      const candidates = visible.filter(o => available(o,active));
      if (i && !previous) return unavailable();
      const target = candidates.find(o => o.id === row.work.sample) || selectTarget(episode.hunt,candidates,previous,anchor);
      if (!target) {
        if (active.name) display("まず今のお願いを終わらせよう。報告したら、この話の続きをしようね。",[back,later]);
        else unavailable();
        return;
      }
      const start = () => {
        const error = accept(target);
        if (error) return display(error,[back,later]);
        progress.stage(id,"seek",{season:active.season,name:target.name,sample:target.id});
        close();
      };
      const already = active.name === target.name;
      const prompt = already ? target.name + "を探しているところだね。今のお願いを、この話でも使おう。" : episode.task(target.name);
      display(prompt,[[already ? "探しに行く" : "引き受ける",start],later],[target]);
    }
    const advance = () => {
      if (replay) return decide();
      progress.stage(id,episode.hunt ? "task" : "prompt");
      if (episode.hunt) task(); else decide();
    };
    if (id === "yuzu" && i === 2 && !visible.some(o => o.name === past[1].chosen)) return unavailable();
    if (!replay && !row.work) progress.stage(id,"intro");
    if (replay || row.work.stage === "intro") display(text(episode.intro),[["続きを聞く",advance],later]);
    else if (["task","seek"].includes(row.work.stage)) task();
    else decide(row.work.stage === "hint");
  }
  menu();
}
