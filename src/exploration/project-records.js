// 調査の材料は、野帳に残した一枚と現在も利用できる学内記録の組だけ。
import { mediaOf, photoLicense, validDay, dateInJapan, monthOf } from "./records.js";

import {fieldNotes} from "./field-notes.js";
import {seasons,seasonIndex,volumeOf} from "../progress/field-index.js";
import {COLORS} from "./seasons.js";

const likeness=["形","色や模様","写っている周りの様子","写真だけでは分からない"];
export const topics={
  family:{title:"同じ科の二つ",rank:"family",count:2,mark:true,
    question:"どこが似ている？　気になるところに一つずつ丸を付けよう。",choices:likeness,
    next:"通学路でもう一度見たら、二つを見分けるにはどこを見たい？"},
  genus:{title:"同じ属を探して",rank:"genus",count:2,mark:true,
    question:"よく似た仲間でも、違って見えるところはある？　一つずつ丸を付けよう。",choices:likeness,
    next:"同じ属の仲間だと分かっても、写真だけで種を決められないことがあります。"},
  target:{title:"指定の属を一つ",rank:"genus",count:1,
    question:"学内でこの仲間を探すとき、最初に何を手がかりにする？",choices:["形","色や模様","撮影した月","周りの風景"],
    next:"属まで分かるのも立派な発見です。現地では確かめられた範囲で記録しよう。"},
  diverse:{title:"三つの科を巡る",count:3,
    question:"三つの科を並べて、次の散歩で見比べたいのは？",choices:["姿の違い","季節の違い","すんでいる環境の違い"],
    next:"同じ道を歩いていても、足もとと頭の上ではどんな違いがあるかな？"},
  habitats:{title:"環境別調査",count:2,
    question:"林と水辺。学内でこの二つの環境を歩くとしたら、どこを見比べたい？",
    choices:["地面や水面に近いところ","木や草の高さ","光の当たり方","写真だけでは決められない"],
    next:"区分は学内地図に重ねた公開位置の目安です。その生き物が好む場所までは分かりません。"},
  twins:{title:"そっくりさんを見分けろ",count:2,mark:true,
    question:"横顔を見比べ、気になるところに丸を付けよう。この二枚で見比べられたのは？",
    choices:["くちばしの太さ","額の形","両方","この二枚では分からない"],
    next:"次は横向きのカラスを離れたところから観察してみよう。"},
  food:{title:"生き物のつながり",count:2,
    question:"チョウと植物の写真から、幼虫の食べ物についてどこまで言える？",
    choices:["写真のチョウはこの株で育った","アブラナ科を食べるが、この株で育ったかは分からない","成虫が蜜を吸う花なら何でも食べる"],correct:1,
    next:"葉に食べ跡があっても、どの虫が食べたかは別の手がかりが必要です。"},
  origin:{title:"外来種調査",count:1,
    question:"このハチが日本に持ち込まれたきっかけは？",
    choices:["温室での作物の受粉","はちみつの生産","害虫の駆除"],correct:0,
    next:"キャンパスで見たら、どんな花に来ていたかも覚えておこう。"},
  mystery:{title:"生息環境の謎",count:2,
    question:"林と水辺のどちらで鳥の写真が多く記録された？　学内の収録記録で予想を確かめよう。",
    choices:["林","水辺","同じ件数"],
    next:"観察した人数や歩いた回数によっても記録数は変わります。実際に鳥が多いのはどちらだろう？"},
  migration:{title:"渡り鳥を追え",count:2,
    question:"撮影された月を比べると、7月に近いのはどちらの記録？",
    choices:["キビタキ","ツグミ","同じくらい"],
    next:"これは学内で写真を撮った月です。最初に渡ってきた日や最後に見られた日とは限りません。"},
  plant:{title:"植物の一年",count:2,
    question:"同じ植物の別の季節の写真。見えている部分から、違いを確かめられたのは？",
    choices:["葉の形や色","花や実","枝ぶりや全体の姿","この写真だけでは分からない"],
    next:"別の株や違う年の写真かもしれません。通学路で一本の木を決めたら、次はどこを見よう？"},
  thesis:{title:"卒業研究",count:2,
    question:"自分の研究から二枚を選び、比べた理由と、写真から言えることを自分の言葉でまとめよう。",
    choices:["姿を比べる","撮影時期を比べる","周りの環境を比べる","写真では分からなかったことを考える"],
    next:"次の一歩は、キャンパスで確かめたいことを一つ決めること。十種を選んで作る「卒業制作」にも写真を使えます。"},
  campus:{title:"キャンパス生物相調査",count:3,
    question:"三つ以上の地区、季節、分類を巡ったら、次に調べたいのは？",
    choices:["記録の少ない地区","まだ歩いていない季節","出会いの少ない仲間"],
    next:"同じ場所を違う季節に歩いたら、新しい仲間と出会えるかもしれません。"},
  ...Object.fromEntries(seasons.map((season,i)=>["colors"+i,{
    title:season+"の三色",count:3,season:i,
    question:"三種から一色ずつ選んで、"+season+"のしおりを作ろう。どこに注目した？",
    choices:["生き物の色","背景の色","三枚に共通する色","一枚ずつ違う色"],
    next:"日差しや写真の写り方でも色は変わります。今度は学内で同じ色を探してみよう。"
  }]))
};
const id=n=>Number.isSafeInteger(n)&&n>0;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isInteger(n)&&n>=0&&n<=100);
export function validProject(r,key) {
  const t=Object.hasOwn(topics,key)&&topics[key];
  return !!(t&&r&&Array.isArray(r.ids)&&r.ids.length===t.count&&new Set(r.ids).size===r.ids.length&&
    r.ids.every(i=>id(i)&&id(r.media?.[i])&&(!t.mark||point(r.marks?.[i])))&&
    validDay(r.day)&&Number.isInteger(r.choice)&&!!t.choices[r.choice]&&typeof r.answer==="string"&&r.answer.length<=160&&
    (t.correct==null||r.choice===t.correct)&&
    (t.season==null||Array.isArray(r.colors)&&r.colors.length===3&&r.colors.every(c=>Number.isInteger(c)&&!!COLORS[c]))&&
    (key!=="thesis"||Object.hasOwn(topics,r.ref)&&r.ref!==key&&r.answer.trim())&&
    (key!=="campus"||surveyReady(r.survey))&&
    (key!=="mystery"||id(r.result?.forest)&&id(r.result?.water))&&
    (!["mystery","migration"].includes(key)||Number.isInteger(r.result?.correct)&&!!t.choices[r.result.correct]));
}
export function validProjects(data) {
  return data===undefined || !!data&&typeof data==="object"&&!Array.isArray(data)&&Object.entries(data).every(([k,v])=>validProject(v,k));
}

