// 掲載の承諾を得た団体だけを data/walk-organizations.json から読み込む。
// 予定・連絡先・写真・寄稿は一組として確認し、写真が取り下げられたら該当するページも閉じる。
import {approvedPhoto,validDay} from "./records.js";
const text=(v,max=160)=>typeof v==="string" && v.trim().length>0 && v.length<=max;
// 原稿本文は端末に残さない。団体の予定や連絡先だけを直したときは読んだ位置を保つ。
export function edition(article){
  const value=article.items?[article.title,article.items.map(i=>[i.id,i.media,i.look])]:
    [article.id,article.media,article.prompt,article.choices,article.author,article.answer,article.research];
  const s=JSON.stringify(value);
  let h=2166136261;
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
  return (h>>>0).toString(36);
}
function https(value) {
  if(!text(value,300))return false;
  try {
    const u=new URL(value);
    return u.protocol==="https:" && !u.username && !u.password;
  } catch {return false;}
}
export function reviewedGroups(data,lookup,now=Date.now()){
  if(!Array.isArray(data))return [];
  const valid=[],seen=new Set();
  for (const org of data) {
    if (!org || org.status!=="checked" || org.approved!==true || !validDay(org.confirmed,now) ||
        !/^[a-z0-9-]{1,40}$/.test(org.id) || typeof org.id!=="string" || org.id==="example" || seen.has(org.id) ||
        !text(org.name,55)||!text(org.activity)||!text(org.visit)||!https(org.contact)||!approvedPhoto(lookup(org.photo),org.media))continue;
    if(org.event!=null && (!text(org.event.title,60) || !validDay(org.event.day,now+365*86400000)))continue;
    const {feature,question}=org;
    const showFeature=feature?.checked===true && text(feature.title,50) && Array.isArray(feature.items) && feature.items.length===3 &&
      feature.items.every(i=>i && approvedPhoto(lookup(i.id),i.media) && text(i.look,70)) && new Set(feature.items.map(i=>i.id)).size===3;
    const showQuestion=question?.checked===true && approvedPhoto(lookup(question.id),question.media) && text(question.prompt,65) &&
      text(question.answer,220) && text(question.author,50) && text(question.research,220) &&
      Array.isArray(question.choices) && question.choices.length>=2 && question.choices.length<=5 &&
      question.choices.every(x=>text(x,25)) && new Set(question.choices.map(x=>x.trim())).size===question.choices.length;
    valid.push({...org,demo:false,feature:showFeature?feature:null,question:showQuestion?question:null});
    seen.add(org.id);
  }
  return valid;
}

export const example={
  id:"example",name:"シオリさんの編集部",demo:true,
  activity:"ゲームの中で、大学を歩く人に見せたい写真を選んでいます。",
  feature:{title:"枝の向こうに、何が見える？",items:[
    {id:324685554,media:587720034,look:"暗い枝の間で、明るい色を探してみよう。"},
    {id:419489364,media:773096063,look:"今度は赤い実。いちばん密に集まっているのはどの辺？"},
    {id:361042497,media:658870377,look:"別の季節の一枚。手前の葉と奥の枝を見比べよう。"},
  ]},
  question:{id:324685554,media:587720034,prompt:"この写真で、どこを大きくしてみたい？",choices:["鳥の頭","鳥の足もと","まわりの枝"],
    answer:"私は足もとが気になるな。どの枝にとまっているか、目でたどれるかな？",author:"シオリさん",
    research:"同じ木に来る鳥も、とまる高さは同じかな。次に大学で鳥を見かけたら、まわりの枝も一緒に見てみよう。"},
};
