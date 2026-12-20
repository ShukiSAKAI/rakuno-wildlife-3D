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

test("見せる写真や種類数は初期状態で非公開。受け取るのは種類ごとに上限のある番号だけ",()=>{
  const fields=shareOptions();
  for (const key of ["count","favorite","skills","badges","rank","records","volumes","cover","title"]) assert.equal(fields[key],false);
  const extras=profileExtras({hello:2,scene:0,buddy:6,private:"メモ",x:50,photos:[[1,2],[1,3],["2",1]],
    pins:[[0,5],[1,0],[20,6]],skills:[[10,13,4,0],[11,4,0,0],[0,-1,0,0]],since:202612});
  assert.deepEqual(extras,{hello:2,scene:0,buddy:6,photos:[[1,2]],pins:[[0,5]],skills:[[10,13,4,0]]});
  for (const since of [202612,202613,202600,"202612","2026-12-01",1.1,-1,null]) {
    assert.deepEqual(profileExtras({photos:[[1,2],[2,3],[3,4],[4,5]],since,pins:[[1,2,3]],skills:[[1,0,0,0,1]]}),{});
  }
});

test("すべて公開したときのプロフィール通知も送受信の上限に収まる",()=>{
  const extras=profileExtras({favorite:2147483647,count:10000,badges:10000,
    photos:[0,1,2].map(i=>[2147483647-i,2147483647]),pins:[[1,5],[3,5],[5,5]],
    skills:Array.from({length:11},(_,i)=>[i,10000,10000,10000]),
    scene:3,pose:2,color:3,pattern:2,field:11,hello:8,buddy:6,since:202612});
  assert.equal(extras.skills.length,11);
  const data={t:"p",id:"1".repeat(16),name:"林".repeat(16),style:"kankyo~abc123abc123",title:"a".repeat(25),extras};
  assert.ok(Buffer.byteLength(JSON.stringify(data))<=1024);
});

test("交流記録は初期状態で非公開。5件の整数以外は中継しない",()=>{
  assert.equal(shareOptions().outings,false);
  assert.equal(shareOptions({outings:true}).outings,true);
  for(const outings of [[1,2,3,4,"名前"],[1,2,3],[-1,0,0,0,0],[1,1,0,0,1e6]])
    assert.deepEqual(profileExtras({outings}),{});
  assert.deepEqual(profileExtras({outings:[3,2,1,1,0],room:"secret"}),{outings:[3,2,1,1,0]});
});

import {gesturePacket,receiveGesture} from "../src/community/activity.js";
test("photo gestures carry a compatible pose and no caller-supplied fields",()=>{
  for(const id of ["wings","branch","listen"]){
    const packet=gesturePacket(id);
    assert.equal(receiveGesture(packet),id);
    assert.ok(["joy","point"].includes(packet.g));
    assert.deepEqual(Object.keys(packet),["g","photo"]);
  }
  assert.equal(receiveGesture({g:"bow",photo:"wings"}),"bow");
  for(const bad of ["constructor",[],null,{},false,4,"a".repeat(1600)]){
    assert.equal(gesturePacket(bad),null);
    assert.equal(receiveGesture({g:bad,photo:bad}),null);
  }
});
