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
const {imports}=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
const mapped=new Set(Object.keys(imports).filter(key=>key.startsWith("./")&&imports[key].startsWith(key+"?v=")));
const imported = new Set();
const files=readdirSync(new URL("src/",dir),{recursive:true})
  .filter(n=>n.endsWith(".js")).map(n=>"src/"+n.replaceAll("\\","/"));
for(const entry of ["index.html","main.js",...files]){
  const url=new URL(entry,dir);
  const code=readFileSync(url,"utf8");
  for(const [,ref] of code.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*)["'](\.{1,2}\/[^"']+\.js)["']/g)){
    const target=new URL(ref,url);
    if(!target.href.startsWith(dir.href))throw Error("範囲外の参照 "+entry+" → "+ref);
    imported.add("./"+target.href.slice(dir.href.length));
  }
}
const missing = [...imported].filter((n) => !mapped.has(n)).sort();
if (missing.length) {
  console.error(`index.html の import map に足りないモジュール: ${missing.join(", ")}\n"./名前.js": "./名前.js?v=..." の行を足してから、もう一度実行してください。`);
  process.exit(1);
}
if(process.argv.includes("--check")){
  console.log("読み込み先を確認しました",imported.size);
  process.exit(0);
}
const next = html.replace(/\?v=[\w-]+/g, `?v=${v}`);
writeFileSync(file, next);
console.log(`version: ${v} (${(html.match(/\?v=[\w-]+/g) || []).length} places)`);
