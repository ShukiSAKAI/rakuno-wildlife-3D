import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {fieldIndex} from "../src/progress/field-index.js";
import {mediaOf} from "../src/exploration/records.js";
import {postKey,postKinds,postbag,readPost,validPost} from "../src/progress/postbag.js";
import {checkSection} from "../src/progress/save-data.js";
import {profiles} from "../src/observations/people/profiles.js";
import {portraitIds,portrait,portraitSheet} from "../src/observations/people/photographs.js";
import {lightAt,hello,noteTitle,moment,message} from "../src/observations/people/correspondence.js";
import {tierOf,relations,openingHint,memories,stillOpen,readLetter} from "../src/observations/people/connections.js";
import {questLine} from "../src/observations/npc-dialogue.js";
import {recallPhoto} from "../src/observations/people/recollection.js";

const read=name=>JSON.parse(fs.readFileSync(new URL("../data/"+name+".json",import.meta.url),"utf8"));
const {npcs,exclude}=read("quests");
const field=fieldIndex(read("observations").observations.map(o=>({...o,x:0,z:0})),new Set(exclude));

test("依頼人が振り返るのは本人に報告した一枚。別の写真や未登録の記録は使わない",()=>{
  const rows=field.byName.get("シラカンバ"), [one,two]=rows;
  const npc="yuzu",name=one.name,day=86400000,now=day*20;
  const item={t:day,npc,n:1,o:two.id};
  const base={book:{[name]:item},leaves:{collected:()=>rows},visible:()=>true,masked:()=>new Set(),history:{},npc,now};
  const recall=(params={})=>recallPhoto({...base,...params});
  assert.equal(recall(),two);
  for(const param of [
    {leaves:{collected:()=>[one]}},{masked:()=>new Set([name])},{visible:()=>false},
    {npc:"sora"},{now:day*2},{history:{[name]:now-day}},{history:{_last:{[npc]:now-day}}}
  ])assert.equal(recall(param),null);
  item.n=2;
  assert.equal(recall(),null);
  const first={who:npc,kind:"thanks",name,record:one.id,part:mediaOf(one),at:now-2*day};
  const later={who:"sora",kind:"reply",name,record:two.id,part:mediaOf(two),at:now-day};
  const letters=[later,first];
  assert.equal(recall({letters}),one);
  assert.equal(recall({letters,npc:"sora"}),null);
  assert.equal(recall({letters,npc:"sora",now:now+day}),two);
  first.part=123;
  assert.equal(recall({letters}),null);
  item.shown=true;
  assert.equal(recall({letters,npc:"sora",force:true}),null);
});
const first=field.byName.get("シラカンバ")[0],species=first.name;
const minori={def:npcs.find(n=>n.id==="minori")};
const season="spring";
const reports=[
  {who:"minori",reference:17,season,name:species,record:first.id,part:mediaOf(first),friend:"kaede",degree:1},
  {who:"minori",reference:18,season,name:species,remote:true,degree:3},
];
function box(allowed=()=>true){
  const store={raw:null,getItem(k){assert.equal(k,postKey);return this.raw}};
  const write=data=>{
    store.raw=JSON.stringify(data);
    assert.ok(checkSection(postKey,store.raw));
  };
  const open=()=>postbag(readPost(store),write,allowed,()=>17);
  return {mail:open(),open,store};
}

test("人物ごとに姿、趣味、紹介する相手、学内で記録された好きな生き物がある",()=>{
  assert.deepEqual(new Set(npcs.map(n=>n.id)),new Set(portraitIds));
  assert.equal(portraitIds.length,npcs.length);
  assert.equal(Object.keys(profiles).length,npcs.length);
  for(const def of npcs){
    const b=profiles[def.id];
    for(const key of ["talk","close","focus","hobby","voice","friend"])assert.ok(b[key],def.id);
    assert.ok(b.friend!==def.id&&profiles[b.friend],def.id);
    const found=field.byName.get(b.favourite);
    assert.ok(found?.length,b.favourite);
    if(!def.game)assert.ok(found.some(o=>def.groups.includes(o.iconic)),def.id);
    else assert.ok(questLine(def,"found",first.name).includes(first.name));
    assert.doesNotMatch(portrait({def,outfitKind:"autumn"}),/NaN|undefined/);
  }
  assert.equal(portrait({def:{id:"old"}}),"");
  assert.equal(portraitSheet("autumn","rain"),"rain");
  assert.equal(portraitSheet("spring","snow"),"winter");
  assert.equal(portraitSheet("summer","sunny"),"summer");
  assert.equal(portraitSheet("all"),"spring");
});

test("時刻・天気・親しさ・本当に届けた写真に応じて声をかける",()=>{
  assert.deepEqual([4,5,9,11,14,16,19,23].map(lightAt),["night","early","day","lunch","day","sunset","night","night"]);
  const weather={hour:6,weather:"rain"};
  for(const def of npcs){
    assert.match(hello(def,weather),/雨/);
    assert.match(hello(def,{hour:23,weather:"snow"}),/雪/);
    const a=moment(def,{...weather,reports:0});
    const b=moment(def,{...weather,reports:3,previous:species,notice:"葉の形"});
    assert.equal(a.length,1);
    assert.equal(b.length,3);
    assert.ok(b[1].text.includes(species)&&b[1].text.includes("葉の形"));
    assert.notEqual(a[0].text,b[2].text);
    assert.doesNotMatch(JSON.stringify(b),/undefined|null/);
  }
  assert.match(openingHint({def:{unlockAfter:10}},7,false),/あと3件/);
  assert.match(openingHint({def:{hours:[19,4]}},7,false),/翌朝4時/);
  assert.match(openingHint(minori,7,true,"野外帽"),/野外帽/);
  assert.deepEqual([0,1,2,3,5,6,9,10,110].map(tierOf),[0,1,1,2,2,3,3,4,4]);
  assert.equal(relations(2).more,1);
  assert.equal(relations(10).next,"");
});

