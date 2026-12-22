import {writeProgress} from "../progress/write.js";
import {formatMessage} from "./format-message.js";
const languages = ["en", "zh-Hant", "zh-Hans", "ms", "ko", "es"];
const preferenceKey = "rakuno-language";
let language = "ja";
try {
  const saved = localStorage.getItem(preferenceKey);
  if (languages.includes(saved)) language = saved;
} catch { /* 保存機能を使えない環境でも、選択はその場で反映する。 */ }

// 日本語のラベルは各画面にある。別の言語を使うときだけ辞書を取得する。
let messages = Object.create(null), koEs = Object.create(null), loaded = false;
async function loadTranslations() {
  if (loaded) return true;
  try {
    ({messages, koEs} = await import("./translations.js"));
    loaded = true;
  } catch (error) {
    console.warn("翻訳データを読み込めませんでした。", error);
  }
  return loaded;
}
if (language !== "ja" && !await loadTranslations()) language = "ja";

export function t(source = "", values = {}) {
  const entry = messages[source];
  const index = languages.indexOf(language);
  const template = (index >= 0 ? (index < 4 ? entry?.[index] : koEs[source]?.[index - 4] ?? entry?.[index]) ?? entry?.[0] : undefined) ?? source;
  const text = formatMessage(template,values);
  if (template !== source && language.startsWith("zh-") &&
      Object.values(values).every((value) => (String(value).match(hanWords) || []).every((word) => allowedHan.has(word)))) {
    allowLocalizedHan(text);
  }
  return text;
}
export const getLanguage = () => language;
// 案内は移動中も更新するため、同じ月を何度も日付から組み立てない。
const monthNames = new Map();
export function monthName(month) {
  if (!Number.isInteger(month) || month < 1 || month > 12) return t("観察月不明");
  if (language === "ja") return month + "月";
  const key = language + month;
  if (!monthNames.has(key)) {
    const format = new Intl.DateTimeFormat(language, {month:"long"});
    monthNames.set(key, format.format(new Date(2024, month - 1, 1)));
  }
  return allowLocalizedHan(monthNames.get(key));
}
let taxonNames = {};
export function setTaxonNames(names) { taxonNames = names; }
const japaneseScript = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;
const hanWords = /\p{Script=Han}+/gu;
let allowedHan = new Set();
function allowLocalizedHan(text) {
  if (language.startsWith("zh-")) {
    for (const word of text.match(hanWords) || []) allowedHan.add(word);
  }
  return text;
}
export function observationNames(observation, fallback = "") {
  const names = taxonNames[observation?.taxonId] || {};
  const source = observation?.name || fallback;
  const japanese = names.ja || (source !== "不明" && japaneseScript.test(source) ? source : "");
  const english = names.en || "";
  const scientific = observation?.sci || "";
  const common = (language === "ja" ? japanese : names[language]) || english;
  return {
    primary: allowLocalizedHan(common || scientific || t("観察された生き物")),
    isScientific: !common && !!scientific,
    japanese, english, scientific,
  };
}
export function speciesName(observation, fallback = "") {
  return observationNames(observation, fallback).primary;
}
export function placeName(source, fallback = "キャンパスの施設") {
  if (!source) return t(fallback);
  if (language === "ja" || !japaneseScript.test(source)) return source;
  if (Object.hasOwn(messages, source)) return allowLocalizedHan(t(source));
  if (source.endsWith("付近")) return t("{name}付近", {name:placeName(source.slice(0,-2),fallback)});
  // 依頼主の場所は、目印となる建物と周辺の地形を組み合わせている。
  const near = /^(.+?)(の近く|近くの(?:道|林|畑|牧草地|池))$/.exec(source);
  const name = near ? near[1] : source;
  const building = /^([A-Z]\d+)号館$/.exec(name);
  const place = building ? t("{code}号館", {code:building[1]}) :
    Object.hasOwn(messages, name) ? t(name) : t(fallback);
  return allowLocalizedHan(near ? t("{place}" + near[2], {place}) : place);
}
export function optionName(source, kind, number) {
  if (language === "ja" || !japaneseScript.test(source) || Object.hasOwn(messages, source) || Object.hasOwn(koEs, source)) return t(source);
  return t("{kind} {number}", { kind: t(kind), number });
}

