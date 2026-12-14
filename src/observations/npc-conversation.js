import { icon } from "../ui/icons.js";
import { playShiori } from "../audio/sounds.js";
import { showWalkPhoto } from "../walk/walk-photos.js";
import { openPhotoZoom } from "./photo-zoom.js";

// 写真の拡大、手がかりの開閉、自己紹介の送りでは報告処理に戻らない。
export function createNpcConversation(el, view, close) {
  function end() {
    if (!el.classList.contains("npc-talk")) return;
    view.end();
    document.body.classList.remove("npc-speaking");
    el.classList.remove("npc-talk", "npc-pair");
    el.removeAttribute("data-beat");
    el.removeAttribute("aria-modal");
    el.setAttribute("aria-label", "クエスト");
  }

  function show(n, page, body, actions) {
    const { beat, pair, line, speaker, role, skip, card, more, extra, warning } = page;
    const fresh = !view.active;
    view.show(n, page);
    el.classList.add("npc-talk");
    el.classList.toggle("npc-pair", !!pair);
    el.dataset.beat = beat;
    el.setAttribute("aria-label", speaker);
    el.setAttribute("aria-modal", "true");
    document.body.classList.add("npc-speaking");
    el.innerHTML = `
      <header class="npc-speech">
        <div class="npc-name"><b></b><small></small></div>
        <p aria-live="polite"></p>
        <button type="button" class="npc-close" aria-label="閉じる">${icon("close")}</button>
      </header>
      <div class="npc-paper">
        <div class="npc-scroll">
          ${card ? `<div class="q-target">
            <button type="button" class="npc-photo">
              <img alt=""><span><small class="npc-label"></small><b></b><span class="npc-caption"></span><small class="npc-zoom">写真を大きく見る</small></span>
            </button>
          </div>` : ""}
          ${warning || ""}
          ${more ? `<details class="npc-more"><summary></summary><div class="q-body">${extra || ""}${body}${page.friend || ""}</div></details>` : ""}
        </div>
        <div class="q-buttons">${actions}</div>
      </div>`;
    const find = sel => el.querySelector(sel);
    find(".npc-name b").textContent = speaker;
    find(".npc-name small").textContent = role || "";
    find(".npc-speech p").textContent = line;
    find(".npc-close").onclick = close;
    if (skip) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "npc-skip";
      button.textContent = "お願いを聞く";
      button.onclick = skip;
      find(".q-buttons").append(button);
    }
    if (card) {
      const photo = find(".npc-photo"), img = photo.querySelector("img");
      find(".npc-label").textContent = card.label;
      find(".npc-photo b").textContent = card.name;
      find(".npc-caption").textContent = card.caption;
      img.alt = card.name;
      const unavailable = () => {
        img.hidden = true;
        photo.disabled = true;
        photo.querySelector(".npc-zoom").textContent = "写真を読み込めませんでした";
      };
      if (card.url) {
        img.onerror = unavailable;
        img.onload = () => {
          img.hidden = false;
          photo.disabled = false;
          photo.querySelector(".npc-zoom").textContent = "写真を大きく見る";
        };
        showWalkPhoto(img, card.url);
        photo.onclick = () => openPhotoZoom(img, card.name);
      } else unavailable();
    }
    if (more) {
      const details = find("details"), scroll = find(".npc-scroll");
      details.querySelector("summary").textContent = more;
      details.ontoggle = () => { scroll.scrollTop = details.open ? details.offsetTop : 0; };
    }
    playShiori(beat === "found" ? "found" : fresh ? "hello" : card ? "page" : "reply");
  }

  function stepFocus(back) {
    const items = [...el.querySelectorAll("button:enabled, summary, a[href]")]
      .filter(node => node.getClientRects().length);
    const index = items.indexOf(document.activeElement);
    const next = index < 0 ? el.querySelector(".primary") : items[(index + (back ? -1 : 1) + items.length) % items.length];
    next?.focus();
  }
  return { show, end, stepFocus };
}
