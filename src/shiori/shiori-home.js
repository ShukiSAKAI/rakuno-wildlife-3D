// 白樺並木で話すときだけ使う。案内の先は従来の窓と共通。
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { pictureCaption } from "../exploration/records.js";
import { getLanguage, observationNames, t } from "../locale/i18n.js";

export function homeAction(pending, reportReady, reported, cheer) {
  if (pending) return ["data-notes", "camera", "写真を報告", t("{n}種類見つけたよ", { n:pending })];
  if (cheer==="final") return ['data-cheer="final"', "medal", "最後のお願い", "全種登録のお祝い"];
  if (reportReady) return ['data-role="request"', "check", "お願いを報告", "シオリさんに伝えよう"];
  if (cheer) return [`data-cheer="${cheer}"`, "gift", "野帳のお祝い", `${cheer}種を登録！`];
  return reported ? ["data-leave", "walk", "散歩に出る", "またここで会おうね"] :
    ["data-notes", "leaf", "一緒に歩く", "野帳の一枚目"];
}

export function homePage({ pending, reportReady, reported, story, desks, pick, mark, cheer, greeting, api, esc }) {
  const print = key => illustration(({
    controls:"pointer", together:"team", person:"friends", leaf:"season", walk:"boot",
    bird:"songbird", check:"stamp", clock:"history",
  })[key] || key);
  const item = (attr, image, text, tone, hint = "", status = "") =>
    `<button type="button" ${attr} class="sh-choice sh-${tone}"${hint ? ` title="${esc(hint)}"` : ""}>
      <i class="sh-paint">${print(image)}</i><span>${text}</span>${status ? `<b class="sh-pin" aria-label="${status === "!" ? "新しいお願い" : "報告できる"}">${status}</b>` : ""}
    </button>`;
  const [attr, image, text, note] = homeAction(pending, reportReady, reported, cheer);
  const credit = pictureCaption(pick?.rec);
  const photo = credit && pick.rec.photo;
  const name = getLanguage() === "ja" ? pick?.name : pick && observationNames(pick.rec, pick.name).primary;
  return `<div class="sh-hub">
    <div class="sh-top">
      <div class="sh-place"><i>${illustration("tree")}</i><div><strong>シオリさん</strong><small>白樺並木</small></div></div>
      <button type="button" class="sh-close" aria-label="散歩に戻る">${icon("close")}</button>
    </div>
    <button type="button" class="sh-chat" aria-label="シオリさんとおしゃべり" aria-describedby="sh-utterance">
      <span class="sh-balloon"><span id="sh-utterance" class="sh-voice" aria-live="polite">${esc(greeting)}</span>${icon("talk")}</span>
    </button>
    <div class="sh-rail sh-left">
      ${api?.seasonLetter?.() ? item('data-season', "leaf", "季節のお願い", "fern") : item('data-role="news"', "clock", "新着", "sky")}
      ${item('data-role="board"', "photo", "掲示板", "wood")}
      ${item("data-people", "person", "出会った人", "teal", "出会った人たちと手紙", api?.letters?.()?"!":"")}
    </div>
    <div class="sh-rail sh-right">
      ${item('data-role="reward"', "gift", "交換・お礼", "rose")}
      ${item("data-practice", "controls", "操作練習", "sky")}
      ${desks ? item("data-desks", "together", "対戦案内", "teal") : item('data-role="next"', "compass", "ヒント", "sky")}
    </div>
    <div class="sh-actions">
      <button type="button" class="sh-pick" data-role="today" data-keep-original title="${esc(credit)}">
        <i>${illustration("season")}${photo ? `<img ${api.photoAttrs(esc(photo), "68px", "medium")} alt="">` : ""}</i>
        <span><small>今日のおすすめ</small><strong translate="no">${esc(name || t("野帳を見てみよう"))}</strong></span>
      </button>
      <button type="button" class="sh-primary${pending || reportReady || cheer ? " sh-ready" : ""}" ${attr}>
        ${print(image)}<span><small translate="no">${esc(t(note))}</small>${text}</span>
      </button>
    </div>
    <div class="sh-deck">
      ${item("data-notes", "walk", "散歩", "fern")}
      ${item('data-role="request"', "quest", "お願い", "gold", "", mark)}
      ${story ? item("data-birch", "bird", "あの日の鳥", "lilac", story) : item('data-role="review"', "chart", "ふりかえり", "teal")}
      ${item("data-diary", "book", "野帳", "teal")}
      ${item("data-more", "talk", "相談", "stone", "", cheer?"!":"")}
    </div>
  </div>`;
}
