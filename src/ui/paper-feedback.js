import { motionPreference } from "./motion.js";
// キーボードとゲーム内の丸いカーソルには :active が届かない。押す時に読み上げや入力を待たせない。
export function installPaperFeedback() {
  const reduce = motionPreference;
  const moving = new WeakMap();
  document.addEventListener("click", event => {
    if (reduce.matches || event.detail !== 0 && event.isTrusted) return;
    const b = event.target.closest?.("button, summary, [role=button]");
    if (!b || !b.animate || b.matches(":disabled,[aria-disabled=true]") ||
        b.closest("[inert],.name-tag,.fb-cover-turning,#stick")) return;
    moving.get(b)?.cancel();
    const bounce = b.animate([
      { scale:"1" }, { scale:".96", offset:.32 }, { scale:"1.012", offset:.76 }, { scale:"1" },
    ], {duration:210, easing:"ease-out"});
    moving.set(b, bounce);
  }, true);
}
