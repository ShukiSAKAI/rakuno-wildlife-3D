import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {fieldIndex} from "../src/progress/field-index.js";
import {honours} from "../src/progress/honours.js";
import {stories,storyPoints,storyStatus,creditStories,createProgress} from "../src/observations/stories/progress.js";
import {campusAlbums} from "../src/observations/stories/campus-albums.js";
import {storyMenu} from "../src/observations/stories/conversation.js";

const read = name=>JSON.parse(fs.readFileSync(new URL("../data/"+name+".json",import.meta.url),"utf8"));
const {exclude,npcs} = read("quests");
const field = fieldIndex(read("observations").observations.map(o=>({...o,x:0,z:0})),new Set(exclude));

function reader(id) {
  let raw, progress;
  const store={getItem(){return raw;},setItem(k,v){assert.equal(k,"campusStories1");raw=v;}};
  const a=honours({});
  const s={id,records:field.list,reports:0,close(){s.page=null;},
    accept(){assert.fail("見るだけで受注された");},
    onFinish(){return creditStories(progress,a);},
    show(page,buttons){s.page=page;s.buttons=buttons;assert.doesNotMatch(page.line,/undefined|null/);},
    say(i=0){s.buttons[i][1]();},
    review(i){s.page.rows[i].run();},
    get points(){return a.points;},
    resume(){s.progress=progress=createProgress(store,assert.fail);storyMenu(s);},
    status(){return storyStatus(id,progress,s.reports);},
  };
  return s;
}

test("物語のある20人が配置され、どの物語も3〜5話",()=>{
  assert.equal(Object.keys(stories).length,20);
  for(const [id,{episodes}] of Object.entries(stories)) {
    assert.ok(npcs.some(n=>n.id===id),id);
    assert.ok(episodes.length>=3&&episodes.length<=5);
    assert.equal(episodes[0].reports,0);
  }
});

for(const [id,{title,episodes}] of Object.entries(campusAlbums)){
  test(title+"　全話の公開記録、選択と再開、親しさ、再読、二重付与",()=>{
    for(const choice of [0,1]) {
      const s=reader(id);
      for(const [i,ep] of episodes.entries()) {
        s.reports=ep.reports;
        s.resume();
        assert.equal(s.status().read,i);
        assert.equal(s.status().left,0);
        assert.equal(s.page.rows[i].disabled,false);
        s.say();
        assert.equal(s.page.photos.length,0);
        s.resume();
        assert.equal(s.status().status,"つづき");
        s.say();s.say();
        const photos=s.page.photos;
        assert.equal(photos.length,i?2:1,ep.title);
        const plates=typeof ep.plates==="function"?ep.plates(s.progress.get(id).done):ep.plates;
        for(const [k,o] of photos.entries()) {
          const [name,when]=Array.isArray(plates[k])?plates[k]:[plates[k]];
          assert.equal(o.name,name);
          assert.equal(field.byId.get(o.id),o);
          if(when)assert.equal(+o.date.slice(5,7),when);
        }
        s.resume();s.say();
        assert.deepEqual(s.page.photos,photos);
        assert.equal(s.page.needsPhotos,true);
        const click=s.buttons[choice][1];
        click();click();
        const ending=s.page.line;
        assert.equal(s.progress.length(id),i+1);
        assert.equal(s.points,i===episodes.length-1?storyPoints(id):0);
        s.resume();
        assert.equal(s.page.rows[i+1]?.disabled??true,true);
        s.review(i);s.say();
        assert.deepEqual(s.page.photos,photos);
        assert.equal(s.page.note,"");
        s.say();
        assert.equal(s.page.line,ending);
        assert.equal(s.page.note,"読み返し");
      }
      assert.equal(s.status().status,"読み返す");
      assert.equal(s.onFinish(),0);
      const rescue=honours({});
      assert.equal(creditStories(s.progress,rescue),storyPoints(id));
      assert.equal(creditStories(s.progress,rescue),0);
    }
  });
}

test("公開から外れた月は他の月の写真で埋めない。代替できるときだけ写真変更を明記",()=>{
  const s=reader("kaede");
  const others=field.list.filter(o=>o.name!=="ナナカマド"||+o.date.slice(5,7)!==4);
  s.records=others;s.resume();s.say();s.say();
  assert.deepEqual(s.page.photos,[]);
  s.records=field.list;s.resume();s.say();
  const source=s.page.photos[0];
  s.say();
  s.records=others;s.resume();s.review(0);s.say();
  assert.deepEqual(s.page.photos,[]);
  s.records=others.concat({...source,id:1});s.resume();s.review(0);s.say();
  assert.equal(s.page.photos[0].id,1);
  assert.match(s.page.note,/別の写真/);
  assert.equal(s.progress.length("kaede"),1);
});
