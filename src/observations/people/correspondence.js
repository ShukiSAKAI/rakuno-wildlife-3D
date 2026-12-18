import {profiles} from "./profiles.js";

// 空模様と時刻はゲームのもの。実際の学内での記録は別枠で観察日を示す。
const climate={
  rain:["雨音がよく聞こえるね。","雨ですね。紙が濡れないうちに。","雨の合間に、ちょっといいかな。","雨の日は足元に気をつけて。"],
  snow:["雪の上だと、明るい色が目につくね。","雪が降ってきましたね。","降る雪を少し眺めていたんだ。","雪の上を歩く音、聞こえる？"],
  cloudy:["雲の切れ間、どこだろう。","今日は空が白く見えますね。","少し曇っているね。","曇り空の下で、ひと休み。"],
  fog:["霧で遠くがぼんやりしてるね。","霧の中だと、近くのものをよく見ますね。","今日は霧が深いね。","霧の向こうから音がするよ。"],
  early:["おはよう。まだ静かだね。","おはようございます。","早いね。朝の散歩かい？","おはよう。朝の散歩は気持ちいいね。"],
  lunch:["お昼、もう食べた？","こんにちは。お昼休みですか？","やあ。ちょうどお昼だね。","お昼の散歩に来たよ。"],
  sunset:["こんにちは。もう夕方だね。","日が傾いてきましたね。","もうこんな時間か。","そろそろ帰る時間かな。"],
  night:["こんばんは。もう暗いね。","こんばんは。遅い時間ですね。","こんばんは。遅くまで熱心だね。","こんばんは。夜の散歩は静かだね。"],
  day:["今日はどこを歩こうか。","今日はどちらへ？","やあ、散歩の途中かい？","今日も元気いっぱいだよ。"],
};
const tone=d=>({polite:1,mentor:2,dog:3})[profiles[d.id]?.voice]||0;
export function lightAt(hour){
  if(hour<5||hour>=19)return "night";
  if(hour<9)return "early";
  if(hour>=11&&hour<14)return "lunch";
  if(hour>=16)return "sunset";
  return "day";
}
export function hello(d,{hour,weather}){
  const i=tone(d);
  const when=climate[lightAt(hour)][i],sky=climate[weather]?.[i];
  return sky?when+sky:when;
}

const seasonalNotes={
  spring:["春の便り","新しいページを一枚開きました。去年の今ごろと比べるなら、どの写真を選びますか。"],
  summer:["夏の便り","写真の中で、日の当たるところと日陰を探してみませんか。帰り道の景色にも、同じ境目があるかもしれません。"],
  autumn:["秋の便り","同じ道の写真を二枚、日付の順に並べてみてください。最初に目に入る色は同じでしょうか。"],
  winter:["冬の便り","葉のない枝を一本選んで、先まで目でたどってみませんか。ほかの季節の写真も、あとで開いてみてください。"],
};
export const timeName={spring:"春",summer:"夏",autumn:"秋",winter:"冬",all:"全季節"};
export function moment(d,{weather,hour,reports,previous,notice}) {
  const b=profiles[d.id];
  if(!b)return [];
  const topics=[{subject:"今日のひとこと",text:hello(d,{weather,hour})+b.talk}];
  if(previous){
    const link=notice?`「${notice}」が気になったんだね。`:"";
    const recall=[
      `この前の${previous}、報告ありがとう。${link}今ならどこに目が行く？`,
      `前に教えてくれた${previous}のこと、覚えています。${link}もう一度見たら何に気づくでしょう。`,
      `${previous}の報告、ありがたかったよ。${link}もう一つ気づいたことがあったら、また教えておくれ。`,
      `${previous}を教えてくれたね。${link}あの一枚のこと、帰り道にも思い出したんだ。`,
    ][tone(d)];
    topics.push({subject:"前に教えてくれたこと",text:recall});
  }
  if(reports>=3)topics.push({subject:"二人でひと休み",text:b.close});
  return topics;
}

export function noteTitle(l) {
  if(l.kind==="season")return seasonalNotes[l.season]?.[0]||"季節の便り";
  return ({notice:"お願いの控え",reply:"届いた報告にお返事",thanks:l.degree?"小さなお礼":"報告のお礼",
    introduce:"紹介したい人",study:"とっておきのお願い",invitation:"最後のお願い"})[l.kind]||"便り";
}

// 生き物の名前は、現在の表示設定と依頼の進行を照合してから呼び出し側が渡す。
export function message(l,{species,focus,where,subject,relation,gift,available}={}){
  const title=noteTitle(l);
  const address=where?`${where}で`:"";
  const bio=profiles[l.who];
  if(l.kind==="notice")return [title,
    species?`${species}を探すお願い、受け取ってくれてありがとう。`:"探してほしい一枚があります。手がかりはクエストの欄に挟んでおきました。",
    available?"見つけたら報告を待っています。写真を開くだけでは、野帳にまだ残りません。":"このお願いは今は進めていません。"];
  if(l.kind==="introduce")return [title,
    `${subject||"私の知り合い"}は、${focus||"学内の生き物"}にくわしいんです。少し立ち話をしてみませんか。`,
    available?`いまは${address}会えそうです。`:"会えるときの手がかりを同封します。"];
  if(l.kind==="study")return [title,
    l.degree===4?"今度は、あなたのほうから探したい生き物を教えて。一緒に選べる名前を並べておくね。":
      "次は、場所や季節にも注目してみませんか。今日の写真から、ひと味違うお願いを選んでみました。",
    available?"封筒からお願いを選んで、今いる場所で引き受けられます。":"次のお願いを受けられるときに、もう一度開いてね。"];
  if(l.kind==="invitation")return [title,"野帳の最初の一枚を、もう一度いっしょに見たいな。白樺並木で待ってるね。"];
  if(l.kind==="season")return [title,seasonalNotes[l.season]?.[1]||"次の季節も、また一緒に歩いてください。",bio?.talk||""];
  const response=l.kind==="reply"?"報告の手紙、受け取りました。":"報告をありがとう。";
  return [title,response+(species?`${species}の名前を、あなたの野帳に残せましたね。`:"また一枚、野帳の記録が増えましたね。"),
    gift?`${relation?"二人が「"+relation+"」になった":"親しくなった"}記念に「${gift}」を贈ります。`:bio?.[l.degree>=2?"close":"talk"]||""];
}
