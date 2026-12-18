// 試合に加わる人数は、人がそろってから決める。名前に付ける印は画面側で扱う。
const names=[
  "カケル","コハル","ハヤテ","ナギ","アオイ",
  "ミノリ","ソラ","カナタ","ツバキ","リク",
  "ホノカ","イツキ","スズ","ナツメ","ヒナタ",
  "チハル","ツグミ","ミズキ","ケイ","アカネ","マコト","フウカ","アサヒ",
  "シン","サツキ","フタバ","カエデ","アユム","トオル","サクラ","ユウ","カスミ",
];
// 人を待つ公開戦では従来の最低人数を保つ。合言葉なら全域の鬼ごっこで最大32人まで補える。
export const fillLimit=(areaId,rule,v=8)=>v>=8 && areaId==="campus" && rule!=="hunt" ? 32 : 6;
export const validFill=(n,areaId,rule,v)=>n===0 || (Number.isInteger(n) && n>=2 && n<=fillLimit(areaId,rule,v));
export const publicFill=areaId=>areaId==="central" ? 4 : 6;
export function botRoster(rule,n) {
  return names.slice(0,n).map((name,i)=>({
    id:"npc"+i,name:rule==="hunt" && !i ? "ハヤト" : name,bot:true,want:false
  }));
}

export const SAFE_RADIUS=20;
export const GRACE_SECONDS=3;
// 中継・練習とも位置は水平距離、時計は秒。範囲内にいた人だけ離脱後も保護する。
// 第10版から金の円は安全地帯にしない。札を取った人だけ、取った直後の GRACE_SECONDS 秒を守る（safeUntil は取得時に設定する）。
export function protectZone(p,pos,focus,now,v=9) {
  if (v>=10) {
    p.inZone=false;
    if (p.it) p.safeUntil=0;
    return p.safeUntil>now;
  }
  const c=focus?.card, wasInZone=p.inZone;
  const inside=c=>!c.claimed && pos && Math.hypot(pos.x-c.x,pos.z-c.z)<=SAFE_RADIUS;
  p.inZone=!!(Array.isArray(focus) ? focus.some(f=>f.card.team==="gold" && inside(f.card)) : c && pos && Math.hypot(pos.x-c.x,pos.z-c.z)<=SAFE_RADIUS);
  if ((wasInZone || p.inZone) && !p.it) p.safeUntil=now+GRACE_SECONDS;
  if (p.it) p.safeUntil=0;
  return p.inZone || p.safeUntil>now;
}
