// 同じ写真や記念品を保存し直さず、「集めた記録」を開いたときに組み立てる。
import {esc,photo,photoSource} from "../exploration/elements.js";
import {dateInJapan} from "../exploration/records.js";
import {fieldNotes,sourceLink,passage} from "../exploration/field-notes.js";
export {birdGroup} from "../exploration/field-notes.js";
import {icon} from "../ui/icons.js";
import {pageOf} from "./book-reader.js";
import {keepsake} from "./field-shelf.js";

const local=[
  ["エゾリス","冬の耳先の房毛を見てみよう。",fieldNotes.squirrel],
  ["エゾユキウサギ","雪の季節を白い毛で過ごす仲間。",fieldNotes.hare],
  ["キタキツネ","耳の裏と足先の色は？",fieldNotes.fox],
  ["エゾシカ","冬は何頭で歩いているかな？",fieldNotes.deer],
];
const head=(title,n,total)=>`<summary>${title}　${n} / ${total}種</summary>`;
const jump=(name,note,owned)=>`<button type="button" class="fl-link" ${owned?"data-field-note":"data-trace"}="${esc(name)}">
    ${icon(owned?"check":"search")} ${esc(name)}<small>${esc(note)}</small></button>`;
export function collectionThemes(leaves,allowed){
  const usable=name=>allowed(name)&&leaves.rows(name).length>0;
  const count=names=>names.filter(leaves.registered).length;
  const north=local.filter(([n])=>usable(n)),birds=passage.flatMap(p=>p.names).filter(usable);
  const choices=[
    ["似た横顔",fieldNotes.twins.names,"カラスのくちばしと額に注目。"],
    ["花を訪れる虫",["モンシロチョウ","セイヨウオオマルハナバチ"],"花を訪ねる虫。幼虫の食べ物や、生まれた場所はどうだろう？"],
    ["枝の先を見てみよう",["シラカンバ","ナナカマド","イタヤカエデ"],"同じ道を歩くたびに、葉や実の変化を見てみよう。"]
  ];
  return `<h4>テーマ別コレクション</h4><p>野帳に登録した種類に印が付きます。まだの種類からは、探す手がかりを開けます。</p>
    <div class="fl-themes">
    ${north.length?`<details open>${head("北海道らしい生き物",count(north.map(n=>n[0])),north.length)}
      ${north.map(([name,note])=>jump(name,note,leaves.registered(name))).join("")}
    ${Array.from(new Map(north.map(([,,n])=>[n.url,n])).values(),sourceLink).join("")}</details>`:""}
    ${birds.length?`<details>${head("渡り鳥",count(birds),birds.length)}
      <p>厚沢部町や札幌市の公園で紹介されている夏鳥・冬鳥や、渡りの途中で北海道に立ち寄る旅鳥です。学内の記録は何月にあるかな？</p>
      ${passage.map(({group,names})=>names.filter(usable).map(n=>jump(n,group,leaves.registered(n))).join("")).join("")}
      ${sourceLink(fieldNotes.migration)}${sourceLink(fieldNotes.winter)}${sourceLink(fieldNotes.passage)}</details>`:""}
    ${choices.map(([title,list,note])=>{
      const names=list.filter(usable);
      return names.length>1?`<details>${head(title,count(names),names.length)}<p>${note}</p>
        ${names.map(n=>jump(n,"",leaves.registered(n))).join("")}</details>`:"";
    }).join("")}
    </div>`;
}
export function firstCards(leaves,allowed){
  const names=new Set(),list=[];
  const rows=Object.entries(leaves.data.photos).filter(([,r])=>r.first).sort((a,b)=>b[1].t-a[1].t);
  for(const [id,r] of rows){
    if(names.has(r.name)||!allowed(r.name))continue;
    const o=leaves.index.byId.get(+id);
    if(!leaves.available(o)||o.name!==r.name)continue;
    names.add(r.name);
    list.push({o,t:r.t});
  }
  return list;
}
function card({o,t}) {
  return `<article>
    <button type="button" data-field-note="${esc(o.name)}">
    ${photo(o)}
      <strong>${esc(o.name)}</strong><small>${t?"登録　<time>"+dateInJapan(t).replaceAll("-","/")+"</time>":"最初の一枚"}</small>
    </button>
    <small translate="no">${photoSource(o,"写真")}</small>
  </article>`;
}
export function memoriesPage(leaves,allowed,tab,page,thanks) {
  const stamps=Object.keys(leaves.data.completed).filter(n=>allowed(n)&&leaves.registered(n))
    .sort((a,b)=>leaves.data.completed[b].t-leaves.data.completed[a].t||a.localeCompare(b,"ja"));
  const cards=firstCards(leaves,allowed);
  const list=tab==="cards"?cards:tab==="postage"?stamps:thanks;
  const {rows,pager}=pageOf(list,page,tab==="postage"?24:8);
  const select=(id,label,n)=>`<button type="button" class="fl-link" data-count-tab="${id}" aria-pressed="${tab===id}">${icon(id==="cards"?"photo":id==="postage"?"here":"gift")} ${label}<small>${n}件</small></button>`;
  let body;
  if(tab==="cards"){
    body=`<p>最初の一枚を確かめられる種類だけを載せています。写真を押すとその種のページを開きます。</p>
      <div class="fl-cards">${rows.map(card).join("")}</div>`;
  }else if(tab==="postage"){
    body=`<p>一種の写真をすべてそろえたときの記念切手です。</p>
      <div class="fl-postage">${rows.map(n=>`<button type="button" data-field-note="${esc(n)}">
        ${keepsake(n,leaves.index.volumesByName.get(n))}${esc(n)}</button>`).join("")}</div>`;
  }else{
    body=`<p>シオリさんに報告したお願いと、受け取ったお礼です。</p>${rows.map(r=>`<button type="button" data-request-thanks="${esc(r.id)}" class="fl-link">${icon("gift")} ${esc(r.title)}<small>${esc(r.label)}</small></button>`).join("")}
      <button type="button" class="fl-link" data-request-thanks="">${icon("quest")} メインのお願いを見る</button>`;
  }
  return `<h4>散歩の記念</h4><div class="fl-gift-menu">${select("cards","記念カード",cards.length)}${select("postage","野帳の記念切手",stamps.length)}${select("thanks","依頼のお礼",thanks.length)}</div>
    ${pager}${body}${!rows.length?'<p>集めたものがここに並びます。</p>':""}${pager}`;
}
