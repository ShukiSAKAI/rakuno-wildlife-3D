import test from "node:test";
import assert from "node:assert/strict";
import {records} from "../server/src/walk-records.js";
import {areaIndex} from "../src/exploration/records.js";
import {THEMES,LINES,MODES,matches,chooseThemes,feasible,slotsFor,completed,blankCard,put,advance,searchAreas,linesAt,
  createRound,nextGoal,joinRace,chooseSlot,placeRace,settleRace,playRace} from "../src/exploration/bingo.js";
import {startGame,syncPlayers,myRound,seatFor,playAction,addNote,targetNotice,MAX_NOTES,mergeWalk} from "../src/exploration/party.js";

test("候補の多い範囲だけを伝え、置いた写真と役割分担中の答えは出さない",()=>{
  const r={mode:"shared",card:blankCard(Array(9).fill("bird"))};
  const photos=[{id:1,x:-1,z:0},{id:2,x:-5,z:4},{id:3,x:300,z:640}].map(o=>({...o,iconic:"Aves"}));
  const a=searchAreas(r,0,photos);
  assert.deepEqual(a.map(x=>x.n),[2,1]);
  assert.deepEqual([a[0].x,a[0].z],[-80,80]);
  assert.ok(a.every(s=>s.r===115 && !s.id && !s.name));
  assert.ok(put(r.card,0,photos[0],"x"));
  assert.equal(searchAreas(r,0,photos).length,0);
  assert.equal(searchAreas(r,2,photos).reduce((n,s)=>n+s.n,0),2);
  assert.deepEqual(searchAreas({...r,mode:"duo"},2,photos),[]);
  r.card.photos=[1,2,0,3,0,4,0,5,0];
  assert.equal(linesAt(r.card,4),2);
});
test("班の手紙は一件ずつ更新し、他班の記録と古い控えには触れない",()=>{
  const prev={g:"a",notes:[{id:3,replies:{}}],round:{id:"abc"}};
  const note={id:3,replies:{p:1}},reply={event:"change",g:"a",note};
  const active=mergeWalk(prev,reply);
  assert.deepEqual(prev.notes[0].replies,{});
  assert.equal(active.notes.length,1);
  assert.equal(active.notes[0].replies.p,1);
  assert.equal(active.round,prev.round);
  assert.equal(mergeWalk({...prev,g:"b"},reply),null);
  assert.equal(mergeWalk(null,reply),null);
});
import {FIELD_KEY,loadNotes,saveNotes,keepLines} from "../src/exploration/storage.js";
import {createPlay} from "../src/exploration/play.js";

const byId=new Map(records.map(o=>[o.id,o]));
const archive={all:records,byId,item:id=>byId.get(id),visible:()=>records};
const fixtures=(mode="shared",players=["a","b"])=>startGame({mode,id:"group",seed:83},records,players);
const observed=(cell,used=[])=>records.find(o=>matches(cell,o) && !used.includes(o.id));
function roundTrip(state) {
  const store=new Map();
  assert.equal(saveNotes({setItem:(...args)=>store.set(...args)},state),true);
  assert.ok(store.has(FIELD_KEY));
  return loadNotes({getItem:k=>store.get(k)});
}

test("写真の番号で数え、同じ種類の別記録なら同じ列でも使える",()=>{
  const card=blankCard(Array(9).fill("any"));
  const a=records.find(o=>records.some(r=>r.taxonId===o.taxonId && o.id!==r.id));
  const b=records.find(o=>o.taxonId===a.taxonId && o.id!==a.id);
  assert.equal(put(card,8,a,"a"),true);
  assert.deepEqual(slotsFor(card,a),[]);
  assert.equal(put(card,0,a,"b"),false);
  assert.equal(put(card,0,b,"b"),true);
  assert.equal(put(card,9,b,"b"),false);
  assert.equal(put(card,1,null,"b"),false);
});

