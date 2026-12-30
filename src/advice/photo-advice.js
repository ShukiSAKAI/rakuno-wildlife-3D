// 表示中の一枚を任意で見せる。依頼・名簿・野帳に書き込まず、画像も読み直さない。
import { fieldOf, mediaOf, monthOf, validDay } from "../exploration/records.js";
import { annualCalendar, discreet } from "../exploration/annual-calendar.js";
import { noteFor, fieldNotes } from "../exploration/field-notes.js";
import { districtAt } from "../map/districts.js";
import { LINEAGE } from "../games/hunt/hunt-layout.js";
import { esc } from "../exploration/elements.js";
import { getLanguage } from "../locale/i18n.js";
import { icon } from "../ui/icons.js";
import { caption, speech, photoLines, districtNames, prompts } from "./advice-text.js";

const languages = ["ja", "en", "zh-Hant", "zh-Hans", "ms", "ko", "es"];
const months = new Map();
function monthLabel(month, lang) {
  if (!month) return "";
  const key = lang * 12 + month;
  if (!months.has(key)) {
    const format = new Intl.DateTimeFormat(languages[lang], { month: "long" });
    months.set(key, format.format(new Date(2000, month - 1, 1)));
  }
  return months.get(key);
}

function speaker(group) {
  if (group === "Plantae" || group === "Fungi") return "reika";
  if (group === "Insecta" || group === "Arachnida") return "komaki";
  return "sagisawa";
}

// 種についての説明は、写真にその特徴が写っていることの証拠にはしない。
// 地図と季節の案内に使う原稿から、見比べる場所だけを選ぶ。
function promptFor(o, month, district, hidden) {
  const note = noteFor(o.name, hidden);
  if (o.iconic === "Mammalia") {
    if (note === fieldNotes.fox) return "fox";
    if (note === fieldNotes.squirrel) return "squirrel";
    if (note === fieldNotes.hare) return "hare";
    if (note === fieldNotes.deer) return "deer";
  }
  if (o.iconic === "Aves" && note === fieldNotes.twins) return "crow";
  if (o.iconic === "Plantae" && note === fieldNotes.birch && district === "birch") return "birch";
  if (o.iconic === "Plantae" && note === fieldNotes.rowan) {
    if (month === 4 || month === 5) return "buds";
    if (month === 6 || month === 7) return "blooms";
    if (month >= 8 || month === 1 || month === 2) return "fruit";
  }
  if (o.iconic === "Insecta" && note === fieldNotes.peacock) return "wings";
  const lineage = LINEAGE[o.taxonId] || LINEAGE[o.spId];
  const order = lineage?.[0], family = lineage?.[1];
  if (o.iconic === "Aves") {
    if (order === "キツツキ目") return "woodpecker";
    if (order === "タカ目" || order === "ハヤブサ目") return "flight";
    if (district === "birch" || district === "green") return "woods";
    if (["farm", "north", "southwest", "east"].includes(district)) return "meadow";
  }
  if (o.iconic === "Plantae") {
    if (order === "イネ目") return "grass";
    if (order === "ウラボシ目") return "fern";
    if (month >= 3 && month <= 5) return "spring";
    if (month >= 9 && month <= 11) return "autumn";
    if (month === 12 || month === 1 || month === 2) return "winter";
  }
  if (o.iconic === "Insecta") {
    if (order === "チョウ目" || order === "トンボ目") return "wings";
    if (family === "テントウムシ科") return "spots";
    if (family === "カミキリムシ科") return "antennae";
    if (order === "鞘翅目") return "beetle";
  }
  return fieldOf(o);
}

// 写真の差し替え・分類の訂正があれば、一枚ごとに書いたせりふは出さない。
function lineFor(o, id, month, district, hidden, lang) {
  const photo = photoLines.get(id);
  if (photo && photo.observation === o.id && photo.taxon === o.taxonId &&
      photo.name === o.name && photo.group === o.iconic) return photo.line[lang];
  return prompts[promptFor(o, month, district, hidden)][lang];
}

function observationLabel(month, district, lang) {
  const area = districtNames[district]?.[lang];
  const when = monthLabel(month, lang);
  const label = [when, area].filter(Boolean).join(" · ");
  return label ? caption.observed[lang] + "　" + label : "";
}

// o は現在の公開記録。古い控えから開く場合は、控えの写真番号も media に渡す。
// hidden は写真を閉じているときの true、または依頼などで伏せている名前の Set。
export function photoAdvice(o, { media, hidden = false, showArea = true, lang = getLanguage() } = {}) {
  if (!o || o.protected || o.sensitive || o.revoked || o.pending || o.hidden ||
      typeof o.name !== "string" || !o.name.trim() ||
      (hidden && (!(hidden instanceof Set) || hidden.has(o.name)))) return null;
  // mediaOf は公開範囲・出典・利用条件を確認できない場合や名前を伏せた写真では 0。
  const id = mediaOf(o);
  if (!Number.isSafeInteger(id) || id <= 0 || (media !== undefined && media !== id)) return null;
  const month = validDay(o.date) ? monthOf(o) : 0;
  // 位置を伏せるときは、せりふを選ぶ手掛かりにも使わない。
  const broad = discreet(o.name) || annualCalendar.some(s => s.broad && (s.id === o.taxonId || s.id === o.spId));
  const district = showArea && !o.moved && !broad ? districtAt(o.x, o.z)?.id : undefined;
  const index = Math.max(0, languages.indexOf(lang));
  const person = speaker(o.iconic);
  return {
    speaker: person,
    lang: languages[index],
    title: speech[person][index],
    optional: caption.optional[index],
    observation: observationLabel(month, district, index),
    text: lineFor(o, id, month, district, hidden || undefined, index),
  };
}

export function photoAdviceHTML(o, options) {
  const advice = photoAdvice(o, options);
  if (!advice) return "";
  return `<details class="photo-advice" lang="${advice.lang}" translate="no">
    <summary>${icon("chat")}<span>${esc(advice.title)}</span><small>${esc(advice.optional)}</small></summary>
    ${advice.observation ? `<div class="pa-observation">${esc(advice.observation)}</div>` : ""}
    <div class="pa-speech">${esc(advice.text)}</div>
  </details>`;
}
