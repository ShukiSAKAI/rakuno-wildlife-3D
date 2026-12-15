import test from "node:test";
import assert from "node:assert/strict";
import { createBirchNotebook, birchAlbum, birchAccess, stages, BIRCH_KEY } from "../src/observations/stories/birch.js";

const photo = (id,name,no=id) => ({
  id,name,date:"2026-07-12",iconic:"Aves",photo:"https://example.org/photos/"+no+"/small.jpg",
  user:"test",lat:43,lng:141
});
const a = photo(377314477,"チゴハヤブサ",689970198);
const b = photo(2,"トビ"), c = photo(3,"トビ");
const album = birchAlbum([a,b,c]);
const answers = {first:"トビ",look:"尾の形",pencil:"チゴハヤブサ"};
const day = "2026-12-15";
function memory() {
  const data = new Map();
  return {data,getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
}

test("あの日の鳥は野帳10種で解放。体験会は対象外。開発用の試し読みは別扱い",()=>{
  assert.equal(birchAccess(9,false,false,false),null);
  assert.equal(birchAccess(10,false,false,false),"save");
  assert.equal(birchAccess(731,false,false,false),"save");
  assert.equal(birchAccess(10,true,true,false),null);
  assert.equal(birchAccess(0,false,true,false),"preview");
  assert.equal(birchAccess(700,false,true,true),"preview");
});
test("全場面で読み直しても最後の選択から再開し、過去を直しても今日の記録を変えない",()=>{
  const storage = memory();
  for (const step of Object.keys(stages)) {
    const book = createBirchNotebook(storage);
    assert.equal(book.state.step,step);
    book.advance(step,album,answers[step],day);
    if(step!=="spread") assert.notEqual(book.state.step,step);
  }
  const done = createBirchNotebook(storage);
  assert.equal(done.state.feature,"尾の形");
  assert.equal(done.state.first,"トビ");
  assert.equal(done.state.candidate,a.name);
  assert.equal(done.state.today,a.name);
  assert.equal(done.state.day,day);
  assert.deepEqual(done.state.photos.hobby,{id:a.id,month:7});
  const old = done.state;
  done.advance("today",album,null,"2026-12-26");
  done.changeCandidate("ハイタカ");
  assert.deepEqual(createBirchNotebook(storage).state,{...old,candidate:"ハイタカ"});
  assert.deepEqual([...storage.data.keys()],[BIRCH_KEY]);
  assert.doesNotMatch(storage.getItem(BIRCH_KEY),/lat|lng|https|user|example/);
  done.reset();
  assert.equal(createBirchNotebook(storage).state.step,"opening");
});
test("非公開の記録を使わず、元の構図を説明できる写真だけを区別",()=>{
  assert.equal(album.hobby.original,true);
  assert.equal(birchAlbum([{...a,photo:"https://example.org/photos/99/small.jpg"}]).hobby.original,false);
  for (const attr of [{masked:true},{obscured:true},{photoRestricted:true},{private:true},{geoprivacy:"private"}]) {
    const alt = photo(22,a.name);
    const shown = birchAlbum([a,{...a,...attr},alt],{hobby:{id:a.id}});
    assert.equal(shown.hobby.record,alt);
    assert.equal(shown.hobby.original,false);
  }
  assert.equal(birchAlbum([b,c],{kite:{id:c.id}}).kite.record,c);
  assert.equal(birchAlbum([b]).far,undefined);
  assert.deepEqual(birchAlbum([photo(4,"ハリオアマツバメ"),{...a,photo:""}]),{});
});
test("写真がゼロでも最後まで進めて、別の話や野帳への書き込みはない",()=>{
  const storage=memory();
  for (const step of Object.keys(stages)) {
    const book=createBirchNotebook(storage);
    assert.equal(book.state.step,step);
    book.advance(step,{},step==="first"?null:answers[step],day);
  }
  assert.equal(createBirchNotebook(storage).state.today,a.name);
});
test("壊れたデータや保存エラーから復帰できる",()=>{
  for (const s of ["{","null",'{"step":"sky"}','{"step":"constructor"}','{"step":"spread","candidate":"トビ"}']) {
    const book = createBirchNotebook({getItem:()=>s,setItem(){throw Error("full")}});
    assert.equal(book.state.step,"opening");
    book.advance("opening",album);
    assert.equal(book.state.step,"first");
    assert.equal(book.failed,true);
    book.advance("first",album,"<p>");
    assert.equal(book.state.step,"first");
  }
});
