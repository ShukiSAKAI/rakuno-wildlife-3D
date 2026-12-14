// 窓の中で確認する。マウスの固定や、読んでいる説明の位置は変えない。
const prompts = {
  intro:["支度をとばして、歩く練習から始める？","とばす"],
  alone:["練習をせずに歩く？ あとで設定から練習できるよ。","ひとりで歩く"],
  pause:["練習を中断する？ 設定の「シオリさんと練習」から戻れるよ。","中断する"],
  skip:["この操作をとばして次へ進む？","とばす"],
  quest:["依頼の練習をとばす？ あとで目次からやってみよう。","とばす"],
  help:["操作の一覧を閉じる？","閉じる"],
  index:["練習の目次を閉じる？","閉じる"]
};
export function guideConfirm(host, touch) {
  const box = document.createElement("div");
  box.className = "guide-confirm";
  box.setAttribute("role","group");
  box.innerHTML = '<strong role="status"></strong><div><button type="button" class="keep"></button><button type="button" class="leave"></button></div>';
  const keep = box.querySelector(".keep"), leave = box.querySelector(".leave");
  let action, previous, opened;
  function reset() {
    if (!action) return;
    action = null;
    window.removeEventListener("keydown",handle,true);
    box.remove();
    if (previous?.isConnected) previous.focus({preventScroll:true});
  }
  function accept() {
    // 「あとで」を連打した二度目のタップは決定に使わない。
    if (!action || performance.now() - opened < 350) return;
    const run = action;
    reset();
    run();
  }
  function handle(e) {
    if (!box.getClientRects().length || e.isComposing || e.keyCode === 229 ||
        e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea, select, [contenteditable=true]")) return;
    if (e.code === "Tab") {
      e.preventDefault();
      (document.activeElement === keep ? leave : keep).focus();
      return;
    }
    if (!["Escape","Enter","Space","KeyX","KeyZ","KeyH","KeyY","Slash"].includes(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === "KeyY" || (["Enter","Space"].includes(e.code) && e.target === leave)) accept();
    else reset();
  }
  keep.onclick = reset;
  leave.onclick = accept;
  box.addEventListener("click",e=>e.stopPropagation());
  return {
    get open() { return !!action; },
    reset,
    ask(run, kind = "pause") {
      if (action) return;
      const [question,label] = prompts[kind];
      previous = host.contains(document.activeElement) ? document.activeElement : null;
      opened = performance.now();
      action = run;
      box.querySelector("strong").textContent = question;
      box.setAttribute("aria-label",question);
      keep.textContent = (touch ? "" : "Esc　") + (kind==="pause" || kind==="skip" ? "続ける" : "戻る");
      leave.textContent = (touch ? "" : "Y　") + label;
      if (host.matches("details")) host.querySelector("summary").after(box);
      else host.prepend(box);
      keep.focus({preventScroll:true});
      window.addEventListener("keydown",handle,true);
    }
  };
}
