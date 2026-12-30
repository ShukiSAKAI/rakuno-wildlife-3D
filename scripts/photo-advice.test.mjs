import test from "node:test";
import assert from "node:assert/strict";
import { samplePhoto } from "./photo-fixture.mjs";
import { readFileSync } from "node:fs";
import { photoAdvice, photoAdviceHTML } from "../src/advice/photo-advice.js";
import { photoLines, prompts, districtNames } from "../src/advice/advice-text.js";
import { districts } from "../src/map/districts.js";
import { mediaOf } from "../src/exploration/records.js";

const languages = ["ja", "en", "zh-Hant", "zh-Hans", "ms", "ko", "es"];
const picture = id => samplePhoto.replace(/\/\d+\//, "/" + id + "/");
const record = (changes = {}) => ({
  id: 324685554, taxonId: 339691, name: "シジュウカラ", iconic: "Aves",
  photo: picture(587720034), photoCredit: "no rights reserved", user: "test-observer",
  obscured: false, photoRestricted: false, date: "2025-10-30", added: "2025-11-03",
  x: -534, z: -100, ...changes,
});
const json = name => JSON.parse(readFileSync(new URL("../data/" + name + ".json", import.meta.url)));

test("相談は任意の一行。一人の返事を聞いても記録や報酬は変わらない", () => {
  const o = Object.freeze(record());
  const html = photoAdviceHTML(o);
  assert.match(html, /^<details class="photo-advice"/);
  assert.doesNotMatch(html, /\bopen\b|<button|<a |<img|<script|\bon\w+=|test-observer|587720034|324685554/);
  assert.equal(html.match(/<summary>/g).length, 1);
  assert.match(html, /鷺沼先生に写真を見せる/);
  assert.match(html, /任意/);
  assert.match(html, /10月.*白樺並木/);
  assert.doesNotMatch(html, /11月|-534|-100|報告|登録|加点|承認|現地観察済み/);
  assert.equal(photoAdviceHTML(o), html);
  assert.equal(photoAdviceHTML(o, {media: 587720034}), html);
});

test("相談相手は本編の三人に限定し、得意分野の異なる人が一人で答える", () => {
  const actors = new Set(json("quests").npcs.map(n => n.id));
  for (const [who, groups] of [
    ["reika", ["Plantae", "Fungi"]],
    ["komaki", ["Insecta", "Arachnida"]],
    ["sagisawa", ["Aves", "Mammalia", "Amphibia", "Reptilia", "Mollusca", "Actinopterygii", "Animalia", "Unknown"]]
  ]) {
    assert.ok(actors.has(who));
    for (const iconic of groups) assert.equal(photoAdvice(record({iconic})).speaker, who);
  }
});

test("公開中の一枚だけを扱い、非表示設定・利用条件不明・古い控えで案内しない", () => {
  for (const value of [null, undefined, {}, false, ...[
    {private: true}, {masked: true}, {obscured: true}, {obscured: undefined}, {sensitive: true},
    {protected: true}, {geoprivacy: "private"}, {taxon_geoprivacy: "obscured"},
    {hidden: true}, {revoked: true}, {pending: true}, {photoRestricted: true},
    {photoRestricted: undefined}, {photo: null}, {photo: "data:image/png,photo"},
    {user: ""}, {photoCredit: ""}, {name: "不明"}, {id: 0}, {name: null}
  ].map(record)]) assert.equal(photoAdviceHTML(value), "");
  for (const options of [{hidden: true}, {hidden: new Set(["シジュウカラ"])},
    {media: 12}, {media: "587720034"}, {media: 0}, {media: null}]) {
    assert.equal(photoAdviceHTML(record(), options), "");
  }
  assert.ok(photoAdvice(record(), {hidden: new Set(["別の種"])}));
});

test("差し替え・再同定の際は以前の一枚だけに見える特徴を引き継がない", () => {
  const original = photoAdvice(record()).text;
  assert.match(original, /左下の太い枝/);
  for (const change of [{photo: picture(1234567)}, {taxonId: 33}, {id: 3}, {name: "訂正後"}, {iconic: "Plantae"}]) {
    assert.notEqual(photoAdvice(record(change)).text, original);
  }
  const one = record({id: 324694190, taxonId: 544108, name: "アカゲラ", photo: picture(587736910), date: "2024-04-02"});
  const two = {...one, id: 348225200, photo: picture(635049977), date: "2026-04-08"};
  assert.match(photoAdvice(one).text, /太い枝の下/);
  assert.match(photoAdvice(two).text, /横に伸びた枝の上/);
  assert.equal(photoAdvice({...two, photo: one.photo}, {media: 635049977}), null);
});

test("保護する種と移動済みの目印では地区を伏せる。時期は実在する観察日だけを使う", () => {
  for (const changes of [
    {moved: true}, {name: "オオワシ"}, {taxonId: 5304}, {name: "エゾアカガエル"},
    {x: NaN}, {z: null}, {x: undefined}
  ]) assert.equal(photoAdvice(record(changes)).observation, "学内の観察　10月");
  assert.equal(photoAdvice(record(), {showArea: false}).observation, "学内の観察　10月");
  const birch = record({iconic:"Plantae", name:"シラカンバ", taxonId:159230});
  assert.match(photoAdvice(birch).text, /白樺並木/);
  assert.doesNotMatch(photoAdviceHTML(birch, {showArea: false}), /白樺並木/);
  assert.doesNotMatch(photoAdviceHTML({...birch, moved: true}), /白樺並木/);
  assert.doesNotMatch(photoAdviceHTML({...birch, x:-369, z:-249}), /白樺並木/);
  for (const date of [null, 2023, "", "2025-02-29", "2024-99-02", "2999-11-01"]) {
    assert.equal(photoAdvice(record({date, moved: true})).observation, "");
  }
  assert.match(photoAdvice(record({date: "2024-02-29"})).observation, /2月/);
});

test("せりふや見出しに記録中の自由記述・観察者・座標・HTMLを流し込まない", () => {
  const html = photoAdviceHTML(record({
    name: "<img onerror=alert(1)>", iconic: "__proto__", taxonId: "constructor",
    user: "<script>", memo: "個人メモ", area: "非公開地名", lat: 42.8765, lng: 139.1234
  }), {lang: "ja\" onclick=\"x"});
  assert.ok(html);
  assert.doesNotMatch(html, /<script|<img|onclick|onerror|個人メモ|非公開地名|42\.8765|139\.1234/);
});

test("季節をまたぐ写真では、同じ植物も観察した月に合う目印に切り替わる", () => {
  const rowan = record({iconic: "Plantae", name: "ナナカマド", taxonId: 363884});
  assert.match(photoAdvice({...rowan, date: "2024-04-30"}).text, /芽/);
  assert.match(photoAdvice({...rowan, date: "2024-07-01"}).text, /花/);
  assert.match(photoAdvice({...rowan, date: "2024-12-01"}).text, /実/);
  assert.doesNotMatch(photoAdvice({...rowan, date: "2024-02-31"}).text, /芽|花|実/);
});

test("広い分類だけの写真にも観察月と散歩地図を使い、伏せた地区は返事にも反映しない", () => {
  const nearTrees = record({id: 21, photo: picture(21), x:-534, z:-100});
  const nearFarm = {...nearTrees, x:-369, z:-249};
  const plant = {...nearTrees, iconic:"Plantae", taxonId:21, name:"草木"};
  for (const lang of languages) {
    assert.notEqual(photoAdvice(nearTrees,{lang}).text, photoAdvice(nearFarm,{lang}).text);
    for (const mask of [{moved:true}, {name:"オオワシ"}, {taxonId:5304}]) {
      assert.deepEqual(photoAdvice({...nearTrees,...mask},{lang}), photoAdvice({...nearFarm,...mask},{lang}));
    }
    assert.deepEqual(photoAdvice(nearTrees,{lang,showArea:false}), photoAdvice(nearFarm,{lang,showArea:false}));
    const lines = new Set(["03", "08", "10", "12"].map(m => photoAdvice({...plant,date:"2025-"+m+"-01"},{lang}).text));
    assert.equal(lines.size, 4);
  }
});

test("全地区・全せりふに七言語の本文がある。写真ごとの原稿は各言語で区別できる", () => {
  for (const {id} of districts) assert.ok(Object.hasOwn(districtNames,id), id);
  const lines = [...photoLines.values()].map(p => p.line);
  for (const row of [...lines, ...Object.values(prompts), ...Object.values(districtNames)]) {
    assert.equal(row.length, languages.length);
    assert.ok(row.every(s => typeof s === "string" && s.trim()));
  }
  for (const [i, lang] of languages.entries()) {
    assert.equal(new Set(lines.map(line => line[i])).size, lines.length);
    for (const iconic of ["Aves", "Plantae", "Insecta"]) {
      const a = photoAdvice(record({iconic}), {lang});
      assert.equal(a.lang, lang);
      assert.ok(a.title && a.optional && a.text && a.observation);
      if (lang !== "ja") assert.doesNotMatch(a.title + a.optional + a.text + a.observation, /[ぁ-んァ-ヶ]/);
    }
  }
});

test("学内の現行データ全体で、表示できる写真数と公開範囲を確かめる", () => {
  const {observations} = json("observations");
  const people = new Set();
  for (const o of observations) {
    const advice = photoAdvice(o);
    assert.equal(Boolean(advice), Boolean(mediaOf(o)));
    if (advice) {
      assert.ok(advice.text?.trim());
      people.add(advice.speaker);
    }
    assert.equal(photoAdviceHTML({...o, private: true}), "");
  }
  assert.ok(people.size > 0 && people.size <= 3);
});
