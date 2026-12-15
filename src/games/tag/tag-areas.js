// 練習、対戦と中継で同じ座標を使う。中央館は従来の屋上の札を残す。
import { PLACES, SPAWNS } from "./tag-layout.js";
import { CENTRAL_Y, LAYOUTS, CAMPUS_EXTRA } from "./tag-areas-layout.js";

function venue(id,label,layout) {
  const {x,z,radius,spawns,places}=layout;
  return {id,label,x,z,radius,limit:spawns.length,places,
    spawns:spawns.map(([x,y,z,yaw])=>({x,y,z,yaw}))};
}

// 争奪戦と旧版の通信では、従来の16人分の座標と札順を使う。
const base=LAYOUTS.campus;
const original=venue("campus","学内全域",base);
const reserved=new Set(CAMPUS_EXTRA.map(([i])=>i));
const campus=venue("campus",original.label,{
  ...base,
  spawns:[...base.spawns,...CAMPUS_EXTRA.map(([, ...spawn])=>spawn)],
  places:[...base.places.slice(0,original.limit),...CAMPUS_EXTRA.map(([i])=>base.places[i]),
    ...base.places.filter((_,i)=>i>=original.limit && !reserved.has(i))],
});

export const AREAS = {
  central:venue("central","中央館周辺",{
    x:-435,z:108,radius:145,places:PLACES,
    spawns:SPAWNS.map(([x,z,yaw],i)=>[x,CENTRAL_Y[i],z,yaw]),
  }),
  southwest:venue("southwest","南西エリア",LAYOUTS.southwest),
  north:venue("north","北の圃場",LAYOUTS.north),
  campus,
};

export function getArea(id,rule,version=8) {
  if (id==="campus" && (rule==="hunt" || version<8)) return original;
  return typeof id==="string" && Object.hasOwn(AREAS,id) ? AREAS[id] : undefined;
}
