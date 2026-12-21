import { illustration } from "../ui/field-art.js";
import { icon } from "../ui/icons.js";
import {guideRibbon} from "../ui/walk-manual.js";
import { scenePrint, photoMark, pictureSteps } from "../ui/trail-guide.js";
import { completed, slotsFor, isPaired, MODES, LINES, THEMES, searchAreas,linesAt } from "./bingo.js";
import { CLUES } from "./party.js";
import { letterLevel } from "./group-page.js";
import { AREA_NAMES,areaIndex,savedPhoto } from "./records.js";
import { esc,attr,back,button,row,heading,help,empty,actions,choose,photo,credits,figure,clueSource,dateLabel } from "./elements.js";

const visibleCredits=(ctx,photos)=>credits(photos.filter(o=>o && letterLevel(ctx,o.id)),undefined,
  o=>letterLevel(ctx,o.id)===1);

const tips={
  shared:"ひとつのマスに一枚。交点を残して、二列同時をねらおう。",
  race:"同じ写真をそれぞれの盤に置こう。先に三列そろえば勝ち。",
  duo:"写真の一部と地図を手がかりに、一列ごとに役割を交代。",
  pair:"盤を使わず一枚を探すよ。当たるたびに役割を交代。",
  event:"三つのお題を選ぼう。あとの六つは開催場所に合わせるよ。",
};
const glyphs={shared:"star",race:"medal",duo:"photo",pair:"map",event:"together"};
const themeArt=key=>({bird:"Aves",plant:"Plantae",insect:"Insecta",fungi:"Fungi",beast:"Mammalia",spider:"Arachnida",
  spring:"bloom",any:"heart",question:"clue",research:"book",zone0:"central",zone1:"field",zone2:"forest",zone3:"map"})[key]||key;
const menu=()=>`<button type="button" class="wx-btn bingo-menu" aria-label="遊び方を選ぶ" ${attr("mode","setup")}>${illustration("play")}<span>遊び方を選ぶ</span><span class="bingo-short">変更</span></button>`;
function resume(which,title,r){
  const isPair=r.mode==="pair";
  const status=isPair?`${r.turn}枚発見`:`${r.card.photos.filter(Boolean).length} / 9 マス・${completed(r.card).length}列`;
  const dots=isPair?illustration("map"):`<span class="bingo-mini" aria-hidden="true">${r.card.photos.map(id=>`<i class="${id?"ink":""}"></i>`).join("")}</span>`;
  return `<button type="button" ${attr("mode",which)} class="bingo-continue">${dots}<span>
    <b>${title}</b><small><span>${MODES[r.mode]}</span>　<span>${status}</span></small></span>${icon("play")}</button>`;
}
// 手順の図は盤の例。ユーザーの実際のカードや手持ちとは混ぜない。
function miniBoard(mode) {
  const cells = mode==="race" ? [0,1,2,3,4,5,7] : mode==="event" ? [0,2,7] : mode==="duo" ? [3,4,5] : [1,3,4,5,7];
  return `<span aria-hidden="true" class="trail-print tp-grid">${Array.from({length:9},(_,i)=>
    `<i class="mini-cell${cells.includes(i) ? " ink":""}${i===4 && mode!=="event" ? " hit":""}">${i===4&&mode!=="event"?icon("star"):""}</i>`).join("")}</span>`;
}
function playExample(mode) {
  const isPair = isPaired(mode);
  const hinge = isPair
    ? [scenePrint("team", '<i class="trail-key">'+icon("map")+'</i>'),"ヒントを交換","写真係と地図係"]
    : [scenePrint("walk",photoMark()),"写真を開く","印から35m以内"];
  const place = isPair ? [scenePrint("walk",photoMark()),"一枚を探す","場所と姿が目印"]
    : [scenePrint("book", '<i class="trail-key">'+icon("point")+'</i>'),"一マス選ぶ","お題に合う写真"];
  const finish = mode==="pair" ? [scenePrint("team"),"役割を交代","次の一枚へ"]
    : [miniBoard(mode), mode==="race"?"三列そろえる":mode==="duo"?"一列で交代":mode==="event"?"お題に挑戦":"一枚で二列",mode==="event"?"三つは主催者が選ぶ":"たて・よこ・ななめ"];
  return pictureSteps([hinge,place,finish],"trail-bingo");
}
function setup(ctx) {
  const {state,live,play}=ctx;
  const solo=play.own(), team=live?.round, last=state.lastTeam;
  const choice=(mode,img,title,desc)=>`<button type="button" ${attr("go","bingo/new/"+mode)} class="bingo-mode">
    ${scenePrint(img,`<i class="bingo-badge">${illustration(({shared:"photo",duo:"team",race:"medal"})[mode])}</i>`)}
    <b>${title}</b><small>${desc}</small></button>`;
  return `<div class="wx-bingo-options">
    ${team?resume("team","班の続きから",team):""}
    ${solo?resume("mine","ひとりで再開",solo):""}
    ${!team && last && !last.winners?.length?row("inherit","","班の続きからひとりで遊ぶ","この端末のひとり用に写します","together"):""}
    ${heading("写真ビンゴ","photo")}
    <div class="bingo-choices">
      ${choice("shared","walk","ひとりで挑戦","一枚で二列をねらう")}
      ${choice("duo","team","班で協力","写真係と地図係で探す")}
      ${choice("race","shiori","先輩と勝負","三列そろえたら勝ち")}
    </div>
    <div class="wx-modes">${row("go","bingo/new/pair",MODES.pair,"盤を使わず一枚を探す","map")}
      ${row("go","bingo/new/event",MODES.event,"場所とお題を選ぶ","together")}</div>
    ${guideRibbon("bingo",document.body.classList.contains("touch"))}
    ${row("go","team","仲間を招待する","合言葉で班に集まろう","online")}</div>`;
}

