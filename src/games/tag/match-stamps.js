import {photoLicense,mediaOf,approvedPhoto} from "../../exploration/records.js";
import {awards} from "./tag-report.js";

// 試合の記録と集合写真を分け、一覧を開くときに大きな画像を読み込まない。
export const stampEvents=new EventTarget();
export function stampStore(op,id,value){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("walkMatchStamps",1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore("matches");
      req.result.createObjectStore("photos");
    };
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      try{
        const tx=db.transaction(["matches","photos"],["list","image","hasPhoto"].includes(op)?"readonly":"readwrite");
        const matches=tx.objectStore("matches"),photos=tx.objectStore("photos");
        let result;
        tx.oncomplete=()=>{
          resolve(result?.result);
          if(["save","attach","detach"].includes(op))stampEvents.dispatchEvent(new Event("change"));
        };
        tx.onabort=()=>reject(tx.error);
        if(op==="list")result=matches.getAll();
        if(op==="save")matches.put(value,id);
        if(op==="image")result=photos.get(id);
        if(op==="hasPhoto")result=photos.count(id);
        if(["read","attach","detach"].includes(op)){
          const get=matches.get(id);
          get.onsuccess=()=>{
            const entry=get.result;
            if(!entry)return tx.abort();
            if(op==="read")entry.fresh=false;
            else{
              entry.photo=op==="attach";
              if(entry.photo)photos.put(value,id);
              else photos.delete(id);
            }
            matches.put(entry,id);
          };
        }
      }catch(error){reject(error);}
      finally{db.close();}
    };
  });
}

export function makeStamp({at,room,records,solo=false,finds=[],rows,area,rule,replay,reason}){
  if(!["time","caught"].includes(reason))return null;
  const me=rows.find(r=>r.me);
  const roomRecord=room&&records.find(o=>o.id===room[1]&&o.name===room[0]);
  const o=photoLicense(roomRecord)?roomRecord:finds.find(f=>photoLicense(f.record))?.record;
  const medals=me?awards(rows.map(r=>({...r,name:r.id}))).filter(a=>a.names.includes(me.id)).map(a=>a.title+"　"+a.value):[];
  return {at,area,rule,solo,room:room?.[0]||"",id:o?.id,media:mediaOf(o),replay:replay?.id,
    count:rows.length,rank:me?.rank,points:me?.points,n:me?.n,medals,fresh:true};
}

export function stampRecord(s,index){
  const record=index.get(s.id);
  return record&&approvedPhoto(record,s.media)?record:null;
}
export function stampDate(at){
  return new Date(at+9*3600000).toISOString().slice(0,10).replaceAll("-",".");
}
export function keepStamp(stamp){
  if(!stamp)return null;
  const saved=stampStore("save",stamp.at,stamp).then(()=>true,()=>false);
  return {stamp,saved,async attach(image,confirmReplace){
    if(!await saved)throw Error("stamp");
    if(confirmReplace && await stampStore("hasPhoto",stamp.at) && !await confirmReplace())return false;
    await stampStore("attach",stamp.at,image);
    return true;
  }};
}
