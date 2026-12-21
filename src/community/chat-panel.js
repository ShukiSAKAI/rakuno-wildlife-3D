// 広場のあいさつと班だけの会話。自由入力を公開側の送信処理へ渡さない。
import { icon } from "../ui/icons.js";
import { illustration } from "../ui/field-art.js";

const stamps=["glove","watch","flag","heart","chat"];
import { CHAT_CATEGORIES } from "./chat.js";
import { groupText, GROUP_TEXT_MAX, groupAudience } from "./group-text.js";
import { t } from "../locale/i18n.js";

export function createChatPanel({el, net, sendPublic, opened, closed, openTeam}) {
  el.setAttribute("role","dialog");
  el.setAttribute("aria-modal","true");
  const buttons = [...document.querySelectorAll("#pc-chat, #t-chat")];
  const field = () => el.querySelector("#gc-input");
  const log = () => el.querySelector(".gc-history");
  let returnTo=null;
  const trail=[];
  function rememberChannel() {
    trail.push({ privateMode,tab });
    if(trail.length>24)trail.shift();
  }
  function previous(){
    const before=trail.pop();
    if(before) {
      privateMode=before.privateMode && inGroup();
      tab=before.tab;
      render();
      if (privateMode) focus();
      else focusCategory();
      return;
    }
    const back=returnTo;
    toggle(false);
    back?.();
  }
  let tab = 0, privateMode = false, muted = false, unread = 0, group = null, audience = "";
  let draft = "", pending = null, seq = 0, timeout, cooling, until = 0, checkAudience = false;
  let saved = "";
  let composing = false, readLatest = true;
  const messages = [];
  const inGroup = () => !!group && net().supportsGroupChat;
  const canTalk = () => inGroup() && net().groupSize > 0 && net().online;
  const active = () => privateMode && !el.hidden;
  const say = text => {
    const node = el.querySelector(".gc-status");
    if (node) node.textContent = text;
  };
  const focus = () => !document.body.classList.contains("touch") && field()?.focus({preventScroll:true});

  const focusCategory=()=>el.querySelector(".tabs .on")?.focus({preventScroll:true});
  function updateButtons() {
    const amount = unread>9 ? "9+" : String(unread);
    // 描き直されるしおり・オンライン一覧にも印を残す。新着で入力やスクロールを動かさない。
    for (const menu of document.querySelectorAll("#fieldbook,#online-list,#start .signposts")) {
      if (unread) menu.style.setProperty("--gc-amount",JSON.stringify(amount));
      else menu.style.removeProperty("--gc-amount");
    }
    for (const b of buttons) {
      const label = inGroup() ? "班の会話" : "チャット";
      b.setAttribute("aria-label", unread ? t("班の会話・未読 {n}",{n:unread}) : t(label));
      b.setAttribute("aria-expanded", String(!el.hidden));
      b.classList.toggle("has-group", inGroup());
      b.classList.toggle("on", !el.hidden);
      if (unread) b.dataset.unread = amount;
      else delete b.dataset.unread;
      b.querySelector(".t-lab,span").textContent = inGroup() ? "班の会話" : (b.id==="t-chat" ? "会話" : label);
      if (b.id==="pc-chat") b.title = t(label)+" (Enter)";
    }
    const notice = el.querySelector(".gc-unread");
    if (notice) notice.textContent = unread ? amount : "";
    const latest = el.querySelector(".gc-latest");
    if (latest) latest.hidden = !unread;
  }

  function readIfVisible() {
    if (!unread || !active() || document.hidden || !readLatest || !log()?.clientHeight) return;
    unread=0;
    updateButtons();
  }

  function toLatest() {
    readLatest=true;
    showRecipients(false);
    // 横向きでキーボードが履歴を覆っているときは、一度閉じて新着を読めるようにする。
    if (el.classList.contains("gc-small")) field().blur();
    readIfVisible();
  }
  document.addEventListener("visibilitychange",readIfVisible);

  function sizeForKeyboard() {
    const v=window.visualViewport;
    if (!v || !active()) return;
    const bottom=Math.max(0, window.innerHeight - v.height - v.offsetTop);
    el.style.setProperty("--gc-bottom", Math.round(bottom)+"px");
    el.style.setProperty("--gc-space", Math.floor(v.height)+"px");
    el.classList.toggle("gc-compact", v.height < 268);
    el.classList.toggle("gc-small", v.height < 174);
    if (readLatest && log()) log().scrollTop=log().scrollHeight;
    readIfVisible();
  }
  const clearKeyboard = () => {
    window.visualViewport?.removeEventListener("resize",sizeForKeyboard);
    window.visualViewport?.removeEventListener("scroll",sizeForKeyboard);
    el.style.removeProperty("--gc-bottom");
    el.style.removeProperty("--gc-space");
    el.classList.remove("gc-compact","gc-small","gc-check");
  };

  // 宛先の変化だけで入力欄を作り直すと、変換中の文字や選択範囲が失われる。
  function recipients() {
    const names=net().groupIds.map(id=>net().nameOf(id)||t("班の人"));
    const button=el.querySelector(".gc-recipients");
    const list=el.querySelector(".gc-members");
    button.disabled=!names.length;
    button.querySelector(".gc-to").textContent=names.join("、") || "—";
    button.querySelector(".gc-total").textContent=names.length;
    list.replaceChildren(...names.map(name=>{
      const person=document.createElement("li");
      person.dir="auto";
      person.textContent=name;
      return person;
    }));
    if (!names.length) showRecipients(false);
    const empty=el.querySelector(".gc-empty");
    if (empty) {
      empty.querySelector("strong").textContent=canTalk()?"この班だけに届きます":"仲間の参加を待っています";
      empty.querySelector("span").textContent=canTalk()?"班を抜けるか接続が切れると、履歴が消えます。":"招待券を渡すと、一緒に話せるよ。";
    }
  }
  function showRecipients(open) {
    el.classList.toggle("gc-check",open);
    el.querySelector(".gc-recipients").setAttribute("aria-expanded",String(open));
    el.querySelector(".gc-members").hidden=!open;
    if (!open && readLatest) {
      log().scrollTop=log().scrollHeight;
      readIfVisible();
    }
  }

  function append(m) {
    const box=log();
    if (!box) return;
    const bottom=m.mine || readLatest;
    box.querySelector(".gc-empty")?.remove();
    const line=document.createElement("li");
    line.className=m.mine ? "gc-mine" : "gc-other";
    const name=document.createElement("b"), body=document.createElement("span");
    name.textContent=m.mine ? "自分" : m.name;
    name.translate=!!m.mine;
    body.translate=false;
    body.dir="auto";
    body.textContent=m.text;
    line.append(name, body);
    box.append(line);
    if (box.children.length>40) box.firstChild.remove();
    if (bottom && box.clientHeight) {
      readLatest=true;
      box.scrollTop=box.scrollHeight;
      readIfVisible();
    }
  }

  function updateInput() {
    clearTimeout(cooling);
    const input=field();
    if (!input) return;
    const count=[...groupText(input.value)].length;
    const over=count>GROUP_TEXT_MAX, wait=Math.max(0,until-performance.now());
    const msg=el.querySelector(".gc-count"), button=el.querySelector(".gc-submit");
    msg.textContent=over || count>=GROUP_TEXT_MAX-24 ? count+" / "+GROUP_TEXT_MAX : "";
    input.setAttribute("aria-invalid", String(over));
    input.disabled=!canTalk();
    button.disabled=!!pending || !count || over || !canTalk() || wait>0;
    button.classList.toggle("gc-verify",checkAudience && !pending && !over && count>0);
    button.textContent=pending ? "送信中" : wait>0 ? Math.ceil(wait/1000)+" s" : button.classList.contains("gc-verify")?"宛先確認":"送る";
    el.querySelector(".gc-restore").hidden=!saved;
    if (wait>0) cooling=setTimeout(updateInput,Math.min(wait+20,500));
  }

  function render() {
    clearKeyboard();
    composing=false;
    if (privateMode) unread=0;
    el.classList.toggle("gc-private",privateMode);
    el.innerHTML=`<header>
      <button type="button" class="paper-prev chat-prev" aria-label="戻る">${icon("back")} <span>戻る</span></button>
      <div class="gc-where">${inGroup() ? `
        <button type="button" data-channel="group" aria-pressed="${privateMode}">${icon("lock")} 班だけ <small class="gc-unread"></small></button>
        <button type="button" data-channel="public" aria-pressed="${!privateMode}">${icon("gesture")} 全員にあいさつ</button>` :
        `<b>${illustration("glove")} 全員にあいさつ</b>`}</div>
      <button type="button" class="chat-close" aria-label="閉じる">${icon("close")}</button></header>`;
    if (!privateMode) {
      const cat=CHAT_CATEGORIES[tab];
      el.insertAdjacentHTML("beforeend",`<div class="gc-public">
        <div class="tabs">${CHAT_CATEGORIES.map((c,i)=>`<button type="button" data-tab="${i}" aria-pressed="${i===tab}" class="${i===tab?"on":""}">${illustration(stamps[i])}<span>${c.name}</span></button>`).join("")}</div>
        <div class="phrases">${cat.phrases.map(([id,text],i)=>`<button type="button" data-id="${id}"><kbd>${i+1}</kbd>${text}</button>`).join("")}</div>
        <p class="help"><kbd>1</kbd>〜<kbd>${cat.phrases.length}</kbd> で送る　<kbd>←</kbd><kbd>→</kbd> 種類を切り替え</p>
        ${!inGroup()?`<button type="button" class="gc-join">${illustration("friends")} <span>班で話す <small>${group?"中継の更新を待っています":"仲間を誘う・招待券で参加"}</small></span></button>`:""}
      </div>`);
    } else {
      el.insertAdjacentHTML("beforeend",`
        <div class="gc-destination">
          <button type="button" class="gc-recipients" aria-expanded="false" aria-controls="gc-members">
            ${icon("online")} <b>宛先</b> <b class="gc-total"></b><span class="gc-to" translate="no"></span>
          </button>
          <button type="button" class="gc-mute" aria-pressed="${muted}" aria-label="未読の表示を休む">${icon(muted?"mute":"sound")}${muted?"通知なし":"通知"}</button>
        </div>
        <ul class="gc-members" id="gc-members" translate="no" hidden></ul>
        <ol class="gc-history" role="log" aria-live="polite" aria-label="班の会話">
          <li class="gc-empty">${illustration("chat")}<strong></strong><span></span></li>
        </ol>
        <button type="button" class="gc-latest" hidden>${icon("land")} 新しいメッセージを見る</button>
        <button type="button" class="gc-restore" hidden>書きかけの文を切り替える</button>
        <form class="gc-compose" autocomplete="off">
          <label><input id="gc-input" type="text" enterkeyhint="send" aria-label="班に送るメッセージ" placeholder="班にメッセージ" maxlength="640" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="gc-hint"></label>
          <button type="submit" class="gc-submit">送る</button>
        </form>
        <div class="gc-note" id="gc-hint"><span role="status" class="gc-status"></span><span class="gc-count"></span></div>`);
      recipients();
      el.querySelector(".gc-recipients").onclick=()=>showRecipients(!el.classList.contains("gc-check"));
      el.querySelector(".gc-mute").onclick=e=>{
        const b=e.currentTarget;
        muted=!muted;
        b.setAttribute("aria-pressed",String(muted));
        b.innerHTML=icon(muted?"mute":"sound")+(muted?"通知なし":"通知");
        say(muted?"閉じている間は未読の印を出しません":"新しい会話に未読の印を出します");
      };
      field().value=draft;
      for (const m of messages) append(m);
      log().scrollTop=log().scrollHeight;
      readLatest=true;
      log().onscroll=({target:b})=>{
        if (!b.clientHeight || b!==log()) return;
        readLatest=b.scrollHeight-b.scrollTop-b.clientHeight<24;
        readIfVisible();
      };
      updateInput();
      sizeForKeyboard();
      window.visualViewport?.addEventListener("resize",sizeForKeyboard);
      window.visualViewport?.addEventListener("scroll",sizeForKeyboard);
      say(canTalk()?"本名や連絡先は書かないでね。":"仲間が加わると送れます。");
    }
    updateButtons();
  }

  function toggle(show=el.hidden,back) {
    if (show) {
      returnTo=typeof back==="function"?back:null;
      trail.length=0;
      privateMode=inGroup();
      el.hidden=false;
      render();
      opened();
      if (privateMode) focus();
      else if (!document.body.classList.contains("touch")) focusCategory();
    } else if (!el.hidden) {
      returnTo=null;
      trail.length=0;
      field()?.blur();
      el.hidden=true;
      el.replaceChildren();
      clearKeyboard();
      clearTimeout(cooling);
      updateButtons();
      closed();
    }
  }

  // 送信中も次の一文を書ける。中継から返事がないときは自動で再送しない。
  // 相手が入れ替わったときも、書きかけの文を上書きせず、送り直す前に確認する。
  function failed(reason) {
    if (!pending) return;
    if (pending.to!==audience) checkAudience=true;
    if (draft) saved=pending.text;
    else {
      draft=pending.text;
      if (field()) field().value=draft;
    }
    pending=null;
    say(reason);
    updateInput();
  }
  function send() {
    if (!active() || !field() || pending || composing) return;
    const value=groupText(field().value);
    if (!value || [...value].length>GROUP_TEXT_MAX || !canTalk() || performance.now()<until) return;
    if (checkAudience) {
      checkAudience=false;
      showRecipients(true);
      updateInput();
      say("宛先が変わりました。確認して、もう一度送ってね。");
      return;
    }
    if (!net().sendGroupChat(value,++seq)) {
      say("送れませんでした。接続を確かめてね。");
      return;
    }
    pending={seq,text:value,to:audience};
    if (el.classList.contains("gc-check")) showRecipients(false);
    field().value=draft="";
    say("");
    timeout=setTimeout(()=>failed("送れたか確認できません。履歴を確かめてね。"),7000);
    updateInput();
    focus();
  }
  el.addEventListener("focusin",e=>{
    if (e.target===field() && el.classList.contains("gc-check")) showRecipients(false);
  });
  el.addEventListener("input",e=>{
    if (e.target!==field()) return;
    draft=e.target.value;
    say([...groupText(draft)].length>GROUP_TEXT_MAX?"160文字まで送れます。":"");
    updateInput();
  });
  el.addEventListener("compositionstart",()=>{composing=true;});
  el.addEventListener("compositionend",()=>{composing=false;});
  el.addEventListener("submit",e=>{e.preventDefault(); send();});
  el.addEventListener("pointerdown",e=>{if(e.target.closest(".gc-submit"))e.preventDefault();});
  el.addEventListener("click",e=>{
    e.stopPropagation();
    const b=e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.classList.contains("chat-prev")) return previous();
    if (b.classList.contains("chat-close")) return toggle(false);
    if (b.classList.contains("gc-latest")) return toLatest();
    if (b.classList.contains("gc-restore") && saved && active()) {
      [draft,saved]=[saved,draft];
      checkAudience=true;
      field().value=draft;
      updateInput();
      focus();
      return;
    }
    if (b.classList.contains("gc-join")) {
      const origin=returnTo, history=trail.slice();
      toggle(false);
      openTeam(()=>{toggle(true,origin);trail.push(...history);});
      return;
    }
    if (b.dataset.channel && inGroup()) {
      if (b.dataset.channel==="group" && privateMode) {
        const reading=unread>0;
        toLatest();
        if (!reading) focus();
        return;
      }
      if(privateMode === (b.dataset.channel==="group")) return;
      rememberChannel();
      privateMode=b.dataset.channel==="group";
      render();
      if (privateMode) focus();
      else el.querySelector('[data-channel="public"]').focus({preventScroll:true});
    } else if (!privateMode && b.dataset.tab) {
      if(tab===Number(b.dataset.tab))return;
      rememberChannel();
      tab=Number(b.dataset.tab);
      render();
      focusCategory();
    } else if (!privateMode && b.dataset.id) sendPublic(Number(b.dataset.id));
  });
  el.addEventListener("keydown",e=>{
    if (e.key==="Tab" && !e.isComposing && !composing) {
      const controls=[...el.querySelectorAll("button:enabled,input:enabled")].filter(b=>b.getClientRects().length);
      const i=controls.indexOf(document.activeElement);
      e.preventDefault();e.stopPropagation();
      controls[(i+(e.shiftKey?-1:1)+controls.length)%controls.length]?.focus();
      return;
    }
    if (e.target!==field()) return;
    e.stopPropagation();
    if (composing || e.isComposing || e.keyCode===229) return;
    if (e.key==="Escape" || e.key==="Enter") {
      e.preventDefault();
      if (e.repeat) return;
      if (e.key==="Escape") previous();
      else if (!field().value && !pending) toggle(false);
      else send();
    }
  });
  function key(e) {
    if (el.hidden) return false;
    if (e.isComposing || composing || e.keyCode===229) return true;
    if (e.key==="Escape") previous();
    else if (e.target.closest?.("#chat button") && (e.key==="Enter" || e.key===" ")) return true;
    else if (privateMode) {
      if (e.key==="Enter") focus();
      else return true;
    } else {
      const n=Number(e.code.match(/^Digit([1-9])$/)?.[1])-1;
      const phrases=CHAT_CATEGORIES[tab].phrases;
      if (n>=0 && n<phrases.length) sendPublic(phrases[n][0]);
      else if (e.key==="ArrowRight" || e.key==="ArrowLeft") {
        const count=CHAT_CATEGORIES.length;
        rememberChannel();
        tab=(tab+count+(e.key==="ArrowRight"?1:-1))%count;
        render();
        focusCategory();
      } else if (e.key==="Enter") toggle(false);
      else return true;
    }
    e.preventDefault();
    return true;
  }
  function changed() {
    const same=group===net().groupKey;
    const next=groupAudience(net().groupIds);
    if (same && next===audience) return;
    audience=next;
    group=net().groupKey;
    if (!same) {
      messages.length=0;
      draft=saved="";
      muted=checkAudience=false;
      unread=0;
      pending=null;
      clearTimeout(timeout);
      if (active()) toggle(false);
    } else if (active()) {
      checkAudience=!!draft || composing;
      recipients();
      updateInput();
      say("班のメンバーが変わりました。宛先を見てね。");
    } else checkAudience=!!draft;
    if (!el.hidden && !privateMode) render();
    updateButtons();
  }
  function receive(m) {
    if (m.g!==group || !group) return;
    if (pending && m.seq===pending.seq && (m.mine || m.t==="gcError")) {
      clearTimeout(timeout);
      until=performance.now()+(m.wait || 0);
      if (!m.mine) {
        if (m.why==="changed") checkAudience=true;
        return failed(m.why==="wait" ? "少し待ってから送ってね。" :
          m.why==="changed" ? "宛先が変わったので送りませんでした。" : "送れませんでした。本文を確認してね。");
      }
      pending=null;
      updateInput();
    }
    if (m.t!=="gc") return;
    messages.push(m);
    if (messages.length>40) messages.shift();
    if (active()) {
      append(m);
      if (!m.mine && (!readLatest || document.hidden || !log()?.clientHeight)) {
        unread++;
        updateButtons();
      }
    } else if (!m.mine && !muted) {unread++;updateButtons();}
  }
  return {toggle, key, changed, receive};
}