function newGame(ctx,mode) {
  if (!(mode in MODES)) return setup(ctx);
  const net=ctx.net(),host=!ctx.live || ctx.live.host===net?.myId,team=net?.supportsWalk && net.groupKey;
  const items=Object.entries(THEMES).map(([k,[v]])=>[k,v]);
  const event = mode==="event";
  const caption=mode==="race"?"同じ写真を配ります。先に三列そろえたら勝ち。":
    mode==="duo"?"写真と地図を見比べて、一列ごとに役割を交代します。":
    mode==="pair"?"盤を使わず一枚を探します。当たるたびに役割を交代します。":
    event?"場所とお題を三つ選びます。残りの六マスは場所に合わせて決まります。":tips.shared;
  const more=mode==="race"?"ひとりならシオリさんと交互に一枚ずつ。班では次の写真を出すと前の一手が自動で決まります。同じ写真で三列そろえば引き分けです。":
    isPaired(mode)?"写真係は見た目を、地図係は探す場所を伝えよう。ひとりならシオリさんに聞けます。":
    event?"「これ、何？」は現地で名前が分からなかったものを持ち寄ったときに押します。":
    "一つのマスだけに合う写真は自動で置きます。迷ったら一枚だけ取り置いて、別の写真を探せます。";
  const action=mode==="race"?"シオリさんと対戦":isPaired(mode)?"シオリさんと協力":"ひとりで始める";
  const start=(cmd,label,art,main)=>`<button type="button" ${attr(cmd,mode)} class="wx-btn bingo-start ${main?"primary":""}">${illustration(art)}<span>${label}</span></button>`;
  return `<div class="bingo-new" data-game="${mode}">${back("go","遊び方を選ぶ","bingo/setup")}</div>
    <div class="bingo-part">
      <div>${heading(MODES[mode],glyphs[mode])}${help(caption)}${playExample(mode)}
        ${event?help(more):`<details class="bingo-instructions"><summary>詳しい遊び方</summary>${help(more)}</details>`}
      </div>
      <div>
        ${event?`<div class="bingo-venue">${choose("開催場所","area",AREA_NAMES.map((s,i)=>[i,s]),0)}${["plant","bird","question"].map((v,i)=>choose("お題 "+(i+1),"fixed"+i,items,v)).join("")}</div>`:""}
        ${ctx.state.mine?`<p class="bingo-alert">${icon("info")}<span>ひとりで始めると、今のひとり用の遊びと入れ替わります。</span></p>`:""}
        ${team&&ctx.live?.round?help(host?"班で始めると、みんなの盤を新しくします。":"班の新しい盤は主催者が用意します。"):""}
        <div class="bingo-starts">${start("start",action,mode==="race"?"medal":isPaired(mode)?"chat":"boot",!team||!host)}
        ${team?(host?start("startTeam","班で始める","team",true):""):button("go","team","班をつくる")}</div>
      </div>
    </div>`;
}

