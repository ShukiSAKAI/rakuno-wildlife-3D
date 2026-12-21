import {participation,identification,projectId} from "./field-notes.js";
import { askConfirm } from "../ui/confirm.js";
import { confirmCopy } from "../ui/confirm-copy.js";
import {button,actions,attr,row,back,help,heading,esc,figure,photo,credit,credits,empty,dateLabel,when} from "./elements.js";
import {monthOf,validDay,dateInJapan,savedPhoto} from "./records.js";
import { scenePrint, photoMark, pictureSteps } from "../ui/trail-guide.js";
import {obtained,gameDay,monthSeries,pairKey,questionFor,sameKind,validMark,saveComparison,savedPairs,noteDay} from "./collections.js";

function onPage(ctx,o) {
  return !!ctx.onPage?.(o) || !!gameDay(o,ctx.book(),ctx.state) || ctx.book()[o.name]?.o===o.id || ctx.state.leaves[o.id] ||
    ctx.revealed?.has(o.id) ||
    Object.values(ctx.state.pairs).some(p=>p.ids.includes(o.id));
}
const labelDay = day=>day?dateLabel(day):"—";
const backToStudy=()=>back("go","見比べる","study");
function goBack(ctx,o) {
  return obtained(ctx.book(),o.name) ? back("species",o.name+"のページ",o.id) : backToStudy();
}
// 同じ和名で種と亜種などの記録が並ぶときも、登録した写真と同じ分類のページを開く。
export function registeredRecord(ctx,name) {
  const records=ctx.archive.of(name), id=ctx.book()[name]?.o;
  return records.find(o=>o.id===id) || records[0];
}
export function speciesLink(ctx,name) {
  const o=registeredRecord(ctx,name);
  if (!o || !obtained(ctx.book(),name)) return "";
  return '<section class="wx">'+row("species",o.id,"写真を見比べる・実地メモ",ctx.state.dates[name]?.length ? "現地で観察　"+dateLabel(ctx.state.dates[name][0]):"季節の違いや、自分で見た日を残そう","telescope")+"</section>";
}
// 最初に並べられる二枚を優先。まだ見つけていない写真は先に見せず、探す月だけ伝える。
export function firstSpread(ctx) {
  const book=ctx.book();
  const recent=savedPairs(ctx.state,ctx.archive).find(p=>obtained(book,p.a.name));
  if (recent) {
    const {a,b}=recent;
    // 以前に付けた印と写真が食い違うときは、見開きを開く前にも知らせる。
    if ([a,b].some(o=>!savedPhoto(ctx.archive,o.id,recent.media?.[o.id]))) {
      return row("pair",a.id+","+b.id,a.name+"の写真が差し替えられました","見開きで新しい写真を確かめる","photo");
    }
    return `<div class="wx-first"><button type="button" ${attr("pair",a.id+","+b.id)}>
      <span class="wx-samples">${photo(a,{urgent:true})}${photo(b,{urgent:true})}</span>
      <span><b>${esc(a.name)}</b><span>${dateLabel(a.date)} · ${dateLabel(b.date)}</span><strong>見開きを開く</strong></span>
    </button>${credits([a,b])}</div>`;
  }
  const demo = () => pictureSteps([
    [scenePrint("book"), "一種を選ぶ", "写真図鑑から"],
    [scenePrint("walk", photoMark()), "もう一枚探す", "同じ生き物"],
    [scenePrint("field", '<i class="trail-glass"></i><i class="trail-glass"></i>'), "違いに丸を付ける", "二枚を並べて"],
  ],"trail-compare");
  const names=Object.keys(book).filter(n=>obtained(book,n)).sort((a,b)=>book[b].t-book[a].t);
  if (!names.length) return demo()+help("最初に、お願いで見つけた一種を報告しよう。図鑑に登録すると、同じ生き物の別の日の写真を並べられるよ。");
  let first=null,score=0;
  for (const name of names) {
    const list=ctx.archive.of(name).filter(o=>o.taxonId && monthOf(o));
    const found=list.filter(o=>onPage(ctx,o));
    for (const a of found) {
      for (const b of list) {
        if(!sameKind(a,b)) continue;
        const ready=found.includes(b);
        if(!ready && !ctx.available(b))continue;
        const diff=monthOf(a)!==monthOf(b);
        const value=(ready?4:1)+(diff?1:0);
        if(value>score){first={a,b,ready,diff};score=value;}
      }
      if (score===5)break;
    }
    if (score===5)break;
  }
  if (!first)return demo()+help("「生き物から探す」で、写真のある場所を確かめられるよ。");
  const {a,b,ready,diff}=first;
  const hint=ready ? (diff ? monthOf(a)+"月と"+monthOf(b)+"月、どこが違う？" : monthOf(a)+"月の二枚。背景も見てみよう。")
    : (diff ? monthOf(a)+"月の次は、"+monthOf(b)+"月の一枚を探そう。" : monthOf(a)+"月の別の一枚を探そう。");
  return `<div class="wx-first">
    <button type="button" ${ready?attr("pair",a.id+","+b.id):attr("map",b.id)}>
      <span class="wx-samples">${photo(a,{urgent:true})}${ready?photo(b,{urgent:true}):""}</span>
      <span><b>${esc(a.name)}</b><span>${hint}</span><strong>${ready?"二枚を並べる":"地図で探す"}</strong></span>
    </button>
    ${credits(ready?[a,b]:[a])}</div>`;
}
function timeline(ctx,o,records) {
  const series=monthSeries(records.filter(r=>onPage(ctx,r)));
  if (!series.length) return help("散歩でこの植物を見つけると、観察された月の順に写真が並ぶよ。");
  let page=series.findIndex(([m])=>m===ctx.plantAt);
  if (page<0) page=0;
  const [month,items]=series[page];
  const current=items.find(r=>ctx.plantPhoto===r.id) || items[0];
  const marked=ctx.state.days[o.name]===month;
  return `<div class="wx-stack">
    <div class="wx-lineup">${button("plant",series[(page+series.length-1)%series.length][0],"前の月","","aria-label='記録のある前の月'")}
    <b>${month}月 ${marked?"・しおり":""}</b>${button("plant",series[(page+1)%series.length][0],"次の月")}</div>
    ${figure(current)}
    ${actions(button("bookmark",current.id,marked?"しおりを外す":"この月にしおりを挟む","primary"),
      items.length>1 ? button("turnPlant",items[(items.indexOf(current)+1)%items.length].id,"同じ月の別の写真"):"")}
    <small>${series.map(([m])=>m+"月"+(ctx.state.days[o.name]===m?"（しおり）":"")).join(" ・ ")}</small>
    </div>`;
}
function listSpecies(ctx,o) {
  const book=ctx.book(), records=ctx.archive.of(o.name).filter(r=>r.taxonId===o.taxonId);
  if (!obtained(book,o.name)) return backToStudy()+empty("お願いを受けて報告し、図鑑に登録すると写真を残せます。");
  const b=book[o.name], favor=ctx.coverName()===o.name;
  const saved=records.filter(r=>onPage(ctx,r));
  const other=records.filter(r=>!onPage(ctx,r));
  const left=saved.find(r=>r.id===ctx.leftId) || saved[0];
  const cards=items=>items.map(r=>`<button type="button" class="wx-photo-row" ${attr(onPage(ctx,r)?"left":"map",r.id)} aria-pressed="${r===left}">
      ${onPage(ctx,r)?photo(r):'<span class="wx-no-photo">未収集</span>'}<span>${dateLabel(r.date)} の記録<small>${esc(onPage(ctx,r)?ctx.place(r):ctx.tripPlace?.(r)||"学内")}　${r===left?"一枚目":onPage(ctx,r)?"一枚目にする":"地図で探す"}</small></span>
    </button>`).join("");
  return `${backToStudy()}${heading(o.name,"photo")}
    ${row("date",o.id,"実地メモ",ctx.state.dates[o.name]?.length?"自分で観察　"+labelDay(ctx.state.dates[o.name][0]):"自分で観察した日を記す","book")}
    ${row("favorite",left?.id||o.id,favor?"表紙の一種":"表紙にする",favor?"新しい学内写真が届いたら表紙にお知らせ":"登録した一種を表紙にして、追加の記録を待とう",favor?"check":"heart")}
    ${saved.length>1?heading("見開きの一枚目を選ぶ"):heading("散歩で出会った写真")}
    ${cards(saved)}
    ${left && saved.length>1 ? `<p class="wx-help">${monthOf(left)}月と並べたい一枚は？</p>${saved.filter(r=>sameKind(left,r)).map(r=>row("pair",left.id+","+r.id,dateLabel(r.date)+"の写真と比べる",ctx.place(r), "telescope",monthOf(r)!==monthOf(left)?"月違い":"同じ月")).join("")}`:""}
    ${saved.length===0?help("写真の目印の近くで開いた一枚が、ここに残るよ。"):""}
    ${o.iconic==="Plantae"?heading("月をめくる")+timeline(ctx,o,records):""}
    ${other.length?heading("次の一枚を探す","map")+help("写真を選ぶと全体図が開きます。記録された月は、今も会える保証ではありません。")+cards(other):""}
    ${credits(saved)}`;
}
function dates(ctx,o) {
  const now=dateInJapan(Date.now()),name=o.name,days=ctx.state.dates[name]||[];
  const saved=registeredRecord(ctx,name), own=saved?.id===ctx.book()[name]?.o && saved.taxonId===o.taxonId;
  return `${goBack(ctx,o)}${heading(name+"の実地メモ","book")}
    <div class="wx-brief wx-field-dates">
      ${own?`<span class="wx-study-thumb">${photo(saved)}</span>`:""}
      <div><small>ゲームで初めて登録</small><b>${labelDay(dateInJapan(ctx.book()[name]?.t))}</b></div>
      <div><small>自分で見た日のメモ</small><b>${days.length?days.map(dateLabel).join("、"):"記入なし"}</b></div>
    </div>
    ${own?credits([saved]):""}
    ${help("現地で見た日を自分用に残せます。外部への投稿や、ポイントの付与はありません。")}
    ${when("観察日","day",ctx.noteDay?.id===o.id?ctx.noteDay.day:now,"1900-01-01",now)}
    ${actions(button("addDay",o.id,"この日を記す","primary"))}
    ${days.length?`<details><summary>日付の訂正</summary>${days.map(d=>row("dropDay",d,dateLabel(d),"手元の記録から削除","close")).join("")}</details>`:""}
    <details><summary>学内の観察に参加するには</summary>
    ${help("公式サイトで学内プロジェクトへの参加を選びます。自分で見た生き物は、観察した日と場所、公開範囲を確かめて、公式アプリかサイトから投稿します。")}
    ${help(identification)}${help(participation)}</details>
    <a href="https://www.inaturalist.org/projects/${projectId}" target="_blank" rel="noopener noreferrer">学内プロジェクトを見る</a>`;
}
export function markedPhoto(ctx,o,readOnly=false) {
  const p=ctx.marks[o.id], foundDay=gameDay(o,ctx.book(),ctx.state);
  return `<div class="wx-frame">
    ${readOnly?'<div class="wx-mark wx-fixed">':`<button type="button" class="wx-mark" data-point-pick ${attr("mark",o.id)} disabled aria-label="${esc(o.name)}　${monthOf(o)}月の写真で気になる場所を示す" aria-pressed="${!!p}">`}
      <span class="wx-mat">${photo(o,{large:true})}<span hidden class="wx-load-note">写真を読み込めませんでした</span><span class="wx-point" ${validMark(p)?`style="left:${p[0]}%;top:${p[1]}%"`:"hidden"}></span></span>
    ${readOnly?"</div>":"</button>"}
    <b>${dateLabel(o.date)} 観察</b><small>ゲームで発見<br>${labelDay(foundDay)}</small>
    ${credit(o)}<button type="button" class="wx-btn" ${attr("enlarge",o.id)} disabled>拡大</button>
  </div>`;
}
function comparison(ctx) {
  const [a,b]=(ctx.value||[]).map(ctx.archive.item);
  if (!sameKind(a,b)) return backToStudy()+empty("この組の写真は表示できません。");
  const k=pairKey(a.id,b.id), {state,marks}=ctx, saved=state.pairs[k];
  const changed=saved && (!marks[a.id] || !marks[b.id]);
  const usable=obtained(ctx.book(),a.name) && onPage(ctx,a) && onPage(ctx,b);
  return `<div class="wx-lineup">${obtained(ctx.book(),a.name)?back("species","図鑑へ",a.id):backToStudy()}<b>${esc(a.name)}</b></div>
    ${changed?help("写真が差し替えられました。新しい写真に印を付け直してね。"+(saved.answer?"書いた返事は残っています。":"")):""}
    ${saved?.letter ? `<section class="wx-letter wx-question">
      <div class="wx-lineup"><b>シオリさんから</b>${button("writeReply","",saved.answer?"返事を見直す":"返事を書く")}</div>
      <p data-wx-question>${esc(questionFor(a,marks[a.id]))}</p>
    </section>` : `<p class="wx-help" data-mark-help>${usable?"左右の写真を押して、気になる場所に丸を一つずつ付けてみよう。":"手紙の二枚を見比べてみよう。自分の図鑑に登録すると記録を残せるよ。"}</p>`}
    <p hidden data-mark-retry role="status">写真の下の「読み直す」を押してね。印や書きかけの返事はそのままです。</p>
    <div class="wx-two wx-spread">${markedPhoto(ctx,a)}${markedPhoto(ctx,b)}</div>
    ${actions(usable?button("savePair","",saved?"印を更新":"見開きに残す","primary"):"",button("reverse","","左右を入れ替える"))}
    ${saved?.letter ? `<section class="wx-reply">
      <label>シオリさんへの返事<textarea rows="2" maxlength="160" data-wx-input="answer" placeholder="あとで書き足せます">${esc(ctx.answerDraft ?? saved.answer)}</textarea></label>
      ${button("answer","","返事を野帳に残す")}</section>`:""}
    ${row("go","study/saved","残した見開きへ","","book")}`;
}
export function openPair(ctx,ids) {
  const saved=ctx.state.pairs[pairKey(...ids)];
  ctx.marks=structuredClone(saved?.marks || {});
  for(const id of ids) if(!savedPhoto(ctx.archive,id,saved?.media?.[id]))delete ctx.marks[id];
  ctx.answerDraft=undefined;
  ctx.go("study/pair",ids);
}
export function comparePage(ctx,path) {
  if (path==="saved") {
    const list=savedPairs(ctx.state,ctx.archive);
    return backToStudy()+heading("残した見開き","book")+(list.map(({a,b,letter,answer})=>
      row("pair",a.id+","+b.id,a.name+"　"+monthOf(a)+"月と"+monthOf(b)+"月",letter?(answer?"返事を書いた":"シオリさんからの手紙"):"",letter?"chat":"photo")).join("")||empty("写真図鑑から生き物を選び、違う月の二枚を集めよう。"));
  }
  if (path==="pair") return comparison(ctx);
  const o=ctx.archive.item(ctx.value);
  if (!o) return backToStudy()+empty("この記録は今は表示できません。");
  return path==="dates"?dates(ctx,o):listSpecies(ctx,o);
}
export function compareAction(ctx,cmd,v,b,e) {
  const {archive,state,notice,read,go,save}=ctx;
  const o=archive.item(Number(v)),view=archive.item(ctx.value);
  if (cmd==="species" && o) {
    ctx.leftId=o.id;ctx.plantAt=state.days[o.name];ctx.plantPhoto=null;
    return go("study/species",o.id);
  }
  if(cmd==="date" && o) return go("study/dates",o.id);
  if(cmd==="addDay" && o) {
    const d=read("day");
    if (!validDay(d)) return notice("今日までの観察日を選んでください。");
    if (!noteDay(state,o.name,d)) return notice("その日はもう残してあるよ。");
    // 確定後に今日に戻すと、連続タップで意図しない日が追加される。
    ctx.noteDay={id:o.id,day:d};
    save();ctx.refresh();return notice(dateLabel(d)+" を実地メモに残しました。");
  }
  if(cmd==="dropDay" && view) {
    const name=view.name;
    return askConfirm(confirmCopy("dropDay",{name,day:v})).then(yes=>{
      if(!yes)return;
      state.dates[name]=(state.dates[name]||[]).filter(d=>d!==v);
      save();ctx.refresh();
    });
  }
  if(cmd==="pair") return openPair(ctx,v.split(",").map(Number));
  if(cmd==="left" && o) {ctx.leftId=o.id;return ctx.refresh();}
  if(cmd==="favorite" && o) { ctx.setFavorite(o);return notice("表紙に "+o.name+" を選びました。"); }
  if(cmd==="plant") {ctx.plantAt=Number(v);return ctx.refresh();}
  if(cmd==="turnPlant" && o) {ctx.plantPhoto=o.id;return ctx.refresh();}
  if(cmd==="bookmark" && o) {
    if (state.days[o.name]===monthOf(o)) delete state.days[o.name];
    else state.days[o.name]=monthOf(o);
    save();return ctx.refresh();
  }
  if (cmd==="mark" && o) {
    const image=b.querySelector("img");
    if(!image?.naturalWidth)return notice("写真が読み込まれてから印をつけてみよう。");
    const box=image.getBoundingClientRect();
    if(!box.width || !box.height) return;
    const point= (n,base,size)=>Math.min(100,Math.max(0,Math.round((n-base)/size*100)));
    const pointer=e.detail || e.clientX || e.clientY;
    if(pointer && (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom))
      return notice("余白の内側にある写真を押して、気になるところを示そう。");
    const pos=pointer ? [point(e.clientX,box.left,box.width),point(e.clientY,box.top,box.height)]:[50,50];
    ctx.marks[o.id]=pos;
    const ring=b.querySelector(".wx-point");
    ring.style.left=pos[0]+"%";ring.style.top=pos[1]+"%";ring.hidden=false;
    b.setAttribute("aria-pressed","true");
    if (ctx.value[0]===o.id) {
      const label=ctx.el.querySelector("[data-wx-question]");
      if (label) label.textContent=questionFor(o,pos);
    }
    return;
  }
  if(cmd==="writeReply") {
    const answer=ctx.el.querySelector('textarea[data-wx-input="answer"]');
    answer?.focus({preventScroll:true});
    answer?.scrollIntoView({block:"center"});
    return;
  }
  if(cmd==="reverse")return go("study/pair",ctx.value.slice().reverse());
  if(cmd==="savePair") {
    const [a,r]=ctx.value.map(archive.item);
    if (!a || !r || !onPage(ctx,a) || !onPage(ctx,r))return;
    const result=saveComparison(state,ctx.book(),a,r,ctx.marks);
    if (!result)return notice("左右の写真を一回ずつ押して、丸を付けよう。");
    save();ctx.outfit.milestone(a);ctx.refresh();
    return notice(result.first?"最初の見開きができたよ！":result.newPair?"見開きを残しました。":"見開きの印を更新しました。");
  }
  if(cmd==="answer"){
    const p=state.pairs[pairKey(...ctx.value)];
    if (p?.letter) {
      p.answer=read("answer").trim().slice(0,160);
      ctx.answerDraft=undefined;
      save();notice("野帳に返事を残しました。");
    }
  }
}
