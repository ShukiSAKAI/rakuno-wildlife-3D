import { icon } from "./icons.js";
import { closeSheet, swipeToClose } from "./sheet.js";

export function createDevChecks({ quests, exhibition, escapeHtml }) {
  // 204: 開発者用の点検。窓の中の文字が、窓の外にはみ出していないか・隠れて切れていないかを数える
  function overflowsIn(root) {
    const found = [];
    for (const el of root.querySelectorAll("*")) {
      // 文字を直接持つものだけを見る（写真の枠などは数えない）
      if (!el.offsetParent || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      // 横にずらして見る欄の中は数えない。いちばん近い「はみ出しを隠す枠」を探す
      let sc = el.parentElement, clip = root, skip = false;
      while (sc && sc !== root) {
        const ox = getComputedStyle(sc).overflowX;
        if ((ox === "auto" || ox === "scroll") && sc.scrollWidth > sc.clientWidth + 1 && sc.scrollHeight <= sc.clientHeight + 4) { skip = true; break; } // 横にずらして見る欄（選んでいないタブを少し下げる見た目の数 px は、縦のはみ出しに数えない）
        if (ox !== "visible" && sc.scrollWidth > sc.clientWidth * 1.5) { skip = true; break; } // 何枚も横に並べてめくる枠
        if (ox !== "visible" && clip === root) clip = sc;
        sc = sc.parentElement;
      }
      if (skip) continue;
      const r = el.getBoundingClientRect(), b = clip.getBoundingClientRect(), cs = getComputedStyle(el);
      if (r.right <= b.left || r.left >= b.right) continue; // まるごと隠れているもの（めくる前のスライドなど）
      const cut = r.right > b.right + 4 || r.left < b.left - 4;
      const ellipsis = el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 4; // 文字が自分の枠からあふれている
      if (cut || ellipsis) found.push(`${el.tagName.toLowerCase()}${typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/)[0] : ""}「${el.textContent.trim().slice(0, 14)}」`);
    }
    return found;
  }
  async function checkTextSizes() {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const sizes = [["小", 0.9], ["標準", 1], ["大", 1.15], ["特大", 1.3]], rows = [];
    const pages = ["cover", "diary", "zukan", "season", "study", "go", "bingo", "rank", "stamp", "join", "new"];
    const paths = ["team","study/week","study/ten","letters","clubs"];
    const root=document.documentElement, text=root.style.getPropertyValue("--read-size");
    const active=root.hasAttribute("data-text-size");
    root.setAttribute("data-check-paper","");
    try {
      for (const [label, v] of sizes) {
        root.style.setProperty("--read-size", String(v));
        root.toggleAttribute("data-text-size",v!==1);
        for (const sec of [...pages,...paths]) {
          if (paths.includes(sec)) quests.notebook.show(sec);
          else quests.openBookAt(sec);
          await wait(250);
          const book = document.getElementById("fieldbook");
          const owner = book.dataset.desk ? book.getAttribute("aria-label") : "野帳";
          const f = overflowsIn(book);
          if (f.length) rows.push(`${label}・${owner}「${sec}」　${f.length}か所（${f.slice(0, 3).join("、")}）`);
        }
        quests.close();
        exhibition.open(); await wait(400);
        const ex = document.getElementById("exhibit");
        const home = overflowsIn(ex);
        if (home.length) rows.push(label + "・掲示板の表紙　" + home.length + "か所");
        // 別の画面に移る行は開かず、掲示板の中で切り替わるタブを点検する。
        for (const id of ["exhibit", "pairs", "aliens", "experts"]) {
          const tab = ex.querySelector(`[data-board="${id}"]`); if (!tab) continue;
          const name = tab.textContent.trim();
          tab.click(); await wait(500);
          const f = overflowsIn(ex);
          if (f.length) rows.push(`${label}・掲示板「${name}」：${f.length}か所（${f.slice(0, 3).join("、")}）`);
        }
        exhibition.close();
      }
    } finally {
      root.removeAttribute("data-check-paper");
      root.style.setProperty("--read-size",text);
      root.toggleAttribute("data-text-size",active);
    }
    return `${rows.length ? `<ul>${rows.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>` : "<p>はみ出し・切れは見つかりませんでした。</p>"}
      <small>野帳、先輩への相談、掲示板、班のしおりを、小・標準・大・特大で調べました。横にずらして見る欄の中は数えていません。</small>`;
  }
  // 開発者用の結果の窓（点検の結果・バッジの段階の表など）
  function showDevReport(title, html) {
    document.querySelector(".dev-report")?.remove();
    const out = document.createElement("dialog");
    out.className = "sheet dev-report";
    out.setAttribute("aria-labelledby", "dev-report-title");
    out.innerHTML = `<header><h2 id="dev-report-title">${escapeHtml(title)}</h2>
      <button type="button" class="dev-report-close" aria-label="閉じる">${icon("close")}</button></header>
      <div class="dev-report-body">${html}</div>`;
    const close = () => closeSheet(out, () => { out.close(); out.remove(); });
    out.querySelector(".dev-report-close").onclick = close;
    out.oncancel = (ev) => { ev.preventDefault(); close(); };
    swipeToClose(out, "header", close);
    document.body.append(out);
    out.showModal();
  }

  return { checkTextSizes, showDevReport };
}
