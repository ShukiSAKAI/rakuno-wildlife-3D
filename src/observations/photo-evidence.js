// 何の記録かと、この一枚でどこまで分かるかは別の問い。
// 掲示板の一般解説や投稿時の分類からは作らず、写真ごとに確認した設問だけを扱う。
import {photoLicense,mediaOf,validDay} from "../exploration/records.js";
import {esc} from "../exploration/elements.js";

const levels=new Set(["species","genus","family","order","class","hold"]);
const sections={visible:"写っている特徴",missing:"この写真で分からない点",reason:"判断の理由",next:"次に撮るなら"};
const text=(s,max=220)=>typeof s==="string"&&s.trim().length>0&&s.length<=max&&!/[<>\u0000-\u001f]/.test(s);

export function approvedExercise(q,o,hidden=new Set(),now=Date.now()){
  const rights=photoLicense(o);
  if(!rights||!q||q.status!=="checked"||q.specialist!==true||!validDay(q.reviewed,now))return false;
  // 写真の差し替え・同定の訂正・利用条件の変更があれば、人が再確認するまで出さない。
  if(!Number.isSafeInteger(q.taxon)||q.taxon<=0||!Number.isSafeInteger(q.photo)||q.photo<=0||
      q.observation!==o.id||q.photo!==mediaOf(o)||q.name!==o.name||q.taxon!==o.taxonId||
      q.license!==rights.label||q.author!==rights.author)return false;
  const choices=q.choices;
  if(!Array.isArray(choices)||choices.length<2||choices.length>6||
      choices.some(c=>!c||!levels.has(c.level)||!text(c.label,48)))return false;
  const unique=new Set(choices.map(c=>c.level));
  if(unique.size!==choices.length||!unique.has("hold")||!unique.has(q.answer)||
      new Set(choices.map(c=>c.label.trim())).size!==choices.length)return false;
  const details=Object.keys(sections).map(key=>q[key]);
  if(!details.every(s=>text(s)))return false;
  const words=[o.name,...choices.map(c=>c.label),...details].join("\n");
  for(const name of hidden)if(name&&words.includes(name))return false;
  return true;
}

export function evidencePool(lessons,records,hidden) {
  const eligible=new Map();
  for(const q of lessons){
    const o=records.get(q?.observation);
    if(!approvedExercise(q,o,hidden))continue;
    // 同じ一枚に複数の設問があれば、判断の食い違いを確かめるまで出題しない。
    eligible.set(q.photo,eligible.has(q.photo)?null:{obs:o,exercise:q,picked:null});
  }
  return [...eligible.values()].filter(Boolean);
}

export function evidenceAnswer(q,picked) {
  const answer=q.choices.find(c=>c.level===q.answer);
  if(!answer||!q.choices.some(c=>c.level===picked))return "";
  const lead=picked===q.answer?"判断の手がかりを振り返ろう":"写真に戻って確かめよう";
  return `<section class="tq-answer tq-explanation" tabindex="-1">
    <strong>${lead}</strong><b>${esc(answer.label)}</b>
    <dl>${Object.entries(sections).map(([key,title])=>`<dt>${title}</dt><dd>${esc(q[key])}</dd>`).join("")}</dl>
    <small>解説の確認日　${esc(q.reviewed)}</small></section>`;
}
