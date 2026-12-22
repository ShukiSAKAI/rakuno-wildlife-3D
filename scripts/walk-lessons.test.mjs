import test from "node:test";
import assert from "node:assert/strict";
import { lessonLock, walkLessons, nextWalkLesson } from "../src/walk/walk-lessons.js";
import { walkAccess } from "../src/shiori/shiori-walk.js";

const lesson = (id,touch=false) => walkLessons(touch).find(c=>c.id===id).steps;

test("野帳の寄り道はどれからでも選べる。別の項目や相談窓を開いても練習は達成しない",()=>{
  for(const touch of [true,false]){
    const extras=walkLessons(touch).filter(c=>c.page);
    assert.deepEqual(extras.map(c=>c.id),["collect","remember","points","research","together"]);
    for(const {id,page,steps} of extras){
      assert.ok(lessonLock(id,{count:1}));
      assert.equal(lessonLock(id,{reported:true,count:1}),"");
      assert.equal(lessonLock(id,{legacy:true,count:2}),"");
      const [open,choose,read,exit]=steps;
      assert.equal(steps.length,4);
      assert.ok(open.check({book:"cover"}));
      assert.ok(choose.check({book:page}));
      assert.ok(!choose.check({book:page,species:true}));
      assert.ok(!read.check({book:page,bookTopic:"other"}));
      assert.ok(!read.check({book:"cover",bookTopic:id}));
      assert.ok(read.check({book:page,bookTopic:id}));
      assert.ok(!exit.check({book:"",bookDesk:true}));
      assert.ok(exit.check({book:""}));
    }
  }
  assert.ok(lessonLock("remember",{legacy:true,count:0}));
});

test("最初の野帳から次の依頼まで案内し、その先の練習は本人が選ぶ", () => {
  const first={reported:true, count:1};
  const after={...first,buddy:true,tag:true,hunt:true};
  assert.equal(nextWalkLesson("book",{},{}),undefined);
  assert.equal(nextWalkLesson("book",first,{}),"quest");
  assert.equal(nextWalkLesson("book",first,{quest:true}),undefined);
  for(const c of walkLessons(false).filter(c=>c.id!=="book"))
    assert.equal(nextWalkLesson(c.id,after,{}),undefined);
});

test("目次は両端末で共通の練習に戻れる。早見表はPCだけ", () => {
  const all = walkLessons(false).map(c=>c.id);
  assert.equal(new Set(all).size,all.length);
  assert.deepEqual(walkLessons(true).map(c=>c.id),all.filter(id=>id!=="keys"));
  for (const c of walkLessons(true)) {
    if (c.id!=="basics") assert.ok(c.steps.length);
    for (const step of c.steps) {
      const text=typeof step.text==="function"?step.text({}):step.text;
      assert.doesNotMatch(text,/Shift|Ctrl|Space|クリック/);
      assert.equal(typeof step.check,"function");
    }
  }
});

