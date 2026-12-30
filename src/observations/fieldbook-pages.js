import { illustration } from "../ui/field-art.js";
import { getLanguage, speciesName, t } from "../locale/i18n.js";
import { icon } from "../ui/icons.js";
import { notebookPath, pictureSteps, scenePrint, photoMark } from "../ui/trail-guide.js";
import { journalDays, seasonalEntries, seasonIdeas, monthPhoto, currentMonth } from "./fieldbook.js";
import { pageOf } from "./book-reader.js";
import { observationDay } from "../games/tag/tag-review.js";
import { credits, dateLabel } from "../exploration/elements.js";
import { photoLicense } from "../exploration/records.js";

const dayFormats = new Map();
export function dayLabel(day) {
  const d = observationDay(day);
  if (!d) return t("日付不明");
  const language = getLanguage();
  if (!dayFormats.has(language)) dayFormats.set(language, new Intl.DateTimeFormat(language, {timeZone:"UTC",dateStyle:"long"}));
  return dayFormats.get(language).format(d);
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

export function createFieldbookPages({ esc, photoAttrs, record, visible, calendar, saved, walk,canKeep,canShowFirst }) {
  function card(name, {lead = false, large = false, note = "", fresh = false, month, status, favorite, physical, textOnly, photo,showPhoto=false} = {}) {
    const o = photo || (month ? monthPhoto(calendar.get(name),month) : record(name));
    const displayName = speciesName(o, name);
    const tally=status?`${favorite?icon("heart"):""}${physical?"実地メモ・":""}${status.total?`${status.got} / ${status.total}件`:"記録を保管中"}`:"";
    const stamp=status?.state==="complete"?"完成":status?.added?"新着":"";
    if (textOnly) {
      const marks=[fresh && "新着",stamp,saved(name) && "見に行く"].filter(Boolean);
      return `<button type="button" class="fb-card fl-ruled" data-name="${esc(name)}">
        <span><b>${esc(displayName)}</b>${note?`<small>${esc(note)}</small>`:""}</span>
        <span class="fl-row-count">${tally}${marks.length?`<small>${[...new Set(marks)].join("・")}</small>`:""}</span>
      </button>`;
    }
    const sizes = lead ? "(max-width: 520px) 86vw, 472px" : large ? "(max-width: 520px) 88vw, 360px" : "(max-width: 460px) 44vw, 184px";
    const picture = !!photoLicense(o);
    const target=showPhoto&&picture?`data-record="${o.id}"`:`data-name="${esc(name)}"`;
    return `<button type="button" class="fb-card fb-print${lead ? " fb-lead" : ""}${status?.stamp?" fl-complete":""}" ${target}>
      <span class="fb-frame">${icon("photo")}${picture ? `<img decoding="async" data-preview="${esc(o.photo)}" ${photoAttrs(o.photo, sizes, lead || large ? "large" : "medium")} alt="" ${lead ? 'fetchpriority="high"' : 'loading="lazy"'} />` : ""}</span>
      ${fresh?`<span class="fb-fresh">新着</span>`:""}
      ${saved(name) ? `<span class="fb-saved" role="img" aria-label="見に行くリストに登録済み">${icon("check")}</span>` : ""}
      <b>${esc(displayName)}</b>${lead && o?.sci && o.sci !== displayName ? `<i lang="la">${esc(o.sci)}</i>` : ""}
    ${month&&picture?`<small>${dateLabel(o.date)} 観察</small>`:lead && picture && observationDay(o.date) ? `<small class="fb-photo-day">学内での観察日　<time>${dayLabel(o.date)}</time></small>` : ""}
      ${status?`<span class="fl-card-note">${tally}${stamp?"　"+stamp:""}</span>`:""}
      ${note ? `<small>${esc(note)}</small>` : ""}</button>`;
  }

  const days = book => journalDays(book, visible, name => !!record(name)?.photo);
  function firstPage(diaryName, kept=false) {
    if (diaryName) return `<div class="fb-begin">
      ${illustration("diary")}<h3>最初の一枚は散歩日記に</h3>
      <p>「${esc(diaryName)}」との出会いを日記に残しました。写真図鑑の登録種数には含めません。</p>
      <button type="button" class="fb-first-next" data-first-desk="diary">散歩日記を開く</button></div>`;
    const welcome = !walk?.freeStart && !walk?.reported;
    const candidate = welcome && !walk?.event && walk?.photo?.("first");
    const first = candidate && canShowFirst?.(candidate)!==false ? candidate : null;
    const path = first ? pictureSteps([
      [scenePrint("walk",photoMark()), "写真を開いた", esc(speciesName(first,first.name))],
      [scenePrint("shiori"), "写真を見せる", "気づいたことを話す"],
      [scenePrint("book"), walk.firstNote?"散歩日記に残す":"野帳に登録", walk.firstNote?"出会いを見返す":"写真図鑑に残る"],
    ],"fb-steps-first") : notebookPath();
    const prompt = first ? "この一枚、どこが気になった？ 一緒に野帳を開こう。" :
      welcome ? "白樺並木で待ってるよ。見つけた写真を私に見せてね。" : "お願いを受けて、見つけた一枚を頼んだ人に見せよう。";
    return `<div class="fb-begin">
      <h3>${t(kept?"写真図鑑に残すには":"最初の一枚を、ここに。")}</h3>
      ${shiori(prompt)}
      ${walk?.event ? "" : path}
      <button type="button" class="fb-first-next" data-first-desk="${welcome?"shiori":"journal"}">
        ${icon(welcome?"talk":"quest")} ${first?"シオリさんに写真を見せる":welcome?"シオリさんに聞く":"クエストを開く"}
      </button></div>`;
  }
  function diary(groups, index, page=0) {
    if (!groups.length) return firstPage();
    const {day, names:[lead, ...others]} = groups[index];
    const rest = pageOf(others,page);
    return `<div class="fb-pager">
      ${pageButton(-1, "前へ", index === 0)}
      <div aria-live="polite"><small>ゲームの中で登録した日</small><b>${dayLabel(day)}</b></div>
      ${pageButton(1, "次へ", index === groups.length-1)}
      </div>
      ${card(lead, {lead:true})}
      ${others.length ? `<h4 class="fb-rule">${day ? "同じ日に登録した仲間" : "ほかの日付不明の仲間"}</h4>
        <div class="fb-grid">${rest.rows.map(name => card(name)).join("")}</div>${rest.pager}` : ""}
      <p class="fb-rule fb-folio">${index + 1} / ${groups.length}${getLanguage()==="ja" ? " ページ" : ""}</p>
      ${credits([lead,...rest.rows].map(name=>record(name)))}`;
  }

  function season(book, month, page=0,hidden=new Set()) {
    const allowed=name=>visible(name)&&!hidden.has(name);
    const entries = seasonalEntries(calendar, book, month, allowed);
    const total = entries.reduce((n, e) => n + e.count, 0);
    const months = Array.from({length:12}, (_, i) => i + 1);
    const label = monthLabel(month);
    const pager = `<div class="fb-pager">
      ${pageButton(-1, "前月")}
      <div><small>${month===currentMonth()?"今月の生き物":"学内で観察された月"}</small>
        <select aria-label="観察月">${months.map(m => `<option value="${m}" ${m === month ? "selected" : ""}>${monthLabel(m)}</option>`).join("")}</select>
      </div>${pageButton(1, "翌月")}</div>`;
    function monthCard(name,count) {
      const o=monthPhoto(calendar.get(name),month),kept=saved(name);
      const entry=card(name,{month,photo:o,showPhoto:!count,note:count?t("{n}件の記録",{n:count}):"野帳に未登録"});
      if(!o||!canKeep?.(o))return entry;
      return `<div class="fb-month-entry">${entry}
        <button type="button" data-month-save="${o.id}" aria-label="${esc(name)}を${kept?"追加済み":"見に行くリストに追加"}" ${kept?"disabled":""}>
          ${kept?"追加済み":icon("plus")+" 見に行く"}</button></div>`;
    }
    const suggestions=entries.length<3 ? seasonIdeas(calendar,book,month,allowed) : [];
    const ideas=suggestions.length ? `<section class="fb-next-month">
      <h4>${icon("search")} ${label}の学内写真から、次の一枚を探そう</h4>
      <div class="fb-grid">${suggestions.map(o=>monthCard(o.name)).join("")}</div>
      ${credits(suggestions)}
      <p class="fb-caution">まだ野帳にない仲間です。写真を開いて、いつ観察されたか確かめてみよう。</p>
      </section>` : "";
    if (!total) {
      const next = months.map(n => (month + n - 1) % 12 + 1).find(m => seasonalEntries(calendar, book, m, allowed).length);
      return pager + `<div class="fb-begin"><p>${t("野帳の生き物には、{m}の学内の観察記録がありません。", {m: label})}</p>
        ${next ? `<button type="button" data-month="${next}">${t("{m}の記録を見る", {m: monthLabel(next)})}</button>`
          : `<button type="button" data-to-diary>${icon("book")} 散歩日記へ</button>`}</div>${ideas}`;
    }
    const slice=pageOf(entries,page);
    return pager + `<div class="fb-season-count" aria-live="polite"><b>${t("{season}の記録", {season: label})}</b><span>${t("{count}種類", {count: entries.length})} · ${t("{n}件の記録", {n: total})}</span></div>
      ${shiori("次の散歩では、どの子を探してみたい？")}
      <p class="fb-caution">過去の同じ月の記録です。件数は生き物の数や見つけやすさを表すものではありません。</p>
      <div class="fb-grid">${slice.rows.map(({name,count})=>monthCard(name,count)).join("")}</div>${slice.pager}
      ${credits(slice.rows.map(({name})=>monthPhoto(calendar.get(name),month)))}${ideas}`;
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
