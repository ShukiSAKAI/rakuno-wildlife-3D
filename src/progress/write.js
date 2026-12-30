// 保存容量を使い切ったときは、散歩を続けながら今の記録を書き出せるようにする。
const waiting = new Map();
// 端末の設定によっては保存先を取得するだけでも例外が出る。
// この場合も今回の進行を参照できるようにし、書き込みは通常の失敗時と同じく退避する。
const temporary={
  length:0,
  getItem:key=>waiting.get(key)??null,
  setItem(){throw Error("この端末では保存を許可していません。");},
};
export function progressStorage() {
  try {
    const storage=localStorage;
    if(Number.isInteger(storage.length))return storage;
  } catch { /* 下の一時記録を使う */ }
  return temporary;
}
export const unsaved = ()=>Object.fromEntries(waiting);
// 次のクイズや練習では、端末にまだ書き込めていない最新の記録も使う。
export function readProgress(key,storage) {
  if (waiting.has(key)) return waiting.get(key);
  try { return (storage??localStorage).getItem(key); }
  catch { return null; }
}
export const saveWarnings = new EventTarget();
export function writeProgress(entries, storage) {
  try {
    const store=storage??localStorage;
    const rows=Object.entries(entries);
    const old=new Map();
    try {
      if(rows.length===1)store.setItem(...rows[0]);
      else for(const [key,value] of rows) {
        const before=store.getItem(key);
        if(before===value)continue;
        store.setItem(key,value);
        old.set(key,before);
      }
    } catch(error) {
      // 先に小さくした記録を先頭から戻すと、途中で再び容量を超える。
      // 書き込めていた順番を逆にたどって元の状態に戻す。
      for(const [key,value] of [...old].reverse()) {
        if(value===null) store.removeItem(key);
        else store.setItem(key,value);
      }
      throw error;
    }
    const changed=Object.keys(entries).some(key=>waiting.has(key));
    for(const key of Object.keys(entries))waiting.delete(key);
    if(changed && !waiting.size)saveWarnings.dispatchEvent(new Event("recovered"));
    return true;
  } catch {
    const report=!waiting.size;
    for(const [key,value] of Object.entries(entries))waiting.set(key,value);
    if(report)saveWarnings.dispatchEvent(new Event("failure"));
    return false;
  }
}
export const retrySave=()=>writeProgress(unsaved());
