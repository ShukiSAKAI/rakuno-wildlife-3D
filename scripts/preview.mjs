// 手元の確認用サーバー: コミット・プッシュの前に、手元の変更を PC と同じ Wi-Fi のスマホで、開発者モードで試す。
// 使い方: プロジェクトのフォルダの preview.cmd をダブルクリック（または node scripts/preview.mjs）。止めるときは、開いた黒い窓を閉じる
// - ファイルを読むだけ。受け取り（アップロード）はしない
// - 合言葉のファイル（.dev-token）・ICOOON MONO の元の素材（icon-src/）・Git の中身などは見せない
// - 合言葉は .dev-token（Git に入れない）から読み、開発者モードで開く URL を表示する
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
import { exec } from "node:child_process";
import { createHash } from "node:crypto";

// ふだんはこの PC からしか開けない（127.0.0.1）。大学などの共用の Wi-Fi で、ほかの人に作業中のページを見られないように。
// 同じ Wi-Fi のスマホで試すときだけ、--lan を付けて起動する（preview-lan.cmd）。自宅など信頼できる Wi-Fi でだけ使う
const LAN = process.argv.includes("--lan");
// 原稿の試し読みは専用の起動時だけ。LAN 公開とは併用しない。
const guidePreview = !LAN && process.argv.includes("--shiori");
const FIRST_PORT = 8001; // 使われていたら、8002、8003… と空いている番号を探す
const MARK = "rakuno-preview"; // 確認用サーバーの目印（もう動いているかを見分ける）
const ROOT = fileURLToPath(new URL("..", import.meta.url));
// どのフォルダのサーバーかの目印。main とアバター用など、別のフォルダのプレビューは別の番号で同時に動かす
const FOLDER = createHash("sha1").update(guidePreview ? ROOT + ":shiori" : ROOT).digest("hex").slice(0, 8);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png",
  ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".dat": "application/octet-stream", ".mp4": "video/mp4", ".webp": "image/webp", ".mp3": "audio/mpeg", ".wav": "audio/wav" };
// 見せない場所（先頭の名前）。"." で始まる名前（.git・.dev-token など）も見せない
const HIDDEN = new Set(["icon-src", "server", "node_modules", "promo", "scripts"]);

const tokenFile = join(ROOT, ".dev-token");
const token = existsSync(tokenFile) ? readFileSync(tokenFile, "utf8").trim() : "";
const dev = token ? `?dev=${encodeURIComponent(token)}` : "";
const openBrowser = (port) => { if (process.platform === "win32" && !process.argv.includes("--no-open")) exec(`start "" "http://localhost:${port}/${dev}"`); };

const server = createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405).end(); return; }
  try {
    const url = new URL(req.url, "http://localhost");
    if (guidePreview && url.pathname === "/shiori-local" &&
        /^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host || "") &&
        req.headers["x-shiori-preview"] === "1") {
      const raw = await readFile(join(ROOT, ".shiori-drafts", "guide.json"));
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
        .end(req.method === "HEAD" ? undefined : raw);
      return;
    }
    let p = normalize(decodeURIComponent(url.pathname)).replace(/^([\\/])+/, "");
    if (!p || p.endsWith("/") || p.endsWith("\\")) p = join(p, "index.html");
    const parts = p.split(/[\\/]/);
    if (parts.some((x) => x.startsWith(".") || x === "..") || HIDDEN.has(parts[0])) { res.writeHead(404).end("not found"); return; }
    const file = join(ROOT, p);
    if (!file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) { res.writeHead(403).end(); return; }
    const body = await readFile(file);
    if (guidePreview) res.setHeader("X-Shiori-Preview", "1");
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": "no-store", "X-Preview": MARK, "X-Preview-Folder": FOLDER }).end(req.method === "HEAD" ? undefined : body);
  } catch {
    res.writeHead(404).end("not found");
  }
});

// 番号がもう使われているとき: 確認用サーバーがもう動いていれば、ブラウザで開くだけ。ほかのアプリなら、次の番号で起動する
async function start(port) {
  if (port > FIRST_PORT + 9) { console.log("  8001〜8010 番がすべて使われていて、起動できませんでした。ほかの黒い窓を閉じてから、もう一度開いてください。"); return; }
  try {
    const r = await fetch(`http://127.0.0.1:${port}/index.html`, { method: "HEAD", signal: AbortSignal.timeout(1500) });
    if (r.headers.get("x-preview") === MARK && r.headers.get("x-preview-folder") === FOLDER) {
      console.log("");
      console.log(`  確認用のページは、もう動いています（${port} 番）。ブラウザで開きました。`);
      console.log("  前に開いた黒い窓が残っています。止めるときは、その窓を閉じてください。この窓は閉じてかまいません。");
      console.log("");
      openBrowser(port);
      return;
    }
    return start(port + 1); // ほかのアプリか、別のフォルダのプレビューが使っている
  } catch { /* だれも使っていない */ }
  server.once("error", (e) => { if (e.code === "EADDRINUSE") start(port + 1); else throw e; });
  server.listen(port, LAN ? "0.0.0.0" : "127.0.0.1", () => {
  // この PC の、同じ Wi-Fi の中でのアドレス（192.168… など）
  // （WSL や Hyper-V の仮想のつなぎ方は、スマホからはつながらないので後ろに回す）
  const lan = Object.entries(networkInterfaces())
    .flatMap(([name, list]) => (list || []).map((n) => ({ name, ...n })))
    .filter((n) => n.family === "IPv4" && !n.internal && /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))\./.test(n.address))
    .sort((a, b) => /vEthernet|WSL|Hyper-V|VirtualBox|VMware/i.test(a.name) - /vEthernet|WSL|Hyper-V|VirtualBox|VMware/i.test(b.name));
  console.log("");
  console.log("  確認用のページを開きました（この窓を閉じると止まります）");
  console.log("");
  console.log(`  PC:      http://localhost:${port}/${dev}`);
  if (LAN) for (const n of lan) console.log(`  スマホ:  http://${n.address}:${port}/${dev}${dev ? "&" : "?"}touch=1　（${n.name}${/vEthernet|WSL|Hyper-V|VirtualBox|VMware/i.test(n.name) ? "。仮想のつなぎ方なので、スマホからは使えません" : ""}）`);
  else console.log("  この PC からだけ開けます（同じ Wi-Fi のほかの人やスマホからは開けません）。");
  console.log("");
  console.log(token ? "  開発者モードで開きます（合言葉は .dev-token から）。" : "  .dev-token がないので、開発者モードにはなりません。");
  if (LAN) {
    console.log("  スマホは、PC と同じ Wi-Fi につないで、上の「スマホ」の URL を開いてください。");
    console.log("  ※ 同じ Wi-Fi のだれでも作業中のページを開けます。合言葉も暗号化されずに流れるので、大学などの共用の Wi-Fi では使わないでください。");
    console.log("  はじめて起動したとき、Windows のファイアウォールの確認が出たら「プライベート ネットワーク」で許可してください。");
  } else console.log("  スマホでも試すときは、自宅など信頼できる Wi-Fi で preview-lan.cmd を使ってください。");
  console.log("  オンライン（みんなと一緒に歩く）は、スマホからの確認ではつながりません（公開ページと PC の localhost だけ許可しているため）。");
  console.log("");
  openBrowser(port);
  });
}
start(FIRST_PORT);
