import {dateInJapan} from "../exploration/records.js";

// 目印の置き場所はゲーム内で立てる位置。ここではまとめ方だけを決め、記録の座標には触れない。
export const BUNDLE_RADIUS=2.8;
const day=86400000;
export function describePins(records,leaves,goals,now=Date.now()) {
  const required=new Set(), masked=new Set(), active=new Set(), map=new Map();
  const today=dateInJapan(now), cutoff=dateInJapan(now-13*day);
  for(const goal of goals) {
    if(goal.hidden)masked.add(goal.name);
    for(const o of goal.records) {
      required.add(o.id);
      if(goal.locate && !goal.hidden)active.add(o.id);
    }
  }
  for(const o of records) {
    const eligible=leaves.index.byId.has(o.id);
    const owns=eligible&&leaves.owns(o);
    const date=owns&&dateInJapan(leaves.data.photos[o.id].t);
    const hidden=masked.has(o.name);
    map.set(o.id,{
      eligible, owns, hidden, goal:required.has(o.id), active:active.has(o.id),
      inspected:owns&&leaves.available(o),
      favorite:!hidden && !!leaves.data.favorites[o.name],
      fresh:!!(o.added && o.added>=cutoff && o.added<=today),
      registered:leaves.registered(o.name), seen:!!leaves.entry("seen",o),
      stamp:owns ? date ? date.slice(5).replace("-","/") : "収集済" : "",
      level:eligible&&!hidden ? leaves.index.level(o.name) : 0,
    });
  }
  return map;
}
// 同じ種を登録していても、まだ持っていない一枚は未収集。
export const markerRank = info => info?.active ? 0 : info?.owns ? 2 : 1;
export function pinPriority(o,s,seasonMatch) {
  // 名前を伏せた難問は順番や枠からも答えを示さない。
  if(s?.active)return 0;
  const priority=!o.photo?14:s?.owns?10:s&&!s.eligible?6:2;
  return priority+(seasonMatch(o)?0:1);
}
export function groupPins(records,info,seasonMatch=()=>true,radius=BUNDLE_RADIUS) {
  const groups=[], owner=new Map(),cells=new Map(),r2=radius*radius;
  // 隣接する区画の代表との距離だけを見る。近い点が鎖状に続く道では一つの束が伸び続けない。
  const sorted=records.map(o=>({o,rank:pinPriority(o,info.get(o.id),seasonMatch)}))
    .sort((a,b)=>a.rank-b.rank || a.o.id-b.o.id);
  for (const {o} of sorted) {
    const ix=Math.floor(o.x/radius),iz=Math.floor(o.z/radius);
    let best=null,distance=r2;
    for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++) {
      const list=cells.get(i*1e5+j);
      if(!list)continue;
      for(const group of list){
        const d=(group[0].x-o.x)**2+(group[0].z-o.z)**2;
        if(d<=distance){best=group;distance=d;}
      }
    }
    if(!best){
      best=[];
      groups.push(best);
      const key=ix*1e5+iz;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(best);
    }
    best.push(o);
    owner.set(o.id,best);
  }
  return {groups,owner,pins:groups.map(g=>g[0])};
}
// 1枚選ぶまでは収集しない。距離は開く瞬間に、選んだ元の記録ごとにゲーム側で測る。
export const fanSlots=(length,index)=>length<2 ? [0] :
  length===2 ? [0,1] : [(index+length-1)%length,index,(index+1)%length];
export function pinStyle(o,info,count) {
  const s=info.get(o.id);
  const status=s?.active ? "quest" : s?.owns ? "done" : s?.eligible ? "seek" : "outside";
  const weight=s?.level>=4?2:s?.level>=2?1:0;
  const leaf=s?.fresh&&!s?.owns;
  return {status,weight,leaf,star:s?.favorite,count,stamp:s?.stamp,
    key:[status,weight,+!!leaf,+!!s?.favorite,count,s?.stamp].join("/")};
}

// 写真の名札とタップ判定には同じ長方形を使う。通常の位置が帽子や顔を
// 隠すときに限り、写真の上と左右の余白を試す。別の写真まで離さない。
export function markerNameRect(x,y,w,h,screenW,screenH,occupied,face,top,side=0) {
  if (!(w>0 && h>0 && Number.isFinite(x) && Number.isFinite(y))) return null;
  const overlap=(left,upper,r)=>left<r.right+4 && left+w>r.left-4 && upper<r.bottom+4 && upper+h>r.top-4;
  const fit=(left,upper)=>{
    if (left<4 || left+w>screenW-4 || upper<4 || upper+h>screenH-4 ||
        face && overlap(left,upper,face) || occupied.some(r=>overlap(left,upper,r))) return null;
    return {left,top:upper,right:left+w,bottom:upper+h};
  };
  const left=x-w/2;
  if (!face || !overlap(left,y,face)) return fit(left,y);
  const above=fit(left,top-h-7);
  if (above) return above;
  const right=Math.max(x+side+8,face.right+5);
  const other=Math.min(x-side-8,face.left-5)-w;
  const middle=y-h/2;
  return x>=screenW/2 ? fit(other,middle)||fit(right,middle) : fit(right,middle)||fit(other,middle);
}
