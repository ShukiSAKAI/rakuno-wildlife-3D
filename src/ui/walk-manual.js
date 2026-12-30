import {writeProgress} from "../progress/write.js";
// 初めての場面と「遊び方と設定」で、同じ場所・道具の絵を使う。
import {icon} from "./icons.js";
import {scenePrint, photoMark, lookControl} from "./trail-guide.js";

export const chapters = {
  walk:["歩く","並木道を歩いてみよう",[
    ["walk","歩き出す","W A S D","左のスティック","walk","木の間を進んでみよう。周りをゆっくり見たいときは、立ち止まっても大丈夫。"],
    ["field","見回す","右ドラッグ","景色をなぞる","view","道ばたの草や枝に、小さな写真の印が立っています。近づいてみよう。"],
    ["birches","並木に戻る","L キー","「道具」から戻る","here","迷ったら白樺並木の入口へ。並木のそばでシオリさんが待っています。"]]],
  book:["野帳","野帳に最初の一枚を残そう",[
    ["shiori","お願いを聞く","近くで E","話すをタップ","talk","シオリさんや学内の人に話しかけ、探してほしい生き物を聞こう。"],
    ["walk","写真を見る","近くでクリック","印をタップ","photo","写真と名前を見て、お願いの条件に合う生き物を探そう。"],
    ["book","報告する","依頼した人に E","相手に話しかける","book","見つけた一枚を見せよう。報告した生き物は野帳の「写真図鑑」に残ります。"]]],
  quest:["クエスト","お願いをひとつ叶えよう",[
    ["shiori","話を聞く","近くで E","話すをタップ","talk","学内の人からお願いを一つ引き受けよう。一覧から案内を選ぶと、相手のいる方角が分かります。"],
    ["field","印を開く","近くでクリック","印をタップ","photo","写真と手がかりを見比べ、頼まれた生き物を探そう。"],
    ["book","野帳に登録","相手に E で報告","話して報告","quest","お願いをした人に見せると、野帳に登録されます。"]]],
  buddy:["相棒","相棒と出かけよう",[
    ["walk","呼ぶ","Q キー","相棒を2回押す","whistle","数字の1〜7で相棒を変えられます。スマホでは「相棒」を一度押すと、姿を見て選べます。"],
    ["buddy","乗る","近くで E","相棒をタップ","paw","近くに来るのを待って乗ろう。馬なら遠くの圃場へもすぐに着きます。"],
    ["field","降りる","もう一度 E","降りるを押す","land","ワシに乗っているときは先に着陸しよう。着地してからもう一度押すと降りられます。"]]],
  games:["対戦","札を集めながら駆けよう",[
    ["tag","受付を開く","O から「遊び」","オンライン→遊び","online","鬼ごっこと争奪戦は最初から遊べます。カケルさんとハヤトさんも受け付けています。"],
    ["hunt","ルールを見る","遊び方を見る","遊び方を見る","play","受付で二人の写真を押すと、走り方や糸の使い方を短い映像で確かめられます。"],
    ["campus","参加する","部屋か練習を選ぶ","部屋か練習を選ぶ","run","まずは「ひとりで練習」で札を取ろう。対戦では公開中の部屋を選ぶか、自分で部屋を作れます。"]]],
  team:["仲間","一緒に散歩する人を探そう",[
    ["team","顔を見る","O で一覧","オンラインを押す","online","近くの人の姿や一覧から観察者カードを開いてみよう。"],
    ["birches","誘い合う","班に誘う","班に誘う","heart","仲間と班を組むと、発見した生き物を知らせたり、班の中だけで話したりできます。"],
    ["board","集まる","地図に集合地点","地図に集合地点","map","一緒に歩くなら、分かりやすい場所を地図で選ぼう。"]]],
  bingo:["ビンゴ","写真でひとすじそろえよう",[
    ["board","遊び方を選ぶ","ひとり・班・先輩","ひとり・班・先輩","play","ひとりで挑戦したり、班で写真を持ち寄ったりできます。"],
    ["forest","印を探す","近くでクリック","印をタップ","photo","マスのお題に合う生き物の印を開こう。"],
    ["book","マスに置く","写真を選ぶ","写真を選ぶ","check","縦、横、ななめにそろえてみよう。野帳の登録にはお願いの報告が必要です。"]]],
};

const mark = (glyph,keys,touch) => glyph==="photo"?photoMark():
  `<i class="manual-mark" aria-hidden="true">${!touch&&keys.length<9?keys:icon(glyph)}</i>`;
export function illustratedSteps(id,touch,large=false) {
  const [,title,steps]=chapters[id];
  return `<ol class="manual-steps${large?" manual-large":""}" aria-label="${title}">
    ${steps.map(([image,name,normal,tap,glyph,why],i)=>{
      const key=glyph==="view" ? lookControl() : normal;
      return `<li>
      ${scenePrint(image,mark(glyph,key,touch)+(large&&glyph==="view"?photoMark():""))}
      <div><b><i>${i+1}</i> ${name}</b><strong>${touch?tap:key}</strong>${large?`<p>${why}</p>`:""}</div></li>`;}).join("")}</ol>`;
}
export function guideRibbon(id,touch,token=id){
  const storageKey="walkHelp1."+token;
  let viewed=false;
  try{viewed=localStorage.getItem(storageKey)==="1";}catch{}
  const mode=typeof document!=="undefined" && document.documentElement.dataset.guidance;
  return `<details class="manual-ribbon" data-intro="${storageKey}" ${viewed||mode==="free"||mode==="known"?"":"open"}>
    <summary>${icon("info")}${chapters[id][1]}<small>3つの手順</small></summary>
    ${illustratedSteps(id,touch)}</details>`;
}
// 明示的に見出しを押したときだけ畳んだ状態を覚える。開き直して復習もできる。
if(typeof document!=="undefined")document.addEventListener("click",event=>{
  const header=event.target.closest?.(".manual-ribbon summary");
  if(header)writeProgress({[header.parentElement.dataset.intro]:"1"});
},true);
