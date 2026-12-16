// 手元の一時データベースだけで確認し、実際の参加者、公開先、開発者の合言葉には触れない。
import assert from "node:assert/strict";
import test from "node:test";
import {DatabaseSync} from "node:sqlite";
import {WalkParties} from "./src/walk-parties.js";
import {records} from "./src/walk-records.js";

const day=86400000;
function session(t) {
  const db=new DatabaseSync(":memory:");
  t.after(()=>db.close());
  const sql={exec(q,...values){
    const list=db.prepare(q).all(...values);
    return {toArray:()=>list};
  }};
  sql.exec("CREATE TABLE group_book (group_id TEXT)");
  const connected=[],messages=[],notices=[];
  const room={
    members:g=>connected.filter(p=>p.a.group===g),
    sendTo(ws,m){messages.push(m);},
    broadcast(m){notices.push(m);},
  };
  const walks=new WalkParties(room,sql);
  room.announceGroup=g=>walks.sync(g,room.members(g));
  const host={id:"host",group:"one"},other={id:"listener",group:null},review={id:"editor",dev:true};
  const ws={serializeAttachment(){}};
  const rec=records[3];
  const g={host:host.id,capacity:2,notes:[],round:{mode:"shared",card:{photos:[rec.id],media:[rec.media]}}};
  walks.save(host.group,g);
  const gallery=(a,action,extra={},at=Date.now())=>{
    messages.length=0;
    walks.gallery(ws,a,{action,...extra},at,a.id);
    const m=messages[0];
    if (m.t==="walkPart") return JSON.parse(messages.map(m=>m.part).join(""));
    return m;
  };
  const submit={id:rec.id,media:rec.media,until:Date.now()+day,focus:1};
  return {walks,room,connected,notices,ws,host,other,review,sql,rec,g,gallery,submit,messages};
}

test("確認した写真だけを公開し、期限の変更で再確認し、別の画面にも公開終了を知らせる",t=>{
  const {host,other,review,notices,gallery,submit}=session(t);
  const {key}=gallery(host,"submit",submit).list[0];
  assert.deepEqual(gallery(other,"gallery").list,[]);
  assert.deepEqual(gallery(host,"publish",{key}).list.map(o=>o.ok),[0]);
  assert.deepEqual(gallery(review,"publish",{key}).list.map(o=>o.ok),[1]);
  const [entry]=gallery(other,"gallery").list;
  assert.equal(entry.mine,0);
  assert.equal(entry.owner,undefined);
  assert.equal(entry.media,submit.media);
  assert.equal(gallery(other,"withdraw",{key}).list.length,1);
  assert.equal(gallery(other,"expiry",{key,until:Date.now()+50000}).why,"exhibit");
  assert.equal(notices.length,0);
  const until=Date.now()+500000;
  assert.equal(gallery(host,"expiry",{key,until}).list[0].ok,0);
  assert.equal(notices[0].event,"withdrawn");
  assert.equal(notices[0].key,key);
  assert.equal(gallery(other,"gallery").list.length,0);
  gallery(review,"publish",{key});
  assert.equal(gallery(other,"gallery",{},until-1).list.length,1);
  assert.equal(gallery(other,"gallery",{},until).list.length,0);
  assert.equal(gallery(review,"gallery",{},until).list.length,0);
});

test("一枚展は解散後24時間まで主催者が選べる。非公開の候補や他班の写真は使えない",t=>{
  const {host,other,review,walks,rec,gallery,submit,notices}=session(t);
  const now=Date.now();
  walks.depart(host);walks.drop(host.group);host.group=null;
  assert.deepEqual(gallery(host,"gallery").candidates,[[rec.id,rec.media]]);
  assert.deepEqual(gallery(other,"gallery").candidates,[]);
  assert.equal(gallery(other,"submit",submit).why,"exhibit");
  for(const extra of [{id:records[4].id,media:records[4].media},{focus:99},{until:now},{media:0}]){
    assert.equal(gallery(host,"submit",{...submit,...extra}).why,"exhibit");
  }
  const {key}=gallery(host,"submit",submit).list[0];
  gallery(review,"publish",{key});
  assert.equal(gallery(host,"withdraw",{key}).list.length,0);
  assert.equal(notices[0].key,key);
  assert.deepEqual(gallery(host,"gallery",{},now+day+1000).candidates,[]);
  assert.equal(gallery(host,"submit",{...submit,until:now+day*2},now+day+1000).why,"exhibit");
});

