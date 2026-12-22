// 争奪戦では配置と得点を中継とそろえ、写真と野帳だけを端末で扱う。
import { direction } from "./tag/tag-rules.js";
import { hiddenRecord } from "./tag/tag-review.js";

const groups = ["鳥","昆虫","植物"];

export function attachRecords(cards, records, avoid) {
  const byId = new Map();
  for (const r of records) {
    if (byId.get(r.id)===null) continue;
    byId.set(r.id, hiddenRecord(r) || r.moved ? null : r);
  }
  for (const c of cards) {
    const o = byId.get(c.id);
    // 配置データ作成後に非公開や再同定になった記録から、元の場所を表示しない。
    c.unavailable = !o?.photo || o.iconic !== c.iconic ||
      o.taxonId !== c.taxonId || !(Math.hypot(o.x-c.x,o.z-c.z)<.1);
    c.masked = c.unavailable || avoid.includes(o.group ?? o.iconic);
    c.record = c.unavailable ? {id:c.id,iconic:c.iconic} : o;
  }
}

// 一覧に戻っても、同じ試合で登録できるのは完走後に選んだ1種だけ。
export function selectionFor(ctx, finds, reason) {
  let chosen = "";
  const inBook = f => ctx.inBook(f.record.name);
  const eligible = f => reason==="time" && !chosen && finds.includes(f) && !inBook(f) &&
    (ctx.canKeepHunt?.(f.record.name) ?? true);
  return {
    eligible, inBook, selected:()=>chosen,
    register(f) {
      if (!eligible(f)) return false;
      chosen=f.record.name;
      if (ctx.recordHunt(f.record)) return true;
      chosen="";
      return false;
    },
  };
}

export function nextCard(cards, p, sense, skip) {
  let best=null, distance=Infinity, priority=Infinity;
  for (const c of cards) {
    if (!c.active || c.prize || c.unavailable || c.index<0 || c===skip) continue;
    const current = p.score.slots[c.index];
    const upgrade = c.value > Math.max(2,current);
    // 通常は空き枠を埋める。察知中は高得点の札を先に探す。
    const rank = sense && upgrade ? 0 : !current ? 1 : upgrade ? 2 : 3;
    if (rank>priority) continue;
    const d=(p.x-c.x)**2+(p.z-c.z)**2;
    if (rank<priority || d<distance) { best=c; priority=rank; distance=d; }
  }
  return best;
}

// 開始時は自動で走り出す向きと案内をそろえる。直線上に壁がある札は後回しにする。
export function faceFirstCard(cards, p, {blockedAt,groundAt}) {
  const d = c => Math.hypot(c.x-p.x,c.z-p.z);
  let open;
  const first = cards.filter(c=>c.active && !c.prize && !c.unavailable && c.index>=0 && d(c)<75)
    .sort((a,b)=>d(a)-d(b)).find(c=>{
      const n=Math.ceil(d(c));
      for (let i=1;i<n;i++) {
        const x=p.x+(c.x-p.x)*i/n, z=p.z+(c.z-p.z)*i/n;
        if (blockedAt(x,z,groundAt(x,z))) return false;
      }
      open ??= c;
      // 振り向いたときに背後の校舎が映り込まないよう、カメラまでの6mと両脇も調べる。
      const len=d(c), dx=(c.x-p.x)/len, dz=(c.z-p.z)/len;
      for (let i=1;i<=6;i++) for (const side of [0,-.7,.7]) {
        const x=p.x-dx*i+dz*side, z=p.z-dz*i-dx*side;
        if (blockedAt(x,z,groundAt(x,z))) return false;
      }
      return true;
    }) || open || nextCard(cards,p,false);
  if (first) {
    p.yaw=Math.atan2(p.x-first.x,p.z-first.z);
    p.firstTarget=first;
  }
}

export function guideHunt(cards, p, sense) {
  const first=p.firstTarget;
  if (first && (!first.active || sense || p.score.n ||
      (first.x-p.x)*Math.sin(p.yaw)+(first.z-p.z)*Math.cos(p.yaw)>0)) p.firstTarget=null;
  const c=p.firstTarget || nextCard(cards,p,sense);
  if (!c) return cards.some(r=>r.active && !r.prize && !r.unavailable && r.index<0)
    ? "通常の得点札なし　ほかの札で能力アップ" : "通常の得点札は残っていません";
  const x=c.x-p.x, z=c.z-p.z, d=Math.round(Math.hypot(x,z));
  const label=c.masked ? "札" : groups[c.index];
  const bonus=c.remote && c.topic ? "遠征・お題" : c.remote ? "遠征" : c.topic ? "お題" : "";
  const hint=d<5 && Math.abs(c.y-p.y)>4.5 ? (c.y>p.y ? "真上" : "真下") : direction(x,z,p.yaw);
  return [label,bonus,hint,d+"m"].filter(Boolean).join(" ");
}

export function huntNotice(card, gain) {
  const name=card.masked ? "記録" : card.record.name;
  return name+"　+"+gain.delta+"点";
}
