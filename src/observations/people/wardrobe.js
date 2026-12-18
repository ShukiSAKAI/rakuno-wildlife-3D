import {decodeLook,encodeLook,LOOK_PARTS} from "../../characters/models.js";
import {fit} from "../../characters/fitting.js";

// 人物ごとに、髪・髪色・肌色・目もと、春夏秋冬の服、目印の色、持ち物、普段の仕草を決める。
// 犬がお話しする場合は、いっしょに歩く飼い主の服装。シオリさんのケープはこれまでどおり。
function person(hair,hairC,skin,face,clothing,color,gear={},habit="") {
  const [spring,summer,autumn,winter]=clothing.split(" ");
  return {hair,hairC,skin,face,spring,summer,autumn,winter,color,gear,habit};
}
export const fittings={
  minori:person(11,2,0,4,"youngleaf salopette harvest quilted","若葉",{hat:"crownlet",back:"basket"},"note"),
  sora:person(10,0,1,2,"birderVest route packs alpine","湖",{back:"ruck",stitch:"feather"},"scope"),
  koharu:person(4,1,2,1,"seven fairy beetle frost","桜",{back:"frame",pin:"petal"},"root"),
  kenta:person(0,2,3,5,"fieldvest clinic grove tracking","常緑",{back:"fieldBag",glasses:2},"photo"),
  rin:person(8,0,0,0,"lake ripple frog powder","青緑",{boots:"boots",carry:"shallow"}),
  yui:person(9,3,1,3,"letters blossom patio duffle","木の実",{hat:"crownlet",back:"satchel"},"note"),
  aki:person(12,1,1,0,"cloud dawn stadium quilted","空色",{back:"case"},"photo"),
  kou:person(0,1,2,4,"plot grain coverall powder","麦",{hat:"straw",boots:"boots"},"root"),
  kaede:person(2,0,1,3,"window herbarium maple frost","れんが",{glasses:1,frame:1,back:"satchel"},"note"),
  shii:person(5,1,0,2,"capm shade acorn duffle","くるみ",{hat:"clover",back:"spore"},"root"),
  tsubasa:person(13,1,2,1,"aerial route traverse alpine","深藍",{back:"fieldBag"},"scope"),
  hibari:person(8,2,2,4,"meadow grain cable powder","麦",{hat:"straw",neck:"glass",back:"basket"}),
  ageha:person(1,0,0,1,"blossom yellowWing peacock duffle","藤",{hat:"crownlet",pin:"petal"},"photo"),
  hotaru:person(4,0,0,5,"frog stream lake alpine","薄荷",{back:"frame",headlamp:1,carry:"lamp"}),
  haruto:person(10,2,2,0,"practice dairy paddock tracking","深藍",{boots:"boots",acc:2}),
  yuki:person(11,1,0,1,"snowhare rowing snow shima","生成り",{back:"satchel",neck:"blue"}),
  sakura:person(6,2,1,0,"daisy bloom shawl frost","桜",{pin:"petal",back:"case"},"note"),
  morio:person(13,0,0,2,"track route plot powder","オレンジ",{glasses:2,frame:0,back:"case"},"note"),
  midori:person(2,1,3,5,"grove herbarium tracking frost","オリーブ",{back:"ruck",glove:"wrist"},"root"),
  seseri:person(9,0,1,4,"frog reed stream coat","若葉",{glasses:1,frame:4,boots:"boots"},"photo"),
  nagi:person(5,0,1,5,"alpine birderVest traverse powder","青緑",{hat:"birder",back:"fieldBag"},"scope"),
  tsumugi:person(1,1,0,4,"acorn reed capm quilted","きつね",{back:"spore",hat:"atlas"},"root"),
  kai:person(0,0,3,2,"ranger traverse tracking mountain","茶",{back:"trek",carry:"staff",boots:"hiker"}),
  hatano:person(12,2,1,3,"salopette meadow plot coat","きつね",{pin:"clubleaf",hat:"workcap"},"chat"),
  takumi:person(10,1,2,5,"window pollen harvest alpine","オリーブ",{carry:"pocketBook",glasses:2,frame:1}),
  nana:person(9,1,1,1,"pasture meadow cable quilted","麦",{back:"ruck",stitch:"sun"},"scope"),
  shizuku:person(2,0,1,2,"ripple stream reed frost","湖",{boots:"boots",pin:"sky"},"note"),
  yuto:person(0,2,3,4,"hoodie track denim powder","常緑",{hat:"cap",neck:"blue"}),
  akane:person(1,2,0,3,"window picnic maple duffle","木の実",{back:"satchel",hat:"crownlet"}),
  ren:person(13,1,1,2,"bench rowing alpine coat","深藍",{hat:"flatCap",back:"fieldBag"}),
  maron:person(4,2,2,1,"dairy patio shawl duffle","きつね",{back:"ruck",stitch:"paw"}),
  kuro:person(0,0,2,3,"track striped traverse powder","青緑",{hat:"workcap",glasses:2}),
  ryo:person(10,0,3,0,"dawn route plot mountain","くるみ",{hat:"bush",back:"ruck",neck:"glass"}),
  nishimura:person(0,1,1,2,"pasture grain route quilted","オリーブ",{glasses:1,frame:2,hat:"straw"},"note"),
  mitsuki:person(8,0,1,4,"checkSkirt letters cable frost","藤",{back:"case",pin:"petal"},"note"),
  hayate:person(10,2,3,5,"traverse dawn ranger alpine","れんが",{back:"trek",boots:"hiker",neck:"ticket"}),
  saki:person(11,0,0,4,"painter patio loom duffle","藤",{hat:"clover",back:"case"},"note"),
  kanata:person(13,2,2,3,"trench window tracking coat","ベージュ",{hat:"flatCap",back:"fieldBag"},"photo"),
  jiro:person(0,5,3,2,"denim coverall work quilted","くるみ",{hat:"workcap",glasses:2,frame:1},"bench"),
  daichi:person(12,0,2,4,"fleet track stadium alpine","青緑",{hat:"cap",shoes:"白"}),
  haru:person(5,3,1,4,"bench striped hoodie powder","れんが",{glasses:1,frame:1},"bench"),
  aoi:person(1,1,1,5,"sunset reed dawn frost","山ぶどう",{back:"fieldBag"},"photo"),
  fukuro:person(10,0,0,3,"hoot grove spider coat","深藍",{headlamp:1,carry:"lamp",pin:"sky"}),
  hinata:person(2,2,0,1,"cardigan striped hoodie duffle","木の実",{back:"satchel",pin:"petal"}),
  taiga:person(0,1,3,1,"stadium track denim powder","湖",{hat:"cap",back:"ruck"},"scope"),
  minoru:person(0,5,2,0,"work plot ranger mountain","オリーブ",{hat:"workcap",boots:"boots",glove:"shortGlove",neck:"ticket"}),
  ayane:person(9,0,2,2,"beetle youngleaf work frost","れんが",{back:"frame",glasses:2},"root"),
  souta:person(12,1,3,3,"salopette shade harvest quilted","常緑",{hat:"straw",boots:"boots"}),
  higashino:person(13,0,1,4,"lake stream frog powder","湖",{boots:"boots"},"photo"),
  goro:person(0,2,2,5,"coverall farrier work mountain","オレンジ",{boots:"boots",hat:"workcap",glove:"shortGlove"}),
  shion:person(10,1,0,5,"coffee birderVest window coat","くるみ",{back:"fieldBag"},"photo"),
  yuzu:person(8,1,0,3,"blossom daisy cardigan duffle","麦",{back:"ruck",stitch:"paw",pin:"petal"}),
  sagisawa:person(13,5,1,3,"labcoat clinic labcoat trench","生成り",{glasses:2,frame:1,neck:"ticket"},"note"),
  mori:person(12,5,3,2,"grove ranger tracking mountain","常緑",{glasses:1,frame:1,hat:"flatCap",neck:"glass",carry:"staff"}),
  mizuki:person(8,5,1,5,"trench route lake coat","湖",{glasses:3,frame:2,back:"case",neck:"ticket"},"chat"),
  oki:person(10,5,2,3,"suit window trench quilted","深藍",{glasses:1,frame:3,hat:"flatCap",pin:"oldGold"},"bench"),
  taikai:person(13,2,1,1,"route fleet stadium powder","湖",{hat:"workcap",pin:"debut",carry:"flag"}),
  quiz_guide:person(5,0,0,1,"letters picnic shawl duffle","山ぶどう",{glasses:1,frame:3,carry:"pocketBook"}),
  tag_guide:person(10,1,1,4,"track fleet stadium alpine","常緑",{hat:"atlas",neck:"blue",pin:"debut"}),
  reika:person(9,0,0,5,"grove herbarium acorn frost","れんが",{glasses:2,frame:4,back:"case"},"note"),
  isao:person(0,1,2,3,"safety plot traverse quilted","麦",{hat:"atlas",glasses:2,carry:"pocketBook",neck:"ticket"}),
  lina:person(12,2,4,4,"letters patio window duffle","翡翠",{hat:"crownlet",back:"case"},"note"),
  wakaba:person(2,0,2,3,"work coverall orchard mountain","常緑",{hat:"workcap",neck:"ticket",glove:"shortGlove",boots:"boots"}),
  komaki:person(8,1,2,2,"labcoat clinic beetle coat","生成り",{glasses:1,frame:4,neck:"ticket"},"note"),
};

