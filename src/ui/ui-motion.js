import { motionPreference } from "./motion.js";
// 画面を開き直したり、押す途中で項目が差し替わったりしても、操作そのものは待たせない。
// 位置決めに使っている transform とは別に、拡大率と沈み込みだけを動かす。
import { playUi } from "../audio/sounds.js";

// 実際の操作にだけ音を付ける。内部の click() やドラッグ、試合中の技では鳴らさない。
document.addEventListener("click", event => {
  if (!event.isTrusted && !(document.pointerLockElement && event.target.closest?.(".aim-over"))) return;
  const el = event.target.closest?.("button,summary");
  if (!el || el.disabled || el.getAttribute("aria-disabled")==="true") return;
  if (el.matches("[data-paper-back],[data-paper-close],.fb-close,.j-close,.q-close,.tag-close,.tag-return,#play,#bigmap-close") ||
      el.matches("summary") && el.parentElement.open ||
      el.matches("#t-more[aria-expanded=true],#hud-toggle[aria-expanded=true]")) playUi("back");
  else if (el.matches("#t-book,#pc-book,#t-quest,#journal-btn,.fb-open-cover,.fb-cover-photo,.fb-sec,.fb-menu,#tag-panel .tag-row")) playUi("page");
  else if (el.matches("#startup-next,#startup-continue,#t-more,#t-pause,#hud-toggle,#pc-settings,#t-view,#t-auto,#t-stop,#pick-toggle,#start .fold > summary")) playUi("open");
  else if (el.matches("[data-go-book],.fb-pills button,.fb-tabs button,.set-tabs button,.tu-fold,.tu-next,.tu-skip,.reading-switch button,[data-reading],.photo-choice,[data-how],.pictorial,.ol-tabs button,.fb-sec")) playUi("tap");
}, true);

const reduced = motionPreference;
const held = new Map();
const motions = new WeakMap();

function press(id, target) {
  if (reduced.matches || held.has(id)) return;
  const button = target.closest?.("button, summary, [role=button], .fb-card, #hint:not(:empty)")
    || target.closest?.("#t-more-menu label")?.control;
  if (!button || button.matches(":disabled, [aria-disabled=true]") || !button.animate) return;
  if (typeof id === "string" && document.pointerLockElement) return;
  const wide = button.offsetWidth > 128;
  const down = { scale: wide ? ".985" : ".93", translate: "0 2px" };
  motions.get(button)?.cancel();
  const motion = button.animate([{}, down], { duration: 76, easing: "ease-out", fill: "forwards" });
  motions.set(button, motion);
  held.set(id, { button, motion, down, wide });
}

function release(id, cancelled = false) {
  const item = held.get(id);
  if (!item) return;
  held.delete(id);
  const { button, motion, down, wide } = item;
  if (motions.get(button) !== motion) return;
  motion.cancel();
  if (cancelled || reduced.matches || !button.isConnected) return;
  // 短いタップでもいったん底まで沈めてから、わずかに行き過ぎて戻す。
  motions.set(button, button.animate([
    { ...down, easing: "cubic-bezier(.25,.7,.3,1)" },
    { scale: wide ? "1.003" : "1.015", translate: "0 -0.5px", offset: .62, easing: "ease-in-out" },
    { scale: "1", translate: "0 0" },
  ], { duration: 205 }));
}

function reset() {
  for (const id of held.keys()) release(id, true);
}
document.addEventListener("pointerdown", e => {
  if (e.button === 0) press(e.pointerId, e.target);
}, true);
document.addEventListener("pointerup", e => release(e.pointerId), true);
document.addEventListener("pointercancel", e => release(e.pointerId, true), true);
document.addEventListener("keydown", e => {
  if (!e.repeat && (e.key === " " || e.key === "Enter")) press(e.key, e.target);
}, true);
document.addEventListener("keyup", e => release(e.key), true);
window.addEventListener("blur", reset);
document.addEventListener("visibilitychange", reset);
reduced.addEventListener("change", reset);
