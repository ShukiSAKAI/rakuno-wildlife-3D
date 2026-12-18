// 先輩と歩く八章。同じ章の「一緒に」は上から順に進み、寄り道はどこからでも選べる。
// 登録を条件にした項目は、実際に報告した野帳だけを見る。見た場所の課題は別に判定する。
import { REQUESTS as originals, requestText, isDone } from "./shiori-requests.js";
import { seasonIndex, volumes } from "../progress/field-index.js";
import { monthOf } from "../exploration/records.js";

export const chapters=[
  ["はじめての散歩",0,"birch","空きコマに一緒に出かけよう。まずは名札を一つ、見つけに行こうか。"],
  ["キャンパスを知ろう",1,"pond","講義の行き帰りに、どこを通る？　いつもの道から少し遠回りしてみよう。"],
  ["生き物の名前を覚えよう",3,"hall","名前を全部覚えるのは大変だよね。私も、似ている子を並べて覚えたよ。"],
  ["季節を追いかけよう",5,"green","野帳の観察日をたどると、違う季節の同じ道を歩けるよ。"],
  ["仲間と生き物さがし",10,"student","私の知り合いにも、あなたの野帳のことを話してみたいな。"],
  ["自分だけの調査をしよう",15,"east","こんどはあなたの気になることを、私に教えてほしいの。"],
  ["キャンパスの調査員",30,"north","ちょっと手を貸してくれる？　離れた場所の記録を並べてみたいんだ。"],
  ["一冊の野帳ができるまで",50,"gate","あの日渡した野帳、厚くなったね。今度はあなたに案内してもらおうかな。"],
].map(([title,min,land,hello],i)=>({n:i+1,title,min,land,hello}));

const positive=table=>Object.values(table).filter(r=>r.got>0).length;
const most=m=>Math.max(0,...[...m.values()].map(s=>s.size));
function add(map,k,v){
  if(k==null||v==null||k===""||v==="")return;
  if(!map.has(k))map.set(k,new Set());
  map.get(k).add(v);
}
// 新しく写真を登録した時だけ作り直す。写真、メモや題名そのものはお願いの記録に写さない。
export function fieldFacts(leaves,atlas){
  const count=leaves.counts(),d=leaves.data;
  const seasons=new Map(),years=new Map(),months=new Map(),zones=new Map(),groups=new Map();
  const families=new Map(),genera=new Map(),orders=new Map(),together=new Map(),names=new Map();
  const pictures=new Set();
  let extra=0;
  for(const key of Object.keys(d.photos)){
    const id=Number(key),o=leaves.index.byId.get(id);
    if(!o||!leaves.available(o))continue;
    pictures.add(id);
    const {family,order,genus,group,zone}=atlas.details.get(id)||{};
    const month=monthOf(o),season=seasonIndex(month);
    if(month>0){
      add(seasons,o.name,season);
      add(months,o.name,month);
      add(years,o.name,o.date.slice(0,4));
    }
    if(zone){
      add(zones,zone,o.name);
      add(together,o.name,zone);
      add(groups,zone,group);
    }
    add(families,family,o.name);
    add(genera,genus,o.name);
    add(orders,order,o.name);
    if(names.has(o.name))extra++;
    add(names,o.name,o.id);
  }
  const albums=Object.values(d.albums).map(a=>a.pages.filter(p=>
    pictures.has(p.id)&&d.photos[p.id]?.media===p.media));
  const occupied=table=>Object.keys(table).filter(k=>leaves.registered(k)).length;
  return {
    count,albums:albums.filter(p=>p.length).length,longest:Math.max(0,...albums.map(p=>p.length)),
    showable:albums.reduce((n,rows)=>n+rows.filter(p=>p.show).length,0),
    favourite:occupied(d.favorites),memo:occupied(d.memo),covers:occupied(d.cover),
    review:Object.keys(d.learned).filter(k=>d.learned[k]>0&&pictures.has(+k)).length,
    months:positive(count.month),seasons:positive(count.season),years:positive(count.year),
    volumes:positive(count.volume),complete:count.complete.got,extra,
    areas:zones.size,zone:key=>zones.get(key)?.size||0,mixed:most(groups),
    sameSpecies:most(names),seasonSpan:most(seasons),monthSpan:most(months),yearSpan:most(years),samePlaces:most(together),
    sameFamily:most(families),sameGenus:most(genera),orders:orders.size,
    pairs:[...names.values()].filter(s=>s.size>1).length,
    covered:[...zones.values()].filter(s=>s.size>=3).length,
  };
}

