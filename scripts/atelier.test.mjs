import test from "node:test";
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import { newClothes,collectionGroups } from "../src/characters/collection.js";
import { wearSlots,overlapSlot } from "../src/characters/field-gear.js";
import { packOutfit,readOutfit,validDress,tailoringFields } from "../src/characters/dress-code.js";
import { cleanStyle } from "../src/community/activity.js";
import { product,products,clothing,exchange,owns,giftNote } from "../src/progress/keepsakes.js";
import { honours,validHonours } from "../src/progress/honours.js";
import { checkSection } from "../src/progress/save-data.js";
import { closetKey,validLook,validCloset,fittingNotes,outfitsBySeason } from "../src/progress/wardrobe-record.js";

test("衣装見本の寸法が保存番号を含む全衣装の行数と一致する",()=>{
  // OUTFITS の先頭57枠は従来の服25着と追加の32枠。非表示の旧番号も詰めない。
  const rows=Math.ceil((57+newClothes.length)/10);
  const sheet=readFileSync(new URL("../assets/ui/wardrobe.webp",import.meta.url));
  assert.equal(sheet.toString("ascii",12,16),"VP8X");
  assert.equal(sheet.readUIntLE(24,3)+1,96*10);
  assert.equal(sheet.readUIntLE(27,3)+1,138*rows,"fitting-room.mjs で衣装見本の画像を更新してください");
});

test("new outfits have unique cuts, old accessories only replace the slot they occupy",()=>{
  assert.deepEqual(collectionGroups.map(g=>newClothes.slice(0,100).filter(item=>item.group===g).length),[20,15,15,15,20,10,5]);
  assert.deepEqual(newClothes.slice(100).map(c=>c.gift),["season.spring","season.summer","season.autumn","season.winter"]);
  assert.equal(new Set(newClothes.map(o=>o.id)).size,104);
  const cut=o=>JSON.stringify({...o.pattern,inks:null});
  assert.equal(new Set(newClothes.map(cut)).size,104);
  assert.equal(new Set(clothing.map(o=>o.key)).size,clothing.length);
  assert.equal(overlapSlot("binoculars"),"neck");
  assert.equal(overlapSlot("bugnet"),"back");
  assert.equal(overlapSlot("umbrella"),"carry");
  assert.equal(overlapSlot("mask"),undefined);
});
test("all clothing and accessory bits survive transfer, previous styles remain playable",()=>{
  const slots=Object.fromEntries(tailoringFields.map(([k,b])=>[k,Array.from({length:2**b},()=>({}))]));
  for(const [k,items] of Object.entries(wearSlots))assert.ok(items.length<=slots[k].length);
  const max=Object.fromEntries(tailoringFields.map(([k,b])=>[k,2**b-1]));
  for(const look of [max,{...max,outfit:128},...tailoringFields.map(([key])=>({...max,[key]:0}))]){
    const code=packOutfit(look);
    assert.equal(code.length,19);
    assert.equal(validDress(code),true);
    const decoded={};
    assert.ok(readOutfit(code,decoded,slots));
    assert.deepEqual(decoded,look);
    for(const base of ["jui","shoku","junkan","kango"]){
      const wire=base+"~"+code;
      assert.equal(cleanStyle(wire),wire);
      assert.equal(validLook(wire),true);
    }
  }
  for(const style of ["junkan","shoku~134302a10","jui~110321080012","kango~"+packOutfit({outfit:46,acc:20})]){
    assert.equal(cleanStyle(style),style);
    assert.equal(validLook(style),true);
  }
  for(const code of ["v"+"z".repeat(18),"A".repeat(19),"~","v"+"0".repeat(17),"v"+"0".repeat(19),null]){
    assert.equal(validDress(code),false);assert.equal(cleanStyle("jui~"+code),"jui");
  }
  assert.equal(validLook("junkan~123abc123~"),false);
});
test("season and favorites round-trip separately from the current outfit",()=>{
  const map=new Map();
  const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const previous=globalThis.localStorage;
  try {
    globalThis.localStorage=storage;
    storage.setItem("rakuno-wardrobe-presets",JSON.stringify([{title:"旧版の服",style:"kankyo"}]));
    const notes=fittingNotes(),style="kango~"+packOutfit({outfit:156,pin:6,stitch:11});
    assert.ok(notes.add("式服",style));
    assert.ok(!notes.add(" 式服 ",style));
    assert.ok(notes.toggle("outfit.graduate"));
    for(const k in outfitsBySeason)assert.ok(notes.season(k,style));
    assert.ok(checkSection(closetKey,storage.getItem(closetKey)));
    assert.equal(storage.getItem("avatarStyle"),undefined);
    const restored=fittingNotes();
    assert.equal(restored.presets[0].title,"旧版の服");
    assert.ok(restored.stars.has("outfit.graduate"));
    assert.ok(restored.remove(restored.presets[1]));
    assert.ok(restored.toggle("outfit.graduate"));
    assert.equal(fittingNotes().stars.size,0);
    assert.equal(fittingNotes().presets.length,1);
    assert.equal(fittingNotes().seasons.spring,style);
    assert.equal(validCloset({seasons:{fall:style},stars:[]}),false);
    assert.equal(validCloset({seasons:{summer:"garbage"},stars:[]}),false);
  }finally{if(previous===undefined)delete globalThis.localStorage;else globalThis.localStorage=previous;}
});
test("only the listed cost is charged once, including after a restart",()=>{
  const a=honours({});
  const first=product("outfit.rowing");
  assert.equal(first.price,50);
  a.data.totals.names=40;
  assert.equal(exchange(a,first.key),false);
  assert.equal(a.points,40);
  a.data.totals.names=50;
  assert.ok(exchange(a,first.key));
  assert.equal(a.points,0);
  a.data.totals.names=300;
  const b=honours({raw:structuredClone(a.data)});
  assert.ok(owns(b,first));assert.ok(validHonours(b.data));
  for(const key of [first.key,"outfit.unknown","toString","outfit.trekker",null])assert.equal(exchange(b,key),false);
  assert.equal(b.points,250);
  for(const item of products)assert.ok([10,20,30,40,50,60,100,150].includes(item.price));
});
test("legacy achievements with a zero date release gifts at no cost",()=>{
  const a=honours({});
  const vest=product("outfit.birderVest"),jacket=product("outfit.beetle");
  assert.equal(owns(a,vest),false);assert.equal(owns(a,jacket),false);
  a.data.earned["birds.20"]=0;a.data.earned["insects.50"]=0;
  assert.ok(owns(a,vest)&&owns(a,jacket));
  assert.match(giftNote(a,vest.gift),/20/);
  const knit=product("outfit.capm");
  a.data.levels.Fungi=3;
  assert.ok(!owns(a,knit));
  a.data.levels.Fungi=4;
  assert.ok(owns(a,knit));
  assert.equal(a.points,0);
});

