import { t, speciesName } from "../locale/i18n.js";
import { illustration } from "../ui/field-art.js";
import { photoLicense } from "../exploration/records.js";
import { credits } from "../exploration/elements.js";

// 写真図鑑の種数と、控え・報告の写真件数は別に表示する。特別な依頼で
// 選んだ写真は控えと重なるため、ここでは足さない。
export function recordCounts(counts) {
  const number = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
  return { pending: number(counts?.pending), reported: number(counts?.reported) };
}

export function createBookLinks({ui, esc, local, visible, registered, putBookAside, setToc, photoAttrs, art=illustration}) {
  const available = () => local() && typeof ui.openInvestigation === "function";
  const counts = () => recordCounts(ui.studyCounts?.());
  const observation = () => t("観察の記録");

  // 見本や別の種で置き換えず、今も表示できる最初の記録だけを開く。
  function firstPhoto() {
    if (!local()) return null;
    const o = ui.walk?.photo?.("first");
    if (!photoLicense(o) || !visible(o)) return null;
    // 最初の散歩は観察番号のみを持つ。写真が差し替わった場合に備え、
    // 報告済みの野帳か控えに同じ写真番号があることも確かめる。
    const inStudy = !!ui.studyHasPhoto?.(o);
    return inStudy || registered(o) ? {o, inStudy} : null;
  }
  function index() {
    if (!available()) return "";
    return `<button type="button" role="tab" aria-selected="false" aria-haspopup="dialog"
      data-book-investigation="index" class="fb-sec fb-sec-investigation">
      ${art("watch")}<span class="fb-sec-name">${observation()}</span></button>`;
  }
  function ribbon() {
    return available() ? `<button type="button" data-book-investigation="ribbon" aria-haspopup="dialog">
      ${art("watch")}${observation()}</button>` : "";
  }
  function records(gallery=false) {
    if (!available()) return "";
    const {pending, reported} = counts();
    if (gallery && !pending && !reported) return "";
    const photo = firstPhoto();
    const first = photo?.o;
    const bookmark = !gallery && first ?
      `<button type="button" data-book-investigation="first" aria-haspopup="dialog">
        <b>${t("最初の一枚")}</b><span translate="no">${esc(speciesName(first, first.name))}</span>
      </button>` : "";
    // 図鑑がまだ空でも、登録数に混ぜずに控えの写真を見返せる。
    const preview = gallery && photo?.inStudy && photoAttrs ?
      `<button type="button" class="fb-card fb-print fb-kept-photo" data-book-investigation="first" aria-haspopup="dialog">
        <span class="fb-frame">${art("photo")}<img data-preview="${esc(first.photo)}"
          ${photoAttrs(first.photo, "(max-width: 520px) 88vw, 410px", "large")} fetchpriority="high" alt=""></span>
        <b>${t("最初の一枚")}　<span translate="no">${esc(speciesName(first, first.name))}</span></b>
      </button>${credits([first])}` : "";
    return `<section class="fb-own-records"><h3>${t("自分の記録")}</h3>
      ${bookmark}${preview}
      <button type="button" data-book-investigation="cover" aria-haspopup="dialog">
        ${art("watch")}<b>${observation()}</b>
        <span><small>${t("控え {count}件", {count:pending})}</small><small>${t("報告済み {count}件", {count:reported})}</small></span>
      </button></section>`;
  }
  function wire(root) {
    for (const button of root.querySelectorAll("[data-book-investigation]")) {
      button.onclick = e => {
        e.stopPropagation();
        if (root.hidden || !available()) return;
        const from = button.dataset.bookInvestigation;
        const first = from === "first" ? firstPhoto() : null;
        if (first && !first.inStudy && ui.showDetail) {
          ui.showDetail(first.o, true);
          return;
        }
        // 目次から来たときは、開いた目次の同じ行に戻す。
        const scroll = root.querySelector(".fb-sections")?.scrollTop;
        const restore = putBookAside();
        let returned = false;
        function back() {
          if (returned) return;
          returned = true;
          restore();
          if (from === "index") {
            setToc(true);
            const nav = root.querySelector(".fb-sections");
            if (nav && Number.isFinite(scroll)) nav.scrollTop = scroll;
          }
          const link = root.querySelector(`[data-book-investigation="${from}"]`);
          link?.focus({preventScroll:true});
        }
        if (ui.openInvestigation(back, first?.o) === false) back();
      };
    }
  }
  return {index, ribbon, records, wire};
}
