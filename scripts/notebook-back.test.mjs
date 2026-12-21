// 野帳の紙面の中にある「戻る」の行き先：ほかの窓から開いたときは元の窓へ、たどってきたときは前のページへ。
import test from "node:test";
import assert from "node:assert/strict";
import { inPageBack, bingoEntryPoint } from "../src/exploration/back-route.js";

const page = (route, bookSec = "study", bookPage = null) => ({ bookSec, bookPage, notebook: { route, value: undefined } });

test("ほかの窓から開いて最初のページなら、開いた窓へ戻る", () => {
  assert.equal(inPageBack({ previous: undefined, origin: true, target: "study" }), "origin");
});

test("野帳の中で直接開いた最初のページなら、決められたページへ進む", () => {
  assert.equal(inPageBack({ previous: undefined, origin: false, target: "study" }), "target");
});

test("前のページが行き先と同じなら、履歴をさかのぼる", () => {
  assert.equal(inPageBack({ previous: page("study"), origin: true, target: "study" }), "history");
  assert.equal(inPageBack({ previous: page("team/inbox", "group"), origin: false, target: "team/inbox" }), "history");
});

test("区切りの目次から来たときも、行き先の目次と同じなら履歴をさかのぼる", () => {
  assert.equal(inPageBack({ previous: page("", "study"), origin: false, target: "study" }), "history");
  assert.equal(inPageBack({ previous: page("", "group"), origin: false, target: "team" }), "history");
});

test("前のページが別の場所なら、決められたページへ進む", () => {
  assert.equal(inPageBack({ previous: page("clubs", "group"), origin: true, target: "study" }), "target");
  assert.equal(inPageBack({ previous: page("", "study", "エゾリス"), origin: false, target: "study" }), "target");
});

test("日記や図鑑へ移る「戻る」も、ほかの窓から開いた最初のページなら開いた窓へ戻る", () => {
  assert.equal(inPageBack({ previous: undefined, origin: true, target: null }), "origin");
  assert.equal(inPageBack({ previous: page("souvenirs"), origin: true, target: null }), "target");
});

test("ビンゴの担当や遊び方を変えても、班や日記から来た道をたどれる",()=>{
  const board=page("bingo","bingo"), choices=page("bingo/setup","bingo"), play=page("bingo/new/race","bingo");
  assert.equal(bingoEntryPoint([]),0);
  assert.equal(bingoEntryPoint([board,choices,play]),0);
  assert.equal(bingoEntryPoint([page("team","group"),choices,play]),1);
  assert.equal(bingoEntryPoint([board,page("souvenirs"),board,page("bingo/slot","bingo")]),2);
  assert.equal(bingoEntryPoint([board,page("","bingo","ツユクサ"),board]),2);
});
