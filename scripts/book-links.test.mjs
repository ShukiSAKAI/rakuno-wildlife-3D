import test from "node:test";
import assert from "node:assert/strict";
import { createBookLinks, recordCounts } from "../src/observations/book-links.js";
import { createFieldbookPages } from "../src/observations/fieldbook-pages.js";
import { samplePhoto } from "./photo-fixture.mjs";

const observation = () => ({
  name:"シラカンバ", id:1, photo:samplePhoto, user:"observer",
  obscured:false, photoRestricted:false, photoCredit:"no rights reserved",
});

function setup(from="index") {
  const o = observation();
  const state = {local:true, visible:true, registered:false, count:{pending:3, reported:1, selected:2}};
  const button = {dataset:{bookInvestigation:from}, focus(){state.focused = true;}};
  const nav = {scrollTop:145};
  const root = {
    hidden:false,
    querySelectorAll:()=>[button],
    querySelector:selector=>selector===".fb-sections"?nav:button,
  };
  const ui = {
    walk:{photo:key=>key==="first"?o:null},
    studyCounts:()=>state.count,
    studyHasPhoto:pic=>pic===o && !state.missing,
    showDetail(pic,reading) { state.detail = {pic,reading}; },
    openInvestigation(back,pic) {
      state.back = back;
      state.opened = {pic};
      return state.ok;
    },
  };
  const links = createBookLinks({
    ui, esc:x=>x.replaceAll("<","&lt;"), local:()=>state.local,
    photoAttrs:url=>`src="${url}"`,
    visible:()=>state.visible, registered:()=>state.registered,
    putBookAside() {
      root.hidden = true;
      nav.scrollTop = 0;
      return () => { root.hidden = false; state.restores = (state.restores || 0) + 1; };
    },
    setToc:open=>{state.toc = open;},
  });
  links.wire(root);
  return {state, o, root, nav, ui, links, click:()=>button.onclick({stopPropagation(){}})};
}

test("控えと報告の件数を分け、特別な依頼で選択中の写真を二重に数えない",()=>{
  assert.deepEqual(recordCounts({pending:8,reported:4,selected:3}),{pending:8,reported:4});
  assert.deepEqual(recordCounts({pending:-1,reported:Infinity}),{pending:0,reported:0});
  assert.deepEqual(recordCounts(),{pending:0,reported:0});
  const {links} = setup();
  assert.match(links.records(),/控え 3件/);
  assert.match(links.records(),/報告済み 1件/);
  for (const html of [links.records(),links.index(),links.ribbon()]) assert.match(html,/観察の記録/);
});

test("体験会や試し見では個人の控えや最初の一枚に触れない",()=>{
  const {state,ui,links,click} = setup("first");
  state.local = false;
  ui.walk.photo = ui.studyCounts = () => assert.fail("非表示時の個人記録の参照");
  assert.equal(links.records()+links.index()+links.ribbon(),"");
  click();
  assert.equal(state.opened,undefined);
});

test("避けた分類・伏せた写真・掲載できない写真をしおりに出さない",()=>{
  const {state,o,links,click} = setup("first");
  state.visible = false;
  assert.doesNotMatch(links.records(),/最初の一枚|シラカンバ/);
  state.visible = true;
  o.photoRestricted = true;
  assert.doesNotMatch(links.records(),/最初の一枚|シラカンバ/);
  o.photoRestricted = false;
  o.obscured = true;
  click();
  assert.equal(state.opened.pic,undefined);
  assert.equal(state.detail,undefined);
});

test("最初の一枚は同じ観察写真を開く。登録済みなら野帳からそのまま拡大できる",()=>{
  const {o,state,links,click} = setup("first");
  assert.match(links.records(),/最初の一枚/);
  click();
  assert.equal(state.opened.pic,o);
  state.back();
  state.registered = true;
  state.missing = true;
  click();
  assert.equal(state.detail.pic,o);
  assert.equal(state.detail.reading,true);
  assert.equal(state.restores,1);
});

test("図鑑が空でも控えにある写真を出典と一緒に見せ、別の写真では代用しない",()=>{
  const {links,state} = setup("first");
  const kept = links.records(true);
  assert.match(kept,/fb-kept-photo/);
  assert.match(kept,/シラカンバ/);
  assert.match(kept,/observer/);
  assert.match(kept,/CC0/);
  assert.match(kept,/写真の出典と利用条件/);
  state.missing = true;
  assert.doesNotMatch(links.records(true),/fb-kept-photo|シラカンバ/);
  assert.doesNotMatch(links.records(),/最初の一枚/);
  state.count = {pending:0,reported:0};
  assert.equal(links.records(true),"");
});

test("最初の写真に表示制限が加わったら、空の図鑑の説明にも名前が残らない",()=>{
  const walk = {photo:()=>observation()};
  const pages = createFieldbookPages({walk,esc:x=>x,canShowFirst:()=>false});
  assert.doesNotMatch(pages.firstPage(undefined,true),/シラカンバ|写真を開いた/);
  assert.match(pages.firstPage(undefined,true),/写真図鑑に残すには/);
});

test("観察の記録を閉じると元の目次の位置へ一度だけ戻れる",()=>{
  const {state,root,nav,click} = setup();
  click();
  assert.equal(root.hidden,true);
  state.back();
  state.back();
  assert.equal(root.hidden,false);
  assert.equal(state.restores,1);
  assert.equal(state.toc,true);
  assert.equal(nav.scrollTop,145);
  assert.equal(state.focused,true);
});

test("観察の記録を開けなかったときも元のページとボタンに戻る",()=>{
  const {state,root,click} = setup("ribbon");
  state.ok = false;
  click();
  assert.equal(root.hidden,false);
  assert.equal(state.restores,1);
  assert.equal(state.focused,true);
  assert.equal(state.toc,undefined);
});

test("写真表示と日記の主写真だけ大きい画像を選べる。文字の一覧は画像を読まない",()=>{
  const o = observation();
  const pages = createFieldbookPages({
    esc:x=>x, record:()=>o, saved:()=>false,
    photoAttrs:(url,sizes,limit)=>`sizes="${sizes}" data-limit="${limit}"`,
  });
  assert.match(pages.card(o.name,{large:true}),/88vw.*data-limit="large"/);
  assert.match(pages.card(o.name,{lead:true}),/86vw.*data-limit="large"/);
  assert.match(pages.card(o.name),/data-limit="medium"/);
  assert.doesNotMatch(pages.card(o.name,{textOnly:true}),/<img/);
  o.photoRestricted = true;
  assert.doesNotMatch(pages.card(o.name,{large:true}),/<img/);
});
