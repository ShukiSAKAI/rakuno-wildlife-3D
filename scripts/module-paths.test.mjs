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

test("先読みする本編とデータに版番号の違いがなく、同じファイルを二度取得しない",()=>{
  const main=page.match(/import\("(\.\/main\.js\?v=[^"]+)"\)/)[1];
  const version=new URL(main,root).search;
  const preloads=[...page.matchAll(/<link rel="(?:modulepreload|preload)" href="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(preloads.filter(p=>p===main).length,1);
  const scripts=preloads.filter(p=>p.startsWith("./src/"));
  assert.equal(new Set(scripts).size,scripts.length);
  for (const url of scripts) assert.equal(url,imports[url.split("?")[0]],url+" の版番号");
  assert.ok(!scripts.some(url=>url.includes("/translations.js")));
  for (const prefix of ["three", "three/addons/"]) {
    const rootURL = new URL(imports[prefix]);
    const links = preloads.filter(ref => ref.startsWith(rootURL.origin + "/"));
    for (const ref of links) assert.equal(new URL(ref).pathname.split("/")[2],rootURL.pathname.split("/")[2]);
  }
  for(const ref of preloads.filter(p=>p.endsWith(".glb"))){
    const model = ref.split("/").at(-1).slice(0,-4);
    assert.equal(readFileSync(new URL(ref,root)).toString("ascii",0,4),"glTF");
    assert(read(new URL("src/world/woodland.js",root)).includes('model: "'+model+'"'));
  }
  for(const file of ["observations.json","campus-grid.bin","quests.json","landcover.json","boundary.json"]){
    assert.equal(preloads.filter(p=>p==="data/"+file+version).length,1);
  }
  assert.ok(!preloads.some(p=>/^data\/(osm|dem)\.json/.test(p)));
});
