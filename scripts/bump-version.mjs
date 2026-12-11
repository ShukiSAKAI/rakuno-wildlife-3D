// index.html の版番号（?v=...）を、今の日時に書き換える。公開ページを更新する前に実行する。
//   node scripts/bump-version.mjs
// ブラウザは同じ URL のファイルをキャッシュから読むので、版番号を変えて新しいファイルを読ませる。
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const file = new URL("../index.html", import.meta.url);
const d = new Date();
const pad = (n) => String(n).padStart(2, "0");
const v = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}`;
const html = readFileSync(file, "utf8");

// import map に載っていない自作モジュールがあると、?v= が付かず、古いキャッシュが読まれて起動に失敗する。
// 足し忘れがあれば、版番号を書き換える前に止める。
const dir = new URL("../", import.meta.url);
const mapped = new Set([...html.matchAll(/"\.\/([\w-]+\.js)":/g)].map((m) => m[1]));
const imported = new Set();
for (const f of readdirSync(dir).filter((n) => n.endsWith(".js"))) {
  for (const m of readFileSync(new URL(f, dir), "utf8").matchAll(/(?:from|import\()\s*"\.\/([\w-]+\.js)[^"]*"/g)) imported.add(m[1]);
}
const missing = [...imported].filter((n) => !mapped.has(n)).sort();
if (missing.length) {
  console.error(`index.html の import map に足りないモジュール: ${missing.join(", ")}\n"./名前.js": "./名前.js?v=..." の行を足してから、もう一度実行してください。`);
  process.exit(1);
}
const next = html.replace(/\?v=[\w-]+/g, `?v=${v}`);
writeFileSync(file, next);
console.log(`version: ${v} (${(html.match(/\?v=[\w-]+/g) || []).length} places)`);
