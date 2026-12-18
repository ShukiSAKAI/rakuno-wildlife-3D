import test from "node:test";
import assert from "node:assert/strict";
import {fieldIndex} from "../src/progress/field-index.js";
import {fieldLedger} from "../src/progress/field-ledger.js";
import {honours} from "../src/progress/honours.js";
import {checkSection} from "../src/progress/save-data.js";
import {postbag,validPost} from "../src/progress/postbag.js";
import {celebrations,memories,steps,validCelebrations} from "../src/shiori/celebrations.js";
import {homeAction} from "../src/shiori/shiori-home.js";

const now=Date.UTC(2026,11,19);
const one=(name,id)=>({name,id,date:"2025-12-15",iconic:"Aves",x:45,z:45,user:"campus",
  photo:`https://inaturalist-open-data.s3.amazonaws.com/photos/${id*2}/medium.jpg`,
  photoCredit:"no rights reserved",photoRestricted:false,obscured:false});
const spring=one("シラカンバ",2),snow=one("シラカンバ",3),jay=one("カケス",4),raven=one("ハシブトガラス",5);
const list=[spring,snow,jay,raven];
const field=fieldIndex(list);
const allow=()=>true;
function scene(){
  const s={},book={},leaves=fieldLedger(field,()=>book,null,()=>now);
  const a=honours({save:()=>{}});
  const update=()=>a.refresh({book,leaves,atlas:{data:{completed:{}}}});
  let enabled=true;
  const options={honours:()=>a,clock:()=>now,enabled:()=>enabled,save:()=>assert.ok(checkSection("shiori",JSON.stringify(s)))};
  const event=celebrations(s,options);
  const register=o=>{
    const first=!book[o.name];
    book[o.name]??={n:0,t:now+Object.keys(book).length};
    book[o.name].n++;book[o.name].o=o.id;
    leaves.register(o.name,o,"report",first);
    update();
  };
  update();
  return {book,leaves,a,event,register,s,options,live(b){enabled=b}};
}

test("一度に七つのお祝いが届いても、最新のものだけを先輩のホームに案内する",()=>{
  const {event,a,s,options,live}=scene();
  assert.equal(event.fresh(),null);
  assert.equal(event.unlocked(12),false);
  for(const n of steps){
    a.metrics.count=n;
    assert.equal(event.fresh(),n);
  }
  live(false);event.read(500);assert.equal(s.celebrations,undefined);
  live(true);event.read(500);assert.equal(event.fresh(),null);
  event.read(10);assert.equal(s.celebrations.read,500);
  const replay=celebrations(structuredClone(s),options);
  assert.equal(replay.fresh(),null);
  assert.ok(steps.every(replay.unlocked));
  assert.equal(replay.unlocked("final"),false);
  assert.equal(homeAction(2,true,true,"final")[0],"data-notes");
  assert.equal(homeAction(0,false,true,30)[0],'data-cheer="30"');
  assert.equal(homeAction(0,true,true,"final")[0],'data-cheer="final"');
});
test("全種の一枚目は最初に報告した写真。最後の写真やお気に入りに置き換えない",()=>{
  const {register,leaves,a,event}=scene();
  register(spring);register(jay);register(snow);
  leaves.toggle(jay.name);
  const recall=memories(a.metrics,allow,event.log);
  assert.equal(recall.photos[0],jay);assert.equal(recall.first,spring);
  assert.equal(recall.firstName,spring.name);assert.equal(recall.known,true);
  assert.equal(memories(a.metrics,o=>o===jay,event.log).firstName,"");
  assert.equal(event.complete(jay,allow),false);
  register(raven);assert.equal(event.fresh(),"final");
});
test("修了日は一度だけ。見送り後にも再開でき、写真の変更や公開範囲を尊重する",()=>{
  const {a,leaves,book,event,register,live}=scene();
  for(const o of [spring,jay,raven])register(o);
  assert.equal(a.has("final"),true);assert.equal(leaves.data.milestones.species.n,3);
  event.read("final");assert.equal(event.fresh(),null);assert.ok(event.unlocked("final"));
  live(false);assert.equal(event.complete(spring,allow),false);
  live(true);assert.equal(event.complete(snow,allow),false);
  assert.equal(event.complete(jay,()=>false),false);
  assert.equal(event.complete(jay,allow),true);
  assert.equal(event.complete(raven,allow),false);
  assert.equal(event.log.date,now);assert.equal(event.log.photo,jay.id);
  const recall=memories(a.metrics,allow,event.log);
  assert.equal(recall.saved,jay);
  const changed=fieldIndex([spring,snow,raven,{...jay,photo:one("カケス",10).photo},one("トビ",15)]);
  const extra=fieldLedger(changed,()=>book,structuredClone(leaves.data),()=>now+1);
  a.refresh({book,leaves:extra,atlas:{data:{completed:{}}}});
  assert.equal(a.metrics.c.species.total,4);
  assert.equal(a.has("final"),true);assert.ok(event.unlocked("final"));assert.equal(extra.data.milestones.species.n,3);
  assert.ok(!memories(a.metrics,allow,event.log).saved);
});
test("日付不明や同時登録の一枚を最初と断定しない。写真がないときも修了できる",()=>{
  const {a,book,event,register}=scene();
  for(const o of list)register(o);
  book[spring.name].t=0;
  assert.equal(memories(a.metrics,allow,event.log).known,false);
  book[spring.name].t=book[jay.name].t;
  assert.equal(memories(a.metrics,allow,event.log).known,false);
  assert.equal(event.complete(null,()=>false),true);
  assert.equal(event.log.photo,0);
  for(const invalid of [{read:40},{photo:5},{medium:2},{date:9e15},{date:-1},{story:"name"},{later:0},{version:2}]){
    const bad={...event.log,...invalid};
    assert.equal(validCelebrations(bad),false);
    assert.equal(checkSection("shiori",JSON.stringify({celebrations:bad})),false);
  }
  const {log}=event;
  assert.equal(event.complete(null,allow),false);
  assert.equal(event.complete(jay,allow),true);
  assert.equal(log.date,now);
  assert.equal(log.photo,jay.id);
  assert.equal(event.complete(raven,allow),false);
});
test("古い手紙を整理した後にも、最後のお願いは既読の一通として残る",()=>{
  const mail=postbag(null,()=>{},allow,()=>now);
  mail.invitation("shiori",624);mail.read(1);
  for(let i=1;i<230;i++)mail.request("isao","spring",{active:"シラカンバ",at:i},false);
  mail.invitation("shiori",624);
  assert.ok(validPost(mail.data));assert.equal(mail.data.letters.length,192);
  const invites=mail.data.letters.filter(l=>l.kind==="invitation");
  assert.equal(invites.length,1);assert.equal(invites[0].n,1);assert.equal(invites[0].read,true);
});
