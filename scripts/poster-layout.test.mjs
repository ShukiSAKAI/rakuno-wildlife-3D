import test from "node:test";
import assert from "node:assert/strict";
import { posterOverview, posterStep, CW, CH } from "../src/community/poster-layout.js";

test("企画展は空き区画を除いて、同じ二作品なら掲示位置によらず同じ大きさで見せる",()=>{
  const panel=[330,510,16,12];
  const pair=n=>[{x:n*CW,y:CH*5},{x:(n+1)*CW,y:CH*5}];
  const empty=posterOverview([],...panel), first=posterOverview(pair(0),...panel);
  const last=posterOverview(pair(14),...panel);
  assert.ok(first.s > 5*empty.s);
  assert.equal(first.s,last.s);
  assert.ok(Math.abs(last.x+14*CW*last.s-first.x)<1e-6);
  assert.ok(first.x+60*first.s>0);
  assert.ok(first.x+(2*CW-60)*first.s<330);
  assert.ok(first.y+5*CH*first.s>0);
  assert.ok(first.y+6*CH*first.s<510);
});

test("離れた展示を収めて端の作品も選べる。場所選びでは空き枠も含める",()=>{
  const panel=[510,190,16,12];
  const positions=[{x:CW*3,y:0},{x:CW*10,y:11*CH}];
  const {s,x,y}=posterOverview(positions,...panel);
  for(const p of positions){
    assert.ok(x+(p.x+60)*s>=0 && x+(p.x+CW-60)*s<=510);
    assert.ok(y+p.y*s>=0 && y+(p.y+CH)*s<=190);
  }
  const all=posterOverview([],...panel);
  assert.ok(all.x>=0 && all.y>=0);
  assert.ok(all.x+16*CW*all.s<=510 && all.y+12*CH*all.s<=190);
});

test("企画展の続きは末尾に届き、もう一度押すと上端を読める",()=>{
  for(const h of [115,180,232,420]){
    let top=10, bottom=top+550, down=0;
    for(let n=0;n<10;n++){
      const amount=posterStep(top,bottom,h);
      if(amount>=0)break;
      assert.ok(Math.abs(amount)<h);
      top+=amount;bottom+=amount;down++;
    }
    assert.ok(down>0&&bottom<h);
    assert.ok(Math.abs(top+posterStep(top,bottom,h)-10)<.01);
  }
});
test("企画展の中央に紙がないときと全体が見えているときはページを送らない",()=>{
  assert.equal(posterStep(20,300,330),0);
  assert.equal(posterStep(440,880,360),0);
  assert.equal(posterStep(-670,-23,380),0);
});

test("紙の途中で切れた写真を、次の表示で上から読めるようにする",()=>{
  const step=posterStep(-96,397,200,[124,121]);
  assert.equal(step,-115);
  assert.ok(121+step>0&&124+step+101<200);
});
