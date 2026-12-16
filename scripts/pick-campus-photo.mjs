// 生き物の記録そのものと、個々の写真の許諾を混同しない。
import {pictureRights} from "../src/exploration/records.js";

export function publicLocation(o) {
  return !o.obscured && !o.private && !o.masked &&
    [o.geoprivacy,o.taxon_geoprivacy].every(x=>!x || x==="open");
}

export function pickCampusPhoto(o) {
  const photos=Array.isArray(o.photos) ? o.photos : [];
  if (publicLocation(o)) for(const p of photos) {
    if (!p || p.hidden || p.flagged || !p.license_code || typeof p.url!=="string") continue;
    const photo=p.url.replace("/square.","/small.");
    if(!Number.isSafeInteger(p.id) || p.id<=0 || p.id!==Number(photo.split("/").at(-2)))continue;
    const fields={photo,photoCredit:p.attribution,photoRestricted:false};
    const rights=pictureRights({id:o.id,user:o.user?.login,obscured:false,...fields});
    if (!rights) continue;
    // APIのライセンス番号と表示用の帰属表記の両方を確かめる。
    const expected=rights.label==="CC0" ? "cc0" : "cc-by-nc";
    if (p.license_code===expected)return fields;
  }
  return {photo:null,photoCredit:null,photoRestricted:photos.length>0};
}
