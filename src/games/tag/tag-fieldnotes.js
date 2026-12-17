// 争奪戦の結果には最初の3種を表示する。野帳への登録は本人が確認してから呼び出し側に頼む。
import { icon } from "../../ui/icons.js";
import { observationDay } from "./tag-review.js";

// 姿のほか、足跡や食べ跡、巣の写真もある。写真の内容は観察データだけでは決められない。
const lookFor = {
  Aves: "鳥の姿や羽、巣など、どんな手がかりが写っているかな？",
  Mammalia: "姿や足跡、食べ跡を探してみよう。",
  Insecta: "虫の姿や、葉に残った跡を探してみよう。",
  Arachnida: "体の模様や糸など、どんな特徴が見えるかな？",
  Plantae: "葉や花、実など、どの部分が見分ける手がかりになるかな？",
  Fungi: "何の上に生えているかな？　周りも見てみよう。",
  Amphibia: "卵や幼生、成体のうち、どの時期の姿かな？",
  Reptilia: "うろこや抜け殻など、何を手がかりにできそうかな？",
  Mollusca: "輪郭や表面の模様を見てみよう。",
};

// 日付のない記録を別の月に入れない。数字はその月の観察件数。
function calendar(months) {
  const total = months.reduce((a,b) => a + b, 0);
  if (!total) return "";
  const summary = months.map((n,i) => n ? (i+1)+"月"+n+"件" : "").filter(Boolean).join("、");
  return `<section class="tag-calendar">
    <h4>学内で記録された月 <small>計${total}件</small></h4>
    <div role="img" aria-label="${summary}">${months.map((n,i) =>
      `<span${n ? ' class="recorded"' : ''}>${i+1}<b>${n || "–"}</b></span>`).join("")}</div>
    <small>上段は月、下段は公開されている観察記録の件数です。</small>
  </section>`;
}

function photo(r, escape, large = false) {
  const url = large ? r.photo.replace(/\/small\./i, "/medium.") : r.photo;
  return `<span class="tag-print">${icon("photo")}<img src="${escape(url)}" alt="${large ? escape(r.name) : ""}"
    ${large ? "" : 'loading="lazy"'} decoding="async"></span>`;
}

function preparePhotos(page, record) {
  for (const img of page.querySelectorAll(".tag-print img")) {
    // 読みかけの写真と下のアイコンが重なるのを防ぐ。
    img.onload = () => img.classList.add("loaded");
    img.onerror = () => {
      if (record && img.getAttribute("src") !== record.photo) {
        img.src = record.photo;
        return;
      }
      img.hidden = true;
      if (record) {
        img.parentElement.append("写真を読み込めませんでした");
        img.closest("article").querySelector(".tag-look").hidden = true;
      }
    };
    if (img.complete && img.naturalWidth) img.onload();
  }
}

export function showHuntPhotos(container, finds, escape, open) {
  container.innerHTML = finds.slice(0, 3).map(({record:r}, i) =>
    `<button type="button" data-preview="${i}">${photo(r, escape)}<b>${escape(r.name)}</b></button>`
  ).join("");
  preparePhotos(container);
  for (const button of container.querySelectorAll("[data-preview]")) {
    button.onclick = () => open(Number(button.dataset.preview));
  }
}

function bindVisit(page, huntVisit, name) {
  const button = page.querySelector("[data-visit]");
  if (!button) return;
  const error = page.querySelector(".tag-error");
  const mark = () => {
    error.hidden = true;
    button.setAttribute("aria-disabled", "true");
    button.querySelector("span").textContent = "追加済み";
  };
  if (huntVisit.has(name)) mark();
  button.onclick = () => {
    if (button.hasAttribute("aria-disabled") || !button.isConnected) return;
    try {
      if (huntVisit.add(name)) return mark();
    } catch { /* 保存できなかったときは、写真を開いたまま再試行できるようにする。 */ }
    error.hidden = false;
  };
}

