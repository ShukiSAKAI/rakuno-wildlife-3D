import test from "node:test";
import assert from "node:assert/strict";
import {approvedExercise,evidenceAnswer,evidencePool} from "../src/observations/photo-evidence.js";

const o={id:11,taxonId:33,name:"例の属",obscured:false,photoRestricted:false,user:"author",
  photoCredit:"no rights reserved",photo:"https://inaturalist-open-data.s3.amazonaws.com/photos/22/small.jpg"};
const q={observation:11,photo:22,taxon:33,name:o.name,license:"CC0",author:"author",
  status:"checked",specialist:true,reviewed:"2026-12-18",
  choices:[{level:"species",label:"例の種"},{level:"genus",label:o.name},{level:"hold",label:"保留"}],
  answer:"genus",visible:"写っている部分",missing:"裏側",reason:"特徴の違い",next:"次の角度"};
const records=new Map([[o.id,o]]);
test("写真ごとの確認、名前、観察番号、写真番号、撮影者、利用条件をすべて照合する",()=>{
  assert.ok(approvedExercise(q,o));
  for(const key of Object.keys(q))assert.equal(approvedExercise({...q,[key]:undefined},o),false,key);
  for(const changed of [{id:12},{photo:o.photo.replace("/22/","/42/")},{taxonId:5},{name:"別の属"},{user:"changed"},
    {photoCredit:"(c) author, some rights reserved (CC BY-NC)"},{photoRestricted:true},{geoprivacy:"private"},{obscured:true}]){
    assert.equal(approvedExercise(q,{...o,...changed}),false,JSON.stringify(changed));
  }
  assert.equal(approvedExercise({...q,taxon:undefined},{...o,taxonId:undefined}),false);
  for(const change of [{reviewed:"2200-01-01"},{reviewed:"2026-02-29"},{status:"draft"},{specialist:"true"},{reason:" "},{reason:"<img>"},{missing:"字".repeat(221)}]){
    assert.equal(approvedExercise({...q,...change},o),false);
  }
});
test("分類が属で止まっているだけの写真を採用しない。科や保留も設問で明示したときだけ解答にできる",()=>{
  assert.deepEqual(evidencePool([],records),[]);
  assert.deepEqual(evidencePool([null,o,{...q,status:"draft"}],records),[]);
  assert.deepEqual(evidencePool([q],new Map()),[]);
  for(const answer of ["species","genus","family","order","class","hold"]){
    const choices=[{level:"hold",label:"保留"},{level:answer==="hold"?"genus":answer,label:"区分"}];
    assert.equal(approvedExercise({...q,answer,choices},o),true);
  }
  for(const choices of [null,q.choices.slice(0,2),[...q.choices,q.choices[0]],[...q.choices,{level:"family",label:"保留 "}],
    [...q.choices,{level:"unknown",label:"不確実"}],[null,q.choices[2]]])assert.equal(approvedExercise({...q,choices},o),false);
  assert.equal(approvedExercise({...q,answer:"family"},o),false);
});
test("依頼で伏せた名前が問題や解説に含まれる場合と、重複した設問は出さない",()=>{
  for(const word of [o.name,"例の種",q.visible,q.reason,q.missing,q.next])assert.deepEqual(evidencePool([q],records,new Set([word])),[]);
  assert.deepEqual(evidencePool([q,{...q,answer:"species"},q],records),[]);
  assert.deepEqual(evidencePool([q],records),[{obs:o,exercise:q,picked:null}]);
});
test("回答後にだけ根拠と次に撮る箇所を示す",()=>{
  for(const level of [null,"","order"])assert.equal(evidenceAnswer(q,level),"");
  const html=evidenceAnswer({...q,reason:"特徴A & B"},"hold");
  for(const label of ["例の属","写っている部分","裏側","特徴A &amp; B","次の角度",q.reviewed]) assert.ok(html.includes(label));
  assert.equal((html.match(/<dt>/g)||[]).length,4);
});
