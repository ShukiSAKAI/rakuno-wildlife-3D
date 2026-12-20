import {volumes} from "./field-index.js";

// 背・留め具・地模様では、従来の野帳と同じ値を読む。価格や条件は台帳に書き写さない。
export const spines={pine:"常緑",lake:"湖の青",rust:"赤れんが",bark:"樹皮"};
export const clasps={loop:"真ちゅう",leather:"革ひも",ribbon:"生成りの布"};
export const imprints={Aves:"bird",Mammalia:"fox",Herps:"frog",Insecta:"bug",Arachnida:"spider",Plantae:"leaf",Fungi:"mushroom",Other:"snail"};
export function threadMark(name){
  let n=17;
  for(const c of name)n=(Math.imul(n,31)+c.codePointAt(0))>>>0;
  return n;
}
export function speciesPatch(name,group){
  const colors={Aves:"#3f6474",Plantae:"#56733d",Insecta:"#86651d",Mammalia:"#805544",
    Herps:"#327060",Fungi:"#94563f",Arachnida:"#685879",Other:"#4f6867"};
  return {key:"c."+name,word:name,glyph:imprints[group]||"leaf",tone:colors[group]||colors.Other,bits:threadMark(name)};
}
export const paperSections=[
  ["表紙",["fabric","spine","clasp","pattern"]],
  ["しおり",["ribbon","page"]],
  ["紙と写真",["stock","frame","date"]],
  ["飾り",["stamp","patch","sticker"]],
  ["名前",["title"]],
];
export const labels={
  fabric:"表紙の素材",spine:"背の色",clasp:"留め具",pattern:"地模様",ribbon:"しおりの色",page:"しおりを挟むページ",
  stock:"本文の紙",frame:"写真の枠",date:"観察日の日付印",stamp:"切手",patch:"ワッペン",sticker:"ステッカー",title:"野帳の名前",
};
const rows={
  fabric:[
    ["birch","白樺の布張り","cloth","tree","#315b4b"],
    ["weave","藍の織り布",60,"leaf","#395b77"],
    ["maple","カエデの板目",60,"tree","#895136"],
    ["linen","麦わらの麻布",60,"leaf","#dabb79"],
    ["check","ハシブトガラの格子",60,"bird","#414b54"],
    ["lake","水面の綴じ本",60,"drop","#24696e"],
    ["gold","金の装丁","gold","medal","#775c2c"],
    ["dawn","夜明けの特装本","final","star","#3d4662"],
    ["pond","水面の観察帳","shiori.pond","drop","#315d68"],
    ["campus","学内調査の布張り","project.campus","map","#425943"],
    ["thesis","卒業研究の製本","project.thesis","book","#804939"],
  ],
  spine:Object.entries(spines).map(([id,name],i)=>[id,name,0,"book",["#184037","#366480","#934126","#543c2f"][i]]),
  clasp:Object.entries(clasps).map(([id,name],i)=>[id,name,0,"book",["#d7b975","#975738","#eed9b0"][i]]),
  ribbon:[
    ["pair","先輩とおそろい","ribbon","leaf","#d8b361"],
    ["rose","ハマナス色",20,"flower","#bd5862"],
    ["river","小川の水色",20,"drop","#70b7c4"],
    ["path","林の小道",20,"tree","#859650"],
    ["cream","白いはね",20,"bird","#ede3cf"],
    ["night","夜空のリボン",20,"star","#594d76"],
  ],
  stock:[
    ["dots","薄い点罫",0,"book","#fffdf5"],
    ["straw","わら半紙",20,"book","#f5eacc"],
    ["blue","水色の横罫",20,"book","#e6f3f6"],
    ["sage","セージの方眼",20,"book","#e1ecda"],
  ],
  frame:[
    ["ink","黒ふち",0,"photo","#36433e"],
    ["corners","金の写真留め",30,"photo","#ae8541"],
    ["red","茜色の二重枠",30,"photo","#ac5845"],
    ["mint","青磁の窓",30,"photo","#5d9196"],
  ],
  date:[
    ["post","朱色の消印",0,"clock","#983825"],
    ["ticket","切符の日付",10,"clock","#24556c"],
    ["band","茶色の帯",10,"clock","#654330"],
  ],
  stamp:[
    ["willow","柳の芽","willow","leaf","#577a35"],["tracks","雪うさぎ","tracks","paw","#5d738f"],
    ["cloud","ひつじ雲","cloud","cloud","#476e86"],["grove","夏の林","seasons","tree","#347357"],
    ["sunset","夕焼け","gold","sun","#b45335"],["harvest","秋の実り","trek","leaf","#974530"],
    ["winter","冬の星","senior","star","#444574"],
    ["sky","朝の渡り",30,"bird","#456c87"],["bud","若芽の便り",30,"leaf","#4d7353"],
    ["night","林の星空",30,"star","#505074"],["steps","雪の足あと",30,"paw","#884d35"],
    ...Object.entries(volumes).map(([v,name])=>[v,name+"の記念切手",v+".5",imprints[v],"#87602b"]),
  ],
  patch:[
    ["frost","霜の結晶",30,"star","#5f648d"],["bear","森の足あと",30,"paw","#825337"],
    ["oak","森の仕立て屋",30,"leaf","#5e7744"],["nest","小鳥の集い",30,"bird","#387187"],
    ["dew","朝露のクモ",30,"spider","#563e60"],["rain","雨の散歩",30,"frog","#456658"],
  ],
  sticker:[
    ["herb","草花",10,"flower","#9d4759"],["blue","青い鳥",10,"bird","#315982"],["leaf","若葉",10,"leaf","#43622d"],
    ["track","足あと",10,"paw","#67432a"],["bug","小さな虫",10,"bug","#363b52"],["rain","雨上がり",10,"mushroom","#964425"],
    ["drop","水のしずく",10,"drop","#2f695e"],["star","一番星",10,"star","#956024"],["snail","雨宿り",10,"snail","#805442"],
  ],
};
export const paperShelves=Object.fromEntries(Object.entries(rows).map(([slot,items])=>[slot,items.map(([id,name,cost,glyph,tone])=>({
  slot,id,name,glyph,tone,key:"paper."+slot+"-"+id,price:typeof cost==="number"?cost:0,gift:typeof cost==="string"?cost:"",
}))]));
export const stationery=Object.values(paperShelves).flat();
export const findPaper=(slot,id)=>Object.hasOwn(paperShelves,slot)?paperShelves[slot].find(o=>o.id===id):null;
export function chosenPaper(binding){
  return Object.keys(paperShelves).map(slot=>findPaper(slot,binding?.[slot])).filter(Boolean);
}
export const neatTitle=value=>typeof value==="string"?Array.from(value.replace(/[\u0000-\u001f<>]/g,"").trim()).slice(0,18).join(""):"";
export function bindingOf(spec,{canWear=()=>true,canVisit=()=>true,canPrint=()=>true}={}){
  const data={title:neatTitle(spec?.title),page:"",pattern:""};
  if(typeof spec?.page==="string"&&spec.page.length<=140&&canVisit(spec.page))data.page=spec.page;
  if(typeof spec?.pattern==="string"&&/^[A-Za-z]{1,20}$/.test(spec.pattern)&&canPrint(spec.pattern))data.pattern=spec.pattern;
  for(const item of chosenPaper(spec))if(canWear(item))data[item.slot]=item.id;
  return data;
}
export function validBinding(binding){
  if(binding===undefined)return true;
  if(!binding||typeof binding!=="object"||Array.isArray(binding))return false;
  return Object.entries(binding).every(([key,val])=>typeof val==="string"&&
    (key==="page"?val.length<=140:key==="title"?val===neatTitle(val):key==="pattern"?/^[A-Za-z]{0,20}$/.test(val):
      Object.hasOwn(paperShelves,key)&&(val===""||!!findPaper(key,val))));
}
