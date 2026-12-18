// 一つの服に重ねるもの。色と解放の情報はゲームと無関係に照合できる一覧の側で持つ。
import * as THREE from "three";
import {tint,sew} from "./studio.js";
import {wearSlots} from "./field-gear.js";
const skirts=new Set(["school","swift","dirndl","kilt","trumpet"]);
const outfits={
  ox:["oxford"],shroud:["hood"],gilet:["zipper","breast","cargo","loop"],bib:["bib"],
  stole:["weaveCape"],down:["puff","turtleneck","puffZip"],bolero:["haori"],
};
const hue=(a,b)=>new THREE.Color(a).lerp(b,.2);
export function tailorStyle(look,cut,base){
  const {outer,bottom,glove,neck,back,carry,pin,stitch}=Object.fromEntries(
    Object.keys(wearSlots).map(k=>[k,wearSlots[k][look[k]]]));
  const isSkirt=skirts.has(bottom.id);
  const patterns=look.bottom ? (isSkirt?[bottom.id]:[]) : cut.skirt;
  const legShape=look.bottom&&!isSkirt ? bottom.id : cut.bottom||"straight";
  const colors=(item)=>tint(item.cloth||base[0],base[9],base[10],base[8],base[11],
    item.edge||"#edd79c",base[12],base[13]);
  const hemColors=isSkirt?tint(base[9],base[9],base[10],base[8],base[11],base[3],base[12],base[13]):base;
  const arm=outer.id==="stole"?{...cut,bicep:"capeArm",wrist:null}:cut;
  const layer=look.outer?outfits[outer.id]:null;
  function dress(model,top){
    if(!cut.replace)sew(model,"body",top,1,cut.fabric);
    const over=new Set(layer??[]);
    for(const key of cut.front){
      if(over.has(key))continue;
      const covers=["gilet","down","stole","bib"].includes(outer.id);
      if(covers&&!cut.replace&&!["crew","turtleneck","scrubV"].includes(key))continue;
      if(look.neck&&["bow","tie","halfKnot"].includes(key))continue;
      if(look.back&&["hood","cape","pouchBag"].includes(key))continue;
      if(outer.id==="ox"&&["lapel","turtleneck","scrubV","kimono","shortCollar","halfKnot","mandarin","hood","sailorNeck"].includes(key))continue;
      sew(model,key,top,1,cut.fabric);
    }
    if(layer){
      const ink=colors(outer);
      if(outer.id==="gilet"||outer.id==="down"){
        ink[0]=hue("#40594b",base[0]);ink[1]=hue("#263b32",base[1]);
        sew(model,"body",ink,1,cut.fabric).scale.set(1.04,1.003,1.06);
      }else if(outer.id==="bib")ink[13]=hue("#88623a",base[9]);
      else if(outer.id==="bolero")ink[3]=base[9];
      for(const key of layer){
        const m=sew(model,key,ink,1,cut.fabric);
        if(outer.id==="gilet"||outer.id==="down")m.scale.set(1.04,1.003,1.06);
        if(outer.id==="bib")m.scale.set(1.04,1.003,1.08);
      }
    }
  }
  function gear(model,arms,accessory){
    if(look.neck){
      const ink=colors(neck);
      if(neck.id==="goldGlass")ink[4]=ink[0];
      const m=sew(model,neck.model,ink,1,neck.id==="berry"?"knit":"");
      if(cut.replace||look.outer)m.scale.z=1.14;
    }
    if(look.back){
      const ink=colors(back);
      const extra=outer.id==="shroud"||outer.id==="stole"||cut.front.includes("hood") ? .048 : .004;
      if(back.model!=="satchel")sew(model,"straps",ink).scale.z=1.11;
      const bag=sew(model,back.model,ink,1,"cotton");
      if(back.model!=="satchel")bag.position.z=extra;
      // かばんの表面にある平らなところ。肩掛けは横、図面筒は筒の軸に沿って縫い付ける。
      const tab={
        ruck:[0,1.070,.334,.82],basket:[0,1.117,.324,1,0,.132],
        satchel:[-.002,.971,.257,.56],fieldBag:[-.089,1.002,.318,.62],
        case:[0,1.194,.289,.68,-.60],
      }[back.model];
      if(tab){
        tab[2]+=bag.position.z;
        model.userData.stitchTab=tab;
      }
      if(back.id==="trek")sew(model,"matRoll",ink).position.z=extra;
      if(back.id==="ruck")sew(model,"ruckTop",ink).position.z=extra;
    }
    for(let i=0;i<arms.length;i++){
      if(look.glove)sew(arms[i].userData.elbow,glove.model,colors(glove),i?1:-1,"knit");
    }
    if(look.pin){
      const m=sew(model,pin.model,colors(pin));
      // 胸の布、タオル、肩ひもの留め金で取付面を変える。鉛筆や地図はふさがない。
      if(look.back&&back.model!=="satchel"){
        m.position.set(.149,1.295,-.195);
      }else if(cut.scarf&&!look.neck&&!look.outer){
        m.position.set(.124,1.304,-.164);
      }else{
        const band=neck.id==="berry"||neck.id==="amulet"||accessory==="stethoscope";
        const across=accessory==="ainu-tamasai";
        const pocket=cut.front.some(k=>["toolLoop","document","mandarin"].includes(k));
        const side=pocket&&!across&&!band&&!look.outer?-1:1;
        const thick=cut.front.some(k=>["breast","lapel","sash","haori","puff","under","bib","patchPocket"].includes(k));
        const depth=outer.id==="bib" ? .171 : outer.id==="gilet" ? .164 : outer.id==="down" ? .159 :
          outer.id==="bolero"||cut.replace||thick||cut.front.includes("shortCollar") ? .151 : .141;
        m.position.set(side*(across||band ? .144 : .126),across?1.236:1.296,-depth);
        m.rotation.y=-.164*side;
      }
    }
    if(look.stitch){
      for(const key of ["border",stitch.model]){
        const m=sew(arms[1],key,colors(stitch));
        m.position.set(cut.sleeve==="wide" ? .097 : arm.bicep==="capeArm" ? .107 : .08,-.112,-.031);
        m.rotation.y=-1.22;
        m.scale.setScalar(.86);
      }
    }
    if(look.carry){
      const held=sew(arms[1].userData.elbow,carry.model,colors(carry));
      held.userData.keepColor=true;
      return held;
    }
  }
  return {patterns,legShape,arm,hemColors,glove:glove.model,dress,gear};
}
const hairMap={
  short:"sideLocks",long:"longLocks",tied:"ponytail",middle:"splitLocks",
  loose:"swept",knot:"looseBun",bob:"pageBoy",braids:"braids",curls:"curls",
};
export function sewHair(model,style,hatId,ink){
  let part=hairMap[style];
  if(!part)return;
  if(hatId!=="none"&&!["crownlet","stargaze","flower"].includes(hatId)&&["looseBun","curls","swept","splitLocks"].includes(part)){
    part=style==="knot"?"ponytail":"sideLocks";
  }
  sew(model,part,ink).position.y=1.652;
}
export function sewHat(model,item,palette){
  const {model:key,cloth,edge}=item;
  const ink=tint(cloth||palette[0],palette[9],palette[10],palette[8],palette[11],edge||palette[1]);
  const cap=sew(model,key,ink,1,key==="heather"?"knit":"wool");
  cap.position.y=1.652;
  if(item.id==="chief")sew(model,"capBand",ink).position.y=1.645;
}
