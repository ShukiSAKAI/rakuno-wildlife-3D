import { writeProgress, unsaved } from "./write.js";
import { validDress } from "../characters/dress-code.js";

export const closetKey="walkCloset1",outfitsKey="rakuno-wardrobe-presets";
export const outfitsBySeason={spring:"春",summer:"夏",autumn:"秋",winter:"冬"};
export function validLook(v) {
  if(typeof v!=="string"||v.length>52)return false;
  const [base,code,...rest]=v.split("~");
  return rest.length===0&&["junkan","shoku","kankyo","joho","jui","kango"].includes(base)&&(code===undefined||validDress(code));
}
export function validCloset(v) {
  if(!Array.isArray(v?.stars)||v.stars.length>2000||!v.stars.every(s=>typeof s==="string"&&/^[\w.-]{1,80}$/.test(s)))return false;
  const seasons=v.seasons;
  return !!seasons && typeof seasons==="object"&&!Array.isArray(seasons)
    &&Object.entries(seasons).every(([k,code])=>Object.hasOwn(outfitsBySeason,k)&&validLook(code));
}
function read(key){
  try{return JSON.parse(unsaved()[key]??localStorage.getItem(key));}
  catch{return null;}
}
export function fittingNotes() {
  const raw=read(closetKey),old=read(outfitsKey);
  const notes=validCloset(raw)?raw:{stars:[],seasons:{}};
  const stars=new Set(notes.stars);
  const presets=Array.isArray(old)?old.filter(e=>typeof e?.title==="string"&&validLook(e.style)):[];
  const store=()=>writeProgress({[closetKey]:JSON.stringify({seasons:notes.seasons,stars:[...stars]})});
  const save=()=>writeProgress({[outfitsKey]:JSON.stringify(presets)});
  return {presets,stars,seasons:notes.seasons,
    toggle(key) {if(stars.has(key))stars.delete(key);else stars.add(key);return store();},
    season(k,code) {
      if(!Object.hasOwn(outfitsBySeason,k))return false;
      if(validLook(code))notes.seasons[k]=code;
      else if(!code)delete notes.seasons[k];
      else return false;
      return store();
    },
    add(title,style) {
      const name=String(title).trim();
      if(!name||name.length>24||!validLook(style)||presets.some(e=>e.title===name))return false;
      presets.push({title:name,style});
      return save();
    },
    remove(item) {
      const i=presets.indexOf(item);
      if(i===-1)return false;
      presets.splice(i,1);
      return save();
    },
  };
}
