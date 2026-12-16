import test from "node:test";
import assert from "node:assert/strict";
import { deliverGroupChat } from "./src/group-chat.js";
import { groupAudience, groupText, GROUP_TEXT_MAX, CHAT_BURST, CHAT_INTERVAL } from "../src/community/group-text.js";

function example() {
  const people = ["a","b","c","d"].map((id,i) => ({ws:id, a:{id,name:"人"+i,group:i < 2 ? "a" : "b"}}));
  const room = {
    out:[],
    sendTo(ws,m) {
      assert.ok(Buffer.byteLength(JSON.stringify(m))<=1024);
      this.out.push([ws,m]);
    },
    members(g) {return people.filter(p=>p.a.group===g && !p.a.replaced);}
  };
  function send(data={}, now=20000, from=people[0]) {
    room.out=[];
    deliverGroupChat(room, from.ws, from.a, {g:"a",to:"a,b",seq:1,text:"並木だよ",...data}, now);
    return room.out;
  }
  return {room,people,send};
}

test("制御文字・改行・空の文字を除外し、日本語、記号、珍しい漢字を保つ",()=>{
  for(const v of [null,{},[],false,42," \n　","\u200b\u200d","\ud800","\udfff","\u2069\t\uFEFF"])assert.equal(groupText(v),"");
  assert.equal(groupText("\t葉っぱ\r\n<岩> \u202e𠮷\0  "),"葉っぱ <岩> 𠮷");
  assert.equal(groupAudience(["c","b","a"]),"a,b,c");
});

test("宛先も表示名も中継で決める。本文と返事の宛先を分ける",()=>{
  const {send,room,people}=example();
  const out=send({id:"d", name:"別の人", extra:"書き足し", text:" 並木だよ "});
  const msg={t:"gc",g:"a",id:"a",name:"人0",text:"並木だよ"};
  assert.deepEqual(out,[["b",msg],["a",{...msg,seq:1,wait:0}]]);
  assert.ok(!JSON.stringify([room.chatLimits,people]).includes("並木だよ"));
});

test("別の班、脱退、顔ぶれの交代、一人の班では自由文を渡さない",()=>{
  const {send,people}=example();
  assert.deepEqual(send({g:"b",to:"c,d"}),[]);
  for(const data of [{seq:undefined},{seq:0},{seq:1.5},{seq:"1"},{seq:Infinity}])assert.deepEqual(send(data),[]);
  for(const data of [{to:"a,c"},{to:["a","b"]},{to:null},{to:"a,b,c"}])assert.equal(send(data)[0][1].why,"changed");
  people[2].a.group="a";
  assert.equal(send()[0][1].why,"changed");
  assert.deepEqual(send({to:"a,b,c"}).map(([who])=>who),["b","c","a"]);
  people[1].a.group=null; people[2].a.group=null;
  assert.equal(send({to:"a"})[0][1].why,"changed");
  people[0].a.group=null;
  assert.deepEqual(send(),[]);
});

test("上限は文字数で判定、拒否した文の本文は送り返さず枠も使わない",()=>{
  const {send,people}=example();
  for(const text of [[], 0, " ", "花".repeat(GROUP_TEXT_MAX+1),"𠮷".repeat(GROUP_TEXT_MAX+1)]) {
    assert.deepEqual(send({text}),[["a",{t:"gcError",g:"a",seq:1,why:"text",wait:0}]]);
  }
  people[0].a.name="𠮷".repeat(8);
  const text="𠮷".repeat(GROUP_TEXT_MAX);
  assert.equal(send({text})[0][1].text,text);
});

test("数通の会話はすぐに送れ、連投は本人だけに待ち時間が戻る。切断しても枠は戻らない",()=>{
  const {send,people}=example();
  for(let i=0;i<CHAT_BURST;i++)assert.equal(send({seq:i+1})[0][1].t,"gc");
  assert.deepEqual(send({seq:10}),[["a",{t:"gcError",g:"a",seq:10,why:"wait",wait:CHAT_INTERVAL}]]);
  const rejoined={ws:"a",a:{...people[0].a,chatAfter:undefined}};
  assert.equal(send({},20000+CHAT_INTERVAL-1,rejoined)[0][1].wait,1);
  assert.equal(send({},20000,people[1])[0][0],"a");
  assert.equal(send({},20000+CHAT_INTERVAL,rejoined)[0][1].t,"gc");
  assert.equal(send({},20000+CHAT_INTERVAL,rejoined)[0][1].why,"wait");
  assert.equal(send({},40000,rejoined)[1][1].wait,0);
});
