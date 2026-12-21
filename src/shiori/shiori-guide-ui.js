import { icon } from "../ui/icons.js";
import { photoSource } from "../exploration/elements.js";
import { getLanguage, speciesName, t } from "../locale/i18n.js";
import { openPhotoZoom } from "../observations/photo-zoom.js";
import { photoSize, showWalkPhoto } from "../walk/walk-photos.js";
import { closeSheet, resetSheet, swipeToClose } from "../ui/sheet.js";
import { createGuideIndex } from "./shiori-guide.js";
import { observationDay } from "../games/tag/tag-review.js";

const labels = { find: ["search", "探し方"], life: ["tree", "暮らし"], compare: ["book", "似た仲間"], records: ["photo", "学内の記録"] };
const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);

// 通常の配信元では公開用のファイルだけを読む。原稿がなくても散歩は続けられる。
export async function loadGuideEntries(url) {
  let published = [], local = [];
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (response.ok) published = await response.json();
    if (["localhost", "127.0.0.1"].includes(location.hostname) &&
        response.headers.get("X-Shiori-Preview") === "1") {
      const preview = await fetch("/shiori-local", {
        headers: { "X-Shiori-Preview": "1" }, cache: "no-store", signal: AbortSignal.timeout(2000),
      });
      if (preview.ok) local = await preview.json();
    }
  } catch { /* 公開済みで読み込めた話題は残す */ }
  return { published, local };
}

function captionDate(value) {
  return observationDay(value)?.toLocaleDateString(getLanguage(), { timeZone: "UTC" }) || "";
}

function photoButton(o, index) {
  const name = esc(speciesName(o, o.name));
  return `<button class="sg-photo" type="button" data-zoom="${index}" aria-haspopup="dialog" aria-label="${esc(t("拡大"))}　${name}">
      <img alt="${name}" draggable="false"><span>${icon("fullscreen")}</span>
    </button>`;
}

function figure(o, reference, quest, index) {
  const name = esc(speciesName(o, o.name));
  const date = !quest && captionDate(o.date);
  return `<figure>
    ${photoButton(o, index)}
    <figcaption><b>${name}</b>${date ? `<time>${esc(date)}</time>` : ""}
      ${reference ? `<small>${esc(t("見比べ用"))}</small>` : ""}
    </figcaption>
  </figure>`;
}

function attachPhoto(button, o, frame, preview) {
  const img = button.querySelector("img");
  button.classList.remove("sg-retry");
  button.setAttribute("aria-haspopup","dialog");
  button.setAttribute("aria-label",t("拡大")+"　"+img.alt);
  button.onclick = null;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  const status = document.createElement("small");
  status.textContent = t("写真を読み込み中");
  button.append(status);
  img.onload = () => {
    status.remove();
    button.removeAttribute("aria-busy");
    button.disabled = false;
  };
  const fallback = () => {
    img.onerror = null;
    img.removeAttribute("src");
    button.removeAttribute("aria-busy");
    button.removeAttribute("aria-label");
    button.removeAttribute("aria-haspopup");
    status.textContent = t("写真を読み込めませんでした");
    if (!o.photo) return;
    const retry = document.createElement("b");
    retry.textContent = t("再読み込み");
    status.append(retry);
    button.classList.add("sg-retry");
    button.disabled = false;
    button.onclick = () => {
      status.remove();
      attachPhoto(button, o, frame);
    };
  };
  if (!o.photo) { fallback(); return; }
  if (frame) {
    const [x, y, scale] = frame;
    img.style.objectPosition = img.style.transformOrigin = x + "% " + y + "%";
    img.style.transform = "scale(" + scale + ")";
  }
  const medium = photoSize(o.photo, "medium");
  img.onerror = () => {
    if (medium === o.photo || img.getAttribute("src") === o.photo) fallback();
    else img.src = o.photo;
  };
  button.onclick = () => openPhotoZoom(img, img.alt);
  // 手元の一枚を先に見せる。見比べ用の別の写真には流用しない。
  if (preview?.naturalWidth && preview.currentSrc === o.photo && medium !== o.photo) {
    showWalkPhoto(img, o.photo);
  } else {
    img.src = medium;
  }
}

function credits(photos) {
  return photos.map((o,i)=>{
    const source=photoSource(o,t("写真")+(photos.length>1 ? " "+(i+1) : ""));
    return source ? `<div translate="no">${source}</div>` : "";
  }).join("");
}

function monthStrip(months) {
  if (!months.length) return "";
  const label = esc(t("学内で記録のある月"));
  const cells = Array.from({length:12}, (_, i) => {
    const m = i + 1;
    return months.includes(m) ? `<b>${m}</b>` : `<span>${m}</span>`;
  });
  return `<strong>${icon("clock")}${label}</strong>
    <div class="sg-months" role="img" aria-label="${label}　${months.join(", ")}">${cells.join("")}</div>`;
}

