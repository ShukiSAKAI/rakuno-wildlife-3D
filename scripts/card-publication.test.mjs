import test from "node:test";
import assert from "node:assert/strict";
import {profileExtras,shareOptions,BOOK_FIELDS,limitSharing} from "../src/community/activity.js";
import {profilePost,publishCards,withinLimit,cardFor,awardNumber,findAward} from "../src/community/card-publication.js";
import {showsMore} from "../src/community/card-audience.js";
import {deliverGroupCard} from "../server/src/group-card.js";

const expose=Object.fromEntries(Object.keys(BOOK_FIELDS).map(k=>[k,true]));
const profile={name:"鳥".repeat(16),style:"junkan~v"+"a".repeat(18),title:"Actinopterygii"};
const raw={scene:3,pose:2,color:3,pattern:2,field:11,hello:8,buddy:6,outings:[999999,999999,999999,999999,999999],
  count:10000,records:100000,rank:14,named:1,badges:10000,award:4294967295,volumes:255,levels:Array(8).fill(5),
  photos:[0,1,2].map(i=>[2147483647-i,2147483647]),pins:[[1,5],[3,5],[5,5]],
  skills:Array.from({length:11},(_,i)=>[i,10000,10000,10000]),cover:[3,8,4,3,6,6,9,12,11,2147483647,2147483647]};
