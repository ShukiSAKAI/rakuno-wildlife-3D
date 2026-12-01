// index.html の版番号（?v=...）を、今の日時に書き換える。公開ページを更新する前に実行する。
//   node scripts/bump-version.mjs
// ブラウザは同じ URL のファイルをキャッシュから読むので、版番号を変えて新しいファイルを読ませる。
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../index.html", import.meta.url);
const d = new Date();
const pad = (n) => String(n).padStart(2, "0");
const v = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}`;
const html = readFileSync(file, "utf8");
const next = html.replace(/\?v=[\w-]+/g, `?v=${v}`);
writeFileSync(file, next);
console.log(`version: ${v} (${(html.match(/\?v=[\w-]+/g) || []).length} places)`);
