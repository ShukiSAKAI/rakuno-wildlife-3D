import { motionPreference } from "../ui/motion.js";
// 受け取った順にまとめ、画面に挟み込む小さな登録票。入力を奪わず、次の窓を開けば引っ込む。
import { showWalkPhoto } from "../walk/walk-photos.js";
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";
import { t } from "../locale/i18n.js";
import { rewardProgress } from "../walk/walk-rewards.js";
import { esc } from "../exploration/elements.js";
import { dateInJapan,photoLicense } from "../exploration/records.js";

// 「道具」は親だけを隠し、一時停止の窓は hidden 属性ではなくクラスで隠す。
// 非表示の窓で登録票を塞ぐと、演出を待つ練習と散歩のお知らせまで止まってしまう。
const BLOCKING = "#tag-hud:not([hidden]), dialog[open], [role=dialog]:not([hidden],[hidden] *,dialog:not([open]),dialog:not([open]) *,#start.hidden,#start.hidden *), #fieldbook:not([hidden]), #start:not(.hidden), #startup:not([hidden])";
const shortDay=t=>dateInJapan(t).replaceAll("-",".");
export function cardTime({extra=false,short=false,quiet=false}={}){
  return extra?520:short?950:quiet?1380:2040;
}

export function createDiscovery({ photoOf, bookCount, prefs={}, progress:status, holdToast }) {
  const queue=[];
  let playing=false,poll=0,off=0,fade=0,card;

  // 野帳のボタン（スマホは右下の「野帳」、PC は左上の「野帳を開く」）と、その数字の札
  const bookButton = () => [document.getElementById("t-book"), document.getElementById("pc-book"), document.getElementById("book-btn")].find((b) => b && b.offsetParent);
  function syncCount(bump = false) {
    if (!bump && (playing || queue.length)) return;
    for (const btn of [document.getElementById("t-book"), document.getElementById("pc-book")]) if (btn) countOn(btn, bump);
  }
  function countOn(btn, bump) {
    let c = btn.querySelector(".t-count");
    if (!c) { c = document.createElement("span"); c.className = "t-count"; btn.append(c); }
    const n = bookCount();
    c.hidden = !n;
    if (String(n) === c.textContent) return;
    c.textContent = String(n);
    if (bump && !motionPreference.matches) { c.classList.remove("flip"); void c.offsetWidth; c.classList.add("flip"); }
  }

  function finish(){
    if(!playing)return;
    clearTimeout(off);clearTimeout(fade);
    card?.remove();card=null;playing=false;
    holdToast?.(false);
    syncCount(true);
    bounce();
    schedule(100);
  }
  function play(entries){
    const first=entries.find(v=>!v.extra) || entries[0];
    const {name,b,extra}=first;
    const count=bookCount(),newNames=entries.filter(v=>!v.extra).length;
    const remaining=extra?entries.length-1:newNames-1;
    const short=prefs.shortCelebration,quiet=prefs.quietCelebration||!!extra;
    const progress=rewardProgress({count,...status?.()});
    const unlocked=progress.steps.filter(s=>!s.final&&s.count>count-newNames&&s.count<=count&&s.count>1);
    const times=`${extra?"記録を追加":"野帳に登録"}${remaining>0?"　ほか"+remaining+(extra?"件":"種"):""}`;
    const done=extra&&extra.completed;
    const title=done?"全記録完成":times;
    const badge=extra?`${extra.count} / ${extra.total}件`:`${count}種`;
    const data=photoOf(name,b?.o);
    syncCount(true);
    if(!data)return;
    const {record,label}=data;
    const rights=photoLicense(record);
    const show=!!rights&&!quiet;
    const prize=unlocked.map(s=>s.playable&&s.gift?`${t(s.gift)}が届いたよ`:s.mode?`「${t(s.short||s.label)}」で遊べるよ`:
      s.keepsake?`${t(s.label)}が届いたよ`:`${t(s.label)}を覚えたよ`).join("　");
    playing=true;
    holdToast?.(true);
    card=document.createElement("aside");
    card.className="dc-card"+(short?" dc-short":"")+(quiet?" dc-quiet":"")+(extra?" dc-extra":"");
    card.setAttribute("role","status");
    if(!remaining && !quiet)card.classList.add("dc-one");
    card.innerHTML=`<div class="dc-inner">
      ${quiet?"":`<div class="dc-photo">${illustration("book")}${show?'<img alt="">':""}</div>`}
      <div class="dc-detail">
        <div class="dc-label">${icon(done?"medal":"book")}<span>${esc(title)}</span><strong>${badge}</strong></div>
        <b class="dc-name" translate="no">${esc(label||name)}</b>
        ${!quiet&&record?.sci?`<i class="dc-scientific" translate="no">${esc(record.sci)}</i>`:""}
        ${!quiet?`<div class="dc-dates">${record?.date?`<span>観察 ${esc(record.date.replaceAll("-","."))}</span>`:""}<span class="dc-stamp">登録 ${shortDay(b?.t)}</span></div>`:""}
      </div>
      <div class="dc-footer">
      ${show?`<span class="dc-by" translate="no">写真　${esc(rights.author)} · ${esc(rights.label)}</span>`:""}
      ${extra?"":`<span class="dc-next">${prize?`<strong>${esc(prize)}</strong>`:""}<span>${esc(progress.text)}</span></span>`}
      </div>
    </div>`;
    if(show){
      const img=card.querySelector("img");
      img.onload=()=>img.classList.add("dc-ready");
      img.onerror=()=>img.classList.remove("dc-ready");
      showWalkPhoto(img,record.photo);
    }
    document.body.append(card);
    const time=cardTime({extra:!!extra,short,quiet});
    if(!motionPreference.matches){
      card.classList.add("open");
      fade=setTimeout(()=>card?.classList.add("leave"),time-(extra?85:180));
    }
    off=setTimeout(finish,time);
  }
  function bounce() {
    const btn = bookButton();
    if (!btn || motionPreference.matches) return;
    btn.classList.remove("dc-bounce"); void btn.offsetWidth; btn.classList.add("dc-bounce");
  }
  function schedule(delay){
    if(playing||poll||!queue.length)return;
    poll=setTimeout(next,delay);
  }
  function next(){
    poll=0;
    if(playing||!queue.length)return;
    if(document.hidden||document.querySelector(BLOCKING)){
      schedule(360);
      return;
    }
    play(queue.splice(0));
  }
  function celebrate(ev){
    if(!ev.name||queue.some(a=>a.name===ev.name&&a.b?.o===ev.b?.o))return;
    queue.push(ev);
    schedule(100);
  }

  setTimeout(() => syncCount(false), 0);
  return {
    celebrate,interrupt:finish,
    get pending() { return playing || queue.length>0; },
    syncCount,
  };
}
