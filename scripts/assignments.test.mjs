import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {fieldIndex} from "../src/progress/field-index.js";
import {fieldLedger} from "../src/progress/field-ledger.js";
import {deskFor,assignedRecords,targetOf,specials,optionsFor,makeTrail,purpose,suggestions,lowerDifficulty,bonus,allowedFor,specialKinds} from "../src/observations/assignments.js";
import {matchAlbum} from "../src/games/tag/tag-album.js";
const now=Date.parse("2026-12-18T14:55Z");
const o=(id,name="植物ア",extra={})=>({name,iconic:"Plantae",id,x:id*100,z:2,date:"2026-12-15",
  obscured:false,photoRestricted:false,user:"reporter",photoCredit:"no rights reserved",
  photo:`https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/small.jpg`,...extra});
const records=[o(1),o(2,undefined,{grade:"research",date:"2023-10-12"}),o(3,"植物イ"),o(4,"鳥ウ",{iconic:"Aves"}),o(5,"花エ")];
const field=fieldIndex(records);
const people=["Plantae","Plantae","Aves",""].map((group,i)=>({
  cands:[],def:{id:"giver"+i,game:group?"":"guide",groups:[group]},mesh:{position:{x:i*10,z:0}},state:{},
}));
test("the desk follows the actual assignment and has a fallback",()=>{
  const [p,q,b,g]=structuredClone(people);
  const route=()=>deskFor(records[0],[p,q,b,g],n=>n.state,{x:1,z:0});
  assert.equal(route().person,p);
  q.cands.push("植物ア");assert.equal(route().person,q);
  p.state.active="植物ア";assert.equal(route().person,p);assert(route().active);
  p.state.active="花エ";q.state.paused="植物イ";assert.equal(route().person,g);
  g.state.active="魚ウ";assert(route().busy);
});
test("a held photo can be reported across seasons, never if masked or replaced",()=>{
  const s={trail:makeTrail("held",[records[0]])};
  const resolve=(idx,allow=true)=>assignedRecords(s,"植物ア",idx,()=>allow,()=>false);
  assert.equal(resolve(field)[0].id,1);
  assert.equal(resolve(field,false),null);
  assert.equal(resolve(fieldIndex([{...records[0],photo:records[1].photo}])),null);
  assert.equal(resolve(fieldIndex([{...records[0],private:true}])),null);
  s.trail.kind="near";
  assert.equal(resolve(field),null);
});
test("only reachable tasks are proposed, with no duplicate names",()=>{
  const n={def:{id:"desk"},cands:field.names};
  const leaves=fieldLedger(field,()=>({"植物ア":{n:1,t:now,o:1}}),{},()=>now);
  const options=optionsFor({leaves,n,quest:name=>({records:field.byName.get(name)}),pos:{x:230,z:0},now});
  assert.equal(options.cards.length,3);
  assert.equal(new Set(options.cards.map(p=>p.name)).size,3);
  assert.deepEqual(options.special.map(p=>p.kind).sort(),Object.keys(specialKinds).sort());
  const years=options.special.find(p=>p.kind==="years");
  const both=assignedRecords({trail:years},years.name,field,()=>true,()=>true);
  assert.equal(both.length,2);assert.notEqual(both[0].date,both[1].date);
  assert.equal(targetOf(years,both).id,both[0].id);
  years.step=1;
  assert.equal(targetOf(years,both).id,both[1].id);
  assert.match(purpose(years,both),/2\/2/);
  const only=specials([{records:[{...records[0],photoCredit:"(c) me, some rights reserved (CC BY-NC)"}]}]);
  assert.deepEqual(only.map(p=>p.kind),["group","area","season"]);
});
test("difficulty bonuses cannot be increased retroactively",()=>{
  const s={active:"花エ",challenge:"expert"};assert.equal(bonus(s),5);
  lowerDifficulty(s,"hard");assert.equal(bonus(s),2);
  lowerDifficulty(s,"expert");assert.equal(bonus(s),2);
  for(const k of ["eased","hint","story"])assert.equal(bonus({...s,[k]:true}),0);
  for(const kind of ["held","free"])assert.equal(bonus({...s,trail:{kind}}),0);
  lowerDifficulty(s,"normal");assert.equal(bonus(s),0);
});
test("suggestions use the campus day and omit hidden and future photos",()=>{
  const rows=fieldIndex([...records,o(6,"未来の一枚",{date:"2027-01-01"})]);
  const ledger=fieldLedger(rows,()=>({}),{},()=>now);
  const pick=()=>suggestions(ledger,r=>r.id!==4,now);
  assert.equal(pick().month,12);
  assert.equal(pick().choices.length,3);
  assert.deepEqual(pick(),pick());
  assert(!pick().choices.some(o=>o.id===4||o.id===6));
});
test("the same three slots persist across a match, duplicates and remote photos cannot enter",()=>{
  const log=[], matches=records.map(r=>({picks:[r,r]}));
  const ctx={canAddPhoto:o=>o.id!==1,addPhotos:rows=>!!log.push(...rows)};
  assert.equal(matchAlbum(ctx,matches,"disband","tag"),null);
  for(const rule of ["tag","grow","hunt"]) {
    const album=matchAlbum(ctx,matches,"time",rule);
    assert.equal(album.choices.length,4);
    assert(!album.save([records[0]]));
    assert(!album.save([{...records[1]}]));
    assert(!album.save([records[1],records[1]]));
    assert(!album.save(album.choices));
    assert(album.save([records[2]]));
    assert(!album.save([records[2]]));
    assert(album.save([records[1],records[3]]));
    assert.equal(album.left(),0);
    assert(!album.save([records[4]]));
  }
  assert.equal(log.length,9);
});
test("all live field species have a desk even outside preferred lists",()=>{
  const {observations}=JSON.parse(readFileSync("data/observations.json"));
  const {npcs,exclude}=JSON.parse(readFileSync("data/quests.json"));
  const bank=fieldIndex(observations.map(r=>({...r,x:0,z:0})),new Set(exclude));
  const available=npcs.filter(d=>!d.hours && !d.unlockAfter).map(def=>({def,cands:[],mesh:{position:{x:0,z:0}}}));
  assert(bank.names.length>400);
  for(const [name,rows] of bank.byName){
    const who=deskFor(rows[0],available,()=>({}),{x:0,z:0}).person;
    assert(who && (who.def.game==="guide"||allowedFor(who.def,rows[0])),name);
  }
});