export const shortcuts={
  zukan:["photo","写真図鑑"],albums:["photo","アルバム"],tally:["chart","集めた記録"],stamp:["here","スタンプ"],
  people:["person","出会った人"],review:["search","写真で練習"],rank:["medal","ランク"],
  season:["leaf","季節の野帳"],study:["telescope","見比べる"],map:["map","地図"],mail:["book","手紙"],
};
const facts=k=>ctx=>ctx.facts[k];
const area=k=>ctx=>ctx.facts.zone(k);
const volume=k=>ctx=>ctx.facts.count.volume[k]?.got||0;
const season=k=>ctx=>ctx.facts.count.season[k]?.got||0;
const registered=ctx=>ctx.bookCount;
const number=(goal,unit,get)=>({goal,unit,get});
const stamp=ctx=>ctx.stamps;
const since=["see1","pond","central","swf","forest"];
const fromBefore = (id,title,link,rule,extra={})=>{
  const old=originals.findIndex(r=>r.id===id),r=originals[old];
  const fresh=since.includes(id)||id==="quest1";
  return {id,title,link,rule,old,fresh,...extra,reward:r.reward,thanks:r.thanks,
    ask:st=>requestText(old,st),
    measure:(ctx,st)=>({goal:1,value:!st&&fresh?0:+isDone(old,st||{},ctx),unit:""}),
  };
};
const ask=(id,title,link,rule,answer,thanks,target,extra={})=>({
  id,title,link,rule,ask:()=>answer,thanks,
  measure:ctx=>({goal:target.goal,unit:target.unit,value:target.get(ctx)||0}),...extra,
});
const test=(goal,metric,unit="種")=>number(goal,unit,facts(metric));
const one=number(1,"種",registered);
const friend=n=>number(n,"人",ctx=>ctx.friends.filter(f=>f.count>0).length);
const places=(n,key)=>number(n,"種",area(key));
const highlight=(id,title,zone,rule,request,thanks,n=1)=>ask(id,title,"map",rule,request,thanks,places(n,zone),{zone});
const part=(id,title,key,n,request,thanks)=>ask(id,title,"zukan",
  volumes[key]+"の巻に"+n+"種登録",
  request,thanks,number(n,"種",volume(key)));

const first=[
  fromBefore("see1","手渡した野帳","map","近くの名札から、写真を開く"),
  fromBefore("quest1","はじめてのお手伝い","people","引き受けた後、誰かに1件報告"),
  ask("third","三つ目の名前","zukan","野帳に3種登録","名前を覚えた子を三つ、私にも教えてくれる？　頼まれたら、写真を見つけて報告に戻ってきてね。",
    "三つ目の名前、ちゃんと書いてあるね。初めて聞く名前は、声に出すと覚えやすいよ。",number(3,"種",registered),{points:20}),
  ask("field","表紙をめくると","zukan","野帳に1種登録","名札で出会った子を、野帳の一枚目に残そう。頼んでくれた人に報告してね。",
    "うん、これがあなたの野帳の始まりだね。どこで見つけたか、覚えてる？",one),
  fromBefore("friend1","次も会えそうな人","people","頼まれた相手と顔見知りになる"),
  ask("mark","名前にしるしを","zukan","1種をお気に入りにする","もう一度会いたい子はいる？　その子のページでお気に入りにしておこう。",
    "見返したくなったら、写真図鑑をお気に入りで絞ってみてね。",test(1,"favourite")),
  ask("pencil","写真の横にひとこと","zukan","1種のページにメモを残す","最初に目がいったのはどこ？　色でも形でも、一言でいいよ。私には読めない、あなただけのメモだよ。",
    "書きとめておくと、今度見たときに、自分の見方が変わったか分かるよ。",test(1,"memo")),
  ask("firstStamp","並木のスタンプ","stamp","学内でスタンプを一つ集める","スタンプ帳を開いてみて。白樺並木の前に立ったら、どんな印がつくかな。ほかの場所の印でもいいよ。",
    "その印を見て、そこから見えた景色を思い出せるかな。",number(1,"個",stamp)),
  ask("another","同じ名前の別の一枚","zukan","同じ種の写真を2件集める","同じ名前の名札でも、撮った日や場所が違うかも。登録した子の別の写真を近くで開いてみて。",
    "二枚、並んだね。どちらで先に名前を覚えた？",test(2,"sameSpecies","件")),
  ask("two","巻をまたいで","tally","2つの巻に登録","私は鳥を探していて、足もとの草に目が止まることもあるよ。二つの巻を開いてみよう。",
    "次の空きコマ、どの巻を持って歩きたい？",test(2,"volumes","巻")),
];

