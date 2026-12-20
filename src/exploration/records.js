// 投稿者の指定と、種ごとの位置保護は別に設定される。どちらも公開された場所だけを使う。
const open=value=>value==null||value===""||value==="open";
export const publicLocation=o=>!!o && !o.obscured && !o.private && !o.masked &&
  open(o.geoprivacy) && open(o.taxon_geoprivacy);

// 保存済みの学内データでは位置の確認済みフラグも必須。
// 更新前後の同じ番号が混じった場合は、新しい掲載範囲を確かめられるまで両方とも使わない。
export function campusPoints(rows) {
  const seen=new Set(),duplicate=new Set();
  for(const o of rows) {
    if(seen.has(o?.id))duplicate.add(o?.id);
    seen.add(o?.id);
  }
  return rows.filter(o=>o?.obscured===false && publicLocation(o) &&
    Number.isSafeInteger(o.id) && o.id>0 && !duplicate.has(o.id) &&
    Number.isFinite(o.lat) && Math.abs(o.lat)<=90 && Number.isFinite(o.lng) && Math.abs(o.lng)<=180);
}

// 通常の目印と班の写真には、撮影者と利用条件を確認できる写真だけを使う。
export function pictureRights(o) {
  if (!o || !Number.isSafeInteger(o.id) || o.id <= 0 || typeof o.photo!=="string" ||
      o.obscured !== false || o.photoRestricted !== false || !publicLocation(o) ||
      !/^https:\/\/inaturalist-open-data\.s3\.amazonaws\.com\/photos\/\d+\/(?:small|medium|large)\.(?:jpg|jpeg|png|webp)$/i.test(o.photo)) return null;
  const credit = (typeof o.photoCredit === "string" ? o.photoCredit : "").trim();
  if (credit === "no rights reserved" && typeof o.user==="string" && o.user.trim())
    return { label:"CC0", author:o.user.trim(), url:"https://creativecommons.org/publicdomain/zero/1.0/" };
  const owner = credit.match(/^\(c\) (.+?), some rights reserved \(CC BY-NC\)$/)?.[1].trim();
  if (owner) return { label:"CC BY-NC", author:owner, url:"https://creativecommons.org/licenses/by-nc/4.0/" };
  return null;
}

// 拡大ボタンの中や、クイズの答えをまだ伏せているときに使う短い表記。
export function pictureCaption(o) {
  const rights=pictureRights(o);
  return rights ? rights.author+" · "+rights.label : "";
}

// まだ名前が分からない一枚は散歩に残し、種名を使うお題からは外す。
export const photoLicense = o => o?.name && o.name!=="不明" ? pictureRights(o) : null;
export const mediaOf = o => photoLicense(o) ? Number(o.photo.split("/").at(-2)) : 0;
export function displayRecord(o) {
  if (!o.photo || pictureRights(o)) return o;
  return {...o,photo:null,photoCredit:null,photoRestricted:true};
}

// 以前のセーブにURLがあっても、それだけを根拠に写真を呼び出さない。
export function bingoPhoto(saved,record) {
  if (!saved || !record || saved.o!==record.id || !photoLicense(record))return null;
  if (saved.media!=null ? saved.media!==mediaOf(record) : saved.photo!==record.photo) return null;
  return record;
}
export const approvedPhoto = (o,media) => Number.isSafeInteger(media) && media>0 && mediaOf(o)===media;
// 記録が同じでも、掲載中の写真は入れ替わることがある。古い控えにも現在の公開条件を適用する。
export function savedPhoto(archive,id,media) {
  const o=archive.item(id);
  return media==null || approvedPhoto(o,media) ? o : null;
}

export function monthOf(o) {
  const m = Number(o?.date?.slice(5, 7));
  return Number.isInteger(m) && m > 0 && m <= 12 ? m : 0;
}

export function makeArchive(records, allowed = () => true) {
  const byId = new Map(), byName = new Map(), byTaxon = new Map();
  for (const o of records) {
    if (!photoLicense(o) || !Number.isFinite(o.x) || !Number.isFinite(o.z) || byId.has(o.id)) continue;
    byId.set(o.id, o);
    for (const [table,key] of [[byName,o.name],[byTaxon,o.taxonId]]) {
      if (!key) continue;
      if (!table.has(key)) table.set(key, []);
      table.get(key).push(o);
    }
  }
  const item = id => { const o = byId.get(id); return o && allowed(o) ? o : null; };
  const all = Array.from(byId.values());
  return {
    byId, item, all, visible: () => all.filter(allowed),
    of: name => (byName.get(name) || []).filter(allowed),
    others: o => o?.taxonId ? (byTaxon.get(o.taxonId) || []).filter(r => r.id !== o.id && allowed(r)) : [],
  };
}

export const AREA_NAMES = ["中央館側", "北の圃場側", "南西側", "東側"];
// 正確な位置は探す人が選んだときだけ渡す。班では同じ記録から必ず同じ範囲を計算する。
export function areaIndex(o) {
  if (o.z < -190) return 1;
  if (o.x < -640 || o.z >= 370) return 2;
  if (o.x >= -215) return 3;
  return 0;
}

export const FIELD_NAMES = {
  Aves:"鳥", Insecta:"昆虫", Plantae:"植物", Fungi:"きのこ", Mammalia:"けもの",
  Arachnida:"クモ類", Amphibia:"両生類", Reptilia:"爬虫類", Mollusca:"貝の仲間", Actinopterygii:"魚", Other:"その他",
};
export const fieldOf = o => Object.hasOwn(FIELD_NAMES, o?.iconic) ? o.iconic : "Other";
export const TITLES = Object.freeze({
  Aves:"羽音の調査員",Insecta:"草むらの探索家",Plantae:"葉っぱの案内人",Fungi:"森の小さな傘係",Mammalia:"足跡を読む人",
  Arachnida:"糸の研究家",Amphibia:"水辺の聴き手",Reptilia:"日だまりの観察者",Mollusca:"殻の収集家",Actinopterygii:"流れの案内人",Other:"小さな発見の名人",
});
export const cleanTitle = k => typeof k==="string" && Object.hasOwn(TITLES,k) ? k : "";
export const dateInJapan = time => Number.isFinite(time) && time > 0 && time < 8640000000000000 - 32400000
  ? new Date(time + 32400000).toISOString().slice(0, 10) : "";
// 週の区切りは端末の所在地、散歩の季節を問わず日本時間の月曜日。
export function weekStart(t=Date.now()) {
  const day=dateInJapan(t);
  if(!day)return "";
  const d=new Date(day+"T00:00:00Z");
  d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
  return d.toISOString().slice(0,10);
}
export function validDay(day, now = Date.now()) {
  if (typeof day !== "string" || !/^\d{4}-\d\d-\d\d$/.test(day) || day > dateInJapan(now) || day < "1900-01-01") return false;
  const ms = Date.parse(day + "T00:00:00Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === day;
}
