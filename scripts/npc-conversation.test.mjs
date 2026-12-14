import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { firstMeeting, greetings, questLine, reception, conversationPhoto } from "../src/observations/npc-dialogue.js";

const { npcs } = JSON.parse(readFileSync(new URL("../data/quests.json", import.meta.url), "utf8"));
const who = id => npcs.find(d => d.id === id);

test("会った記録がない古いセーブでも受注中と報告時は用件から始める", () => {
  assert.equal(firstMeeting(false, 0, "none"), true);
  assert.equal(firstMeeting(true, 0, "none"), false);
  assert.equal(firstMeeting(false, 1, "none"), false);
  for (const state of ["active", "found", "done"]) assert.equal(firstMeeting(false, 0, state), false);
});

test("依頼人全員に返事ができ、ソラの話は二往復。鳥以外の代替依頼もできる", () => {
  const people = npcs.filter(n => !n.game);
  assert.equal(new Set(people.map(d => greetings(d)[0][1])).size, people.length);
  for (const d of people) {
    const intro = greetings(d);
    assert.ok(intro.length && intro.every(([text, reply]) => text && reply), d.id);
    for (const state of ["none", "active", "found"]) {
      const line = questLine(d, state, "テスト種", {});
      assert.ok(line && !line.includes("{sp}") && !line.includes("undefined"), d.id);
    }
  }
  assert.equal(greetings(who("sora")).length, 2);
  assert.doesNotMatch(greetings(who("sora"), true).at(-1)[1], /鳥/);
  assert.match(questLine(who("sora"), "none", "ツグミ", { previous:"シジュウカラ" }), /シジュウカラ/);
  assert.match(questLine(who("sora"), "found", "ツグミ", { note:"色" }), /色/);
});

test("案内と三つの受付は、本人への一言でそれぞれの窓に進む", () => {
  const desks = npcs.filter(d => d.game);
  assert.equal(desks.length, 4);
  const replies = desks.map(d => reception(d).reply);
  assert.ok(replies.every(Boolean));
  assert.equal(new Set(replies).size, 4);
  assert.match(reception(who("shiori"), true).reply, /写真/);
});

test("報告では開いた記録を選び、写真がないときは参考写真と明示する", () => {
  const sample = { id: 1, photo: "sample" }, found = { id: 2, photo: "opened" };
  assert.deepEqual(conversationPhoto(sample, found), { record:found, observed:true });
  assert.deepEqual(conversationPhoto(sample, undefined), { record:sample, observed:false });
  assert.deepEqual(conversationPhoto(sample, { id: 3 }), { record:sample, observed:false });
  assert.equal(conversationPhoto({}, null), null);
});
