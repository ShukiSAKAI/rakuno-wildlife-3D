// 端末側の「動きを減らす」を優先し、ゲーム内でも追加で選べるようにする。
const system = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
const root = globalThis.document?.documentElement;
let local = false;
try { local = !!JSON.parse(localStorage.getItem("uiPrefs"))?.reduceMotion; } catch { /* 保存しない端末 */ }
export const motionPreference = new EventTarget();
let previous;
function sync() {
  const reduced = local || !!system?.matches;
  if (previous === reduced) return;
  previous = reduced;
  motionPreference.matches = reduced;
  root?.classList.toggle("less-motion", reduced);
  motionPreference.dispatchEvent(Object.assign(new Event("change"), { matches: reduced }));
}
export function reduceGameMotion(value) { local = !!value; sync(); }
system?.addEventListener?.("change", sync);
sync();
