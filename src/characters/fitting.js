import { overlapSlot, scissorSlots } from "./field-gear.js";
import { LOOK_PARTS } from "./models.js";
import { OUTFIT_COLORS, OUTFIT_VARIANTS } from "./wardrobe-models.js";

export const sections=[
  ["服", {outfit:"服",outer:"重ね着",bottom:"ボトムス",boots:"靴"}],
  ["顔・髪", {face:"顔",hair:"髪型",hairC:"髪の色",skin:"肌の色",glasses:"眼鏡",frame:"フレーム"}],
  ["装い", {hat:"帽子",neck:"首元",glove:"手袋",pin:"ピン",stitch:"刺しゅう"}],
  ["道具", {acc:"小物",back:"背中",carry:"手に持つ物",headlamp:"ヘッドライト"}],
  ["色", {top:"上着の色",pants:"ボトムスの色",shoes:"靴の色"}],
];
export const slotTitle=Object.assign({},...sections.map(s=>s[1]));
export const heading=slot=>sections.findIndex(([,group])=>Object.hasOwn(group,slot));
export const ident=(slot,i)=>LOOK_PARTS[slot][i].key||slot+"."+(LOOK_PARTS[slot][i].id||i);
export const outfitGroup=o=>o.group||(o.id.startsWith("ainu-")?"アイヌの装い":"定番");
export function fabrics(i){
  const o=LOOK_PARTS.outfit[i];
  return [["基本の配色",...(o.swatch||OUTFIT_COLORS[o.id])],...(OUTFIT_VARIANTS[o.id]||[])];
}
function setKeys(look,values,canWear){
  for(const [slot,id] of Object.entries(values)){
    const i=LOOK_PARTS[slot].findIndex(item=>item.id===id||item.name===id);
    if(i>=0 && canWear(LOOK_PARTS[slot][i]))look[slot]=i;
  }
}
export function recolor(look,recipe,canWear=()=>true){
  const [,top,pants,shoes]=recipe;
  setKeys(look,{top,pants,shoes},canWear);
}
// 一式だけを選ぶときも、顔立ち・髪・眼鏡はその人のまま。
export function fit(look,slot,i,mode="set",canWear=()=>true){
  look[slot]=i;
  const item=LOOK_PARTS[slot][i];
  if(slot==="outfit"&&mode!=="single"){
    const recipe=fabrics(i)[0];
    recolor(look,recipe,canWear);
    if(mode==="colors")return;
    const [,,,,hat="none",acc="none",boots="shoes"]=recipe;
    for(const s of ["hat","acc","boots","headlamp",...scissorSlots])if(s!=="face")look[s]=0;
    setKeys(look,{hat,acc,boots,...item.wear},o=>canWear(o)||item.gift&&o.gift===item.gift);
    return;
  }
  if(!i)return;
  const old=overlapSlot(LOOK_PARTS.acc[look.acc]?.id);
  if(slot==="acc"&&old)look[old]=0;
  if(slot===old)look.acc=0;
}

// 見本の画像集。各服につき1枚、靴や髪はその部分を寄って撮った1枚。
export const partShots=[];
const small=new Map();
for(const [slot,items] of Object.entries(LOOK_PARTS)){
  if(slot==="outfit"||items[0].c)continue;
  items.forEach((o,i)=>{
    if(o.legacy || o.id==="none"&&slot!=="face")return;
    small.set(ident(slot,i),partShots.length);
    partShots.push({slot,i});
  });
}
export const stripSize=(clothes)=>[10,Math.ceil((clothes?LOOK_PARTS.outfit.length:partShots.length)/10)];
export function clothingArt(key){
  const part=key.split(".")[0];
  if(!Object.hasOwn(LOOK_PARTS,part))return "";
  const i=LOOK_PARTS[part].findIndex(o=>o.key===key);
  return i<0?"":silhouette(part,i);
}
export function silhouette(slot,i){
  const clothes=slot==="outfit",n=clothes?i:small.get(ident(slot,i));
  if(n==null)return "";
  const [cols,rows]=stripSize(clothes);
  const start=100*(n%cols)/(cols-1),top=100*Math.floor(n/cols)/(rows-1);
  return `<i aria-hidden="true" class="wd-card-illustration ${clothes?"wd-full":"wd-part"}" style="background-size:${cols*100}% ${rows*100}%;background-position:${start}% ${top}%"></i>`;
}