export function openFieldnotes(finds, { showPage, page, groupName, observationLink, escape, journal, huntVisit, initialIndex, toResult }) {
  const name = r => escape(r.name);
  const group = r => escape(groupName(r));
  const credit = r => escape(r.photoCredit || r.user || "撮影者不明");

  function status(find) {
    if (!journal) return "";
    if (journal.inBook?.(find)) return "登録済み";
    if (journal.selected()) return "";
    return journal.eligible(find) ? "登録可" : "対象外";
  }
  function list(focus = 0, scroll = 0) {
    const selected = journal?.selected();
    const intro = selected ? `${escape(selected)}を野帳に登録しました。` :
      journal && finds.some(f => journal.eligible(f)) ? "気になる生き物の写真を開いてみよう。野帳に登録できるのは1種だけです。" : "気になる生き物を選んでみよう。";
    showPage("finds", `<p role="status">${intro}</p>
      <div class="tag-index">${finds.map(({record:r, picks}, i) =>
        `<button type="button" class="tag-row tag-find" data-find="${i}">
          ${photo(r, escape)}<span><b>${name(r)}</b><small translate="no">${group(r)}　写真 ${credit(r)}</small></span>
          <small>${picks.length}枚${journal ? `<b>${status(finds[i])}</b>` : ""}</small></button>`).join("")}</div>`,
      `[data-find="${focus}"]`, { title:"集めた生き物", label:"試合結果", back:toResult });
    page.scrollTop = scroll;
    preparePhotos(page);
    for (const button of page.querySelectorAll("[data-find]")) {
      button.onclick = () => detail(Number(button.dataset.find), page.scrollTop);
    }
  }

  function detail(index, scroll, pos = 0, focus = ".tag-return") {
    const find = finds[index], { picks, months, lineage } = find, r = picks[pos];
    // 一覧を経由しなかったときは、試合結果の同じ写真に戻す。
    const direct = scroll == null;
    const place = huntVisit?.place?.(r);
    const canChoose = journal && !journal.selected() && journal.eligible(find);
    const classification = lineage?.filter(Boolean).map(escape).join("　");
    const day = observationDay(r.date);
    const date = day ? `${day.getUTCFullYear()}年${day.getUTCMonth()+1}月${day.getUTCDate()}日` : "観察日不明";
    const question = lookFor[r.iconic] || "写真の中で、見分ける手がかりになりそうなところはどこかな？";
    showPage("species", `<article class="tag-species">
      <h3>${name(r)} <small>${group(r)}${r.grade === "needs_id" ? "（種類は確認中）" : ""}</small></h3>
      ${r.sci && r.sci !== r.name ? `<i>${escape(r.sci)}</i>` : ""}
      ${classification ? `<p class="hunt-lineage">分類　${classification}</p>` : ""}
      <figure>${photo(r, escape, true)}<figcaption translate="no">写真 ${credit(r)}${huntVisit && r.user ? "　観察 " + escape(r.user) : ""}</figcaption></figure>
      ${picks.length > 1 ? `<div class="tag-compare">
        <button type="button" data-prev>前の札</button>
        <span>${pos+1} / ${picks.length}枚</span>
        <button type="button" data-next>次の札</button></div>` : ""}
      <p data-keep-original>${date}${place ? `　<b>${escape(place)}</b>` : ""}${!huntVisit && r.user ? "　観察 " + escape(r.user) : ""}</p>
      ${huntVisit?.has && huntVisit.add ? `<button type="button" class="tag-row" data-visit>
        ${icon("walk")}<b>見に行くリスト</b><span aria-live="polite">追加する</span></button>
        <p class="tag-error" role="alert" hidden>リストに保存できませんでした。もう一度お試しください。</p>` : ""}
      ${canChoose ? '<button type="button" class="tag-join" data-choose>この生き物を野帳に登録</button>'
        : journal ? `<p>${journal.inBook?.(find) ? "すでに野帳に登録しています。"
          : journal.selected() ? "この試合では" + escape(journal.selected()) + "を野帳に登録しました。" : "この記録は野帳に登録できません。"}</p>` : ""}
      <p class="tag-look">${escape(question)}</p>
      ${calendar(months)}
      <a href="${escape(observationLink(r))}" target="_blank" rel="noopener noreferrer">${icon("link")} 元の観察記録を見る</a>
    </article>`, focus, { title:"観察記録", label:direct ? "試合結果" : "一覧", back:direct ? toResult : ()=>list(index, scroll) });
    preparePhotos(page, r);
    bindVisit(page, huntVisit, r.name);
    if (canChoose) page.querySelector("[data-choose]").onclick = () => {
      const top = page.scrollTop;
      const cancel = () => {
        detail(index, scroll, pos, "[data-choose]");
        page.scrollTop = top;
      };
      showPage("confirm", `<p><b>${name(find.record)}</b>を野帳に登録しますか？</p>
        <p>この試合で登録できるのは1種だけです。登録すると選び直せません。</p>
        <p class="tag-error" role="alert" hidden></p>
        <button type="button" class="tag-join" data-register>野帳に登録する</button>
        <button type="button" class="tag-row" data-reselect>${icon("back")}<b>別の生き物を選ぶ</b></button>`,
        ".tag-return", { title:"登録の確認", label:"写真", back:cancel });
      page.querySelector("[data-reselect]").onclick = () => list(index, scroll ?? 0);
      const register = page.querySelector("[data-register]");
      register.onclick = () => {
        if (register.disabled || !register.isConnected) return;
        register.disabled = true;
        if (journal.selected() || (journal.eligible(find) && journal.register(find))) {
          toResult();
          return;
        }
        const error = page.querySelector(".tag-error");
        error.textContent = "登録できませんでした。一覧から選び直してください。";
        error.hidden = false;
        page.querySelector("[data-reselect]").focus();
      };
    };
    if (picks.length > 1) for (const [selector, step] of [["[data-prev]", -1], ["[data-next]", 1]]) {
      page.querySelector(selector).onclick = () => {
        const top = page.scrollTop;
        detail(index, scroll, (pos + step + picks.length) % picks.length, selector);
        page.scrollTop = top;
      };
    }
  }
  if (initialIndex == null) list();
  else detail(initialIndex, null);
}