const campus=[
  ask("twoViews","道の両側","map","2エリアで写真を集める","野帳に残った写真はどのあたりのものかな。違うエリアの記録を二つ、地図でたどってみよう。",
    "よく通る場所にも、こんなに違う景色があるんだね。",test(2,"areas","か所")),
  fromBefore("pond","水面と足もと","map","成池の周りで名札を見る",{zone:"pond",points:20}),
  fromBefore("central","講義の前の鳥さがし","map","中央館の近くで鳥の名札を見る",{zone:"hall",points:30}),
  highlight("trees","並木の足もと","birch","白樺並木で1種を登録","最初に会った並木で、私たちは何を見たかな。白樺並木の写真を一枚、野帳に残そう。",
    "講義に遅れそうな日でも、あの並木の色はつい見ちゃうんだ。"),
  fromBefore("forest","木陰を一歩ずつ","map","森の散策路で植物か菌類の名札を見る",{zone:"green"}),
  fromBefore("swf","南西の圃場へ","map","南西の圃場で名札を見る",{zone:"southwest"}),
  highlight("entrance","正門からの一枚","gate","正門側で1種を登録","正門から大学に入る人に、何を見せたい？　道ばたの草地も探してみよう。",
    "今度は正門から歩いて、その写真と同じ眺めを探してみようかな。"),
  highlight("summerClass","講堂までの道","student","学生サービスセンター周辺で2種を登録","手続きをしに行く途中で見つけたら、ちょっと得した気分になりそうな二枚を見せて。",
    "二枚ともこの近くだったんだ。雨上がりは同じ道でもどんなふうに見えるかな。",2),
  highlight("pasture","牛舎の向こうに","farm","実習農場周辺で1種を登録","実習農場の周りも見てみて。実際に探すときは牧場の中には入らず、道から眺めようね。",
    "遠くまで行ってくれたんだね。道からなら、どこに目印を探そうかな。"),
  highlight("east","東の木立","east","東の並木と草地で1種を登録","大学の東のほうで、並木と草地の境目に注目してみて。写真の後ろには何が写ってる？",
    "生き物の後ろまで見ると、どこで探せばいいか思い出しやすいね。"),
];
const names=[
  part("greenPages","葉の形から","Plantae",3,"この大学で見つかった植物を三つ、野帳に残そう。葉の先だけ見たら、どう見分ける？",
    "次の空きコマ、足もとから探してみたくなったよ。"),
  part("birdPages","くちばしを見る","Aves",2,"離れた場所から鳥を見つけたとき、どこを見ようか。まずは二種類。くちばしの写り方を比べてみて。",
    "同じ向きで写っている写真があったら、輪郭も見比べやすいね。"),
  ask("reviewOne","名札を隠して","review","写真で練習して1件正解","名前を伏せて、一枚だけ思い出してみよう。時間制限はないよ。",
    "思い出したとき、名前と一緒に場所も浮かんだ？　今度は私にも問題を出してね。",test(1,"review","件"),{points:20}),
  part("six","翅をたたんだら","Insecta",3,"昆虫の巻に三種類。翅が見える写真と、よく見えない写真では、どこを手がかりにできるかな。",
    "小さな脚や触角も、写真ならあとから拡大できるね。"),
  part("tracks","けものの気配","Mammalia",1,"哺乳類の巻はもう開いてみた？　体のどこが写真に残っているか、よく見てみよう。",
    "写真の中から、見えているところを一つずつ拾うのは大切だね。"),
  part("line","細い糸をたどって","Arachnida",1,"小さく写った子を探してみよう。クモの仲間の巻に、一つ名前を書けそうかな。",
    "こんなところにいたんだね。見つけた人は、何を目印にしたのかな。"),
  part("wet","地面の近くから","Herps",1,"爬虫類・両生類の巻を開こう。写真を見て、地面との色の違いが分かるかな。",
    "写真のどこにいるか、私も探してみるね。"),
  part("shade","小さな傘かな","Fungi",1,"手に取らずに見比べたいものもあるよね。菌類の巻に一枚、形が分かる写真を探してみよう。",
    "ありがとう。かさがあるか、どんな向きで生えているか、もう一度よく見たいな。"),
  ask("siblings","同じ科の二つ","zukan","同じ科の2種を登録","和名が似ていなくても、同じ科の仲間かもしれないよ。写真図鑑の分類で、科の名前を見てみよう。",
    "二つの名前を声に出してみて。これからは隣のページの子も思い出せそうだね。",test(2,"sameFamily")),
  fromBefore("silver","銀色のしるし","rank","分野のバッジを一つ、シルバー以上に"),
];
const quarter=(id,name,i,text,thanks)=>ask(id,name,"season",["春（3～5月）","夏（6～8月）","秋（9～11月）","冬（12～2月）"][i]+"の記録を2件集める",
  text,thanks,number(2,"件",season(i)));
