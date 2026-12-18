// 散歩用の区分。学内での記録の分布をもとに、並木と森は道の形に合わせて複数の基点を置く。
// 中央館と野外礼拝堂のように近接する場所はひとまとめ。実地の境界や通行許可を表さない。
const zone=(id,name,short,icon,note,...points)=>({
  id,name,short,icon,view:"land-"+id,note,points,x:points[0][0],z:points[0][1],
});
export const districts=[
  zone("birch","白樺並木","白樺並木","tree","並木を歩いて、白い幹の根もとと枝先を見比べよう。",[-534,-100],[-638,-225],[-471,-41]),
  zone("hall","中央館・野外礼拝堂の周辺","中央館","here","木立の内と外では、どんな記録が多いかな。",[-450,104],[-453,163]),
  zone("student","学生サービスセンター周辺","講堂前","book","講堂までの道。舗装の切れ目の小さな緑も見てみよう。",[-365,57],[-297,6]),
  zone("pond","成池と水辺","成池","rain","池のふちと、少し離れた芝生。水辺の記録を比べてみよう。",[-190,-92],[-157,-45]),
  zone("green","南縁緑地・森の散策路","南縁緑地","leaf","道から林のふちと木陰を見よう。落ち葉の色はどう違う？",[-277,210],[-409,251],[-142,235],[-31,232]),
  zone("gate","正門側の道と草地","正門側","here","案内所を目印に、道沿いの草花のかたちを比べよう。",[-694,151],[-607,81],[-863,131]),
  zone("south","南の農道と温室周辺","南の農道","flower","畑に入らず、道路の両側で草の高さを比べてみよう。",[-553,405],[-551,576],[-558,797]),
  zone("southwest","南西の圃場","南西の圃場","leaf","遠くまで見渡せる畑。開けた場所と道ばたを見てみよう。",[-720,640],[-924,523],[-1144,341]),
  zone("farm","牛舎・実習農場周辺","実習農場","paw","道路から牧草地を見渡そう。牧場や牛舎の中には入らないでね。",[-369,-249],[-251,-310]),
  zone("north","北の圃場","北の圃場","flower","草地に沿って空が開ける道。記録の多い月を調べてみよう。",[166,-674],[61,-442],[531,-553]),
  zone("east","東の並木と草地","東の草地","tree","東の道を歩いて、林に近い場所と草地に近い場所を比べよう。",[107,-45],[162,130],[-40,33],[-59,-155]),
];
export const district=id=>districts.find(d=>d.id===id);
export const habitats={forest:"林",pasture:"牧草地・畑",water:"水辺",building:"建物まわり",other:"道のそばなど"};
export const mapsKey="walkAtlas1";
export const miniModes={auto:"自動",walk:"散歩",search:"生き物さがし",tasks:"クエスト",group:"仲間",off:"景色（隠す）"};
export function chooseMini(mode,{team,tasks,search}) {
  return mode&&mode!=="auto"&&Object.hasOwn(miniModes,mode)?mode:team?"group":tasks?"tasks":search?"search":"walk";
}
export function districtAt(x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z))return null;
  let best=Infinity,result=null;
  for(const d of districts)for(const [u,v] of d.points) {
    const r=(u-x)**2+(v-z)**2;
    if(r<best){result=d;best=r;}
  }
  return result;
}
export const filterKeys=["progress","task","star","fresh","group","order","family","genus","season","month","year","zone","place","level"];
const object=v=>v&&typeof v==="object"&&!Array.isArray(v);
const isFilter=x=>object(x)&&Object.keys(x).every(k=>filterKeys.includes(k)&&typeof x[k]==="string"&&x[k].length<100);
export function validAtlas(v){
  return !!(object(v)&&object(v.visits)&&object(v.completed)&&[v.visits,v.completed].every(obj=>Object.entries(obj).every(
    ([id,t])=>district(id)&&Number.isSafeInteger(t)&&t>0&&t<8.64e15))
    &&Object.hasOwn(miniModes,v.mini)&&["off","near","wide"].includes(v.names)&&isFilter(v.filter)
    &&Array.isArray(v.saved)&&v.saved.length<=5&&v.saved.every(isFilter));
}
export const defaultAtlas=()=>({visits:{},completed:{},mini:"auto",names:"near",saved:[],filter:{}});
export function readAtlas(){
  try {const v=JSON.parse(localStorage.getItem(mapsKey));if(validAtlas(v))return v;}catch{}
  return defaultAtlas();
}
export const cleanFilter=filter=>Object.fromEntries(filterKeys.filter(k=>!!filter?.[k]).map(k=>[k,String(filter[k])]));
