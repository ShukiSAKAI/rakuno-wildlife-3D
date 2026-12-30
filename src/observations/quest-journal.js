import { mediaOf } from "../exploration/records.js";
import { isManualPause, pauseQuest } from "./quest-limit.js";

// 旧版の発見にも対応する。控えに記録された写真が変わった場合は、同種の別の写真で報告しない。
export function matchingDiscovery(s,name,field,ledger,avoid) {
  if (!s.found || s.fo == null) return true;
  if (!Number.isSafeInteger(s.fo)) return false;
  const record=field.byId.get(s.fo);
  if (!record || record.name!==name || avoid.has(record.group) || avoid.has(record.iconic)) return false;
  const original=s.foundMedia ?? ledger.held?.[s.fo]?.media ?? ledger.seen?.[s.fo]?.media;
  const current=mediaOf(record);
  return current>0 && (original==null || current===original);
}

// 既に報告した履歴、友好度、野帳の気づき、受注前の控えは残す。
export function clearQuest(s) {
  for (const key of ["paused","manualPause","foundMedia","at","hintStart","trail","challenge",
    "story","fo","sh","eased","inSaid","answers","answer"]) delete s[key];
  s.active=null;
  s.found=false;
  s.hint=false;
  return true;
}

// 変更するのは行の直下だけ。写真や回答の中身と、会話が参照中の行そのものは差し替えない。
export function saveQuestChange(rows,change,persist) {
  const before=rows.map(s=>({...s}));
  const changed=change();
  if (changed && persist()===true) return "saved";
  rows.forEach((s,i)=>{
    for (const key of Object.keys(s)) delete s[key];
    Object.assign(s,before[i]);
  });
  if (!changed) return "stale";
  // 書き込みに失敗した内容は保存待ちにも入る。後の再試行でも変更前の状態を使う。
  return persist()===true ? "restored" : "pending";
}

const group = s => s.paused ? "paused" : s.found ? "ready" : s.story===s.active ? "story" : "search";