const originals = new WeakMap();
const attributes = ["aria-label", "aria-description", "title", "placeholder"];
function translateValue(node, key, value) {
  const state = originals.get(node) || {};
  const previous = state[key];
  const source = previous?.shown === value ? previous.source : value.trim();
  let label = source;
  const numbers = {};
  if (!Object.hasOwn(messages, source) && japaneseScript.test(source) && /\d/.test(source)) {
    let i = 0;
    const pattern = source.replace(/\d+(?:\.\d+)?/g, n => {
      const slot = "v" + i++;
      numbers[slot] = n;
      return "{" + slot + "}";
    });
    if (Object.hasOwn(messages, pattern)) label = pattern;
  }
  const mapped = Object.hasOwn(messages, label) || Object.hasOwn(koEs, label);
  if (!mapped && (language === "ja" || !japaneseScript.test(source) ||
      (language.startsWith("zh-") && !/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(source) &&
       (source.match(hanWords) || []).every((word) => allowedHan.has(word))))) {
    if (!previous || previous.shown !== value) return value;
  }
  // 作者名や作品名を含む出典は、対訳がなくても原文を読めるようにする。
  if (!mapped && (node.nodeType === Node.TEXT_NODE ? node.parentElement : node)?.closest("[data-keep-original]")) return value;
  const translated = mapped ? t(label, numbers) : language === "ja" ? source : t("翻訳は準備中です");
  const shown = value.replace(value.trim(), allowLocalizedHan(translated));
  state[key] = { source, shown };
  originals.set(node, state);
  return shown;
}
function translateNode(node) {
  if (node.nodeType === Node.TEXT_NODE && !node.parentElement?.closest("script, style, [translate=no]")) {
    const next = translateValue(node, "text", node.data);
    if (next !== node.data) node.data = next;
  }
  if (node.nodeType === Node.ELEMENT_NODE && !node.closest("[translate=no]")) {
    for (const attr of attributes) {
      const value = node.getAttribute(attr);
      if (value === null) continue;
      const next = translateValue(node, attr, value);
      if (next !== value) node.setAttribute(attr, next);
    }
  }
}
function translateTree(root) {
  translateNode(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translateNode(walker.currentNode);
}

export function setupLanguage(select, settingsSelect) {
  // 実行中に作られるボタンにも、辞書にあるラベルだけを反映する。
  const observer = new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "childList") {
        for (const child of change.addedNodes) translateTree(child);
      } else translateNode(change.target);
    }
  });
  function apply() {
    observer.disconnect();
    document.documentElement.lang = language;
    select.value = settingsSelect.value = language;
    allowedHan = new Set();
    if (language.startsWith("zh-")) {
      for (const source of Object.keys(messages)) allowLocalizedHan(t(source));
    }
    document.title = t("酪農学園大学 いきもの散歩（デモ）");
    if (loaded) translateTree(document.body);
    if (language !== "ja") observer.observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes,
    });
  }
  settingsSelect.replaceChildren(...Array.from(select.options, (option) => option.cloneNode(true)));
  let revision = 0;
  async function change(event) {
    const request = ++revision;
    const next = languages.includes(event.target.value) ? event.target.value : "ja";
    if (next !== "ja" && !loaded && !await loadTranslations()) {
      if (request === revision) select.value = settingsSelect.value = language;
      return;
    }
    if (request !== revision) return;
    language = next;
    writeProgress({[preferenceKey]:language});
    apply();
    document.dispatchEvent(new Event("languagechange"));
  }
  select.addEventListener("change", change);
  settingsSelect.addEventListener("change", change);
  apply();
}