test("画像の差し替えを公開後にも検知。複数人で共有していない三列勝負の盤は展示しない",t=>{
  const {host,review,gallery,submit,sql,g,walks,messages,ws,rec,connected}=session(t);
  const {key}=gallery(host,"submit",submit).list[0];
  sql.exec("UPDATE walk_gallery SET media=1 WHERE id=?",key);
  assert.deepEqual(gallery(review,"publish",{key}).list,[]);
  assert.deepEqual(gallery(host,"gallery").list,[]);
  g.round.card.media=[1];
  walks.save(host.group,g);
  assert.equal(gallery(host,"submit",submit).why,"exhibit");
  connected.push({ws,a:host});
  host.s={x:rec.x,z:rec.z};
  const command=(action,media)=>walks.handle(ws,host,{action,g:host.group,id:rec.id,media},Date.now());
  for (const action of ["find","reserve","note","route"]) {
    command(action,rec.media+1);
    assert.equal(messages.at(-1).why,"missing",action);
  }
  assert.equal(walks.get(host.group).notes.length,0);
  command("note",rec.media);
  assert.equal(walks.get(host.group).notes[0].media,rec.media);
  g.round.mode="race";walks.save(host.group,g);
  assert.equal(gallery(host,"submit",submit).why,"exhibit");
  walks.depart(host);
  assert.deepEqual(gallery(host,"gallery").candidates,[]);
});

test("60人を2人ずつ分けたとき、全30班が写真のある別々の地点から出発する",t=>{
  const {walks,connected,host,ws}=session(t);
  const now=Date.now();
  host.group=null;
  connected.push({ws,a:host});
  walks.ticket(ws,host,{split:true,cap:2},now);
  const {ticket}=walks.get(host.group);
  for(let i=1;i<60;i++){
    const a={id:"p"+i};
    connected.push({a,ws});
    walks.join(ws,a,{code:ticket.code},now);
    assert.ok(a.group);
  }
  const groups=new Set(connected.map(p=>p.a.group));
  assert.equal(groups.size,30);
  const pts=[];
  for (const g of groups){
    const f=walks.get(g).flag;
    assert.ok(pts.every(p=>Math.hypot(f.x-p.x,f.z-p.z)>=90));
    assert.ok(records.filter(o=>Math.hypot(o.x-f.x,o.z-f.z)<90).length>=5);
    pts.push(f);
  }
});
test("再接続で返事と担当の印を取り戻す。席を外している間は班の表示から外す",t=>{
  const {walks,host,other,g,rec,connected,room}=session(t);
  other.group=host.group;
  g.round={id:"r",mode:"shared",players:[host.id,other.id],card:{pencils:{listener:2},photos:Array(9).fill(0)}};
  g.notes=[{id:rec.id,from:host.id,replies:{listener:1}}];
  g.route={id:rec.id,agreed:[host.id,other.id]};
  walks.save(host.group,g);
  connected.push({a:host});
  walks.disconnect(other);
  const alone=walks.sync(host.group,room.members(host.group));
  assert.deepEqual(alone.notes[0].replies,{});
  assert.deepEqual(alone.round.card.pencils,{});
  assert.equal(walks.resume(other.id),host.group);
  connected.push({a:other});
  const together=walks.sync(host.group,room.members(host.group));
  assert.equal(together.notes[0].replies[other.id],1);
  assert.equal(together.round.card.pencils[other.id],2);
  assert.deepEqual(together.route.agreed,[host.id,other.id]);
});
test("再接続も班の定員内。全員の再接続期限を過ぎた班だけ消す",t=>{
  const {walks,host,connected,sql}=session(t);
  walks.disconnect(host);
  connected.push({a:{id:"first",group:host.group}},{a:{id:"second",group:host.group}});
  assert.equal(walks.resume(host.id),null);
  connected.pop();
  walks.disconnect(host);
  assert.equal(walks.resume(host.id),host.group);
  connected.length=0;
  walks.disconnect(host);
  sql.exec("INSERT INTO group_book VALUES (?)",host.group);
  const now=Date.now();
  walks.cleanup(now+880000);
  assert.ok(walks.get(host.group));
  walks.cleanup(now+901000);
  assert.ok(!walks.get(host.group));
  assert.deepEqual(sql.exec("SELECT * FROM group_book").toArray(),[]);
});

test("招待券を作り直した班に古い合言葉では入れない。期限後は空きがあっても入れない",t=>{
  const {walks,ws,host,other,connected,g}=session(t);
  const now=Date.now();
  walks.save(host.group,{...g,round:null});
  connected.push({a:host,ws});
  walks.ticket(ws,host,{split:true,cap:2},now);
  const old=walks.get(host.group).ticket;
  walks.ticket(ws,host,{split:false},now+4000);
  const fresh=walks.get(host.group).ticket;
  walks.join(ws,other,{code:old.code},now+6000);
  assert.equal(other.group,null);
  walks.join(ws,other,{code:fresh.code},fresh.expiry);
  assert.equal(other.group,null);
});
