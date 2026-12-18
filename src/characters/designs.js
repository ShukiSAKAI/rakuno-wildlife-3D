// 服ごとに用いる型紙。胴に縫うものと、腰から下で脚に合わせるものは分けておく。
// 配色は縁、図柄、切り替え布。トップスとズボンの色は従来の着替えデータから取る。
const line=s=>s?s.trim().split(/\s+/):[];
export function cutList(fabric,front,skirt="",details={},inks=""){
  return {fabric,front:line(front),skirt:line(skirt),...details,inks:line(inks).map(c=>"#"+c)};
}

const cotton=(...args)=>cutList("cotton",...args);
const wool=(...args)=>cutList("wool",...args);
const knit=(...args)=>cutList("knit",...args);
const wax=(...args)=>cutList("wax",...args);
const twill=(...args)=>cutList("denim",...args);
const heritage=(pattern,inks)=>cotton(pattern+"Braid","taper "+pattern+"Border",
  {sleeve:"wide",wrist:"wideBraid"},inks);

export const classics={
  tshirt:cotton("crew patchPocket","",{sleeve:"short"},"479589 be5a40 3d655a"),
  coverall:twill("oxford zipper breast belt seams","",{bottom:"cargo",isSuit:true,scarf:true},"bb9b5c"),
  labcoat:cotton("lapel cardiganLine namePlate cargo seams","smock",{sleeve:"roll"},"d1dade 6f5843 39716c"),
  apron:cotton("oxford bib seams","smock chefCloth",{sleeve:"roll"},"a3532a ae4840 df8142"),
  fieldvest:wax("crew under zipper breast cargo seams loop","",{sleeveColor:5,bottom:"cargo",field:true},"d1b777"),
  safety:wax("crew reflect zipper","",{sleeveColor:9,baseColor:13},"394055 b96433 cada36"),
  scrubs:cotton("scrubV pen slashes seams","",{sleeve:"short",isSuit:true},"87ccbf 4a6578 40785d"),
  hoodie:knit("hood pouch","",{},"657389"),
  work:twill("oxford placket breast belt slashes seams","",{bottom:"cargo"},"a57e4c c29457"),
  coat:wool("turtleneck buttons slashes belt loop seams","longcoat hemPlacket",{},"b3895e 302e2a"),
  waders:wax("crew rubber bib","",{rubber:true},"35483d 907743 2f4a35"),
  cardigan:knit("cardiganLine knitV slashes","",{},"ffefd9 974045"),
  striped:cotton("stripes crew","",{bicep:"armStripe",wrist:"sleeveStripe"},"fdf9ec"),
  denim:twill("oxford breast placket slashes seams","",{bottom:"jeans"},"446a95 c89c59"),
  layered:cotton("under oxford patchPocket","",{sleeve:"roll"},"f8e8bd b83d28"),
  fleece:wool("turtleneck zipper patchPocket slashes","",{bottom:"cargo"},"353b41"),
  quilted:wax("puff turtleneck puffZip","",{sleeveColor:5},"cb7b42"),
  windbreaker:wax("shoulder hood zipper slashes","",{bottom:"rolled"},"f4edcf ea753c 334970"),
  holstein:cotton("crew holstein bow","",{bicep:"piedArm",baseColor:5,sleeveColor:5},"a8322e c84839"),
  carrot:cotton("root","carrotTip",{replace:true,wrist:"cuffKnit"},"9dc343 f18f1e 4b8236"),
  hero:wax("heroMark belt cape","",{},"f4bf54 b72f2d"),
  gothic:cotton("dressBib bow beltSkirt","swift",{sleeve:"wide"},"f3ecda 9e3c5a"),
  maid:cotton("sailorNeck dressBib bib","dirndl dressApron",{},"fdf8e8 513945 f8f3e3"),
  suit:wool("lapel tie buttons seams","",{},"dfd8b9 973947"),
  dress:cotton("flowers bow beltSkirt","dirndl",{sleeve:"short"},"f3d2ae ffe8c5"),
  qipao:cotton("mandarin flowers","robe",{sleeve:"short"},"f5ac46 9f2633"),
  hanbok:cotton("shortCollar halfKnot","longSilk",{sleeve:"wide"},"d5c59e 942532"),
  "ao-dai":cotton("mandarin seams","taper",{},"efcb79 943c43"),
  sari:cotton("sash obi","dirndl",{sleeve:"short"},"d49a5e e6b964 a8444a"),
  kilt:wool("knitV oxford belt","kilt",{},"e5b572 703134 313d35"),
  flamenco:cotton("dots bow beltSkirt","trumpet",{sleeve:"short"},"f6dcb4 7a2225"),
  poncho:wool("weaveCape","",{bicep:"capeArm",bottom:"rolled"},"dcbc81 f3dfba 9f483e"),
  yukata:cotton("kimono flowers obi","robe",{sleeve:"wide"},"f4ebd3 f5c17d 9c4142"),
  furisode:cotton("kimono flowers obi","robe",{sleeve:"wide",panel:true},"ffe5c7 952834 9f3443"),
  hakama:cotton("kimono flowers beltSkirt","school",{sleeve:"wide"},"f1dcab 862b48"),
  haori:wool("kimono haori beltSkirt","school",{sleeve:"wide"},"d5cab4 484241"),
  jinbei:cotton("kimono slashes","",{sleeve:"short",bottom:"short"},"d8c69f"),
  happi:cotton("haori farmer belt","",{sleeve:"wide"},"232a3e d9896f"),
  samue:cotton("kimono belt patchPocket","",{sleeve:"wide"},"213e67"),
  sailor:cotton("sailorNeck bow beltSkirt","swift",{},"f6eed8 b53d46 354877"),
  retro:cotton("oxford flowers beltSkirt","chemise",{sleeve:"short"},"9a3b49 dc9b47"),
  duffle:wool("hood hook slashes seams","smock",{},"805b48"),
  "rain-poncho":wax("weaveCape hood","",{bicep:"capeArm"},"91b4ae e0a439"),
  tennis:cotton("oxford shoulder","swift",{sleeve:"short"},"37516f c96034 efead8"),
  picnic:cotton("knitV dots belt","kilt",{sleeve:"short"},"e7bd78 b33632 903538"),
  cafe:cotton("oxford bow placket seams","chefCloth",{sleeve:"roll"},"d4a069 84313e 836246"),
  pajamas:knit("oxford stars placket","",{},"fff3de fcd483"),
  ranger:wax("oxford namePlate breast belt seams","",{bottom:"cargo"},"9a844a bdad7a"),
  shepherd:wool("under hook breast","",{sleeveColor:5},"efe8d7"),
  mountain:wax("shoulder zipper hood cargo","",{bottom:"cargo"},"fae6ba b34a3a 394955"),
  trench:wax("lapel buttons belt slashes seams","longcoat",{},"8c6530"),
  shell:wax("shell placket","",{},"deb784"),
  onigiri:cotton("rice","",{replace:true,sleeveColor:5}),
  snowbird:wool("puff hood puffZip","",{sleeveColor:4},"efeacb"),
  "ainu-attus":heritage("bark","223249 e5cf9a"),
  "ainu-ruunpe":heritage("cotton","d7d8bf a7434a"),
  "ainu-chijiri":heritage("chain","d7d8bf e0a397"),
};