test("同じ季節でなくても、過去の報告が裏付けられる時だけ思い出す",()=>{
  const m={id:"minori",inSeason:"summer",book:{[species]:{npc:"minori",shown:true}},saves:{},papers:[],allow:()=>true};
  assert.equal(memories(m),undefined);
  m.papers=[{...reports[0],kind:"thanks"}];
  assert.equal(memories(m),undefined);
  m.saves.spring={minori:{done:[species]}};
  assert.equal(memories(m),species);
  assert.equal(memories({...m,allow:()=>false}),undefined);
  assert.equal(memories({...m,id:"sora"}),undefined);
  assert.equal(memories({...m,papers:[],inSeason:season}),species);
});

test("受付時刻が同じでも同名のお願いに古い手紙を使えない",()=>{
  const {mail,open}=box(), s={at:17,active:species};
  mail.request("minori",season,s,true);
  mail.request("minori",season,s,false);
  assert.equal(mail.unread,1);
  const [notice]=mail.data.letters;
  assert.equal(notice.name,undefined);
  assert.ok(stillOpen(notice,s,season));
  assert.ok(!stillOpen(notice,s,"summer"));
  assert.ok(!stillOpen(notice,{...s,active:""},season));
  const first=mail.report(reports[0]);
  assert.equal(first.kind,"thanks");
  assert.equal(mail.report({...reports[0],remote:true}),undefined);
  assert.equal(mail.unread,2);
  assert.ok(notice.read);
  mail.read(first.n);
  mail.read(first.n);
  const next=open();
  assert.equal(next.unread,1);
  const newAt=next.nextReference("minori",season);
  assert.equal(newAt,18);
  assert.ok(!stillOpen(notice,{...s,at:newAt},season));
  assert.equal(next.nextReference("sora",season),17);
  next.request("minori",season,{...s,at:newAt},false);
  next.report(reports[1]);
  for(let i=0;i<2;i++){
    next.seasonal("minori","winter");
    next.invitation("shiori",624);
  }
  assert.deepEqual(new Set(next.data.letters.map(l=>l.kind)),new Set(postKinds));
  assert.equal(next.data.letters.length,8);
  for(const l of next.data.letters){
    assert.equal(noteTitle(l),message(l)[0]);
    assert.doesNotMatch(message(l).join(""),/undefined|null/);
  }
  assert.deepEqual(next.data,open().data);
});

test("本人の登録、現在の公開写真、表示設定を開く度に確かめる",()=>{
  const l={...reports[0],kind:"thanks"};
  const ctx={st:()=>({active:species,at:17}),season:()=>season,reported:()=>true,allow:()=>true,
    byId:id=>field.byId.get(id),visibleRecord:()=>true,visible:()=>true,gifts:()=>[{tier:1,item:"葉っぱ"}]};
  const read=(patch={})=>readLetter(l,minori,{...ctx,...patch});
  assert.equal(read().picture,first);
  assert.match(read().lines.join(""),/葉っぱ/);
  for(const patch of [{reported:()=>false},{allow:()=>false}]){
    assert.ok(!read(patch).picture);
    assert.ok(!read(patch).lines.join("").includes(species));
  }
  assert.ok(!read({visibleRecord:()=>false}).picture);
  l.part++;
  assert.ok(!read().picture);
  l.kind="notice";
  assert.ok(!read({visible:()=>false}).lines.join("").includes(species));
  assert.ok(read().lines.join("").includes(species));
  l.kind="introduce";
  l.recipient="kaede";
  const peer={def:{id:"kaede"}};
  const result=read({get:()=>peer,known:()=>false,call:()=>assert.fail("出会う前の相手の名前を表示した"),here:()=>true,where:()=>"丘の上"});
  assert.equal(result.peer,peer);
  assert.match(result.lines.join(""),/丘の上/);
});

test("体験や見本では手紙を変えない。古いものから整理し異常な記録を読み込まない",()=>{
  let ok=false;
  const {mail,open,store}=box(()=>ok);
  mail.report(reports[0]);mail.request("minori","spring",{active:species,at:17});
  mail.seasonal("minori","autumn");mail.invitation("shiori",624);
  assert.equal(store.raw,null);
  ok=true;
  for(let i=1;i<=196;i++)mail.request("minori",season,{active:species,at:i},true);
  assert.equal(open().data.letters.length,192);
  assert.equal(mail.data.letters[0].n,196);
  assert.equal(mail.data.letters.at(-1).n,5);
  ok=false;
  mail.read(196);mail.reset();
  assert.equal(mail.unread,192);
  for(const patch of [{who:"__proto__"},{name:"<b>"},{record:-1},{text:"私信"},{at:-1},{kind:"study"},{read:1},{n:201}]){
    const bad={...mail.data,letters:[{...mail.data.letters[0],...patch}]};
    assert.equal(validPost(bad),false);
    assert.equal(checkSection(postKey,JSON.stringify(bad)),false);
  }
  store.raw="bad";
  assert.equal(open().unread,0);
  ok=true;mail.reset();assert.equal(open().unread,0);
});
