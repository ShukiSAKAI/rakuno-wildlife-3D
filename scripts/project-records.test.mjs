import test from "node:test";
import assert from "node:assert/strict";
import {birdRecords,campusSurvey,choicesFor,chosenPhotos,makeReport,reportPhotos,rankGroups,
  topics,validProject,validProjects} from "../src/exploration/project-records.js";
import {newMatch} from "../src/map/survey.js";
import {projectPage} from "../src/exploration/project-page.js";
import {noteFor} from "../src/exploration/field-notes.js";
import {readFileSync} from "node:fs";

const all=JSON.parse(readFileSync(new URL("../data/observations.json",import.meta.url),"utf8")).observations;
const fixture=ids=>{
  const rows=all.filter(o=>ids.includes(o.id));
  return {rows,meta:new Map(rows.map(o=>[o.id,newMatch(o,"forest","a")])),owned:()=>true};
};
const crows=()=>fixture([324709540,334435562]);
function report(k,s,v={},now=Date.now()) {
  const g=choicesFor(k,s)[0];
  return g&&makeReport(k,g,chosenPhotos(g,topics[k].count),s,{choice:0,...v},now);
}
const marks={324709540:[0,35],334435562:[40,100]};
test("an active mystery or avoided group does not give away a name in a related note, list or saved answer",()=>{
  const source=fixture([326471543,324686963]);
  const answer="キビタキとツグミの月を比較した。";
  const migration=report("migration",source,{answer});
  assert(migration);
  const saved=structuredClone(migration);
  const ctx={state:{projects:{migration}},projectSource:()=>source};
  assert(!projectPage(ctx).includes("モンシロチョウ"));
  assert(noteFor("ツグミ").text.includes("キビタキ"));
  assert.equal(noteFor("ツグミ",new Set(["キビタキ"])),undefined);
  assert.equal(noteFor("ハシボソガラス",new Set(["ハシブトガラス"])),undefined);
  assert.match(projectPage(ctx,"migration"),/キビタキとツグミ/);
  source.rows=source.rows.filter(o=>o.name!=="キビタキ");
  source.restricted=true;
  const hidden=projectPage(ctx,"migration");
  assert.doesNotMatch(hidden,/キビタキ|ツグミ|<img/);
  assert.match(hidden,/報告済み/);
  source.restricted=false;
  assert(projectPage(ctx,"migration").includes(answer));
  assert.deepEqual(migration,saved);
});

test("family and genus use distinct owned species and the marked photos, no matter the order",()=>{
  const s=crows();
  const first=s.rows[0];
  s.rows.unshift({...first,id:85},{...first,id:98,name:"同じ種の別名"});
  assert.equal(rankGroups(s,"genus")[0].list.length,2);
  s.owned=o=>o.id>100;
  const a=report("family",s,{marks,answer:"  写真では分からない  "});
  assert.equal(a.answer,"写真では分からない");
  assert.equal(report("genus",s,{marks:{...marks,324709540:[110,37]}}),null);
  assert.equal(reportPhotos(a,s).length,2);
  s.owned=o=>o.id!==first.id;
  assert.deepEqual(reportPhotos(a,s),[]);
  assert.equal(choicesFor("target",s)[0].name,"カラス属");
});
test("a replaced photo, a private photo and an invalid import never substitute for evidence",()=>{
  const s=crows(),r=report("family",s,{marks});
  assert(validProject(r,"family"));
  assert(validProjects({family:r}));
  assert(validProjects(undefined));
  for(const value of [{ids:[324709540,324709540]},{marks:{}},{media:null},{media:{324709540:1}},{choice:"0"},{day:"2026-02-30"},{answer:"z".repeat(161)}]){
    assert(!validProjects({family:{...r,...value}}));
  }
  assert(!validProjects({toString:r}));
  s.rows[0]={...s.rows[0],photo:s.rows[1].photo};
  assert.deepEqual(reportPhotos(r,s),[]);
  s.rows[0].private=true;
  assert.equal(choicesFor("family",s).length,0);
});
test("grouping repeated spring and winter pictures keeps both owned seasons before a missing summer",()=>{
  const s=fixture(all.filter(o=>o.name==="ナナカマド").map(o=>o.id));
  s.owned=o=>[351920585,419482519].includes(o.id);
  const g=choicesFor("plant",s)[0];
  assert.equal(g.have,2);
  assert.deepEqual(chosenPhotos(g,2).map(o=>o.id),[351920585,419482519]);
  assert(report("plant",s));
  s.owned=()=>false;
  assert.equal(report("plant",s),null);
  assert.equal(choicesFor("colors0",s).length,0);
});
test("forest vs pond counts bird records only, not map districts or relocated and private records",()=>{
  const s=crows();
  s.meta.get(s.rows[1].id).place="water";
  const first=s.rows[0];
  for(const patch of [{moved:true},{obscured:true},{photoRestricted:true},{taxon_geoprivacy:"private"},{iconic:"Insecta"}]){
    const o={...first,id:s.rows.length+10,...patch};
    s.meta.set(o.id,{place:"forest",zone:"north"});
    s.rows.push(o);
  }
  assert.deepEqual(birdRecords(s),{forest:1,water:1});
  assert.equal(report("mystery",s).result.correct,2);
  s.meta.get(s.rows[1].id).place="other";
  assert.equal(choicesFor("mystery",s).length,0);
  assert.equal(campusSurvey(s).groups,2);
  assert.equal(choicesFor("campus",s).length,0);
  const v=fixture([324709540,334435562,357025183]);
  assert.equal(report("campus",v),null);
});
test("comparison pair must include both sides, and only an evidence-backed answer completes the question",()=>{
  const s=fixture([350149042,357025183,324978247,324846967,324686963,326471543]);
  const g=choicesFor("food",s)[0],photos=chosenPhotos(g,2,[357025183,324846967]);
  assert.equal(photos[0].name,"モンシロチョウ");
  assert.equal(report("food",s),null);
  assert.equal(makeReport("food",g,[...photos].reverse(),s,{choice:1}),null);
  assert(report("food",s,{choice:1}));
  assert(report("origin",s));
  assert.equal(report("migration",s).result.correct,0);
  assert(!report("colors0",s,{colors:[3,5]}));
  assert(!report("colors0",s,{colors:[3,-1,0]}));
  assert(report("colors0",s,{colors:[0,0,0]}));
});
test("thesis reuses a report, requiring a written explanation and the original media",()=>{
  const s=crows();
  assert.equal(choicesFor("thesis",s).length,0);
  s.reports={family:report("family",s,{marks})};
  assert.equal(report("thesis",s,{answer:"   "}),null);
  assert.equal(report("thesis",s,{answer:"横顔を比べた。二枚目は遠くて額が見えない。"}).ref,"family");
  s.owned=()=>false;
  assert.equal(choicesFor("thesis",s).length,0);
});
