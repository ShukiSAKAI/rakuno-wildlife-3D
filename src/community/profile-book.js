import {icon} from "../ui/icons.js";
import {esc,photo,credit} from "../exploration/elements.js";
import {volumes} from "../progress/field-index.js";
import {findPaper,imprints} from "../progress/paper-stock.js";
import {shelves,unpackCover} from "./card-records.js";

function jacket({paper,color,record}){
  const at=slot=>findPaper(slot,paper[slot]);
  const item=at("fabric"),ribbon=at("ribbon");
  const pins=["stamp","patch","sticker"].map(at).filter(Boolean);
  const imprint=pins.map(it=>`<i style="--dye:${it.tone}" title="${esc(it.name)}">${icon(it.glyph)}</i>`).join("");
  const motif=imprints[paper.pattern]||"leaf";
  const tone=at("spine")?.tone||"#253f32";
  const photoTile=record?`<button type="button" class="oc-window" data-ol="oc:pic/${record.id}">${photo(record,{urgent:true})}<b>${esc(record.name)}</b></button>`:icon(motif);
  const legacy={green:"いつもの深緑",brown:"茶色",paper:"白樺模様",cow:"牛柄"};
  const caption=[item?.name||legacy[color],at("spine")?.name,at("clasp")?.name,ribbon?.name,...pins.map(p=>p.name)].filter(Boolean);
  return `<figure class="oc-cover">
    <div class="oc-jacket oc-j-${color}" ${item?`data-fabric="${item.id}"`:""} style="--spine:${tone}">
      ${ribbon?`<i class="oc-ribbon" style="--dye:${ribbon.tone}"></i>`:""}
      <strong>いきもの野帳</strong>${photoTile}
      ${at("clasp")?`<i class="oc-clasp" style="--dye:${at("clasp").tone}"></i>`:""}
      <div>${imprint}</div>
    </div>
    <figcaption><b>表紙の仕立て</b><p>${caption.map(esc).join("・")}</p>${record?credit(record):""}</figcaption></figure>`;
}

export function bookPages(o,get,summary){
  const cover=unpackCover(o.cover,get);
  const collection=o.volumes!=null?shelves.filter((_,i)=>o.volumes&(1<<i)):null;
  const earned=collection?`<h3>完成した分冊</h3>
    ${collection.length?`<div class="oc-shelf">${collection.map(k=>`<span>${icon(imprints[k])}${volumes[k]}</span>`).join("")}</div>`:"<p>一冊目を調査中</p>"}`:"";
  const levels=o.levels?`<h3>分類ごとの成長</h3>
    <div class="oc-tracks">${shelves.map((k,i)=>`<div>${icon(imprints[k])}<b>${volumes[k]}</b>
      <span aria-label="5段階のうち${o.levels[i]}段階">${Array.from({length:5},(_,j)=>`<i class="${j<o.levels[i]?"marked":""}"></i>`).join("")}</span>
      <small>${o.levels[i]} / 5</small></div>`).join("")}</div>`:"";
  return `<div class="oc-book">${cover?jacket(cover):""}${summary}${earned}${levels}</div>`;
}
