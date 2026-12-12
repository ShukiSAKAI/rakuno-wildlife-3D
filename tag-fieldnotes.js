// 結果から選んだときだけ写真を読む。観察画面を開く処理や、野帳への記入は呼ばない。
import { icon } from "./icons.js";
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

export function openFieldnotes(finds, { showPage, page, groupName, observationLink, escape, toResult }) {
  const name = r => escape(r.name);
  const group = r => escape(groupName(r));
  const credit = r => escape(r.photoCredit || r.user || "撮影者不明");
  const photo = (r, large) => {
    const url = large ? r.photo.replace(/\/small\./i, "/medium.") : r.photo;
    return `<span class="tag-print">${icon("photo")}<img src="${escape(url)}" alt="${large ? name(r) : ""}"
      ${large ? "" : 'loading="lazy"'} decoding="async"></span>`;
  };
  function preparePhotos(record) {
    for (const img of page.querySelectorAll("img")) {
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

  function list(focus = 0, scroll = 0) {
    showPage("finds", `<p>気になる生き物を選んでみよう。</p>
      <div class="tag-index">${finds.map(({record:r, picks}, i) =>
        `<button type="button" class="tag-row tag-find" data-find="${i}">
          ${photo(r, false)}<span><b>${name(r)}</b><small>${group(r)}　写真 ${credit(r)}</small></span>
          <small>${picks.length}枚</small></button>`).join("")}</div>`,
      `[data-find="${focus}"]`, { title:"集めた生き物", label:"試合結果", back:toResult });
    page.scrollTop = scroll;
    preparePhotos();
    for (const button of page.querySelectorAll("[data-find]")) {
      button.onclick = () => detail(Number(button.dataset.find), page.scrollTop);
    }
  }

  function detail(index, scroll, pos = 0, focus = ".tag-return") {
    const {picks, months} = finds[index], r = picks[pos];
    const day = observationDay(r.date);
    const date = day ? `${day.getUTCFullYear()}年${day.getUTCMonth()+1}月${day.getUTCDate()}日` : "観察日不明";
    const question = lookFor[r.iconic] || "写真の中で、見分ける手がかりになりそうなところはどこかな？";
    showPage("species", `<article class="tag-species">
      <h3>${name(r)} <small>${group(r)}${r.grade === "needs_id" ? "（種類は確認中）" : ""}</small></h3>
      ${r.sci && r.sci !== r.name ? `<i>${escape(r.sci)}</i>` : ""}
      <figure>${photo(r, true)}<figcaption>写真 ${credit(r)}</figcaption></figure>
      ${picks.length > 1 ? `<div class="tag-compare">
        <button type="button" data-prev>前の札</button>
        <span>${pos+1} / ${picks.length}枚</span>
        <button type="button" data-next>次の札</button></div>` : ""}
      <p>${date}${r.user ? "　観察 " + escape(r.user) : ""}</p>
      <p class="tag-look">${escape(question)}</p>
      ${calendar(months)}
      <a href="${escape(observationLink(r))}" target="_blank" rel="noopener noreferrer">${icon("link")} 元の観察記録を見る</a>
    </article>`, focus, { title:"観察記録", label:"一覧", back:()=>list(index, scroll) });
    preparePhotos(r);
    if (picks.length > 1) for (const [selector, step] of [["[data-prev]", -1], ["[data-next]", 1]]) {
      page.querySelector(selector).onclick = () => {
        const top = page.scrollTop;
        detail(index, scroll, (pos + step + picks.length) % picks.length, selector);
        page.scrollTop = top;
      };
    }
  }
  list();
}
