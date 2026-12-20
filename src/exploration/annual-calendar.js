// 月は大学で探してみる期間。開花や渡来を観察済みとは扱わない。
// 「紹介する月」と「初めて会った日を集計する月」を別にする。冬鳥は年をまたぐ。
import {birdGroup} from "./field-notes.js";
import {photoLicense,validDay,weekStart} from "./records.js";

const bird=(name,id,show,period,tip)=>({name,id,show,period,tip,group:"鳥",theme:birdGroup(name)});
const plant=(name,id,theme,show,tip)=>({name,id,theme,show,tip,group:"植物",period:[1,12]});
const other=(name,id,theme,show,tip)=>({name,id,theme,show,tip,group:"その他",period:[1,12]});
export const annualCalendar=[
  bird("クロツグミ",12726,[4,6],[3,10],"木立の下を歩くときは、何歩ごとに立ち止まる？"),
  bird("アオジ",1720554,[4,6],[3,11],"低い茂みのそばで、声がする高さを確かめよう。"),
  bird("キビタキ",13128,[5,7],[3,10],"木のどの高さから声が聞こえる？"),
  bird("センダイムシクイ",117017,[4,6],[3,10],"枝の先で、葉から葉へ動く姿を探そう。"),
  bird("ツグミ",145087,[10,3],[9,5],"芝生で立ち止まったとき、どんな姿勢になる？"),
  bird("ベニヒワ",145300,[11,3],[9,5],"木のてっぺんで動く小さな群れを探そう。"),
  bird("アトリ",10069,[10,4],[9,5],"木の枝にとまるのは一羽だけ？　周りも見てみよう。"),
  bird("ハチジョウツグミ",203818,[11,1],[9,5],"遠くから、胸の模様が何色に見えるか確かめよう。"),
  {...bird("オオワシ",5304,[11,3],[9,5],"見晴らしのいい道で、空を横切る翼の形を見てみよう。"),broad:true},
  bird("コハクチョウ",6917,[3,4],[2,5],"通り過ぎる群れはどちらの空へ向かう？"),
  bird("コハクチョウ",6917,[10,11],[9,12],"上空を通るときの群れの形に注目しよう。"),
  plant("コブシ",143787,"開花",[4,5],"枝先のつぼみは、もう白く見える？"),
  plant("ナナカマド",363884,"芽吹き",[4,5],"芽の先に小さな葉が見えてきた？"),
  plant("シラカンバ",159230,"芽吹き",[4,5],"並木の木々を見上げて、葉の開き具合を比べよう。"),
  plant("ナナカマド",363884,"開花",[6,7],"枝の先に、小さな白い花が集まっている？"),
  plant("ナナカマド",363884,"結実",[8,2],"枝先に実は残っている？　見つけたら色に注目しよう。"),
  other("クジャクチョウ",460206,"昆虫の出現",[4,5],"日当たりのいい道で、翅を広げて休む姿を探そう。"),
  other("クジャクチョウ",460206,"昆虫の出現",[7,8],"止まったときに翅の表と裏を見比べてみよう。"),
  other("エゾハルゼミ",740644,"昆虫の出現",[5,6],"木陰で足を止めて、セミの声がするか聞いてみよう。"),
  other("アキアカネ",428674,"昆虫の出現",[8,10],"近くの草に止まったら、翅の先まで見てみよう。"),
  {...other("エゾアカガエル",25520,"両生類の繁殖期",[4,5],"水辺には近づかず、道からカエルの声に耳をすまそう。"),broad:true},
  other("イボテングタケ",1105927,"キノコの発生",[8,10],"手を触れず、道から傘の表面の模様を見てみよう。"),
];

// 運営の指定は日本時間の月曜日をキーに、上の和名を最大3件。指定した週だけ優先する。
export const weeklySelections={};
const protectedNames=new Set(annualCalendar.filter(s=>s.broad).map(s=>s.name));
export const discreet=name=>protectedNames.has(name);
const within=(month,[a,b])=>a<=b?month>=a&&month<=b:month>=a||month<=b;
const monthText=m=>String(m).padStart(2,"0");
export function observationPeriod(subject,day) {
  const [start,end]=subject.period,month=+day.slice(5,7);
  if(!within(month,subject.period))return null;
  const year=+day.slice(0,4)-(start>end&&month<=end?1:0);
  const last=year+(start>end?1:0);
  return {from:year+"-"+monthText(start)+"-01",until:new Date(Date.UTC(last,end,0)).toISOString().slice(0,10)};
}
export function annualPicks(index,visible,now=Date.now(),selections=weeklySelections) {
  const from=weekStart(now),month=+from.slice(5,7);
  if(!from)return [];
  // 新しく登録した写真やプレイヤーの達成状況で、週の途中に入れ替えない。
  const at=Date.parse(from+"T00:00:00Z");
  const chosen=[],seen=new Set();
  const byName=new Map();
  for(const subject of annualCalendar){
    const {name,id}=subject;
    if(!within(month,subject.show))continue;
    // 同じ月を優先し、遠い季節の写真を今の姿だと思わせない。
    let photo,best=13;
    for(const o of index.byName.get(name)||[]){
      if(o.taxonId!==id||!visible(o)||!photoLicense(o)||!validDay(o.date,at)||(o.added&&!validDay(o.added,at)))continue;
      const gap=Math.abs(+o.date.slice(5,7)-month);
      const distance=Math.min(gap,12-gap);
      if(distance<best){photo=o;best=distance;}
    }
    if(photo)byName.set(name,{subject,o:photo});
  }
  const add=p=>{
    if(!p||seen.has(p.o.name)||chosen.length>=3)return;
    seen.add(p.o.name);chosen.push(p);
  };
  const manual=selections?.[from];
  if(Array.isArray(manual))for(const name of manual)add(byName.get(name));
  const pool=[...byName.values()];
  const pick=group=>{
    const eligible=pool.filter(p=>!seen.has(p.o.name)&&(!group||p.subject.group===group));
    if(eligible.length)add(eligible[Math.floor(at/604800000)%eligible.length]);
  };
  for(const group of ["鳥","植物","その他"])if(!chosen.some(p=>p.subject.group===group))pick(group);
  while(chosen.length<3&&chosen.length<pool.length)pick();
  return chosen;
}

// 収録した公開記録の中で、対象期間の最初の観察日を求める。本人のメモや投稿順は使わない。
export function seasonStart(rows,subject,day){
  const period=observationPeriod(subject,day);
  if(!period)return;
  let first;
  for(const o of rows){
    if(o.taxonId!==subject.id||o.name!==subject.name||o.date<period.from||o.date>period.until||o.date>day)continue;
    if(!first||o.date<first)first=o.date;
  }
  if(first)return {...period,first};
}
