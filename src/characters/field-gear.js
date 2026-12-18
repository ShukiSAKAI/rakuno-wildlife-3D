// 旧データの番号をずらさないよう、部位ごとに末尾へ追加する。
// 数値は交換価格、英字は購入しなくてももらえる記念品の条件。色は同一型の別商品にはしない。
const option=(slot,[id,name,goal=0,model=id,cloth,edge])=>({
  id,name,key:slot+"."+id,model,cloth,edge,...(typeof goal==="string" ? {gift:goal} : {price:goal}),
});
const items=(slot,list)=>list.map(row=>option(slot,row));
const choices=(slot,list,first="なし")=>items(slot,[["none",first],...list]);

export const headwear=items("hat",[
  ["clover","草色のベレー帽",40,"beret","#52735e"],
  ["nordic","雪あそびの耳当て",40,"winterFlaps","#ae4c32"],
  ["atlas","調査員の帽子","trek","bucket","#987746","#504330"],
  ["workcap","果樹園のキャップ",40,"ballcap","#366a70","#b4814e"],
  ["flatCap","くるみ色のハンチング",40,"flatCap","#91735a","#cfb387"],
  ["crownlet","小花の髪飾り",40,"flowerSprig","#bf5449","#f7b576"],
  ["stargaze","星のヘアバンド",40,"capBand","#264975","#ddb166"],
  ["bonnet","丸耳のフード",40,"bonnet","#774935","#b87657"],
  ["alumni","修了の角帽","final","alumni","#263649"],
  ["chief","上級調査員の制帽","senior","flatCap","#284a3c","#c6a755"],
  ["birder","小鳥の野外帽","Aves.3","bucket","#3b6476","#d4ba7d"],
  ["den","森の耳当て","Mammalia.3","winterFlaps","#715037"],
]);
export const hairPieces=items("hair",[
  ["bob","丸いボブ"],["knot","無造作なおだんご"],["loose","流し前髪",40],
  ["braids","二つ編み",40],["curls","ふわふわのくせ毛",40],["middle","真ん中分け",40],
]);
export const footPieces=items("boots",[
  ["hiker","登山靴",40],["loafer","ローファー",40],["march","調査員の編み上げ靴","trek","hiker"],
  ["seniorBoot","上級調査員の短靴","senior","loafer"],
  ["bank","水辺の長靴","shiori.pond","reedBoot","#245867","#d49543"],
]);