test("交点を最後に置くと四列分の日記が残る。再読込や再合流では切手が増えない",()=>{
  const state=loadNotes(null),r=fixtures(),card=blankCard(Array(9).fill("any"));
  r.card=card;
  for (let i=0;i<9;i++)if(i!==4)put(card,i,records[i],"a");
  assert.equal(keepLines(state,r).length,4);
  assert.equal(put(card,4,records[4],"a"),true);
  const items=keepLines(state,r);
  assert.equal(items.length,4);
  assert.ok(items.every(x=>x.cross===records[4].id && x.photos.includes(x.cross)));
  assert.equal(keepLines(roundTrip(state),r).length,0);
  assert.deepEqual(completed(card),LINES.map((_,i)=>i));
});

test("通常の盤は生き物のお題を三つ以上にして、最初から自動で置ける写真も残す",()=>{
  for (let n=0;n<60;n++) {
    const cells=chooseThemes(records,(384943+n*8371247)>>>0);
    const animals=cells.filter(k=>["insect","beast","spider","plant","fungi","bird"].includes(k));
    assert.ok(animals.length>=3);
    assert.ok(cells.filter(k=>["early","mid","late"].includes(k)).length<=1);
    assert.ok(cells.filter(k=>k.startsWith("zone")).length<=2);
    assert.ok(records.filter(o=>cells.filter(k=>matches(k,o)).length===1).length>=5);
  }
});
test("会の三マスは対角線。残り六マスは開催場所の写真を重ねずに埋められる",()=>{
  const fixed=["plant","bird","question"];
  for (let area=0;area<4;area++) for(let seed=5;seed<9;seed++){
    const cells=chooseThemes(records,seed,fixed,area);
    assert.equal(new Set(cells).size,9);
    assert.deepEqual([cells[0],cells[4],cells[8]],fixed);
    const local=records.filter(o=>areaIndex(o)===area);
    const rest=cells.filter(k=>!fixed.includes(k));
    const pool=new Map(rest.map(k=>[k,local.filter(o=>matches(k,o)).map(o=>o.id)]));
    assert.ok(feasible(rest,pool));
    const card=blankCard(cells);
    assert.equal(put(card,8,records[0],"a"),false);
    assert.equal(put(card,8,null,"a"),true);
    assert.equal(put(card,8,null,"b"),false);
  }
  for(const fixed of [["bird"],["bird","bird","any"],["any","bird","constructor"],[{},null,0]])assert.equal(chooseThemes(records,1,fixed),null);
  assert.equal(startGame({mode:"event",area:4,fixed},records,[]),null);
  assert.equal(chooseThemes(records.slice(0,5),11),null);
  assert.ok(!feasible(["one","two"],new Map([["one",[1]],["two",[1]]])));
});

test("担当は予約ではない。同じマスでの行き違いはほかの候補を返す",()=>{
  const r=fixtures(),send=(action,slot,o,user="a")=>playAction(r,user,{action,slot,id:o?.id,round:r.id},archive,r.players);
  r.card=blankCard(["any","any","any",...Array(6).fill("plant")]);
  const birds=records.filter(o=>o.iconic==="Aves");
  assert.equal(send("aim",0),"");
  assert.deepEqual(r.card.pencils,{a:0});
  assert.equal(send("find",0,birds[0],"b"),"");
  assert.deepEqual(r.card.pencils,{});
  assert.equal(send("find",0,birds[1]),"choose");
  assert.equal(send("find",1,birds[1]),"");
  assert.equal(send("find",0,birds[2]),"");
  assert.equal(r.card.photos[2],birds[2].id);
  assert.equal(send("find",0,birds[2]),"used");
  assert.equal(send("find",0,birds[3]),"full");
  assert.equal(send("aim",9),"invalid");
  assert.equal(playAction(r,"a",{action:"aim",round:"stale",slot:3},archive,r.players),"changed");
});

