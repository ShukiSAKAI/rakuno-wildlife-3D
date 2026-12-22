import {icon,illustratedIcon} from "../ui/icons.js";
import {photoLicense,pictureRights} from "./records.js";
export const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const attr = (cmd,val="")=>'data-wx="'+esc(cmd)+'" data-v="'+esc(val)+'"';
export const button = (cmd,val,label,cls="",props="") => `<button type="button" ${attr(cmd,val)} class="wx-btn ${cls}" ${props}>${esc(label)}</button>`;
export const row = (cmd,val,label,note="",glyph="book",meta="") =>
  `<button type="button" class="wx-row" ${attr(cmd,val)}>${illustratedIcon(glyph)}<span><b${cmd==="recall"?" data-keep-original":""}>${esc(label)}</b>${note?`<small${cmd==="areaHint"||cmd==="note"?" data-keep-original":""}>${esc(note)}</small>`:""}</span>${meta?`<em>${esc(meta)}</em>`:""}<i aria-hidden="true"></i></button>`;
export const heading = (label,glyph="leaf")=>`<h3 class="wx-heading">${illustratedIcon(glyph)}${esc(label)}</h3>`;
export const back = (key,label="戻る",v="")=>`<button type="button" ${attr(key,v)} class="wx-back">${icon("back")}${esc(label)}</button>`;
export const help = label=>`<p class="wx-help">${esc(label)}</p>`;
export const actions = (...items)=>`<div class="wx-actions">${items.join("")}</div>`;
export function photo(o,opts={}) {
  if (!o || !photoLicense(o)) return `<span class="wx-no-photo">${icon("photo")} 写真を伏せています</span>`;
  const url=opts.large?o.photo.replace("/small/","/medium/").replace("/small.","/medium."):o.photo;
  const loading=opts.large||opts.urgent?'loading="eager" fetchpriority="high"':'loading="lazy"';
  return `<img class="wx-pic" ${loading} decoding="async" src="${esc(url)}" alt="${esc(opts.mask ? "写真の一部分" : o.name)}" />`;
}
const sourceLink=(href,label)=>`<a target="_blank" rel="noopener noreferrer" href="${esc(href)}">${esc(label)}</a>`;
// 名前の分からない写真にも、撮影者と利用条件を付ける。
function sourceText(o, rights, caption) {
  if (!rights) return "";
  const id=o.photo.split("/").at(-2);
  return `${sourceLink("https://www.inaturalist.org/photos/"+id,caption)} <bdi translate="no">${esc(rights.author)}</bdi> · ${sourceLink(rights.url,rights.label)}`;
}
export const photoSource=(o, caption="写真")=>sourceText(o,pictureRights(o),caption);
// 探している名前を伏せるときも、利用条件と撮影者は示す。元写真と記録へのリンクは発見後に出す。
export function clueSource(o,partial=false) {
  const r=photoLicense(o);
  return r ? `<span class="wx-credit">写真${partial?"（一部）":""} <bdi translate="no">${esc(r.author)}</bdi> · ${sourceLink(r.url,r.label)}</span>` : "";
}
function creditLine(o, rights, partial=false) {
  const source=sourceText(o,rights,"写真");
  return source ? `<span class="wx-credit">${source}${partial ? "<span>（部分）</span>" : ""} · ${sourceLink("https://www.inaturalist.org/observations/"+o.id,"観察記録")}</span>` : "";
}
export const credit = (o,partial=false) => creditLine(o,photoLicense(o),partial);
export function credits(items, rightsOf=photoLicense, hidden=null) {
  const seen=new Set(), list=[];
  for (const o of items) {
    if (!o || seen.has(o.id)) continue;
    const rights = rightsOf(o);
    if (!rights) continue;
    seen.add(o.id);
    list.push(hidden?.(o) ? clueSource(o) : creditLine(o,rights));
  }
  return list.length ? `<details class="wx-sources"><summary>写真の出典と利用条件</summary>${list.join("")}</details>` : "";
}
export const dateLabel = day=>typeof day==="string" && /^\d{4}-\d{2}-\d{2}$/.test(day)?day.replaceAll("-","/"):"日付不明";
export const timeLabel = time => new Date(time).toLocaleTimeString("ja-JP",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:"Asia/Tokyo"});
export const empty = text=>`<p class="wx-empty">${esc(text)}</p>`;
export const options = (list,selected) => list.map(([v,n])=>`<option value="${esc(v)}"${String(v)===String(selected)?" selected":""}>${esc(n)}</option>`).join("");
export const choose = (label,id,list,selected)=>`<label class="wx-select"><span>${esc(label)}</span><select data-wx-input="${id}">${options(list,selected)}</select></label>`;
// 固定した照準ではブラウザのカレンダーを指せない。年月日と時分を野帳の選択欄に分ける。
const two=n=>String(n).padStart(2,"0");
export function dayLimits(ym,min,max){
  const [y,m]=ym.split("-").map(Number);
  const end=new Date(Date.UTC(y,m,0)).getUTCDate();
  return [min.startsWith(ym)?Number(min.slice(-2)):1,max.startsWith(ym)?Number(max.slice(-2)):end];
}
export function when(label,id,value,min="",max="") {
  const date=!!min;
  const input=`<input data-wx-input="${id}" type="${date?"date":"time"}" value="${esc(value)}"${date?` min="${min}" max="${max}"`:""}`;
  if(!globalThis.document?.pointerLockElement)return `<label class="wx-select">${esc(label)}${input}></label>`;
  const select=(key,a,b,v)=>`<select aria-label="${key}">${options(Array.from({length:b-a+1},(_,i)=>[two(i+a),two(i+a)+key]),two(v))}</select>`;
  let fields;
  if(date){
    const [y,m,d]=value.split("-").map(Number);
    fields=select("年",+min.slice(0,4),+max.slice(0,4),y)+select("月",1,12,m)+select("日",1,31,d);
  }else{
    const [h,m]=value.split(":").map(Number);
    fields=select("時",0,23,h)+select("分",0,59,m);
  }
  return `<fieldset class="wx-when"><legend>${esc(label)}</legend>${input} hidden>${fields}</fieldset>`;
}
export function setWhen(box) {
  const field=box.querySelector("input"), list=[...box.querySelectorAll("select")];
  if(field.type==="time"){field.value=list.map(s=>s.value).join(":");return;}
  const [year,month,day]=list;
  const fit=(select,first,last)=>{
    select.value=two(Math.min(last,Math.max(first,+select.value)));
    for(const o of select.options)o.disabled=+o.value<first||+o.value>last;
  };
  const {min,max}=field;
  fit(month,min.startsWith(year.value)?+min.slice(5,7):1,max.startsWith(year.value)?+max.slice(5,7):12);
  fit(day,...dayLimits(year.value+"-"+month.value,min,max));
  field.value=list.map(s=>s.value).join("-");
}
export function figure(o,desc="",translatedDate="") {
  if (!o) return empty("この写真は現在表示できません。");
  const translated=translatedDate?' data-keep-original':"";
  return `<figure class="wx-figure"><button type="button" ${attr("zoom",o.id)}>${photo(o,{large:true})}</button><figcaption><b${translated}>${esc(desc||o.name)}</b><small${translated}>${esc(translatedDate||dateLabel(o.date)+" 観察")}</small>${credit(o)}</figcaption></figure>`;
}
