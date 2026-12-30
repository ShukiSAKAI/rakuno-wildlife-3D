import {districts,district,miniModes,habitats,cleanFilter} from "./districts.js";
import {precisePin,passesFilter} from "./survey.js";
import {volumes,seasons} from "../progress/field-index.js";
import {photo,credit,esc,dateLabel} from "../exploration/elements.js";
import {icon} from "../ui/icons.js";
import {illustration} from "../ui/field-art.js";
import {askConfirm} from "../ui/confirm.js";

const progress={new:"未登録の種",record:"未収集の記録",more:"登録済みの別記録",have:"収集済み"};
const flagLabels={task:"案内のある依頼",fresh:"新着の葉",star:"お気に入り"};
const rankLabels={order:"目",family:"科",genus:"属"};
const names={near:"近くで表示",wide:"少し遠くから",off:"表示しない"};
const zoneNames=Object.fromEntries(districts.map(d=>[d.id,d.name]));
const groupsOf=(source,field,values)=>{
  const rows=new Set();
  for(const data of source) {
    const value=data[field];
    if(value&&(!values||values.every(([k,v])=>!v||v===data[k])))rows.add(value);
  }
  return [...rows].sort((a,b)=>a.localeCompare(b,"ja"));
};
const named=values=>Object.fromEntries(values.map(v=>[v,v]));
const dateOptions=(ids,suffix)=>Object.fromEntries(ids.map(v=>[v,v+suffix]));
const percent=(n,m)=>m?Math.round(n*100/m):0;
const tag=(n,m,key)=>`<span class="at-meter"><span>${key}　<b>${n}</b> / ${m}</span><i>${percent(n,m)}％</i><progress max="${Math.max(1,m)}" value="${n}"></progress></span>`;
const stamp=(done,visited)=>done?"全記録":visited?"踏破":"未訪問";
const choice=(k,values,selected,hint="すべて")=>`<select name="${k}" aria-label="${esc(hint)}">
  <option value="">指定なし</option>${Object.entries(values).map(([value,text])=>
    `<option value="${esc(value)}"${selected===value?" selected":""}>${esc(text)}</option>`).join("")}</select>`;
const filterName=f=>[
  progress[f.progress],...[...Object.keys(flagLabels)].filter(k=>f[k]).map(k=>flagLabels[k]),volumes[f.group],f.order,f.family,f.genus,
  zoneNames[f.zone],habitats[f.place],seasons[f.season],f.month&&f.month+"月",f.year&&f.year+"年",f.level&&"難度"+f.level,
].filter(Boolean).join("・");

