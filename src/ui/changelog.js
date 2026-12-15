// 更新履歴（CHANGELOG.md）を読み込み、スタート画面のバージョン表示とモーダルを動かす。
// 履歴の追加は CHANGELOG.md だけを更新すれば、画面のバージョン番号も自動で最新になる。

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// CHANGELOG.md の見出し・箇条書きをシンプルな HTML に変換する
function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inList = false;
  const closeList = () => { if (inList) { out.push("</ul>"); inList = false; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^#\s+/.test(line)) continue; // ページタイトルはモーダルの見出しで出す
    if (/^##\s+/.test(line)) {
      closeList();
      out.push(`<h3>${esc(line.replace(/^##\s+/, ""))}</h3>`);
    } else if (/^###\s+/.test(line)) {
      closeList();
      out.push(`<h4>${esc(line.replace(/^###\s+/, ""))}</h4>`);
    } else if (/^\s*-\s+/.test(line)) {
      if (!inList) { out.push("<ul>"); inList = true; }
      const nested = /^\s{2,}-/.test(line);
      const text = line.replace(/^\s*-\s+/, "").replace(/`([^`]+)`/g, "<code>$1</code>");
      out.push(`<li${nested ? ' class="cl-sub"' : ""}>${esc(text).replace(/&lt;code&gt;(.*?)&lt;\/code&gt;/g, "<code>$1</code>")}</li>`);
    } else if (line.trim()) {
      closeList();
      out.push(`<p>${esc(line.trim())}</p>`);
    }
  }
  closeList();
  return out.join("");
}

const btns = [...document.querySelectorAll(".ver-pill")];
if (btns.length) {
  let mdCache = "";
  let modal = null;
  let lastFocus = null;

  // 先頭の "## vX.Y.Z" から最新バージョンを取り出してボタンへ反映
  fetch("./CHANGELOG.md", { cache: "no-cache" })
    .then((r) => (r.ok ? r.text() : ""))
    .then((text) => {
      if (!text) return;
      mdCache = text;
      const m = text.match(/^##\s+(v[0-9]+\.[0-9]+\.[0-9]+)/m);
      if (m) btns.forEach((b) => { b.querySelector("span").textContent = m[1]; });
    })
    .catch(() => {});

  const closeModal = () => {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  };

  const openModal = async () => {
    lastFocus = document.activeElement;
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "changelog-modal";
      modal.className = "cl-backdrop";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "cl-title");
      modal.innerHTML = `<div class="cl-card">
        <div class="cl-head"><h2 id="cl-title">更新履歴</h2><button type="button" class="cl-close" aria-label="閉じる">×</button></div>
        <div class="cl-body" id="cl-body"><p>読み込み中...</p></div>
      </div>`;
      modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
      modal.querySelector(".cl-close").addEventListener("click", closeModal);
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) closeModal(); });
      document.body.appendChild(modal);
    }
    modal.hidden = false;
    const body = modal.querySelector("#cl-body");
    if (!mdCache) {
      try {
        const r = await fetch("./CHANGELOG.md", { cache: "no-cache" });
        mdCache = r.ok ? await r.text() : "";
      } catch {
        mdCache = "";
      }
    }
    body.innerHTML = mdCache ? renderMarkdown(mdCache) : "<p>更新履歴を読み込めませんでした。</p>";
    modal.querySelector(".cl-close").focus();
  };

  btns.forEach((b) => b.addEventListener("click", openModal));
}
