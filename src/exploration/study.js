import { row,button,attr,help,heading,back,actions,photo,figure,empty,credits,choose,esc,dateLabel } from "./elements.js";
import { illustration } from "../ui/field-art.js";
import { FIELD_NAMES,fieldOf,areaIndex,AREA_NAMES,monthOf,TITLES } from "./records.js";
import { unlocked,fieldStyle } from "./outfit.js";
import { createGuide } from "./guide.js";
import { t, speciesName } from "../locale/i18n.js";
import { nameMatches,lineagePages,lineageHint,fieldLocations,dayOfWeekStart,fieldCounts,obtained,monthSeries } from "./collections.js";
import { comparePage,compareAction,speciesLink,registeredRecord,openPair,firstSpread } from "./compare.js";
import {projectAction,projectPage} from "./project-page.js";

const backHome=()=>back("go","見比べる","study");
const collectNames=ctx=>Object.keys(ctx.book()).filter(n=>obtained(ctx.book(),n));
const candidates=ctx=>collectNames(ctx).map(n=>registeredRecord(ctx,n)).filter(Boolean);
const groupOptions=ctx=>{
  const keys=new Set(ctx.archive.visible().map(fieldOf));
  return Object.entries(FIELD_NAMES).filter(([key])=>keys.has(key));
};
const viewLink=(o,meta="")=>row("species",o.id,o.name,"","photo",meta);

