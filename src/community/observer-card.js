// 写真・肩書きは散歩の端末が持つ資料を使う。相手からは短い番号だけを受け取る。
import {speciesName} from "../locale/i18n.js";
import {icon,illustratedIcon} from "../ui/icons.js";
import {illustration} from "../ui/field-art.js";
import {walkVisibility} from "./card-audience.js";
import {esc, photo, credits, credit, dateLabel} from "../exploration/elements.js";
import {FIELD_NAMES, approvedPhoto, mediaOf} from "../exploration/records.js";
import {fields,localFields,cardRecords,rankName,unpackCover} from "./card-records.js";
import {findAward} from "./card-publication.js";
import {bookPages} from "./profile-book.js";
import {createProof} from "./card-proof.js";
import {readProgress,writeProgress} from "../progress/write.js";
import {MOODS} from "../exploration/party.js";
import {stampEvents,stampStore} from "../games/tag/match-stamps.js";
import {CARD_ACCESS,CARD_GREETINGS,profileExtras} from "./activity.js";

const choices={
  scene:["背景","白樺並木","中央館","牧草地","森"],
  pose:["ポーズ","こちらを向く","手を振る","よろこぶ"],
  color:["ふちの色","若葉","湖","木の実","こむぎ"],
  pattern:["紙の柄","無地","方眼","水玉"],
  field:["得意分野","選ばない",...Object.values(FIELD_NAMES)],
  hello:["ひとこと","選ばない",...CARD_GREETINGS.slice(1)],
};
const KEY="walk-observer-card";
const row=(op,name,caption,glyph)=>`<button type="button" class="ol-choice oc-row" data-ol="${esc(op)}">${illustratedIcon(glyph)}<span><b>${esc(name)}</b><small>${esc(caption)}</small></span><i></i></button>`;
const clean=({scene=0,pose=0,color=0,pattern=0,field=0,hello=0,photos=[],pins=[]}={})=>
  ({scene,pose,color,pattern,field,hello,photos,pins});
function stored(){
  try{return clean(profileExtras(JSON.parse(readProgress(KEY))));}catch{return clean();}
}