function promptFor(row, o, quest) {
  if (row.topic === "compare") return t("2枚を拡大して、羽の模様を見比べてみよう。");
  if (!quest && !o.captive && o.name === "アカゲラ") {
    return t("探しに行くなら、裏の森（南縁緑地）か中央館横の野外礼拝堂がおすすめだよ。");
  }
  if (row.photos.length > 1) return t("次の写真でも、同じ色や形が見つかるかな？");
  return t("写真を大きくしてみよう。外で探すとき、どこを目印にする？");
}

// 写真を送っても、観察済みの判定やクエストの処理は呼ばない。
function album(panel, photos, quest) {
  const figure = panel.querySelector("figure");
  const caption = figure.querySelector("figcaption");
  caption.className = "sg-pager";
  caption.innerHTML = `<button type="button" aria-label="${esc(t("前の写真"))}">${icon("jump")}</button>
    <span><b></b><small></small></span>
    <button type="button" aria-label="${esc(t("次の写真"))}">${icon("jump")}</button>`;
  const [prev,next] = caption.querySelectorAll("button");
  let current = 0;
  function move(step) {
    current = (current + step + photos.length) % photos.length;
    const o = photos[current];
    // 古い画像の読み込みが遅れても、新しい写真や権利表記を上書きしない。
    if (step) {
      figure.querySelector(".sg-photo").outerHTML = photoButton(o, current);
      attachPhoto(figure.querySelector(".sg-photo"), o);
    }
    const date = !quest && captionDate(o.date);
    if (!quest) {
      const month = observationDay(o.date)?.getUTCMonth();
      panel.querySelector(".sg-months [aria-current]")?.removeAttribute("aria-current");
      if (month != null) panel.querySelector(".sg-months")?.children[month]?.setAttribute("aria-current", "true");
    }
    caption.querySelector("b").textContent = speciesName(o);
    caption.querySelector("small").innerHTML = (date ? `<time>${esc(date)}</time> ` : "") + (current + 1) + " / " + photos.length;
    panel.querySelector(".sg-credits").innerHTML = credits([o]);
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  move(0);
}

export function createShioriGuide(observations, { published, local }, canShow) {
  const index = createGuideIndex(observations, published, local, canShow);
  const sheet = document.getElementById("shiori-guide");
  let origin;
  function entry(o, quest) {
    if (!Number.isSafeInteger(o?.id) || !index.pages(o, quest).length) return "";
    return `<button type="button" class="sg-ask" data-guide-id="${o.id}" aria-haspopup="dialog" translate="no">
      <span class="sg-portrait" aria-hidden="true"></span><span>${esc(t("シオリさんに聞く"))}</span>${icon("talk")}</button>`;
  }

  function close() {
    closeSheet(sheet, () => {
      sheet.close();
      sheet.replaceChildren();
      if (origin?.isConnected) origin.focus({ preventScroll: true });
      origin = null;
    });
  }
  function open(o, quest, trigger) {
    const entries = trigger.classList.contains("sg-preview") ? index.topics(o, false) : index.pages(o, quest);
    if (!entries.length || sheet.open) return;
    origin = trigger;
    const preview = trigger.closest(".sn-card")?.querySelector("img");
    const options = entries.map(({ topic }, i) => {
      const [ic, label] = labels[topic];
      return `<button type="button" aria-pressed="${i === 0}">${icon(ic)}${esc(t(quest && topic === "records" ? "写真" : label))}</button>`;
    });
    sheet.innerHTML = `<div class="sheet-grip" aria-hidden="true"></div>
      <div class="sg-head"><button type="button" class="sg-back paper-prev">${icon("back")}${esc(t("戻る"))}</button><h2 id="sg-title">${icon("talk")}${esc(t("シオリさんに聞く"))}</h2>
        <button type="button" class="sg-close" aria-label="閉じる">${icon("close")}</button></div>
      ${options.length > 1 ? `<div class="sg-topics" role="group" aria-labelledby="sg-title">${options.join("")}</div>` : ""}
      <div class="sg-body" tabindex="0" aria-live="polite"></div>`;
    const back = sheet.querySelector(".sg-back");
    sheet.querySelector(".sg-close").onclick = close;
    const body = sheet.querySelector(".sg-body");
    const buttons = sheet.querySelectorAll(".sg-topics button");
    // 見出しが上下しないよう、話題を同じマスに重ねる。写真は選んだときだけ読み込む。
    const panels = entries.map(row => {
      const panel = document.createElement("div");
      panel.className = "sg-panel";
      panel.inert = true;
      const byline = row.draft ? t("AIの下書き（未確認）") : row.by && t("文") + "　" + row.by;
      const isRecord = row.topic === "records";
      const shown = isRecord ? row.photos.slice(0,1) : row.photos;
      panel.innerHTML = `<div class="sg-photos ${shown.length > 1 ? "sg-pair" : ""}">
          ${shown.map((photo, j) => figure(photo, !isRecord && photo.id !== o.id, quest, j)).join("")}</div>
        <div class="sg-line">
          <div class="sg-speaker"><span class="sg-portrait" aria-hidden="true"></span>${esc(t("シオリ"))}</div>
          <div class="sg-bubble">
            ${byline ? `<strong class="${row.draft ? "sg-draft" : ""}">${icon("book")}${esc(byline)}</strong>` : ""}
            ${isRecord && shown[0].id !== o.id ? `<strong>${esc(t("別の記録の写真"))}</strong>` : ""}
            ${isRecord ? monthStrip(row.months) : ""}
            <p lang="${row.text ? "ja" : getLanguage()}">${esc(row.text || promptFor(row,o,quest))}</p>
          </div>
        </div>
        <div class="sg-credits">${credits(shown)}
          ${row.source ? `<div>${esc(t("解説の出典"))}　${esc(row.source)}</div>` : ""}
        </div>`;
      if (isRecord && row.photos.length > 1) album(panel, row.photos, quest);
      body.append(panel);
      return panel;
    });
    let active=0;
    const visited=[];
    function show(i) {
      active=i;
      buttons.forEach((btn, j) => btn.setAttribute("aria-pressed", String(i === j)));
      panels.forEach((panel, j) => { panel.inert = i !== j; });
      const row = entries[i];
      panels[i].querySelectorAll(".sg-photo").forEach((button,j) => {
        if (!button.disabled && !button.onclick) attachPhoto(button, row.photos[j], row.frames?.[j], preview);
      });
      body.scrollTop = 0;
    }
    buttons.forEach((button,i) => { button.onclick = () => {
      if (i===active) return;
      visited.push([active,body.scrollTop]);
      if(visited.length>32)visited.shift();
      show(i);
    }; });
    back.onclick=()=>{
      const prior=visited.pop();
      if (!prior) return close();
      show(prior[0]);
      body.scrollTop=prior[1];
    };
    show(0);
    resetSheet(sheet);
    sheet.hidden = false;
    sheet.showModal();
    back.focus({ preventScroll:true });
  }

  // 専用の手元プレビューでは、散歩の記録をつけずに表紙から原稿を確認できる。
  if (Array.isArray(local) && local.length) {
    const pair = local.find(row => row?.topic === "compare" && row.status === "ai-draft");
    const canPreview = o => o.photo && index.topics(o).some(row => row.draft);
    const sample = observations.find(o => o.id === pair?.photos?.[0] && canPreview(o)) || observations.find(canPreview);
    if (sample) {
      const preview = document.createElement("button");
      preview.type = "button";
      preview.className = "sg-preview";
      preview.setAttribute("aria-haspopup", "dialog");
      preview.textContent = t("シオリさんに聞く") + "（" + speciesName(sample) + "）";
      preview.onclick = () => open(sample, false, preview);
      document.getElementById("startup-next").after(preview);
    }
  }

  // 依頼の一覧は並べ替えで作り直される。元の写真や依頼は開き直さない。
  function bind(container, quest = false) {
    container.addEventListener("click", e => {
      const button = e.target.closest("[data-guide-id]");
      if (!button) return;
      e.stopPropagation();
      const sample = observations.find(o => o.id === Number(button.dataset.guideId));
      if (sample) open(sample, quest, button);
    });
  }
  bind(document.getElementById("detail"));
  bind(document.getElementById("quest"), true);
  bind(document.getElementById("journal"), true);
  sheet.addEventListener("cancel", e => { e.preventDefault(); sheet.querySelector(".sg-back")?.click(); });
  sheet.addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const pager = sheet.querySelector(".sg-panel:not([inert]) .sg-pager");
    if (!pager) return;
    e.preventDefault();
    const button = e.key === "ArrowLeft" ? pager.firstElementChild : pager.lastElementChild;
    if (e.target.closest(".sg-photo")) button.focus({ preventScroll: true });
    button.click();
  });
  sheet.addEventListener("click", e => {
    if (e.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  });
  for (const event of ["pointerdown","click","keydown","mousedown","touchstart","wheel"]) {
    sheet.addEventListener(event, e => e.stopPropagation());
  }
  swipeToClose(sheet, ".sg-head", close);
  return { entry, bind };
}