test("現地の準備は見に行くリストから先輩に聞く。別の窓を開くだけでは達成しない", () => {
  for (const touch of [false,true]) {
    const [open,list,ask,finish]=lesson("field",touch);
    assert.ok(!open.check({book:"",recordGuide:false}));
    assert.ok(open.check({book:"cover"}));
    assert.equal(list.focus,".fb-sec-go");
    assert.ok(list.check({book:"go"}));
    assert.equal(ask.focus,".go-join");
    assert.ok(!ask.check({book:"go"}));
    assert.ok(ask.check({recordGuide:true}));
    assert.ok(!finish.check({recordGuide:true}));
    assert.ok(finish.check({book:"",recordGuide:false}));
  }
});
test("報告と登録数による段階を守る。旧版の人は相棒と対戦を練習できる", () => {
  assert.equal(lessonLock("basics",{}),"");
  assert.ok(lessonLock("book",{}));
  const s={reported:true,count:1};
  assert.equal(lessonLock("quest",s),"");
  assert.ok(lessonLock("buddy",s));
  assert.equal(lessonLock("flight",{...s,buddy:true}),"");
  assert.ok(lessonLock("web",{...s,multi:true}));
  assert.equal(lessonLock("jump",{...s,multi:true}),"");
  for(const [id,count] of [["tag",5],["hunt",10]]) {
    assert.equal(lessonLock(id,{count:0}),"");
    assert.match(lessonLock(id,{event:true}),/写真を一枚/);
    assert.equal(lessonLock(id,{event:true,[id]:true}),"");
    for (const state of [{count},{legacy:true}]) {
      assert.equal(lessonLock(id,{[id]:walkAccess(id,state)==="full"}),"");
    }
  }
});
test("走った実績を使い回さず、固定と解除は別々に確かめる",()=>{
  const pc=lesson("pace"), phone=lesson("pace",true);
  assert.ok(!pc[0].check({ran:10},{ran:10}));
  assert.ok(pc[0].check({ran:12},{ran:10}));
  assert.ok(!pc[2].check({lock:false,lockRan:12},{lockRan:9}));
  assert.ok(pc[2].check({lock:true,lockRan:12},{lockRan:9}));
  assert.ok(pc[3].check({lock:false}));
  assert.ok(!phone[2].check({auto:1}));
  assert.ok(phone[2].check({auto:2}));
  assert.ok(phone[3].check({auto:0}));
  assert.ok(!pc[4].check({crept:5},{crept:5}));
  assert.ok(pc[5].check({homes:3},{homes:2}));
});
test("日記の写真を開いて戻り、図鑑、季節、見に行く、ランクへ。空の日記でも続けられる",()=>{
  for (const touch of [false,true]) {
    const steps=lesson("book",touch);
    assert.ok(steps[1].check({book:"diary"}));
    assert.ok(!steps[2].check({book:"diary",bookPhoto:true}));
    assert.ok(steps[2].check({book:"diary",bookPhoto:false}));
    assert.ok(steps[2].check({book:"diary",species:true}));
    assert.ok(!steps[2].check({book:"zukan",species:true}));
    assert.ok(!steps[3].check({species:true,book:"diary"}));
    assert.ok(steps[3].check({book:"diary"}));
    for(const [i,book] of ["zukan","season","go","rank"].entries()) {
      assert.ok(steps[i+4].check({book}));
      assert.ok(!steps[i+4].check({book,species:true}));
    }
  }
});
test("近くで観察しただけでは報告完了にしない。着陸と帰還も分ける",()=>{
  const q=lesson("quest"), f=lesson("flight");
  assert.ok(q[3].check({job:{found:true}}));
  assert.ok(!q[4].check({job:{found:true},reportedJob:false}));
  assert.ok(!f[2].check({climbed:8},{climbed:8}));
  assert.ok(!f[6].check({riding:true}));
  assert.ok(f[6].check({riding:false}));
  assert.ok(!f[7].check({homes:1},{homes:1}));
});
test("対戦の練習は別のゲームやオンラインで札を取っても進めない",()=>{
  for(const id of ["tag","hunt"]) {
    const game=lesson(id);
    const s={desk:id,picked:true,solo:true};
    assert.ok(game[2].check(s));
    assert.ok(!game[2].check({...s,solo:false}));
    assert.ok(!game[2].check({...s,desk:id==="tag"?"hunt":"tag"}));
    assert.ok(!game[3].check(s));
    assert.ok(game[3].check({...s,result:true}));
  }
});

test("ワシの練習では、自動遊覧を抜ける場所と、着陸中や接地後に使える操作を示す",()=>{
  const flight=lesson("flight",true), tour=lesson("tour",true);
  assert.equal(tour[2].focus,"#flight-manual");
  assert.match(tour[2].text,/「手動へ」/);
  assert.match(flight[2].text,/「上昇」/);
  for(const step of [flight[6],tour[3]]){
    assert.match(step.text({canLand:true}),/「着陸」/);
    assert.match(step.text({canLand:true,landing:true}),/「取消」/);
    assert.match(step.text({canLand:false}),/「降りる」/);
    assert.equal(step.check({riding:true,landing:true}),false);
  }
  assert.match(lesson("flight")[6].text({canLand:true}),/E/);
});