function home(ctx) {
  const {state}=ctx, n=collectNames(ctx).length;
  const active=state.trail.location;
  const first=Object.values(state.pairs).find(p=>p?.letter && !p.answer && p.ids?.every(ctx.archive.item));
  return `<div class="wx-stripe wx-study">${illustration("compare")}<span><small>わたしの研究ノート</small><b>一枚のつづきを探そう</b></span></div>
    ${first?row("pair",first.ids.join(","),"シオリさんからの手紙","見開きに、気づいたことを書き足そう","chat"):firstSpread(ctx)}
    ${row("go","study/list","生き物から探す","月違いの写真・植物のしおり・実地メモ","photo",t("{n}種",{n}))}
    ${row("go","study/saved","残した見開き","二枚の写真と、気になったところ","book",t("{n}組",{n:Object.keys(state.pairs).length}))}
    ${row("go","study/spot","好きな場所の一年",active||"ひとつの場所を決めて、月ごとに集めよう","map")}
    ${row("go","study/family","名前の隣人","同じ科や属の仲間","tree")}
    ${row("go","study/projects","研究プロジェクト","写真を比べて報告を残す","telescope")}
    ${ctx.visits?.entry()||""}`;
}
function listing(ctx) {
  const query=ctx.query||"",field=ctx.filterField||"all";
  const list=candidates(ctx).filter(o=>(field==="all" || fieldOf(o)===field) && nameMatches(o.name,query));
  list.sort((a,b)=>ctx.archive.of(b.name).length-ctx.archive.of(a.name).length || a.name.localeCompare(b.name,"ja"));
  const offset=Math.max(0,Math.min(ctx.offset||0,Math.floor((list.length-1)/16)*16));
  const visible=list.slice(offset,offset+16), book=ctx.book(), shown=[];
  return `${backHome()}${heading("登録した生き物","photo")}
    <label class="wx-select">和名<input data-wx-input="speciesQuery" value="${esc(query)}" maxlength="40" placeholder="一部だけでも"></label>
    ${choose("分野","field",[["all","すべて"],...groupOptions(ctx)],field)}
    ${actions(button("find","","絞り込む","primary"),button("resetList","","すべての種"))}
    ${list.length?help((offset+1)+"〜"+Math.min(offset+16,list.length)+" / "+list.length+"種　学内写真の多い順"):empty(query||field!=="all"?"条件に合う登録種がありません。名前を短くするか、分野を変えてみよう。":"表示できる写真がまだありません。お願いを受けて、見つけたら報告しよう。")}
    <div class="wx-species-list">${visible.map(o=>{
      const all=ctx.archive.of(o.name).filter(r=>r.taxonId===o.taxonId);
      const months=monthSeries(all).length;
      const note=ctx.state.dates[o.name]?.length ? "実地メモあり":"";
      const meta=months>1 ? months+"か月分" : all.length+"枚";
      // この種を登録したときの写真だけを使う。古い保存データの画像URLには依存しない。
      const own=o.id===book[o.name]?.o ? o : null;
      if(!own)return row("species",o.id,o.name,note,fieldStyle(fieldOf(o)),meta);
      shown.push(own);
      return `<button type="button" class="wx-row" ${attr("species",o.id)}>
        <span class="wx-study-thumb">${photo(own)}</span><span><b>${esc(o.name)}</b>${note?`<small>${note}</small>`:""}</span>
        <em>${meta}</em><i aria-hidden="true"></i></button>`;
    }).join("")}</div>${credits(shown)}
    ${actions(offset?button("listPage",offset-16,"前へ"):"",offset+16<list.length?button("listPage",offset+16,"次へ"):"")}`;
}
function locations(ctx) {
  return fieldLocations(ctx.archive,o=>{
    const near=ctx.place(o);
    return near==="キャンパスの外れ"?AREA_NAMES[areaIndex(o)]+"の外れ":near;
  },ctx.state.seen);
}
function spotRow(ctx,{name,months,found}){
  const recorded=new Map(months);
  const visited=months.filter(([,records])=>records.some(o=>ctx.state.seen[o.id])).map(([m])=>m);
  const label=name+"。記録は"+months.map(([m])=>m+"月").join("、")+"。"+
    (visited.length?"集めた月は"+visited.map(m=>m+"月").join("、"):"まだ集めていません");
  const strip=Array.from({length:12},(_,i)=>{
    const m=i+1;
    if(!recorded.has(m))return '<span class="wx-off-month">·</span>';
    return `<span${visited.includes(m)?' class="wx-got-month"':""}>${m}</span>`;
  }).join("");
  return `<button type="button" class="wx-row wx-spot-link" ${attr("spot",name)} aria-label="${esc(label)}">
    <span class="wx-spot-heading"><b>${esc(name)}</b><em>${found} / ${months.length}か月</em></span>
    <span aria-hidden="true" class="wx-season-strip">${strip}</span></button>`;
}
function places(ctx,change) {
  const list=locations(ctx),selected=list.find(s=>s.name===ctx.state.trail.location);
  if (!selected || change) return backHome()+heading("好きな場所を選ぶ","here")+
    help("数字は記録のある月。学内の目印で写真を開くと、その月に下線が付きます。場所を替えても続きから遊べます。")+
    '<div class="wx-place-list">'+list.map(spot=>spotRow(ctx,spot)).join("")+'</div>';
  const photos=[];
  const months=selected.months.map(([m,records])=>{
    const saved=records.find(o=>o.id===ctx.state.trail[selected.name+"-"+m] && ctx.state.seen[o.id]) || records.find(o=>ctx.state.seen[o.id]);
    if (saved) photos.push(saved);
    return `<button type="button" class="wx-month" ${attr("spotMonth",m)}><b>${m}月</b>
      ${saved?photo(saved):""}<small>${saved?esc(saved.name):records.length+"枚から探す"}</small></button>`;
  }).join("");
  return backHome()+heading(selected.name,"here")+help((selected.done?"ひと巡り、完成！　":"")+selected.found+" / "+selected.months.length+" か月分。記録がない月は空けておこう。")+
    '<div class="wx-months">'+months+'</div>'+credits(photos)+button("go","study/spots","場所を選び直す");
}
function spotMonth(ctx) {
  const spot=locations(ctx).find(s=>s.name===ctx.state.trail.location);
  const list=spot?.months.find(([m])=>m===ctx.value)?.[1]||[];
  return back("go","場所の一年","study/spot")+heading((spot?.name||"")+"　"+ctx.value+"月","here")+
    list.map(o=>row(ctx.state.seen[o.id]?"chooseSpot":"map",o.id,o.name,dateLabel(o.date),ctx.state.seen[o.id]?"check":"map",ctx.state.seen[o.id]?"この月の一枚に":"地図で探す")).join("");
}
function familyLead(ctx) {
  // 同じ公開条件を適用し、苦手な分類と依頼中に隠した種を候補に含めない。
  const {rows,owned}=ctx.projectSource();
  const shown=rows.filter(o=>ctx.archive.item(o.id) && ctx.canRegister(o));
  return lineageHint(ctx.book(),shown,owned,ctx.available);
}
function firstFamily(ctx) {
  const hint=familyLead(ctx);
  const found=hint?.found;
  const next=hint?.next, saved=next && ctx.savedForWalk(next.name);
  const species=o=>esc(speciesName(o,o.name));
  const action=next && ctx.canSaveForWalk()
    ? `<button type="button" class="wx-btn primary wx-kin-save" data-month-save="${next.id}" ${saved?"disabled":""}>
        ${saved?"追加済み":"見に行くリストに入れる"}</button>`
    : found ? row("species",found.id,"野帳の写真を見返す","","photo") : "";
  return `<div class="wx-family">
    <div class="wx-family-spread">
      <div>${found?photo(found,{urgent:true}):illustration("book")}
        <b>${found?`<span data-keep-original>${species(found)}</span>`:"最初の一種"}</b></div>
      <div>${illustration("lens")}<b>${next?`<span data-keep-original>${species(next)}</span>`:"もう一種"}</b></div>
    </div>
    ${hint?.rank ? `<b data-keep-original>${esc(hint.rank)}</b>` : ""}
    ${monthOf(next)?`<p class="wx-kin-month"><span data-keep-original>${species(next)}</span> ・ <span>学内で${monthOf(next)}月に観察</span></p>`:""}
    <p>${next?"この仲間を野帳に登録すると、2種がここに並びます。":"同じ科や属の生き物を2種、野帳に登録すると、ここに並びます。"}</p>
  </div>${action}${found?credits([found]):""}`;
}
function families(ctx) {
  const groups=lineagePages(ctx.book(),ctx.archive);
  const query=ctx.familyQuery||"";
  const list=groups.filter(([label,items])=>nameMatches(label,query)||[...items.values()].some(o=>nameMatches(o.name,query)));
  const offset=Math.max(0,Math.min(ctx.familyOffset||0,Math.floor((list.length-1)/12)*12));
  const title=backHome()+heading("名前の隣人","tree");
  if(!groups.length)return title+firstFamily(ctx);
  return title+help("同じ科や属で二種以上そろった仲間です。分類を確認できた種類だけを載せています。")+
    `<label class="wx-select">和名・科・属<input data-wx-input="familyQuery" value="${esc(query)}" maxlength="40" placeholder="ひらがなでも探せます"></label>`+
    actions(button("familyFind","","探す","primary"),query?button("familyAll","","すべて見る"):"")+
    (list.length?help((offset+1)+"〜"+Math.min(offset+12,list.length)+" / "+list.length+"組"):empty("該当する組がありません。名前の一部でも探せます。"))+
    list.slice(offset,offset+12).map(([name,items])=>`<details><summary>${esc(name)} ・ ${items.size}種</summary>${row("pr-rank",name,"仲間探し","野帳の写真を並べて比べる","telescope")}${[...items.values()].map(o=>viewLink(o)).join("")}</details>`).join("")+
    actions(offset?button("familyPage",offset-12,"前へ"):"",offset+12<list.length?button("familyPage",offset+12,"次へ"):"");
}
function growthPage(ctx) {
  const values=ctx.study.scores();
  const fields=groupOptions(ctx).map(([k,name])=>[k,name,values[k]]);
  const strength=c=>Math.max(c.gathered/3,c.recognized/2,c.compared);
  fields.sort((a,b)=>strength(b[2])-strength(a[2]));
  const learned=fields.filter(([,,c])=>c.example && unlocked(c));
  const next=fields.find(([,,c])=>!unlocked(c) && strength(c)>0) || fields.find(([k])=>k===ctx.study.focus()&&!unlocked(values[k]));
  const target=next?next[1]+"を"+(next[2].recognized?"クイズであと一種見分けると":"あと"+(3-next[2].gathered)+"種登録すると")+"「"+TITLES[next[0]]+"」に。":
    learned.length===fields.length?"すべての分野に肩書きがそろいました。":"同じ分野で三種を登録、一組を比較、クイズで二種に正解。どれか一つで肩書きがもらえるよ。";
  return back("rank","ランクへ")+heading("分野別の成長帳","chart")+
    `<div class="wx-letter"><b>使える肩書き　${learned.length} / ${fields.length}</b><p>${esc(target)}</p>${learned.length?button("go","study/outfit","肩書きと刺繍を選ぶ"):""}</div>`+
    `<table class="wx-growth wx-field-tally"><thead><tr><th>分野</th><th>集めた</th><th>比べた</th><th>見分けた</th></tr></thead><tbody>
    ${fields.map(([k,name,c])=>
      `<tr><th scope="row">${c.gathered?`<button type="button" ${attr("fieldList",k)}>${illustration(k)}<span>${name}</span></button>`:`<span>${illustration(k)}${name}</span>`}</th><td>${c.gathered}種</td><td>${c.compared}組</td><td>${c.recognized}種</td></tr>`).join("")}</tbody></table>`+
    help("分野を押すと、集めた種類を見返せます。見開きで比べた組と、写真クイズで見分けた種類も数えています。")+
    row("go","study/week","今週の分野を選ぶ","","compass");
}
function topic(ctx) {
  const focus=ctx.study.focus(),choices=groupOptions(ctx),list=ctx.offerings().filter(r=>fieldOf(r.o)===focus);
  const picker=`<fieldset class="wx-topics"><legend>深めたい分野</legend>
      ${[["","おまかせ"],...choices].map(([key,label])=>`<label>
        <input type="radio" name="study-topic" data-wx-input="topic" value="${key}"${focus===key?" checked":""}>
        ${illustration(key||"compass")}<span>${esc(label)}</span></label>`).join("")}
      </fieldset>`+
    actions(button("topic","","今週の分野にする","primary"))+
    help("選んだ分野のお願いを先に紹介します。月曜に切り替わり、途中で替えても成長や依頼は残ります。");
  if (!focus) return heading("今週、何を探そう？","compass")+picker;
  return `<details class="wx-topic-edit"><summary>${illustration(focus)}
      <b>${esc(FIELD_NAMES[focus])}</b><span>選び直す</span></summary>${picker}</details>`+
    heading(FIELD_NAMES[focus]+"のお願い","quest")+
    (list.map(r=>row("giver",r.id,r.o.name,r.who+" ・ "+r.where,"here","地図")).join("")||
      empty("今はこの分野のお願いがありません。先にほかの依頼を進めてみよう。"));
}