const info=(access,fields=expose)=>({raw,fields:{...fields,access},profile,group:"evening",hasGroupCards:true});
test("初期状態と旧設定では、選択を引き継いでも野帳の内容を送らない",()=>{
  for(const a of [undefined,"self","friend","public",{},["all"],false,0]){
    assert.equal(shareOptions({access:a}).access,"self");
    const x=profilePost(info(a));
    assert.deepEqual(x.publicCard.extras,{});assert.equal(x.publicCard.title,"");
    assert.equal(x.privateCard,null);
  }
  assert.deepEqual(profileExtras({notes:"メモ",date:Date.now(),since:202611,id:1,handle:"アカウント",bio:"授業"}),{});
  assert.equal(shareOptions({access:"group",since:true}).since,undefined);
});
test("別のタブからは公開を狭める変更だけが届く。保存の取り消しで公開も取り消す",()=>{
  const elsewhere=shareOptions({...expose,access:"all",look:false,count:false});
  const scopes=["self","group","all"];
  for(const [i,access] of scopes.entries()){
    const current=shareOptions({...expose,access,favorite:false,activity:false});
    for(const [j,other] of scopes.entries()){
      const limited=limitSharing(current,{...elsewhere,access:other});
      assert.deepEqual(limited,{...current,access:scopes[Math.min(i,j)],look:false,count:false});
      assert.deepEqual(limitSharing(limited,elsewhere),limited);
    }
    assert.deepEqual(limitSharing(current,null),shareOptions({look:false,activity:false}));
  }
});
test("共有する項目以外は出さない。新しい称号を選んでも隠す設定を優先",()=>{
  const bare=cardFor(raw,{look:false});
  assert.deepEqual(bare,{scene:3,pose:2,color:3,pattern:2,hello:8});
  const only=profilePost(info("all",{count:true,rank:true,look:false}));
  assert.equal(only.publicCard.style,"junkan");
  assert.deepEqual(only.publicCard.extras,{...bare,rank:14,count:10000,named:1});
  assert.equal(only.publicCard.title,"");
  const both=profilePost(info("all"));
  assert.equal(both.publicCard.title,"");assert.equal(both.publicCard.extras.award,raw.award);
  const hidden=profilePost({...info("group"),hide:true});
  assert.equal(hidden.privateCard.extras.award,undefined);assert.equal(hidden.privateCard.title,"");
  const old=profilePost({...info("all"),raw:{}});
  assert.equal(old.publicCard.title,profile.title);
  assert.equal(only.privateCard,null);
  const rows=[{title:"一冊",id:"species.30"}];
  assert.equal(findAward(rows,awardNumber(rows[0].id)),"一冊");
  assert.equal(findAward(rows,"<img>"),"");
});
test("最大値の着替え、十一分野、8巻、写真、装丁も一つの通知に収まる",()=>{
  for(const key of Object.keys(raw))assert.deepEqual(profileExtras(raw)[key],raw[key]);
  for(const a of ["group","all"]){
    const {privateCard,publicCard}=profilePost(info(a));
    const packet=privateCard||publicCard;
    assert.deepEqual({...packet.extras,favorite:undefined},{...raw,favorite:undefined});
    assert.ok(withinLimit(JSON.stringify({...packet,id:"f".repeat(16)})));
    assert.ok(withinLimit(JSON.stringify({...packet,name:"字".repeat(16),id:"f".repeat(16)})));
  }
  assert.equal(withinLimit("鳥".repeat(342)),false);
});
test("誤った部品や記録、自由記述、上限外の数字は送らない",()=>{
  for(const cover of ["off",{},null,raw.cover.slice(0,7),[...raw.cover,1],[...raw.cover.slice(0,9),1,0]]){
    assert.deepEqual(profileExtras({cover}),{});
  }
  for(let i=0;i<11;i++){
    const cover=[...raw.cover];cover[i]++;
    assert.deepEqual(profileExtras({cover}),{});
  }
  for(const levels of [[],null,Array(8).fill("5"),[0,0,0,0,0,0,0,6]]){
    assert.deepEqual(profileExtras({levels,rank:"4",named:1,award:4294967296,records:100001,volumes:256}),{});
  }
});
test("班の専用通知は同じ班の端末にだけ渡す。送り主は中継が確定し、後から来る人の名簿には保存しない",()=>{
  const result=[];
  const room={members:()=>["a","b","c","d"].map((id,i)=>({ws:id,a:{id,group:i===2?"other":"evening",replaced:i===3}})),
    sendTo:(id,msg)=>result.push({id,msg})};
  const user={id:"a",group:"evening"};
  const m={...profilePost(info("group")).privateCard,id:"d",note:"自分のメモ"};
  for(const group of ["other",null]){
    deliverGroupCard(room,"a",{...user,group},m);
    deliverGroupCard(room,"a",user,{...m,g:group});
  }
  assert.equal(result.length,0);
  deliverGroupCard(room,"a",user,m);
  assert.equal(result.length,1);
  assert.equal(result[0].id,"b");assert.equal(result[0].msg.id,"a");
  assert.equal(result[0].msg.note,undefined);assert.equal(result[0].msg.extras.rank,14);
  assert.deepEqual(user,{id:"a",group:"evening"});
  assert.equal(profilePost({...info("group"),hasGroupCards:false}).privateCard,null);
  assert.deepEqual(profilePost({...info("group"),hasGroupCards:false}).publicCard.extras,{});
});
test("公開先を狭めるときは公開分を消してから班に送り、自分だけに戻したら班でも消す",()=>{
  const sent=[];const client=publishCards(s=>sent.push(JSON.parse(s)));
  client.publish(info("all"));
  client.publish(info("group"));
  client.publish(info("group"));
  client.publish(info("group"),true);
  client.publish(info("self"));
  assert.deepEqual(sent.map(m=>[m.t,m.extras.rank]),[["p",14],["p",undefined],["pg",14],["pg",14],["pg",undefined]]);
  assert.deepEqual(sent[1].extras,{});
  client.reset();client.publish(info("self"));
  assert.equal(sent.length,6);
});

test("証の宛先や項目が増えた場合だけ、保存より先に相手の見え方を確認する",()=>{
  const me=shareOptions({look:false,activity:false});
  const team={...me,access:"group",count:true};
  const world={...team,access:"all"};
  assert.equal(showsMore(me,team),true);
  assert.equal(showsMore(team,world),true);
  assert.equal(showsMore(world,team),false);
  assert.equal(showsMore(team,me),false);
  assert.equal(showsMore(me,{...me,count:true}),false);
  assert.equal(showsMore(me,{...me,look:true}),true);
  assert.equal(showsMore(me,{...me,activity:true}),true);
  assert.equal(showsMore(world,{...team,cover:true}),true);
});
