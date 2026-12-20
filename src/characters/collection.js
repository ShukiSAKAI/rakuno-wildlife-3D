// この順番は保存データで使う。次の一着は末尾に足し、売り場の順番は group で分ける。
import {cutList} from "./designs.js";
const cotton=(front,details,inks,skirt)=>cutList("cotton",front,skirt,details,inks);
const twill=(front,details,inks,skirt)=>cutList("denim",front,skirt,details,inks);
const wax=(front,details,inks,skirt)=>cutList("wax",front,skirt,details,inks);
const knit=(front,details,inks,skirt)=>cutList("knit",front,skirt,details,inks);
const wool=(front,details,inks,skirt)=>cutList("wool",front,skirt,details,inks);

export const collectionGroups=["普段着","野外調査","実習と研究","四季","生き物","晴れの日","記念の一着"];
function line(group,offer=50){
  return (id,name,colors,pattern,goal=offer,wear)=>({
    id,name,pattern,swatch:colors.split(" "),wear,group:collectionGroups[group],key:"outfit."+id,
    ...(typeof goal==="number"?{price:goal}:{gift:goal}),
  });
}
const daily=line(0),field=line(1,100),lab=line(2),season=line(3),wild=line(4,100),dress=line(5,100),prize=line(6);
export const newClothes=[
  // 普段着。制服に見えないように、自分で組み合わせた感じを残す。
  daily("rowing","ボートネックの七分袖","生成り 紺 白",cotton("breton crew seams",{sleeve:"roll",bottom:"rolled"},"285575")),
  daily("window","窓辺のチェックシャツ","木の実 紺 茶",cotton("plaid oxford placket",{sleeve:"roll",bottom:"jeans"},"e1ac6a 91403a 723046")),
  daily("cable","縄編みセーター","生成り きつね あめ色",knit("yarn turtleneck",{wrist:"cuffKnit"},"dbc293 915536 d1a669")),
  daily("bench","芝生のベンチのプルオーバー","常緑 ベージュ 白",knit("college crew",{wrist:"cuffKnit",sleeveColor:5},"e6cca3 e5ab51 234233")),
  daily("letters","便せん色のブラウス","生成り 深藍 茶",cotton("frill oxford buttons beltSkirt",{sleeve:"roll"},"356c61 973745","school")),
  daily("salopette","デニムのサロペット","麦 紺 白",twill("crew bib",{sleeve:"short",bottom:"jeans"},"45698a bd8636 325686")),
  daily("painter","絵描きのスモック","薄荷 茶 茶",cotton("under toolLoop slashes seams",{sleeve:"roll",bottom:"rolled"},"bb5142 d69c38","smock")),
  daily("stadium","二本線のスタジャン","深紅 ベージュ 紺",wool("raglan crew placket slashes",{wrist:"cuffKnit",sleeveColor:5},"f1c56e 87435b dfd6be")),
  daily("afternoon","午後のシャツワンピ","青緑 生成り 茶",cotton("oxford placket waistband",{sleeve:"roll"},"f6de9a bb6151 2c696f","chemise")),
  daily("shawl","ゆったりオフタートル","藤 くるみ 霧",knit("cowl slashes waistband",{bottom:"jeans",sleeve:"wide"},"dbcde5 ae5470 7d7196")),
  daily("milkbar","ミルク色のポロシャツ","生成り 湖 白",cotton("oxford halfZip seams",{sleeve:"short",bottom:"short"},"bd5427 4e8763 356981")),
  daily("track","朝練のジャージ","湖 深藍 白",wax("ell zipper turtleneck",{bicep:"pipings",wrist:"sleeveStripe",isSuit:true},"eee8d7 574832 2c405d")),
  daily("cloud","雲のパーカー","空色 灰 紺",cotton("raglan hood pouch",{sleeveColor:5,bottom:"rolled"},"285366 c65224 e3efe6")),
  daily("marketBag","斜めがけの散歩服","ベージュ 深紅 木の実",cotton("knitV pouchBag",{sleeve:"wide"},"cb8949 79583b 925337","school")),
  daily("patio","小花のカシュクール","桜 くるみ 白",cotton("flowers knitV sash",{sleeve:"short",bottom:"rolled"},"884738 ba5154 d3765a","smock")),
  daily("coffee","コーヒー豆のエプロン","青緑 くるみ あめ色",twill("crew bib bibRoll",{sleeve:"short"},"f3dcaf bc6c40 714432","chefCloth")),
  daily("checkSkirt","裾チェックのジャンパー","きつね 黒 黒",wool("under sling beltSkirt",{sleeveColor:5},"d7b05a c67744 4a4037","kilt")),
  daily("postman","郵便屋さんの上着","紺 明るい灰 茶",twill("coatTop buttons belt pouchBag",{bottom:"cargo"},"be5c3c 954836 74352a")),
  daily("seaBreeze","水色のセーラーニット","湖 ベージュ 桜",knit("sailorNeck waterline",{wrist:"sleeveStripe"},"f8ecd3 bb603b 235782")),
  daily("meadow","牧草地のスカート","若葉 常緑 苔",cotton("blades oxford beltSkirt",{sleeve:"short"},"fff3cc d69139 588741","swift")),

  // 野外調査。道具を詰めた背面まで着こなしの一部に。
  field("debutVest","調査員ベスト","常緑 ベージュ 茶",wax("oxford zipper namePlate techPockets",{sleeveColor:5,bottom:"cargo"},"c99b57 f4d587 224838"),"vest"),
  field("birderVest","鳥見のベスト","オリーブ きつね 苔",cotton("turtleneck document cargo zipper loop",{sleeveColor:9,bottom:"rolled"},"41613a ca542b 385d77"),"birds"),
  field("beetle","昆虫調査の作業着","薄荷 常緑 茶",twill("oxford zipper pen toolRoll staves",{bottom:"cargo"},"b57742 d85e38 35534d"),"bugs"),
  field("traverse","尾根越えのアノラック","れんが 深藍 茶",wax("coatTop hood halfZip techPockets",{bicep:"pipings",bottom:"cargo"},"f9bf46 e67142 264855")),
  field("plot","方形区の測量服","麦 オリーブ 黒",wax("crew reflect staves toolRoll",{sleeveColor:4,wrist:"sleeveStripe"},"384940 eb5f42 dbaa46")),
  field("route","地図読みのシャツ","生成り 茶 麦",twill("oxford document belt seams",{sleeve:"short",bottom:"short"},"628382 b7363c 315581"),50),
  field("lake","池の調査用の胴長","深藍 オリーブ 苔",wax("under bib bibRoll waterline",{rubber:true,sleeveColor:5},"94c4b8 417678 22505b"),"Other.4"),
  field("frog","沢歩きの水よけ服","若葉 深藍 緑 none none boots",wax("shoulder hood techPockets kitTape",{bicep:"pipings"},"2e604f f2cb47 327067"),"Herps.4"),
  field("grove","林内調査ジャケット","常緑 茶 あめ色",wax("turtleneck coatTop zipper cargo kitTape",{bottom:"cargo",wrist:"cuffKnit"},"edb752 aa5841 314232"),"jacket"),
  field("packs","夜明けの双眼鏡ベスト","きつね オリーブ 苔 none binoculars",wax("turtleneck under cargo toolRoll",{sleeveColor:5,bottom:"rolled"},"cc9c64 f2c361 33654b"),"Aves.4"),
  field("reed","ヨシ原のオーバーシャツ","ベージュ オリーブ 麦",cotton("mandarin placket blades",{sleeve:"roll",bottom:"rolled"},"9c732d e2b331 647743","smock"),50),
  field("dawn","朝露よけのシェル","湖 灰 白",wax("raglan halfZip hood cargo",{bottom:"short",sleeveColor:13,bicep:"pipings"},"ffc365 b1664b 314c5d"),50),
  field("alpine","高原のフリース","深藍 きつね 茶",wool("turtleneck mountains waistband",{wrist:"cuffKnit"},"649b9d e88148 344e5a")),
  field("tracking","足あとを追う人の外套","くるみ ベージュ あめ色 none none boots",wool("plaid hook cowl toolRoll",{wrist:"cuffKnit"},"b99161 b57c36 784435","longcoat"),"Mammalia.4"),
  field("spider","糸をたどる調査員","山ぶどう 黒 紺",wax("sling zipper toolLoop hood",{bicep:"pipings",bottom:"jeans"},"d6b8ed efbb45 4b4359"),"Arachnida.4"),

  // 実習と研究。資格や実在の団体の標章を表すものは入れない。
  lab("pasture","牧草を束ねる作業着","湖 紺 茶 straw none boots",twill("oxford shoulder placket belt toolLoop",{sleeve:"roll",bottom:"cargo"},"bac886 c18346 1b4c58")),
  lab("dairy","牛舎の防水エプロン","生成り 常緑 苔 hygiene none boots",wax("bib slashes",{sleeve:"roll"},"217067 f1d583 3d6757","smock chefCloth")),
  lab("loom","羊毛のカーディガン","生成り 茶 茶",knit("yarn knitV cardiganLine",{wrist:"cuffKnit",bottom:"jeans"},"99775d ac5549 987e62")),
  lab("grain","麦の穂の刺しゅうシャツ","れんが ベージュ 茶",cotton("mandarin wheat placket",{sleeve:"roll",bottom:"rolled"},"e3bd64")),
  lab("orchard","果樹園の前掛け","生成り 深藍 あめ色",cotton("oxford bib market",{sleeve:"short"},"355f4d b3472d a5bb5c","smock chefCloth")),
  lab("youngleaf","育苗用のつなぎ","オリーブ 若葉 苔 none none boots",twill("raglan zipper toolRoll",{isSuit:true,sleeve:"roll",sleeveColor:13},"de9b40 bd6342 bcc679")),
  lab("farrier","蹄の手入れをする日の服","灰 くるみ 黒 none none boots",twill("under sling toolLoop belt",{sleeve:"short",bottom:"cargo"},"c49c6d dd5c38 926445")),
  lab("clinic","診察用のケーシー","薄荷 明るい灰 白 none stethoscope",cotton("mandarin namePlate slashes shoulder",{sleeve:"short"},"26847f 1b7877 b6dece")),
  lab("practice","往診かばんと診療着","湖 深藍 黒 none none boots",cotton("scrubV namePlate pouchBag",{sleeve:"roll",isSuit:true},"996339 ada389 5e422f")),
  lab("paddock","パドックの上着","深紅 生成り 黒 none none boots",wool("lapel tie buttons slashes seams",{},"d2a868 b93f41")),
  lab("herbarium","標本を整理する白衣","生成り 常緑 苔",cotton("mandarin placket pen toolLoop loop",{sleeve:"roll"},"67a080 cc6134","longcoat hemPlacket")),
  lab("aerial","空撮用のジャケット","オレンジ くるみ 紺 cap drone",wax("turtleneck zipper shoulder document toolRoll",{bicep:"pipings"},"365668 f4c945 2e4d5a")),
  lab("workshop","工作室のデニムエプロン","麦 紺 あめ色",twill("oxford bib toolLoop staves",{sleeve:"roll",bottom:"jeans"},"da7e39 b94146 284870","smock chefCloth")),
  lab("glassware","実験ノートと長白衣","白 深藍 霧 none notebook",cotton("lapel buttons pen slashes",{sleeve:"long"},"498393 54808c","longcoat hemPlacket")),
  lab("plant","植物調査のチュニック","若葉 くるみ 茶",cotton("oxford flowers toolRoll staves",{sleeve:"roll"},"905731 f0cf68 4b6743","taper"),"Plantae.4"),

  // 四季。雪解け、夏の夕べ、実り、初雪の順。
  season("thaw","雪解けのダッフル","薄荷 灰 茶 none none boots",wool("coatTop hook hood seams",{wrist:"cuffKnit"},"696249 a24245 578878","longcoat"),100),
  season("blossom","桜の丸襟ワンピース","桜 明るい灰 木の実",cotton("sailorNeck flowers waistband",{sleeve:"short"},"fff5e4 fef4e1 b0495c","chemise")),
  season("bud","新芽の半袖カーディガン","若葉 紺 白",knit("under cardiganLine slashes",{sleeve:"short",bottom:"jeans"},"ffecd1")),
  season("rainbow","雨のあとのレインコート","麦 湖 麦 none none boots",wax("hood buttons waterline",{wrist:"sleeveStripe"},"fcf6db ea7947 588da0","smock")),
  season("summer","白雲のセーラー服","生成り 紺 紺",cotton("sailorNeck gill bow",{sleeve:"short",bottom:"short"},"386588 d25348 92bfba")),
  season("shade","木陰のリネンブラウス","薄荷 きつね あめ色",cotton("mandarin halfZip slashes",{sleeve:"wide",bottom:"rolled"},"f8edd1 b95845 82ab9d","smock")),
  season("stream","水面のゆかた","紺 生成り 桜 none none zori",cotton("kimono waterline obi",{sleeve:"wide"},"fcf0db 76bdd1 dc6955","robe"),100),
  season("meteors","流星のサマードレス","深藍 藤 白",cotton("dressBib stars waistband",{sleeve:"short"},"b7cae2 e9bf60 5781a8","longSilk"),100),
  season("sunset","夕焼け色のジャケット","れんが 灰 黒",twill("finchSash zipper hood",{bicep:"armStripe",bottom:"jeans"},"efad45 bb4a34")),
  season("harvest","収穫のワンピース","くるみ れんが 茶",cotton("frill wheat beltSkirt",{sleeve:"wide"},"ddb06a b05236","dirndl"),100),
  season("maple","落ち葉のネルコート","きつね 深紅 茶",wool("plaid lapel buttons slashes",{},"e7c77b a44a45 8a4128","longcoat")),
  season("acorn","どんぐりのケープ","木の実 ベージュ 黒",wool("weaveCape cowl",{bicep:"capeArm",bottom:"jeans"},"dfc47d f4eac7 662539","smock")),
  season("snow","初雪のセーター","れんが 紺 白 knit",knit("winter turtleneck",{wrist:"cuffKnit"},"ebc989 98512b 572b38")),
  season("powder","雪あそびのジャンプスーツ","桜 深藍 霧 none none boots",wax("ell turtleneck zipper kitTape",{bicep:"pipings",isSuit:true},"ecf5f7 f0ca53 63617f"),100),
  season("frost","霜柱の中綿コート","湖 灰 白",wax("puff hood puffZip belt",{wrist:"cuffKnit"},"c4deef 427393 cfd9e2","longcoat"),100),

  // 生き物。普段着に取り入れた模様と、思い切って姿を借りる着ぐるみ。
  wild("shima","シマエナガのボア","白 灰 あめ色",wool("snowCoat",{replace:true,bicep:"snowWing",wrist:"snowBand"},"ffefdc b36950 89574f"),150),
  wild("king","カワセミ色のブルゾン","翡翠 深藍 紺",wax("kingfish zipper",{bicep:"pipings",wrist:"cuffKnit"},"42c6db e88734 23567b")),
  wild("tit","シジュウカラのネクタイ","生成り 明るい灰 黒",knit("winterTit crew",{sleeveColor:13,wrist:"sleeveStripe"},"f8f1ca d68438 435069")),
  wild("jay","翼の帯のカーディガン","深藍 きつね あめ色",knit("finchSash cardiganLine knitV",{wrist:"cuffKnit"},"efbf48 e79662 243f48"),50),
  wild("hoot","夜のフクロウニット","茶 ベージュ 黒",knit("owl crew",{wrist:"cuffKnit"},"c28d63 b9815b 553936")),
  wild("song","ヒバリの胸あてブラウス","ベージュ きつね 白",cotton("lark oxford waistband",{sleeve:"short"},"9a603e ba704a 593733","swift"),50),
  wild("redfox","キタキツネのしっぽ","オレンジ くるみ 茶",wool("fox brush crew",{sleeveColor:9,bottom:"short"},"f3dab0 843b24 492317")),
  wild("redtail","エゾリスのおなかポケット","きつね 茶 茶",wool("squirrel turtleneck",{ears:"tuft",bottom:"rolled"},"f4ddc7 c77340 794225")),
  wild("spots","子ジカの水玉ワンピース","きつね 生成り 白",cotton("fawn bow beltSkirt",{sleeve:"short"},"f1e3c8 a23f2b","dirndl")),
  wild("snowhare","冬毛のうさぎ","白 藤 霧",wool("hare winter",{wrist:"snowBand",isSuit:true},"c8d9e6 e0a09d b8cae1")),
  wild("peacock","クジャクチョウのスカート","れんが 黒 木の実",cotton("mandarin sash beltSkirt",{sleeve:"short"},"efbf65 ae4d29 4381ae","eyespot"),150),
  wild("yellowWing","キアゲハのドレス","麦 黒 黒",cotton("raglan beltSkirt bow",{sleeveColor:4,sleeve:"short"},"1f2a3a cb4c2c 619cb7","swallowtail"),150),
  wild("fairy","森の翅の妖精","深藍 青緑 苔",cotton("wings frill sash",{sleeve:"wide"},"519da9 a8d56d 308673","trumpet"),"Insecta.4"),
  wild("seven","ナナホシテントウのケープ","赤 黒 黒",wax("ladybird turtleneck",{sleeveColor:4,bicep:"capeArm",bottom:"short"},"3f302a e4a33b","smock")),
  wild("pollen","花粉を運ぶハチのシャツ","麦 黒 麦",wool("bee crew",{sleeve:"short",sleeveColor:4,bottom:"short"},"654331")),
  wild("barkfern","葉脈のシャツ","常緑 麦 茶",cotton("oxford gill placket waistband",{sleeve:"roll",bottom:"rolled"},"a1c884 b0834b 81a272"),50),
  wild("capm","かさとひだのニット","きつね くるみ あめ色",knit("fawn cowl",{wrist:"cuffKnit",bottom:"rolled"},"f1d2a3 b66c36 643b27","taper"),"Fungi.4"),
  wild("daisy","シロツメクサの花冠ドレス","若葉 オリーブ 桜",cotton("flowers blades beltSkirt",{sleeve:"short"},"ceea99 f8f1dd 43794d","trumpet")),
  wild("ripple","水草のそよぐシャツ","湖 灰 白",cotton("crew blades waterline",{sleeve:"roll",bottom:"short"},"e0d789 b36c58 69a899"),50),
  wild("waxwing","木の実の旅人","山ぶどう くるみ 麦",wool("raglan finchSash turtleneck",{wrist:"cuffKnit",sleeveColor:13},"bd4751 c9a843 4b4150","taper")),

  // 晴れの日の装い。
  dress("commencement","入学の日のブレザー","深藍 灰 黒",wool("oxford lapel tie namePlate seams",{wrist:"sleeveStripe"},"bd9c56 a4533c")),
  dress("waltz","月夜の夜会服","深紅 黒 木の実",cotton("frill stars beltSkirt",{sleeve:"wide"},"ebcd86 ffebb5","trumpet"),150),
  dress("piano","ピアノ弾きの燕尾服","黒 黒 黒",wool("lapel bow tails buttons",{isSuit:true},"e4cba1 7b2333")),
  dress("parade","祝祭の鼓笛隊","木の実 白 白",wool("mandarin festoon buttons waistband",{wrist:"cuffKnit"},"efb84e 8a4c57 23485c")),
  dress("bloom","花束を抱える日のワンピース","薄荷 常緑 白",cotton("frill flowers waistband",{sleeve:"short"},"416353 da765f 91b3a5","dirndl")),
  dress("thanks","収穫祭のはっぴ","湖 麦 紺 none none zori",cotton("haori wheat belt",{sleeve:"wide",bottom:"short"},"183851 d29745")),
  dress("match","芝生の運動会","生成り 常緑 白",knit("college halfZip under",{sleeve:"short",bottom:"short"},"d7ae51 428875 386058"),50),
  dress("fleet","風をまとう外套","深藍 生成り 紺",wool("coatTop cape wheat buttons",{sleeve:"wide"},"d0a04a 487a87 5e3148","longcoat"),150),
  dress("chorus","歌声のローブ","藤 深藍 黒",cotton("sailorNeck sash stars",{sleeve:"wide"},"f4dec2 e7cf8e 695476","longSilk")),
  dress("cloverBall","幸運の礼服","常緑 黒 茶",wool("knitV lapel bow wheat tails",{wrist:"cuffKnit"},"b78b4d e7b859 2d3e35")),

  // 交換では手に入らない節目の五着。持ち物は外しても技に影響しない。
  prize("turning","四季の刺しゅう入りコート","生成り 深紅 茶",knit("calendar cardiganLine turtleneck",{wrist:"cuffKnit"},"458167 cc6153 285367","smock"),"seasons"),
  prize("trekker","探検隊のパーカ","オレンジ 深藍 茶 atlas none march",wax("coatTop zipper document kitTape cargo",{bottom:"cargo",bicep:"pipings"},"ffd05c bc4734 2d505a"),"trek",{back:"trek",glove:"sign"}),
  prize("scholar","上級調査員の上着","常緑 生成り 茶 chief none seniorBoot",wool("oxford tie breast seams buttons toolRoll",{wrist:"cuffKnit"},"c2a15c d69b36 295140","smock"),"senior",{pin:"chief"}),
  prize("meridian","朝日の観測者","深藍 ベージュ 茶",wax("mandarin wheat waistband shoulder",{wrist:"cuffKnit",bottom:"jeans"},"eece7c e28735 594424"),"brass",{neck:"goldGlass",pin:"oldGold"}),
  prize("graduate","名誉調査員の式服","深藍 黒 黒 alumni",wool("graduation festoon lapel tie",{sleeve:"wide"},"f4d890 dfb655 813542","longcoat hemPlacket"),"final"),

  // 手紙を報告したら翌年以降も着られる。以前の保存番号を保つため、四季の末尾ではなく全体の末尾に足す。
  season("budLetter","並木の若葉シャツ","若葉 生成り 茶",cotton("oxford breast slashes buttons",{bottom:"rolled"},"faf4ce 548357 8dc073"),"season.spring"),
  season("lakeLetter","水辺のセーラー","薄荷 紺 白",cotton("sailorNeck waterline bow",{sleeve:"short",bottom:"short"},"246281 fcfcda e68f63"),"season.summer"),
  season("inkLetter","三色の秋のコート","れんが くるみ 茶",wool("coatTop sash wheat buttons",{wrist:"cuffKnit"},"d6aa56 e2d7a8 76502b","longcoat"),"season.autumn"),
  season("snowLetter","雪あかりの編み込み","紺 深藍 灰",knit("winter stars turtleneck",{wrist:"cuffKnit",bottom:"cargo"},"fbefdf 83b4ce 224575"),"season.winter"),
];
