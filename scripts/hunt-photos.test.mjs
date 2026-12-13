import test from "node:test";
import assert from "node:assert/strict";
import { canShowPhoto } from "../src/games/tag/tag-review.js";
import { createHuntPhotos, photoWidth } from "../src/games/hunt/hunt-photos.js";
import { attachRecords, huntNotice } from "../src/games/race.js";

const record = { id:1, name:"スズメ", photo:"https://example.invalid/small.jpg", x:0, z:0, iconic:"Aves" };
const card = id => ({id,record:{...record,id},active:true});

test("端に出す獲得通知は名前と今回の点数だけ。伏せた種名は出さない",()=>{
  assert.equal(huntNotice({record,topic:true,remote:true},{delta:22,complete:true}),"スズメ　+22点");
  assert.equal(huntNotice({record},{delta:0}),"スズメ　+0点");
  assert.equal(huntNotice({record,masked:true},{delta:2}),"記録　+2点");
});

test("公開できる札に限る。無効なURLや同じ番号で非公開の記録があれば写真を出さない",()=>{
  assert.ok(canShowPhoto({record}));
  assert.equal(canShowPhoto({masked:true,record}),false);
  assert.equal(canShowPhoto({unavailable:true,record}),false);
  for (const extra of [{obscured:true},{private:true},{masked:true},{photoRestricted:true},{geoprivacy:"private"},{photo:"bad"},{photo:null}]) {
    assert.equal(canShowPhoto({record:{...record,...extra}}),false);
  }
  for (const records of [[{...record,private:true},record],[record,{...record,private:true}]]) {
    const c={...record};
    attachRecords([c],records,[]);
    assert.equal(c.unavailable,true);
    assert.equal(canShowPhoto(c),false);
  }
});

test("ダウンロード数と保持枚数を制限し、画面を離れた後の応答では札を作らない",()=>{
  const requests=[],made=[],disposed=[];
  const pool=createHuntPhotos((img,c)=>{
    made.push(c.id);
    return {id:c.id,dispose:()=>disposed.push(c.id)};
  },{limit:2,parallel:1,image:()=>{const im={};requests.push(im);return im;}});
  const a=card(1), b=card(2), c=card(3), d=card(4);
  pool.prepare([{...card(10),masked:true},{...card(11),active:false},a,b]);
  assert.equal(requests.length,1);
  assert.equal(requests[0].src,record.photo);
  assert.equal(pool.get(a),null);
  requests[0].onload();
  pool.prepare([a,b]);
  assert.equal(pool.get(a).id,1);
  requests[1].onerror();
  pool.prepare([a,b]);
  assert.equal(pool.get(b),null);
  assert.equal(requests.length,2);
  pool.prepare([c,b]);
  assert.deepEqual(disposed,[1]);
  requests[2].onload();
  pool.prepare([c,d]);
  const late=requests[3].onload;
  pool.dispose();
  late();
  assert.deepEqual(made,[1,3]);
  assert.deepEqual(disposed,[1,3]);
  assert.equal(pool.get(d),null);
});

test("遠くへ移ったら、元の場所の読み込みが終わる前に次の札を用意する",()=>{
  const requests=[];
  const pool=createHuntPhotos((img,c)=>({id:c.id,dispose(){}}),
    {parallel:1,image:()=>{const im={};requests.push(im);return im;}});
  const a=card(1), b=card(2);
  pool.prepare([a]);
  const late=requests[0].onload;
  pool.prepare([b]);
  assert.equal(requests.length,2);
  late();
  requests[1].onload();
  assert.equal(pool.get(a),null);
  assert.equal(pool.get(b).id,2);
  pool.dispose();
});

test("写真は近づくと広がり、9mで見本の幅。小画面でも視界を覆いすぎない",()=>{
  const width=d=>photoWidth(d,390,844);
  assert.ok(width(30)<width(16)&&width(16)<width(9));
  assert.equal(width(9),146);
  assert.ok(width(2)<=160);
  assert.ok(photoWidth(3,320,568)<=140);
  assert.ok(photoWidth(3,844,390)<=100);
});