const calendar=[
  ask("dates","日付の違うページ","season","2か月分の観察記録を集める","ゲームで見つけた日も大切。でも今日は写真が撮られた月を読んでみよう。違う月の写真を二枚、お願い。",
    "日付を頼りに歩くと、次に見に行きたい月ができるね。",test(2,"months","か月")),
  ask("turn","同じ名の、別の季節","zukan","同じ種を2つの季節で集める","同じ種でも、季節が違うとどう写るかな。シラカンバなら5月と12月が手がかり。別の生き物でもいいよ。",
    "季節が離れた二枚だね。写真を見たとき、先に気づいたのは姿の違い？　周りの色？",test(2,"seasonSpan","季節"),{points:30}),
  ask("four","小さな一年","season","春夏秋冬、各1件以上集める","並木で一年を過ごしたら、どんな色を思い出すかな。四つの季節の写真をそろえてみよう。",
    "野帳に一年が収まったね。まだ空いている月はあるかな。",test(4,"seasons","季節"),{points:40}),
  quarter("springWalk","新学期の道",0,"入学したころの景色、覚えてる？　3月から5月に記録された二枚を見てみたいんだ。",
    "春だけでもずいぶん景色が変わりそうだね。観察した日付を見て、どちらが先だった？"),
  quarter("summerWalk","夏休みのキャンパス",1,"6月から8月、大学に来ない日もある季節だね。その間のキャンパスの写真を二枚、探してみて。",
    "休みの間も誰かが歩いて見つけてくれたんだね。"),
  quarter("fallWalk","実習の帰り道",2,"後期の実習で外に出るときのために、9月から11月に撮られた写真を二枚、お願い。",
    "ありがとう。写真の背景と一緒に覚えておきたいな。"),
  quarter("winterWalk","白い道の先",3,"12月から2月、雪があってもなくても、二枚の写真から冬らしいところを探してみよう。",
    "暖かい部屋で冬の野帳をめくるのも、私は好きだな。"),
  ask("oldAlbum","先輩たちの季節","season","違う年の写真を集める","私たちが並木で会う前のことも、記録に残っているよ。違う年の写真を並べてみよう。",
    "記録を残してくれた人がいるから、前の景色と今を比べられるね。",test(2,"years","年")),
  ask("longWalk","離れた月にまた","zukan","同じ種を違う3か月で集める","何度も名前の出てくる子、いない？　同じ種を三つの月で探してみよう。年が違ってもいいよ。",
    "記録のない月も、いなかったとまでは言えないよね。私ならそこが気になるな。",test(3,"monthSpan","か月")),
  ask("twoYears","年を越して","zukan","同じ種を違う年で集める","来年の人にも見てほしい一枚を、今より前の記録と見比べてみよう。同じ種で、年の違う写真をお願い。",
    "同じ子にまた会えるとは限らないけど、探すときの目印が増えたね。",test(2,"yearSpan","年")),
];

const partners=[
  ask("introduce","ふたりに聞いてみる","people","2人の頼みごとをかなえる","私も入学したばかりのころは、知っている人が少なくてね。二人に、見つけた写真を届けてみない？",
    "これで二人、次に会ったら何を探しているか聞けるね。",friend(2)),
  fromBefore("poster","とっておきの一枚","albums","1枚に「見せる」を付けるか、ポスターを1枚貼る"),
  ask("pairWalk","ふたりで見つけるもの","albums","共同探索を1回、または同じ種を違うエリアで登録","友達と一緒に調査してみない？　ひとりなら別の場所で同じ種をもう一度探して、私と見比べよう。",
    "すぐ近くを見た人と、遠くから見た人。二つの視点があると、同じ名前でも話が広がるね。",
    number(1,"組",ctx=>+(!!ctx.stats.coop || ctx.facts.samePlaces>=2)),{points:40}),
  fromBefore("friend2","今度は手紙で","people","頼まれた相手となかよしになる"),
  ask("aLetter","差出人の名前","mail","誰かの手紙を読む","誰が手紙をくれたのかな？　まだ届いていなければ、誰かの頼みごとを一つかなえてみよう。",
    "手紙の返事を考えながら歩くと、あの人に見せたいものが増えるね。",number(1,"通",ctx=>ctx.letters)),
];