test("二人の探索では別の手がかりだけを渡し、正解したときだけ交代する",()=>{
  const r=fixtures("pair");
  const photo=myRound(r,"a",byId),map=myRound(r,"b",byId);
  assert.equal(photo.photo,r.goal);assert.equal(photo.zone,undefined);
  assert.equal(map.photo,undefined);assert.equal(map.zone.length,3);
  assert.equal(map.goal,undefined);
  assert.equal(playAction(r,"a",{action:"clue",choice:2,round:r.id},archive,r.players),"");
  assert.deepEqual(myRound(r,"b",byId).clues,[["a",2]]);
  assert.ok(!advance(r,records.find(o=>o.id!==r.goal),0,"b",records));
  assert.equal(r.turn,0);
  const old=r.goal;
  assert.ok(advance(r,byId.get(r.goal),0,"b",records));
  assert.notEqual(r.goal,old);assert.equal(r.clues.length,0);
  assert.equal(myRound(r,"b",byId).role,"photo");
  syncPlayers(r,["b"]);
  const alone=myRound(r,"b",byId);
  assert.ok(alone.alone && alone.zone && alone.photo);
  syncPlayers(r,["b","c"]);
  assert.equal(myRound(r,"c",byId).role,"map");
  assert.equal(myRound(r,"b",byId).zone,undefined);
});

test("役割ビンゴは一列ごと。最後の一枚を替えても盤が未完成なら終わらない",()=>{
  const r=fixtures("duo");r.card=blankCard(Array(9).fill("any"));
  for (let i=0;i<9;i++){
    const before=completed(r.card).length;
    assert.equal(myRound(r,"a",byId).role,before%2?"map":"photo");
    if(i===8){
      const last=byId.get(r.goal);
      nextGoal(r,[last]);assert.equal(r.goal,last.id);
    }
    assert.ok(advance(r,byId.get(r.goal),i,"a",records));
  }
  assert.equal(r.goal,0);
  assert.equal(new Set(r.card.photos).size,9);
});

test("八人には別の並びで同じ九題。全員の盤に一度ずつ同じ写真を配る",()=>{
  const players=Array.from({length:8},(_,i)=>"p"+i),r=fixtures("race",players);
  assert.equal(new Set(Object.values(r.race).map(x=>x.card.cells.join())).size,8);
  for(const row of Object.values(r.race))assert.deepEqual(row.card.cells.slice().sort(),r.card.cells.slice().sort());
  joinRace(r,"extra");assert.equal(Object.keys(r.race).length,8);
  const o=records.find(o=>slotsFor(r.card,o).length>=2);
  assert.ok(playRace(r,o,byId,players.slice(1)));
  assert.equal(r.race.p0.pending,o.id);
  assert.ok(placeRace(r,"p0",chooseSlot(r.race.p0.card,o),byId));
  for (const row of Object.values(r.race))assert.ok(row.card.photos.includes(o.id));
  assert.ok(!playRace(r,o,byId));
  syncPlayers(r,[...players.slice(1),"x"]);
  assert.ok(!r.race.p0 && r.race.x);
});

test("三列目の一手は途中で次の写真に替わらず、最後の選択に20秒を残す。時間切れでも同着を認める",()=>{
  const players=["a","b","c"],r=fixtures("race",players),t=Date.now();
  for (const row of Object.values(r.race)) {
    row.card=blankCard(Array(9).fill("any"));
    for(let i=0;i<6;i++)put(row.card,i,records[i],"a");
  }
  const play=(user,action,n,slot,dt=0)=>playAction(r,user,{action,id:records[n].id,slot,round:r.id},archive,players,t+dt);
  assert.equal(play("a","find",6),"");
  assert.equal(play("a","place",5,7),"changed");
  assert.equal(play("a","place",6,7),"");
  assert.deepEqual(r.winners,[]);
  assert.equal(myRound(r,"b",byId,t).waitMs,20000);
  assert.equal(play("a","find",7,0,1500),"last");
  assert.equal(play("b","place",6,6,7000),"");
  assert.equal(myRound(r,"c",byId,t+7000).waitMs,13000);
  assert.equal(play("a","settle",6,undefined,19999),"last");
  assert.equal(play("a","settle",6,undefined,20000),"");
  assert.deepEqual(r.winners,players);
  assert.ok(!myRound(r,"b",byId,t+20000).waitMs);
  assert.equal(r.turn,1);
});

