// 大事な操作の前に出す確認の窓の文。見出し・説明・実行ボタンの言葉をそろえる。
import test from "node:test";
import assert from "node:assert/strict";
import { confirmCopy } from "../src/ui/confirm-copy.js";

test("発見の手紙は宛先と影響、取り消せないことを送信前に伝える", () => {
  const notice=confirmCopy("sendNote");
  assert.match(notice.body,/班の全員.*後から.*場所.*残し.*取り消せません/);
  assert.equal(notice.ok,"班に送る");
});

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

test("招待の送信は相手と遊びを明記し、班の移動は会話が消えることを伝える", () => {
  const send=confirmCopy("sendInvitation",{name:"ユキさん",what:"記念撮影"});
  assert.match(send.title,/ユキさん.*記念撮影/);
  assert.match(send.body,/1分/);
  const move=confirmCopy("changeGroup",{name:"ユキさん"});
  assert.match(move.title,/ユキさん/);
  assert.match(move.body,/会話が消えます/);
  assert.equal(move.danger,true);
});

test("文はすべて見出し・説明・実行ボタンを持ち、見出しは疑問の形で終わる", () => {
  for (const kind of ["leaveMatch", "leaveRoom", "kick", "passHost", "passAndLeave", "disband", "changeSettings",
    "resetQuests", "returnToTitle", "clearStamps", "deleteOutfit", "deleteCover", "deleteReplay", "dropPoster",
    "unfriend", "block", "devKick", "resetReading", "stopCourse", "reportPoster","stopTrial","dropDay","leaveGroup","discardCard","sendNote","sendInvitation","changeGroup","clearFlag","forgetNote","publish","withdraw"]) {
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

test("タイトルへ戻る前に通信が終わることと残る記録を知らせる", () => {
  const c = confirmCopy("returnToTitle");
  assert.match(c.body,/接続が切れます/);
  assert.match(c.body,/野帳や依頼の記録は残ります/);
  assert.equal(c.ok,"タイトルに戻る");
  assert.ok(c.cancel);
});

test("クエストを消すとき、野帳・人物・手紙に及ぶことを確定前に示す", () => {
  const c = confirmCopy("resetQuests");
  assert.equal(c.danger,true);
  assert.match(c.title,/野帳/);
  for (const item of ["生き物","写真","依頼","出会った人","手紙","物語"]) assert.ok(c.body.includes(item));
  assert.equal(c.ok,"記録を消す");
  assert.equal(c.cancel,"消さずに戻る");
});

test("ビンゴは班全体とひとり用の入れ替え、持ち寄りの扱いを区別する",()=>{
  const solo=confirmCopy("resetBingo"), group=confirmCopy("resetTeamBingo");
  assert.ok(solo.danger && group.danger);
  assert.match(solo.body,/日記.*野帳.*残/);
  assert.match(group.body,/班の全員.*ひとり用.*残/);
  assert.match(confirmCopy("teamGoal").body,/班の全員/);
  assert.match(confirmCopy("teamBingo").ok,/班/);
  assert.match(confirmCopy("markBingo",{team:true}).body,/班.*取り消せません.*現地/);
  assert.doesNotMatch(confirmCopy("markBingo",{team:false}).body,/班/);
});

test("班の一枚展は写真と注目点、送り先、公開される日付と前の展示への影響を示す",()=>{
  const entry={name:"ヤマゲラ",day:"2027/01/04",focus:"枝先"};
  const first=confirmCopy("submitPhoto",entry);
  assert.match(first.body,/ヤマゲラ.*枝先.*確認担当.*確認が済むと2027\/01\/04まで公開/);
  assert.equal(first.danger,false);
  const next=confirmCopy("submitPhoto",{...entry,replace:true});
  assert.match(next.body,/前の一枚は取り下げ/);
  assert.equal(next.danger,true);
  const extension=confirmCopy("changeExpiry",{...entry,published:true});
  assert.match(extension.body,/ヤマゲラ.*2027\/01\/04.*公開を中断/);
  assert.doesNotMatch(confirmCopy("changeExpiry",entry).body,/公開を中断/);
});
