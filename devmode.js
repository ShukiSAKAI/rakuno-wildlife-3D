// 開発者モード: 鍵付きのもの（着替えの服・小物・色、ひみつの人）をすべて使えるようにする。
// 合言葉の入った URL（?dev=合言葉）を一度開くと、その端末で有効になる。?dev=off で切る。
// コードには合言葉から作ったハッシュだけを書く（合言葉そのものは書かない）ので、ほかの人は有効にできない。
const DEV_HASH = "161c37c2ae77967281d5fc27dc77b697f40949b6163b123724bd1d3b505eaba0";
const KEY = "devMode";

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// 有効なら true。URL の合言葉は確かめたあと、アドレス欄から消す（画面に残らないように）
export async function initDevMode() {
  if (!crypto?.subtle) return false; // https か localhost でないと使えない
  const params = new URLSearchParams(location.search);
  const given = params.get("dev");
  try {
    if (given === "off") localStorage.removeItem(KEY);
    else if (given && (await sha256(given)) === DEV_HASH) localStorage.setItem(KEY, given);
  } catch { /* 保存できなくても続ける */ }
  if (given !== null) {
    params.delete("dev");
    const q = params.toString();
    history.replaceState(null, "", location.pathname + (q ? `?${q}` : "") + location.hash);
  }
  // 保存してあるのは合言葉そのもの。開くたびにハッシュと照らし合わせる（ハッシュを書き込むだけでは有効にならない）
  try { const saved = localStorage.getItem(KEY); return !!saved && (await sha256(saved)) === DEV_HASH; } catch { return false; }
}