test("同じ一枚で三列目をそろえたら同着。退出中の人は優勝しない",()=>{
  const r=fixtures("race",["a","b","c"]);
  for(const row of Object.values(r.race)){
    row.card=blankCard(Array(9).fill("any"));
    for(const i of [0,1,2,3,4,5])put(row.card,i,records[i],"a");
    assert.equal(completed(row.card).length,2);
  }
  syncPlayers(r,["a","b"]);
  playRace(r,records[6],byId);
  assert.ok(placeRace(r,"b",6,byId));assert.deepEqual(r.winners,[]);
  assert.ok(placeRace(r,"a",7,byId));assert.deepEqual(r.winners,["a","b"]);
  assert.ok(!playRace(r,records[7],byId));
});

test("三列勝負で一人の置き場所を待っている間にその人が抜けても、同じ一手の勝敗が決まる",()=>{
  const r=fixtures("race",["a","b"]);
  for(const row of Object.values(r.race)){
    row.card=blankCard(Array(9).fill("any"));
    for(let i=0;i<6;i++)put(row.card,i,records[i],"a");
  }
  playRace(r,records[6],byId);
  assert.ok(placeRace(r,"a",7,byId));
  assert.deepEqual(r.winners,[]);
  syncPlayers(r,["a"],byId);
  assert.deepEqual(r.winners,["a"]);
  assert.equal(r.race.b.pending,0);
  syncPlayers(r,["a","b"],byId);
  assert.deepEqual(r.winners,["a"]);
});
test("班分けは希望、空き、満員の順で決める。手紙の重複と別種の返信を断る",()=>{
  assert.equal(seatFor([2,1,3],4,0),0);
  assert.equal(seatFor([2,1,3],2,0),1);
  assert.equal(seatFor([2,2],2),-1);
  const notes=[],a=records[0],b=records.find(o=>o.taxonId!==a.taxonId);
  assert.equal(addNote(notes,a,0,"a",byId),"");
  assert.equal(addNote(notes,a,0,"b",byId),"duplicate");
  assert.equal(addNote(notes,b,a.id,"b",byId),"invalid");
  for(const o of records.slice(1,MAX_NOTES))assert.equal(addNote(notes,o,0,"b",byId),"");
  assert.equal(addNote(notes,records[MAX_NOTES],0,"b",byId),"inbox");
  const card=blankCard(["bird",...Array(8).fill("plant")]);
  const bird=observed("bird");card.pencils.b=4;
  assert.ok(targetNotice(bird,[],card,"b"));
  assert.ok(!targetNotice(bird,[],card,"a"));
  assert.ok(targetNotice({...bird,name:"鳥"},["鳥"],card,"a"));
});

