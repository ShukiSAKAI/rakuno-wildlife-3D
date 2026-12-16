import test from "node:test";
import assert from "node:assert/strict";
import { heldPracticeInput, lessonPosition, practiceClock, resumePosition, safeForMoment } from "../src/walk/practice-rhythm.js";
import { walkLessons } from "../src/walk/walk-lessons.js";

test("説明を開いた時間やタブを離れた時間は返事の間に含めない",()=>{
  const time=practiceClock();
  time.reset(0);
  assert.equal(time.tick(false,125),125);
  time.tick(true,210);
  assert.equal(time.tick(false,60210),125);
  assert.equal(time.tick(false,60310),225);
  time.reset(60400);
  assert.equal(time.tick(false,60500),100);
});

test("表紙を省略して日記が開いても、写真を自分で開くまで待つ",()=>{
  const diary={book:"diary",bookPhoto:true,species:false};
  const book=walkLessons(false).find(c=>c.id==="book").steps;
  assert.equal(lessonPosition("book",1,{book:"cover"}),1);
  assert.equal(lessonPosition("book",1,diary),2);
  assert.equal(lessonPosition("book",2,diary),2);
  assert.ok(!book[2].check(diary));
  assert.equal(lessonPosition("book",2,{...diary,species:true}),3);
  assert.ok(!book[3].check({...diary,species:true}));
  assert.equal(lessonPosition("book",3,diary),4);
  assert.equal(lessonPosition("book",1,{...diary,bookPhoto:false}),4);
});

test("長押しと先回りの連打を次の成功にしない。すでに離した手はそのまま",()=>{
  assert.ok(heldPracticeInput("pace",0,{moving:true}));
  assert.ok(heldPracticeInput("pace",2,{moving:true,lock:true}));
  assert.ok(!heldPracticeInput("pace",2,{moving:false,lock:true}));
  assert.equal(heldPracticeInput("pace",2,{auto:2}),"resetRun");
  assert.ok(!heldPracticeInput("pace",2,{auto:1}));
  assert.ok(heldPracticeInput("flight",3,{steering:true}));
  assert.ok(heldPracticeInput("keys",1,{space:true}));
  assert.equal(lessonPosition("pace",3,{auto:0,lock:false}),4);
  assert.equal(lessonPosition("keys",2,{quick:false}),3);
  assert.equal(lessonPosition("quest",2,{journal:false}),3);
});

test("先に依頼の生き物を見ても、依頼の写真を確認する練習が残る",()=>{
  const quest=walkLessons(true).find(c=>c.id==="quest").steps;
  assert.ok(!quest[1].check({journal:false,job:{found:true}}));
  assert.ok(quest[1].check({journal:true,job:{found:true}}));
});

test("写真や会話の最中、飛行中、試合中には対面の演出を始めない",()=>{
  for (const key of ["detail","zoom","ask","book","recordGuide","journal","map","spot","chat","flying","touring",
    "playing","desk","hooked","airborne","quick","gestures","portrait","help","tourMenu","filters"])
    assert.equal(safeForMoment({[key]:true}),false,key);
  assert.ok(safeForMoment({airborne:false,detail:false}));
});

test("再開時に閉じている窓を、閉じる操作の実績として扱わない",()=>{
  for (const [id,at,expected] of [["book",8,7],["book",3,2],["field",2,1],["keys",4,3],
    ["quest",2,1],["portrait",3,2],["observe",3,0],["map",5,3]]) {
    assert.equal(resumePosition(id,at,{}),expected,id);
  }
  assert.equal(resumePosition("book",8,{book:"rank"}),8);
  assert.equal(resumePosition("field",3,{}),1);
  assert.equal(resumePosition("field",3,{book:"go"}),2);
  assert.equal(resumePosition("field",2,{recordGuide:true}),3);
  assert.equal(resumePosition("map",7,{hudOpen:true}),6);
  assert.equal(resumePosition("map",8,{},true),7);
  assert.equal(resumePosition("flight",1,{flying:true}),2);
});
