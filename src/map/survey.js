import {seasonIndex,volumeOf} from "../progress/field-index.js";
import {monthOf} from "../exploration/records.js";
import {LINEAGE} from "../games/hunt/hunt-layout.js";
import {writeProgress} from "../progress/write.js";

import {district,districts,districtAt,mapsKey,readAtlas,validAtlas,cleanFilter} from "./districts.js";
const ranksOf=o=>LINEAGE[o.taxonId]||LINEAGE[o.spId]||[];
export const newMatch=(o,place,zone=districtAt(o.x,o.z)?.id)=>{
  const [order,family,genus]=ranksOf(o),month=monthOf(o);
  return {group:volumeOf(o),order,family,genus,place,zone,
    season:String(seasonIndex(month)),month:String(month),year:o.date?.slice(0,4)};
};
// 案内の選択で変えるのは地図と散歩の絞り込みだけ。報告や依頼の進み具合は変えない。
export function canApplyAtlasFilter(walk, guidance, {team, practicing}) {
  if (team || practicing || walk.event) return false;
  return walk.freeStart || walk.reported || guidance === "free";
}
export function atlasPauseMessage(walk, guidance, {team, practicing}) {
  if (walk.event || (!team && !practicing)) return "";
  if (!canApplyAtlasFilter(walk,guidance,{})) return "班や練習の間は絞り込みを休みます。再開には最初の報告も必要です。";
  if (team && practicing) return "班と練習の両方が終わるまで、絞り込みを休みます。";
  return team ? "班では絞り込みを休み、班を抜けると自動で再開します。" : "練習中は絞り込みを休み、終わると自動で再開します。";
}
export function passesFilter(filter,record,info){
  if(!filter||!Object.keys(filter).length)return true;
  // 探している名前を伏せたときは、条件の掛け合わせから場所や分類を逆算させない。
  if(!record||info?.hidden)return false;
  if(filter.progress==="new" && (!info?.eligible||info.registered))return false;
  if(filter.progress==="record" && (!info?.eligible||info.owns))return false;
  if(filter.progress==="more" && (!info?.registered||!info?.eligible||info.owns))return false;
  if(filter.progress==="have" && !info?.owns)return false;
  if(filter.task&&!info?.active || filter.star&&!info?.favorite || filter.fresh&&!info?.fresh)return false;
  if(filter.level && String(info?.level)!==filter.level)return false;
  for (const k of ["group","order","family","genus","season","month","year","zone","place"])
    if(filter[k] && record[k]!==filter[k])return false;
  return true;
}
// 観察地点を座標として示す条件。同じ種の別記録も一つずつ確かめる。
export function precisePin(o,info,allowed){
  return !!(allowed && o?.photo && !o.obscured && !o.moved && !o.photoRestricted &&
    info && !info.hidden && (!info.goal||info.active) && info.eligible && (info.inspected || info.seen));
}
export function areaSummary(d,rows,leaves,visited){
  const names=new Set(),groups={},season=[0,0,0,0];
  let owned=0,registered=0,found=0;
  for(const o of rows) {
    if(!names.has(o.name)&&leaves.registered(o.name))registered++;
    names.add(o.name);
    if(leaves.owns(o))owned++;
    if(leaves.available(o)||leaves.entry("seen",o))found++;
    const s=seasonIndex(monthOf(o));
    if(s>=0)season[s]++;
    if(visited){
      const g=volumeOf(o);
      groups[g]=(groups[g]||0)+1;
    }
  }
  return {d,visited,names:names.size,registered,total:rows.length,found,owned,season,groups};
}
export function createAtlas(leaves,place,data=readAtlas(),store=writeProgress) {
  const details=new Map(),byArea=new Map(districts.map(d=>[d.id,[]]));
  for(const o of leaves.index.list){
    const row=newMatch(o,place(o));
    byArea.get(row.zone)?.push(o);
    details.set(o.id,row);
  }
  let revision=0,hasFilter=!!Object.keys(data.filter).length;
  function save(){revision++;store({[mapsKey]:JSON.stringify(data)});}
  function visit(x,z,now=Date.now()){
    const d=districtAt(x,z);
    if(!d||data.visits[d.id])return;
    data.visits[d.id]=now;
    save();
    return d;
  }
  function review(now=Date.now()){
    const done=[];
    for(const [id,rows] of byArea) {
      if(data.completed[id] || !rows.length || !rows.every(leaves.owns))continue;
      data.completed[id]=now;
      done.push(id);
    }
    if(done.length)save();
    return done;
  }
  function summary(id){
    return areaSummary(district(id),byArea.get(id)||[],leaves,!!data.visits[id]);
  }
  function set(next){
    const patch={...next};
    if(next.filter)patch.filter=cleanFilter(next.filter);
    if(!validAtlas({...data,...patch}))return false;
    Object.assign(data,patch);hasFilter=!!Object.keys(data.filter).length;
    save();return true;
  }
  function addPreset(filter){
    const next=cleanFilter(filter);
    if(!Object.keys(next).length)return false;
    const same=data.saved.find(f=>JSON.stringify(f)===JSON.stringify(next));
    if(!same&&data.saved.length===5)return false;
    return set({saved:[next,...data.saved.filter(f=>f!==same)]});
  }
  return {data,details,byArea,set,save,visit,review,summary,addPreset,
    passes:(o,s)=>!hasFilter||passesFilter(data.filter,details.get(o.id),s),
    get active(){return hasFilter;}, get revision(){return revision;}};
}

