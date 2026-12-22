import test from "node:test";
import assert from "node:assert/strict";
import { labelSpot } from "../src/community/broadcast.js";

test("観戦の名札は操作ボタンや上位の表を避け、余白がなければ重ねない",()=>{
  const screen={width:320,height:568};
  const blocked=[{x:102,y:147,w:180,h:146},{x:254,y:176,w:108,h:204}];
  const focus=labelSpot(screen,blocked,160,217,104,35,true);
  assert.ok(focus && focus.y-17.5>=222 && focus.x+52<=198);
  assert.ok(Math.abs(focus.y-217)<=24 && Math.abs(focus.x-160)<=24);
  assert.equal(labelSpot(screen,blocked,160,217,104,35),null);
  assert.equal(labelSpot(screen,[focus],focus.x,focus.y,104,35,true),null);
  assert.equal(labelSpot(screen,[],11,120,78,20),null);
  assert.deepEqual(labelSpot(screen,blocked,160,350,104,35,true),{x:160,y:350,w:104,h:35});
});
import { poseAt,liveTime,timeline,highlights,report } from "../src/community/broadcast.js";
const actor=(id,x,it=0,at=0)=>[id,x,0,it,0,0,id,1,0,at,0];

for(const speed of [16,56])test(speed+"m/s の選手が100ms更新、150ms配信でも等速で進む",()=>{
  const tape={frames:[],picks:[]},clock={},out={},moves=[];
  let pos=0;
  for(let i=0;i<720;i++){
    const now=i*1000/60;
    if(i%9===0){
      const at=Math.floor(i/6)*100;
      const row=actor("a",at*speed/1000,0,at);
      if(speed===56){row[7]=at*.01;row[10]=1;}
      addFrame(tape,{ms:now-3000},[row],now);
    }
    const latest=tape.frames.at(-1);
    const t=liveTime(clock,latest,now);
    poseAt(timeline(tape,t),0,latest.rows[0],out,true);
    const d=(out.x-pos)*(1-Math.exp(-32/60));
    pos+=d;
    if(i>90)moves.push(60*d);
    if(i>90 && speed===56)assert.ok(Math.abs(out.y-t*.01)<.001);
  }
  assert.ok(Math.min(...moves)>speed-.01 && Math.max(...moves)<speed+.01);
});
test("自動カメラは接近中の二人を選び、札集め中は追跡戦と判定しない",()=>{
  const rows=[actor("a",0,1),actor("b",4),actor("c",40)];
  assert.equal(highlights(rows,"normal",{}).subject,rows[1]);
  assert.equal(highlights(rows,"normal",{gather:true}).other,undefined);
  assert.equal(highlights(rows.slice(0,2),"grow",{}).last,true);
  assert.equal(highlights(rows.slice(1),"hunt",{gold:[[22,0]]}).crowd,2);
});
test("同じ捕獲と金札には繰り返し速報を出さない",()=>{
  const rows=[actor("鬼",0,1),actor("選手",5)],state={};
  const event={caught:{at:42,by:"鬼",target:"選手"}};
  assert.match(report(state,rows,"normal",event,100),/捕まえた/);
  assert.equal(report(state,rows,"normal",event,300),"");
  const prize={prize:{at:45,id:"選手"}};
  assert.match(report(state,rows,"normal",prize,400),/金札/);
  assert.equal(report(state,rows,"normal",prize,500),"");
});

import {addFrame,frameIndex} from "../src/community/replay.js";

test("巻き戻すとその時点の札の枚数に戻り、会話や部屋の情報は保存しない",()=>{
  const tape={frames:[],picks:[]};
  const msg={left:120,pass:"secret",message:"secret",room:"secret"};
  addFrame(tape,msg,[],200);
  tape.picks.push([1,4]);
  addFrame(tape,msg,[],350);
  addFrame(tape,msg,[],500);
  assert.equal(frameIndex(tape.frames,999),2);
  assert.equal(frameIndex(tape.frames,150),1);
  assert.equal(tape.frames[frameIndex(tape.frames,149)].n,0);
  assert.equal(JSON.stringify(tape).includes("secret"),false);
});
test("切断中に走り続けず、別人や瞬間移動の位置へつながない",()=>{
  const a=actor("a",1),b=actor("a",4,0,100),out={};
  const tape={frames:[{t:0,rows:[a]},{t:100,rows:[b]}]};
  poseAt(timeline(tape,50),0,a,out,false);
  assert.equal(out.x,2.5);
  poseAt(timeline(tape,5000),0,b,out,true);
  assert.ok(out.x<7);
  b[1]=100;
  poseAt(timeline(tape,50),0,a,out,false);
  assert.equal(out.x,1);
  b[1]=4;b[6]="b";
  poseAt(timeline(tape,50),0,a,out,false);
  assert.equal(out.x,1);
});
