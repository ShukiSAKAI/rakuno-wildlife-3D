import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {createPublicQueue} from "./public-record-queue.mjs";

const first=Date.UTC(2026,11,15,14,59,55), link="https://api.inaturalist.org/v1/observations?project_id=265479";
function fake(t,send){
  const db=new DatabaseSync(":memory:");
  t.after(()=>db.close());
  let time=first;
  const calls=[];
  const inputs={now:()=>time,wait:async ms=>{time+=ms;},request:async (url,opts)=>{
    calls.push({time,url,opts});
    return send?.(calls.length,time) || {ok:true,json:()=>({at:time})};
  }};
  return {open:()=>createPublicQueue(db,inputs),set:ms=>{time=first+ms;},calls};
}

test("観察記録・場所・種名を順番に読み、更新処理をやり直しても1.2秒以上空ける",async t=>{
  const job=fake(t),read=job.open();
  await Promise.all([read(link),read(new URL("/v1/taxa/234,456?all_names=true",link)),read(new URL("/v1/places/123",link))]);
  await job.open()(new URL("/v1/observations/species_counts",link));
  assert.deepEqual(job.calls.map(c=>c.time-first),[0,1200,2400,3600]);
  for (const {opts} of job.calls) {
    assert.equal(opts.method,"GET");
    assert.deepEqual(Object.keys(opts.headers),["User-Agent"]);
    assert.ok(opts.headers["User-Agent"].length>10);
    assert.equal(opts.redirect,"error");
  }
  for(const path of ["/v1/users/me","https://example.org/v1/observations","/v1/comments"]){
    await assert.rejects(read(new URL(path,link)),/取得先/);
  }
  assert.equal(job.calls.length,4);
});

test("送信準備と応答に時間がかかった直後に別の処理から送っても1.2秒を切らない",async t=>{
  const job=fake(t,n=>{if(n===1)job.set(123);});
  await job.open()(link);
  await job.open()(link);
  assert.ok(job.calls[1].time-first>=1323);
});

test("429の秒数と再開日時を両方尊重し、再送も回数に含める",async t=>{
  const job=fake(t,(n,now)=>n<=3 && {ok:false,status:429,headers:{
    get:()=>n===1?"9":n===2?new Date(now+17000).toUTCString():null,
  }});
  await job.open()(link);
  assert.deepEqual(job.calls.map(c=>c.time-first),[0,9000,26000,46000]);
});

test("長い待ち時間を指定されたときは更新を見送り、別の処理も送信しない",async t=>{
  const job=fake(t,n=>n===1 && {ok:false,status:429,headers:{get:()=>"3600"}});
  await assert.rejects(job.open()(link),/再開時刻/);
  await assert.rejects(job.open()(link),/再開時刻/);
  assert.equal(job.calls.length,1);
  job.set(3600000);
  await job.open()(link);
  assert.equal(job.calls.length,2);
});

test("直近24時間の上限5000回を両方の更新で守り、失敗した通信も数える",async t=>{
  const job=fake(t,n=>n===1 && {ok:false,status:503});
  const get=job.open();
  await assert.rejects(get(link),/503/);
  for(let i=1;i<5000;i++) await get(link);
  const next=job.open();
  await assert.rejects(next(link),/上限/);
  job.set(86400000-1);
  await assert.rejects(next(link),/上限/);
  assert.equal(job.calls.length,5000);
  job.set(86400000);
  await next(link);
  assert.equal(job.calls.length,5001);
});