function pairHint(ctx,r) {
  if (!r.searching) return empty("お題をすべて見つけたよ！");
  const p=r.role==="photo";
  const id=r.photo || (ctx.hint && !ctx.play.team() ? ctx.state.mine.goal : 0);
  const goal=savedPhoto(ctx.archive,id,r.photoMedia);
  const zone=r.zone?.[2] ?? (goal && areaIndex(goal));
  const partner=!ctx.play.team() || r.alone;
  const showHint=ctx.hint && partner;
  return `<section class="wx-pair">
    <div class="bingo-role">${illustration(p?"photo":"map")}<b>${p?"写真係":"地図係"}</b><small>${r.turn}枚発見</small></div>
    ${p||showHint ? goal ? `<div class="wx-crop">${photo(goal,{large:true,mask:true,urgent:true})}</div>${clueSource(goal,true)}` : empty("苦手な分類か、公開が終わった写真です。お題を替えられます。") : ""}
    ${!p||showHint ? row("range","","地図で範囲を見る",AREA_NAMES[zone] || "候補エリア","map") : ""}
    ${partner ? (showHint ? help("シオリさん「二つの手がかりを重ねて探そう。」") : button("hint","","シオリさんに聞く")) :
      `<details><summary>仲間にヒントを送る</summary>${actions(...CLUES.map((label,i)=>button("clue",i,label)))}</details>
       ${r.clues.map(([user,i])=>`<p><bdi data-keep-original>${esc(ctx.person(user))}</bdi>「<span>${esc(CLUES[i])}</span>」</p>`).join("")}`}
    ${button("nextGoal","","お題を替える","quiet")}</section>`;
}

