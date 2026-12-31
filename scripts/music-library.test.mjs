import test from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { MUSIC, PLAYLISTS, validChoice, chooseScene } from "../src/audio/music-library.js";

test("全133音源に本編用のファイルがあり、版と曲集で選び分けられる", () => {
  assert.equal(new Set(MUSIC.map(t => t.id)).size, 133);
  assert.equal(new Set(MUSIC.map(t => [t.version,t.album,t.title].join("/"))).size, 133);
  assert.deepEqual(["最新版", "前回版", "過去の試聴版"].map(v => MUSIC.filter(t => t.version === v).length), [52,18,63]);
  for (const {id} of MUSIC) {
    assert.match(id, /^[A-Za-z0-9]+$/);
    assert.equal(validChoice(id), id);
    assert.ok(statSync(new URL("../assets/music/" + id + ".mp3", import.meta.url)).size > 0);
  }
  assert.equal(validChoice("off"), "off");
  for (const old of ["birds","weekend","rain",null,"__proto__","constructor"]) assert.equal(validChoice(old),"auto");
});

test("自動選曲は最新版と北の並木道から選び、導入・結末・天候・遊びを区別する", () => {
  const ids = new Set(Object.values(PLAYLISTS).flat());
  const latest = MUSIC.filter(t=>t.version === "最新版").map(t=>t.id);
  assert.deepEqual(ids,new Set([...latest,"p001"]));
  assert.deepEqual(PLAYLISTS.opening,["N01"]);
  assert.deepEqual(PLAYLISTS.ending,["H05"]);
  for (const activity of ["tag","hunt","grow","quiz","stars","flight","web","parkour","ending","opening"]) {
    assert.equal(chooseScene("winter","snow",21,activity),activity);
  }
  assert.equal(chooseScene("winter","snow",12,"chapel"),"chapelSnow");
  for (const weather of ["rain","fog","snow","sleet","blizzard","cloudy"]) {
    assert.equal(chooseScene("spring",weather,12),weather);
  }
  assert.equal(chooseScene("autumn","clear",21),"night");
  assert.equal(chooseScene("autumn","clear",12),"autumn");
});
