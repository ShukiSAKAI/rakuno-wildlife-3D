import { getLanguage, speciesName, t } from "../locale/i18n.js";
import { icon } from "../ui/icons.js";
import { notebookPath, pictureSteps, scenePrint, photoMark } from "../ui/trail-guide.js";
import { journalDays, seasonalEntries } from "./fieldbook.js";
import { observationDay } from "../games/tag/tag-review.js";

export function dayLabel(day) {
  const d = observationDay(day);
  return d ? d.toLocaleDateString(getLanguage(), { timeZone:"UTC", dateStyle:"long" }) : t("日付不明");
}

const monthNames = new Map();
export function monthLabel(month) {
  const language = getLanguage();
  if (!monthNames.has(language)) {
    const format = new Intl.DateTimeFormat(language, {month:"short",timeZone:"UTC"});
    monthNames.set(language, Array.from({length:12}, (_,i) => format.format(Date.UTC(2000,i,1))));
  }
  return monthNames.get(language)[month-1];
}

const shiori = line => `<div class="fb-letter"><img src="assets/shiori-guide.png" alt="シオリさん">
  <p>${line}</p></div>`;
const pageButton = (delta, label, disabled = false) =>
  `<button type="button" data-turn="${delta}" ${disabled ? "disabled" : ""}>${label}</button>`;

export function createFieldbookPages({ esc, photoAttrs, record, visible, calendar, saved, walk }) {
  function card(name, {lead = false, note = ""} = {}) {
    const o = record(name);
    const displayName = speciesName(o, name);
    const sizes = lead ? "(max-width: 460px) 86vw, 380px" : "(max-width: 460px) 44vw, 184px";
    return `<button type="button" class="fb-card fb-print${lead ? " fb-lead" : ""}" data-name="${esc(name)}">
      <span class="fb-frame">${icon("photo")}${o?.photo ? `<img data-preview="${esc(o.photo)}" ${photoAttrs(o.photo, sizes, lead ? "large" : "medium")} alt="" ${lead ? 'fetchpriority="high"' : 'loading="lazy"'} />` : ""}</span>
      ${saved(name) ? `<span class="fb-saved" role="img" aria-label="見に行くリストに登録済み">${icon("check")}</span>` : ""}
      <b>${esc(displayName)}</b>${lead && o?.sci && o.sci !== displayName ? `<i lang="la">${esc(o.sci)}</i>` : ""}
      ${note ? `<small>${esc(note)}</small>` : ""}</button>`;
  }

  const days = book => journalDays(book, visible, name => !!record(name)?.photo);
  function firstPage() {
    const first = !walk?.legacy && !walk?.reported && !walk?.event && walk?.photo?.("first");
    const welcome = !walk?.legacy && !walk?.reported;
    const path = first ? pictureSteps([
      [scenePrint("walk",photoMark()), "写真を開いた", esc(speciesName(first,first.name))],
      [scenePrint("shiori"), "写真を見せる", "気づいたことを話す"],
      [scenePrint("book"), "野帳に登録", "写真図鑑に残る"],
    ],"fb-steps-first") : notebookPath();
    const prompt = first ? "この一枚、どこが気になった？ 一緒に野帳を開こう。" :
      welcome ? "白樺並木で待ってるよ。見つけた写真を私に見せてね。" : "お願いを受けて、見つけた一枚を頼んだ人に見せよう。";
    return `<div class="fb-begin">
      <h3>最初の一枚を、ここに。</h3>
      ${shiori(prompt)}
      ${walk?.event ? "" : path}
      <button type="button" class="fb-first-next" data-first-desk="${welcome?"shiori":"journal"}">
        ${icon(welcome?"talk":"quest")} ${first?"シオリさんに写真を見せる":welcome?"シオリさんに聞く":"クエストを開く"}
      </button></div>`;
  }
  function diary(groups, index) {
    if (!groups.length) return firstPage();
    const {day, names:[lead, ...others]} = groups[index];
    return `<div class="fb-pager">
      ${pageButton(-1, "前へ", index === 0)}
      <div aria-live="polite"><small>野帳に登録した日</small><b>${dayLabel(day)}</b></div>
      ${pageButton(1, "次へ", index === groups.length-1)}
      </div>
      ${card(lead, {lead:true})}
      ${others.length ? `<h4 class="fb-rule">${day ? "同じ日に登録した仲間" : "ほかの日付不明の仲間"}</h4>
        <div class="fb-grid">${others.map(name => card(name)).join("")}</div>` : ""}
      <p class="fb-rule fb-folio">${index + 1} / ${groups.length}${getLanguage()==="ja" ? " ページ" : ""}</p>`;
  }

  function season(book, month) {
    const entries = seasonalEntries(calendar, book, month, visible);
    const total = entries.reduce((n, e) => n + e.count, 0);
    const months = Array.from({length:12}, (_, i) => i + 1);
    const label = monthLabel(month);
    const pager = `<div class="fb-pager">
      ${pageButton(-1, "前月")}
      <div><small>学内で観察された月</small>
        <select aria-label="観察月">${months.map(m => `<option value="${m}" ${m === month ? "selected" : ""}>${monthLabel(m)}</option>`).join("")}</select>
      </div>${pageButton(1, "翌月")}</div>`;
    if (!total) {
      const next = months.map(n => (month + n - 1) % 12 + 1).find(m => seasonalEntries(calendar, book, m, visible).length);
      return pager + `<div class="fb-begin"><p>${t("野帳の生き物には、{m}の学内の観察記録がありません。", {m: label})}</p>
        ${next ? `<button type="button" data-month="${next}">${t("{m}の記録を見る", {m: monthLabel(next)})}</button>`
          : `<button type="button" data-to-diary>${icon("book")} 散歩日記へ</button>`}</div>`;
    }
    return pager + `<div class="fb-season-count" aria-live="polite"><b>${t("{season}の記録", {season: label})}</b><span>${t("{count}種類", {count: entries.length})} · ${t("{n}件の記録", {n: total})}</span></div>
      ${shiori("次の散歩では、どの子を探してみたい？")}
      <p class="fb-caution">過去の同じ月の記録です。件数は生き物の数や見つけやすさを表すものではありません。</p>
      <div class="fb-grid">${entries.map(({name,count}) => card(name, {note:t("{n}件の記録", {n:count})})).join("")}</div>`;
  }

  function monthStrip(name) {
    const counts = calendar.get(name)?.counts;
    if (!counts?.some(Boolean)) return "";
    const list = counts.map((n, i) => {
      const label = `${monthLabel(i+1)} ${t("{n}件の記録", {n})}`;
      return `<li class="${n ? "recorded" : ""}" aria-label="${label}" title="${label}">${i+1}</li>`;
    });
    return `<div class="fb-year"><b>学内で観察された月</b><ol>${list.join("")}</ol>
      <p class="fb-caution">緑の月に観察記録があります。今年も同じ場所で出会えるとは限りません。</p></div>`;
  }
  return {card, days, diary, season, monthStrip, firstPage};
}
