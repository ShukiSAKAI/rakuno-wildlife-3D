import { icon } from "../ui/icons.js";
import { esc, credit } from "../exploration/elements.js";
import { photoLicense } from "../exploration/records.js";
import { showWalkPhoto } from "../walk/walk-photos.js";
import { bookAttrs, bookTrims } from "./bindery.js";

// その場で画面を見せるための読み取り専用の表紙。装丁以外の私的な文字列は選んだ時だけ描画する。
export function presentCover({button,binding,color,attrs,title,rank,record,label,anchor,zoom,counts}) {
  const panel = document.createElement("dialog");
  panel.className = "fb-presentation";
  panel.setAttribute("aria-label","人に見せる野帳");
  const photo = !!photoLicense(record);
  panel.innerHTML = `<header>
    <button type="button" data-return>${icon("back")}戻る</button>
    <h2>見せる前に確認</h2>
    <button type="button" data-done aria-label="閉じる">${icon("close")}</button>
  </header>
  <div class="fb-display-body">
    <div class="fl-open"><div class="fb-cover fb-cover-${binding.fabric?"custom":color}"${attrs}${bookAttrs(binding)}>
      <span class="wx-cover-texture" aria-hidden="true"><i></i></span>${bookTrims(binding)}
      <h3 translate="no"></h3><p class="fb-cover-rank" translate="no" hidden></p>
      ${photo ? `<figure>
        <span class="fb-cover-photo" style="--photo-anchor:${anchor};--photo-zoom:${zoom}">
          <span class="fb-photo-wait" aria-hidden="true">${icon("leaf")}</span>
          <img alt="${esc(label)}">
        </span>
        <figcaption>${esc(label)}${record.date?`<small>学内での観察日　${esc(record.date)}</small>`:""}</figcaption>
      </figure>` : `<img class="fb-meadow" src="assets/ui/birch-field.svg" alt="">`}
      <p class="fb-show-counts" hidden></p>
    </div></div>
    ${photo?`<div class="fb-photo-credit">${credit(record,true)}</div>`:""}
    <div class="fb-privacy">
      <p>この端末で見せます。オンラインには送信しません。</p>
      <label><input type="checkbox" name="identity">野帳の名前と称号</label>
      <label><input type="checkbox" name="scores">集めた成績</label>
    </div>
  </div>
  <button type="button" class="fb-display-start">この内容で見せる</button>`;
  const get = s => panel.querySelector(s);
  const back = get("[data-return]"), present = get(".fb-display-start");
  function preview() {
    const named = get("[name=identity]").checked;
    const scored = get("[name=scores]").checked;
    get("h3").textContent = named ? title : "いきもの散歩";
    const badge = get(".fb-cover-rank"), tally = get(".fb-show-counts");
    badge.hidden = !named || !rank;
    badge.textContent = badge.hidden ? "" : rank;
    tally.hidden = !scored;
    // 小さい画面で選択欄が上に隠れても、見せる範囲を最終操作で確認できる。
    const identity = badge.hidden ? "名前" : "名前・称号";
    present.textContent = named
      ? identity + (scored ? "・成績" : "") + "も見せる"
      : scored ? "成績も見せる" : "表紙だけを見せる";
    tally.textContent = scored ? `野帳に登録　${counts.species.got}種　${counts.records.got}件` : "";
  }
  function display(show) {
    panel.classList.toggle("presenting",show);
    get("h2").textContent = show ? "わたしの野帳" : "見せる前に確認";
    get(".fb-privacy").hidden = present.hidden = show;
    get(".fb-display-body").scrollTop = 0;
    back.focus({preventScroll:true});
  }
  function leave() {
    if (panel.classList.contains("presenting")) display(false);
    else panel.close();
  }
  panel.onchange = preview;
  panel.onkeydown = e => e.stopPropagation();
  panel.oncancel = e => { e.preventDefault(); leave(); };
  back.onclick = leave;
  get("[data-done]").onclick = () => panel.close();
  present.onclick = () => display(true);
  panel.onclose = () => {
    panel.remove();
    button.focus({preventScroll:true});
  };
  if (photo) printCoverPhoto(get(".fb-cover-photo"),record.photo);
  preview();
  button.closest(".fb-page").append(panel);
  panel.showModal();
}

// 読み込み中も枠を確保する。先に小さい写真が失敗しても、後の画像で回復できる。
export function printCoverPhoto(frame,url) {
  const image=frame.querySelector("img"), wait=frame.querySelector(".fb-photo-wait");
  const reveal=()=>{
    const available=image.naturalWidth>0;
    image.hidden=!available;
    frame.classList.toggle("printed",available);
    wait.setAttribute("aria-hidden",String(available));
    if(!available)wait.textContent="写真を読み込めませんでした";
  };
  image.onload=image.onerror=reveal;
  showWalkPhoto(image,url,"large");
  if(image.complete && image.naturalWidth)reveal();
}
