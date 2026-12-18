// 調査員証に使う番号と、手元の図鑑・装丁を対応付ける。公開情報から元の野帳を変更しない。
import {mediaOf,approvedPhoto,FIELD_NAMES} from "../exploration/records.js";
import {volumes} from "../progress/field-index.js";
import {steps} from "../progress/honours.js";
import {paperShelves} from "../progress/paper-stock.js";
import {awardNumber,cardFor} from "./card-publication.js";
import {BOOK_FIELDS} from "./activity.js";

export const localFields=Object.freeze({...Object.fromEntries(Object.keys(BOOK_FIELDS).map(k=>[k,true])),look:true});
export const fields=Object.keys(FIELD_NAMES);
export const shelves=Object.keys(volumes);
export const rankName=o=>steps[o.rank]?.[1]||"";
const tones=["green","paper","cow","brown"];
const parts=["fabric","spine","clasp","ribbon","patch","sticker","stamp"];

function packCover({color,binding,photo},allowed){
  const numbers=parts.map(slot=>paperShelves[slot].findIndex(o=>o.id===binding[slot])+1);
  const codes=[Math.max(0,tones.indexOf(color)),...numbers,fields.indexOf(binding.pattern)+1];
  if(photo&&allowed(photo)&&mediaOf(photo))codes.push(photo.id,mediaOf(photo));
  return codes;
}
export function unpackCover(numbers,get){
  if(!numbers)return null;
  const paper={pattern:fields[numbers[8]-1]};
  for(const [i,slot] of parts.entries())paper[slot]=paperShelves[slot][numbers[i+1]-1]?.id;
  const record=numbers.length===11?get(numbers[9]):null;
  return {paper,color:tones[numbers[0]],record:approvedPhoto(record,numbers[10])?record:null};
}

// 集計には体験会や開発用の見本を含めない。展示中の写真も、削除・差し替えがあれば非公開に戻す。
export function cardRecords(ctx,card,options,totals,get,badgeList){
  const {book}=ctx;
  const {scene,pose,color,pattern,field,hello}=card;
  const data={scene,pose,color,pattern,field,hello};
  if(options.look)data.buddy=ctx.buddy();
  if(!book.localProgress)return cardFor(data,{look:options.look});
  const a=book.honours, levels=shelves.map(k=>a.data.levels[k]||0);
  if(options.outings)data.outings=totals();
  if(options.title&&!a.data.hide&&a.label)data.award=awardNumber(a.data.title);
  if(options.count)data.count=book.bookCount();
  if(options.records)data.records=a.metrics.c.records.got;
  if(options.rank){
    data.rank=a.metrics.rank.index;
    if(a.has("id"))data.named=1;
  }
  if(options.cover)data.cover=packCover(book.cardCover(),ctx.allowed);
  if(options.volumes)data.volumes=levels.reduce((mask,v,i)=>v===5?mask|1<<i:mask,0);
  if(options.badges){
    const badges=book.badgeLevels();
    data.badges=Object.values(badges).filter(n=>n>0).length;
    data.pins=card.pins.map(([id])=>[id,badges[badgeList[id]?.id]]);
  }
  if(options.skills){
    data.levels=levels;
    const scores=book.notebook.study.scores();
    data.skills=fields.map((k,i)=>[i,scores[k]?.gathered,scores[k]?.compared,scores[k]?.recognized])
      .filter(a=>a.slice(1).some(Boolean));
  }
  if(options.favorite){
    const {leaves}=a.metrics;
    data.photos=card.photos.filter(([id,media])=>{
      const o=get(id);
      return approvedPhoto(o,media)&&leaves.available(o);
    });
  }
  return cardFor(data,options);
}