function controller(state=loadNotes(null)) {
  const ctx={state,archive,ui:{showToast(){}},save(){},net:()=>({myId:"b"}),available:()=>true,
    send:()=>true,notice(){},close(){},go(){},bookOpen:()=>false,canOpen:()=>true};
  return {ctx,play:createPlay(ctx)};
}
test("仲間が取り置きと同じ最後のマスを埋めたら、二枚の見比べに残す",()=>{
  const {ctx,play}=controller();
  const r=fixtures();
  const candidates=records.filter(o=>o.iconic==="Aves").slice(0,2);
  r.card=blankCard(["bird","any",...Array(7).fill("plant")]);
  ctx.live={round:myRound(r,"b",byId)};
  play.receive(null,ctx.live);
  play.offer(candidates[0]);play.act("hold");
  const before=structuredClone(ctx.live);
  assert.ok(put(r.card,1,observed("plant"),"a"));
  play.receive(before,ctx.live);
  assert.equal(play.held(),candidates[0].id);
  const prior=structuredClone(ctx.live);
  assert.ok(put(r.card,0,candidates[1],"a"));
  play.receive(prior,ctx.live);
  assert.equal(play.collision.id,candidates[0].id);
  assert.equal(play.collision.slot,0);
  assert.ok(!play.held());
  let count=0;
  ctx.go=path=>{ assert.equal(path,"bingo/collision");count++; };
  play.afterClose();
  assert.equal(count,0,"取り置きの行き違いは別の写真を閉じても割り込まない");
  play.act("compareSlot");
  assert.equal(count,1);
  play.afterClose();
  assert.equal(count,1,"二枚を確認した後、別の写真を閉じたときに再表示しない");
  play.selectBoard("auto");
  assert.equal(play.collision,null);
});
test("一部が壊れた保存でも、無事な実地メモ・登録日・遊びは読み込める",()=>{
  const r=fixtures("race",["me","shiori"]);
  const broken={
    mine:r,active:"mine",dates:{庭:["2001-05-02","2001-05-02","2001-05-32",false],木:9},
    seasonal:{spring:{ids:5,names:[]},winter:{ids:[0,0],names:["",""],colors:[-1,-1,-1],front:-1,at:50}},
    pairs:{x:null,y:{ids:{}}},friend:{known:8},pages:[null,5,5,6],match:[null,5,{ids:null}],stamps:[null],
    read:{example:{active:true,count:20}},picks:[null,4],souvenirs:[{photos:[1,2,3]}],seen:{1:30,2:"bad"},
  };
  const restored=roundTrip(broken);
  assert.equal(restored.mine.id,r.id);
  assert.deepEqual(restored.seen,{1:30});
  assert.deepEqual(restored.pages,[5,6]);
  assert.deepEqual(restored.dates,{庭:["2001-05-02"]});
  assert.deepEqual(Object.keys(restored.seasonal),["winter"]);
  for(const k of ["read","pairs","friend"]) assert.deepEqual(restored[k],{});
  for(const k of ["match","stamps","souvenirs"]) assert.deepEqual(restored[k],[]);
  assert.equal(loadNotes({getItem(){throw Error("保存不可");}}).mine,null);
  assert.equal(saveNotes({setItem(){throw Error("上限");}},broken),false);
});
test("地図係がお題の交代を受け取ったら、前の一枚とヒントを忘れる",()=>{
  const {ctx,play}=controller(),r=fixtures("duo",["a","b"]);
  r.card=blankCard(Array(9).fill("any"));
  ctx.live={round:myRound(r,"b",byId)};
  play.receive(null,ctx.live);
  assert.ok(!ctx.live.round.photo && ctx.live.round.zone);
  play.offer(byId.get(r.goal));play.failure({why:"choose",id:r.goal});
  assert.equal(play.pending(),r.goal);
  ctx.hint=true;
  const prev=ctx.live;
  nextGoal(r,records);
  ctx.live={round:myRound(r,"b",byId)};
  play.receive(prev,ctx.live);
  assert.ok(!play.pending());
  assert.equal(ctx.hint,false);
});
test("取り置きとの入れ替えを送れなかった場合は元の二枚を保つ",()=>{
  const {ctx,play}=controller(),r=fixtures();
  r.card=blankCard(Array(9).fill("any"));
  ctx.live={round:myRound(r,"b",byId)};
  play.receive(null,ctx.live);
  play.offer(records[0]);play.act("hold");
  play.offer(records[1]);
  ctx.send=()=>false;
  play.offer(records[0]);
  assert.equal(play.held(),records[0].id);
  assert.equal(play.pending(),records[1].id);
  ctx.send=()=>true;
  play.offer(records[0]);
  assert.equal(play.held(),records[1].id);
  assert.equal(play.pending(),records[0].id);
});
test("距離と記録の更新で取り置きに失敗した一枚だけを戻す。手元の盤には影響しない",()=>{
  const {ctx,play}=controller(),r=fixtures();
  r.card=blankCard(Array(9).fill("any"));
  ctx.live={round:myRound(r,"b",byId)};
  play.receive(null,ctx.live);
  play.offer(records[0]);play.act("hold");
  play.offer(records[1]);
  play.failure({id:records[1].id,round:r.id,why:"near"});
  assert.equal(play.held(),records[0].id);assert.ok(!play.pending());
  play.offer(records[2]);
  play.failure({id:records[2].id,round:"old",why:"missing"});
  assert.equal(play.pending(),records[2].id);
  play.failure({id:records[2].id,round:r.id,why:"missing"});
  assert.ok(!play.pending());
  play.offer(records[3]);play.act("discard");
  assert.ok(!play.pending());assert.equal(play.held(),records[0].id);
});
test("自動、個人、班の盤を切り替えても、それぞれの進捗と取り置きは消えない",()=>{
  const {ctx,play}=controller();
  play.start("shared",false);
  const a=records.find(o=>slotsFor(play.current().card,o).length>1);
  play.offer(a);play.act("hold");assert.equal(play.held(),a.id);
  play.selectBoard("auto");
  assert.equal(play.current(),null);assert.ok(play.own());
  const online=fixtures();
  ctx.live={round:myRound(online,"b",byId)};
  play.receive(null,ctx.live);
  assert.ok(!play.held());
  const b=records.find(o=>o.id!==a.id && slotsFor(play.current().card,o).length>1);
  play.offer(b);play.act("hold");
  play.selectBoard("mine");assert.equal(play.held(),a.id);
  play.selectBoard("team");assert.equal(play.held(),b.id);
  const copy=controller(roundTrip(ctx.state));
  assert.equal(copy.play.held(),a.id);
  copy.play.inherit();
  assert.equal(copy.play.held(),b.id);
  copy.play.act("recall");
  const slot=slotsFor(copy.play.current().card,b)[0];
  copy.play.act("place",slot);
  assert.equal(copy.play.current().card.photos[slot],b.id);
  assert.equal(copy.ctx.state.lastTeam.card.photos[slot],0);
});
test("班のどの遊びも一人で続きを始めて保存できる",()=>{
  for(const mode of Object.keys(MODES)){
    const {ctx,play}=controller();
    const r=mode==="event"?startGame({mode,seed:3,id:"c",area:1,fixed:["bird","spring","question"]},records,["a","b"]):fixtures(mode);
    ctx.live={round:myRound(r,"b",byId)};play.receive(null,ctx.live);
    ctx.live=null;play.inherit();
    assert.equal(play.current().mode,mode);
    const copy=controller(roundTrip(ctx.state));
    assert.equal(copy.play.current().mode,mode);
    if(mode==="pair" || mode==="duo")assert.ok(copy.play.current().searching);
    if(mode==="race")assert.equal(copy.play.current().scores.length,2);
  }
});

test("盤を始める前は写真を開いても自動で進まない。自分で置いた写真だけを展示の候補にする",()=>{
  const {ctx,play}=controller();
  const kept=[],bird=observed("bird");
  ctx.keepBingoPhoto=o=>kept.push(o.id);
  ctx.state.seen[bird.id]=Date.now();
  assert.equal(play.offer(bird),false);
  assert.equal(play.current(),null);
  assert.deepEqual(kept,[]);
  const r=fixtures();
  r.card=blankCard(["bird",...Array(8).fill("plant")]);
  const plant=observed("plant");
  ctx.state.seen[plant.id]=Date.now();
  put(r.card,1,plant,"a");
  ctx.live={round:myRound(r,"b",byId)};
  play.receive(null,ctx.live);
  assert.deepEqual(kept,[]);
  const before=structuredClone(ctx.live);
  assert.ok(put(r.card,0,bird,"b"));
  play.receive(before,ctx.live);
  assert.deepEqual(kept,[bird.id]);
});
