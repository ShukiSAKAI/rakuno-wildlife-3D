import {getLanguage,t} from "../locale/i18n.js";
import {icon} from "./icons.js";
import {esc} from "../exploration/elements.js";
import {illustratedSteps} from "./walk-manual.js";

export const guidanceModes = {
  full:["じっくり教えて","手順とヒントを一つずつ"],
  auto:["おまかせ","最初の報告から次の依頼まで"],
  free:["自由に遊びたい","自分で開いたときだけ案内"],
  known:["以前遊んだことがある","新しく使える機能を中心に案内"]
};

// 入り口が違っても、同じ状態なら同じ提案をする。名前を伏せた依頼の答えは受け取らない。
export function nextAdvice({event,first,seen,reportTo,unread,lesson,active,waiting,nearby,able,done}) {
  const pick=(key,note)=>({key,note:t(note)});
  if (event) return seen ? pick("shiori","シオリさんと体験する遊びを選ぶ") : pick("basics","近くの写真を一枚開こう");
  if (reportTo) return pick("journal",t("{name}に見つけた写真を報告しよう",{name:reportTo}));
  if (first) return seen ? pick("shiori","シオリさんに最初の一枚を報告しよう") :
    pick("basics","並木で写真を一枚探そう");
  if (unread) return pick("first",getLanguage()==="ja" ? "「"+unread+"」を野帳で見よう" : "野帳で最初の一枚を見よう");
  if (lesson) return pick("resume",getLanguage()==="ja" ? "練習の続き　"+lesson : "練習を再開しよう");
  if (active) return pick("journal","引き受けた依頼の手がかりを見よう");
  if (waiting) return pick("journal","控えた写真を頼める人に相談しよう");
  if (nearby) return pick("journal",done ? t("{name}のお願いを見よう",{name:nearby}) : t("次の依頼を選ぼう。近くに{name}がいます",{name:nearby}));
  return able ? pick("go","今度、学内で見たいものを選ぼう") : pick("basics","近くの写真を一枚開こう");
}

export const infoTitles={info:"インフォメーション",purpose:"やりたいことから探す",how:"この画面の使い方",explain:"案内の詳しさ"};
const interests=[
  ["journal","quest","集める","依頼を選んで写真を野帳に残す"],
  ["study","telescope","見分け方を学ぶ","集めた写真を見比べる"],
  ["dress","outfit","着替える","散歩の服を選ぶ"],
  ["map","map","移動する","学内地図で行き先を探す"],
  ["friends","together","友達と遊ぶ","仲間や遊びの部屋を探す"],
  ["solo","play","一人で遊ぶ","写真クイズに挑戦する"],
  ["campus","here","大学を知る","学内の人と居場所を知る"],
  ["go","leaf","現地で観察する","探す時期や場所を「見に行く」で下調べ"]
];
const screens={
  walk:["walk","散歩",[
    ["photo","写真の目印","近づいて開くと、学内で撮られた写真を見られます。"],
    ["quest","クエスト","依頼主と探すものを確かめます。写真を見つけたら頼んだ人に報告しましょう。"],
    ["book","野帳","登録した写真と日付を見返せます。"]]],
  book:["book","野帳",[
    ["menu","目次","散歩日記、写真図鑑、季節の野帳などを選べます。"],
    ["photo","写真","一枚を開くと、学内で撮られた日とゲームで登録した日を別々に見られます。"],
    ["walk","見に行く","学内で実際に探したい生き物を残せます。現地で見た日は後から書けます。"]]],
  quest:["quest","クエスト",[
    ["quest","お願い","興味のある依頼を選び、条件を確かめてから引き受けます。"],
    ["map","地図","場所が分からないときは、依頼の手がかりを開きます。"],
    ["talk","報告","写真の近くで開いたら、頼んだ人に見せましょう。野帳に自分の一枚が残ります。"]]]
};
export function infoPage(view,{touch,prefs,topic,advice,ready,able},row,action){
  if(view==="info")return row("do-"+advice.key,"compass","次に何をする？",esc(advice.note))+
    row("purpose","search",infoTitles.purpose,"集める、学ぶ、友達と遊ぶ など")+
    row("how","info",infoTitles.how,"ボタンと記号・よくある質問")+
    row("controls","controls","操作方法",touch?"スマホの操作を見返す":"パソコンの操作を見返す")+
    row("learn","play","練習する","シオリさんと練習・続きから");
  if(view==="purpose")return interests.map(([key,glyph,label,help])=>{
    const first=key==="journal"&&!ready, lock=!able&&["study","map","campus","go"].includes(key);
    return row("do-"+(first||lock?"intro":key),glyph,label,first?"まずは一枚目をシオリさんに報告":lock?"近くの写真を一枚開くと使えます":help);
  }).join("");
  if(view==="explain")return '<p>野帳の記録や練習の進み具合はそのままです。</p>'+
    Object.entries(guidanceModes).map(([key,[label,help]])=>row("mode-"+key,prefs.guidance===key?"check":"leaf",label,help,prefs.guidance===key)).join("");
  const [id,title,marks]=screens[topic]||screens.walk;
  return `<h3>${title}の手順</h3>${illustratedSteps(id,touch,true)}
    <h3>ボタンと記号</h3>${marks.map(([glyph,name,note])=>`<p class="wi-key">${icon(glyph)}<span><b>${name}</b>　${note}</span></p>`).join("")}
    <h3>よくある質問</h3>
    <details><summary>写真を見たのに野帳に残らない</summary><p>最初の一枚は並木のシオリさんに報告しよう。次からは依頼主に見せるとページができます。登録済みの生き物は別の写真も集められます。</p></details>
    <details><summary>どこまで遊んだか知りたい</summary><p>「練習する」に前回の続きが出ます。引き受けたお願いと報告先は「クエスト」で見返せます。</p></details>
    <details><summary>実際に見つけたら？</summary><p>無理に種名を決めず、写真で分かる範囲で記録しよう。野帳の実地メモは自分用の控えです。</p></details>
    <details><summary>ゲームパッドで操作できる？</summary><p>ゲーム専用のボタン割り当てはありません。キーを割り当てて使う場合は「操作方法」のパソコン欄と照らし合わせてください。</p></details>
    ${action("help","controls","ほかの操作も見る")}`;
}
