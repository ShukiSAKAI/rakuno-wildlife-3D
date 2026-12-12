// 散歩の通信とは別の接続。合言葉は入室時の一通だけで送る。
export function tagEndpoint(relay, origin, search = globalThis.location?.search) {
  const u = new URL(relay);
  const local = ["localhost","127.0.0.1","[::1]"];
  // 公開ページのリンクに埋め込んだ接続先へ合言葉を送らない。
  if (new URLSearchParams(search).has("relay") && !(local.includes(origin) && local.includes(u.hostname)))
    throw Error("接続先を確認してください");
  if (u.protocol !== "wss:" && !(u.protocol === "ws:" && local.includes(u.hostname) && local.includes(origin)))
    throw Error("接続先を確認してください");
  return u.origin + "/tag";
}

export function connectRoom({ relay, pass, name, rule, count, want, onMessage, fail }) {
  const socket = new WebSocket(tagEndpoint(relay, location.hostname));
  const hunt = rule === "hunt";
  const bytes = new TextEncoder();
  let closed = false;
  const deadline = setTimeout(() => lost("timeout"), 12000);
  function close() {
    closed = true;
    clearTimeout(deadline);
    socket.onopen = socket.onmessage = socket.onclose = null;
    socket.close();
  }
  function lost(reason) {
    if (closed) return;
    close();
    const errors = {
      full: "部屋が満員です。少し待ってから入り直してください。",
      busy: "この合言葉の部屋は試合中です。",
      timeout: "待ち時間が過ぎました。もう一度部屋に入ってください。",
      invalid: "入室できませんでした。名前と合言葉を確認してください。",
      update: "対戦のルールが一致しません。少し待ってからページを再読み込みしてください。ひとりで練習することもできます。",
      idle: "通信が途切れたため、部屋を退出しました。",
    };
    fail(errors[reason] || "部屋に接続できませんでした。ひとりで練習することもできます。");
  }
  socket.onopen = () => {
    socket.send(JSON.stringify({t:"join", v:2, name, pass, rule, count:hunt?0:count, want:hunt?false:want}));
    pass = "";
  };
  socket.onclose = () => lost("closed");
  socket.onmessage = ({data}) => {
    if (typeof data !== "string" || data.length > 1024 || bytes.encode(data).length > 1024) return lost("invalid");
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m.t !== "string") return;
    if (m.t === "error") return lost(m.reason);
    if (m.t === "lobby" || m.t === "start") {
      if (m.v !== 2) return lost("update");
      if ((hunt ? m.rule!=="hunt" : !["normal","grow"].includes(m.rule)) || !Array.isArray(m.players) || m.players.length>6 ||
          !m.players.every(p=>typeof p?.id==="string" && typeof p.name==="string") ||
          !m.players.some(p=>p.id===m.self)) return lost("invalid");
      if (m.t==="start" && (m.players.length<2 || !Array.isArray(m.onis) ||
          (hunt ? m.onis.length!==0 : !m.onis.length || m.onis.length>=m.players.length) ||
          !m.onis.every(id=>m.players.some(p=>p.id===id)))) return lost("invalid");
      clearTimeout(deadline);
    }
    onMessage(m);
  };
  return {
    close,
    move(pos) {
      if (socket.readyState!==1 || socket.bufferedAmount >= 2048) return false;
      socket.send(JSON.stringify({t:"move",...pos}));
      return true;
    },
  };
}