const index=new Map(Object.entries(LOOK_PARTS).map(([k,rows])=>[k,new Map(rows.flatMap((o,i)=>[[o.name,i],[o.id,i]]))]));
const select=(slot,v)=>typeof v==="number"?v:index.get(slot).get(v)??0;

export function residentLook(def,season,weather){
  const p=fittings[def.id];
  if(!p)return def.style;
  const {base,look}=decodeLook(def.style);
  const winter=season==="winter"||weather==="snow";
  const rain=weather==="rain";
  const outfit=rain?["rainbow","frog","traverse"][p.face%3]:winter?p.winter:p[season]||p.spring;
  fit(look,"outfit",select("outfit",outfit),"colors");
  Object.assign(look,{
    hat:0,acc:0,headlamp:0,boots:0,glasses:0,frame:0,
    top:select("top",p.color),hair:p.hair,hairC:p.hairC,skin:p.skin,face:p.face,
  });
  for(const [k,v] of Object.entries(p.gear))look[k]=select(k,v);
  if(rain){
    look.hat=select("hat",p.face%2?"atlas":"workcap");
    look.boots=select("boots","boots");
    if(winter)look.glove=select("glove","mitt");
  }else if(winter){
    look.glove=select("glove","mitt");
    look.hat=select("hat",["nordic","knit","den"][p.face%3]);
    if(!look.boots)look.boots=select("boots","hiker");
  }
  return encodeLook(base,look);
}

// 気温や雨で着替えた後も、いま会える人と同じ装いを手がかりにする。
export function appearance(n) {
  if(n.isDog)return n.def.breed==="corgi"?"飼い主と歩くコーギー":"飼い主と歩く犬";
  if(n.def.game==="guide")return "緑のケープと野帳かばん";
  const {look}=decodeLook(n.style);
  const item=key=>LOOK_PARTS[key]?.[look[key]]?.name;
  const accessory=["carry","hat","neck","back","glasses"].find(key=>look[key]>0&&item(key));
  return [item("outfit"),accessory&&item(accessory)].filter(Boolean).join("・");
}
