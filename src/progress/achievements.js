import {districts} from "../map/districts.js";
import {volumes,seasons} from "./field-index.js";
import {fieldTarget,fields} from "./honours.js";

// 配列の位置や本文を変えても記念日を引き継げるよう、達成の識別には条件を使う。
export const shelves={
  book:["野帳","book"],kind:["分類","leaf"],calendar:["季節","clock"],place:["探索","map"],
  friend:["交流","smile"],task:["依頼","quest"],learn:["クイズ","search"],style:["着替え・装丁","hanger"],
  walk:["相棒と散歩","paw"],team:["協力・ビンゴ","online"],game:["対戦","play"],secret:["ひみつ","star"],
};
export const kindTitles={
  Aves:["双眼鏡の一年生","小鳥の友","風を読む人","翼の案内人","空の博物誌"],
  Mammalia:["けものの気配","足跡の友","しっぽの見分け役","木登りの目撃者","けもの道の案内人"],
  Herps:["小さな水音","水辺の友","鱗と水かき","草むらの観察者","水陸の案内人"],
  Insecta:["六本脚の隣人","虫めがねの友","翅の目利き","草原の採集家","六本脚の博物誌"],
  Arachnida:["細い糸","網の友","八本脚の目利き","朝露の編み手","糸の案内人"],
  Plantae:["ひとひらの緑","若葉の友","花と実の目利き","木立の案内人","緑の博物誌"],
  Fungi:["雨上がりの散歩","きのこの友","かさの見分け役","朽ち木の観察者","菌類の案内人"],
  Other:["新しい視点","小さな命の友","自然の目利き","多様性の案内人","知られざる隣人"],
};
const monthTitles=["雪の足跡","凍る朝","雪解けの風","新しい道","若葉の季節","草いきれ","夏の木陰","夕涼み","実りの畑","色づく葉","冬支度","雪のしおり"];
const areaTitles=["白い幹の並木道","木漏れ日の礼拝堂","講義の合間に","水面のさざなみ","森の奥行き","正門の向こう","温室のそばで","土の匂い","牧草の風","広い空の下","東の木立"];
const size=o=>Object.keys(o||{}).length;
export function achievements(metrics){
  const {leaves,atlas,data,c,count,full,reports=0,people=[],met=0,quiz=0,days=0,bingo=0}=metrics;
  const rows=[];
  function one(group,id,title,what,value,target=1,unit="回",had=false) {
    const done=value>=target||had||Object.hasOwn(data.earned,id);
    rows.push({id,group,title,what,value,target,unit,done});
  }
  function many(group,id,what,value,unit,steps,titles,limit=Infinity){
    steps.forEach((n,i)=>{
      if(n<=limit||data.earned[id+"."+n]!=null)one(group,id+"."+n,titles[i],what,value,n,unit);
    });
  }
  many("book","species","野帳に登録",count,"種",[1,5,10,15,30,50,75,100,150,200,300,400,500,600,700],
    ["最初の一枚","五つの発見","野帳を開く人","小さな探検家","記録の積み重ね","自然の聞き手","写真の目利き","百の出会い","一冊の編集者",
     "二百の発見","キャンパスの古株","知らない道へ","五百の名前","大地の記録係","七百の出会い"],c.species.total);
  one("book","all.species","一冊の野帳から","すべての種を登録",c.species.got,c.species.total||1,"種",full);
  many("book","record","異なる観察記録を収集",c.records.got,"件",[2,10,25,50,100,200,300,500,750,1000],
    ["ページの続き","写真の読み手","記録の番人","標本棚の夢","百枚の窓","時間の収集家","フィルムの束","五百の瞬間","小さな文庫","千の景色"],c.records.total);
  one("book","all.records","キャンパスの記憶","すべての観察記録を収集",c.records.got,c.records.total||1,"件",!!leaves.data.milestones.records);
  many("book","complete","一種の記録をすべて集める",size(leaves.data.completed),"種",[1,5,25,100,300,500],
    ["金の一枚","五つの金印","収集の手引き","金縁のアルバム","記録の司書","アーカイブの守り手"],c.species.total);
  many("book","memo","種のページにメモを書く",size(leaves.data.memo),"種",[1,5,20],["白紙への一筆","鉛筆の友","野帳の書き手"]);
  many("book","favourite","お気に入りにする",size(leaves.data.favorites),"種",[1,10],["気になるあの子","見返したい景色"]);
  for(const [k,label] of Object.entries(volumes)){
    const {total=0,got=0}=c.volume[k]||{};
    fields.forEach(([pct],i)=>{
      if(total||data.levels[k]>i) one("kind","kind."+k+"."+pct,kindTitles[k][i],label+"の巻を"+pct+"％埋める",
        got,fieldTarget(total,i)||1,"種",data.levels[k]>i);
    });
  }
  many("kind","variety","違う分類の巻を開く",Object.values(c.volume).filter(x=>x.got).length,"巻",[2,4,6,8],
    ["となりの巻","広い目","多様な隣人","八巻の読み手"],size(c.volume));
  many("kind","birds","鳥の巻を埋める",c.volume.Aves?.got||0,"種",[20],["鳥見の達人"],c.volume.Aves?.total||0);
  many("kind","insects","昆虫の巻を埋める",c.volume.Insecta?.got||0,"種",[50],["虫の調査員"],c.volume.Insecta?.total||0);
  monthTitles.forEach((title,i)=>{
    if(c.month[i+1]?.total||data.earned["month."+(i+1)]!=null)
      one("calendar","month."+(i+1),title,(i+1)+"月の観察記録を収集",c.month[i+1]?.got||0,1,"件");
  });
  seasons.forEach((s,i)=>{
    const b=c.season[i];
    if(!b)return;
    many("calendar","season."+i,s+"の観察記録を収集",b.got,"件",[5,25,50],[s+"を探す人",s+"の調査員",s+"の案内人"],b.total);
    one("calendar","season."+i+".all",s+"の語り部",s+"の観察記録をすべて収集",b.got,b.total,"件",!!leaves.data.milestones["season."+i]);
  });
  one("calendar","every.month","巡る一年","すべての月の記録を集める",Object.values(c.month).filter(x=>x.got).length,12,"か月");
  districts.forEach((d,i)=>one("place","visit."+d.id,areaTitles[i],d.name+"を歩く",Number(!!atlas.data.visits[d.id])));
  many("place","area","エリアの記録をすべて集める",size(atlas.data.completed),"か所",[1,3,6,11],
    ["土地の記憶","地図の余白","足どりの地図","キャンパス一周"]);
  many("place","days","散歩した日",days,"日",[3,10,30,100],["散歩日和","ゆっくり一歩","通い慣れた道","百日の散歩"]);
  many("friend","met","出会った人",met,"人",[1,5,15,30],["初めまして","小さな輪","並木の顔なじみ","学内の人気者"]);
  many("friend","close","同じ人に報告",Math.max(0,...people),"回",[3,6,10,25],["放課後の友達","顔を見せに","話の続き","いつもの待ち合わせ"]);
  many("friend","together","3回以上報告した人",people.filter(n=>n>=3).length,"人",[3,10,20],["三人の友だち","並木の仲間","つながる縁"]);
  many("task","job","依頼を報告",reports,"件",[1,5,15,30,60,100,200],["約束の一枚","声かけ上手","頼られる人","写真を届ける人","野帳の届け人","百の約束","自然の橋渡し"]);
  many("task","hard","難しい依頼を報告",size(leaves.data.challenges),"件",[1,5,15],["ひとりで発見","自分の足で","難問の探究者"]);
  many("task","special","特別なお願いを報告",size(data.special),"件",[1,3,8],["先輩のひとこと","一緒に考える人","かけがえのない相棒"]);
  many("learn","practice","野帳で名前を思い出した写真",size(leaves.data.learned),"枚",[1,5,15,50,100],
    ["思い出した！","写真の顔なじみ","名前を呼ぶ人","記憶のひきだし","名札いらず"]);
  many("learn","quiz","クイズで正解",quiz,"問",[1,10,30,100],["ひらめき","物知り","学びの友","クイズ博士"]);
  const did=(group,id,what,thresholds,titles,n=0)=>many(group,id,what,Math.max(n,data.stats[id]||0),"回",thresholds,titles);
  did("style","binding","野帳の装丁を変える",[1,3],["好みの一冊","手づくり製本家"]);
  did("style","outfit","着替えて散歩に出る",[1,5,15],["おめかし","お気に入りの一着","野外のおしゃれ屋"]);
  many("style","buy","調査ポイントで交換",size(data.purchases),"点の品",[1,5,10,25],["初めての交換","小物選び","散歩の仕立屋","季節の衣替え"]);
  did("walk","buddy","相棒と出発",[1,5,20],["となりを歩く","ふたりの散歩","相棒とどこまでも"]);
  did("walk","camera","記念写真を撮る",[1,5,20],["一枚の思い出","思い出のアルバム","光を集める人"]);
  did("walk","lens","双眼鏡をのぞく",[1,10],["小さな窓","遠くを見る目"]);
  did("walk","route","道案内で目的地に着く",[1,5],["はじめの道","道案内の友"]);
  did("team","coop","仲間と生き物の発見を伝え合う",[1,5],["同じ空の下","散歩の仲間"]);
  did("team","bingo","ビンゴで一列そろえる",[1,3,10],["ならんだ三枚","写真を並べる人","ビンゴ名人"],bingo);
  did("team","teamBingo","仲間とビンゴで一列そろえる",[1],["気持ちを合わせて"]);
  did("game","tag","生物収集鬼ごっこを最後まで遊ぶ",[1,5,20],["全力の一歩","駆ける風","並木の疾風"]);
  did("game","hunt","生き物争奪戦を最後まで遊ぶ",[1,5,20],["最初の組","三枚の達人","出会いを集める人"]);
  one("secret","same","時を越えて","一種の記録を四季とも収集",Number(leaves.index.names.some(name=>
    (leaves.index.byName.get(name)?.length||0)>=4&&leaves.summary(name).season.every(s=>s.got))));
  one("secret","winter","白い季節を結ぶ","1月と2月の記録を集める",Number(!!(c.month[1]?.got&&c.month[2]?.got)));
  one("secret","pocket","七つ道具","お気に入りを7種選ぶ",size(leaves.data.favorites),7,"種");
  return rows;
}
