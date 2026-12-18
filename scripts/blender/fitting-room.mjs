// プレビューのゲームと同じ画面で静止画を撮る。学類6枚と着替え用2枚を一括で作り直せる。
import { AVATAR_STYLES, LOOK_PARTS, encodeLook, decodeLook } from "../../src/characters/models.js";
import { partShots, stripSize, fit, ident } from "../../src/characters/fitting.js";
import { makeStills } from "../../src/characters/stills.js";
import { openTrunk } from "../../src/characters/studio.js";
if(!await openTrunk())throw Error("衣装を用意できませんでした");

export function fittingRoom(renderer) {
  const stills=makeStills(renderer,336,480);
  const closeUp=makeStills(renderer,236,236);
  function thumb(slot,i){
    const {look}=decodeLook("jui");
    fit(look,"outfit",0);
    look.top=2;
    look.pants=11;
    look.shoes=2;
    fit(look,slot,i);
    const id=LOOK_PARTS[slot][i].id;
    const back=slot==="back"||slot==="acc"&&["backpack","dipnet","bugnet"].includes(id)||id.startsWith("ribbon")||id==="tied"||id==="braids";
    const region={
      hat:[0,1.82,.72],headlamp:[0,1.73,.55],face:[0,1.70,.54],glasses:[0,1.70,.54],hair:[0,1.73,.64],
      outer:[0,1.14,.90],bottom:[0,.60,.99],boots:[0,.215,.53],neck:[0,1.22,.59],
      glove:[-.268,.85,.33],pin:[-.145,1.29,.16],stitch:[.027,1.294,.16],
      back:[0,1.15,.86],carry:[-.30,.84,.56],acc:[0,1.16,1.0],
    }[slot];
    const shot={
      acc:{
        mask:[0,1.68,.56],bowtie:[0,1.37,.42],notebook:[-.28,.81,.54],
        whisk:[-.25,.89,.87],"watering-can":[-.30,.83,.72],stethoscope:[0,1.21,.54],
        "bird-plush":[-.345,.83,.72],"ainu-tamasai":[0,1.23,.69],binoculars:[0,1.18,.57],
        "ainu-tekunpe":[-.27,.89,.44],"ainu-saranip":[-.26,.89,.68],pouch:[.13,1,.57],camera:[0,.99,.89],
        spoon:[-.33,.85,.63],magnifier:[-.34,.90,.67],
      },
      hat:{chef:[0,1.92,.88],feather:[0,1.91,.9],antlers:[0,1.91,.9],"rabbit-knit":[0,1.94,.94],
        shampoo:[0,1.82,.92],crown:[0,1.89,.82]},
      hair:{twintails:[0,1.65,.69],long:[0,1.65,.73]},
      outer:{shroud:[0,1.29,.88],ox:[0,1.29,.65]},carry:{flag:[-.31,1.06,.89]},
    }[slot]?.[id]||region;
    const style=encodeLook("junkan",look);
    if(["umbrella","staff","drone","dipnet","bugnet"].includes(id))return stills.take(style,back?2:0);
    return closeUp.take(style,slot==="stitch"?1:back?2:0,shot);
  }
  const make=(width,height)=>Object.assign(document.createElement("canvas"),{width,height});
  function strip(clothes){
    const [cols,rows]=stripSize(clothes);
    const w=clothes?96:116,h=clothes?138:116;
    const sheet=make(w*cols,h*rows),pen=sheet.getContext("2d");
    pen.imageSmoothingQuality="high";
    const list=clothes?LOOK_PARTS.outfit.map((o,i)=>({slot:"outfit",i})):partShots;
    list.forEach(({slot,i},n)=>{
      const item=LOOK_PARTS[slot][i];
      if(item.legacy)return;
      const shot=clothes?stills.take(outfit(i)):thumb(slot,i);
      const [sw,sh]=[shot.width,shot.height];
      const k=Math.min((w-4)/sw,(h-4)/sh);
      pen.drawImage(shot,0,0,sw,sh,n%cols*w+(w-sw*k)/2,Math.floor(n/cols)*h+(h-sh*k)/2,sw*k,sh*k);
    });
    return sheet.toDataURL("image/webp",.92);
  }
  function outfit(i){
    const {look}=decodeLook("junkan");
    fit(look,"outfit",i);
    return encodeLook("junkan",look);
  }
  function samples(){
    return Object.fromEntries(Object.keys(AVATAR_STYLES).map(id=>["outfit-"+id,stills.take(id).toDataURL("image/webp",.95)]));
  }
  return {samples,strip,release(){stills.release();closeUp.release();},keys:partShots.map(({slot,i})=>ident(slot,i))};
}
