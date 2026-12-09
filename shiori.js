// 案内役のシオリさん。白樺並木の前に立ち、話しかけると窓が開く。
// 段階2では、あいさつと「操作の練習をもう一度」だけ。役割（今日のおすすめなど）は段階3でここに足す。
const TALKS_KEY = "shioriTalks";

// api: { startTutorial(full), panelOpened(), panelClosed(), tutorialDone() }
export function createShiori(api) {
  let talks = 0;
  try { talks = Number(localStorage.getItem(TALKS_KEY)) || 0; } catch { /* 読めなければ 0 */ }

  const el = document.createElement("div");
  el.id = "shiori";
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "シオリさん");
  document.body.append(el);
  for (const ev of ["click", "pointerdown", "mousedown", "touchstart", "wheel"]) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });

  function render(first) {
    const lines = first
      ? ["はじめまして。この大学で生き物を調べている、シオリです。",
        "キャンパスには、たくさんの人が見つけた生き物の記録があるよ。歩いて、名札を見つけて、野帳にためていこう。",
        "困ったら、いつでもこの白樺並木の前に来てね。"]
      : ["おかえりなさい。今日はどこを歩く？",
        "操作を忘れたら、ここで練習をやり直せるよ。"];
    el.innerHTML = `<div class="sh-head"><b>シオリさん</b><small>案内役</small>
        <button type="button" class="sh-close" aria-label="閉じる">×</button></div>
      ${lines.map((l) => `<p class="sh-line">${l}</p>`).join("")}
      <div class="sh-buttons">
        <button type="button" class="sh-tutorial">操作の練習をもう一度</button>
        <button type="button" class="sh-bye">またね</button>
      </div>`;
    el.querySelector(".sh-close").onclick = close;
    el.querySelector(".sh-bye").onclick = close;
    el.querySelector(".sh-tutorial").onclick = () => { close(); api.startTutorial(true); };
  }
  function open() {
    render(talks === 0);
    talks++;
    try { localStorage.setItem(TALKS_KEY, String(talks)); } catch { /* 保存できなくても続ける */ }
    el.hidden = false;
    el.scrollTop = 0;
    api.panelOpened?.();
  }
  function close() {
    if (el.hidden) return;
    el.hidden = true;
    api.panelClosed?.();
  }
  return {
    open, close,
    get isOpen() { return !el.hidden; },
    get talks() { return talks; },
    key(e) {
      if (el.hidden) return false;
      if (e.code === "Escape") { close(); e.preventDefault(); }
      return true;
    },
  };
}