export function createObserverCard(ctx,root,btn,portrait){
  const {net,book,showToast}=ctx;
  const proof=createProof(root,btn,portrait);
  const badgeList=book.observerBadges();
  let saved=stored(), draft, initialDraft, index, owner="", section="", eligible, earned, page=0,query="";
  const data=()=>draft||saved;
  // 一覧の人数や秒数だけが変わったときは、公開用に野帳を集計し直さない。
  let previewCache,counts,request=0;
  const totals=()=>counts&&[...counts,book.notebook.bingoStamps];
  async function loadCounts(){
    const id=++request;
    try{
      const all=await stampStore("list");
      if(id!==request)return;
      const played=all.filter(s=>s.rank);
      counts=[played.length,played.filter(s=>!s.solo).length,all.length-played.length,all.filter(s=>s.photo).length];
      previewCache=null;
      if(net()?.fields.outings)net().publish();
    }catch{counts=null;}
  }
  stampEvents.addEventListener("change",loadCounts);
  loadCounts();
  function history(values){
    if(!values)return "<p>端末の記録を読み込めませんでした。</p>";
    const [played,multi,watched,photos,bingo]=values;
    return `<section class="oc-outings"><h3>${icon("online")} 交流記録</h3>
      <dl><div><dt>選手として完走</dt><dd>${played}回</dd></div>
      <div><dt>うち対戦部屋</dt><dd>${multi}回</dd></div>
      <div><dt>観戦</dt><dd>${watched}回</dd></div>
      <div><dt>試合の記念切手</dt><dd>${played+watched}枚</dd></div>
      <div><dt>貼った集合写真</dt><dd>${photos}枚</dd></div>
      <div><dt>ビンゴの切手</dt><dd>${bingo}枚</dd></div></dl></section>`;
  }
  function publicView(options){
    const key=JSON.stringify([book.cardRevision,book.localProgress,options,data(),ctx.buddy(),book.notebook.bingoStamps]);
    if(previewCache?.key!==key)previewCache={key,card:extras(options,data())};
    return previewCache.card;
  }
  const get=id=>{
    if(!index)index=new Map(ctx.records.map(o=>[o.id,o]));
    const o=index.get(id);
    return o && ctx.allowed(o)?o:null;
  };
  const records=pairs=>(pairs||[]).map(([id,media])=>approvedPhoto(get(id),media)?get(id):null).filter(Boolean);
  const displayPhotos=o=>{
    const extra=unpackCover(o.cover,get)?.record;
    const list=records(o.photos);
    if(extra)list.push(extra);
    return list;
  };
  const stats=()=>book.badgeLevels();
  const awardLabel=n=>findAward(book.honours.rows,n);
  function extras(options,card=saved){
    return cardRecords(ctx,card,options,totals,get,badgeList);
  }
  function editing(){
    draft=structuredClone(saved);
    eligible=book.observerPhotos().filter(o=>ctx.allowed(o)&&mediaOf(o));
    // 先に一種一枚を並べてから、同じ種類の別の写真を続ける。
    const seen=new Set(), rest=[];
    eligible=eligible.filter(o=>{
      if(seen.has(o.name)){rest.push(o);return false;}
      seen.add(o.name);return true;
    }).concat(rest);
    const have=new Set(eligible.map(o=>o.id));
    draft.photos=draft.photos.filter(([id,media])=>have.has(id)&&approvedPhoto(get(id),media));
    earned=stats();
    draft.pins=draft.pins.filter(([i])=>earned[badgeList[i]?.id]>0);
    // 掲載できなくなった写真やバッジを除いた、編集開始時の見え方と比べる。
    initialDraft=JSON.stringify(draft);
    query="";page=0;
  }
  function release(){proof.close();previewCache=null;draft=initialDraft=eligible=earned=null;owner=section="";page=0;query="";}
  function hero(o,name,title,mood,style,activity){
    const buddy=ctx.buddies[o.buddy];
    return `<div class="oc-hero oc-c${o.color||0} oc-s${o.scene||0}${o.named?" oc-named":""}">
      <div>${rankName(o)?`<small>${esc(rankName(o))}</small>`:""}<strong translate="no">${esc(name)}</strong>${title?`<small class="oc-label">${esc(title)}</small>`:""}
        <span>${icon("smile")} ${esc(MOODS[mood]||MOODS[0])}</span><small>${esc(activity)}</small></div>
      <canvas width="280" height="280" data-look="${esc(style)}:${o.pose||0}" role="img" translate="no" aria-label="${esc(name)}"></canvas>
      ${buddy?`<img src="assets/ui/mount-${o.buddy}.webp" alt="${esc(buddy)}" title="${esc(buddy)}" />`:""}
    </div>`;
  }
  function tile(o,op,active=false){
    return `<button type="button" class="oc-tile" data-ol="${esc(op)}" aria-pressed="${active}"><span class="oc-print">${photo(o,{urgent:op.startsWith("oc:pic/")})}</span>
      <b>${esc(speciesName(o,o.name))}</b>${active?`<i>${icon("check")}</i>`:""}</button>`;
  }
  function picks(o,own){
    const photos=records(o.photos);
    if(!photos.length)return own?row("oc:edit","好きな生き物を飾る","野帳に登録した写真から3枚まで","heart"):"";
    return `<h3>${icon("heart")} 好きな生き物</h3><div class="oc-grid">${photos.map(item=>tile(item,"oc:pic/"+item.id)).join("")}</div>${credits(photos)}`;
  }
  const pins=(o,chooser=false)=>(o.pins||[]).map(([id,n])=>{
    const b=badgeList[id];if(!b)return "";
    const content=`${icon(b.icon)}<span>${esc(b.name)}<small>第${n}段階</small></span>`;
    return chooser?`<button data-ol="oc:pin/${id}" aria-pressed="${draft.pins.some(a=>a[0]===id)}">${content}</button>`:`<span>${content}</span>`;
  }).join("");
  function facts(o){
    const skills=o.skills||[];
    const labels=[o.count!=null?`野帳 <b>${o.count}種</b>`:"",o.records!=null?`写真 <b>${o.records}件</b>`:"",
      o.badges!=null?`バッジ <b>${o.badges}個</b>`:""].filter(Boolean);
    const summary=`<div class="oc-facts">${labels.map(s=>"<span>"+s+"</span>").join("")}</div><div class="oc-pins">${pins(o)}</div>`;
    return bookPages(o,get,summary)+(skills.length?`<details class="oc-learning"><summary>野帳での練習</summary><table class="wx-growth"><thead><tr><th>分野</th><th>集めた</th><th>比べた</th><th>見分けた</th></tr></thead>
       <tbody>${skills.map(([i,n,b,k])=>`<tr><th>${esc(FIELD_NAMES[fields[i]])}</th><td>${n}種</td><td>${b}組</td><td>${k}種</td></tr>`).join("")}</tbody></table></details>`:"");
  }
  function editPanel(){
    const option=k=>`<label>${choices[k][0]}<select data-oc-key="${k}">${choices[k].slice(1).map((name,i)=>
      `<option value="${i}"${i===draft[k]?" selected":""}>${esc(name)}</option>`).join("")}</select></label>`;
    const sample=(k,i)=>k==="pose"?illustration(["face","glove","heart"][i]):
      `<i aria-hidden="true" class="oc-swatch oc-${{scene:"s",color:"c",pattern:"p"}[k]}${i}"></i>`;
    const palette=k=>`<fieldset class="oc-design oc-${k}"><legend>${choices[k][0]}</legend>
      <div>${choices[k].slice(1).map((name,i)=>`<button type="button" data-ol="oc:design/${k}/${i}" aria-pressed="${i===draft[k]}">
        ${sample(k,i)}<span>${esc(name)}</span></button>`).join("")}</div></fieldset>`;
    return `<div class="oc-editor">${["scene","pose","color","pattern"].map(palette).join("")}
      <div class="oc-options">${option("field")}${option("hello")}</div></div>`+
      row("oc:pick","好きな生き物",draft.photos.length+"/3枚"+(net().fields.favorite&&net().fields.access!=="self"?"":" ・ 非公開"),"photo")+
      row("oc:badges","飾るバッジ",draft.pins.length+"/3個"+(net().fields.badges&&net().fields.access!=="self"?"":" ・ 非公開"),"medal")+
      `<p class="oc-hint">公開先と見せる項目は「公開設定」で選べます。</p>`;
  }
  function pickList(){
    const pool=query?eligible.filter(o=>o.name.includes(query)):eligible;
    const pages=Math.max(1,Math.ceil(pool.length/18));
    page=Math.max(0,Math.min(page,pages-1));
    const list=pool.slice(18*page,18*page+18);
    return `<div class="oc-picker"><label>名前で探す<input type="search" data-oc-query value="${esc(query)}" maxlength="32"></label>
      <small>${draft.photos.length}/3枚</small></div>
      <div class="oc-grid">${list.map(o=>tile(o,"oc:photo/"+o.id,draft.photos.some(a=>a[0]===o.id))).join("")}</div>
      ${list.length?credits(list):`<p>${query?"見つかりませんでした。":"依頼を受けて報告すると、野帳に登録した生き物の写真を選べます。"}</p>`}
      ${pages>1?`<div class="oc-pages">${page?btn("oc:prev","前へ","back"):""}${page+1} / ${pages}${page<pages-1?btn("oc:next","次へ"):""}</div>`:""}`;
  }
  // 閲覧中の公開取り消しや切断を、読み込み待ちと区別する。
  function unavailable(heading,message,head=""){
    return {heading,body:head+`<p class="oc-intro oc-c1" role="status">${message}</p>`,
      foot:btn("back","前の画面に戻る","back","ol-main")};
  }
  function view(id,sub,actionPanel,pending){
    owner=id;section=sub;
    const me=id==="self",conn=net();
    const preview=me&&(sub==="preview"||sub==="share"),opts=sub==="share"?pending:conn.fields;
    const own=me&&!preview;
    const hidden=opts.access==="self" || (opts.access==="group"&&conn.online&&!conn.supportsGroupCards);
    const o=own?publicView(localFields):me?hidden?{}:publicView(opts):conn.extrasOf(id);
    const name=me?ctx.myName():conn.nameOf(id);
    const title=own?book.honours.label||book.notebook.outfit.title():me?
      (!hidden&&opts.title&&!book.honours.data.hide?awardLabel(o.award)||conn.ownTitle:""):conn.titleOf(id);
    const style=me?(own||opts.look?conn.style:"junkan"):conn.roster().find(a=>a[4]===id)?.[3]||"junkan";
    const mood=me?ctx.mood():conn.moodOf(id),activity=me?"":conn.activityOf(id);
    if(!me && !name)return unavailable("調査員証","この人は散歩を終えました。");
    const head=hero(o,name,title,mood,style,activity);
    if(own&&sub==="print"){
      const photos=records(o.photos);
      const pins=(o.pins||[]).flatMap(([i,level])=>badgeList[i]?[{level,label:badgeList[i].name}]:[]);
      return proof.paper({name,style,title,pose:o.pose||0,color:o.color,pattern:o.pattern,scene:o.scene,
        rank:rankName(o),named:!!o.named,count:o.count,records:o.records,hello:CARD_GREETINGS[o.hello],
        field:FIELD_NAMES[fields[o.field-1]],pins,favourites:photos.map(r=>speciesName(r,r.name))});
    }
    const done=btn("back","選び終わる","check","ol-main");
    const privateOnly=opts.access==="self";
    if(sub==="edit")return {heading:"調査員証を編集",body:head+editPanel(),
      foot:privateOnly?btn("oc:preview","見え方を確認","view")+btn("oc:save","保存","check","ol-main"):btn("oc:preview","公開前に確認","view","ol-main")};
    if(sub==="pick")return {heading:"好きな生き物",body:pickList(),foot:done};
    if(sub==="badges"){
      const badges=badgeList.map(({id},i)=>[i,earned[id]]).filter(a=>a[1]>0);
      return {heading:"バッジを選ぶ",body:badges.length?`<p>3個まで選べます。 ${draft.pins.length} / 3</p><div class="oc-pins">${pins({pins:badges},true)}</div>`:"<p>クエストを報告して野帳に登録すると、最初のバッジが手に入ります。</p>",foot:done};
    }
    if(sub.startsWith("pic/")){
      const r=displayPhotos(o).find(item=>item.id===Number(sub.slice(4)));
      if(!r)return unavailable("好きな生き物","この写真は公開されていません。",head);
      const month=Number(r.date?.slice(5,7));
      const season=month&&(["冬","春","夏","秋","冬"][Math.floor(month/3)]);
      return {heading:esc(speciesName(r,r.name)),body:`<figure class="oc-photo">${photo(r,{large:true})}<figcaption>${esc(dateLabel(r.date))}${season?" ・ "+season:""}　学内の観察記録</figcaption>${credit(r)}</figure>
        ${ctx.guide.entry(r,false)}<p class="oc-hint">調査員証の写真を見ても野帳には登録されません。気になったら、散歩で探してみてね。</p>`,
        foot:book.onGoList(r.name)?btn("back","見に行くリストに追加済み","check"):btn("oc:add/"+r.id,"見に行くリストに追加","walk","ol-main")};
    }
    const accent=`oc-paper oc-p${o.pattern||0} oc-c${o.color||0}`;
    const statsAvailable=o.count!=null||o.records!=null||o.cover||o.badges!=null||o.skills?.length||o.levels||o.volumes!=null;
    if(sub==="facts")return statsAvailable
      ? {heading:me?"自分の野帳":"公開中の野帳",body:head+facts(o),foot:""}
      : unavailable("野帳","今は公開されている記録がありません。",head);
    const {actions,foot,gestures,status}=actionPanel();
    if(me&&sub==="outings")return {heading:"交流記録",body:history(totals())+
      `<p class="oc-hint">${conn.fields.outings&&conn.fields.access!=="self"?CARD_ACCESS[conn.fields.access]+"に件数を公開中":"自分だけに表示中"}。写真や試合の詳しい記録はこの端末にだけ残ります。</p>`+
      row("stamps","試合の切手と集合写真","試合順・生き物別","gift")+
      row("lineStamps","散歩の切手","ビンゴの一列と試合の寄り道","book")+
      row("fields","公開設定","見せる相手と項目","view"),foot:btn("back","調査員証に戻る","back")};
    if(sub==="actions")return {heading:"一緒に遊ぶ・設定",body:head+status+actions,foot};
    const label=o.field?FIELD_NAMES[fields[o.field-1]]:"";
    const hello=CARD_GREETINGS[o.hello];
    const intro=[label?"得意分野は"+label+"です。":"",hello].filter(Boolean).join(" ");
    const scope=CARD_ACCESS[opts.access];
    const passage=preview?`<div class="oc-scope-check">
      <b>${privateOnly?"野帳と調査員証は自分だけ。ほかの人には基本情報が見えます。":
        hidden?"今の中継では班限定の表示ができません。自分だけに表示します。":scope+"から見た画面です。"}</b>
      ${walkVisibility(opts)}</div>`:"";
    const reach=own?row("fields","公開設定",scope+"　見せる項目を選ぶ",opts.access==="self"?"lock":"view"):
      !me&&conn.cardInGroup(id)?`<p class="oc-hint">${icon("online")} この班だけに公開中</p>`:"";
    const leaf=statsAvailable?(preview?facts(o):row("oc:facts","野帳を開く",
      own?"装丁、集めた記録と分冊":"見せてくれた記録と成長","book")):"";
    return {heading:preview?"公開の見え方":own?"わたしの調査員証":"プロフィール",body:passage+`<section class="${accent}">${head}${me?"":status}${reach}
      ${ctx.buddies[o.buddy]?`<div class="oc-companion">${icon("paw")} 相棒　<span>${esc(ctx.buddies[o.buddy])}</span></div>`:""}
      ${intro?`<p class="oc-intro">${esc(intro)}</p>`:""}
      ${own&&book.localProgress?row("titles","称号を選ぶ",book.honours.label||"獲得した実績から","medal"):""}
      ${picks(o,own)}${leaf}
      ${own?row("oc:print","調査員証を画像で保存",o.named?"名前と金の縁入り":"50種で名前入りに","photo")+
        row("oc:outings","交流記録","対戦・観戦・切手・集合写真","gift"):o.outings?history(o.outings):""}
      ${me?"":(gestures?`<div class="oc-hi"><h3>${icon("gesture")} 近くであいさつ</h3>${gestures}</div>`:"")+
        row("oc:actions",conn.isBlocked(id)?"やりとりの設定":"一緒に遊ぶ・設定",conn.isBlocked(id)?"ブロック中":"記念撮影・観察ビンゴ・対戦・ミュート","online")}</section>`,
        foot:me?(sub==="share"?btn("back","設定に戻る","back")+btn("access:save",hidden?"設定を保存":opts.access==="group"?"班に公開":"全員に公開","check","ol-main"):
          preview?btn("back","編集に戻る","back")+btn("oc:save",hidden?"保存":opts.access==="group"?"保存して班に公開":"保存して全員に公開","check","ol-main"):
          btn("mood","気分札を変更","smile")+btn("oc:edit","証を編集","outfit","ol-main")):foot};
  }
  function action(cmd,{move,reset,refresh}){
    const [op,n,index]=cmd.split("/");
    if (op==="design" && draft && ["scene","color","pattern","pose"].includes(n) && choices[n][Number(index)+1]) {
      draft[n]=Number(index);
      return refresh();
    }
    if(op==="download"&&owner==="self"&&section==="print")return proof.download();
    if(op==="save"){
      if (!draft) return;
      if (net().fields.access!=="self" && section!=="preview") return move(owner,"preview");
      const stored=writeProgress({[KEY]:JSON.stringify(draft)});
      saved=draft;release();net().publish();
      reset();return showToast(stored?"調査員証を保存しました":"証を変更しました。端末には未保存です。「散歩のデータ」で保存し直せます。");
    }
    if(op==="edit")editing();
    if(op==="add"){
      const record=displayPhotos(owner==="self"?publicView(localFields):net().extrasOf(owner)).find(o=>o.id===+n);
      if(record)book.addToGoList(record.name);
      return refresh();
    }
    if(op==="prev" || op==="next"){page+=op==="prev"?-1:1;return refresh(true);}
    if(op==="photo" || op==="pin"){
      const list=op==="photo"?draft.photos:draft.pins;
      const i=list.findIndex(a=>a[0]===+n);
      if(i>=0)list.splice(i,1);
      else if(list.length===3)return showToast("先に一つ外すと、別のものを選べます。");
      else if(op==="photo"){
        const o=eligible.find(item=>item.id===+n);
        if(o)list.push([o.id,mediaOf(o)]);
      }else if(earned[badgeList[n]?.id])list.push([+n,earned[badgeList[n].id]]);
      return refresh();
    }
    move(owner,cmd);
  }
  function bind(refresh){
    ctx.guide.bind(root);
    root.addEventListener("change",e=>{
      const k=e.target.dataset.ocKey;
      if(draft && Object.hasOwn(choices,k)){
        draft[k]=Number(e.target.value);refresh();
      }
    });
    const search=e=>{
      if(section!=="pick" || !e.target.hasAttribute("data-oc-query") || e.isComposing)return;
      query=e.target.value;page=0;refresh(true);
      root.querySelector("[data-oc-query]")?.focus({preventScroll:true});
    };
    root.addEventListener("input",search);
    root.addEventListener("compositionend",search);
  }
  return {extras,awardLabel,view,action,bind,release,mount:proof.mount,
    get edited(){return !!draft && JSON.stringify(draft)!==initialDraft;}};
}
