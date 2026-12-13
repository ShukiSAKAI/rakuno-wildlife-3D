import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeField, newRun } from "../src/games/tag/tag-rules.js";
import { observationDay, reviewFinds } from "../src/games/tag/tag-review.js";

const obs = (id, extra) => Object.freeze({
  id, name: "トビ", iconic: "Aves", taxonId: 1, date: "2024-02-29",
  photo: "https://example.invalid/photo.jpg", ...extra
});
const card = record => ({ record });

test("写真の観察日はうるう日を区別し、欠けた日付や存在しない日を使わない", () => {
  assert.equal(observationDay("2024-02-29").toISOString(), "2024-02-29T00:00:00.000Z");
  for (const invalid of [null, undefined, "", "2023-02-29", "2024-04-31", "2024-01", "2024-00-01"]) {
    assert.equal(observationDay(invalid), null);
  }
});

test("初めて拾った順に分類し、同種の札も拾った順に元の記録を残す", () => {
  const a = obs(1), b = obs(2, { taxonId: 2 }), c = obs(3, { name: "別名" });
  const cards = Object.freeze([a, b, c, a].map(card));
  const taken = new Set([3, 2, 1, 99]);
  const rows = reviewFinds(cards, taken, [a, b, c]);
  assert.deepEqual(rows.map(r => r.picks), [[c, a], [b]]);
  assert.equal(rows[0].record, c);
  assert.equal(rows[0].picks[1], a);
  assert.deepEqual([...taken], [3, 2, 1, 99]);
});

test("同名の別分類と亜種を混ぜず、番号がなければ学名、次に名前でまとめる", () => {
  const rows = [{ taxonId: 2, spId: 1 }, { taxonId: 1 }, { sci: "A" },
    { sci: "A", name: "別名" }, { sci: "B" }, { name: "A" }, {}, { iconic: "Plantae" }, {}]
    .map((extra, i) => obs(i + 1, { taxonId: null, ...extra }));
  const finds = reviewFinds(rows.map(card), new Set(rows.map(r => r.id)), rows);
  assert.deepEqual(finds.map(f => f.picks.map(r => r.id)), [[1], [2], [3, 4], [5], [6], [7, 9], [8]]);
  assert.deepEqual(finds.map(f => f.months[1]), [1, 1, 2, 1, 1, 2, 1]);
});

test("公開記録の観察日を集計し、重複や存在しない月日、登録日は数えない", () => {
  const first = obs(1, { date: "", added: "2024-05-01" });
  const records = [first, obs(2), obs(2), obs(3, { date: "2023-12-01", photo: null }),
    obs(4, { date: "2024-01-31" }), obs(5, { date: "2023-02-29" }),
    obs(6, { date: "2022-13-01" }), obs(7, { date: "2021-04" }), obs(8, { date: null })];
  const [row] = reviewFinds([card(first)], new Set([1]), records);
  assert.equal(row.record, first);
  assert.deepEqual(row.months, [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
});

test("伏せた札、非公開記録、制限付き写真、無効な値を表示しない", () => {
  const records = [{}, {}, { obscured: true }, { private: true }, { photoRestricted: true },
    { photo: null }, { name: "不明" }, { name: " " }, { photo: "https://" }, { photo: "data:," },
    { taxonId: -1 }, { id: NaN }, { id: "3" }].map((extra, i) => obs(i + 1, extra));
  const cards = [null, {}, ...records.map(card), { ...card(records[1]), masked: true }];
  const taken = new Set(records.map(r => r.id));
  const visible = reviewFinds(cards, taken, [...records, null, {}]);
  assert.deepEqual(visible.map(f => f.picks), [[records[0]]]);
  const [row] = reviewFinds(cards, taken, records.slice(0, 5));
  assert.equal(row.months[1], 1);
  assert.deepEqual(reviewFinds(cards, taken, [...records, obs(1, { obscured: true })]), []);
  assert.deepEqual(reviewFinds(cards, new Set(), records), []);
  assert.deepEqual(reviewFinds([], taken, records), []);
});

test("構内の観察データで試合の札を作り、野帳に依存せず同じ分類の観察件数を返す", () => {
  const { observations } = JSON.parse(readFileSync(new URL("../data/observations.json", import.meta.url)));
  const { cards } = makeField({ records: observations, seed: 9, groundAt: () => 0, blockedAt: () => false });
  const run = newRun();
  const first = cards.find(c => c.record.taxonId && !c.record.photoRestricted).record;
  run.collect(first);
  const [row] = reviewFinds(cards, run.taken, observations);
  assert.equal(row.record, first);
  const dates = observations.filter(o => o.taxonId === first.taxonId && !o.obscured && !o.photoRestricted && o.date);
  assert.deepEqual(row.months, Array.from({ length: 12 }, (_, i) =>
    dates.filter(o => Number(o.date.slice(5, 7)) === i + 1).length));
});
