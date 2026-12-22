import {areaIndex,AREA_NAMES,dateInJapan,monthOf,photoLicense,mediaOf} from "../exploration/records.js";
import {volumes,volumeOf,seasonIndex,seasons} from "../progress/field-index.js";
import {annualPicks} from "../exploration/annual-calendar.js";
import {formatMessage} from "../locale/format-message.js";

export const DIFFICULTIES = Object.freeze({
  first:"はじめて",easy:"やさしい",normal:"ふつう",hard:"むずかしい",expert:"調査員向け"
});
export const difficultyOrder=Object.keys(DIFFICULTIES);
export const hidesName=mode=>mode==="hard" || mode==="expert";
export const maskedTask=(mode,kind)=>hidesName(mode)||kind==="piece"||kind==="riddle";
export const photoClue=mode=>mode==="first" || mode==="easy";
export const fullName=(name, mode, found=false)=>found || !hidesName(mode) ? name : "名前は報告のお楽しみ";
export const distance=(o,p)=>p ? Math.hypot(o.x-p.x,o.z-p.z) : Infinity;
export const allowedFor=(def,o)=>def.species ? def.species.includes(o.name) : def.groups?.includes(o.iconic);
const hash=key=>{let n=0;for(const c of key)n=(Math.imul(31,n)+c.codePointAt(0))>>>0;return n;};

// 依頼を受ける前の写真は、担当の空き状況が変わっても失くさない。
// 専門が合う人のうち、すでにその種を頼んだ人 → 割り当てられた人 → 近い人の順。
export function deskFor(o,people,get,position) {
  const current=people.find(n=>get(n).active===o.name);
  if(current)return {person:current,active:true};
  const available=people.filter(n=>!get(n).active && !get(n).paused);
  const eligible=available.filter(n=>!n.def.game && allowedFor(n.def,o));
  const best=eligible.find(n=>n.cands.includes(o.name)) ||
    eligible.sort((a,b)=>distance(a.mesh.position,position)-distance(b.mesh.position,position))[0];
  const guide=people.find(n=>n.def.game==="guide");
  return {person:best || guide,active:false,busy:!best && (!guide || !available.includes(guide))};
}

export function assignedRecords(s,name,field,visible,seasonAllows) {
  const plan=s.trail;
  if(!plan || plan.name!==name || !Array.isArray(plan.refs) || !plan.refs.length || plan.refs.length>2)return null;
  const out=[];
  for (const ref of plan.refs) {
    const o=field.byId.get(ref?.id);
    // 未確認の差し替えや非公開化を受け流さない。記録の公開条件を再照合する。
    if(!o || o.name!==name || mediaOf(o)!==ref?.media || !visible(o))return null;
    // 現地で控えた後は別の季節に相談してもよい。
    if(!s.found && plan.kind!=="held" && !seasonAllows(o))return null;
    out.push(o);
  }
  return out;
}
export const makeTrail=(kind,records)=>({
  kind, name:records[0].name, step:0, refs:records.map(o=>({id:o.id,media:mediaOf(o)}))
});
export const targetOf=(plan,records)=>records[Math.min(plan?.step===1?1:0,records.length-1)];
export const specialKinds=Object.freeze({
  group:"分類で探す",area:"この場所で",season:"季節の一枚",compare:"二枚を見比べる",
  years:"年をまたいで",piece:"写真の一部から",riddle:"生き物当て",relay:"二地点を巡る",research:"調査記録を読む",
});
export const regularKinds=Object.freeze({
  near:"ちょっとそこまで",new:"まだ見ぬ一種",extra:"もう一枚の記録",today:"今日のおすすめ",
  special:"特別なお願い",free:"自由テーマ",held:"控えた一枚",name:"名前から探す"
});

