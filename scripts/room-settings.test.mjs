import assert from "node:assert/strict";
import { test } from "node:test";
import { roomSettings, validRoomPassword } from "../src/community/room-rules.js";

const room={rule:"normal",areas:["central","campus"],capacity:0,fill:-1,count:0,level:1,duration:420,listed:true,watch:true,call:0};

test("設定変更後も全員が参加できる会場と定員を確保する",()=>{
  const change=patch=>roomSettings(room,{...room,...patch},7);
  assert.ok(change({capacity:6}).error);
  assert.ok(change({areas:["central"]}).error);
  assert.ok(change({rule:"hunt"}).error);
  assert.ok(change({areas:["campus"],count:32}).error);
  assert.deepEqual(change({rule:"grow",capacity:7}).config,{...room,rule:"grow",capacity:7});
  const hunt={...room,rule:"hunt"};
  assert.ok(roomSettings(hunt,room,3).error);
  assert.ok(roomSettings(hunt,{...hunt,count:1},3).error);
  assert.deepEqual(roomSettings(hunt,hunt,3).config,hunt);
});

test("部屋の合言葉は空欄か4〜20文字。入力画面と中継で同じ数え方を使う",()=>{
  for (const pass of ["","シラカバ","𠮷".repeat(20)]) assert.equal(validRoomPassword(pass),true);
  for (const pass of [undefined,{},23,"𠮷".repeat(3),"あ".repeat(21),"改行\n不可","\u200b見えない"])
    assert.equal(validRoomPassword(pass),false);
});
