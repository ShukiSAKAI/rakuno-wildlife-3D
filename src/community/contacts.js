// 保存する端末の鍵は、本人が初めて申請か承認をしたときに作る。
// 復帰後は中継から返った関係だけを使う。表示名は一覧のための手元の控え。
export function createContacts({url,send,nameOf,notice,refresh}){
  const requests=new Map(), friends=new Map();
  let known={}, ready=false, device, store;
  try{
    store="walk-friends:"+new URL(url).origin;
    device=localStorage.getItem(store);
    known=JSON.parse(localStorage.getItem(store+":names")||"{}")||{};
  }catch{}
  function persist(){
    if(!ready)return;
    known=Object.fromEntries([...friends].map(([k,v])=>[k,v.name]));
    try{localStorage.setItem(store+":names",JSON.stringify(known));}catch{}
  }
  function act(action,to,key){
    if(["ask","accept"].includes(action) && !device){
      try{
        const token=crypto.randomUUID().replaceAll("-","");
        localStorage.setItem(store,token);
        device=token;
      }catch{return notice("この端末にはフレンド情報を保存できません。");}
    }
    send({t:"friend",action,to,key,device:action==="remove"?undefined:device});
  }
  function reset(){
    ready=false;requests.clear();friends.clear();
  }
  function message(m){
    if(m.t==="friendsReady"){ready=true;persist();}
    else if(m.t==="friendInfo")return notice(m.message);
    else if(m.t==="friend"){
      requests.delete(m.id);
      if(m.state==="removed")friends.delete(m.key);
      if(m.state==="accepted"){
        const name=nameOf(m.id)||known[m.key]||"フレンド";
        friends.set(m.key,{id:m.id,name});
        if(ready)notice(name+"さんとフレンドになりました。","friend");
      }
      if(m.state==="incoming"||m.state==="sent"){
        if(m.state==="sent")for(const [id,r] of requests)if(r.state==="sent")requests.delete(id);
        requests.set(m.id,{state:m.state,until:Date.now()+300000});
        if(m.state==="incoming")notice(nameOf(m.id)+"さんからフレンド申請です。オンラインの「仲間」で確認できます。","friend");
      }
      persist();
    }
    refresh();
  }
  return {act,message,reset,friends,
    connected(){reset();if(device)act("restore");},
    request(id){const r=requests.get(id);return r && r.until>Date.now()?r.state:null;},
    key(id){return [...friends].find(([,f])=>f.id===id)?.[0];},
    left(id){requests.delete(id);for(const f of friends.values())if(f.id===id)f.id=null;}
  };
}
