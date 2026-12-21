import {podium,distinctions,journey,drawJourney} from "./podium.js";
import { illustration } from "../../ui/field-art.js";
import { choiceKey } from "../../ui/choice-focus.js";
import { groupText, GROUP_TEXT_MAX } from "../../community/group-text.js";
import { t } from "../../locale/i18n.js";
import {createPortraits} from "../../community/portraits.js";
import {gamePreview,bindGamePreview} from "../../ui/play-guide.js";
import {readPractice,savePractice,practiceBest} from "./practice-record.js";
import { motionPreference } from "../../ui/motion.js";
// 生き物収集鬼ごっこと生き物争奪戦。部屋と試合の状態は呼び出し側が持ち、操作だけを返す。
import { icon } from "../../ui/icons.js";
import { closeSheet, resetSheet, swipeToClose } from "../../ui/sheet.js";
import { bindTagControls, guardTagResults } from "./tag-controls.js";
import { openFieldnotes, showHuntPhotos, addToAlbum } from "./tag-fieldnotes.js";
import { describeFinish, huntPoints } from "./tag-results.js";
import { POINTS, GROW_BONUS, CATCH_RULE, scoreRow, defaultSeconds, pickCount,
  JUMP_CARDS, SWOOP_DISTANCE, SWOOP_WAIT, WOLF_DISCOUNT, NET_SCALE_V10, PURSUIT_RANGE, PURSUIT_BONUS, SWOOP_HOMING } from "./tag-match.js";
import { RALLY, SET_REWARD, PRIZE, SHARE_MIN } from "./tag-prize.js";
import { SAFE_RADIUS, GRACE_SECONDS, publicFill, fillLimit } from "./tag-npc.js";
import { canFly, FLIGHT_SECONDS, FLIGHT_WAIT } from "./tag-flight.js";
import { durationLabel } from "./tag-scenes.js";
import {COURSES,CHALLENGES,medal,bestRun,courseTime} from "./tag-courses.js";
import {openStampBook} from "./stamp-book.js";
import {mountStudio,studioRoot} from "./team-photo.js";
import { AREAS, getArea } from "./tag-areas.js";
import { drawAreaPreview } from "./tag-map.js";
import { gameGoal, firstPlay, mapKey } from "./tag-primer.js";
import { notebookPath, scenePrint, photoMark } from "../../ui/trail-guide.js";
import { WALK_GOALS } from "../../shiori/shiori-walk.js";

const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[c]);
const skills = [
  ["hide", "leaf", "隠密", "Q", "姿を隠す"],
  ["sense", "search", "察知", "R", "相手の気配を探る"],
  ["flight", "eagle", "ワシ", "E", "ワシを呼ぶ。もう一度押すと降りる"],
  ["web", "spider", "糸", "F", "建物や木に糸を掛ける", "左クリック"],
  ["swoop", "bird", "急襲", "V", `オオタカの急襲。正面へ最大${SWOOP_DISTANCE}m踏み込む`],
  ["jump", "jump", "跳ぶ", "Space", "大ジャンプ。空中では押し続けて滑空"],
  ["dive", "land", "急降下", "C", "空中から急降下する"],
  ["boost", "run", "ダッシュ", "Shift", "押し続けてダッシュする", "右クリック"],
];
const time = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const courseMark = id => illustration({
  dash:"dash",jump:"leap",web:"Arachnida",glide:"sail",dive:"dive",parkour:"tower",
  flight:"steller",swoop:"fly",hide:"leaf",cards:"stamp",chase:"watch",escape:"flag",hunt:"gather",
}[id]);
const deskArt = {
  "data-adjust":"settings","data-courses":"dash","data-stamps":"stamp","data-bots":"team","data-settings":"stopwatch",
  "data-guide":"book","data-walk":"avenue","data-team":"friends","data-other-course":"leap",
  "data-stamp":"stamp","data-team-photo":"camera","data-finds":"gather","data-add-records":"album",
  "data-after-match":"avenue","data-save-replay":"save","data-wish":"boot","data-remove":"camera",
  "data-collection":"stamp","data-film":"play",
};
const row = (attr, symbol, title, note) => `<button type="button" class="tag-row" ${attr}>
  ${Object.hasOwn(deskArt,attr) ? illustration(deskArt[attr]) : icon(symbol)}<b>${title}</b><small>${note}</small></button>`;
const ruleName = rule => rule === "hunt" ? "生き物争奪戦" : rule === "grow" ? "増え鬼" : "通常戦";
const levels = ["やさしい", "ふつう", "とても強い", "はじめて", "強い"];
const difficulty=(level,hunt)=>hunt && level===2 ? "強い" : levels[level];
// 参加人数ごとのおすすめをまとめる。実際の試合と同じ計算で、NPCも人数に含める。
function recommendations(rule, first, limit) {
  if (limit>16) {
    const sample=[first,...[8,16,24,limit].filter(n=>n>first)];
    return sample.map(n=>`${n}人で鬼${pickCount(rule,0,n)}人`).join("、");
  }
  const groups = [];
  for (let n = first; n <= limit; n++) {
    const count = pickCount(rule, 0, n);
    if (groups.at(-1)?.count === count) groups.at(-1).end = n;
    else groups.push({start:n, end:n, count});
  }
  return groups.map(({start, end, count}) =>
    `${start === end ? start : start+"〜"+end}人で鬼${count}人`).join("、");
}
const scenery = {
  central:"校舎の角を曲がり、屋上を渡ろう",
  southwest:"木に糸を掛けて林を抜けよう",
  north:"畑の間の一本道を駆け抜けよう",
  campus:"校舎から森や圃場まで自由に走ろう",
};
function areaRow(area,attr,action) {
  return `<button type="button" class="tag-row tag-area" ${attr}>
    <canvas width="176" height="176" aria-hidden="true"></canvas>
    <span><b>${area.label}</b><small>${scenery[area.id]}</small></span>
    <strong>${action}</strong></button>`;
}
const eagles = ["", "オオワシ", "オジロワシ"];
const huntHelp = `<p>札は早い者勝ち。近づくと自動で拾います。鳥・昆虫・植物がそろったら1組完成。すぐに次の組を集めよう。</p>
  <dl class="tag-pairs hunt-pairs">
    <div><dt>空いている枠に札が入る</dt><dd>2点</dd></div>
    <div><dt>お題に合う</dt><dd>＋4点</dd></div>
    <div><dt>遠征（半径50mにほかの記録が3件以下）</dt><dd>＋4点</dd></div>
    <div><dt>1組そろう</dt><dd>＋12点</dd></div>
  </dl>
  <p>鳥の枠にはどの鳥でも入ります。たとえばお題が「スズメ目」なら、スズメ目の鳥を拾うとさらに4点。枠が埋まっていても、もっと点の高い札を拾うと点数の差だけ得点できます。</p>
  <p>同点なら組数の多い人が上位です。組数も同じなら同じ順位です。</p>
  <p>0点の札を拾っても試合中の能力が伸びます。試合が終わると能力は元に戻ります。</p>`;

// 鬼が5人になっても操作の場所まで名簿が伸びないようにする。同名の人を区別する末尾の番号は残す。
function nameParts(names, full) {
  const limit = full.length <= 24 ? Infinity : [0, 12, 10, 7, 5, 4][names.length];
  return names.map((name, i) => {
    const chars = Array.from(name);
    const short = chars.length <= limit ? name : chars.slice(0, limit-2).join("") + "…" + chars.at(-1);
    const span = document.createElement("span");
    span.textContent = short + (i < names.length-1 ? "、" : "");
    return span;
  });
}

// 中継の確定した合計と基本点の差を表示し、通信の項目は増やさない。
function bonusLine(r) {
  const extra = r.points - scoreRow(r).points;
  if (!(extra > 0)) return "";
  return (r.initial ? "全員捕獲" : r.it ? "最後の逃走者" : "逃げ切り") + " <span>＋" + extra + "点</span>";
}
function prizeLine(r) {
  return [r.prizePoints && "特別な札 <span>＋"+escape(r.prizePoints)+"点</span>",
    r.targetPoints && "3種達成 <span>＋"+escape(r.targetPoints)+"点</span>"].filter(Boolean).join("　");
}
function breakdown(r) {
  const seconds = Math.floor(r.ms / 1000);
  const item = (label, count, pts) =>
    `<div><dt>${label}<small>${escape(count)}</small></dt><dd>${pts}点</dd></div>`;
  return `<section class="tag-tally${r.me ? " tag-me" : ""}">
    <h3><bdi>${escape(r.name)}${r.me ? "（自分）" : ""}</bdi><span>${escape(r.points)}点</span></h3>
    <dl>
      ${item("逃走", seconds+"秒", seconds*POINTS.second)}
      ${item("タッチ", r.catches+"回", r.catchPoints ?? r.catches*POINTS.catch)}
      ${r.itMs == null ? "" : item("鬼の時間", Math.floor(r.itMs/1000)+"秒", Math.floor(r.itMs/1000*CATCH_RULE.it))}
      ${item("札", r.n+"枚", r.n*POINTS.card)}
      ${item("種類", r.unique+"種類", r.unique*POINTS.species)}
      ${item("最初の鬼", r.initial ? "あり" : "なし", r.initial ? POINTS.initial : 0)}
    </dl>
    ${r.prizePoints || r.targetPoints ? `<strong class="tag-bonus">${prizeLine(r)}</strong>` : ""}
    ${bonusLine(r) ? `<strong class="tag-bonus">${bonusLine(r)}</strong>` : ""}
  </section>`;
}

