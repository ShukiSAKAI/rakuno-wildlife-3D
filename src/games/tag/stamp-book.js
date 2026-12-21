import {askConfirm} from "../../ui/confirm.js";
import {confirmCopy} from "../../ui/confirm-copy.js";
import {icon} from "../../ui/icons.js";
import {photoLicense} from "../../exploration/records.js";
import {photoSize} from "../../walk/walk-photos.js";
import {archive} from "../../community/replay.js";
import {stampDate,stampRecord,stampStore} from "./match-stamps.js";
import {AREAS} from "./tag-areas.js";

export function openStampBook({page,showPage,records,avoid,escape:esc,huntVisit,observationLink,playTape,back,ruleName,row},initial){
  const index=new Map(records.filter(o=>!avoid.includes(o.group??o.iconic)).map(o=>[o.id,o]));
  const name=s=>stampRecord(s,index)?.name||AREAS[s.area]?.label||"キャンパス";
  const label=s=>s.rank?s.rank+"位 ・ "+s.points+"点":"観戦";
  function stamp(s){
    const o=stampRecord(s,index),credit=photoLicense(o);
    const month=Number(stampDate(s.at).slice(5,7));
    const season=["winter","spring","summer","autumn"][Math.floor(month%12/3)];
    const venue="assets/ui/venue-"+Math.max(0,Object.keys(AREAS).indexOf(s.area))+".webp";
    const url=o?photoSize(o.photo,"medium"):venue;
    return `<span class="postage ${season} ${s.rank===1?"foil":""}">
      <img loading="lazy" src="${esc(url)}" alt="" data-venue-image="${venue}" data-fallback="${esc(o?.photo||"")}">
      <b>${esc(name(s))}</b><time>${stampDate(s.at)}</time>
      ${s.rank===1?icon("medal"):""}</span>
      ${credit?'<small class="stamp-credit">'+esc(credit.author)+" ・ "+credit.label+'</small>':""}`;
  }
  function display(html,goBack,title="試合の記念切手"){
    showPage("stamps",'<section class="stamp-book" tabindex="-1">'+html+'</section>',".stamp-book",{title,back:goBack});
    for(const img of page.querySelectorAll("[data-fallback]"))img.onerror=()=>{
      if(img.dataset.fallback&&img.src!==img.dataset.fallback)img.src=img.dataset.fallback;
      else{
        img.onerror=null;
        img.src=img.dataset.venueImage;
        const note=img.parentElement.nextElementSibling;
        if(note?.matches(".stamp-credit"))note.textContent="会場の風景";
      }
    };
    return page.querySelector(".stamp-book");
  }
  let entries=[],grouped=false,chosen=null,limit=24,parent;
  function list(offset=0,selection){
    const groups=new Map();
    for(const s of entries){
      const o=stampRecord(s,index);
      const k=o?.taxonId||o?.sci||name(s);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(s);
    }
    const bundles=[...groups.values()];
    const items=chosen|| (grouped?bundles.map(g=>g[0]):entries);
    const overview=grouped&&!chosen;
    const html=`<div class="stamp-tabs"><button aria-pressed="${!grouped}">試合順</button><button aria-pressed="${grouped}">生き物別</button></div>
      <p class="stamp-count">${chosen?esc(name(chosen[0]))+" ・ "+chosen.length+"枚":overview?bundles.length+"組　"+entries.length+"枚":"試合ごとに一枚。散歩のお願いで集める切手とは別に残ります。"}</p>
      <div class="stamp-grid">${items.slice(0,limit).map((s,i)=>{
        const group=overview?bundles[i]:[s];
        return `<button type="button" data-print="${i}">${stamp(s)}<strong>${group.some(p=>p.fresh)?"<em>新着</em>":""}${overview?group.length+"枚":label(s)}</strong></button>`;
      }).join("")}</div>`;
    const root=display(html+(items.length>limit?row("data-more","book","続きを見る","あと"+(items.length-limit)+"枚"):"")+
      (!items.length?"<p>鬼ごっこや生き物争奪戦を最後まで遊ぶと、ここに一枚目が届きます。</p>":""),
      chosen?()=>{chosen=null;limit=parent.limit;list(parent.top,parent.selector);}:back);
    root.querySelectorAll(".stamp-tabs button").forEach((el,i)=>el.onclick=()=>{
      grouped=!!i;chosen=null;limit=24;list(0,'.stamp-tabs [aria-pressed=true]');
    });
    for(const el of root.querySelectorAll("[data-print]"))el.onclick=()=>{
      const top=page.scrollTop,i=+el.dataset.print,selector=`[data-print="${i}"]`;
      if(overview){
        parent={top,selector,limit};
        chosen=bundles[i];limit=24;list(0,"[data-print]");
      }else detail(items[i],()=>list(top,selector));
    };
    root.querySelector("[data-more]")?.addEventListener("click",()=>{
      const first=limit;limit+=24;list(page.scrollTop,`[data-print="${first}"]`);
    });
    page.scrollTop=offset;
    const target=selection&&root.querySelector(selection);
    if(target){
      target.focus({preventScroll:true});
      const visible=page.getBoundingClientRect(),box=target.getBoundingClientRect();
      if(box.top<visible.top||box.bottom>visible.bottom)target.scrollIntoView({block:"nearest"});
    }
  }
  function detail(s,returnTo){
    const o=stampRecord(s,index),credit=photoLicense(o);
    const room=s.room?esc(s.room)+"の部屋":s.solo?"ひとりで練習":"みんなと対戦";
    const root=display(`<div class="stamp-head"><div>${stamp(s)}</div><div>
      <strong>${label(s)}</strong><p>${ruleName(s.rule)} ・ ${s.count}人</p>
      <p>${esc(AREAS[s.area]?.label)}<br>${room}</p>
      ${s.rank?"札 "+s.n+"枚":""}</div></div>
      ${s.medals.map(a=>'<div class="stamp-award">'+icon("medal")+esc(a)+'</div>').join("")}
      ${o?`<h3>学内での観察記録</h3><p>${esc(o.name)} ・ ${esc(o.date)} ・ ${esc(huntVisit.place(o))}</p>
        <p class="stamp-source"><a href="${esc(observationLink(o))}" target="_blank" rel="noopener">観察記録を開く</a>　<a href="${credit.url}" target="_blank" rel="noopener">${credit.label}</a></p>
        ${row("data-wish","walk",huntVisit.has(o.name)?"見に行くリストに追加済み":"見に行くリストに追加","")}`:""}
      <div data-print-photo></div><div data-print-replay></div>
      ${initial?row("data-collection","book","切手を全部見る",entries.length+"枚"):""}
      <small role="status"></small>`,returnTo,"試合の記念切手");
    const notify=msg=>{root.querySelector('[role="status"]').textContent=msg;};
    if(s.fresh)stampStore("read",s.at).then(()=>{s.fresh=false;},()=>notify("既読にできませんでした"));
    root.querySelector("[data-collection]")?.addEventListener("click",()=>{initial=null;list();});
    const wish=root.querySelector("[data-wish]");
    if(wish){
      wish.disabled=huntVisit.has(o.name);
      wish.onclick=()=>{
        if(!huntVisit.add(o.name))return notify("リストに追加できませんでした");
        wish.querySelector("b").textContent="見に行くリストに追加済み";wish.disabled=true;
      };
    }
    if(s.photo)stampStore("image",s.at).then(url=>{
      if(!url||!root.isConnected)return;
      const box=root.querySelector("[data-print-photo]");
      box.innerHTML='<h3>集合写真</h3><img alt="試合後の集合写真">'+row("data-remove","camera","切手から写真を外す","確認へ");
      box.querySelector("img").src=url;
      const btn=box.querySelector("button");
      btn.onclick=async()=>{
        if(!await askConfirm(confirmCopy("removeMatchPhoto"))||!btn.isConnected)return;
        btn.disabled=true;
        try{
          await stampStore("detach",s.at);
          s.photo=false;box.replaceChildren();
          notify("切手から集合写真を外しました。");
          const message=root.querySelector('[role="status"]');
          message.tabIndex=-1;message.focus({preventScroll:true});
          message.scrollIntoView({block:"nearest"});
        }catch{
          btn.disabled=false;
          notify("写真を外せませんでした");
        }
      };
    }).catch(()=>notify("写真を読み込めませんでした"));
    if(s.replay)archive("list").then(items=>{
      if(!items.some(i=>i.id===s.replay)||!root.isConnected)return;
      const box=root.querySelector("[data-print-replay]");
      box.innerHTML=row("data-film","play","保存した試合を見る","リプレイ");
      box.querySelector("button").onclick=()=>playTape(s.replay);
    }).catch(()=>notify("リプレイを確認できませんでした"));
  }
  const pending=display("<p>切手を開いています…</p>",back);
  stampStore("list").then(all=>{
    if(!pending.isConnected)return;
    entries=all.reverse();
    const current=entries.find(s=>s.at===initial);
    if(current)detail(current,back);else list();
  }).catch(()=>{if(pending.isConnected)pending.textContent="切手を開けませんでした。端末の保存設定をご確認ください。";});
}