export function createStudy(ctx) {
  const {state,archive,save,go,read,notice,refresh}=ctx;
  ctx.marks={};
  const guide=createGuide(ctx,candidates,groupOptions);
  const focus=()=>state.topic[dayOfWeekStart()] || "";
  const scores=()=>fieldCounts(state,ctx.book(),archive,ctx.obs.filter(ctx.allowed));
  function favorite(o,opened=false){
    if (!opened && state.friend.name===(o?.name||""))return;
    state.friend={name:o?.name||"",known:archive.of(o?.name).map(r=>r.id)};
    save();
  }
  function fresh(o) {
    if (!o || o.name!==state.friend.name || !obtained(ctx.book(),o.name))return [];
    return archive.of(o.name).filter(r=>!state.friend.known?.includes(r.id));
  }
  function label(o) {
    const count=fresh(o).length;
    return count?`<button type="button" class="wx-sticky" ${attr("fresh",o.id)}>新しい写真が ${count}枚</button>`:"";
  }
  function view(path){
    if(path==="projects"||path.startsWith("projects/"))return projectPage(ctx,path.split("/")[1]);
    switch(path){
      case "":return home(ctx);
      case "list":return listing(ctx);
      case "spots":case "spot":return places(ctx,path==="spots");
      case "month":return spotMonth(ctx);
      case "family":return families(ctx);
      case "growth":return growthPage(ctx);
      case "week":return topic(ctx);
      case "ten":return guide.editPage();
      case "album":return guide.album();
      case "outfit":return ctx.outfit?.page() || backHome();
      case "fresh":return backHome()+heading("推しの一種に届いた新しい写真","photo")+ctx.value.map(id=>figure(archive.item(id))).join("");
      default:return comparePage(ctx,path);
    }
  }
  function action(cmd,v,b,e) {
    if(cmd.startsWith("pr-")||cmd==="mark"&&ctx.route.startsWith("study/projects/"))return projectAction(ctx,cmd,v,b,e);
    if (cmd==="find" || cmd==="resetList") {
      ctx.filterField=cmd==="find"?read("field"):"all";
      ctx.query=cmd==="find"?read("speciesQuery").trim():"";ctx.offset=0;return refresh();
    }
    if (cmd==="listPage"){ctx.offset=Number(v);return go("study/list");}
    if (cmd==="fieldList" && Object.hasOwn(FIELD_NAMES,v)){
      ctx.filterField=v;ctx.query="";ctx.offset=0;return go("study/list");
    }
    if (cmd==="familyFind" || cmd==="familyAll"){
      ctx.familyQuery=cmd==="familyFind"?read("familyQuery").trim():"";
      ctx.familyOffset=0;return refresh();
    }
    if (cmd==="familyPage"){ctx.familyOffset=Number(v);return go("study/family");}
    if (cmd==="spot"){state.trail.location=v;save();return go("study/spot");}
    if (cmd==="spotMonth")return go("study/month",Number(v));
    if (cmd==="chooseSpot"){
      const o=archive.item(Number(v));
      if(o && state.seen[o.id]){state.trail[state.trail.location+"-"+monthOf(o)]=o.id;save();go("study/spot");}
      return;
    }
    if (cmd==="topic"){
      const field=read("topic");if (field && !Object.hasOwn(FIELD_NAMES,field))return;
      state.topic[dayOfWeekStart()]=field;save();refresh();return notice("今週の分野を選びました。");
    }
    if (cmd==="giver"){
      const r=ctx.offerings().find(r=>r.id===v);
      if (!r) return notice("今はこのお願いを紹介できません。");
      return ctx.openMap({x:r.x,z:r.z,r:20});
    }
    if (["editPage","cancelPage","addPage","upPage","readPage"].includes(cmd))return guide.action(cmd,v);
    if(cmd==="fresh"){
      const o=archive.item(Number(v)),list=fresh(o);if(list.length){favorite(o,true);go("study/fresh",list.map(r=>r.id));}return;
    }
    return compareAction(ctx,cmd,v,b,e);
  }
  function correct(o) {
    if (!ctx.preview() && archive.item(o.id) && !state.correct[o.name]){
      state.correct[o.name]=o.id;save();ctx.outfit.milestone(o);
    }
  }
  ctx.pair=ids=>openPair(ctx,ids);
  ctx.setFavorite=o=>{if(ctx.saveCover(o)){favorite(o);refresh();}};
  const selected=registeredRecord(ctx,ctx.coverName());
  if(selected && state.friend.name!==selected.name)favorite(selected);
  return {action,input:guide.input,view,focus,scores,favorite,label,correct,species:name=>speciesLink(ctx,name)};
}
