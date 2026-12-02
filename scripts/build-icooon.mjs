// ICOOON MONO の動物・生き物の絵を、公開してよい形に作り直す。
//
// ICOOON MONO は「素材そのものの再配布」を禁止している。そこで、元の SVG は手元の icon-src/icooon/ にだけ置き
// （.gitignore で GitHub に送らない）、公開するのは次の形だけにする。
//   1. 1枚 64px の小さな白黒の画像にする（拡大すると粗くなるので、素材の代わりには使えない）
//   2. 全部を1枚に並べ、中身を混ぜて（スクランブル）画像として開けないファイル assets/m.dat にする
//   3. 表示するときだけ icons.js がメモリの中で元に戻し、ボタンの形の型（マスク）として使う
//
// 使い方（手元の PC で。Chrome が必要）: node scripts/build-icooon.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const ROOT = resolve(import.meta.dirname, "..");
const SRC = join(ROOT, "icon-src", "icooon");
const CELL = 64; // 1つの絵の大きさ（px）
// 並べる順番。icons.js の MONO と同じ順にする
const NAMES = ["cow", "horse", "bear", "deer", "eagle", "bug", "spider", "snake", "frog", "snail", "mushroom", "bird", "fox", "sakura", "wheat", "butterfly", "drop", "pine", "hanger"];

const CHROME = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find((p) => existsSync(p));
if (!CHROME) throw new Error("Chrome（または Edge）が見つかりません");

// 白い背景に黒で描いた絵を、横一列に並べたページを作る
const cells = NAMES.map((n, i) => {
  const svg = readFileSync(join(SRC, `${n}.svg`), "utf8")
    .replace(/<\?xml[^>]*>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>/g, "")
    .replace(/fill:#[0-9a-fA-F]{3,6}/g, "fill:#000");
  return `<div style="position:absolute;left:${i * CELL + 4}px;top:4px;width:${CELL - 8}px;height:${CELL - 8}px">${svg.replace("<svg", '<svg width="100%" height="100%"')}</div>`;
}).join("");
const work = join(tmpdir(), `icooon-${process.pid}`);
mkdirSync(work, { recursive: true });
const page = join(work, "sheet.html");
const png = join(work, "sheet.png");
writeFileSync(page, `<!doctype html><html><body style="margin:0;background:#fff;overflow:hidden">${cells}</body></html>`);
const width = NAMES.length * CELL;
execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
  `--window-size=${width},${CELL}`, `--screenshot=${png}`, `file:///${page.replace(/\\/g, "/")}`], { stdio: "ignore" });

// 中身を混ぜる（icons.js の unscramble と同じ手順で元に戻す）
const bytes = readFileSync(png);
let s = 0x9e3779b9;
const out = Buffer.alloc(bytes.length);
for (let i = 0; i < bytes.length; i++) {
  s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
  out[i] = bytes[i] ^ (s & 255);
}
mkdirSync(join(ROOT, "assets"), { recursive: true });
writeFileSync(join(ROOT, "assets", "m.dat"), out);
rmSync(work, { recursive: true, force: true });
console.log(`assets/m.dat: ${NAMES.length} 個（${CELL}px）、${out.length} バイト`);
