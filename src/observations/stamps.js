import {writeProgress} from "../progress/write.js";
// スタンプ帳（シオリさんのお願い1のお礼）。名前の付いた場所に行くとスタンプが押され、野帳の「スタンプ」のページに並ぶ。
// 場所の一覧（spots）は main.js が地図から作る: [{ id, name, icon, pts: [[x, z], ...], r }]
import { icon } from "../ui/icons.js";

const SAVE_KEY = "stamps";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// (x, z) が範囲に入っている、まだ押していない場所（なければ null）
export function stampHere(spots, x, z, got) {
  return spots.find((s) => !got[s.id] && s.pts.some(([px, pz]) => Math.hypot(x - px, z - pz) < s.r)) || null;
}
export const allStamped = (spots, got) => spots.length > 0 && spots.every((s) => got[s.id]);

// api: { owned() → スタンプ帳を持っているか, spots() → 場所の一覧, showToast(text, ms), onStamp() }
export function createStamps(api) {
  let got = {};
  try { got = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { got = {}; }
  const persist = () => { writeProgress({[SAVE_KEY]:JSON.stringify(got)}); };
  const today = () => { const d = new Date(); return `${d.getMonth() + 1}/${d.getDate()}`; };

  // 歩いているあいだ、ときどき呼ぶ（スタンプ帳を持っていないときは押さない）
  function check(x, z) {
    if (!api.owned()) return;
    const s = stampHere(api.spots(), x, z, got);
    if (!s) return;
    got[s.id] = today();
    persist();
    const n = api.spots().filter((p) => got[p.id]).length, all = api.spots().length;
    api.showToast(`スタンプを押しました：${s.name}（${n}/${all}）`, 3200);
    api.onStamp?.();
  }

  // 野帳の「スタンプ」のページ
  function html() {
    const spots = api.spots(), n = spots.filter((s) => got[s.id]).length;
    return `<div class="st-page">
      <p class="st-lead">名前の付いた場所に行くと、スタンプが押されます。${n}/${spots.length}こ集めました。</p>
      <ul class="st-grid">${spots.map((s) => `<li class="st-cell${got[s.id] ? " on" : ""}">
        <span class="st-mark" aria-hidden="true">${icon(s.icon)}</span>
        <b>${esc(s.name)}</b><small>${got[s.id] ? `${esc(got[s.id])} に押した` : "まだ"}</small></li>`).join("")}</ul>
      ${n === spots.length ? `<p class="st-lead">全部集まりました。シオリさんに見せに行こう。</p>` : ""}
    </div>`;
  }

  return {
    check, html,
    get all() { return allStamped(api.spots(), got); },
    get got() { return api.spots().filter(s=>got[s.id]).length; },
    count: () => `${api.spots().filter((s) => got[s.id]).length}/${api.spots().length}`,
    // 開発者用: 全部押す・全部消す
    devFill(on) { got = on ? Object.fromEntries(api.spots().map((s) => [s.id, today()])) : {}; persist(); },
  };
}
