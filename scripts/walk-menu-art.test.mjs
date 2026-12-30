import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { groups, spread, esc } from "../src/ui/feature-pages.js";
import { menuArtwork, menuFront, menuFooter } from "../src/ui/walk-menu-art.js";
import { foldKey, lookLabel } from "../src/ui/walk-shortcuts.js";
import { messages, koEs } from "../src/locale/translations.js";

test("散歩メニューのしおりが空でも八つの入口がある。しおりの文は文字として扱う", () => {
  const blank = menuFront(groups, null, esc);
  assert.doesNotMatch(blank, /data-continue|調査野帳|散歩の野帳/);
  const current = menuFront(groups, {title:"葉と<木>",label:'"鳥"を見る'}, esc);
  assert.equal(current.match(/data-continue/g).length, 1);
  assert.match(current, /葉と&lt;木&gt;/);
  assert.match(current, /&quot;鳥&quot;を見る/);
  for (const front of [blank,current]) {
    const ids = [...front.matchAll(/data-group="(\d+)"/g)].map(m => Number(m[1]));
    assert.deepEqual(ids, groups.map(([, , id]) => id));
    for (const [,path] of front.matchAll(/src="([^"]+)"/g)) {
      assert.match(path, /^assets\/illustrations\//);
      assert.ok(existsSync(new URL("../"+path,import.meta.url)), path);
    }
  }
  assert.doesNotMatch(menuFooter(true,false), /<kbd>/);
  assert.match(menuFooter(false,false), /<kbd>Tab<\/kbd>/);
  assert.match(menuFooter(false,true), /<kbd>Esc<\/kbd>/);
});

test("行き先や遊び方にはそれぞれの絵を使い、相棒の姿は選択中の種類にそろえる", () => {
  const rows=Array.from({length:12},(_,i)=>({title:"項目"+i}));
  for (const [group,scene] of [[0,"avenue"],[2,"fields"],[3,"glade"],[7,"way"],[7,"page"]]) {
    const path="assets/illustrations/panel-"+scene+".webp";
    assert.ok(spread(group,rows,0,0,true).includes(path),path);
    assert.ok(existsSync(new URL("../"+path,import.meta.url)),path);
  }
  for (const n of [0,1,6]) {
    assert.ok(spread(6,rows,0,n,false).includes("assets/ui/mount-"+n+".webp"));
  }
});

test("身じたくから犬猫を選べる。犬猫の行を足しても従来の道具は同じ項目を開く", () => {
  const items = Array.from({length:5},(_,i) => ({title:"項目"+i}));
  const show = () => spread(6,items,0,0,false);
  const ids = html => [...html.matchAll(/data-item="(\d+)"/g)].map(m=>m[1]);
  const original = ids(show());
  assert.equal(original.length,5);
  items.push({title:"犬猫と歩く", note:"むぎと一緒", pets:true});
  const html = show();
  assert.match(html,/class="pg-action gp-pets" data-item="5"/);
  assert.match(html,/むぎと一緒/);
  assert.deepEqual(ids(html).filter(id=>id!=="5"),original);
  assert.equal(ids(html).length,6);
});

test("散歩の挿絵は手元にそろい、野帳の写真や分類の絵には従来の描画を使う", () => {
  for (const name of ["book","map","quest","watch","play","friends","gear","settings","album","camera","diary"]) {
    const src = menuArtwork(name).match(/src="([^"]+)"/)[1];
    assert.equal(src, "assets/illustrations/color-"+name+".webp");
    assert.ok(existsSync(new URL("../"+src,import.meta.url)));
  }
  for (const name of ["photo","lens","Animalia","Mammalia"]) assert.match(menuArtwork(name),/^<svg /);
  const css = readFileSync(new URL("../styles/illustrated-walk.css",import.meta.url),"utf8");
  for (const [,path] of css.matchAll(/url\("([^"]+)"\)/g)) {
    assert.match(path, /^\.\.\/assets\/illustrations\//);
    assert.ok(existsSync(new URL(path, new URL("../styles/",import.meta.url))),path);
  }
});

test("散歩できるときだけ9キーで近道を畳む。文字入力、班の会話、長押し中には反応しない", t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis,"document");
  const chat = {hidden:true};
  Object.defineProperty(globalThis,"document",{configurable:true,value:{getElementById:id=>id==="chat"?chat:null}});
  t.after(()=>{if (previous) Object.defineProperty(globalThis,"document",previous);else delete globalThis.document;});
  const accepts = (change,can=true) => foldKey({code:"Digit9",...change},()=>can);
  assert.ok(accepts({}));
  assert.ok(!accepts({},false));
  for (const key of ["repeat","altKey","ctrlKey","metaKey","shiftKey","defaultPrevented","isComposing"]) {
    assert.ok(!accepts({[key]:true}),key);
  }
  assert.ok(!accepts({keyCode:229}));
  assert.ok(!accepts({target:{closest:()=>true}}));
  assert.ok(!accepts({code:"Digit1"}));
  chat.hidden = false;
  assert.ok(!accepts({}));
});

test("操作一覧は実際に許可された見回し方を案内する", () => {
  assert.equal(lookLabel("drag",false),"右ドラッグ");
  assert.equal(lookLabel("move",true),"マウス移動");
  assert.equal(lookLabel("lock",true),"右ドラッグ");
  assert.equal(lookLabel("lock",false),"マウス移動");
});

test("散歩メニューと操作欄の見出しには六言語分の訳がある", () => {
  const cover = menuFront(groups,null,esc);
  const html = cover + menuFooter(false,true) + menuFooter(false,false);
  const words = html.replace(/<svg\b[\s\S]*?<\/svg>/g,"").split(/<[^>]*>/)
    .map(s=>s.trim()).filter(s=>/[ぁ-んァ-ヶ一-龠]/.test(s));
  for (const label of new Set([...words,"たたむ","操作","操作を表示","操作をたたむ","散歩の操作","記念撮影",
    "左の丸で歩く　右で見回す","操作一覧","見回す","マウス移動","右ドラッグ"])) {
    const text = [...(messages[label]||[]).slice(0,4),...(koEs[label] || messages[label]?.slice(4) || [])];
    assert.equal(text.length,6,label);
    assert.ok(text.every(s=>typeof s==="string" && s.trim()),label);
  }
});
