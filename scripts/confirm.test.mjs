// 大事な操作の前に出す確認の窓の文。見出し・説明・実行ボタンの言葉をそろえる。
import test from "node:test";
import assert from "node:assert/strict";
import { confirmCopy } from "../src/ui/confirm-copy.js";

test("試合の退出は、得点が残らないことを伝えて危険な操作として出す", () => {
  const c = confirmCopy("leaveMatch");
  assert.equal(c.title, "試合を退出しますか？");
  assert.equal(c.ok, "退出する");
  assert.equal(c.danger, true);
  assert.match(c.body, /得点は記録されません/);
});

test("名前が入る確認は、見出しに相手の名前を入れる", () => {
  assert.match(confirmCopy("kick", { name: "ユキ" }).title, /ユキ/);
  assert.match(confirmCopy("passHost", { name: "ソラ" }).title, /ソラ/);
});

test("文はすべて見出し・説明・実行ボタンを持ち、見出しは疑問の形で終わる", () => {
  for (const kind of ["leaveMatch", "leaveRoom", "kick", "passHost", "passAndLeave", "disband", "changeSettings",
    "resetQuests", "clearStamps", "deleteOutfit", "deleteCover", "deleteReplay", "dropPoster",
    "unfriend", "block", "devKick", "resetReading", "stopCourse", "reportPoster","stopTrial","dropDay","leaveGroup","clearFlag","forgetNote","publish","withdraw"]) {
    const c = confirmCopy(kind, { name: "ユキ" });
    assert.ok(c.title.endsWith("？"), kind);
    assert.ok(c.body.length > 0, kind);
    assert.ok(c.ok.length > 0, kind);
  }
});

test("消すと戻せない操作は、戻せないことを説明に書く", () => {
  for (const kind of ["resetQuests", "clearStamps", "deleteOutfit", "deleteCover", "deleteReplay"]) {
    assert.match(confirmCopy(kind, { name: "ユキ" }).body, /戻せません/, kind);
    assert.equal(confirmCopy(kind, { name: "ユキ" }).danger, true, kind);
  }
});

test("相手や保存物の名前が入る確認は、見出しにその名前を入れる", () => {
  for (const kind of ["deleteOutfit", "deleteCover", "unfriend", "block", "devKick"]) {
    assert.match(confirmCopy(kind, { name: "ユキ" }).title, /ユキ/, kind);
  }
});

test("知らない種類を頼んだら、書き忘れに気づけるよう例外にする", () => {
  assert.throws(() => confirmCopy("nope"));
});

import { createConfirmGate } from "../src/ui/confirm-gate.js";

test("実行を選ぶと true、やめると false で終わる", async () => {
  const gate = createConfirmGate();
  const a = gate.open();
  a.settle(true);
  assert.equal(await a.answer, true);
  const b = gate.open();
  b.settle(false);
  assert.equal(await b.answer, false);
});

test("別の確認を開いたら、前の確認は実行せずに終わる", async () => {
  const gate = createConfirmGate();
  const first = gate.open();
  const second = gate.open();
  assert.equal(await first.answer, false);
  second.settle(true);
  assert.equal(await second.answer, true);
});

test("開いている間に状態が変わって止められたら、実行せずに終わる", async () => {
  const gate = createConfirmGate();
  const stop = new AbortController();
  const asked = gate.open(stop.signal);
  stop.abort();
  assert.equal(await asked.answer, false);
  asked.settle(true);
  assert.equal(await asked.answer, false);
});

test("すでに止められていたら、開かずに実行しない", async () => {
  const gate = createConfirmGate();
  const asked = gate.open(AbortSignal.abort());
  assert.equal(await asked.answer, false);
});

test("終わったときに一度だけ閉じる合図を出す", async () => {
  let closed = 0;
  const gate = createConfirmGate(() => closed++);
  const asked = gate.open();
  asked.settle(true);
  asked.settle(false);
  await asked.answer;
  assert.equal(closed, 1);
});

import { confirmHost } from "../src/ui/confirm-gate.js";

test("最前面に開いた窓（showModal）があれば、確認の窓はその中に置く", () => {
  const body = { name: "body" };
  const shut = { matches: () => false };
  const first = { matches: (q) => q === ":modal" };
  const top = { matches: (q) => q === ":modal" };
  assert.equal(confirmHost([shut, first, top], body), top);
  assert.equal(confirmHost([shut], body), body);
  assert.equal(confirmHost([], body), body);
});