const propose=(question,left,right)=>({question,options:[left,right]});
const explore=[
  ask("personal","自分だけの見開き","albums","3件以上の写真で一冊作る","気になる写真を三枚選んで、一冊にまとめてみない？　同じ色、同じ道、どんなつながりでもいいよ。",
    "私の野帳と同じ写真があっても、選んだ順番はきっと違うね。",test(3,"longest","枚")),
  ask("aTip","どこを探す？","map","3エリアで写真を集める","今度、初めて来る人にキャンパスを案内するの。三か所の写真を手がかりに、あなたならどうするか聞かせて。",
    "あなたの探し方、私も試してみるね。",test(3,"areas","か所"),{points:40,
      talk:propose("一緒に歩くとき、何から始める？",
        ["一か所で立ち止まる","じゃあ、まず一人一つずつ、目にとまったものを指さしてみようかな。"],
        ["景色の変わり目を歩く","日なたから木陰に入る道がいいかも。振り返って、歩いてきた側も見よう。"])}),
  fromBefore("done10","十回分のお礼","people","頼みごとを10件報告",{points:40}),
  ask("type","この一枚で覚える","zukan","種のページの表紙写真を選ぶ","名前を思い出すとき、どんな姿が浮かぶ？　その一枚を種のページの表紙にしよう。",
    "自分で選ぶと、次に野帳をめくるのが楽しみになるね。",test(1,"covers")),
  ask("pairPages","行ったり来たり","zukan","2種でそれぞれ2件以上の写真を集める","同じ名前の写真を二枚見つけたら、ほかの種でも試してみて。写真ごとに、いちばんよく見えるところは同じかな。",
    "今度は、二枚で共通して見えるところも探したくなるね。",test(2,"pairs")),
  ask("genus","同じ属を探して","zukan","同じ属の2種を登録","写真の下の分類で、属の名前を確かめてみて。同じ属に入っている仲間を二つ、探せるかな。",
    "名前を聞くだけで、見比べたい二枚が浮かぶようになったね。",test(2,"sameGenus")),
  ask("closeNotes","見方の変化","zukan","3種のページに自分用のメモを残す","一行目には色、二行目には形、というふうに、自分の目印を残してみて。三種類あると後で読み返せるよ。",
    "内緒のメモはそのままでいいよ。前とは違う見方に気づいたら、いつか教えて。",test(3,"memo")),
  ask("manyMonths","半年ぶんの色","season","6か月分の観察記録を集める","月ごとに写真を一枚ずつ選ぶなら、どんな色が続くかな。月は飛び飛びでも大丈夫だよ。",
    "六つの月がそろったね。どの月の色をもっと増やしてみたい？",test(6,"months","か月")),
  ask("trial","自分に出す問題","review","違う5件の写真で正解","名前を伏せて五枚、思い出せるかな。苦手な一枚はまた見直せばいいよ。",
    "名前が出てくると、写真がぐっと身近になるね。",test(5,"review","件")),
  ask("oneSpot","短い道の図鑑","map","1つのエリアで3つの巻の写真を集める","一か所で、足もと、目の高さ、頭の上と見渡してみない？　三つの巻に載る写真を集めよう。",
    "こんなにいろいろな仲間の記録が、同じあたりにあるんだね。",test(3,"mixed","巻")),
];