// 一種の別記録を二種と数えず、同じ和名の亜種も一つにまとめる。
export function rankGroups({rows,meta,owned},rank) {
  const groups=new Map();
  for(const o of rows) {
    const label=meta.get(o.id)?.[rank], taxon=o.spId||o.taxonId;
    if(!label||!taxon||!photoLicense(o))continue;
    const byName=groups.get(label)||new Map();
    if(!byName.has(o.name)||(!owned(byName.get(o.name))&&owned(o)))byName.set(o.name,o);
    groups.set(label,byName);
  }
  return [...groups].map(([name,byName])=>{
    const taxa=new Set();
    const list=[...byName.values()].sort((a,b)=>Number(owned(b))-Number(owned(a))||a.id-b.id)
      .filter(o=>{const key=o.spId||o.taxonId;if(taxa.has(key))return false;taxa.add(key);return true;});
    return {name,list,have:list.filter(owned).length};
  }).sort(best);
}

const best=(a,b)=>b.have-a.have||b.list.length-a.list.length||a.name.localeCompare(b.name,"ja");
const firstOwned=source=>(a,b)=>Number(source.owned(b))-Number(source.owned(a))||a.id-b.id;
const seasonOf=o=>seasonIndex(monthOf(o));
const reliable=o=>!o.moved&&!!photoLicense(o);
const where=(s,o)=>reliable(o)?s.meta.get(o.id)?.place:undefined;
// 登録済みを優先した先頭の一枚と、その並び順を両方残す。
function unique(rows,key) {
  const seen=new Set();
  return rows.filter(o=>{
    const k=key(o);
    if(seen.has(k))return false;
    seen.add(k);
    return true;
  });
}
const bySpecies=rows=>unique(unique(rows,o=>o.name),o=>o.spId||o.taxonId||o.name);

export function birdRecords(source){
  const count={forest:0,water:0};
  for(const o of source.rows){
    if(o.iconic!=="Aves")continue;
    const place=where(source,o);
    if(Object.hasOwn(count,place))count[place]++;
  }
  return count;
}

