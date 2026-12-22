import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {signposts, scenePrint, seasonPrint, notebookPath, buddyGuide, lessonPicture, movementGuide} from "../src/ui/trail-guide.js";
import {firstPlay, gameGoal} from "../src/games/tag/tag-primer.js";
import {guideText} from "../src/locale/guide-text.js";
import {walkText} from "../src/locale/walk-text.js";
import {questPlaces} from "../src/locale/quest-places.js";

const images = html => Array.from(html.matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/g), match=>match[1]);

test("散歩の入口で自分の記録・先輩・掲示板・班・出会った人を選び分けられる", () => {
  const html = signposts();
  assert.deepEqual([...html.matchAll(/data-place="(.*?)"/g)].map(m=>m[1]),["book","shiori","board","team","people"]);
  assert.match(html,/出会った人たち.*居場所・手紙/s);
  assert.equal(new Set(images(html)).size,4);
  assert.match(html,/野帳.*写真・日記.*シオリさん.*お願い・相談.*掲示板.*新着・観察会.*班.*仲間・会話/s);
});

test("説明に使う場面はローカルにそろい、観察写真の URL を直接埋め込まない", () => {
  const pictures = ["book","shiori","board","team","field","walk","buddy","tag","hunt","quiz","birches","campus","forest"];
  const seasons = ["spring","summer","autumn","winter"];
  const html = [...pictures.map(key=>scenePrint(key)), ...seasons.map(seasonPrint)];
  for (const shot of html) {
    assert.match(shot, /loading="lazy"/);
    assert.equal(images(shot).length,1);
    const path = images(shot)[0];
    assert.match(path,/^assets\/ui\/guide-[a-z]+\.webp$/);
    const content=readFileSync(new URL("../"+path,import.meta.url));
    assert.equal(content.toString("ascii",8,12),"WEBP");
  }
  for (const key of seasons) assert.equal(seasonPrint("cycle:"+key),seasonPrint(key));
  assert.equal(seasonPrint("auto"),"");
});

test("写真を開いた後に報告する。歩き方と乗り降りは端末別に図解", () => {
  const steps=notebookPath();
  assert.equal(images(steps).length,4);
  assert.match(steps,/お願いを受ける.*写真を開く.*報告する.*野帳に登録/s);
  for (const touch of [false,true]) {
    assert.equal(images(movementGuide(touch)).length,3);
    assert.equal(images(buddyGuide(touch)).length,3);
    assert.match(movementGuide(touch),touch?/左下を倒す.*印をタップ/s:/W A S D.*印をクリック/s);
    assert.match(buddyGuide(touch),touch?/相棒をタップ.*降りるを押す/s:/近くで E.*もう一度 E/s);
    assert.equal(lessonPicture("seek",touch),lessonPicture("photo",touch));
  }
});

test("鬼の交代と増え鬼はタッチ後の絵が異なり、争奪戦は三つの分類を示す", () => {
  const tag=gameGoal(false,false);
  const [normal,grow]=tag.split('data-about="grow"');
  assert.equal(normal.match(/sketch-runner is-it/g).length,2);
  assert.equal(grow.match(/sketch-runner is-it/g).length,3);
  assert.match(gameGoal(true,true),/鳥.*昆虫.*植物.*野帳に残せます/s);
  assert.doesNotMatch(gameGoal(true,false),/野帳に残せます/);
  for (const touch of [true,false]) {
    for (const hunt of [true,false]) assert.ok(images(firstPlay(hunt,touch)).length>=2);
  }
});

test("新しい案内の6言語で、人数や残りの種類数を表す変数を落とさない",()=>{
  const slots = s => (s.match(/\{\w+\}/g)||[]).sort();
  for(const [text,values] of Object.entries({...guideText,...walkText,...questPlaces})) {
    assert.equal(values.length,6,text);
    for(const value of values) {
      assert.ok(value.trim().length,text);
      assert.deepEqual(slots(value),slots(text),text);
    }
  }
});
