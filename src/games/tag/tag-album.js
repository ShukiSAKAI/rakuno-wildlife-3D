// 試合終了時点の「野帳にある種」を固定する。結果を開き直しても、追加枠を作り直さない。
export function matchAlbum(ctx,finds,reason,rule) {
  if(!["time","caught"].includes(reason) || !ctx.canAddPhoto || !ctx.addPhotos)return null;
  const candidates=new Map();
  for (const find of finds) for (const o of find.picks) {
    if(ctx.canAddPhoto(o))candidates.set(o.id,o);
  }
  if(!candidates.size)return null;
  const added=new Set();
  const limit=Math.min(3,candidates.size);
  const left=()=>limit-added.size;
  const selectable=o=>left()>0 && candidates.get(o?.id)===o && !added.has(o.id) && ctx.canAddPhoto(o);
  function save(selection) {
    if(!Array.isArray(selection) || !selection.length || selection.length>left() ||
      selection.some(o=>!selectable(o)) || new Set(selection).size!==selection.length)return false;
    if(!ctx.addPhotos(selection,rule))return false;
    for(const o of selection)added.add(o.id);
    return true;
  }
  return {choices:[...candidates.values()],added,limit,left,selectable,save};
}
