// 定期更新の観察記録と種名を同じ列に通す。記録するのは送信時刻と待ち時間だけ。
import {DatabaseSync} from "node:sqlite";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as sleep} from "node:timers/promises";

const interval=1200, day=86400000, limit=5000;

export function createPublicQueue(db,{now=Date.now,wait=sleep,request=fetch}={}) {
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS calls (at INTEGER PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS gate (id INTEGER PRIMARY KEY, until INTEGER NOT NULL);
    INSERT OR IGNORE INTO gate VALUES(1,0);`);
  const gate=db.prepare("SELECT until FROM gate WHERE id=1");
  const hold=db.prepare("UPDATE gate SET until=max(until, ?) WHERE id=1");
  const remove=db.prepare("DELETE FROM calls WHERE at<=?");
  const total=db.prepare("SELECT count(*) AS n FROM calls");
  const log=db.prepare("INSERT INTO calls VALUES(?)");

  // 別プロセスで起動した二つの更新が、同じ送信枠を使わないようにする。
  function reserve(){
    db.exec("BEGIN IMMEDIATE");
    try {
      const t=now();
      const delay=gate.get().until-t;
      if(delay<=0){
        remove.run(t-day);
        if(total.get().n>=limit)throw Error("直近24時間の問い合わせが上限に達しました。");
        log.run(t);
        hold.run(t+interval);
      }
      db.exec("COMMIT");
      return delay;
    } catch (e) { db.exec("ROLLBACK"); throw e; }
  }

  async function fetchPage(link,timeout) {
    const url=new URL(link);
    if (url.origin!=="https://api.inaturalist.org" || url.username || url.password ||
        !/^\/v1\/(?:places\/\d+|observations(?:\/species_counts)?|taxa\/\d+(?:,\d+)*)$/.test(url.pathname))
      throw Error("公開記録の取得先が違います。");
    for(let attempt=0;attempt<4;attempt++){
      let delay;
      while ((delay=reserve())>0) {
        if (delay>300000)throw Error("指定された再開時刻まで公開記録の更新を見送ります。");
        await wait(delay);
      }
      let res;
      try {
        res=await request(url.href,{
          method:"GET",redirect:"error",signal:AbortSignal.timeout(timeout),
          headers:{"User-Agent":"rakuno-wildlife-demo/0.1 (campus 3D demo)"},
        });
      } finally {
        // 送信枠を確保してから通信を始めるまでの遅れを、次の待ち時間に含めない。
        hold.run(now()+interval);
      }
      if (res.ok)return res.json();
      if (res.status!==429)throw Error("公開記録を取得できませんでした。HTTP "+res.status);
      const h=res.headers.get("Retry-After")?.trim() || "";
      const ms=/^\d+$/.test(h)?Number(h)*1000:Date.parse(h)-now();
      const pause=Math.max(Number.isFinite(ms)?ms:0,5000*2**attempt);
      hold.run(Math.min(Number.MAX_SAFE_INTEGER,now()+pause));
      await res.body?.cancel();
    }
    throw Error("公開記録への問い合わせが集中しているため、更新を見送ります。");
  }
  let tail=Promise.resolve();
  return (link,timeout=90000)=>{
    const job=tail.then(()=>fetchPage(link,timeout));
    tail=job.catch(()=>{});
    return job;
  };
}

let queue;
export function getPublicJSON(url,timeout){
  queue ||= createPublicQueue(new DatabaseSync(join(tmpdir(),"rakuno-walk-public-requests.sqlite")));
  return queue(url,timeout);
}
