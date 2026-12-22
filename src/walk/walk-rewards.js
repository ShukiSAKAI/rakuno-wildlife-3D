import { WALK_SKILLS } from "../observations/growth.js";
import { mementos } from "../progress/honours.js";
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { t } from "../locale/i18n.js";

// 対戦は最初から遊べる。野帳の目標には登録で受け取る記念品と技を載せる。
const activities = [
  { count:1, label:"野帳の一枚目" },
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

export function rewardProgress({count, event, firstSeen, collection, reported}) {
  const remain=collection?.total>0 ? Math.max(0,collection.total-collection.got) : null;
  const steps = goals.filter(goal=>remain===null||goal.count<=count+remain).map(goal => ({
    ...goal, done:count >= goal.count
  }));
  // 以前の掲載分で技の登録数が多くても、修了までは今の写真を数える。
  if(remain!==null)steps.push({final:true,count:count+remain,label:"特別な野帳と修了証",
    hint:"写真図鑑のすべての種を登録したら、シオリさんに会いに行こう。",
    done:!!collection.finished||remain===0});
  const next = event ? null : steps.find(step => !step.done);
  const target=next?.short||next?.label;
  const text = event ? "体験会で遊ぶ" : !next ? "すべての目標を達成！"
    : count === 0 ? (reported ? "写真図鑑に1種登録しよう" : firstSeen ? "一枚目を報告しよう" : "最初の一枚を見つけよう")
    : t("あと{n}種で{goal}", { n:next.count-count, goal:t(target) });
  return { steps, next, text };
}

// 写真や生き物の名前は呼び出し側で DOM に設定し、ここには定型文と数だけを入れる。
export function rewardPage(status, brief = false) {
  const { steps, next, text } = rewardProgress(status);
  const online="友だちと対戦するには「オンライン」から「対戦の部屋」を開こう。部屋番号を教えてもらったら「番号で参加」を選んでね。";
  const intro = status.event
    ? "体験会では写真を一枚見ると、鬼ごっこと争奪戦で遊べるよ。下の数字はふだんの散歩の目標だよ。"
    : "頭に「！」が出ている人からクエストを受けよう。探していた生き物を見つけてその人に報告すると、野帳に登録できるよ。";
  const list = rows => `<ol>${rows.map(step => `<li class="${step.done ? "wr-done" : ""}" ${step===next ? 'aria-current="step"' : ""}>
      <i>${step.done ? icon("check") : ""}</i><b>${step.final?"全種":t("{n}種",{n:step.count})}</b>
      <div><b>${step.label}</b>${step===next ? "<em>次の目標</em>" : ""}
      ${step.done ? '<span class="wr-read">達成</span>' : ""}
      ${step.gift ? `<small class="wr-gift">${t("記念品")}　${t(step.gift)}</small>` : ""}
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
        <p class="wr-online">${illustration("friends")}<span>${online}</span></p>
        ${list(more)}
        <p>散歩の技は、野帳の「ランク」で「散歩で能力を使う」をオンにして試してね。</p>
      </details></div>`;
  }
  return `<div class="wr-page">
    <div class="wr-intro"><div><b>${t("野帳に{n}種",{n:status.count})}</b><strong>${text}</strong></div></div>
    <p>${intro}</p>
    <p class="wr-online">${icon("online")}<span>${online}</span></p>
    ${list(steps)}
    <p>散歩の技は、野帳の「ランク」で「散歩で能力を使う」をオンにして試してね。</p>
  </div>`;
}

export function rewardEntry(status) {
  return `<details class="wr-entry"><summary>${icon("medal")}<b>野帳のごほうび</b>
    <span>${rewardProgress(status).text}</span></summary>${rewardPage(status)}</details>`;
}
