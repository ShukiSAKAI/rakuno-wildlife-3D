import { test } from "node:test";
import assert from "node:assert/strict";
import { waitingControls } from "../src/community/waiting-controls.js";

function view(phase,{host=false,answer=0,watch=true,playing=false}={}) {
  const button=(op,label,icon,cls,pressed)=>`<button id="${op}" data-pressed="${pressed}">${label}</button>`;
  const mine=["user","記録係",answer,null,false,false,playing];
  return waitingControls({room:{phase,config:{watch}},mine,host,button,deadline:Date.now()+20000});
}

test("入室直後に退出と準備が見える。開始できるのは主催者だけ",()=>{
  const guest=view("open"),owner=view("open",{host:true});
  for(const r of [owner,guest])assert.match(r.foot,/id="exit"/);
  assert.match(guest.foot,/id="yes"/);
  assert.doesNotMatch(guest.foot,/id="check"/);
  assert.match(owner.foot,/id="check"/);
  assert.match(owner.ready,/id="yes".*id="no"/);
  assert.equal(guest.ready,"");
  assert.match(view("open",{answer:1}).foot,/id="no".*準備を取り消す/);
  assert.match(view("open",{answer:-2}).foot,/選手に変更/);
  assert.match(view("open",{answer:-2,host:true}).foot,/観戦で開始/);
});

test("参加確認は人数にかかわらず上端。返事と観戦の状態を文字でも区別する",()=>{
  const pending=view("check");
  assert.match(pending.top,/data-hall-time/);
  assert.match(pending.top,/参加する.*見送る/);
  assert.match(pending.top,/答えない場合/);
  assert.equal(pending.ready,"");
  assert.match(view("check",{answer:1}).top,/id="yes" data-pressed="true"/);
  assert.match(view("check",{answer:-1}).top,/id="no" data-pressed="true"/);
  assert.match(view("check",{answer:-2}).top,/自動で観戦/);
});

test("対戦中は観戦を許した部屋の待機者にだけ観戦を表示する",()=>{
  assert.match(view("play").foot,/id="watch"/);
  for(const r of [view("play",{playing:true}),view("play",{watch:false}),view("draw")]){
    assert.doesNotMatch(r.foot,/id="watch"/);
    assert.match(r.foot,/id="walk"/);
  }
});

test("時刻だけの更新で参加ボタンを作り直さない",()=>{
  const pending=view("check");
  assert.match(pending.top,/<b data-hall-time><\/b>/);
  assert.match(pending.top,/id="yes"/);
});