function raceInfo(ctx,r) {
  const last=savedPhoto(ctx.archive,r.recent,r.recentMedia);
  const result = r.winners.length>1 ? "引き分け！" : r.winners.length ? ctx.person(r.winners[0])+"の勝ち！" : "先に三列で勝ち";
  const scores=r.scores.map(([who,n])=>`<div class="bingo-rival"><span data-keep-original>${esc(ctx.person(who))}</span>
    <span aria-hidden="true">${[0,1,2].map(i=>`<i class="${i<n?"ink":""}"></i>`).join("")}</span><strong>${n}列</strong></div>`).join("");
  const mine=r.scores.find(([who])=>who===ctx.play.user());
  const lead=Math.max(0,...r.scores.map(([,n])=>n));
  // 同点で並んでいるときも順位を決めつけず、進み具合を列数で示す。
  const table=r.scores.length>3 ? `<div class="bingo-standing">${mine?`<b>自分 ${mine[1]}列</b>`:""}<b>先頭 ${lead}列</b></div>
    <details class="bingo-scores"><summary>全員の点数</summary>${scores}</details>` : `<div>${scores}</div>`;
  return `<div class="wx-race"><b>${illustration("medal")}<span data-keep-original>${esc(result)}</span></b>
    ${table}
    ${r.waitMs!=null?"<small>三列目の一枚です。みんなが置いたら結果発表。20秒たつと残りは自動で置きます。</small>":""}
    ${!r.winners.length && last ? `<small>${r.turn}枚目 · ${letterLevel(ctx,last.id)<2?"発見の手紙":esc(last.name)}</small>` : ""}</div>`;
}
function areaHints(ctx,r,i) {
  const spots=searchAreas(r,i,ctx.archive.visible().filter(ctx.available));
  if (!spots.length)return help("今の表示条件では候補がありません。季節や分類の設定を確認してみてね。");
  const total=spots.reduce((n,s)=>n+s.n,0);
  const choices=spots.map((s,index)=>({...s,index})).filter((s,i,all)=>all.findIndex(t=>t.area===s.area)===i);
  return `<details class="wx-ranges"><summary>どこから探す？　候補 ${total}枚</summary>
    ${help("地域ごとに、写真が多い範囲を一つずつ紹介します。押すと地図に丸が付くよ。")}
    ${choices.map(s=>row("areaHint",s.index,AREA_NAMES[s.area],ctx.place(s),"map",s.n+"枚")).join("")}</details>`;
}
function cardHTML(ctx,r) {
  const {card}=r, blocked=!!r.winners?.length;
  const placed=card.photos.filter(Boolean).length;
  const hit=completed(card);
  const pick=ctx.play.pending();
  const o=savedPhoto(ctx.archive,pick,r.pendingMedia);
  const options=slotsFor(card,o);
  const holding=ctx.archive.item(ctx.play.held());
  const me=ctx.play.user();
  const filled=card.photos.map((id,i)=>savedPhoto(ctx.archive,id,card.media?.[i]));
  const pendingLevel=letterLevel(ctx,pick);
  return `<div class="bingo-paper">
    ${options.length?`<div class="wx-chance"><span>${pendingLevel?photo(o,{urgent:true,mask:pendingLevel<2}):icon("chat")}</span><div>${pendingLevel<2?button("cardNote",pick,"手紙を見る"):"<b data-keep-original>"+esc(o.name)+"</b>"}<small>この写真を置くマスを選ぼう</small></div>
      ${!isPaired(r.mode) && r.mode!=="race"?button("hold","",holding?"取り替える":"取り置く"):""}</div>`:""}
    <div class="wx-score"><span>${placed} / 9 マス</span>
      <div class="bingo-chips" aria-hidden="true">${card.photos.map(id=>`<i class="${id?"full":""}"></i>`).join("")}</div>
      <b>${illustration("star")} ${hit.length}列</b></div>
    <div class="wx-board">${card.cells.map((key,i)=>{
      const id=card.photos[i], rec=filled[i], title=THEMES[key][0];
      const marked=Object.entries(card.pencils).filter(([,v])=>v===i).map(([k])=>k===me?"自分":ctx.person(k));
      const good=hit.some(l=>LINES[l].includes(i));
      const can=!blocked && options.includes(i);
      const lines=can ? linesAt(card,i) : 0;
      const action=lines?lines+"列そろう":"置く";
      const level=rec?letterLevel(ctx,id):2;
      const label=level<2?"手紙を見る":id===-1?"持ち寄った":id?rec?.name||"記録あり":title;
      return `<button type="button" ${level<2?attr("cardNote",id):attr(can?"place":"slot",i)} class="wx-tile ${good?"wx-line":""} ${can?"wx-can":""} ${id?"wx-filled":""}${marked.length?" wx-marked":""}"
        data-theme="${key}"
        data-keep-original aria-label="${i+1} ${esc(title)} ${id?esc(label):can?action:""}${marked.length?"　担当 "+esc(marked.join("、")):""}${good?"　完成した列":""}">
        ${rec&&level?photo(rec,{urgent:true,mask:level<2}):`<span class="wx-symbol">${illustration(!level?"chat":id?"stamp":themeArt(key))}</span>`}${rec && level===2 ? `<span class="bingo-seal">${icon(good?"star":"check")}</span>` : ""}<b>${esc(label)}</b>${can?"<strong>"+(lines?icon("star"):icon("plus"))+action+"</strong>":""}
        ${marked.length?`<small>${illustration("flag")}<span>${esc(marked[0])}${marked.length>1?" ほか":""}</span></small>`:""}
      </button>`;
    }).join("")}</div></div>
    <div class="bingo-after">
    ${!o && holding?row("recall","",holding.name+"を置く","取り置き中","photo"):""}
    ${pick && r.mode!=="race"?button("discard","","この一枚は置かない","quiet"):""}
    ${ctx.play.collision?row("compareSlot","","同じマスに届いた二枚","仲間が先に置いた写真と見比べる","photo"):""}
    ${pick && !o && r.mode==="race"?button("autoPlace","","写真を伏せたままおまかせで置く"):""}
    ${!options.length && !blocked && placed<9 ? help(ctx.ui.touch?"マスを押すとヒントが出るよ。35m以内で名札の上の写真か、丸い目印をタップ。":"マスを押すとヒントが出るよ。35m以内で写真か丸い目印をクリック。"):""}
    ${hit.length?row("go","souvenirs","記念切手を見る","日記に残した写真を見返そう","gift",hit.length+"列"):""}
    ${ctx.play.team() && ctx.live.host===ctx.net().myId && filled.some(Boolean) && r.mode!=="race" ? row("go","clubs/gallery","散歩の一枚展へ","班の一枚を選んで期間限定で展示","photo"):""}
    ${visibleCredits(ctx,[...filled,o])}</div>`;
}
function placedPhoto(ctx,o) {
  return o && letterLevel(ctx,o.id)<2 ? row("cardNote",o.id,"発見の手紙","手がかりを見る","chat") : figure(o);
}
export function renderBingo(ctx,path) {
  const r=ctx.play.current();
  if (path==="setup") return setup(ctx);
  if (path==="inherit") return back("go","遊び方を選ぶ","bingo/setup")+help("最後に遊んだ班の盤を、ひとり用の盤に上書きします。日記に残った切手は変わりません。")+button("copy","","引き継いで続ける","primary");
  if (path.startsWith("new/")) return newGame(ctx,path.slice(4));
  if (!r) return setup(ctx);
  if (path==="collision") {
    const c=ctx.play.collision;
    return back("go","盤へ戻る","bingo")+heading("同じマスに届いた二枚","photo")+
      `<div class="wx-two">${placedPhoto(ctx,ctx.archive.item(c?.id))}${placedPhoto(ctx,savedPhoto(ctx.archive,r.card.photos[c?.slot],r.card.media?.[c?.slot]))}</div>`;
  }
  if (path==="slot") {
    const i=ctx.value,theme=r.card.cells[i],id=r.card.photos[i];
    const o=savedPhoto(ctx.archive,id,r.card.media?.[i]);
    const wanted=r.card.pencils[ctx.play.user()]===i;
    return back("go","盤へ戻る","bingo")+`<div class="bingo-theme">${illustration(themeArt(theme))}<div><b>${esc(THEMES[theme][0])}</b>${help(THEMES[theme][1])}</div></div>`+
      (id ? (o?placedPhoto(ctx,o)+help(ctx.person(r.card.placed[i])+"が置いた一枚"):empty(id===-1?"観察会で持ち寄った一マス":"この写真は表示できません。")) :
      theme==="question" ? button("question",i,"みんなで持ち寄った","primary"):
      actions(r.mode!=="race"?button("aim",i,wanted?"担当の印を外す":"このマス、行ってくる","primary"):"",button("close","","探しに行く"))) +
      (id || theme==="question" || isPaired(r.mode) || r.winners?.length ? "" : areaHints(ctx,r,i));
  }
  return `<div class="wx-lineup"><div><small>${ctx.play.team()?"班の散歩":r.mode==="race"||isPaired(r.mode)?"シオリさんと":"ひとりの散歩"}</small><b>${esc(MODES[r.mode])}</b></div>${menu()}</div>
    <div class="bingo-game" data-game="${r.mode}">
      <div class="bingo-partner">${isPaired(r.mode)?pairHint(ctx,r):r.mode==="race"?raceInfo(ctx,r):""}</div>
      ${r.mode!=="pair"?cardHTML(ctx,r):""}
      <div class="bingo-options">
        <details class="bingo-instructions"><summary>遊び方を見る</summary>${playExample(r.mode)}${help(tips[r.mode])}</details>
        ${actions(button("close","","散歩に戻る","primary"),button("go","team","仲間・集合旗"))}
      </div></div>`;
}

