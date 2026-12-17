// 友達の申請は接続中だけ。承認した組み合わせだけを保存する。
// 永続的な端末番号を相手に渡さず、その接続の番号と関係ごとの番号を返す。
const LIFE=300000;
export function setupFriends(sql){
  sql.exec("CREATE TABLE IF NOT EXISTS walk_friends (k TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, UNIQUE(a,b))");
  sql.exec("CREATE INDEX IF NOT EXISTS walk_friend_b ON walk_friends(b)");
}

function links(sql,who) {
  return sql.exec("SELECT k,a,b FROM walk_friends WHERE a=? OR b=?",who,who).toArray();
}
function relation(room,p,other,k,remove=false){
  room.sendTo(p.ws,{t:"friend",id:other?.a.id,key:k,state:remove?"removed":"accepted"});
}
export function restoreFriends(room,ws,a){
  const peers=room.peers();
  for(const row of links(room.ctx.storage.sql,a.device)){
    const other=row.a===a.device?row.b:row.a;
    const matches=peers.filter(p=>p.a.device===other);
    if(!matches.length)relation(room,{ws},null,row.k);
    for(const p of matches){
      relation(room,{ws},p,row.k);
      relation(room,p,{a},row.k);
    }
  }
  room.sendTo(ws,{t:"friendsReady"});
}
export function friendAction(room,ws,a,m,now){
  const sql=room.ctx.storage.sql;
  const warn=message=>room.sendTo(ws,{t:"friendInfo",message});
  if(m.action==="remove" && a.device && typeof m.key==="string"){
    const row=links(sql,a.device).find(row=>row.k===m.key);
    if(!row)return;
    sql.exec("DELETE FROM walk_friends WHERE k=?",row.k);
    for(const p of room.peers())if(row.a===p.a.device||row.b===p.a.device)relation(room,p,null,row.k,true);
    return;
  }
  if(typeof m.to!=="string" || m.to===a.id)return;
  const target=room.byId(m.to);
  if(!target)return warn("相手は散歩を終えました。");
  const b=target.a;
  const report=(state)=>{
    room.sendTo(ws,{t:"friend",id:b.id,state:state==="incoming"?"sent":state});
    room.sendTo(target.ws,{t:"friend",id:a.id,state});
  };
  if(m.action==="cancel" && a.offer===b.id){
    delete a.offer;report("clear");return;
  }
  if(m.action==="decline" && b.offer===a.id){
    delete b.offer;target.ws.serializeAttachment(b);report("clear");return;
  }
  if(!a.device || a.mood===2 || b.mood===2)return warn("今はフレンドの申請ができません。");
  if(a.device===b.device)return warn("同じ端末には申請できません。");
  if(m.action==="ask"){
    if(a.offer===b.id && now<a.until)return;
    if(a.until-LIFE+10000>now)return warn("申請は10秒あけてください。");
    const old=room.byId(a.offer);
    if(old)room.sendTo(old.ws,{t:"friend",id:a.id,state:"clear"});
    a.offer=b.id;a.until=now+LIFE;
    report("incoming");
  }else if(m.action==="accept"){
    if(!b.device || b.offer!==a.id || b.until<=now)return warn("申請の期限が切れました。");
    const [left,right]=[a.device,b.device].sort();
    if(links(sql,left).length>=60 || links(sql,right).length>=60)return warn("フレンドは60人までです。");
    sql.exec("INSERT OR IGNORE INTO walk_friends(k,a,b) VALUES(?,?,?)",crypto.randomUUID(),left,right);
    const [{k}]=sql.exec("SELECT k FROM walk_friends WHERE a=? AND b=?",left,right).toArray();
    delete b.offer;target.ws.serializeAttachment(b);
    if(a.offer===b.id)delete a.offer;
    relation(room,{ws},target,k);
    relation(room,target,{a},k);
  }
}