export function createTagUI({ records,avoid,playTape,renderer,openCourses,listCourses,switchMode, previousScreen, clear, talk, onTyping, hall, entry = () => ({access:"full"}), touch, canvas, turn, tapScene, join, leave, quit = () => Promise.resolve(leave()).then(() => true), back, hold, action, groupName, observationLink, huntVisit, openPhotoZoom, terrain, depart }) {
  const panel = document.createElement("section");
  panel.id = "tag-panel";
  panel.className = "sheet";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "tag-title");
  panel.translate = false;
  panel.hidden = true;
  panel.innerHTML = `<div class="sheet-grip"></div>
    <header>${icon("run")}<button type="button" class="tag-return" hidden>${icon("back")}<span></span></button>
      <h2 id="tag-title">生き物収集鬼ごっこ</h2>
      <button type="button" class="tag-close" aria-label="閉じる">${icon("close")}</button>
    </header><div class="tag-page"></div>`;
  let releaseStudio;
  const stage=createPortraits(renderer,panel);
  const page = panel.querySelector(".tag-page");
  const title = panel.querySelector("#tag-title"), previous = panel.querySelector(".tag-return");
  function goBack() {
    if (panel.hidden || !previous.onclick) return false;
    previous.onclick();
    return true;
  }
  panel.querySelector(".tag-close").onclick = quit;
  swipeToClose(panel, "header", () => quit().then((gone) => { if (!gone) panel.style.transform = ""; }));
  panel.addEventListener("keydown", e => {
    // 二択は左右で切り替える。選択欄や試合中の移動キーには触れない。
    const tab=e.target.closest(".tag-desk-tabs button,.drill-tiers button");
    if(tab && (e.key==="ArrowLeft"||e.key==="ArrowRight")){
      e.preventDefault();e.stopPropagation();
      const sibling=tab.previousElementSibling||tab.nextElementSibling;
      sibling?.focus({preventScroll:true});sibling?.click();
      return;
    }
    if (e.key !== "Tab") return;
    const list = [...panel.querySelectorAll("button, input, select, summary, a[href]")].filter(el => !el.disabled && el.offsetWidth);
    if (document.activeElement === list.at(e.shiftKey ? 0 : -1)) {
      e.preventDefault();
      list.at(e.shiftKey ? -1 : 0).focus();
    }
  });

  const hud = document.createElement("div");
  hud.id = "tag-hud";
  hud.hidden = true;
  hud.translate = false;
  hud.innerHTML = `
    <div class="tag-score">
      <button type="button" class="tag-top" aria-expanded="false" aria-controls="tag-details" title="得点と目標を開く">
        <b class="tag-role"></b>
        <strong class="tag-clock" role="timer"></strong>
        <span class="tag-goal"></span>
      </button>
      <div class="tag-power">
        <span class="tag-picks">${icon("leaf")}<b class="tag-count"></b>枚</span>
        <div class="tag-stamina"><span>持久力</span><div role="meter" aria-label="持久力" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>
        <b class="tag-speed"></b><span class="tag-to-jump"></span>
      </div>
    </div>
    <div class="tag-flash" hidden role="status"></div>
    <div class="tag-readout" id="tag-details">
      <div class="tag-midway" hidden role="status" aria-atomic="true"></div>
      <div class="tag-goals" hidden></div>
      <div class="tag-targets" role="group" aria-label="今回の3種"></div>
      <div class="hunt-topics" hidden>
        <div><span>枠</span><span>お題 ＋4点</span><span>得点</span></div>
        ${[["bird","鳥"],["bug","昆虫"],["leaf","植物"]].map(([symbol, label]) =>
          `<div><span>${icon(symbol)}${label}</span><b></b><strong></strong></div>`).join("")}
      </div>
      <div class="tag-oni" role="status" aria-atomic="true" hidden>
        <span class="tag-stamp">${icon("paw")}<b></b></span>
        <div><strong></strong><span></span><bdi></bdi></div>
      </div>
      <div class="tag-abilities" hidden>
        <span>${icon("spider")}捕獲網 ×${NET_SCALE_V10}</span>
        <span data-bear hidden></span>
        <span hidden>${icon("bird")}追撃中</span>
      </div>
      <div class="tag-radar" hidden></div>
      <div class="tag-special" hidden></div>
      <div class="tag-notice" role="status" hidden>
        <i aria-hidden="true"></i><b aria-hidden="true"></b><span></span>
      </div>
    </div>
    <button type="button" aria-label="試合を退出" class="tag-exit">${icon("close")}退出</button>
    <div class="tag-map">
      <canvas width="256" height="256" role="img" aria-label="進行方向が上のミニマップ"></canvas>
      <span hidden></span>
      <button type="button" class="tag-message" hidden>${icon("chat")}${touch?"会話":"Enter"}</button>
    </div>
    <div class="tag-said" role="status" hidden></div>
    <form class="tag-compose" hidden>
      <div class="tag-history" role="log"></div>
      <span id="tag-talk-error" role="alert"></span>
      <label><b></b><input type="text" maxlength="320" autocomplete="off" placeholder="160文字まで" aria-describedby="tag-talk-error"></label>
      <button type="submit">送る</button><button type="button" aria-label="会話を閉じる">${icon("close")}</button>
    </form>
    <div class="tag-skills">${skills.map(([key, symbol, text, shortcut, label, mouse]) => {
      const hint = mouse ? `${mouse}長押し / ${shortcut}` : shortcut;
      const title = touch ? label : `${label}（${hint}）`;
      return `<button type="button" data-skill="${key}" aria-label="${title}" title="${title}">
        ${touch ? icon(symbol) : `<kbd>${hint}</kbd>`}<span>${text}</span>
      </button>`;
    }).join("")}</div>`;
  hud.querySelector(".tag-exit").onclick = quit;
  const talkButton=hud.querySelector(".tag-message"),compose=hud.querySelector(".tag-compose");
  const text=compose.querySelector("input"),said=hud.querySelector(".tag-said");
  const history=compose.querySelector(".tag-history"), scoreButton=hud.querySelector(".tag-top");
  const midway=hud.querySelector(".tag-midway");
  let rankTimer;
  function clearRanking(){
    clearTimeout(rankTimer);
    midway.hidden=true;
    midway.classList.remove("announcing");
    midway.replaceChildren();
  }
  function showRanking(at,{top,self},announce=true){
    clearRanking();
    midway.innerHTML=`<div><span>${at==="half"?"中間発表":"残り1分"}</span><strong>あなたは${self.rank}位</strong></div>
      ${top.map(p=>`<div><b>${p.rank}位</b><bdi>${escape(p.name)}</bdi><span>${p.points}点</span></div>`).join("")}`;
    midway.hidden=false;
    if (!announce) return;
    midway.classList.add("announcing");
    rankTimer=setTimeout(()=>midway.classList.remove("announcing"),5000);
  }
  const steps=hud.querySelector(".tag-to-jump");
  const unread=document.createElement("b");talkButton.append(unread);
  let noticeTimer, missed=0;
  function expand(value){
    hud.classList.toggle("show-stats",value);
    hud.querySelector(".tag-readout").scrollTop=0;
    scoreButton.setAttribute("aria-expanded",String(value));
    scoreButton.title=(value?"得点の詳細を閉じる":"得点と目標を開く")+(touch?"":"（Tab）");
  }
  scoreButton.onclick=()=>expand(!hud.classList.contains("show-stats"));
  function resetChat(){
    clearTimeout(noticeTimer);said.hidden=true;said.textContent="";
    history.replaceChildren();missed=0;unread.textContent="";
  }
  const talkError=compose.querySelector("[role=alert]");
  function messageError(){
    const size=[...groupText(text.value)].length;
    if(size>GROUP_TEXT_MAX)return t("あと{n}文字減らしてください",{n:size-GROUP_TEXT_MAX});
    return size?"":"1〜160文字で入力してください。";
  }
  function feedback(error=""){
    talkError.textContent=error;
    if(error)text.setAttribute("aria-invalid","true");
    else text.removeAttribute("aria-invalid");
  }
  text.oninput=()=>{if(talkError.textContent)feedback(messageError());};
  function stopTyping(){
    if (compose.hidden) return;
    text.blur();compose.hidden=true;compose.reset();feedback();clear?.();
    onTyping?.(false);
  }
  function beginTyping(){
    clear?.();compose.hidden=false;missed=0;unread.textContent="";said.hidden=true;
    history.scrollTop=history.scrollHeight;
    onTyping?.(true);
    text.focus({preventScroll:true});
  }
  talkButton.onclick=beginTyping;
  compose.querySelector("[type=button]").onclick=stopTyping;
  compose.onsubmit=e=>{
    e.preventDefault();
    if(!text.value.trim())return stopTyping();
    // 試合中は散歩の通知が隠れるため、送れなかった理由を入力欄のそばに残す。
    const error=messageError();
    if(!error && talk.say(text.value))return stopTyping();
    feedback(error||"送れませんでした。接続を確かめてください。");
    text.focus({preventScroll:true});
  };
  function talkKey(e){
    if(!compose.hidden){
      if(!e.isComposing && e.type==="keydown"){
        if(e.code==="Escape"){e.preventDefault();stopTyping();}
        else if(e.code==="Tab")choiceKey(compose,e);
      }
      return true;
    }
    if(e.code==="Tab" && !e.altKey && !e.ctrlKey && !e.metaKey){
      e.preventDefault();
      if(e.type==="keydown" && !e.repeat)scoreButton.click();
      return true;
    }
    if(!talkButton.hidden && e.code==="Enter" && e.type==="keydown" && !e.repeat && !e.isComposing){
      e.preventDefault();beginTyping();return true;
    }
    return false;
  }
  function startTalk(training){
    compose.querySelector("b").textContent=training?"待機室の会話":"選手の会話";
    talk?.gameTalk(({message,enabled,own})=>{
      if(enabled!==undefined){
        talkButton.hidden=!enabled;
        if(!enabled){stopTyping();resetChat();}
      }
      if(message && !talkButton.hidden){
        const row=document.createElement("p");
        row.textContent=message;history.append(row);
        if(history.childElementCount>24)history.firstElementChild.remove();
        if(!compose.hidden){history.scrollTop=history.scrollHeight;return;}
        if(own)return;
        unread.textContent=++missed>9?"9+":String(missed);
        said.textContent=message;said.hidden=false;
        clearTimeout(noticeTimer);
        noticeTimer=setTimeout(()=>{said.hidden=true;},2200);
      }
    });
  }
  function endTalk(){
    talk?.gameTalk(null);stopTyping();
    resetChat();talkButton.hidden=true;
  }
  // シートの外を触れたとき、背後の人や画面の操作に届かないようにする。
  const shield = document.createElement("div");
  shield.id = "tag-shield";
  document.body.append(panel, shield, hud);
  const resultInput = guardTagResults(panel,hud);
  const clearControls = bindTagControls(hud, { touch, canvas, turn, tapScene, hold, action });
  const role = hud.querySelector(".tag-role"), clock = hud.querySelector(".tag-clock");
  const map = hud.querySelector(".tag-map canvas"), mapStatus = map.nextElementSibling;
  const goal = hud.querySelector(".tag-goal"), special = hud.querySelector(".tag-special");
  const count = hud.querySelector(".tag-count"), meter = hud.querySelector('[role="meter"]');
  const stamina = hud.querySelector(".tag-stamina"), speed = hud.querySelector(".tag-speed");
  if(touch)hud.append(stamina);
  const badge = hud.querySelector(".tag-oni");
  const abilities = hud.querySelector(".tag-abilities");
  const bear = abilities.querySelector("[data-bear]");
  const topics = hud.querySelector(".hunt-topics");
  const slots = [...topics.querySelectorAll("b")];
  const stamp = badge.querySelector(".tag-stamp b"), headline = badge.querySelector("strong");
  const tip = badge.querySelector("strong + span"), oniName = badge.querySelector("bdi");
  let lastOni, lastSize;
  const radar = hud.querySelector(".tag-radar"), notice = hud.querySelector(".tag-notice");
  const keys = Object.fromEntries([...hud.querySelectorAll("[data-skill]")].map(b => [b.dataset.skill, b]));
  const jumpProgress = document.createElement("small");
  keys.jump.append(jumpProgress);
  let rule = "normal", chosenCount = 0, want = false;
  const practice = {
    normal:{fill:2, level:null, count:0}, grow:{fill:4, level:null, count:0}, hunt:{fill:2, level:0, count:0},
  };
  // 強さを自分で選ぶまでは、少人数はやさしく、7人以上は標準にする。
  const defaultLevel=n=>n>=7 ? 1 : 0;
  function practiceFor(rule, area) {
    const settings = practice[rule];
    const fill=Math.min(settings.fill, area.limit);
    return {...settings, fill, level:settings.level ?? defaultLevel(fill), count:settings.count < fill ? settings.count : 0};
  }
  const friendOptions={tag:{fill:0,level:1},hunt:{fill:0,level:1}};
  let friendsRoom=friendOptions.tag;
  const privateFill=(area,rule)=>Math.min(friendsRoom.fill,fillLimit(area.id,rule));
  // 初回は従来の遊び場から。遊び直すときはゲームごとに直前の会場を覚えておく。
  const lastArea = { tag:"central", hunt:"campus" };
  const durations = new Map();
  const birds={tag:1,hunt:1};
  let bird = 1;
  const menuOffsets = {tag:0,hunt:0}, menuPath=[];
  for (const mode of ["tag","hunt"]) {
    const last=readPractice(mode);
    if(!last)continue;
    lastArea[mode]=last.areaId;
    birds[mode]=last.bird;
    durations.set(mode+last.areaId,last.duration);
    practice[last.rule]={fill:last.fill,count:last.count,level:last.level};
    if(mode==="tag"){rule=last.rule;want=last.want;}
  }
  function keepDesk(){
    rememberOffset();
    const path=menuPath.slice();
    return ()=>menuPath.splice(0,menuPath.length,...path);
  }
  function deskBack(){
    const prev=menuPath.pop();
    if(prev)switchMode(prev);
    else previousScreen?.();
  }
  function rememberOffset(){
    const scroller=page.querySelector(".tag-desk-scroll");
    if(scroller)menuOffsets[scroller.dataset.kind]=scroller.scrollTop;
    page.querySelector("video")?.pause();
  }

  function showPage(view, html, selector, nav) {
    releaseStudio?.();releaseStudio=null;
    stage.stop();
    clearControls();
    hud.hidden = true;
    resetSheet(panel);
    const from = panel.hidden ? "" : panel.dataset.view;
    resultInput(view==="result"||nav?.finished===true);
    panel.dataset.view = view;
    title.textContent = nav?.title || "生き物収集鬼ごっこ";
    rememberOffset();
    previous.hidden = false;
    previous.onclick = nav?.back || (view==="menu"?deskBack:view==="result"&&!talk?.here&&entry().access!=="event"?back:quit);
    previous.lastElementChild.textContent = "戻る";
    page.innerHTML = html;
    panel.hidden = false;
    page.scrollTop = 0;
    // 受付へ戻るときは、開いたときと逆方向から紙を引き戻す。
    if (from && from !== view && !reduced.matches) {
      page.animate([{transform:`translateX(${view==="menu" ? -12 : 12}px)`,opacity:.32},
        {transform:"translateX(0)",opacity:1}],{duration:190,easing:"ease-out"});
    }
    const focus = panel.querySelector(selector);
    if(!touch || !focus?.matches("input,textarea")) focus?.focus({ preventScroll: true });
    const desk=page.querySelector(".tag-desk-scroll");
    if(desk)desk.scrollTop=menuOffsets[desk.dataset.kind];
  }
  function chooseArea(hunt, selected) {
    const back = () => menu("", "[data-areas]", hunt);
    showPage("areas", Object.keys(AREAS).map(id=>getArea(id,hunt?"hunt":rule)).map(a=>areaRow(a,
      `data-area="${a.id}" aria-pressed="${selected===a.id}"`, `2〜${a.limit}人`)).join(""),
      '[aria-pressed="true"]', {title:"会場を選ぶ",label:"受付",back});
    for (const button of page.querySelectorAll("[data-area]")) {
      const area=getArea(button.dataset.area,hunt?"hunt":rule);
      drawAreaPreview(button.querySelector("canvas"),terrain,area);
      button.onclick=()=>{
        lastArea[hunt?"hunt":"tag"]=area.id;
        back();
      };
    }
  }
  function settings(hunt,area,duration) {
    const back = () => adjustments(hunt,"[data-settings]");
    const options = (first,last,selected) => Array.from({length:last-first+1},(_,i)=>
      `<option value="${i+first}" ${selected===i+first?"selected":""}>${i+first}</option>`).join("");
    const fly = canFly(area.id);
    showPage("settings", `
      <form class="tag-options">
        <h3>${illustration("stopwatch")}<span>制限時間<small>${area.label}</small></span></h3>
        <p>練習では${hunt?1:5}分から15分まで、1秒ずつ設定できます。友達の部屋では主催者が決めます。</p>
        <div class="tag-duration">
          <label><select name="minutes">${options(hunt?1:5,15,Math.floor(duration/60))}</select>分</label>
          <label><select name="seconds">${options(0,59,duration%60)}</select>秒</label>
        </div>
        <p class="tag-fixed" ${hall?"hidden":""}>公開対戦は${durationLabel(defaultSeconds(area.id,hunt?7:9))}で固定です。</p>
        ${fly ? `<h3>${illustration("fly")}呼ぶワシ</h3>
          ${[1,2].map(n=>`<label class="tag-eagle"><input type="radio" name="eagle" value="${n}" ${bird===n?"checked":""}>
            ${illustration(n===1?"steller":"whiteTail")}<span>${eagles[n]}<small>${n===1?"白い肩と大きなくちばし":"淡い頭と白い尾"}</small></span></label>`).join("")}
          <details class="tag-fold"><summary>ワシで飛べる時間</summary><p>どちらも向いた方に飛びます。${hunt?"":"通常戦の鬼はいつでも何度でも飛べます。それ以外は"}最大${FLIGHT_SECONDS}秒で、降りて${FLIGHT_WAIT}秒後にまた呼べます。</p></details>` : ""}
        <button class="tag-join" type="submit">決定</button>
      </form>`, "select", {title:fly?"時間とワシ":"制限時間",label:"受付",back});
    const form=page.querySelector("form");
    const {minutes,seconds}=form.elements;
    function limit() {
      seconds.disabled=minutes.value==="15";
      if (seconds.disabled) seconds.value="0";
    }
    minutes.onchange=limit;
    limit();
    form.onsubmit=e=>{
      e.preventDefault();
      durations.set((hunt?"hunt":"tag")+area.id,Number(minutes.value)*60+Number(seconds.value));
      if (fly) bird=birds[hunt?"hunt":"tag"]=Number(form.elements.eagle.value);
      back();
    };
  }

  function opponents(activeRule, area) {
    const hunt = activeRule === "hunt";
    const back = () => adjustments(hunt,"[data-bots]");
    const solo = practiceFor(activeRule, area);
    const select = (id, label, values, selected) => `<label>${label}<select id="tag-${id}">
      ${values.map(([n, text]) => `<option value="${n}" ${selected === n ? "selected" : ""}>${text}</option>`).join("")}
    </select></label>`;
    const sizes = limit => Array.from({length:limit-1}, (_,i) => [i+2, (i+2)+"人"]);
    const strength = (hunt ? [0,1,2] : [3,0,1,4,2]).map(i=>[i,difficulty(i,hunt)]);
    showPage("bots", `
      <form class="tag-options tag-bots">
        <h3>${illustration("team")}<span>ひとりで練習<small>${ruleName(activeRule)}</small></span></h3>
        <p>${area.label}は最大${area.limit}人。${!hunt && area.id!=="campus" ? "学内全域では32人まで遊べます。" : ""}</p>
        ${select("solo-fill", "合計人数", sizes(area.limit), solo.fill)}
        <p id="tag-solo-team" aria-live="polite"></p>
        ${select("solo-level", "NPCの強さ", strength, solo.level)}
        ${hunt ? "" : select("solo-count", "最初の鬼", [[0,"おすすめ"]], solo.count)}
        <div ${hall?"hidden":""}>
        <h3>${icon("lock")}友達と対戦（合言葉）</h3>
        <p>主催者が選んだ人数に足りないときだけ、NPCが加わります。選んだ人数を超えても、定員の${area.limit}人まで友達と遊べます。</p>
        ${select("private-fill", "何人まで補う？", [[0,"人だけ"], ...sizes(fillLimit(area.id,activeRule))], privateFill(area,activeRule))}
        ${select("private-level", "NPCの強さ", strength, friendsRoom.level)}
        <h3>${icon("online")}みんなと対戦（公開）</h3>
        <p>${area.label}では${publicFill(area.id)}人に足りないときだけ「ふつう」のNPCが加わります。</p></div>
        <button class="tag-join" type="submit">決定</button>
      </form>`, "#tag-solo-fill", {title:"対戦相手", label:"受付", back});
    const fill = page.querySelector("#tag-solo-fill");
    const team = page.querySelector("#tag-solo-team");
    const level = page.querySelector("#tag-solo-level");
    let chosenLevel=practice[activeRule].level;
    level.onchange=()=>{chosenLevel=Number(level.value);};
    const count = page.querySelector("#tag-solo-count");
    const target = page.querySelector("#tag-private-fill");
    const strengthField = page.querySelector("#tag-private-level");
    function update() {
      strengthField.disabled = target.value === "0";
      const n = Number(fill.value);
      if (chosenLevel==null) level.value=String(defaultLevel(n));
      put(team, `自分1人 ＋ NPC${n-1}人`);
      if (!count) return;
      count.options[0].textContent = `おすすめ（${pickCount(activeRule, 0, n)}人）`;
      const selected = count.length === 1 ? solo.count : Number(count.value);
      count.length = 1;
      for (let i=1;i<n;i++) count.add(new Option(i+"人",String(i)));
      count.value = String(selected < n ? selected : 0);
    }
    fill.onchange = target.onchange = update;
    update();
    page.querySelector("form").onsubmit = e => {
      e.preventDefault();
      practice[activeRule] = {
        fill:Number(fill.value), level:chosenLevel,
        count:Number(count?.value || 0),
      };
      friendsRoom.fill = Number(target.value);
      friendsRoom.level = Number(strengthField.value);
      back();
    };
  }

  function adjustments(hunt,focus="[data-settings]"){
    const active=hunt?"hunt":rule;
    const key=hunt?"hunt":"tag", area=getArea(lastArea[key],active, hunt?7:9);
    const solo=practiceFor(active,area), fly=canFly(area.id);
    const duration=durations.get(key+area.id)??defaultSeconds(area.id,hunt?7:9);
    const back=()=>menu("", "[data-adjust]",hunt);
    showPage("adjust",`
      <h3 class="match-place">${illustration("map")}<span>${area.label}<small>${hunt?"生き物争奪戦":"生き物収集鬼ごっこ"}</small></span></h3>
      ${hunt?"":`<div class="tag-rules" role="radiogroup" aria-label="試合のルール">
        ${["normal","grow"].map(id=>`<label><input type="radio" name="tag-rule" data-rule="${id}" value="${id}" ${id===rule?"checked":""}>${ruleName(id)}</label>`).join("")}
      </div>
      ${gameGoal(false,false)}
      <label class="tag-want"><input type="checkbox" id="tag-want" ${want?"checked":""}>最初の鬼になる</label>`}
      ${row("data-settings","clock",fly?"時間とワシ":"制限時間",durationLabel(duration)+(fly?"・"+eagles[bird]:""))}
      ${row("data-bots","online","対戦相手",solo.fill+"人・"+difficulty(solo.level,hunt)+(hunt?"":"・鬼"+pickCount(active,solo.count,solo.fill)+"人"))}
      ${row("data-confirm","check","この設定で受付へ","")}`,
      focus,{title:"練習の設定",back});
    page.querySelector("[data-settings]").onclick=()=>settings(hunt,area,duration);
    page.querySelector("[data-bots]").onclick=()=>opponents(active,area);
    page.querySelector("[data-confirm]").onclick=back;
    for(const el of page.querySelectorAll("[data-about]"))el.hidden=el.dataset.about!==active;
    for(const b of page.querySelectorAll("[data-rule]"))b.onchange=()=>{rule=b.value;adjustments(false,`[data-rule="${rule}"]`);};
    if(!hunt)page.querySelector("#tag-want").onchange=e=>{want=e.target.checked;};
  }

  function collection(back,initial){
    openStampBook({page,showPage,records,avoid:avoid(),escape,huntVisit,observationLink,playTape,back,ruleName,row},initial);
  }
  function menu(error = "", focus, hunt = false) {
    const deskKind=hunt?"hunt":"tag";
    bird=birds[deskKind];
    friendsRoom=friendOptions[hunt?"hunt":"tag"];
    const area=getArea(lastArea[deskKind],hunt?"hunt":rule,hunt?7:9);
    const fill=privateFill(area,hunt?"hunt":rule);
    const duration=durations.get((hunt?"hunt":"tag")+area.id) ?? defaultSeconds(area.id,hunt?7:9);
    const fly=canFly(area.id);
    const { access, remaining } = entry();
    const nav={title:"対戦の受付"};
    const tabs=`<div class="tag-desk-tabs" role="group" aria-label="遊びを選ぶ">
      <button type="button" data-game="tag" aria-label="生き物収集鬼ごっこ" aria-pressed="${!hunt}">${illustration("dash")}<span><span class="match-prefix">生き物</span>収集鬼ごっこ</span></button>
      <button type="button" data-game="hunt" aria-label="生き物争奪戦" aria-pressed="${hunt}">${illustration("gather")}<span><span class="match-prefix">生き物</span>争奪戦</span></button></div>`;
    function bindTabs(){
      for(const button of page.querySelectorAll("[data-game]"))button.onclick=()=>{
        if(button.dataset.game===deskKind)return;
        // 同じ二つの受付を何度見比べても、戻る先は元の受付と呼び出し元だけ。
        if(menuPath.at(-1)===button.dataset.game)menuPath.pop();
        else menuPath.push(deskKind);
        switchMode(button.dataset.game);
      };
    }
    if (access === "locked") {
      showPage("menu", `
        ${tabs}
        <div class="tag-access">
          <button type="button" class="ta-picture" data-walk>
            ${scenePrint("walk",photoMark())}<span><b>写真を探しに行く</b><small>散歩に戻る</small></span>
          </button>
          <p>近くの写真を一枚開くと、受付が使えるよ。並木のシオリさんにも話しかけてみよう。</p>
          <details><summary>野帳に残すには</summary>${notebookPath()}</details>
        </div>`, "[data-walk]", nav);
      bindTabs();
      page.querySelector("[data-walk]").onclick = leave;
      return;
    }
    if (access === "invite") {
      const total=WALK_GOALS[deskKind], registered=Math.max(0,total-remaining);
      showPage("menu", `${tabs}
        ${error ? `<p class="tag-error" role="alert">${escape(error)}</p>` : ""}
        <div class="tag-access">
          <button type="button" data-mode="private" class="ta-join" aria-describedby="ta-guest">
            ${illustration("friends")}
            <span><b>友達の部屋に参加</b><small>${hall?"部屋番号を入力":"合言葉を入力"}</small></span>
          </button>
          <small id="ta-guest">招待された試合は、野帳に残りません。</small>
          ${hunt ? "" : `<label class="tag-want"><input type="checkbox" id="tag-want" ${want ? "checked" : ""}>最初の鬼を希望する</label>`}
          <div class="ta-progress">
            ${illustration("book")}
            <div><b>野帳にあと${remaining}種</b><span>${registered} / ${total}種</span></div>
            <progress aria-label="野帳の登録数" value="${registered}" max="${total}"></progress>
            <small>そろうと、ひとりでの練習や部屋作りができるよ。</small>
          </div>
          <button type="button" class="ta-picture" data-guide>
            ${scenePrint(deskKind)}<span><b>遊び方を見る</b><small>${hunt?"鳥・昆虫・植物で1組":"逃げながら札集め"}</small></span>
          </button>
          ${row("data-walk","walk","散歩に戻る","")}
        </div>`,focus || "[data-mode=private]",nav);
      if (!hunt) page.querySelector("#tag-want").onchange = e => { want = e.target.checked; };
      page.querySelector("[data-guide]").onclick = () => guide(hunt,true,area);
      bindTabs();
      page.querySelector("[data-walk]").onclick = leave;
      page.querySelector("[data-mode=private]").onclick = hall ? () => hall(hunt?"hunt":rule,!hunt && want,bird,true) : () => friends({ invited:true, rule:hunt?"hunt":rule,
        areaId:area.id, duration, want:!hunt && want, count:0, fill:0, level:1, bird });
      return;
    }
    const solo=practiceFor(hunt?"hunt":rule,area);
    const best=practiceBest(area.id,hunt?"hunt":rule,duration);
    const modeLabel=hunt?"":ruleName(rule)+"・";
    showPage("menu", `
    <div class="tag-desk-scroll" data-kind="${deskKind}">
      ${tabs}
      ${access==="event" ? "<p><b>体験会</b>　試合を終えて散歩に戻ると、体験会が終了します。</p>" : ""}
      ${error ? `<p class="tag-error" role="alert">${escape(error)}</p>` : ""}
      <button type="button" class="tag-hero" data-guide>
        <img src="assets/ui/guide-${hunt?"hayato":"kakeru"}.webp" alt="">
        <span>${icon(hunt?"leaf":"run")}${hunt?"ハヤトさん":"カケルさん"}</span>
        <strong>${hunt?"鳥・昆虫・植物の<br>札をそろえよう":want?"札で強くなって、<br>みんなを追いかけよう":"札を集めて、<br>鬼から逃げよう"}</strong>
        <small>${icon("play")}遊び方を見る</small></button>
      <div class="tag-map-label">${illustration("map")}練習する会場<button type="button" data-areas>地図で見る</button></div>
      <div class="tag-venues">${Object.keys(AREAS).map((id,i)=>{
        const a=getArea(id,hunt?"hunt":rule,hunt?7:9);
        return `<button type="button" data-venue="${id}" aria-pressed="${id===area.id}">
          <img src="assets/ui/venue-${i}.webp" alt="">${id===area.id?icon("check"):""}<span>${a.label}<small>${a.limit}人まで</small></span></button>`;
      }).join("")}</div>
      <div class="match-links">
      ${access==="event"?"":row("data-stamps","gift","試合の記念切手","生き物別・試合順")}
      ${row("data-courses","run","種目別コース","操作をひとつずつ練習")}
      ${row("data-adjust","controls","練習の設定",modeLabel+durationLabel(duration)+"・"+solo.fill+"人・"+difficulty(solo.level,hunt))}
      </div>
      ${best==null?"":`<p class="tag-record">${icon("medal")}この条件での自己ベスト　<b>${best}点</b></p>`}
      ${hall?"":row('data-mode="private"',"lock","友達と対戦","合言葉・"+(fill?fill+"人まで補充":"人だけ"))}
    </div>
    <div class="tag-dock">
      <button type="button" ${hall?"data-hall":'data-mode="public"'}>${illustration("friends")}みんなと遊ぶ</button>
      <button type="button" data-mode="solo">${icon("play")}ひとりで練習</button>
    </div>`, focus || '[data-game][aria-pressed="true"]',nav);
    bindTabs();
    page.querySelector("[data-stamps]")?.addEventListener("click",()=>collection(()=>menu("","[data-stamps]",hunt)));
    page.querySelector("[data-courses]").onclick=()=>openCourses(area,bird);
    page.querySelector("[data-adjust]").onclick=()=>adjustments(hunt);
    page.querySelector("[data-guide]").onclick=()=>guide(hunt,fly,area);
    page.querySelector("[data-areas]").onclick=()=>chooseArea(hunt,area.id);
    for(const b of page.querySelectorAll("[data-venue]"))b.onclick=()=>{
      lastArea[deskKind]=b.dataset.venue;
      menu("",'[data-venue][aria-pressed="true"]',hunt);
    };
    if (hall) page.querySelector("[data-hall]").onclick=()=>hall(hunt?"hunt":rule,!hunt && want,bird);
    for (const b of page.querySelectorAll("[data-mode]")) {
      b.onclick = () => {
        const mode=b.dataset.mode;
        const activeRule = hunt ? "hunt" : rule;
        const participants = mode === "solo" ? practiceFor(activeRule, area) : mode === "private" ? {...friendsRoom,fill} : {fill:publicFill(area.id), level:1};
        const options = {areaId:area.id, rule:activeRule, count:0, ...participants, want:!hunt && want,
          duration:mode==="public"?defaultSeconds(area.id,hunt?7:9):duration, bird};
        if (mode === "private") friends(options);
        else {
          if(mode==="solo" && access==="full")savePractice(options);
          join(mode, "", options);
        }
      };
    }
  }

  function guide(hunt,fly,area) {
    const campus = area.id === "campus";
    const back = () => menu("", "[data-guide]", hunt);
    const instruction = (symbol,key,text) => `<div>${icon(symbol)}<dt>${key}</dt><dd>${text}</dd></div>`;
    showPage("guide", `
      <div class="tag-guide">
        ${gamePreview(hunt,touch,fly)}
        ${gameGoal(hunt,entry().access==="full")}
        ${firstPlay(hunt,touch,entry().access === "invite",!!hall)}
        <details class="tag-fold"><summary>${icon("run")}${touch?"スマホ":"パソコン"}での走り方</summary>
        <p>${hunt?"鳥・昆虫・植物の写真札を1枚ずつ集めてひと組。":"最初の15秒はみんなで札集め。そのあと鬼ごっこが始まります。"}<b>札は近づくだけで取れます。</b></p>
        <dl>
          ${instruction("person",touch?"なぞる":"W A S D",touch?"向いた方に自動で走ります。景色をなぞって方向転換。":"キーで移動。景色をクリックし、マウスで方向転換。")}
          ${instruction("run",touch?"ダッシュ":"右クリック<br>または Shift",touch?"長押しで加速。指を動かすと曲がれます。":"押している間は加速。離すと持久力が戻ります。")}
          ${instruction("spider",touch?"糸":"左クリック<br>または F",touch?"緑の「糸」で正面の枝や屋上へ。木や建物を直接タップしても掛けられます。「離す」か景色をタップすると離れます。":"建物や木に向き、糸が緑になったら長押し。離すと勢いで飛びます。")}
        </dl>
        </details>
        <details class="tag-fold"><summary>${icon("jump")}ジャンプ・空中の操作・隠れ方</summary>
        <dl>
          ${fly?instruction("eagle",touch?"ワシ":"E",`もう一度押すと降ります。${hunt?"札を取るときは降りましょう。":"札を取るときやタッチするときは降りましょう。通常鬼の鬼だけ時間制限も待ち時間もありません。それ以外は"}最大${FLIGHT_SECONDS}秒間飛べて、降りて${FLIGHT_WAIT}秒後にまた呼べます。`):""}
          ${instruction("jump",touch?"跳ぶ":"Space",(hunt?"鳥と昆虫の札を合わせて"+JUMP_CARDS.join("、")+"枚で二段、三段、四段に成長。":"鳥と昆虫の札でジャンプが育ちます。5分戦は5、14、30枚で二段、三段、四段。長い試合では必要な枚数も増えます。")+"空中で押し直すともう一度ジャンプ。長押しで滑空します。")}
          ${instruction("land",touch?"急降下":"C","上空から一気に降ります。")}
          ${instruction("leaf",touch?"隠密":"Q","相手の視界と地図から隠れます。4m以内では見つかります。")}
          ${instruction("search",touch?"察知":"R","白い矢印で一番近い相手の方向と距離が分かります。"+(hunt?"地図の金の輪は加点札です。":"鬼は逃走者を、逃走者は鬼を探せます。")+"隠れた相手は近くで見つかります。")}
        </dl>
        </details>
        <details class="tag-fold"><summary>${icon("map")}地図と画面の見方</summary>
        ${mapKey(hunt)}
        <p>進む方が上。${hunt ? "「鳥・虫・植」の印を目指そう。察知中は金の輪が加点の目印です。" : "朱色のひし形が鬼。水色の番号は目標の写真札です。"}</p>
        <p>${touch?"頭の上の細い線が持久力です。ジャンプの縁が一周すると、もう一段跳べます。左上の得点を押すと、集めた枚数や速さがわかります。":"Tabキーで試合の詳細を開いたり閉じたりできます。"}</p>
        <p>ダッシュや糸を休むと持久力が戻ります。試合をやめるときは${touch?"「退出」":"Escキー"}を押します。</p>
        </details>
        ${hunt ? "" : `<details class="tag-fold"><summary>${icon("run")}鬼だけの能力</summary>
        <p>最初の15秒が終わると、鬼は急襲を使えます。ほかの能力は自動で働き、逃げる側に戻ると効果が切れます。</p>
        <p><b>クモの捕獲網</b>　普通の札を拾える半径が${NET_SCALE_V10}倍に。追いかけながら道の両側の札を集めよう。金札や朱札の円、タッチの届く距離は変わりません。</p>
        <p><b>ハヤブサの追撃</b>　逃げる人が${PURSUIT_RANGE}m以内にいると、走力が最大${PURSUIT_BONUS}％上がります。隠密や保護が効いている人、すぐにはタッチし返せない相手は追撃の対象外です。</p>
        <p><b>エゾオオカミの持久力</b>　ダッシュで使う持久力が${WOLF_DISCOUNT}％減ります。</p>
        <p><b>ヒグマの底力</b>　捕まえられずに20秒たつと走る速さが6％、40秒で12％上がります。タッチに成功すると元に戻ります。</p>
        <p><b>オオタカの急襲</b>　${touch?"「急襲」":"Vキー"}で正面へ最大${SWOOP_DISTANCE}m踏み込みます。次に使えるのは${SWOOP_WAIT}秒後。交代直後や安全地帯では使えません。${rule==="grow"?"":`正面の左右${Math.round(SWOOP_HOMING.cone*180/Math.PI)}度、${SWOOP_HOMING.range}m以内に逃げる人がいると、踏み込みながら最大${Math.round(SWOOP_HOMING.turn*180/Math.PI)}度まで追いかけて曲がります。`}</p>
        ${rule==="grow" ? "" : "<p><b>鬼どうしの目</b>　ほかの鬼の近くにいる逃走者は、地図に朱色の輪で映ります。隠密中の人は映りません。</p>"}
        ${rule==="grow" ? "<p>鬼が逃げる人より多くなると、追撃、底力、急襲はお休みです。</p>" : ""}
        ${fly ? "<p>ワシに乗っている間は鬼の能力を使えません。飛行中の人も追撃の対象外です。</p>" : ""}</details>`}
        <details class="tag-fold"><summary>${icon("online")}対戦相手の選び方</summary>
        <p>「練習の設定」から「対戦相手」を開くと、自分を含めた合計人数と、ゲームが動かす相手（NPC）の強さを選べます。慣れるまでは「${hunt?"やさしい":"はじめて"}」がおすすめです。</p>
        <p>${hall?"みんなで遊ぶときは、部屋を作った人が相手の強さや人数を決められます。":"公開の部屋では人が集まるのを待ち、"+publicFill(area.id)+"人に足りない分だけ「ふつう」のNPCが加わります。"}</p>
        </details>
        <details class="tag-fold"><summary>${icon("medal")}${hunt?"生き物争奪戦":ruleName(rule)}の得点とルール</summary>
        ${!hunt ? `<p><b>金札と朱札</b>　逃げる人は金札、鬼は朱札。30秒ごとに場所が変わります。10秒の予告が終わったら、半径${SAFE_RADIUS}mの円の中にいる同じ側の人で＋${RALLY.points}点を山分けします（1人${SHARE_MIN}点以上）。ワシからは降りてね。</p>
        <p>持久力が全快し、追い風が${RALLY.wind}秒、気配察知が${RALLY.sense}秒続きます。さらに近くの札を最大${RALLY.count}枚引き寄せます。山分けすると、追い風と気配察知の時間や引き寄せる枚数も人数で分けます。</p>
        <p>円の中でもタッチできます。金札を取った逃走者だけ、${GRACE_SECONDS}秒間タッチから守られます。</p>
        <p><b>目標の3種</b>　秒読みで写真を見たら、ミニマップの水色の番号をたどってみよう。同じ種類なら別の写真でも大丈夫。3種をそろえると一度だけ＋${SET_REWARD.points}点。持久力が全快し、${SET_REWARD.wind}秒間、追い風と気配察知が続きます。</p>` : campus ? `<p><b>注目の札</b>　黄色い矢印と光の柱が全員に同じ札を知らせます。15秒の予告のあと、ワシを降りて最初に札に近づいた人に<b>＋12点</b>。同じ枠が埋まっていても加点します。</p>
        <p>半径${PRIZE.range}mの札を最大${PRIZE.count}枚引き寄せる、持久力が全快して${PRIZE.wind}秒間速く走れる、${PRIZE.sense}秒間相手を察知できる。このうちどれかがその場で発動します。</p>` : ""}
        ${hunt ? huntHelp : `
        <p>鬼ごっこが始まってからも札は拾えます。鳥なら空中制御、クモなら糸の力が伸びます。</p>
        <p>最初の鬼は希望者を優先。希望者が多ければその中から、足りなければほかの人から抽選で選びます。ひとりで練習するときは自分で決められます。</p>
        <p>最初の鬼の数を「おすすめ」にすると、NPCを含めた参加人数で決まります。${recommendations(rule, 2, area.limit)}です。練習や部屋を作るときは、逃げる人を1人以上残して鬼の人数を選べます。</p>
        <p data-about="grow">全員が捕まったら最初の鬼に＋${GROW_BONUS.sweep}点、最後に捕まった人に＋${GROW_BONUS.last}点。時間切れなら逃げ切った人にそれぞれ＋${GROW_BONUS.escape}点です。</p>
        <div>
          <p>総得点が同じなら札が多い人が上位。枚数も同じなら同順位です。</p>
          <dl class="tag-pairs">
            <div><dt>逃げた時間</dt><dd>1秒${POINTS.second}点</dd></div>
            <div><dt>捕まえる</dt><dd>1回${CATCH_RULE.min}〜${CATCH_RULE.max}点</dd></div>
            <div><dt>鬼の時間</dt><dd>1秒${CATCH_RULE.it}点</dd></div>
            <div><dt>札を集める</dt><dd>1枚${POINTS.card}点</dd></div>
            <div><dt>初めての種類</dt><dd>さらに${POINTS.species}点</dd></div>
            <div><dt>最初の鬼</dt><dd>${POINTS.initial}点</dd></div>
          </dl>
        </div>
        <p>捕まえた点は、相手がそれまで逃げ続けた秒数×${CATCH_RULE.rate}点。すぐにタッチし返しても点は少なめです。</p>
        <p>タッチした人とされた人は3秒間、次のタッチをお休み。${rule==="normal"?"直前に自分を捕まえた人には、6秒たち、一度8m以上離れてからタッチできます。":""}</p>
        <p>札の位置は試合用です。集めた記録は試合後に見返せますが、野帳には残りません。</p>`}
        </details>
      </div>
      ${row("data-menu","back","受付に戻る","")}`, ".tag-return", {title:"遊び方",label:"受付",back});
    for (const el of page.querySelectorAll("[data-about]")) el.hidden=el.dataset.about!==rule;
    bindGamePreview(page);
    page.querySelector("[data-menu]").onclick=back;
  }

  function friends(options) {
    const hunt = options.rule === "hunt";
    const area = getArea(options.areaId,options.rule);
    const fill=options.fill;
    const backToMenu = () => menu("", "[data-mode=private]", hunt);
    showPage("friends", `
      <form>
        <label for="tag-pass">${icon("lock")} 友達との合言葉</label>
        <p id="tag-help">同じ合言葉で集まろう。4〜20文字で、ほかで使うパスワードは避けてください。</p>
        <input id="tag-pass" type="password" autocomplete="off" maxlength="128" aria-describedby="tag-help tag-error" required>
        <p id="tag-error" class="tag-error" role="alert" hidden></p>
        ${options.invited ? "<p>友達に部屋を開いてもらってから、合言葉を入力してね。会場とルールは主催者と同じになります。</p>" : `
        <p class="tag-room-area">${icon("map")}${area.label}　2〜${area.limit}人　${durationLabel(options.duration)}</p>
        ${hunt ? "" : `<label for="tag-oni-count" class="tag-setting">${ruleName(rule)}の最初の鬼
          <select id="tag-oni-count" aria-describedby="tag-recommend tag-policy">
            <option value="0">おすすめ（参加人数に合わせる）</option>
            ${Array.from({length:area.limit-1},(_,i)=>`<option value="${i+1}">${i+1}人（${i+2}人以上で開始）</option>`).join("")}
          </select>
        </label>
        <p id="tag-recommend">おすすめは${options.fill ? "NPCを含めて" : ""}${recommendations(options.rule, options.fill || 2, area.limit)}です。</p>`}
        <p id="tag-private-target" role="status"></p>
        <p id="tag-policy">最初に入った人が主催者です。全員が主催者の設定で遊びます。友達がそろったら主催者が「出発」を押してください。</p>`}
        <button type="submit" class="tag-join">友達の部屋に入る</button>
      </form>`, "#tag-pass", {title:"友達と対戦", label:"受付", back:backToMenu});
    const field = page.querySelector("#tag-pass"), error = page.querySelector(".tag-error");
    const setting = page.querySelector("#tag-oni-count");
    function updateTarget() {
      const minimum = Math.max(2,options.count+1);
      options.fill = fill && minimum<=fillLimit(area.id,options.rule) ? Math.max(minimum,fill) : 0;
      const adjusted = options.fill !== fill;
      put(page.querySelector("#tag-private-target"), !options.fill ? (adjusted ? "NPCの補充は合計6人までです。今回は人だけで遊びます。" : "人だけで遊びます。") :
        (adjusted ? `鬼が${options.count}人なので、` : "")+`「${difficulty(options.level,options.rule==="hunt")}」のNPCで合計${options.fill}人まで補います。`);
    }
    if (setting) {
      if (chosenCount >= area.limit) chosenCount=0;
      setting.value = String(chosenCount);
      options.count = chosenCount;
      setting.onchange = () => {
        options.count = chosenCount = Number(setting.value);
        updateTarget();
      };
    }
    if (!options.invited) updateTarget();
    page.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const pass = field.value.trim().normalize("NFC");
      const n = [...pass].length;
      if (n < 4 || n > 20 || /[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/u.test(pass)) {
        error.textContent = "合言葉は前後の空白を除いて4〜20文字で入力してください。";
        error.hidden = false;
        if(!touch) field.focus();
        return;
      }
      field.value = "";
      join("private", pass, options);
    };
  }

  function lobby({ names, wait, privateRoom, rule:activeRule, areaId, duration, count, oniCount, minPlayers, host, wants = [], fill = 0, level = 1 }) {
    const area=getArea(areaId,activeRule);
    const hunt = activeRule === "hunt";
    if (hunt) wants = [];
    if (names.length) lastArea[hunt?"hunt":"tag"]=areaId;
    if (panel.dataset.view !== "lobby" || panel.hidden || panel.classList.contains("closing")) {
      showPage("lobby", `
        <div class="tag-wait">${icon(privateRoom ? "lock" : "online")}
          <span>${privateRoom ? "友達の部屋" : "公開の部屋"}</span><strong></strong></div>
        <div class="tag-room-area">${icon("map")}<b></b></div>
        <div class="tag-room-bots" aria-live="polite"></div>
        <div class="tag-room-rule"></div>
        <p class="tag-state" role="status"></p>
        <button type="button" class="tag-join" data-depart hidden>出発</button>
        <ul class="tag-members"></ul>
        <p>${hunt ? "札に近づいて鳥・昆虫・植物をそろえよう。" : "最初の15秒で生き物の記録を集めよう。"}${touch
          ? "画面をなぞって進む方向を変えます。「糸」か、木や建物を直接タップ。もう一度押すと離せます。ダッシュは長押しです。"
          : "建物や木を向いて「糸」を押し続けると屋上や枝に引き寄せられます。"}</p>
        ${row("data-quit", "back", "部屋を出る", "散歩へ戻る")}`, "[data-quit]", hunt ? {title:ruleName(activeRule)} : null);
      page.querySelector("[data-quit]").onclick = quit;
      page.querySelector("[data-depart]").onclick = depart;
    }
    put(page.querySelector(".tag-wait strong"), `参加者 ${names.length} / ${area.limit}人`);
    put(page.querySelector(".tag-room-area b"), area.label+"　"+durationLabel(duration)+(canFly(areaId)?"　"+eagles[bird]:""));
    const bots = Math.max(0, fill - names.length);
    line(page.querySelector(".tag-room-bots"), !names.length ? "" : bots
      ? `出発予定　${names.length}人 ＋ NPC${bots}人（${difficulty(level,activeRule==="hunt")}）`
      : "人だけで遊びます。");
    const start=page.querySelector("[data-depart]");
    start.hidden=!(privateRoom && host);
    start.disabled=names.length<minPlayers;
    const source = count ? "（主催者が指定）" : "（おすすめ）";
    line(page.querySelector(".tag-room-rule"), hunt ? "鳥・昆虫・植物をそろえよう。お題に合う札はさらに4点！" : names.length
      ? `${ruleName(activeRule)}　最初の鬼は${oniCount}人${source}` : "");
    let state = "接続しています…";
    if (names.length) {
      if (names.length<minPlayers) state=`あと${minPlayers - names.length}人で出発できます`;
      else if (privateRoom) state=host ? "みんながそろったら出発しよう" : "主催者の出発を待っています";
      else state=`あと${Math.max(0, Math.ceil(wait))}秒で出発`;
    }
    put(page.querySelector(".tag-state"),state);
    const members = page.querySelector(".tag-members");
    if (members.children.length !== names.length || names.some((name, i) => {
      const li = members.children[i];
      return name !== li.querySelector("bdi").textContent || !!wants[i] !== li.classList.contains("wants");
    })) {
      members.innerHTML = names.map((name, i) => {
        const roles=[privateRoom && i===0 && "主催者",wants[i] && "鬼希望"].filter(Boolean).join("・");
        return `<li class="${wants[i] ? "wants" : ""}">${icon("person")}<bdi>${escape(name)}</bdi>${
          roles ? `<small>${roles}</small>` : ""}</li>`;
      }).join("");
    }
  }

  let lastCourse,practical;
  function ranking(course,start){
    const box=page.querySelector("[data-ranking]");
    if(!box)return;
    talk.times(course,rows=>{
      if(!box.isConnected)return;
      box.innerHTML="<b>この部屋の自己ベスト</b>"+(rows.length?
        rows.map(({name,mine,ms},i)=>row("data-rival="+i+(mine?" disabled":""),"medal",
          (i+1)+"位　"+escape(name)+(mine?"（自分）":""),courseTime(ms)+(mine?"":"　挑戦"))).join(""):
        "<p>まだ記録がありません。最初の完走を目指そう。</p>");
      for(const b of box.querySelectorAll("[data-rival]:enabled")){
        const rival=rows[Number(b.dataset.rival)];
        b.onclick=()=>start({...course,team:false,rival});
      }
    });
  }
  function courseList(area,shared,start,backToDesk,heat){
    if(heat)practical=heat.startsWith("2-");
    // はじめは一つずつ基本の動作を練習。実戦の記録がある会場ではその続きから。
    else if(practical===undefined)practical=CHALLENGES.some(c=>bestRun(area.id,c.id,true));
    const allowed=c=>["full","event"].includes(entry(c.id==="hunt"?"hunt":"tag").access);
    const list=(practical?CHALLENGES:COURSES).filter(allowed);
    const cards=list.map(c=>{
      const locked=c.id==="flight"&&!canFly(area.id);
      const best=bestRun(area.id,c.id,c.practical);
      return `<button type="button" data-course="${c.id}" ${locked?"disabled":""}>
        ${courseMark(c.id)}<span><b>${c.title}</b><small>${locked?"北の圃場・南西・学内全域で練習":c.goal}</small></span>
        <strong>${locked?"広い会場へ":best?medal(c,best.ms)+courseTime(best.ms):icon("play")+"挑戦"}</strong></button>`;
    }).join("");
    showPage("courses",`<div class="drill-cover"><img alt="" src="assets/ui/venue-${Object.keys(AREAS).indexOf(area.id)}.webp">
      <span>${area.label}<small>${shared?"仲間と練習・部屋内ランキング":"ひとりで練習"}　各2分</small></span></div>
      ${shared?'<button class="tag-row" data-heat hidden></button>':""}
      <div class="drill-tiers"><button data-tier="basic" aria-pressed="${!practical}">基本</button><button data-tier="practical" aria-pressed="${practical}">実戦</button></div>
      <div class="drill-list">${cards}</div>`,"[data-course]:enabled",{title:"種目別コース",back:backToDesk});
    if(shared){
      const invite=page.querySelector("[data-heat]");
      talk.watchHeat((event,left)=>{
        if(!invite.isConnected)return;
        const c=event&&(event.key[0]==="2"?CHALLENGES:COURSES).find(c=>c.id===event.key.slice(2)&&allowed(c));
        invite.hidden=!c;
        if(!c)return;
        const label="一緒にスタート　"+c.title+"（"+(c.practical?"実戦":"基本")+"） あと"+left+"秒";
        if(invite.textContent!==label)invite.textContent=label;
        invite.onclick=()=>start({...c,team:true});
      });
    }
    for(const button of page.querySelectorAll("[data-tier]"))button.onclick=()=>{
      const next=button.dataset.tier==="practical";
      if(next===practical)return;
      practical=next;lastCourse=null;
      courseList(area,shared,start,backToDesk);
      page.querySelector('[data-tier="'+button.dataset.tier+'"]').focus({preventScroll:true});
    };
    if(lastCourse?.area===area.id){
      page.scrollTop=lastCourse.y;
      page.querySelector('[data-course="'+lastCourse.id+'"]:enabled')?.focus({preventScroll:true});
    }
    for(const b of page.querySelectorAll("[data-course]:enabled")){
      const c=list.find(item=>item.id===b.dataset.course);
      b.onclick=()=>{
        lastCourse={area:area.id,id:c.id,y:page.scrollTop};
        const best=bestRun(area.id,c.id,c.practical);
        showPage("drill",`<div class="drill-info"><b>${courseMark(c.id)}${c.goal}</b>
          <p class="drill-input">${icon(touch?"point":"controls")}${touch?c.mobile:c.pc}</p>
          ${c.practical?`<p>${c.tip}</p><p>金 ${c.gold}秒以内　銀 ${Number((c.gold*1.6).toFixed(1))}秒以内　銅 完走</p>`:""}
          <small>${best?"自己ベスト "+courseTime(best.ms)+"　前の自分と走れます。":"制限時間は2分。四段跳びが使えます。"}</small></div>
          ${shared?row("data-team","online","一緒にスタート","出発まで最大15秒"):""}
          ${row("data-start-course","play",shared?"自分のペースで計測":"スタート",area.label)}
          ${shared?'<div data-ranking>記録を確認中…</div>':""}`,"[data-start-course]",{title:c.title,back:listCourses});
        page.querySelector("[data-start-course]").onclick=()=>start(c);
        if(shared){
          page.querySelector("[data-team]").onclick=()=>start({...c,team:true});
          ranking(c,start);
        }
      };
    }
    if(heat){
      const c=list.find(item=>item.id===heat.slice(2));
      if(c&&page.querySelector('[data-course="'+c.id+'"]:enabled'))start({...c,team:true});
    }
  }
  function courseResult(c,area,ms,result,retry,again,shared){
    const best=bestRun(area.id,c.id,c.practical);
    const title=result.timeout?"時間切れ":result.failed?"捕まった！":result.record?"自己ベスト！":"クリア！";
    showPage("drill",`<div class="drill-info"><b>${result.done?illustration("medal"):courseMark(c.id)}${title}</b>
      <p>${result.done?medal(c,ms)+" "+courseTime(ms):c.goal}</p>
      ${result.escape?`<p>逃げた時間 ${courseTime(ms)}　札 ${result.escape.cards}枚</p>`:""}
      <small>${result.unsaved?"記録を保存できませんでした":best?"自己ベスト "+courseTime(best.ms):touch?c.mobile:c.pc}</small></div>
      ${row("data-retry-course","play","もう一度",c.title)}
      ${c.rival&&result.done?`<p>${escape(c.rival.name)}さんの記録 ${courseTime(c.rival.ms)}　${ms===c.rival.ms?"同タイム":(Math.abs(c.rival.ms-ms)<10?"0.01秒未満":courseTime(Math.abs(c.rival.ms-ms)))+(ms<c.rival.ms?" 上回りました":" 届きませんでした")}</p>`:""}
      ${row("data-other-course","run","種目を選ぶ",area.label)}
      ${shared?'<div data-ranking>記録を確認中…</div>':""}`,"[data-retry-course]",{title:c.title,back:again,finished:true});
    if(shared)ranking(c,next=>retry(next));
    page.querySelector("[data-retry-course]").onclick=()=>retry(c);
    page.querySelector("[data-other-course]").onclick=again;
  }
  function play(areaId,eagle,training=false,course) {
    clearRanking();
    const exit=hud.querySelector(".tag-exit");
    exit.innerHTML=icon(training?"back":"close")+(training?"待機室へ":"退出");
    exit.setAttribute("aria-label",training?"練習を終えて待機室へ":"試合を退出");
    exit.onclick=course||!training?quit:leave;
    if(course){
      exit.innerHTML=icon("back")+"種目へ";exit.setAttribute("aria-label","種目を選び直す");
    }
    hud.classList.toggle("is-drill",!!course);
    hud.classList.toggle("is-training",training);
    expand(false);badge.classList.remove("tag-reveal");
    keys.flight.hidden=!canFly(areaId)||!!course&&course.id!=="flight";
    keys.flight.title=eagles[eagle]+"に乗る・降りる"+(touch?"":"（E）");
    closeSheet(panel);
    lastOni = null;
    oniName.title="";oniName.replaceChildren();
    lastSize = 0;
    badge.hidden = true;
    abilities.hidden = true;
    stamina.hidden = !touch;
    hud.hidden = false;
  }
  function placeMeter({x,y,z}) {
    // 壁際などで頭が画面外に出たときは残量を左上に戻す。
    const onScreen = z > -1 && z < 1 && Math.abs(x) < .8 && y < .86 && y > -.75;
    stamina.classList.toggle("overhead", onScreen);
    stamina.style.transform = onScreen
      ? `translate3d(${Math.round((x+1)*innerWidth/2)}px,${Math.round((1-y)*innerHeight/2)}px,0) translate(-50%,-100%)` : "";
    if (stamina.hidden) stamina.hidden = false;
  }
  function put(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }
  function line(el, text) {
    const hidden = !text;
    if (text) put(el, text);
    if (el.hidden !== hidden) el.hidden = hidden;
  }
  // 少人数なら鬼の名前を並べ、大人数なら鬼と逃走者の人数を知らせる。
  function showRole(s) {
    const chase = s.phase === "chase";
    const label = chase ? (s.it ? "あなたが鬼" : "あなたは逃げる") : (s.phase === "prep" ? "準備" : "収集");
    put(role, hud.classList.contains("is-training")?"練習場":touch && chase?(s.it?"鬼":"逃走中"):label);
    role.classList.toggle("it", chase && s.it);
    badge.classList.toggle("it", chase && s.it);
    if(hud.classList.contains("is-training")){
      badge.hidden=false;
      put(headline,"待機室の練習場");
      put(tip,"本戦では強さが元に戻ります");
      put(oniName,"");put(stamp,"練習");
      return;
    }
    if (badge.hidden) badge.hidden = false;
    badge.classList.toggle("tag-reveal", !touch && chase && s.roleLeft > 0);
    const names = s.oniNames;
    const identity=s.rule==="normal" && names.length>5 ? (s.it ? "it" : "runner") : s.oniId;
    if (chase && identity !== lastOni) {
      put(stamp, lastOni == null ? "開始" : s.rule === "grow" ? (names.length > lastSize ? "増加" : "変更") : "交代");
      lastOni = identity;
      lastSize = names.length;
    }
    put(headline, chase ? label + "！" : "");
    let message = s.phase === "gather" ? "記録に近づいて集めよう"
      : touch ? "自動で走ります。なぞって方向転換" : "画面をクリックして視点を操作";
    const list = chase && names.length<=5 && (s.rule==="grow" || !s.it || names.length > 1);
    if (chase) message = s.rule==="grow" ? `逃走${s.remaining}人　`+(list ? "鬼は " : `鬼${names.length}人`)
      : list ? "鬼は " : names.length>5 ? `鬼${names.length}人　逃走${s.remaining}人` : "相手を追ってタッチ！";
    put(tip, message);
    const full = list ? names.join("、") : "";
    if (oniName.title !== full) {
      oniName.replaceChildren(...nameParts(list ? names : [], full));
      oniName.title = full;
      oniName.setAttribute("aria-label", full);
    }
  }
  function showHunt(s) {
    const { score, topics: names } = s.hunt;
    put(role, hud.classList.contains("is-training")?"練習場":touch?"争奪戦":`${score.points}点`);
    put(goal, s.phase === "prep" ? "準備" : touch ? `${score.points}点` : `${score.sets}組`);
    put(count, String(score.n));
    showSlots(score,names);
  }
  function showSlots(score,names){
    topics.dataset.sets=score.sets+"組";
    for (const [i, topic] of slots.entries()) {
      const points = score.slots[i];
      put(topic, names[i] || "—");
      put(topic.nextElementSibling, points ? `${points}点` : "空き");
      topic.parentElement.classList.toggle("filled", points > 0);
    }
  }
  const reduced=motionPreference;
  let stampMotion, stampAt=-Infinity;
  let lastFind="";
  function showNotice(text,color,unlock,symbol,name) {
    const stamp=notice.firstElementChild, label=notice.lastElementChild;
    const changed=notice.hidden || lastFind!==text;
    lastFind=text;
    notice.hidden=!text;
    if(!text)return;
    // 取得した瞬間は短い名前だけを添える。点の内訳と効果は読み上げ用に残す。
    put(stamp.nextElementSibling,color && name ? name : "");
    put(label,text);
    label.classList.toggle("tag-audio-only",!!color);
    const mark=unlock?"jump":symbol||"check";
    if(color && stamp.dataset.mark!==mark){
      stamp.dataset.mark=mark;
      stamp.innerHTML=icon(mark);
    }
    notice.classList.toggle("earned",!!color);
    notice.classList.toggle("unlocked",unlock);
    if (!color) return;
    notice.style.setProperty("--tag-color",color);
    const now=performance.now();
    if (changed && !reduced.matches && (unlock || now-stampAt>260)) {
      stampAt=now;
      stampMotion?.cancel();
      stampMotion=stamp.animate([
        {transform:"rotate(-22deg) scale(1.65)",opacity:0},
        {transform:"rotate(-5deg) scale(.85)",opacity:1,offset:.48},
        {transform:"rotate(-12deg) scale(1.1)",offset:.75},
        {transform:"rotate(-9deg) scale(1)"}
      ],{duration:300,easing:"ease-out"});
      if (unlock) keys.jump.animate([
        {transform:"translateY(0)"},{transform:"translateY(-7px)"},
        {transform:"translateY(2px)"},{transform:"translateY(0)"}
      ],{duration:370,easing:"ease-out"});
    }
  }
  function update(s) {
    if (hud.hidden) return;
    const hunt = s.rule === "hunt";
    abilities.hidden = hunt || s.phase !== "chase" || !s.it || s.flying;
    abilities.lastElementChild.hidden = !s.pursuit;
    bear.hidden=!s.bear;
    if (s.bear) put(bear,"底力 +"+s.bear+"%");
    keys.swoop.hidden=abilities.hidden || !s.swoopEnabled;
    keys.swoop.disabled=!s.canSwoop || s.swoopCooldown>0;
    keys.swoop.classList.toggle("tag-used",s.swooping);
    put(keys.swoop.lastElementChild,s.swoopCooldown>0 && !s.swooping ? Math.ceil(s.swoopCooldown)+"秒" : "急襲");
    if (hud.dataset.rule !== s.rule) {
      hud.dataset.rule = s.rule;
      topics.hidden = !hunt;
      role.classList.remove("it");
      const label = (hunt ? "相手と加点札を探す" : "相手の気配を探る") + (touch ? "" : "（R）");
      keys.sense.title = label;
      keys.sense.setAttribute("aria-label", label);
    }
    if(s.trial){
      if(hunt)showSlots(s.hunt.score,s.hunt.topics);
      const {course,hint}=s.trial;
      put(role,course.title);
      put(goal,hint||"準備");
      put(count,String(s.count));
      badge.hidden=true;
      goals.hidden=false;
      const dive=s.trial.stage===3&&["glide","parkour"].includes(course.id);
      put(goals,(course.rival?"目標 "+courseTime(course.rival.ms)+"　":"")+(dive?(touch?"急降下を長押し":"C を長押し"):s.trial.tip||(touch?course.mobile:course.pc)));
    }
    else if (hunt) showHunt(s);
    else {
      showRole(s);
      put(goal, s.phase === "prep" ? ruleName(s.rule) : `${s.points}点`);
      put(count, String(s.count));
    }
    put(clock, time(Math.max(0, Math.ceil(s.seconds))));
    const fuel = Math.round(100 * Math.max(0, Math.min(1, s.energy / s.maxEnergy)));
    meter.setAttribute("aria-valuenow", String(fuel));
    meter.firstChild.style.transform = `scaleX(${fuel / 100})`;
    meter.classList.toggle("low", fuel < 22 || s.exhausted);
    put(stamina.firstElementChild, s.exhausted ? "回復中" : "持久力");
    put(speed, `${Math.round(s.speed)} m/s`);
    line(radar, s.radar);
    line(mapStatus, [s.hideLeft>0 ? "隠密 "+Math.ceil(s.hideLeft)+"秒" : "",
      s.windLeft>0 ? "追い風 "+Math.ceil(s.windLeft)+"秒" : "",
      s.flying ? Number.isFinite(s.flightLeft) ? "飛行 "+Math.ceil(s.flightLeft)+"秒" : "飛行中" : "",
      s.senseLeft>0 ? "察知 "+Math.ceil(s.senseLeft)+"秒" : ""].filter(Boolean).join("\n"));
    hud.classList.toggle("training-intro",!!s.trainingIntro);
    special.classList.toggle("tag-hint",!s.news);
    line(special, s.special);
    showNotice(hunt && s.phase==="prep"
      ? (touch ? "自動で前進\nなぞって曲がる" : "Wで前進。画面をクリックして視点を操作")
      : s.jumpNotice || s.notice, s.findColor, !!s.jumpNotice, s.findIcon, s.findName);
    keys.jump.classList.toggle("tag-unlock",!!s.jumpNotice);
    if (!keys.flight.hidden) {
      const wait=Math.ceil(s.flightCooldown);
      keys.flight.disabled=wait>0 && !s.flying;
      keys.flight.classList.toggle("tag-used",s.flying);
      keys.flight.setAttribute("aria-pressed",String(s.flying));
      keys.flight.setAttribute("aria-label",s.flying?"ワシから降りる":keys.flight.title);
      put(keys.flight.lastElementChild,s.flying?"降りる":wait>0?wait+"秒":"ワシ");
    }
    keys.web.classList.toggle("tag-ready", !s.flying && s.canHook);
    keys.web.classList.toggle("tag-used", s.hooked);
    keys.web.classList.toggle("tag-idle", !!s.flying);
    put(keys.web.lastElementChild, s.hooked ? (touch ? "離す" : "引く") : "糸");
    if (touch) {
      keys.web.setAttribute("aria-pressed",String(s.hooked));
      keys.web.setAttribute("aria-label",s.hooked ? "糸を離す" : "正面の木や建物に糸を掛ける");
    }
    keys.boost.classList.toggle("tag-used", !!s.boosting);
    keys.jump.classList.toggle("tag-used", !!s.gliding);
    keys.dive.classList.toggle("tag-used", !!s.diving);
    const jump=s.grounded ? (s.jumps>1 ? s.jumps+"段跳び" : "跳ぶ") : s.jumpsLeft ? "残り"+s.jumpsLeft+"回" : "滑空";
    put(jumpProgress.previousElementSibling, s.flying ? "跳ぶ" : jump);
    const next=s.jumpCards[s.jumps-1];
    jumpProgress.hidden=touch || !next || s.flying || !s.grounded;
    if(touch){
      const base=s.jumpCards[s.jumps-2]||0;
      const portion=next && !s.flying ? Math.max(0,(s.wingCards-base)/(next-base)):0;
      keys.jump.style.setProperty("--jump-progress",Math.min(1,portion)+"turn");
      line(steps,next?"鳥・虫 "+s.wingCards+"/"+next:"4段跳び");
      keys.dive.hidden=!!(s.grounded || s.flying);
    }
    if (!jumpProgress.hidden) put(jumpProgress, "鳥・虫 "+s.wingCards+"/"+next);
    if (touch) put(keys.boost.lastElementChild,!abilities.hidden && s.boosting ? "消費−"+WOLF_DISCOUNT+"%" : "ダッシュ");
    const detail=next ? "。次の段まで鳥・昆虫あと"+(next-s.wingCards)+"枚" : "";
    keys.jump.setAttribute("aria-label",jump+"。長押しで滑空"+detail);
    keys.jump.title=keys.jump.getAttribute("aria-label")+(touch?"":"（Space）");
    keys.dive.classList.toggle("tag-idle", s.grounded);
    for (const id of ["jump","boost"]) keys[id].classList.toggle("tag-idle", !!s.flying);
    for (const [id, label] of [["hide", "隠密"], ["sense", "察知"]]) {
      const left = s[id + "Left"], cooldown = s[id + "Cooldown"];
      keys[id].disabled = left > 0 || cooldown > 0;
      keys[id].classList.toggle("tag-used", left > 0);
      put(keys[id].lastElementChild, left > 0 ? `${label}中` : cooldown > 0 ? `${Math.ceil(cooldown)}秒` : label);
    }
  }

  function result(data, returning = false) {
    const { rows, reason, rule:played, stats = [], finds = [] } = data;
    const hunt = played === "hunt";
    const journal = hunt && reason === "time" && data.eligible ? data : null;
    const grow = played === "grow";
    const {me, stopped, heading, verdict} = describeFinish(rows, played, reason);
    const solo=data.practice && !stopped && !data.inHall;
    if(solo && !returning)data.best=practiceBest(data.area.id,played,data.duration,me.points);
    const achieved=data.best==null?"練習の記録を残しました":me.points>data.best?"自己ベストを更新！":"自己ベスト　"+data.best+"点";
    const bonus = [prizeLine(me),grow && bonusLine(me)].filter(Boolean).join("　");
    const escaped = r => (Math.floor(r.ms / 100) / 10).toFixed(1)+"秒";
    const huntTally = r => {
      const {cards, sets} = huntPoints(r, data.setBonus);
      return `<section class="tag-tally${r.me ? " tag-me" : ""}">
        <h3><bdi>${escape(r.name)}${r.me ? "（自分）" : ""}</bdi><span>${escape(r.points)}点</span></h3>
        <dl><div><dt>札と追加点</dt><dd>${cards}点</dd></div>
          <div><dt>${escape(r.sets)}組完成</dt><dd>${sets}点</dd></div></dl>
        ${r.prizePoints || r.targetPoints ? `<strong class="tag-bonus">${prizeLine(r)}</strong>` : ""}
      </section>`;
    };
    const note = journal ? (journal.selected() ? escape(journal.selected())+"を野帳に登録しました。"
      : finds.some(f => journal.eligible(f)) ? "写真を開いて、野帳に登録する1種を選べます。" : "今回は野帳に新しく登録できる生き物がいません。")
      : "写真を開くと、学内で見つかった時期が分かります。";
    const action=(key,pic,text,label)=>`<button type="button" data-${key} aria-label="${label}">${illustration(pic)}<b>${text}</b></button>`;
    const event=entry().access==="event";
    showPage("result", `
    <div class="result-scroll">
      <div class="match-lead">
      ${stopped?"":podium(rows,escape)}
      <section class="tag-finish" tabindex="-1" aria-labelledby="tag-standing">
        <div class="tag-fixture">
          <span>${hunt ? "" : ruleName(played)+"　"}${escape(data.area?.label)}　${rows.length}人</span>
          ${data.duration ? `<span>制限時間 ${durationLabel(data.duration)}</span>` : ""}
        </div>
        <h3 id="tag-standing">${icon(me.winner ? "medal" : "person")}${escape(heading)}<b>${escape(me.points)}点</b></h3>
        <div class="tag-personal">
          <span>札 <b>${escape(me.n)}枚</b></span>
          ${hunt ? `<span>完成 <b>${escape(me.sets)}組</b></span>`
            : `<span>逃走 <b>${escaped(me)}</b></span><span>タッチ <b>${escape(me.catches)}回</b></span>`}
        </div>
        ${bonus ? `<strong class="tag-earned">${bonus}</strong>` : ""}
        <p>${escape(verdict)}</p>
        ${solo?`<p class="tag-record">${icon("medal")}${achieved}</p>`:""}
      </section>
      </div>
      ${finds.length ? `<section class="match-finds">
        ${row("data-finds", "book", "集めた生き物", finds.length+"種類")}
        <p class="tag-revisit" role="status">${note}</p>
        <div class="hunt-photos" role="group" aria-label="集めた生き物の観察記録"></div>
        </section>
        ${data.album?row("data-add-records","photo","野帳に別の記録を残す",data.album.left()?"あと"+data.album.left()+"件":data.album.added.size+"件追加済み"):""}
        ${data.walkAfter ? row("data-after-match", "walk", "一種を選んで寄り道", "散歩へ戻る") : ""}`
        : !me.n ? "<p>次は生き物の札に近づいて、能力を伸ばしてみよう。</p>" : ""}
      ${data.souvenir?row("data-stamp","gift","試合の記念切手","保存中…"):""}
      ${stopped?"":row("data-team-photo","camera","集合写真を撮る",data.inHall?"選手と観戦者で":"CPUと一緒に")}
      ${stopped?"":distinctions(rows,escape)+journey(data.path,"自分")}
      <details class="tag-help tag-standings" ${rows.length <= 4 ? "open" : ""}>
        <summary>みんなの成績</summary>
        ${grow && !stopped ? `<p class="tag-outcome">${reason === "caught" ? "全員捕獲" : "時間切れ"}。ボーナスを含む総得点順です。</p>` : ""}
        <table aria-label="みんなの成績">
        <thead><tr><th>${stopped ? "名前" : "順位・名前"}</th><th>${hunt ? "完成" : "逃げた時間"}</th><th>札</th><th>得点</th></tr></thead>
        <tbody>${rows.map(r => `<tr class="${r.me ? "tag-me" : ""}">
          <th scope="row">${stopped ? "" : escape(r.rank)+"位　"}<bdi>${escape(r.name)}</bdi>${r.me ? "<span>（自分）</span>" : ""}
            ${grow && bonusLine(r) ? `<small class="tag-bonus">${r.initial ? "最初の鬼・" : ""}${bonusLine(r)}</small>`
              : r.initial ? "<small>最初の鬼</small>" : grow ? `<small>${r.it ? "鬼" : "逃走"}</small>` : ""}</th>
          <td>${hunt ? escape(r.sets)+"組" : escaped(r)}</td><td>${escape(r.n)}枚</td><td><b>${escape(r.points)}点</b></td></tr>`).join("")}</tbody>
        </table>
      </details>
      <details class="tag-help${hunt ? " hunt-tally" : ""}"><summary>得点の内訳</summary>
        ${rows.map(hunt ? huntTally : breakdown).join("")}
      </details>
      ${me.n && stats.length ? `<details class="tag-help"><summary>今回伸びた能力</summary>
        <dl class="tag-pairs">${stats.map(s => `<div><dt>${escape(s.label)}</dt><dd>${escape(s.value)}</dd></div>`).join("")}</dl></details>` : ""}
      ${data.saveReplay?`<div class="match-record">
        ${row("data-save-replay","telescope","リプレイを保存","この端末に")}
        <small>選手名と服装も保存します。チャットは残りません。</small></div>`:""}
    </div>
    <div class="match-result-actions">
      ${solo?action("repeat","dash","もう一度","同じ設定でもう一度 "+durationLabel(data.duration)):""}
      ${data.inHall && talk?.here ? action("rematch","friends","待機室","同じ待機室に戻る") : action("back","settings","受付","受付に戻る")}
      ${action("quit","avenue",event?"体験会を終了":"散歩へ",event?"体験会を終えて散歩に戻る":"散歩に戻る")}
    </div>`, ".tag-finish", {title:hunt?ruleName(played):"試合の結果"});
    if(!stopped){stage.refresh();drawJourney(page);}
    const scroll=page.querySelector(".result-scroll");
    function returnPoint(selector) {
      const top=scroll.scrollTop;
      const expanded=[...scroll.querySelectorAll("details")].map(d=>d.open);
      return ()=>{
        if(selector==="[data-after-match]"){
          if(!data.reopen?.())return false;
        }else result(data,true);
        const list=page.querySelector(".result-scroll");
        if(!list)return false;
        list.querySelectorAll("details").forEach((el,i)=>{el.open=expanded[i];});
        list.scrollTop=top;
        const target=list.querySelector(selector);
        // 切手の保存完了を確認してからボタンに戻す。
        queueMicrotask(()=>{
          if(!target?.isConnected||target.disabled)return;
          target.focus({preventScroll:true});
          const win=list.getBoundingClientRect(),r=target.getBoundingClientRect();
          if(r.top<win.top||r.bottom>win.bottom)target.scrollIntoView({block:"nearest"});
        });
        return true;
      };
    }
    const stamp=page.querySelector("[data-stamp]");
    if(stamp){
      stamp.disabled=true;
      data.souvenir.saved.then(ok=>{
        stamp.disabled=!ok;
        stamp.querySelector("small").textContent=ok?"一枚届きました":"端末に保存できませんでした";
      });
      stamp.onclick=()=>collection(returnPoint("[data-stamp]"),data.souvenir.stamp.at);
    }
    page.querySelector("[data-team-photo]")?.addEventListener("click",()=>{
      showPage("photo",studioRoot,".team-studio",{title:"集合写真",back:returnPoint("[data-team-photo]")});
      releaseStudio=mountStudio(page.querySelector(".team-studio"),renderer,{
        rows,attach:data.souvenir?.attach,channel:data.inHall?talk.photos:null,local:me.style||talk?.outfit
      });
    });
    const saveButton=page.querySelector("[data-save-replay]");
    if(saveButton){
      // 写真を開いている間に保存が済んでも、同じ試合を重ねて保存させない。
      const showSave=()=>{
        const state=data.replayStatus;
        const button=page.querySelector("[data-save-replay]");
        if(!button||!scroll.contains(button))return;
        button.disabled=state==="busy"||state==="saved";
        button.querySelector("b").textContent=state==="saved"?"この端末に保存しました":state==="busy"?"保存中…":state==="failed"?"保存できませんでした":"リプレイを保存";
        button.querySelector("small").textContent=state==="saved"?"オンラインの「遊び」から再生":state==="failed"?"もう一度試す":"この端末に";
      };
      saveButton.querySelector("b").setAttribute("role","status");
      saveButton.onclick=async()=>{
        if(saveButton.disabled)return;
        data.replayStatus="busy";showSave();
        try{await data.saveReplay();data.replayStatus="saved";}
        catch{data.replayStatus="failed";}
        finally{data.refreshSave?.();}
      };
      data.refreshSave=showSave;
      showSave();
    }
    function review(initialIndex) {
      const selector=initialIndex==null?"[data-finds]":`[data-preview="${initialIndex}"]`;
      openFieldnotes(finds, { showPage, page, groupName, observationLink, escape, journal, initialIndex, openPhotoZoom,
        huntVisit:hunt && entry().access === "full" ? huntVisit : null, toResult:returnPoint(selector) });
    }
    if (finds.length) {
      page.querySelector("[data-finds]").onclick = () => review();
      page.querySelector("[data-add-records]")?.addEventListener("click",()=>{
        addToAlbum({album:data.album,showPage,page,escape,hunt,back:returnPoint("[data-add-records]")});
      });
      page.querySelector("[data-after-match]")?.addEventListener("click",()=>{
        const resume=returnPoint("[data-after-match]");
        leave();
        data.walkAfter(resume);
      });
      showHuntPhotos(page.querySelector(".hunt-photos"), finds, escape, review);
    }
    page.querySelector("[data-repeat]")?.addEventListener("click",()=>{
      back();
      page.querySelector("[data-mode=solo]")?.click();
    });
    page.querySelector("[data-rematch]")?.addEventListener("click",()=>hall(played));
    page.querySelector("[data-back]")?.addEventListener("click",back);
    page.querySelector("[data-quit]").onclick = leave;
  }

  function close() {
    clearRanking();
    releaseStudio?.();releaseStudio=null;
    stage.stop();
    clearControls();
    rememberOffset();
    menuPath.length=0;
    previous.onclick = null;
    hud.hidden = true;
    const field = page.querySelector("#tag-pass");
    if (field) field.value = "";
    closeSheet(panel, () => page.replaceChildren());
  }
  const goals=hud.querySelector(".tag-goals"),flash=hud.querySelector(".tag-flash");
  let flashTimer,goalTimer;
  const collected=new Set();
  function targets(cards) {
    clearTimeout(flashTimer);clearTimeout(goalTimer);
    flash.hidden=true;
    collected.clear();
    goals.hidden=!cards.length;
    goals.classList.remove("achieved");
    goals.textContent=cards.length?"目標 0/3":"";
  }
  function markTarget(i) {
    collected.add(i);
    const target=hud.querySelector(`.tag-targets [data-index="${i}"]`);
    if(target){
      target.classList.add("found");
      target.setAttribute("aria-label",i+"　"+target.textContent+"　取得済み");
    }
    const n=collected.size;
    goals.textContent=n===3?"3種達成！":"目標 "+n+"/3";
    if(n===3){
      goals.classList.add("achieved");
      goalTimer=setTimeout(()=>{goals.hidden=true;},1800);
    }
  }
  function roleFlash(event,it,value=POINTS.catch) {
    if (touch) return;
    clearTimeout(flashTimer);
    flash.classList.toggle("it",it);
    flash.innerHTML="<small>"+(event==="caught"?"捕まえた！　＋"+value+"点":"捕まった！")+"</small>"+
      (it ? event==="caught" ? "続けて追おう！" : "あなたが鬼！" : "逃げよう！");
    flash.hidden=false;
    if (!motionPreference.matches)
      flash.animate([{opacity:0,transform:"translateY(10px) scale(.88)"},{opacity:1,transform:"scale(1.04)"},{transform:"scale(1)"}],{duration:270,easing:"ease-out"});
    flashTimer=setTimeout(()=>{flash.hidden=true;},1950);
  }
  return { showRanking,collection,courseList,courseResult,talkKey,startTalk,endTalk,stopTyping,typing:()=>!compose.hidden,targets, markTarget, roleFlash, keepDesk, menu, lobby, play, update, map, hud, placeMeter, result, goBack, close };
}