// 一覧の表示と操作だけを扱う。件数、再開条件、保存先は本編と同じものを使う。
export function questJournal(root,ctx) {
  const {st,esc,t,icon}=ctx;
  let selected="", counts={}, mine=[], stopped=[];
  const labels={search:"探索中",ready:"報告待ち",story:"物語",paused:"中断・休止"};
  const person=id=>ctx.people.find(n=>n.def.id===id);
  const current=n=>ctx.name(n);
  const caption=n=>current(n)+" "+t("（{name}の依頼）",{name:ctx.who(n)});
  const stage=n=>group(st(n));
  function remember() {
    const previous=selected;
    return ()=>{if(counts[previous])display(previous);};
  }
  function navigation(active,paused) {
    mine=active;
    stopped=paused;
    counts={search:ctx.total(),ready:0,story:0,paused:paused.length};
    for(const n of active) if(stage(n)!=="search")counts[stage(n)]++;
    if(!active.length&&!paused.length)return "";
    if(!counts[selected]||root.hidden)selected=["ready","search","story","paused"].find(k=>counts[k])||"";
    const buttons=Object.entries(counts).map(([key,count])=>{
      if(!count&&key==="story")return "";
      const amount=key==="search"?count+"/"+ctx.max:count;
      return `<button type="button" data-quest-group="${key}" aria-pressed="${key===selected}"${count?"":" disabled"}>
        <span>${esc(t(labels[key]))}</span><b>${amount}</b></button>`;
    }).join("");
    return `<div class="j-records" role="group" aria-label="${esc(t("受けているクエスト"))}">${buttons}</div>
      <div class="j-record-note"><span role="status"></span><button type="button" data-quest-more>${icon("compass")} ${esc(t("依頼を探す"))}</button></div>`;
  }

  function parked() {
    if(!stopped.length)return "";
    const choices=mine.filter(n=>ctx.canHold(n)&&!st(n).found);
    return `<ul class="j-paused j-stopped" data-quest-state="paused">${stopped.map(({n,name})=>{
      const id=esc(n.def.id), suspended=isManualPause(st(n));
      const why=ctx.blocked(n);
      const swap=why==="full"&&choices.length?`<details class="j-switch">
        <summary>${icon("play")} ${esc(t("再開するには中断する依頼を選んでください"))}</summary>
        ${choices.map(item=>`<button type="button" data-swap-hold="${esc(item.def.id)}" data-swap-resume="${id}">
          ${icon("pause")} <span>${esc(current(item))}<small>${esc(ctx.who(item))}</small></span>${esc(t("中断する"))}</button>`).join("")}</details>`:"";
      return `<li data-quest-person="${id}" tabindex="-1">
        <b>${icon("clock")} ${esc(name)}</b><small>${esc(t(suspended?"自分で中断":"自動休止"))} ${esc(t("（{name}の依頼）",{name:ctx.who(n)}))}</small>
        <p>${esc(ctx.hint(n))}</p>${swap}
        <div>${why?"":`<button type="button" data-restart-quest="${id}">${icon("play")} ${esc(t("再開"))}</button>`}
        ${ctx.manage()?`<button type="button" data-drop-paused="${id}">${esc(t("お願いを取り消す"))}</button>`:""}</div></li>`;
    }).join("")}</ul>`;
  }

  function display(which) {
    selected=which;
    for (const button of root.querySelectorAll("[data-quest-group]"))
      button.setAttribute("aria-pressed",String(button.dataset.questGroup===which));
    for (const block of root.querySelectorAll("[data-quest-state]"))
      block.hidden=block.dataset.questState!==which;
    const order=root.querySelector(".j-sort");
    if (order) order.hidden=which==="paused"||counts[which]<2;
    const note=root.querySelector(".j-record-note span");
    if (note) note.textContent=which==="search"&&counts.search>=ctx.max?ctx.limitHint():
      which==="ready"?t("報告待ちの依頼は探索中の件数に含みません。"):
      which==="story"?t("物語の依頼は探索中の件数に含みません。"):
      which==="paused"?t("自分で中断した依頼は「再開」で続けられます。"):t("中断しても写真と回答は残ります。");
  }

  function focus(id) {
    const n=person(id);
    if(n&&(st(n).active||st(n).paused)) display(stage(n));
    const row=[...root.querySelectorAll("[data-quest-person]")].find(r=>r.dataset.questPerson===id);
    const target=row || root.querySelector('[data-quest-group][aria-pressed="true"],[data-j-main]');
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:"nearest"});
  }

  // 確認中の季節変更、再描画、発見、別の受注をまたいで操作を実行しない。
  function guard(n) {
    const s=st(n), {active,paused,found,at}=s;
    return ()=>st(n)===s && s.active===active && s.paused===paused && s.found===found && s.at===at;
  }

  async function change(n,action,origin,outgoing=null) {
    if(!n || !ctx.manage() || !origin?.isConnected || outgoing===n)return;
    const dialog=origin!==root&&!root.contains(origin);
    const season=ctx.season(), s=st(n), name=s.active||s.paused;
    const hold=action==="hold", drop=action==="drop", swap=action==="swap";
    const allowed=()=>{
      if (hold) return ctx.canHold(n);
      if (drop) return !!name && (s.paused&&!s.active || s.active&&!s.paused&&!s.found);
      if (swap) return outgoing && ctx.canHold(outgoing) && !st(outgoing).found &&
        st(outgoing).active!==s.paused && ctx.blocked(n)==="full";
      return action==="resume" && !ctx.blocked(n);
    };
    const unchanged=guard(n), sameOther=outgoing?guard(outgoing):()=>true;
    const valid=()=>season===ctx.season() && ctx.manage() && origin.isConnected &&
      (dialog?ctx.talking(n):!root.hidden&&root.contains(origin)) && unchanged()&&sameOther()&&allowed();
    if(!valid())return;
    let prompt;
    if(hold)prompt={title:t("「{name}」を中断しますか？",{name:current(n)}),
      body:t(s.found?"発見と回答は残ります。再開すると報告できます。":"ほかの依頼を1件受けられます。写真と回答は残ります。"),
      ok:t("中断する"),cancel:t("続ける")};
    if(drop)prompt={title:t("「{name}」を取り消しますか？",{name:current(n)}),
      body:t(s.found?"この依頼の発見と回答が消えます。野帳の記録と控えた写真は残ります。":
        "この依頼の進み具合と回答が消えます。野帳の記録と控えた写真は残ります。"),
      ok:t("取り消す"),cancel:t("残す"),danger:true};
    if(swap)prompt={title:t("依頼を入れ替えますか？"),
      body:t("「{old}」を中断して「{next}」を再開します。写真と回答は残ります。",{old:caption(outgoing),next:caption(n)}),
      ok:t("入れ替える"),cancel:t("戻る")};
    if(prompt && !await ctx.confirm(prompt))return;
    if(!valid())return;
    const rows=outgoing?[s,st(outgoing)]:[s];
    const result=saveQuestChange(rows,()=>{
      if(drop)return clearQuest(s);
      if(hold)return pauseQuest(s,true);
      if(swap&&!pauseQuest(st(outgoing),true))return false;
      return ctx.resume(n);
    },ctx.persist);
    if(result==="stale")return;
    if(result!=="saved"){
      ctx.notify(t("保存できなかったので、依頼は元のままです。端末の空き容量を確認してください。"));
      return;
    }
    if(drop)ctx.cancel(n,season,name);
    ctx.clearNotice(n);
    if(outgoing)ctx.clearNotice(outgoing);
    if(dialog)ctx.close();
    else {
      ctx.refresh();
      focus(n.def.id);
    }
    ctx.notify(t(drop?"依頼を取り消しました。":hold?"中断しました。クエストの「中断・休止」から再開できます。":
      s.found?"再開しました。報告できます。":"依頼を再開しました。"));
  }

  function connect() {
    for (const b of root.querySelectorAll("[data-quest-group]")) b.onclick=()=>display(b.dataset.questGroup);
    const more=root.querySelector("[data-quest-more]");
    if (more) more.onclick=()=>{
      const target=root.querySelector("[data-j-more]")||root.querySelector("[data-j-main]");
      target?.focus({preventScroll:true});
      target?.scrollIntoView({block:"center"});
    };
    const attrs={"holdRequest":"hold","restartQuest":"resume","dropPaused":"drop","swapResume":"swap"};
    for (const b of root.querySelectorAll("[data-hold-request],[data-restart-quest],[data-drop-paused],[data-swap-resume]"))
      b.onclick=event=>{
        event.stopPropagation();
        const attr=Object.keys(attrs).find(key=>b.dataset[key]);
        return change(person(b.dataset[attr]),attrs[attr],b,person(b.dataset.swapHold));
      };
    display(selected);
  }
  return {navigation,parked,connect,focus,change,stage,remember};
}