const researcher=[
  ask("beyond","歩いた道をたどって","map","6エリアで写真を集める","私の野帳は自分の通る道に偏りがちでね。あなたは六つのエリアをつなげられるかな？",
    "地図の上で順番に指でたどると、次に歩いてみたい道が見えてきそう。",test(6,"areas","か所")),
  ask("byOrder","分類をさかのぼる","tally","違う10の目に属する写真を集める","種から属、科、その先の「目」まで戻ってみて。野帳に何通りの目がある？　十まで数えられるかな。",
    "違う名前の写真が同じところに集まったりして、面白いね。",test(10,"orders","目")),
  ask("repeat","同じ名前をもう一度","zukan","各種の2件目以降を合計10件集める","新しい名前を追っていると、見慣れた子を通り過ぎちゃうよね。今日は二枚目からの記録を数えよう。",
    "何度も探したから気づいたこと、今度教えてね。",test(10,"extra","件"),{points:50}),
  highlight("northField","北の道をたどって","north","北の圃場周辺で2種を登録","北の圃場の近くで二種類。現地で見るなら、畑に入らずに道から探してね。",
    "空が広く見えると、つい上を向いちゃうな。道ばたには何があった？",2),
  highlight("warm","温室へ向かう途中で","south","南の農道周辺で3種を登録","南の農道へ出てみよう。温室へ向かう途中で、三つ名前を覚えられるかな。",
    "そこまでの道を私に教えるなら、どれを目印にする？",3),
  fromBefore("gold2","二つの金色","rank","ゴールド以上の分野のバッジを二つ",{points:60}),
  fromBefore("friend3","相談できる人","people","頼まれた相手と親友になる",{points:50}),
  fromBefore("done40","四十のありがとう","people","頼みごとを40件報告",{points:80}),
  ask("circle","少しずつ、深く","map","3エリアで、それぞれ3種以上を登録","一度行った道でも、向きを変えて歩いてみて。三つのエリアに、それぞれ三つの名前を残せるかな。",
    "三か所のうち、もう一度行きたいのはどこ？　次の空きコマ、そこから始めようよ。",test(3,"covered","か所")),
  ask("yearArchive","三年のページ","season","違う3年の観察記録を集める","あなたが入学する前に撮られた写真はあるかな。古い記録をさかのぼって、三年ぶんを見比べよう。",
    "次の人が十年後に開いたら、何が気になるんだろうね。",test(3,"years","年")),
];

const book=[
  ask("goldLeaf","金の縁を見て","zukan","10種でその種の写真をすべて集める","学内に一枚だけ写真がある子もいるよ。十種類、写真の枠をすべて埋めてくれる？",
    "金色は、今ある記録を集めきった印。新しい記録が届いた日も忘れたくないね。",test(10,"complete")),
  ask("pocket","後輩に見せるページ","albums","5件以上の写真で一冊作る","次の春に初めて大学に来る人に、五枚だけ見せるとしたら？　アルバムにまとめてみよう。",
    "見せる順番まで考えてくれたんだね。大切にしたい五枚だね。",test(5,"longest","枚"),{points:60,
      talk:propose("最初の一枚を、どう紹介する？",
        ["見つけた場所を話す","それなら一緒に行けそうだね。「ここで立ち止まってみて」って、誘ってみようか。"],
        ["名前を伏せて探してもらう","うん。私もまず、どこに目が留まるか聞いてみたい。答えはそのあとでいいね。"])}),
  ask("nextSpring","今度はあなたが先輩","zukan","野帳に100種登録","百の名前が並んだ野帳。私が一年生だったら、案内をお願いしたくなるな。",
    "ありがとう。あの日は私が声をかけたのに、今はあなたに教えてほしいことがたくさんあるよ。",
    number(100,"種",registered),{points:100,talk:propose("次の空きコマ、私に探し方を一つ教えて。",
      ["前と違う月に同じ道を歩く","私、次に歩く月を書いておくね。出会えなかった日のことも話そう。"],
      ["顔を上げたり、足もとを見たりする","私、つい枝ばかり見ちゃうからね。次はあなたと反対のほうを見てみるよ。"])}),
  ask("span","春から冬への八枚","season","8か月分の写真を集める","つながった八か月でなくても大丈夫。八つの月を、写真でたどろう。",
    "何も写っていない月が気になってきた。私も来年はその月に歩いてみるね。",test(8,"months","か月"),{points:50}),
  fromBefore("stamps","学内をひとめぐり","stamp","学内のスタンプを全部集める",{points:100}),
];

export const requests=[first,campus,names,calendar,partners,explore,researcher,book].flatMap((part,i)=>
  part.map((r,j)=>({
    ...r,chapter:i+1,main:j<3,previous:j&&j<3?part[j-1].id:"",points:r.points||0,
  })));
export const byId=new Map(requests.map(r=>[r.id,r]));
export const oldIds=originals.map(r=>r.id);
