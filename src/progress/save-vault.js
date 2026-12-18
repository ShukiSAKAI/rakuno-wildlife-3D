import {unsaved} from "./write.js";
import {applySave, collectSave, compareSave, makeFile, rawSave, readFileSave, replaceRaw, rollbackPoint, rollbackValues, rotate} from "./save-data.js";

// 普段の記録は従来の保存先に残す。更新前の控えは容量を分け、復元が途中で止まっても読み直せるようにする。
const DB = "walkNotebookBackups";
const STORE = "notebook";
const build = new URL(import.meta.url).searchParams.get("v") || "1";
const day = ()=>Math.floor((Date.now()+9*3600000)/86400000);
function openStorage() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,1);
    const timer=setTimeout(()=>{req.onsuccess=()=>req.result.close(); reject(Error("open"));},3000);
    req.onupgradeneeded=()=>req.result.createObjectStore(STORE);
    req.onsuccess=()=>{clearTimeout(timer);resolve(req.result);};
    req.onerror=()=>{clearTimeout(timer);reject(req.error);};
  });
}
async function transact(mode,fn) {
  const db=await openStorage();
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,mode);
      tx.onabort=()=>reject(tx.error || Error("abort"));
      let result;
      tx.oncomplete=()=>resolve(result?.result);
      try{result=fn(tx.objectStore(STORE));}
      catch(error){tx.abort();reject(error);}
    });
  } finally {db.close();}
}
const get=key=>transact("readonly",s=>s.get(key));
const checkpoint = async (values,reason,extra) => {
  const at=Date.now();
  const text=Object.keys(values).length?makeFile(values,at):null;
  await transact("readwrite",s=>{
    if(text){
      const req=s.get("history");
      req.onsuccess=()=>{
        const prior=verified(req.result);
        const next=rotate(prior,{values,at,reason,text});
        if(next!==prior)s.put(next.map(({text,reason})=>({text,reason})),"history");
      };
    }
    if(extra)extra(s);
  });
};
function verified(rows) {
  const result=[];
  for (const row of Array.isArray(rows)?rows:[]) {
    try {
      const {text,reason}=row;
      result.push({...readFileSave(text),reason,text});
      if(result.length===3)break;
    }
    catch { /* 壊れた控えが一つでも、それ以前の控えは選べる */ }
  }
  return result;
}
function exclusive(task){
  if(globalThis.navigator?.locks)return navigator.locks.request("walk-notebook-save",{mode:"exclusive"},task);
  return task();
}
export const savedCopies=async()=>verified(await get("history"));
export const keepCopy=values=>exclusive(()=>checkpoint(values,"manual"));
export async function startBackups(storage) {
  return exclusive(async()=>{
    const result={recovered:false,offline:false,broken:[],blocked:false};
    try {
      const pending=await get("pending");
      if(pending!==undefined) {
        result.blocked=true;
        const snapshot=rollbackValues(pending);
        if(snapshot) {
          replaceRaw(storage,rawSave(storage),snapshot);
          result.recovered=true;
        } else result.corrupt=true;
        await transact("readwrite",s=>{
          if(!snapshot)s.put(pending,"damaged-pending");
          s.delete("pending");
        });
        result.blocked=false;
      }
      const {values,broken}=collectSave(storage);
      result.broken=broken;
      if(!broken.length && Object.keys(values).length) {
        const mark=await get("edition");
        if(mark?.build!==build || mark?.day!==day()) {
          await checkpoint(values,mark?.build!==build?"update":"day",s=>s.put({build,day:day()},"edition"));
        }
      }
    } catch {
      result.offline=true;
      result.broken=collectSave(storage).broken;
    }
    return result;
  });
}

export const restoreCopy=(storage,file)=>restore(storage,readFileSave(file).values);
export const repairCopy=storage=>restore(storage,null);
// 別の野帳に入れ替わる。以前の野帳を見せていた相手に、新しい記録を自動で送らない。
// 名前、服の表示など散歩の設定はこの端末のまま。公開設定は控え自体に含めない。
export function protectRestoredBook(storage) {
  const key="online-fields",before=storage.getItem(key);
  let fields;
  try { fields=JSON.parse(before); }
  catch { return; } // 通信側でも読み取れなければ「自分だけ」。
  if(fields?.access!=="all" && fields?.access!=="group")return;
  const after=JSON.stringify({...fields,access:"self"});
  storage.setItem(key,after);
  if(storage.getItem(key)!==after)throw Error("公開範囲を保存できませんでした。");
  return ()=>{if(storage.getItem(key)===after)storage.setItem(key,before);};
}
function restore(storage,values) {
  return exclusive(async()=>{
    const before=rawSave(storage);
    // 控えには未保存分を含める。中断からの復帰には、端末に実際に入っていた量を戻す。
    const waiting=unsaved();
    const prior=collectSave(storage,waiting);
    if(await get("pending")!==undefined)throw Error("中断した復元があります。再読み込みしてください。");
    await checkpoint(prior.values,"before",s=>s.put(rollbackPoint(before),"pending"));
    if(!compareSave(rawSave(storage),before)||!compareSave(unsaved(),waiting)){
      await transact("readwrite",s=>s.delete("pending"));
      throw Error("確認中に記録が変わりました。もう一度お試しください。");
    }
    let cancelPrivacyChange;
    try {
      if(values) {
        cancelPrivacyChange=protectRestoredBook(storage);
        applySave(storage,values);
      } else {
        const intact={...before};
        for(const key of prior.broken)delete intact[key];
        try {replaceRaw(storage,before,intact);}
        catch(error){replaceRaw(storage,rawSave(storage),before);throw error;}
      }
    } catch(error) {
      // 書き戻しもできなかった場合は pending を消さず、次の起動時に復旧する。
      if(compareSave(rawSave(storage),before)){
        cancelPrivacyChange?.();
        await transact("readwrite",s=>s.delete("pending"));
      }
      throw error;
    }
    try {
      await transact("readwrite",s=>{
        s.delete("pending");
        s.put({build,day:day()},"edition");
        if(prior.broken.length)s.put(before,"damaged");
      });
    } catch(error) {
      replaceRaw(storage,rawSave(storage),before);
      cancelPrivacyChange?.();
      throw error;
    }
    try {
      const reload=new BroadcastChannel("walk-notebook-restored");
      reload.postMessage("reload");
      reload.close();
    } catch { /* 別タブへの通知を許可していなくても、この端末での復元は完了している。 */ }
  });
}
