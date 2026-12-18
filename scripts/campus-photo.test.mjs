import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bingoPhoto,displayRecord,mediaOf,photoLicense,pictureRights} from "../src/exploration/records.js";
import {pickCampusPhoto,publicLocation} from "./pick-campus-photo.mjs";
import * as campus from "../src/exploration/records.js";
import {hiddenRecord} from "../src/games/tag/tag-review.js";

const {observations}=JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url)));
const picture=observations.find(o=>photoLicense(o)?.label==="CC BY-NC");
const raw={id:mediaOf(picture),attribution:picture.photoCredit,url:picture.photo.replace("/small.","/square."),license_code:"cc-by-nc"};
const fields=(photo,photoCredit,photoRestricted=false)=>({photo,photoCredit,photoRestricted});
const empty=fields(null,null,true);

test("写真の短い表記は、観察者よりも撮影者の表示指定を優先する",()=>{
  assert.equal(campus.pictureCaption({...picture,user:"observer",photoCredit:"(c) camera, some rights reserved (CC BY-NC)"}),"camera · CC BY-NC");
  assert.equal(campus.pictureCaption({...picture,user:"observer",photoCredit:"no rights reserved"}),"observer · CC0");
  for(const photo of [null,{...picture,photoRestricted:true},{...picture,photoCredit:""},{...picture,private:true}])
    assert.equal(campus.pictureCaption(photo),"");
});

test("地図も写真も種の位置保護を優先し、場所だけ公開の記録は写真を外して残す",()=>{
  const photoOnly={...picture,id:9001,photoRestricted:true};
  const revised={...picture,taxon_geoprivacy:"obscured"};
  assert.equal(pictureRights(revised),null);
  assert.ok(hiddenRecord(revised));
  for(const flags of [{obscured:true},{obscured:null},{private:true},{masked:true},
    {geoprivacy:"private"},{taxon_geoprivacy:"obscured"},{lat:null},{lng:181}]) {
    assert.deepEqual(campus.campusPoints([{...picture,...flags}]),[]);
  }
  assert.deepEqual(campus.campusPoints([revised,picture,photoOnly]),[photoOnly]);
  assert.deepEqual(campus.campusPoints([picture,photoOnly,revised]),[photoOnly]);
  assert.deepEqual(campus.campusPoints(observations),observations);
  assert.equal(displayRecord(photoOnly).photo,null);
});

test("通常の散歩でも一枚ずつ照合し、確認できない写真だけを伏せる",()=>{
  for (const o of observations.filter(o=>o.photo)) {
    assert.ok(pictureRights(o),o.id);
    assert.equal(displayRecord(o),o);
  }
  for(const bad of [{photoCredit:""},{private:true},{photoRestricted:true},{photo:"data:image/jpeg,abc"}]){
    const copy=displayRecord({...picture,...bad});
    assert.equal(copy.id,picture.id);
    assert.equal(copy.name,picture.name);
    assert.equal(copy.photo,null);
    assert.equal(copy.photoRestricted,true);
  }
  const unknown={...picture,name:"不明"};
  assert.ok(pictureRights(unknown));
  assert.equal(photoLicense(unknown),null);
});

test("公開記録の更新時は写真番号、権利表記、利用条件が一致した一枚を選ぶ",()=>{
  const use=(photos,o={})=>pickCampusPhoto({id:picture.id,user:{login:picture.user},...o,photos});
  assert.deepEqual(use([]),fields(null,null,false));
  const first=fields(picture.photo,picture.photoCredit);
  for(const change of [{hidden:true},{flagged:true},{id:raw.id+1},{attribution:""},
    {license_code:null},{license_code:"cc-by-nc-nd"},{license_code:"cc0"},{license_code:"unknown"}]){
    assert.deepEqual(use([{...raw,...change}]),empty);
    assert.deepEqual(use([{...raw,...change},raw]),first);
  }
  assert.deepEqual(use([{...raw,license_code:"cc0",attribution:"no rights reserved"}]),fields(picture.photo,"no rights reserved"));
  for(const o of [{obscured:true},{geoprivacy:"private"},{taxon_geoprivacy:"obscured"},{masked:true}]){
    assert.equal(publicLocation(o),false);
    assert.deepEqual(use([raw],o),empty);
  }
});

test("以前のビンゴは達成記録を残し、差し替えや掲載終了のあった写真を再取得しない",()=>{
  for(const ref of [{photo:picture.photo},{media:raw.id}]){
    const saved={o:picture.id,...ref,t:17,name:picture.name};
    assert.equal(bingoPhoto(saved,picture),picture);
    assert.equal(bingoPhoto(saved,null),null);
    assert.equal(bingoPhoto(saved,{...picture,id:picture.id+1}),null);
    assert.equal(bingoPhoto(saved,{...picture,photoRestricted:true}),null);
    assert.equal(bingoPhoto(saved,{...picture,photo:picture.photo.replace(String(raw.id),"123")}),null);
    assert.equal(saved.t,17);
  }
});
