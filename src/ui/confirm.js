// 大事な操作の前に出す確認の窓。下からせり上がる窓（sheet.js）の形。
// 使い方: if (!await askConfirm(confirmCopy("leaveRoom"))) return;
import { closeSheet, resetSheet, swipeToClose } from "./sheet.js";
import { confirmHost, createConfirmGate } from "./confirm-gate.js";

let el, backdrop, title, body, ok, cancel, asked, returnFocus;
const gate = createConfirmGate(() => {
  asked = null;
  removeEventListener("keydown", keys, true);
  closeSheet(el, () => { backdrop.hidden = true; });
  backdrop.classList.add("closing");
  document.dispatchEvent(new Event("confirmclosed"));
  if (returnFocus?.matches("button, [tabindex]")) returnFocus.focus({ preventScroll: true });
  returnFocus = null;
});

function build() {
  backdrop = document.createElement("div");
  backdrop.className = "confirm-backdrop";
  backdrop.hidden = true;
  el = document.createElement("section");
  el.className = "sheet confirm-sheet";
  el.hidden = true;
  el.setAttribute("role", "alertdialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "confirm-title");
  el.setAttribute("aria-describedby", "confirm-body");
  el.innerHTML = `<div class="sheet-grip" aria-hidden="true"></div>
    <h2 id="confirm-title"></h2><p id="confirm-body"></p>
    <div class="confirm-buttons"><button type="button" data-confirm="no"></button><button type="button" data-confirm="yes"></button></div>`;
  [title, body] = [el.querySelector("h2"), el.querySelector("p")];
  [cancel, ok] = el.querySelectorAll("button");
  el.addEventListener("click", e=>e.stopPropagation());
  cancel.onclick = () => asked?.settle(false);
  ok.onclick = () => asked?.settle(true);
  backdrop.onclick = () => asked?.settle(false);
  swipeToClose(el, "h2", () => asked?.settle(false));
}

// 窓を開いている間は、キー操作を試合や散歩に渡さない（Esc で閉じる）
function keys(e) {
  if (!asked) return;
  if (e.key === "Escape") { e.preventDefault(); asked.settle(false); }
  else if (e.key === "Tab") {
    e.preventDefault();
    (document.activeElement === cancel ? ok : cancel).focus({preventScroll:true});
  } else if ((e.key === "Enter" || e.key === " ") && (e.repeat || !el.contains(document.activeElement))) e.preventDefault();
  e.stopImmediatePropagation();
}

export const confirming=()=>!!asked;
export function askConfirm({ title: heading, body: text, ok: yes, cancel: no = "やめる", danger = false, signal } = {}) {
  if (!el) build();
  const next = gate.open(signal);
  if (signal?.aborted) return next.answer;
  asked = next;
  returnFocus = document.activeElement;

  title.textContent = heading;
  body.textContent = text;
  ok.textContent = yes;
  cancel.textContent = no;
  ok.classList.toggle("danger", danger);
  confirmHost(document.querySelectorAll("dialog"), document.body).append(backdrop, el);
  resetSheet(el);
  backdrop.classList.remove("closing");
  backdrop.hidden = false;
  el.hidden = false;
  document.dispatchEvent(new Event("confirmopened"));
  addEventListener("keydown", keys, true);
  cancel.focus({ preventScroll: true });
  return next.answer;
}
