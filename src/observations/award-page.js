import {volumes} from "../progress/field-index.js";
import {shelves,kindTitles} from "../progress/achievements.js";
import {account,mementos,fields,fieldTarget,incomeSources} from "../progress/honours.js";
import {districts} from "../map/districts.js";
import {esc} from "../exploration/elements.js";
import {icon,illustratedIcon} from "../ui/icons.js";

const count=o=>Object.keys(o).length;
const bar=(v,max)=>`<progress value="${Math.min(max,v)}" max="${Math.max(1,max)}"></progress>`;
const heading=(title,symbol)=>`<h3>${illustratedIcon(symbol)}${title}</h3>`;
const way=(key,glyph,name,note,info="")=>`<button type="button" data-award="${key}" class="aw-way">
  ${illustratedIcon(glyph)}<span><b>${name}</b><small>${note}</small></span>${info?`<em>${info}</em>`:""}<i></i></button>`;
const tally=(title,n,m,label)=>`<div class="aw-axis"><span>${title}</span><b>${n} <small>/ ${m}${label}</small></b>${bar(n,m)}</div>`;
const fieldIcon={Aves:"bird",Mammalia:"fox",Herps:"frog",Insecta:"bug",Arachnida:"spider",Fungi:"mushroom",Other:"snail",Plantae:"leaf"};
const collected=a=>a.rows.filter(v=>v.done).length;
export function legacyAward(a){
  const earlier=a.data.legacy;
  if(!earlier)return "";
  return `<div class="aw-history">
    <div>${icon("medal")}<b>これまでの散歩の記録</b></div>
    <p>${earlier.names}種と写真${earlier.records}件を引き継ぎました。実績${earlier.awards}件、調査ポイント${earlier.points}点を受け取りました。</p>
    <button type="button" data-award="wallet">内訳を見る</button><button type="button" data-aw-read>しまう</button>
  </div>`;
}
export function awardEntry(a){
  const {rank,c,atlas,people,contacts,count:n}=a.metrics;
  const closeness=people.filter(v=>v>=3).length;
  const next=mementos.find(([goal])=>goal>n && goal<=c.species.total);
  return `<section class="aw">
    <div class="aw-pass"><i>${illustratedIcon("medal")}</i><span><small>調査員ランク</small>
      <strong>${rank.name}</strong>${a.label?`<b>${esc(a.label)}</b>`:""}</span>
      <button type="button" data-award="wallet"><b>${a.points.toLocaleString("ja")} 点</b><small>調査ポイント</small></button></div>
    ${rank.goal?`<p class="aw-next">次は「${rank.next}」　${rank.last?"全種登録":`あと${Math.max(0,rank.goal-c.species.got)}種`}</p>`:""}
    <div class="aw-axes">
      ${tally("登録した種",c.species.got,c.species.total,"種")}
      ${tally("集めた記録",c.records.got,c.records.total,"件")}
    </div>
    <details class="aw-progress"><summary>熟練度・場所・なかよし</summary>
    <div class="aw-axes">
      ${tally("分類の熟練度",Object.values(a.data.levels).reduce((s,n)=>s+n,0),count(c.volume)*fields.length,"段階")}
      ${tally("調査を終えた場所",count(atlas.data.completed),districts.length,"か所")}
      ${tally("なかよし",closeness,contacts,"人")}
    </div>
    <p>同じ人に3回報告すると、なかよしになります。</p></details>
    <div class="aw-ways">
      ${way("shelves","medal","実績と称号",a.label?"今の称号　"+esc(a.label):"獲得した称号を一つ選ぶ",collected(a)+" / "+a.rows.length)}
      ${way("field","leaf","分類の熟練度","8つの巻と分野別のごほうび")}
      ${way("gifts","gift","節目の記念品",next?`${next[0]}種で${next[2]}`:a.metrics.full?"全種登録の記念":"全種登録で特別な一冊")}
      ${way("wallet","book","調査ポイント","受け取った点数と交換の記録",a.points+"点")}
    </div></section>`;
}
function groupPage(a){
  const {c}=a.metrics;
  return heading("分類の熟練度","leaf")+`<p>それぞれの巻の登録種数が増えると、記念品とポイントが届きます。写真が追加された後も、いったん届いた品は手元に残ります。</p>
    <div class="aw-kinds">${Object.entries(volumes).map(([id,name])=>{
      const b=c.volume[id];
      const level=a.data.levels[id]||0;
      if(!b?.total&&!level)return "";
      return `<details><summary>${icon(fieldIcon[id])}<span><b>${name}</b>${bar(b?.got||0,b?.total||1)}</span>
        <em>${b?.got||0} / ${b?.total||0}種</em></summary>
        ${fields.map(([pct,text],i)=>`<div class="aw-field ${level>i?"aw-got":""}">
          <i>${level>i?icon("check"):""}</i><span>${pct}％・${fieldTarget(b?.total||0,i)}種</span><b>${i===1?"称号「"+kindTitles[id][1]+"」":text}</b><small>${10*(i+1)}点</small></div>`).join("")}
        <button type="button" data-award="list/kind">${icon("medal")} 分類ごとの実績を開く</button></details>`;
    }).join("")}</div>`;
}
function gifts(a){
  const {c}=a.metrics;
  return heading("節目の記念品","gift")+`<p>登録した種の数に応じて、自動で受け取ります。衣装は着替えで、野帳の飾りは表紙から選べます。</p>
    ${mementos.filter(([n,key])=>n===Infinity||n<=c.species.total||a.has(key)).map(([n,key,name])=>{
      const done=a.has(key);
      return `<div class="aw-gift ${done?"aw-got":""}"><i>${icon(done?"check":"gift")}</i><span>${n===Infinity?"全種":n+"種"}</span>
      <b>${name}</b><small>${done?"受取済み":n===Infinity?"":`あと${n-c.species.got}種`}</small></div>`;
    }).join("")}`;
}
function wallet(a,product){
  const {spent,gained,points}=account(a.data);
  const rows=(title,values)=>`<h4>${title}</h4><dl>${values.map(([name,v])=>`<div><dt>${esc(name)}</dt><dd>${v}点</dd></div>`).join("")}</dl>`;
  return heading("調査ポイント","book")+
    `<div class="aw-balance"><span>使えるポイント</span><strong>${points.toLocaleString("ja")}点</strong></div>
    <p>初めて登録した種は10点、同じ種の別の記録は4点。一種の記録をすべて集めると、さらに2点です。</p>
    <p>シオリさんのところで、服や野帳の飾りと交換できます。使ってもランクは下がりません。</p>
    ${rows("もらったポイント　"+gained+"点",Object.entries(incomeSources).map(([key,label])=>[label,a.data.totals[key]||0]))}
    ${spent?rows("交換した品　"+spent+"点",Object.entries(a.data.purchases).reverse().map(([key,p])=>[product?.(key)?.name||"交換済みの品",p])):""}`;
}
function shelvesPage(a){
  const rows=a.rows;
  return heading("実績と称号","medal")+`<p>実績を達成すると、同じ名前の称号が届きます。好きな称号を選ぶと野帳とプロフィールに付きます。</p>
    <div class="aw-selected"><b>${esc(a.label)||"称号は付けていません"}</b>
    ${a.label?`<button type="button" data-title="">外す</button>`:""}
    <label><input type="checkbox" data-title-hide ${a.data.hide?"checked":""}>オンラインでは称号を隠す</label></div>
    <div class="aw-ways">${way("list/won","star","獲得した称号","新しく届いた順",collected(a)+"件")}
      ${Object.entries(shelves).map(([key,[label,glyph]])=>{
        const r=rows.filter(v=>v.group===key),closest=r.filter(v=>!v.done).sort((a,b)=>b.value/b.target-a.value/a.target)[0];
        return way("list/"+key,glyph,label,!closest?"すべて達成":key==="secret"?"見つけてからのお楽しみ":closest.what,r.filter(v=>v.done).length+" / "+r.length);
      }).join("")}
    </div>`;
}
function achievementsPage(a,key,number){
  const won=key==="won";
  const [label,glyph]=won?["獲得した称号","medal"]:shelves[key];
  const rows=won?a.rows.filter(v=>v.done).sort((x,y)=>a.data.earned[y.id]-a.data.earned[x.id]):a.rows.filter(v=>v.group===key);
  const page=+number||0,pages=Math.ceil(rows.length/18);
  return heading(label,glyph)+`<p>${rows.length?"達成した項目を押して、称号を付け替えられます。":"まだ称号がありません。最初の一種を報告してみよう。"}</p>
    <div class="aw-list">${rows.slice(page*18,page*18+18).map(({title,what,done,id,value,target,unit})=>{
      const hide=key==="secret"&&!done,selected=a.data.title===id;
      const note=hide?"ヒントが隠れています":`${what}　${target}${unit}`;
      return `<button type="button" data-title="${id}" aria-pressed="${selected}" ${!done?"disabled":""}>
        <i>${icon(done?"medal":"lock")}</i><span><b>${hide?"？？？":title}</b>
        <small>${note}</small></span>${hide?"":`<em>${selected?"使用中":done?"使う":value+" / "+target}</em>`}</button>`;
    }).join("")}</div>
    ${pages>1?`<div class="aw-pages">
      <button type="button" data-award="list/${key}/${page-1}" ${page?"":"disabled"}>前へ</button> ${page+1} / ${pages}
      <button type="button" data-award="list/${key}/${page+1}" ${page+1<pages?"":"disabled"}>次へ</button></div>`:""}`;
}
export function awardPage(a,path,product){
  const [kind,key,page]=path.split("/");
  return `<section class="aw">${kind==="field"?groupPage(a):kind==="wallet"?wallet(a,product):
    kind==="gifts"?gifts(a):kind==="shelves"?shelvesPage(a):achievementsPage(a,key,page)}</section>`;
}
