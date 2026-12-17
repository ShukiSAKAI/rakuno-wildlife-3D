import test from 'node:test';
import assert from 'node:assert/strict';
import { shareOptions,profileExtras,cleanStyle } from '../src/community/activity.js';
import { MOODS } from '../src/exploration/party.js';

test("着替えの伝達は学類名と部位の符号に限る",()=>{
  assert.equal(cleanStyle("joho~123abc123456"),"joho~123abc123456");
  for(const input of [null,{},["joho"],"unknown","<img>"])assert.equal(cleanStyle(input),"junkan");
  for(const code of ["a","123abc123~","123abc1234567","123abc123,shoku"])assert.equal(cleanStyle("jui~"+code),"jui");
});
import { loadNotes } from '../src/exploration/storage.js';

test("野帳の公開は本人が選ぶ。表示項目以外の値は通さない",()=>{
  assert.equal(shareOptions().count,false);
  assert.equal(shareOptions().badges,false);
  assert.equal(shareOptions({favorite:"true"}).favorite,false);
  assert.deepEqual(profileExtras({badges:17,favorite:34,count:302,lat:40,secret:"x"}),{favorite:34,count:302,badges:17});
  assert.deepEqual(profileExtras({favorite:-1,count:20000,badges:"1"}),{});
});

test('6種類の気分札と、旧版で招待を断った設定を保持する',()=>{
  assert.equal(MOODS[2],'今はひとりで');
  assert.equal(new Set(MOODS).size,6);
  for (const mood of [0,1,2,3,4,5,-1,6,null]) {
    const saved=loadNotes({getItem:()=>JSON.stringify({mood})});
    assert.equal(saved.mood,MOODS[mood]?mood:0);
  }
});