function districtsPage({atlas}){
  const visited=Object.keys(atlas.data.visits).length;
  return `<div class="at-intro"><b>散歩の地図　${visited} / ${districts.length}</b>
    <p>まだの場所には件数を、歩いた場所には分類ごとの分布を記します。</p></div>
    <div class="at-places">${districts.map(d=>{
      const r=atlas.summary(d.id),done=atlas.data.completed[d.id];
      return `<button type="button" data-next="${d.id}">
        <img src="assets/ui/${d.view}.webp" alt="" loading="lazy">
        <span><strong>${d.name}</strong>
        ${r.visited?tag(r.owned,r.total,"写真"):`<small>${r.names}種 ・ ${r.total}件</small>`}</span>
        <em class="at-stamp${done?" at-done":r.visited?" at-seen":""}">${stamp(done,r.visited)}</em></button>`;
    }).join("")}</div>`;
}
function districtPage({atlas,tasks},id){
  const d=district(id),r=atlas.summary(id);
  const status=stamp(atlas.data.completed[id],r.visited);
  const active=tasks.filter(t=>!t.hidden&&t.locate&&t.records.some(o=>atlas.details.get(o.id)?.zone===id));
  const highest=Math.max(1,...r.season);
  return `<div class="at-page">
    <figure class="at-art">
      <img src="assets/ui/${d.view}.webp" alt="">
      <figcaption>${icon(d.icon)}<strong>${d.name}</strong><em>${status}</em></figcaption>
    </figure>
    <p>${d.note}</p>
    <div class="at-actions">
      <button type="button" data-focus="${id}">${icon("map")} 地図で見る</button>
      <button type="button" data-route="${id}" class="at-primary">${icon("walk")} ここへ歩く</button>
    </div>
    <div class="at-info">${tag(r.registered,r.names,"登録種")}${tag(r.owned,r.total,"写真")}</div>
    <p>まだ開いていない写真　<b>${r.total-r.found}件</b></p>
    <h4>記録された季節</h4>
    <div class="at-hist">${r.season.map((n,i)=>`<button type="button" data-time="${i}" ${n?"":"disabled"}>
      <span>${seasons[i]}</span><i style="--h:${n/highest}"></i><small>${n}件</small></button>`).join("")}</div>
    ${r.visited?`<h4>分類で探す</h4><div class="at-choices">${Object.entries(r.groups).map(([k,n])=>
      `<button type="button" data-only="${k}">${volumes[k]}　${n}件</button>`).join("")}</div>`:
      '<p class="at-guide">この場所を歩くと、踏破の切手と分類ごとの件数が加わります。</p>'}
    ${active.length?`<h4>このあたりの依頼</h4><p>${active.map(t=>esc(t.who)+" ・ "+esc(t.name)).join("<br>")}</p>`:""}
    <p class="at-guide">色の広がりは分類ごとのおおよその範囲です。写真を開いた地点には丸い印が付きます。</p>
  </div>`;
}
function recordPage({leaves,atlas,desk,who,where,requests,canRequest},o){
  const row=atlas.details.get(o.id);
  const registered=leaves.registered(o.name);
  const {person,active,busy}=desk(o);
  const personText=person?esc(who(person))+"（"+esc(where(person))+"）":"シオリさん";
  const take=!registered&&person&&!active&&!busy&&canRequest()&&!requests.full(o)&&leaves.entry("seen",o);
  return `<div class="at-page">
    <figure class="at-photo">${photo(o,{large:true})}<figcaption>${credit(o)}</figcaption></figure>
    <h3>${esc(o.name)}</h3>
    <p>${dateLabel(o.date)} の記録　${zoneNames[row.zone]}・${habitats[row.place]}</p>
    <p>${registered?"野帳に登録済み":(active?"依頼中　":"相談先　")+personText}</p>
    <div class="at-actions">
      ${take?`<button type="button" data-take="${o.id}">${icon("quest")} この一枚で受ける</button>`:""}
      <button type="button" data-route="${o.id}" class="at-primary">${icon("walk")} ここへ歩く</button>
    </div>
  </div>`;
}
function miniPage({atlas,requests}){
  const {mini,names:label}=atlas.data;
  const marks={auto:"compass",walk:"boot",search:"lens",tasks:"quest",group:"meet",off:"tree"};
  const radio=(key,k,text,desc,hit)=>`<button type="button" data-pref="${key}" data-value="${k}" aria-pressed="${hit}">
    ${key==="mini"?illustration(marks[k]):""}<span><b>${text}</b>${desc?`<small>${desc}</small>`:""}</span>${hit?icon("check"):""}</button>`;
  return `<div class="at-page"><h4>右上の小さな地図</h4>
    <div class="at-pref">${Object.entries(miniModes).map(([k,text])=>radio("mini",k,text,{
      auto:"仲間・依頼・探す条件に合わせて切り替える",walk:"看板や知り合い、見つけた写真の位置",search:"歩いた場所の分布と見つけた写真",
      tasks:"依頼人とヒントの範囲",group:"ほかの人と集合の目印",off:requests.touch?"散歩メニューの「学内地図」から再表示できます":"Nキーで全体図から再表示できます",
    }[k],(requests.touch && document.documentElement.dataset.miniSize==="off"?"off":mini)===k)).join("")}</div>
    <h4>写真の下の名前</h4>
    <div class="at-pref">${Object.entries(names).map(([k,text])=>radio("names",k,text,"",label===k)).join("")}</div>
    <p class="at-guide">名前を伏せる依頼では、近づいても名札が付きません。</p></div>`;
}
export function atlasNotes(ctx){
  const panel=ctx.root.querySelector("#bm-notes"),title=ctx.root.querySelector(".bm-head b");
  const base=title.innerHTML;
  const stack=[];
  const snapshot=()=>ctx.survey();
  const find=s=>panel.querySelector(s);
  let page=null,options=null,pause="";
  function updateFormPause() {
    const message=Object.keys(page.form).length ? pause : "";
    const notice=find(".at-pause");
    notice.hidden=!message;
    notice.textContent=message;
    find("[data-apply]").textContent=message ? "再開後に反映" : "地図に反映";
  }
  function setPause(message,hasFilter) {
    pause=message;
    const notice=ctx.root.querySelector("#bm-filter-pause");
    const shown=hasFilter ? message : "";
    const resized=!notice.hidden || !!shown;
    notice.hidden=!shown;
    notice.textContent=shown;
    if (page?.kind==="filters") updateFormPause();
    return resized;
  }
  const active=()=>!panel.hidden;
  function clear(){
    page=null;options=null;stack.length=0;
    panel.hidden=true;panel.replaceChildren();title.innerHTML=base;
    ctx.root.classList.remove("at-reading");
  }
  function back(){
    if(!stack.length){clear();return;}
    page=stack.pop();
    render();
  }
  function open(kind,value){
    const snap=snapshot();
    if(kind==="district"&&!district(value))return false;
    if(kind==="record"){
      const o=snap.leaves.index.byId.get(+value);
      if(!o || !precisePin(o,ctx.state(o),snap.allowed(o)))return false;
    }
    if(page){page.top=panel.scrollTop;stack.push(page);}
    page={kind,value,top:0};
    if(kind==="filters")page.form=cleanFilter(value||snap.atlas.data.filter);
    panel.hidden=false;ctx.root.classList.add("at-reading");ctx.root.scrollTop=0;
    render();
    return true;
  }
  const ranks=["group","order","family","genus"];
  function filterPage(snap){
    const {atlas,leaves}=snap,f=page.form;
    options??=leaves.index.list.filter(snap.allowed).map(o=>atlas.details.get(o.id));
    const source=options;
    const detailed=page.detailed??ranks.slice(1).some(k=>!!f[k]);
    const field=(key,label,values)=>`<label><span>${label}</span>${choice(key,values,f[key],label+"を指定しない")}</label>`;
    const toggle=(k,label)=>`<button type="button" data-check="${k}" aria-pressed="${!!f[k]}">${f[k]?icon("check"):""}${label}</button>`;
    const kv=(k,keys)=>field(k,rankLabels[k],named(groupsOf(source,k,keys.map(p=>[p,f[p]]))));
    const items=atlas.data.saved;
    return `<form class="at-page at-form">
      ${items.length?`<div class="at-presets"><h4>保存した条件</h4>${items.map((v,i)=>`<div>
      <button type="button" data-use="${i}">${esc(filterName(v))}</button>
      <button type="button" data-remove="${i}" aria-label="保存した条件「${esc(filterName(v))}」を削除">${icon("close")}</button>
      </div>`).join("")}</div>`:""}
      <h4>${illustration("book")}野帳と照らし合わせる</h4>
      <div class="at-choices">${Object.entries(progress).map(([v,k])=>
        `<button type="button" data-mode="${v}" aria-pressed="${v===f.progress}">${k}</button>`).join("")}</div>
      <div class="at-choices">${Object.entries(flagLabels).map(([k,v])=>toggle(k,v)).join("")}</div>
      <h4>${illustration("map")}場所と時期</h4>
      <div class="at-columns">
        ${field("zone","場所",zoneNames)}${field("place","環境",habitats)}
        ${field("season","記録の季節",seasons)}${field("month","観察月",dateOptions(Array.from({length:12},(_,i)=>i+1),"月"))}
        ${field("year","観察年",dateOptions(groupsOf(source,"year"),"年"))}
        ${field("level","探しにくさ",{1:"1 ・ 見つけやすい",2:"2",3:"3",4:"4",5:"5 ・ 目印は1つ"})}
      </div>
      <h4>${illustration("tree")}生き物の仲間</h4>
      <div class="at-columns at-taxa">
        ${field("group","分類",volumes)}
        <button type="button" data-taxonomy aria-expanded="${detailed}" aria-controls="at-taxonomy">
          ${detailed?"目・科・属をたたむ":ranks.slice(1).some(k=>f[k])?"目・科・属を指定中":"目・科・属で絞る"}</button>
      </div>
      <div id="at-taxonomy" class="at-columns" ${detailed?"":"hidden"}>
        ${kv("order",["group"])}${kv("family",["group","order"])}${kv("genus",["group","order","family"])}
      </div>
      <details class="at-guide"><summary>探しにくさと写真の縁</summary>
        <p>探しにくさはゲーム内の目印の数で決まります。写真の縁は1が白、2～3が緑、4～5が二重です。</p></details>
      <p class="at-guide">景色の季節は変わりません。班で遊ぶ間と練習中は条件を休み、名前を伏せた依頼は絞り込みから外します。</p>
      <div class="at-form-actions"><div class="at-pause" role="status" hidden></div>
        <div role="status" class="at-count"></div>
        <div class="at-actions">
          <button type="button" data-clear>解除</button>
          <button type="button" data-save>保存</button>
          <button type="button" data-apply class="at-primary">地図に反映</button>
        </div>
      </div></form>`;
  }
  function recompute(snap,message=""){
    const {form:f}=page;
    const n=snap.leaves.index.list.filter(o=>snap.allowed(o)&&passesFilter(f,snap.atlas.details.get(o.id),ctx.state(o))).length;
    const enabled=!!Object.keys(f).length;
    find("[data-save]").disabled=!enabled||!n;
    find("[data-apply]").disabled=enabled&&!n;
    updateFormPause();
    find(".at-count").textContent=message||(n?"全季節の対象　"+n+"件":"該当する記録がありません");
  }
  function render(message=""){
    const snap=snapshot(),{kind,value}=page;
    title.textContent={districts:"エリア",district:"エリアの記録",filters:"探す条件",mini:"ミニマップ",record:"見つけた写真"}[kind];
    if(kind==="districts")panel.innerHTML=districtsPage(snap);
    if(kind==="district")panel.innerHTML=districtPage(snap,value);
    if(kind==="filters"){panel.innerHTML=filterPage(snap);recompute(snap,message);}
    if(kind==="mini")panel.innerHTML=miniPage(snap);
    if(kind==="record")panel.innerHTML=recordPage(snap,snap.leaves.index.byId.get(+value));
    panel.scrollTop=page.top;
  }
  panel.onchange=e=>{
    if(!e.target.matches("select")||page?.kind!=="filters")return;
    page.top=panel.scrollTop;
    const f=page.form,key=e.target.name;
    if(e.target.value)f[key]=e.target.value;else delete f[key];
    if(ranks.includes(key)){
      for(const k of ranks.slice(ranks.indexOf(key)+1))delete f[k];
      render();
      find('select[name="'+key+'"]')?.focus({preventScroll:true});
    }else recompute(snapshot());
  };
  panel.onclick=async e=>{
    const btn=e.target.closest("button");
    if(!btn||!active())return;
    const d=btn.dataset,snap=snapshot(),{atlas}=snap;
    page.top=panel.scrollTop;
    if(d.next)return open("district",d.next);
    if(d.only||d.time)return open("filters",{zone:page.value,...(d.only?{group:d.only}:{season:d.time})});
    if(d.focus){clear();ctx.focus(d.focus);return;}
    if(d.route){clear();ctx.route(d.route);return;}
    if(d.take){
      const o=snap.leaves.index.byId.get(+d.take);
      if(o)snap.requests.take(o);
      ctx.changed();render();
      find('[data-pref="'+d.pref+'"][data-value="'+d.value+'"]')?.focus({preventScroll:true});
      return;
    }
    if(d.pref){
      atlas.set({[d.pref]:d.value});
      if(d.pref==="mini")ctx.miniChanged?.(d.value);
      ctx.changed();render();
      find('[data-pref="'+d.pref+'"][data-value="'+d.value+'"]')?.focus({preventScroll:true});
      return;
    }
    if(page.kind!=="filters")return;
    let message="";
    if(d.taxonomy!=null)page.detailed=find("#at-taxonomy").hidden;
    else if(d.use!=null){
      page.form={...atlas.data.saved[d.use]};
      page.detailed=undefined;
    }else if(d.remove!=null){
      const selected=atlas.data.saved[d.remove];
      if(!selected || !await askConfirm({title:"保存した条件を削除しますか？",
        body:filterName(selected)+"\n野帳や地図に反映した条件は変わりません。",ok:"削除する",danger:true}))return;
      if(!btn.isConnected || atlas.data.saved[d.remove]!==selected)return;
      atlas.set({saved:atlas.data.saved.filter((_,i)=>i!==+d.remove)});
      message="保存した条件を削除しました";
    }
    else if(d.clear!=null||d.apply!=null){
      atlas.set({filter:d.apply==null?{}:page.form});
      clear();ctx.changed(true);return;
    }
    else if(d.save!=null)message=atlas.addPreset(page.form)?"この条件を保存しました":"保存は5件までです。使わない条件を外してください。";
    else if(d.check){if(page.form[d.check])delete page.form[d.check];else page.form[d.check]="1";}
    else if(d.mode){if(page.form.progress===d.mode)delete page.form.progress;else page.form.progress=d.mode;}
    render(message);
    const key=Object.keys(d)[0];
    const again=[...panel.querySelectorAll("button")].find(b=>b.dataset[key]===d[key]);
    (again||find("[data-clear]"))?.focus({preventScroll:true});
    if(d.taxonomy!=null&&page.detailed){
      const columns=find("#at-taxonomy"),actions=find(".at-form-actions");
      const limit=Math.min(panel.getBoundingClientRect().bottom,actions.getBoundingClientRect().top);
      if(columns.getBoundingClientRect().bottom>limit) find(".at-taxa").scrollIntoView({block:"start",behavior:"instant"});
      page.top=panel.scrollTop;
    }
  };
  for(const b of ctx.root.querySelectorAll("[data-atlas]"))b.onclick=()=>open(b.dataset.atlas);
  return {open,clear,back,active,setPause};
}