export function purpose(plan,records,t=formatMessage) {
  const o=records[0];
  if(!o || !plan)return "";
  const next=records[1];
  const stage=next ? "（"+(plan.step===1?2:1)+"/2）":"";
  switch(plan.kind){
    case "group": return t("{group}の仲間。目印を開いて分類を確かめよう。",{group:t(volumes[volumeOf(o)])});
    case "area": return t("{area}で記録された一枚を探そう。",{area:t(AREA_NAMES[areaIndex(o)])});
    case "season": return t("学内の{season}の記録を探そう。写真の日付にも注目してね。",{season:t(seasons[seasonIndex(monthOf(o))])});
    case "compare": return t("同じ生き物の別の記録を探して、写り方を比べよう。")+stage;
    case "years": return next ? t("{a}年と{b}年。どんな景色の違いがあるかな？",{a:o.date.slice(0,4),b:next.date.slice(0,4)})+stage:"";
    case "relay": return t("別の場所で写った二枚。順番に訪ねよう。")+stage;
    case "piece": return t("写真の切れ端と同じ模様や色を探してね。");
    case "riddle": return t("仲間と名前の文字数から、どんな生き物か想像してみよう。予想したら写真の目印を探して、近くで答え合わせ。");
    case "research": return t("研究用になった記録を開こう。写真のどこに注目すると見分けやすいかな？");
    case "extra":return t("まだ野帳にない日付や場所の一枚を探そう。");
    case "held":return t("この一枚は確認済み。あとは担当の人に見せよう。");
    case "free":return t("自分で選んだ一種を探してみよう。");
    default:return "";
  }
}
// 特別なお願いは実際に歩ける候補だけから作る。写真の加工は CC0 に限る。
export function specials(list) {
  const choices=new Map();
  const first=(kind,a,b)=>{if(a&&!choices.has(kind))choices.set(kind,makeTrail(kind,b?[a,b]:[a]));};
  for(const row of list) {
    const {records}=row;
    const a=records[0];
    if(!a)continue;
    first("group",a);
    first("area",a);
    first("season",records.find(o=>monthOf(o)));
    if(records.length>1) {
      first("compare",a,records[1]);
      const year=records.find(o=>monthOf(o));
      const other=year && records.find(o=>monthOf(o)&&o.date.slice(0,4)!==year.date.slice(0,4));
      if(other)first("years",year,other);
      const second=records.find(o=>distance(o,a)>60);
      if(second)first("relay",a,second);
    }
    first("research",records.find(o=>o.grade==="research"));
    first("piece",records.find(o=>photoLicense(o)?.label==="CC0"));
  }
  // 当てものは、最初に紹介する通常のカードとは別に自分で選べる。
  const shown=new Set([...choices.values()].map(p=>p.name));
  const guesses=list.filter(r=>r.records[0]?.name?.length>1);
  const guess=guesses.find(r=>!shown.has(r.records[0].name))||guesses.at(-1);
  if(guess)first("riddle",guess.records[0]);
  return [...choices.values()];
}
// 近さと未登録を両立し、同じ種が何度も選択肢に並ばないようにする。
export function optionsFor({n,quest,leaves,pos,now=Date.now(),allowed=()=>true}) {
  const day=hash(dateInJapan(now)+n.def.id);
  const entries=[];
  for(const name of n.cands) {
    const q=quest(name);
    if(!q||!allowed(name))continue;
    const records=q.records.filter(o=>leaves.index.byId.has(o.id)).sort((a,b)=>
      Number(leaves.owns(a))-Number(leaves.owns(b)) || distance(a,pos)-distance(b,pos) || a.id-b.id);
    if(records.length)entries.push({name,records,fresh:!leaves.registered(name),near:distance(records[0],pos)});
  }
  entries.sort((a,b)=>a.near-b.near);
  const daily=entries.slice().sort((a,b)=>(hash(day+"#"+a.name)-hash(day+"#"+b.name)));
  const special=specials(daily);
  const ordered=[
    ["near",entries.filter(row=>row.near<=250)],
    ["new",daily.filter(row=>row.fresh)],
    ["extra",entries.filter(r=>!r.fresh&&!leaves.owns(r.records[0]))],
    ["today",daily],
  ];
  const cards=[];
  const picked=new Set();
  const add=plan=>{if(plan && !picked.has(plan.name)){cards.push(plan);picked.add(plan.name);}};
  // 日替わりでも、自由テーマや他のお題はいつでも開ける。
  const middle=day%3;
  for(const i of [middle,(middle+1)%3,(middle+2)%3,3]){
    const [kind,list]=ordered[i];
    const row=list.find(r=>!picked.has(r.name));
    if(row)add(makeTrail(kind,[row.records[0]]));
    if(cards.length===2)break;
  }
  if(special.length) {
    const rotated=special.slice(day%special.length).concat(special.slice(0,day%special.length));
    add(rotated.find(p=>p.kind!=="riddle"&&!picked.has(p.name)));
  }
  if(cards.length<3) {
    const row=daily.find(r=>!picked.has(r.name));
    if(row)add(makeTrail("today",[row.records[0]]));
  }
  const quiz=special.findIndex(p=>p.kind==="riddle");
  if(quiz>=0){
    const shown=new Set([...cards,...special.filter(p=>p.kind!=="riddle")].map(p=>p.name));
    const hidden=daily.filter(r=>r.name.length>1&&!shown.has(r.name));
    const row=hidden.find(r=>r.fresh)||hidden[0]||daily.find(r=>r.name.length>1&&!picked.has(r.name));
    if(row)special[quiz]=makeTrail("riddle",[row.records[0]]);
  }
  return {cards,special,entries};
}
export function bonus(s) {
  if(!s || s.hint || s.eased || s.trail?.kind==="held" || s.trail?.kind==="free" || s.story)return 0;
  return s.challenge==="expert"?5:s.challenge==="hard"?2:0;
}
export function lowerDifficulty(s,mode) {
  if(!s.active || s.found)return;
  if(difficultyOrder.indexOf(mode)<difficultyOrder.indexOf(s.challenge))s.challenge=mode;
}

// 今週の候補と、プレイヤーがまだ歩いていない場所は別々に選ぶ。
export function suggestions(leaves,visible,now=Date.now(),selections) {
  const choices=annualPicks(leaves.index,visible,now,selections);
  const today=dateInJapan(now);
  const areas=AREA_NAMES.map((name,id)=>({name,id,total:0,got:0}));
  for(const o of leaves.index.list){
    if(!visible(o)||!o.date||o.date>today||!monthOf(o))continue;
    const a=areas[areaIndex(o)];
    if(!a)continue;
    a.total++;
    if(leaves.owns(o))a.got++;
  }
  const regions=areas.filter(r=>r.total&&r.got<r.total).sort((a,b)=>a.got/a.total-b.got/b.total||b.total-a.total);
  return {month:Number(today.slice(5,7)),choices,regions};
}