export function souvenirs(ctx) {
  const list=ctx.state.souvenirs;
  const extra=ctx.memories?.() || "";
  return back("diary","散歩日記へ")+heading("散歩の記念切手","gift")+extra+
    (!list.length && !extra ? empty("ビンゴで一列そろえると、ここに三枚の写真が並びます。"):"")+
    list.map(s=>{
      const photos=s.photos.map((id,i)=>savedPhoto(ctx.archive,id,s.media?.[i]));
      return `<article class="wx-postcard"><b><span data-keep-original>${dateLabel(s.date)}</span>　<span>${esc(MODES[s.mode])}</span></b>
        <div>${photos.map((o,i)=>{
          if (!o) return empty(s.photos[i]===-1?"持ち寄り":"記録");
          const level=letterLevel(ctx,o.id);
          return `<button type="button" ${attr(level<2?"cardNote":"zoom",o.id)} class="${o.id===s.cross?"wx-postmark":""}">${o.id===s.cross?illustration("stamp"):""}${level?photo(o,{mask:level<2}):icon("chat")}<small data-keep-original>${level<2?"手紙を見る":esc(o.name)}</small></button>`;
        }).join("")}</div>
        ${s.cross?help("交点の一枚で、二列以上がそろいました。"):""}${visibleCredits(ctx,photos)}</article>`;
    }).join("") + row("go","bingo","ビンゴを開く","","star");
}
