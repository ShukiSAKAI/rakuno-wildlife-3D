// 画面と中継で別の札を使わないように、手元の試遊はこのPC内の部屋に分ける。
const local = new Set(["127.0.0.1", "localhost", "[::1]"]);
const devRelay = "ws://127.0.0.1:8787/ws";

export function walkRelay({hostname, search}, trialPort, published) {
  const selected = new URLSearchParams(search).get("relay");
  if (!local.has(hostname)) return selected || published;

  // 比較用のページが指定した中継は、URLの変更や再読み込みでも優先する。
  if (trialPort != null) {
    return /^[1-9]\d{0,4}$/.test(trialPort) && Number(trialPort) <= 65535
      ? "ws://127.0.0.1:" + trialPort + "/ws" : devRelay;
  }
  if (!selected) return devRelay;
  try {
    const u = new URL(selected);
    if (local.has(u.hostname) && ["ws:", "wss:"].includes(u.protocol) &&
        !u.username && !u.password && u.pathname === "/ws" && !u.search && !u.hash) return u.href;
  } catch { /* 入力に誤りがあっても散歩は続けられる。 */ }
  return devRelay;
}
