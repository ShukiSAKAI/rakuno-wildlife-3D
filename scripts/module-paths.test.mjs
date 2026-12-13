import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const read = url => readFileSync(url, "utf8");
const name = url => relative(fileURLToPath(root), fileURLToPath(url)).replaceAll("\\", "/");
const page = read(new URL("index.html", root));
const { imports } = JSON.parse(page.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);

test("起動ページと確認ページが読み込むスクリプトとスタイルが存在する", () => {
  for (const file of ["index.html", "avatar-check.html"]) {
    const html = read(new URL(file, root));
    for (const [, ref] of html.matchAll(/(?:src=|href=|import\()["']([^"']+\.(?:js|css)(?:\?[^"']*)?)["']/g)) {
      const url = new URL(ref, root);
      if (url.protocol === "file:") read(url);
    }
  }
});

test("本編の相対参照と版番号つきの読み込み先が一致する", () => {
  for (const [key, ref] of Object.entries(imports)) {
    if (!key.startsWith(".")) continue;
    const url = new URL(ref, root);
    assert.equal("./" + name(url), key);
    read(url);
  }
  const dir = new URL("src/", root);
  const modules = readdirSync(dir, { recursive:true }).filter(f => f.endsWith(".js"));
  for (const file of ["main.js", ...modules.map(f => "src/" + f)]) {
    const url = new URL(file, root);
    for (const [, ref] of read(url).matchAll(/(?:from\s+|import\s*\(?\s*)["'](\.{1,2}\/[^"']+\.js)["']/g)) {
      const key = "./" + name(new URL(ref, url));
      assert.ok(imports[key], file + " → " + key);
    }
  }
});
