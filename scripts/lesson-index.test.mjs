import test from "node:test";
import assert from "node:assert/strict";
import { lessonIndex } from "../src/walk/lesson-index.js";
import { walkLessons,lessonLock } from "../src/walk/walk-lessons.js";

test("練習の目次は端末に合わせて全項目を一度ずつ載せ、解放条件を保つ",()=>{
  for(const touch of [true,false]){
    const chapters=walkLessons(touch);
    for(const status of [{count:0},{count:6,reported:true,buddy:true},{count:220,reported:true,buddy:true,multi:true,web:true,tag:true,hunt:true}]){
      const body=lessonIndex(chapters,{at:{},done:{}},status);
      const entries=[...body.matchAll(/<button type="button" data-lesson="([^"]+)"([^>]*)>/g)];
      assert.deepEqual(entries.map(match=>match[1]),chapters.map(c=>c.id));
      for(const [,id,attrs] of entries)assert.equal(attrs.includes("disabled"),!!lessonLock(id,status),id);
      assert.equal((body.match(/<details /g)||[]).length,7);
      assert.match(body,new RegExp("達成 "+(status.reported?1:0)+" / "+chapters.length));
    }
  }
});

test("続きは該当する章を開き、終えた練習や解放前とは分けて表示する",()=>{
  const chapters=walkLessons(true);
  const ledger={at:{portrait:2,remember:1},done:{quest:true}};
  const body=lessonIndex(chapters,ledger,{count:6,reported:true},"portrait");
  const opened=[...body.matchAll(/<details data-practice="([^"]+)"[^>]* open>/g)].map(m=>m[1]);
  assert.deepEqual(opened,["collect","field"]);
  assert.match(body,/data-lesson="portrait" data-resume/);
  assert.match(body,/続き 3\/4/);
  assert.match(body,/もう一度/);
  assert.match(body,/達成 2 \/ 22/);
  assert.equal(ledger.at.portrait,2);
});