// 分類別に100m四方の区画で束ねる。件数の少ない区画も中心は固定し、個々の座標に引き寄せない。
export function distribution(rows,state,atlas,colors){
  // 月別と地域別に同じ対象を使う。0 は日付がない記録で、通年だけに含める。
  const ranges=new Map(),counts={},months=Array(13).fill(0);
  for(const o of rows){
    const s=state(o),entry=atlas.details.get(o.id);
    if(!entry || s?.hidden || !s?.eligible || s.goal&&!s.active)continue;
    counts[entry.zone]=(counts[entry.zone]||0)+1;
    months[monthOf(o)]++;
    if(!atlas.data.visits[entry.zone]||precisePin(o,s,true))continue;
    const x=Math.floor(o.x/100)*100+50,z=Math.floor(o.z/100)*100+50;
    const id=x+"/"+z;
    if(!ranges.has(id))ranges.set(id,{x,z,groups:{},n:0});
    const a=ranges.get(id);
    a.groups[o.group]=(a.groups[o.group]||0)+1;
    a.n++;
  }
  for(const r of ranges.values()){
    const sorted=Object.keys(r.groups).sort((a,b)=>r.groups[b]-r.groups[a]);
    r.color=colors[sorted[0]]?.[1]||"#436d58";
  }
  return {ranges:[...ranges.values()],counts,months};
}

// 野帳、季節だより、クイズなど入口によらず一件ごとに同じ開示条件を適用。
// 未収集の場所は160m区画に丸め、ズーム範囲・当たり判定にも元の座標を渡さない。
export function mapReveal(items,atlas,state,allowed) {
  const ids=new Set(),recs=[],cells=new Map(),bounds=[];
  for(const o of items){
    const s=state(o);
    if(!s?.eligible||!atlas.details.has(o.id)||s.hidden||!allowed(o)||s.goal&&!s.active||
        !o.photo||o.obscured||o.moved||o.photoRestricted||ids.has(o.id))continue;
    ids.add(o.id);
    if(precisePin(o,s,true)){
      const dot={x:o.x,z:o.z,id:o.id};
      recs.push(dot);bounds.push(dot);
    }else if(s.registered){
      const x=Math.floor(o.x/160)*160+80,z=Math.floor(o.z/160)*160+80;
      const key=x+"/"+z;
      if(cells.has(key))continue;
      cells.set(key,{x,z,r:115});
      bounds.push({x:x-115,z:z-115},{x:x+115,z:z+115});
    }
  }
  return {recs,areas:[...cells.values()],bounds};
}
