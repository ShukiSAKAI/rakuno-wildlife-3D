import { WALK_GOALS } from "../shiori/shiori-walk.js";
import { WALK_SKILLS } from "../observations/growth.js";
import { icon } from "../ui/icons.js";
import { t } from "../locale/i18n.js";

// 目標の数は対戦の参加条件と散歩の技で共用する。招待は常時解放に含めない。
const goals = [
  { count:1, label:"野帳の一枚目" },
  { count:WALK_GOALS.tag, mode:"tag", label:"生き物収集鬼ごっこ", short:"鬼ごっこ",
    hint:"白樺並木の入口で、カケルさんに話しかけよう。" },
  { count:WALK_GOALS.hunt, mode:"hunt", label:"生き物争奪戦",
    hint:"中央館のそばのハヤトさんが受付だよ。完走したら、集めた札から未登録の1種を選んで野帳に残せるよ。野帳が10種になったら、白樺並木でシオリさんに「あの日の鳥」の話も聞いてみて。" },
  ...WALK_SKILLS.map(skill => skill.web
    ? { ...skill, label:"糸で移動", hint:"木や建物に糸をかけて、ひとっ飛び。" }
    : skill)
];

export function rewardProgress({count, tag, hunt, event, firstSeen}) {
  const access = {tag, hunt};
  const steps = goals.map(goal => ({
    ...goal, done:count >= goal.count, playable:!!access[goal.mode]
  }));
  const next = event ? null : steps.find(step => !step.done && !step.playable);
  const text = event ? "体験会で遊ぶ" : !next ? "すべての目標を達成！"
    : count === 0 ? (firstSeen ? "一枚目を報告しよう" : "最初の一枚を見つけよう")
    : t("あと{n}種で{goal}", { n:next.count-count, goal:t(next.short || next.label) });
  return { steps, next, text };
}

// 写真や生き物の名前は呼び出し側で DOM に設定し、ここには定型文と数だけを入れる。
export function rewardPage(status) {
  const { steps, next, text } = rewardProgress(status);
  const intro = status.event
    ? "体験会では写真を一枚見ると、鬼ごっこと争奪戦で遊べるよ。下の数字はふだんの散歩の目標だよ。"
    : "頭に「！」が出ている人からクエストを受けよう。探していた生き物を見つけてその人に報告すると、野帳に登録できるよ。";
  return `<div class="wr-page">
    <div class="wr-intro"><div><b>${t("野帳に{n}種",{n:status.count})}</b><strong>${text}</strong></div></div>
    <p>${intro}</p>
    <p class="wr-online">${icon("online")}<span>「みんなと一緒に歩く」をオンにすると、オンラインで散歩できるよ。友だちと対戦するときは同じ合言葉で。ひとりでも練習できるよ。</span></p>
    <ol>${steps.map(step => `<li class="${step.done ? "wr-done" : ""}" ${step===next ? 'aria-current="step"' : ""}>
      <i>${step.done ? icon("check") : ""}</i><b>${t("{n}種",{n:step.count})}</b>
      <div><b>${step.label}</b>${step===next ? "<em>次の目標</em>" : ""}
      ${step.done ? '<span class="wr-read">達成</span>' : step.playable ? '<span class="wr-read">遊べるよ</span>' : ""}
      ${step.hint ? `<small>${step.hint}</small>` : ""}</div></li>`).join("")}</ol>
    <p>散歩の技は、野帳の「ランク」で「散歩で能力を使う」をオンにして試してね。</p>
  </div>`;
}

export function rewardEntry(status) {
  return `<details class="wr-entry"><summary>${icon("medal")}<b>野帳のごほうび</b>
    <span>${rewardProgress(status).text}</span></summary>${rewardPage(status)}</details>`;
}
