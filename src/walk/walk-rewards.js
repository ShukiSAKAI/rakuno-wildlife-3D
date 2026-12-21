import { WALK_GOALS } from "../shiori/shiori-walk.js";
import { WALK_SKILLS } from "../observations/growth.js";
import { mementos } from "../progress/honours.js";
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { t } from "../locale/i18n.js";

// 目標の数は対戦の参加条件と散歩の技で共用する。招待は常時解放に含めない。
const activities = [
  { count:1, label:"野帳の一枚目" },
  { count:WALK_GOALS.tag, mode:"tag", label:"生き物収集鬼ごっこ", short:"鬼ごっこ",
    hint:"白樺並木の入口で、カケルさんに話しかけよう。" },
  { count:WALK_GOALS.hunt, mode:"hunt", label:"生き物争奪戦",
    hint:"中央館のそばのハヤトさんが受付だよ。完走したら、集めた札から未登録の1種を選んで野帳に残せるよ。野帳が10種になったら、白樺並木でシオリさんに「あの日の鳥」の話も聞いてみて。" },
  ...WALK_SKILLS.map(skill => skill.web
    ? { ...skill, label:"糸で移動", hint:"木や建物に糸をかけて、ひとっ飛び。" }
    : skill)
];

// 同じ日に技と記念品の両方が届く場合は、道のりでは一行にまとめる。
const goals=activities.map(o=>({...o}));
for(const [count,,label] of mementos){
  if(count===Infinity)continue;
  const pair=goals.find(s=>s.count===count);
  if(pair)pair.gift=label;
  else goals.push({count,label,keepsake:true});
}
goals.sort((a,b)=>a.count-b.count);

export function rewardProgress({count, tag, hunt, event, firstSeen, collection, reported}) {
  const access = {tag, hunt};
  const remain=collection?.total>0 ? Math.max(0,collection.total-collection.got) : null;
  const steps = goals.filter(goal=>remain===null||goal.count<=count+remain).map(goal => ({
    ...goal, done:count >= goal.count, playable:!!access[goal.mode]
  }));
  // 以前の掲載分で技の登録数が多くても、修了までは今の写真を数える。
  if(remain!==null)steps.push({final:true,count:count+remain,label:"特別な野帳と修了証",
    hint:"写真図鑑のすべての種を登録したら、シオリさんに会いに行こう。",
    done:!!collection.finished||remain===0,playable:false});
  const next = event ? null : steps.find(step => !step.done && (!step.playable || step.gift));
  const target=next?.playable?next.gift:next?.short||next?.label;
  const text = event ? "体験会で遊ぶ" : !next ? "すべての目標を達成！"
    : count === 0 ? (reported ? "写真図鑑に1種登録しよう" : firstSeen ? "一枚目を報告しよう" : "最初の一枚を見つけよう")
    : t("あと{n}種で{goal}", { n:next.count-count, goal:t(target) });
  return { steps, next, text };
}

// 写真や生き物の名前は呼び出し側で DOM に設定し、ここには定型文と数だけを入れる。
export function rewardPage(status, brief = false) {
  const { steps, next, text } = rewardProgress(status);
  const intro = status.event
    ? "体験会では写真を一枚見ると、鬼ごっこと争奪戦で遊べるよ。下の数字はふだんの散歩の目標だよ。"
    : "頭に「！」が出ている人からクエストを受けよう。探していた生き物を見つけてその人に報告すると、野帳に登録できるよ。";
  const list = rows => `<ol>${rows.map(step => `<li class="${step.done ? "wr-done" : ""}" ${step===next ? 'aria-current="step"' : ""}>
      <i>${step.done ? icon("check") : ""}</i><b>${step.final?"全種":t("{n}種",{n:step.count})}</b>
      <div><b>${step.label}</b>${step===next&&!step.playable ? "<em>次の目標</em>" : ""}
      ${step.done ? '<span class="wr-read">達成</span>' : step.playable ? '<span class="wr-read">遊べるよ</span>' : ""}
      ${step.gift ? `<small class="wr-gift">記念品　${step.gift}${step===next&&step.playable?"<em>次の目標</em>":""}</small>` : ""}
      ${step.hint ? `<small>${step.hint}</small>` : ""}</div></li>`).join("")}</ol>`;
  if (brief) {
    const achieved = steps.filter(s => s.done).at(-1);
    const visible = [achieved,next].filter(Boolean);
    const more = steps.filter(s => !visible.includes(s));
    return `<div class="wr-page wr-first">
      <div class="wr-intro"><div><b>${t("野帳に{n}種",{n:status.count})}</b><strong>${text}</strong></div></div>
      ${list(visible)}
      <div class="wr-how">${illustration("quest")}<span>${status.event ? intro : "「！」の人に会ったら、次の一枚を探すお願いを聞いてみよう。"}</span></div>
      <details class="wr-more"><summary>${illustration("medal")}ほかの目標と遊び方</summary>
        <p>${intro}</p>
        <p class="wr-online">${illustration("friends")}<span>「みんなと一緒に歩く」をオンにすると、友だちと同じ合言葉で対戦できます。ひとりで練習もできます。</span></p>
        ${list(more)}
        <p>散歩の技は、野帳の「ランク」で「散歩で能力を使う」をオンにして試してね。</p>
      </details></div>`;
  }
  return `<div class="wr-page">
    <div class="wr-intro"><div><b>${t("野帳に{n}種",{n:status.count})}</b><strong>${text}</strong></div></div>
    <p>${intro}</p>
    <p class="wr-online">${icon("online")}<span>「みんなと一緒に歩く」をオンにすると、オンラインで散歩できるよ。友だちと対戦するときは同じ合言葉で。ひとりでも練習できるよ。</span></p>
    ${list(steps)}
    <p>散歩の技は、野帳の「ランク」で「散歩で能力を使う」をオンにして試してね。</p>
  </div>`;
}

export function rewardEntry(status) {
  return `<details class="wr-entry"><summary>${icon("medal")}<b>野帳のごほうび</b>
    <span>${rewardProgress(status).text}</span></summary>${rewardPage(status)}</details>`;
}