import {stationery,paperShelves,speciesPatch,validBinding,bindingOf,neatTitle} from "../src/progress/paper-stock.js";
import {browse,departments} from "../src/shiori/catalog.js";

test("all goods are offered once and a legacy binding can be opened and written again",()=>{
  const free=honours({});
  const offered=Object.keys(departments).flatMap(section=>browse(free,section));
  assert.equal(new Set(offered.map(o=>o.key)).size,offered.length);
  assert.deepEqual(new Set(offered),new Set([...clothing,...stationery.filter(o=>!!o.gift||!!o.price)]));
  assert.ok(offered.every(o=>product(o.key)===o));
  assert.equal(browse(free,"paper","owned").length,0);
  const old={pattern:"Plantae",spine:"bark",clasp:"leather"};
  const binding={...old,fabric:"maple",page:"ハシブトガラス",title:"冬の散歩",sticker:"blue",ribbon:"night"};
  for(const b of [{},old,binding])assert.ok(checkSection("walk-notes-v1",JSON.stringify({binding:b})));
  assert.ok(validBinding(bindingOf(binding)));
  assert.deepEqual(bindingOf(binding,{canWear:o=>owns(free,o),canVisit:()=>false}),{...old,title:binding.title,page:""});
  assert.equal(validBinding({...binding,stamp:"/image.png"}),false);
  assert.equal(checkSection("walk-notes-v1",JSON.stringify({binding:{clasp:77}})),false);
  assert.equal(neatTitle("  <葉っぱと羽>   "),"葉っぱと羽");
  assert.deepEqual(speciesPatch("シラカンバ","Plantae"),speciesPatch("シラカンバ","Plantae"));
  assert.notEqual(speciesPatch("シラカンバ","Plantae").key,speciesPatch("ダケカンバ","Plantae").key);
  assert.ok(paperShelves.sticker.every(o=>o.price===10));
  assert.ok(paperShelves.patch.every(o=>o.price===30));
  assert.ok(paperShelves.ribbon.every(o=>o.price===20||o.gift));
  assert.ok(paperShelves.fabric.every(o=>o.price===60||o.gift));
});