export const wearSlots={
  face:choices("face",[
    ["bright","ぱっちり"],["small","小さな瞳"],["quiet","穏やか"],["sun","そばかす"],["cool","すっきり"],
  ],"いつもの顔"),
  outer:choices("outer",[
    ["ox","襟付きシャツ",0,"oxford"],["shroud","フード",40,"hood"],["gilet","山のベスト",50,"breast"],
    ["bib","作業エプロン",40,"bib"],["stole","肩掛け",40,"weaveCape"],["down","中綿ベスト",50,"puff"],
    ["bolero","羽織",40,"haori"],
  ],"おそろい"),
  bottom:choices("bottom",[
    ["straight","ストレート"],["jeans","デニム"],["rolled","ロールアップ"],["short","ハーフパンツ"],
    ["cargo","カーゴパンツ",40],["school","ひだのロングスカート",40],["swift","テニススカート",40],
    ["dirndl","フレアスカート",40],["kilt","格子のキルト",40],["trumpet","段々フリル",40],
  ],"おそろい"),
  glove:choices("glove",[
    ["mitt","編み込みミトン",40,"mitt","#ae4d3e","#f4e7c4"],
    ["shortGlove","指ぬき手袋",40,"wrapGlove","#5f6748"],["wrist","山歩きの手甲",0,"bandGlove","#405783"],
    ["creek","沢の手袋","Herps.3","wrapGlove","#449494"],["sign","探検手袋","trek","bandGlove","#875e39"],
  ]),
  neck:choices("neck",[
    ["berry","木の実色のマフラー",40,"scarf","#ac394b","#e6b96d"],
    ["blue","空のバンダナ",40,"bandana","#36739b","#9cd6d0"],["amulet","小石の首飾り",40,"charm","#3b877c"],
    ["glass","双眼鏡",0,"fieldGlass","#514631"],["goldGlass","金の双眼鏡","brass","fieldGlass","#cd9130"],
    ["ticket","調査員証","id","neckCard","#2f645f","#bb8b3c"],
    ["ivy","若葉のバンダナ","Plantae.3","bandana","#517342","#d2d790"],
  ]),
  back:choices("back",[
    ["satchel","革の肩掛けかばん",40,"satchel","#a56938","#76452d"],
    ["basket","草花の背負いかご",40,"basket","#55764b","#dbb756"],["case","図面筒",40,"case","#b76d39","#1f5051"],
    ["fieldBag","カメラバッグ",40,"fieldBag","#534f45","#807665"],
    ["ruck","野外調査用リュック","pack","ruck","#617348","#c19d65"],
    ["trek","探検ザックと寝袋","trek","ruck","#936246","#47605d"],
    ["spore","きのこのかご","Fungi.3","basket","#c2873c","#ba623b"],
    ["frame","採集バッグ","Insecta.3","fieldBag","#587464","#baa672"],
  ]),
  carry:choices("carry",[
    ["pocketBook","ポケット野帳",0,"pocketBook","#36584a","#ceaf68"],
    ["scope","フィールドスコープ",40,"scope","#646c53"],["pencil","鉛筆"],
    ["lamp","懐中電灯",40,"lamp","#815d3e"],["jar","小さな標本瓶",40,"jar","#8db695","#6a704f"],
    ["staff","散歩の杖",40,"staff","#466751"],["bundle","草原の花束",40,"bundle","#df7c69","#e7ba48"],
    ["flag","観察会の小旗",40,"flag","#b95237"],
    ["web","糸の調査用ライト","Arachnida.3","lamp","#b73d45"],
    ["shallow","水辺の標本瓶","Other.3","jar","#4d8c94","#2d4c58"],
  ]),
  pin:choices("pin",[
    ["clubleaf","若葉ピン",30,"leafPin","#4b804c"],["sky","一番星のピン",30,"starPin","#2a5072"],
    ["debut","調査員バッジ","badge","leafPin","#3f6447"],["oldGold","金の記念徽章","brass","starPin","#a75b22"],
    ["petal","小花のピン",30,"budPin","#ae4852"],["chief","上級調査員のピン","senior","crest","#31534d"],
    ["senpai","先輩とおそろいの葉のピン","shiori.stamps","birchClasp","#296a52"],
  ]),
  stitch:choices("stitch",[
    ["cone","まつぼっくり",30,"pine","#87432c"],["sun","朝日と牧草地",30,"fieldSun","#b85135"],
    ["sprout","芽吹き",30,"spring","#5c7b43"],["flake","雪の結晶",30,"crystal","#34647c"],
    ["feather","鳥の羽","Aves.5","flight","#286778"],["paw","足あと","Mammalia.5","paw","#ae5d39"],
    ["frog","カエル","Herps.5","leap","#467b4e"],["wing","チョウ","Insecta.5","peacock","#ad4029"],
    ["spiral","円い網","Arachnida.5","web","#4c5165"],["flora","小花の輪","Plantae.5","wreath","#526936"],
    ["cap","きのこ","Fungi.5","agaric","#be4931"],["wave","水の波紋","Other.5","ripples","#35677a"],
  ]),
};
export const scissorSlots=Object.keys(wearSlots);
// 横に2つ重なる物のうち、同じ位置を使う古い小物と新しい部位だけを入れ替える。
export const accessorySlots={
  neck:["bowtie","binoculars","stethoscope","ainu-tamasai","camera"],
  glove:["ainu-tekunpe"],back:["backpack","bugnet","dipnet","pouch"],
  carry:["umbrella","magnifier","watering-can","whisk","notebook","spoon","bird-plush","ainu-saranip","drone"],
};
export const overlapSlot=acc=>Object.keys(accessorySlots).find(s=>accessorySlots[s].includes(acc));
