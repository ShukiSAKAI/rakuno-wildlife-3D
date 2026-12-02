// 開発者モード: 鍵付きのもの（着替えの服・小物・色、ひみつの人）をすべて使えるようにする。
// 合言葉の入った URL（?dev=合言葉）を一度開くと、その端末で有効になる。?dev=off で切る。
// コードには合言葉から作ったハッシュだけを書く（合言葉そのものは書かない）ので、ほかの人は有効にできない。
const DEV_HASH = "161c37c2ae77967281d5fc27dc77b697f40949b6163b123724bd1d3b505eaba0";
const KEY = "devMode";

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", data);
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  return sha256js(data);
}
// crypto.subtle は https か localhost でしか使えない。同じ Wi-Fi のスマホから http://192.168… で確かめるときのために、同じ計算を自前でする
function sha256js(bytes) {
  const K = [];
  for (let n = 2, c = 0; c < 64; n++) { let pr = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { pr = false; break; } if (pr) K[c++] = (Math.cbrt(n) % 1) * 2 ** 32 | 0; }
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const len = bytes.length, padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
  padded.set(bytes); padded[len] = 0x80;
  const bits = len * 8, dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 4, bits >>> 0); dv.setUint32(padded.length - 8, Math.floor(bits / 2 ** 32));
  const w = new Array(64), rot = (x, n) => (x >>> n) | (x << (32 - n));
  for (let i = 0; i < padded.length; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rot(w[t - 15], 7) ^ rot(w[t - 15], 18) ^ (w[t - 15] >>> 3), s1 = rot(w[t - 2], 17) ^ rot(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((v, k) => { H[k] = (H[k] + v) | 0; });
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
}

// 有効なら true。URL の合言葉は確かめたあと、アドレス欄から消す（画面に残らないように）
export async function initDevMode() {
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
