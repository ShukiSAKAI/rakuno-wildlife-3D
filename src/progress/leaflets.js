import {mediaOf,approvedPhoto} from "../exploration/records.js";
import {searchWord} from "./field-index.js";

export const albumLimit=24, pageLimit=24;
// アルバムには写真そのものを保存しない。写真の差し替えや非掲載があればページを伏せる。
const natural=x=>Number.isSafeInteger(x)&&x>0;
export const albumName=text=>Array.from(String(text??"").replace(/[\ud800-\udfff]/gu,"")
  .replace(/[\x00-\x1f\x7f<>]/gu,"").replace(/\s+/g," ").trim()).slice(0,24).join("");
export function validVolume(a){
  if(!a||typeof a.title!=="string"||a.title.length>300||!natural(a.made)||
      !Array.isArray(a.pages)||a.pages.length>pageLimit)return false;
  try{
    const t=decodeURIComponent(a.title);
    if(t!==albumName(t))return false;
  }catch{return false;}
  return new Set(a.pages.map(p=>p?.id)).size===a.pages.length &&
    a.pages.every(p=>p&&natural(p.id)&&natural(p.media)&&typeof p.show==="boolean");
}
export const volumeKey=id=>/^[1-9]\d{0,15}$/.test(id);
export function validAlbumKeys(table) {
  return !!table&&typeof table==="object"&&!Array.isArray(table)&&Object.keys(table).length<=albumLimit&&
    Object.keys(table).every(volumeKey);
}

export function leaflets(leaves,visible,commit,clock=Date.now){
  const all=leaves.data.albums;
  const get=key=>Object.hasOwn(all,key)?all[key]:null;
  const title=key=>decodeURIComponent(get(key)?.title||"")||"わたしのアルバム";
  const list=()=>Object.keys(all).sort((a,b)=>all[b].made-all[a].made);
  const allowed=o=>leaves.available(o)&&visible(o.name);
  const lookup=id=>leaves.index.byId.get(id);
  function find({query="",star=false}={}) {
    const word=searchWord(query);
    return Object.keys(leaves.data.photos).map(id=>lookup(+id)).filter(o=>allowed(o)&&
      (!star||leaves.data.favorites[o.name])&&(!word||leaves.index.words.get(o.name)?.includes(word)))
      .sort((a,b)=>leaves.data.photos[b.id].t-leaves.data.photos[a.id].t||a.id-b.id);
  }
  function rows(key,show=false){
    const pages=get(key)?.pages||[];
    return pages.flatMap((item,i)=>{
      if(show&&!item.show)return [];
      const o=lookup(item.id);
      const ok=allowed(o)&&approvedPhoto(o,item.media);
      if(show&&!ok)return [];
      return [{i,show:item.show,o:ok?o:null}];
    });
  }
  function save(){
    leaves.change();
    commit();
  }
  function create(title,ids,key){
    const previous=key?get(key):null;
    if(key?!previous:list().length>=albumLimit)return;
    const pages=previous?.pages||[];
    if(!Array.isArray(ids)||!ids.length||ids.length+pages.length>pageLimit||
        new Set([...ids,...pages.map(p=>p.id)]).size!==ids.length+pages.length)return;
    const photos=ids.map(lookup);
    if(!photos.every(allowed))return;
    if(!key){
      const made=clock();
      key=made;
      while(get(key))key++;
      all[key]={title:encodeURIComponent(albumName(title)),made,pages};
    }
    pages.push(...photos.map(o=>({id:o.id,media:mediaOf(o),show:false})));
    save();return String(key);
  }
  function edit(key,action,i,value){
    const a=get(key);
    if(!a)return false;
    const items=a.pages;
    if(action==="name"){
      const t=encodeURIComponent(albumName(value));
      if(t===a.title)return true;
      a.title=t;
    }else if(action==="erase")delete all[key];
    else{
      if(!Number.isInteger(i)||!items[i])return false;
      const here=items[i];
      if(action==="remove")items.splice(i,1);
      else if(action==="show"){
        if(!here.show&&!rows(key)[i].o)return false;
        here.show=!here.show;
      }else if(action==="before"||action==="after"){
        const to=i+(action==="before"?-1:1);
        if(!items[to])return false;
        [items[i],items[to]]=[items[to],items[i]];
      }else return false;
    }
    save();return true;
  }
  return {get,title,list,find,rows,create,edit};
}
