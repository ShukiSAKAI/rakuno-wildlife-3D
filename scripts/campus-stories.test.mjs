import test from "node:test";
import assert from "node:assert/strict";
import { createProgress, fieldStories, selectTarget } from "../src/observations/stories/progress.js";
import { storyMenu } from "../src/observations/stories/conversation.js";

const plant = (id,name,date = "2025-05-01") => ({id,name,date,iconic:"Plantae",x:id,z:0,photo:"photo"});
const records = [
  plant(1,"シラカンバ"), plant(2,"シラカンバ","2025-12-01"),
  plant(3,"ヤブニンジン"), plant(4,"シロツメクサ"),
  {...plant(324685554,"シジュウカラ"),iconic:"Aves"},
  {...plant(6,"ハシボソガラス"),iconic:"Aves"},
];

function session(id) {
  let save;
  const storage = {getItem:()=>save, setItem:(key,s)=>{ save=s; }};
  const s = {
    id, anchor:{x:0,z:0}, records, reports:0, season:"all", active:null, count:0,
    show(page,buttons) { s.page=page; s.buttons=buttons; },
    close() { s.page=null; },
    inBook:()=>true,
    available:o=>!s.active || s.active.name===o.name,
    current:()=>({season:s.season,name:s.active?.name}),
    accept(o) {
      if (s.active?.name === o.name) return;
      if (s.count === 5) return "満員";
      s.count++; s.active=o;
    },
    visit() { s.progress=createProgress(storage,assert.fail); storyMenu(s); },
    reply(i=0) { s.buttons[i][1](); },
    report() {
      s.progress.report(id,s.season,s.active.name,s.active);
      s.reports++; s.count--; s.active=null;
    },
  };
  return s;
}

for (const [id,story] of Object.entries(fieldStories)) {
  test(id+" の3話を再開・再読しても受注や報告は増えない",()=>{
    const s=session(id);
    for (const [i,ep] of story.episodes.entries()) {
      s.reports=ep.reports;
      s.visit();
      assert.equal(s.page.rows[i].disabled,false);
      if (i<2) assert.equal(s.page.rows[i+1].disabled,true);
      s.reply(); s.reply();
      if (ep.hunt) {
        const target=s.page.photos[0];
        s.reply();
        assert.equal(s.count,1);
        s.progress.report(id,"winter",target.name,target);
        s.progress.report(id,"all","別の依頼",target);
        s.visit(); s.reply();
        assert.equal(s.progress.get(id).work.stage,"seek");
        assert.equal(s.page.photos[0].id,target.id);
        s.reply(); assert.equal(s.count,1);
        s.report(); s.visit(); s.reply();
      }
      assert.equal(s.page.photos.length,i===0?1:2);
      if (id==="shion" && i===1) assert.notEqual(...s.page.photos.map(o=>o.date.slice(5,7)));
      if (ep.hint) {
        s.reply(1); s.visit(); s.reply();
        assert.equal(s.page.line,ep.hint);
      }
      s.reply(ep.choices.length-1);
      const done=s.progress.get(id).done;
      assert.equal(done.length,i+1);
      assert.equal(done[i].pick,ep.choices.at(-1));
      const ending=s.page.line;
      s.visit(); s.page.rows[i].run(); s.reply(); s.reply();
      assert.equal(s.page.line,ending);
      assert.deepEqual(s.progress.get(id).done,done);
      assert.equal(s.count,0);
      assert.equal(s.reports,ep.reports+Number(!!ep.hunt));
    }
  });
}

test("写真の更新後も同じ種類の公開写真を使って続きを遊べる",()=>{
  const s=session("yuzu");
  s.visit(); s.reply(); s.reply(); s.reply(); s.report();
  s.visit(); s.reply(); s.reply();
  s.records=records.filter(o=>o.id!==3).concat(plant(8,"ヤブニンジン"));
  s.visit(); s.reply(); s.reply();
  assert.equal(s.page.photos[0]?.name,"シロツメクサ");
  s.reply(); s.report();
  s.visit(); s.reply();
  assert.deepEqual(s.page.photos.map(o=>o.id),[8,4]);
  assert.match(s.page.note,/別の写真/);
  s.reply();
  assert.equal(s.reports,2);
});

test("報告数が足りないときは次の話を開けず、以前の報告も数える",()=>{
  const s=session("sora");
  s.visit(); s.reply(); s.reply(); s.reply();
  s.visit();
  const menu=s.page;
  assert.equal(menu.rows[1].disabled,true);
  menu.rows[1].run();
  assert.equal(s.page,menu);
  s.reports=3; s.visit();
  assert.equal(s.page.rows[1].disabled,false);
  assert.equal(s.page.rows[2].disabled,true);
});

test("満員なら中断し、既存の依頼を共有できる。取り消すと別の季節でも選び直せる",()=>{
  const s=session("shion");
  s.count=5; s.visit(); s.reply(); s.reply(); s.reply();
  assert.equal(s.page.line,"満員");
  s.active=records[0]; s.visit(); s.reply(); s.reply();
  assert.equal(s.count,5);
  s.season="winter"; s.visit(); s.reply();
  assert.match(s.page.line,/季節/);
  s.progress.cancel("shion","all",s.active.name);
  s.active=null; s.count--;
  s.visit(); s.reply(); s.reply();
  assert.equal(s.progress.get("shion").work.season,"winter");
});

test("非公開・写真制限・非表示の写真は出さず、復帰後に続きが読める",()=>{
  const s=session("sora");
  s.records=[{...records[4],obscured:true},{...records[4],photoRestricted:true},{...records[4],geoprivacy:"private"}];
  s.visit(); s.reply(); s.reply();
  assert.deepEqual(s.page.photos,[]);
  s.records=[{...records[4],id:40}];
  s.visit(); s.reply();
  assert.doesNotMatch(s.page.line,/枝/);
  assert.equal(s.buttons.some(([name])=>name==="ヒント"),false);
  s.reply();
  s.records=[]; s.visit(); s.page.rows[0].run(); s.reply();
  assert.deepEqual(s.page.photos,[]);
  assert.equal(selectTarget("plant",[plant(0,"ハリギリ"),...records],records[2],s.anchor).name,"シロツメクサ");
});