export function campusSurvey(source){
  const seen={zones:new Set(),seasons:new Set(),groups:new Set()};
  for(const o of source.rows){
    if(!source.owned(o)||!photoLicense(o))continue;
    const info=source.meta.get(o.id);
    if(info?.zone&&!o.moved)seen.zones.add(info.zone);
    if(seasonOf(o)>=0)seen.seasons.add(seasonOf(o));
    const group=volumeOf(o);
    if(group!=="Other")seen.groups.add(group);
  }
  return Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,v.size]));
}
const surveyReady=s=>["zones","seasons","groups"].every(k=>Number.isSafeInteger(s?.[k])&&s[k]>=3);
const photoGroups=(rows,source,key) => {
  const groups=new Map();
  for(const o of rows){
    const name=key(o);
    if(!name)continue;
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name).push(o);
  }
  return [...groups].map(([name,list])=>({name,list,have:list.filter(source.owned).length})).sort(best);
};
export function choicesFor(key,source) {
  const t=Object.hasOwn(topics,key)&&topics[key];
  if(!t)return [];
  if(t.rank) {
    const groups=rankGroups(source,t.rank).filter(g=>g.list.length>=t.count);
    // 指定の属は手持ちで入れ替えない。
    return key==="target"?groups.filter(g=>g.name==="カラス属"):groups;
  }
  if(key==="diverse") {
    const groups=rankGroups(source,"family");
    return groups.length>=3?[{name:"別々の科から一枚ずつ",list:groups.map(g=>g.list[0])}]:[];
  }
  if(key==="thesis"){
    return Object.entries(source.reports||{}).flatMap(([ref,report])=>{
      if(ref===key||!validProject(report,ref))return [];
      const list=reportPhotos(report,source);
      return list.length<2?[]:[{name:topics[ref].title,list,ref,have:list.length}];
    });
  }
  const rows=source.rows.filter(photoLicense).sort(firstOwned(source));
  if(key==="plant"){
    const plants=rows.filter(o=>o.iconic==="Plantae"&&seasonOf(o)>=0);
    return photoGroups(plants,source,o=>o.name).map(g=>{
      const list=unique(g.list,seasonOf);
      return {...g,list,have:list.filter(source.owned).length};
    }).filter(g=>g.list.length>=2).sort(best);
  }
  if(key==="campus"||t.season!=null){
    const list=bySpecies(t.season==null?rows:rows.filter(o=>seasonOf(o)===t.season));
    return list.length<t.count?[]:[{name:key==="campus"?"野帳を代表する三種":seasons[t.season]+"の三種",list}];
  }
  let slots,name;
  if(key==="habitats"||key==="mystery"){
    slots=["forest","water"].map(h=>rows.filter(o=>(key!=="mystery"||o.iconic==="Aves")&&where(source,o)===h));
    name="林と水辺から一枚ずつ"+(key==="mystery"?"（鳥）":"");
  }else{
    const n=fieldNotes[key];
    slots=n.names.map(name=>rows.filter(o=>o.name===name));
    name=key==="food"?"モンシロチョウとアブラナ科":n.names.join("と");
    if(key==="food")slots.push(rows.filter(o=>source.meta.get(o.id)?.family==="アブラナ科"&&o.iconic==="Plantae"));
  }
  return slots.every(s=>s.length)?[{name,list:slots.flat(),slots}]:[];
}

export function chosenPhotos(group,count,ids=[]) {
  const pick=list=>ids.map(id=>list.find(o=>o.id===id)).find(Boolean)||list[0];
  if(group.slots)return group.slots.map(pick);
  const selected=ids.map(id=>group.list.find(o=>o.id===id)).filter(Boolean);
  return [...new Set([...selected,...group.list])].slice(0,count);
}

export function checkAnswer(key,choice,source,photos){
  if(key==="mystery"){
    const {forest,water}=birdRecords(source);
    return {correct:forest===water?2:forest>water?0:1,forest,water};
  }
  if(key==="migration"){
    const distance=m=>Math.min(Math.abs(7-m),12-Math.abs(7-m));
    const [a,b]=photos.map(o=>distance(monthOf(o)));
    return {correct:a===b?2:a<b?0:1};
  }
  return {correct:topics[key].correct};
}
export function makeReport(key,group,photos,source,{choice,marks,answer="",colors},now=Date.now()) {
  const t=Object.hasOwn(topics,key)&&topics[key];
  if(!t||!group||!Array.isArray(photos)||photos.length!==t.count||typeof answer!=="string"||
    !photos.every((o,i)=>source.owned(o)&&photoLicense(o)&&(group.slots?.[i]||group.list).includes(o)))return null;
  const result=checkAnswer(key,choice,source,photos);
  if(t.correct!=null && choice!==t.correct)return null;
  const record={ids:photos.map(o=>o.id),media:Object.fromEntries(photos.map(o=>[o.id,mediaOf(o)])),
    choice,answer:answer.trim().slice(0,160),day:dateInJapan(now)};
  if(t.mark)record.marks=Object.fromEntries(photos.map(o=>[o.id,marks?.[o.id]]));
  if(t.season!=null)record.colors=colors?.slice(0,3);
  if(key==="mystery"||key==="migration")record.result=result;
  if(key==="campus")record.survey=campusSurvey(source);
  if(key==="thesis")record.ref=group.ref;
  return validProject(record,key)?record:null;
}
export function reportPhotos(record,source) {
  const photos=record.ids.map(i=>source.rows.find(o=>o.id===i&&record.media[i]===mediaOf(o)&&source.owned(o)));
  return photos.every(Boolean)?photos:[];
}
