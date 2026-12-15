import test from "node:test";
import assert from "node:assert/strict";
import { homeAction, homePage } from "../src/shiori/shiori-home.js";

const home = overrides => homePage({
  pending:0, reported:true, reportReady:false, greeting:"おかえり！", esc:String, ...overrides
});

test("報告先を自動で決めず、写真、達成したお願い、散歩の順に案内する", () => {
  assert.equal(homeAction(2, true, true)[0], "data-notes");
  assert.equal(homeAction(0, true, true)[0], 'data-role="request"');
  assert.equal(homeAction(0, false, true)[0], "data-leave");
  assert.equal(homeAction(0, false, false)[0], "data-notes");
  assert.doesNotMatch(home({pending:2}), /data-note="report"/);
});

test("物語と対戦は本編の進み具合に合わせ、まだ出さないときはふりかえりとヒントを置く", () => {
  const early = home({});
  assert.doesNotMatch(early, /data-birch|data-desks/);
  assert.match(early, /data-role="review"/);
  assert.match(early, /data-role="next"/);
  const later = home({story:"先輩の野帳", desks:true});
  for (const key of ["data-birch", "data-desks", "data-diary", "data-more", "data-practice"]) {
    assert.equal(later.split(key).length, 2);
  }
});

test("今日の写真がなくても会話や野帳を開ける", () => {
  const menu = home({pick:null});
  assert.match(menu, /class="sh-chat"/);
  assert.match(menu, /data-diary/);
  assert.doesNotMatch(menu, /<img|undefined|null/);
});
