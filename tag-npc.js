// 試合に加わる人数は、人がそろってから決める。名前に付ける印は画面側で扱う。
const names=[
  "カケル","コハル","ハヤテ","ナギ","アオイ",
  "ミノリ","ソラ","カナタ","ツバキ","リク",
  "ホノカ","イツキ","スズ","ナツメ","ヒナタ",
];
export const publicFill=areaId=>areaId==="central" ? 4 : 6;
export function botRoster(rule,n) {
  return names.slice(0,n).map((name,i)=>({
    id:"npc"+i,name:rule==="hunt" && !i ? "ハヤト" : name,bot:true,want:false
  }));
}

export const SAFE_RADIUS=20;
export const GRACE_SECONDS=3;
// 中継・練習とも位置は水平距離、時計は秒。範囲内にいた人だけ離脱後も保護する。
export function protectZone(p,pos,focus,now) {
  const c=focus?.card, wasInZone=p.inZone;
  p.inZone=!!(c && pos && Math.hypot(pos.x-c.x,pos.z-c.z)<=SAFE_RADIUS);
  if ((wasInZone || p.inZone) && !p.it) p.safeUntil=now+GRACE_SECONDS;
  if (p.it) p.safeUntil=0;
  return p.inZone || p.safeUntil>now;
}
