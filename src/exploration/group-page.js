import { askConfirm } from "../ui/confirm.js";
import { confirmCopy } from "../ui/confirm-copy.js";
import {MOODS, PURPOSES, REPLIES, VISITS, targetNotice} from "./party.js";
import {scenePrint, pictureSteps} from "../ui/trail-guide.js";
import {icon} from "../ui/icons.js";
import {illustration} from "../ui/field-art.js";
import {getLanguage,speciesName,t} from "../locale/i18n.js";
import {THEMES, MODES, completed, openCount} from "./bingo.js";
import {FIELD_NAMES,fieldOf,monthOf,dateInJapan,savedPhoto} from "./records.js";
import {esc,attr,heading,button,row,back,help,empty,actions,choose,photo,clueSource,figure,dateLabel,timeLabel,when} from "./elements.js";

const filters=["全部知らせる","依頼と狙う列だけ","散歩後にまとめて見る"];
export function meetingTime(at,now=Date.now()){
  const day=dateInJapan(at);
  const prefix=day===dateInJapan(now)?"":day===dateInJapan(now+86400000)?"明日 ":day.slice(5).replace("-","/")+" ";
  return prefix+timeLabel(at);
}
const flagName=f=>meetingTime(f.at)+" "+PURPOSES[f.purpose];
const who=(ctx,id)=>ctx.person(id);
const localName=o=>getLanguage()==="ja"?o.name:speciesName(o);
const letterPhoto=o=>figure(o,localName(o),t("{date} 観察",{date:t(dateLabel(o.date))}));
// 手紙の写真を同時に盤に置いても、受け取った人が選ぶまで答えを出さない。
export function letterLevel(ctx,id) {
  if (!id || ctx.revealed?.has(id)) return 2;
  const letter=ctx.live?.notes.find(n=>n.id===id);
  if (letter) {
    if (letter.from===ctx.net()?.myId)return 2;
  } else {
    // 解散した班の「あとで見る」も、切手や盤から先に答えが出ないようにする。
    if (!ctx.state.picks?.includes(id))return 2;
    const o=savedPhoto(ctx.archive,id,ctx.state.pickMedia?.[id]);
    if(!o || ctx.onPage?.(o))return 2;
  }
  return ctx.peeked?.has(id)?1:0;
}
export function bearingHint(from,to) {
  if(!from || !to)return "";
  const dx=to.x-from.x,dz=to.z-from.z;
  if(!Number.isFinite(dx) || !Number.isFinite(dz))return "";
  if(Math.hypot(dx,dz)<10)return t("すぐ近く");
  const octant=Math.round(Math.atan2(dx,-dz)*4/Math.PI);
  const direction=t(["北","北東","東","南東","南","南西","西","北西"][(octant+8)%8]);
  return t("ここから{direction}の方",{direction});
}
const summary=(ctx,n)=>{
  const o=savedPhoto(ctx.archive,n.id,n.media);
  if (!o) return ctx.archive.item(n.id) ? "写真が差し替えられました" : "写真を伏せています";
  return [t(FIELD_NAMES[fieldOf(o)]),monthOf(o) ? t("{n}月の写真",{n:monthOf(o)}) : "",bearingHint(ctx.ui.position(),o)].filter(Boolean).join(" · ");
};
function replyLabel(ctx,n) {
  const net=ctx.net();
  const replies=Object.entries(n.replies).map(([id,status])=>
    t("{name}「{reply}」",{name:id===net?.myId?t("自分"):who(ctx,id),reply:t(REPLIES[status])})).join("　");
  if(n.from!==net?.myId) return replies;
  if(net?.groupKey && net.groupSize===0) return t("今は班に自分だけです");
  return replies || t("返事を待っています");
}
function senderLeft(net,n) {
  return net?.groupKey && n.from!==net.myId && net.groupIds && !net.groupIds.includes(n.from);
}
function teamIntro() {
  return pictureSteps([
    [scenePrint("team"), "仲間を誘う", "合言葉を渡す"],
    [scenePrint("field", '<i class="trail-key">'+icon("here")+'</i>'), "集合旗を置く", "地図で待ち合わせ"],
    [scenePrint("walk", '<i class="trail-key">'+icon("chat")+'</i>'), "班で話す", "会話から送る"],
  ],"trail-team");
}
function bookmark(ctx) {
  // 招待で組んだ直後は共同の記録がまだない。参加者だけでも先に見せる。
  const net=ctx.net(),live=ctx.live || {};
  const r=live.round,flag=live.flag;
  const next=r?.card.cells.find((_,i)=>!r.card.photos[i]);
  const task=r?.winners?.length ? "結果を見てみよう" : r?.searching ? (r.role==="photo"?"写真係 ・ 写真の特徴を伝えよう":"地図係 ・ 探す範囲を伝えよう")
    : next?"「"+THEMES[next][0]+"」など残り"+openCount(r.card)+"マス":"そろった列を見てみよう";
  const title = (live.seat!=null?t("第{n}班",{n:live.seat+1}):t("散歩の班"))+" · "+t("{n} / {cap}人",{n:net.groupSize+1,cap:live.capacity||8});
  return `<div class="wx-brief wx-team-summary"><div class="wx-crew">${illustration("friends")}<div><b>${esc(title)}</b><small translate="no">${[t("自分"),...net.groupIds.map(id=>who(ctx,id))].map(esc).join(" ・ ")}</small></div></div>
    ${flag?row("showFlag","",flagName(flag),ctx.place(flag),"here","全体図"):""}
    ${r?row("mode","team",MODES[r.mode],task,"star",r.mode==="pair"?r.turn+"枚":completed(r.card).length+"列"):
      row("go","bingo/setup","班でお題を選ぼう","写真を見つけたら、班に知らせられます","star")}</div>`;
}
function invite(ctx) {
  const net=ctx.net(),ticket=ctx.live?.ticket;
  if(!net?.supportsWalk) return "";
  if (ctx.live && ctx.live.host!==net.myId) return help("招待券は班の主催者が発行します。");
  return `${ticket?.expiry>Date.now()?`<div class="wx-ticket"><div class="wx-crew">${illustration("friends")}<b>散歩の招待券</b></div>
    <strong translate="no">${esc(ticket.code)}</strong><small>${t("{time}まで",{time:meetingTime(ticket.expiry)})} · ${ticket.split?t("班分け受付 · {n}人ずつ",{n:ticket.cap}):t("同じ班に8人まで")}</small>
    ${button("copyCode","","合言葉をコピー","primary")}</div>`:""}
    ${choose("集まり方","capacity",[[0,"同じ班で歩く（8人まで）"],...[2,3,4,5,6,7,8].filter(i=>i>net.groupSize).map(i=>[i,t("班分け受付 · {n}人ずつ",{n:i})])],ctx.live?.seat!=null?ctx.live.capacity:0)}
    <div data-split-help${ctx.live?.seat!=null?"":" hidden"}>${help("班分け受付では満員になったら、次の班を別の集合場所へ案内します。友達と同じ班に入りたいときは班番号も伝えてね。")}</div>
    ${button("ticket","",ticket?"合言葉を作り直す":"30分の招待券を作る",ticket?.expiry>Date.now()?"":"primary")}`;
}
function join(ctx) {
  return `<label class="wx-select"><span>招待券の合言葉</span><input data-wx-input="code" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="半角8文字"></label>
    <label class="wx-select"><span>希望の班</span><input type="number" data-wx-input="seat" min="1" max="30" inputmode="numeric" placeholder="空欄ならおまかせ"></label>
    ${help("希望の班がいっぱいのときは、別の班に移る前にお知らせします。")}
    ${button("join","","この班に入る","primary")}`;
}
function flagForm(ctx) {
  const f=ctx.live?.flag;
  const time=ctx.flagDraft?.time ?? timeLabel(f?.at>Date.now()?f.at:Date.now()+600000);
  return `${heading("班の集合旗","here")}
    ${f ? row("showFlag","",flagName(f),ctx.place(f),"here","全体図"):""}
    ${help("ゲームの中で集まる場所を一つ決めます。自分の目印はそのままです。")}
    ${choose("目的","purpose",PURPOSES.map((s,i)=>[i,s]),ctx.flagDraft?.purpose??f?.purpose??0)}
    ${when("集合時刻（日本時間）","time",time)}
    ${help("今より早い時刻を選ぶと、明日の集合になります。")}
    ${actions(button("flag","map","全体図で選ぶ","primary"),button("flag","here","今いる場所"),f?button("clearFlag","","旗を片付ける","quiet"):"")}`;
}
function digest(ctx,other) {
  if (!other.length || ctx.state.filter!==2) return "";
  const mine=ctx.net().myId;
  const fields=new Map();
  for (const {id,media} of other) {
    const o=savedPhoto(ctx.archive,id,media),label=o?FIELD_NAMES[fieldOf(o)]:"非表示";
    fields.set(label,(fields.get(label)||0)+1);
  }
  const summary=[...fields].map(([k,n])=>t("{field} {n}枚",{field:t(k),n})).join("　");
  const count=i=>other.filter(n=>n.replies[mine]===i).length;
  return `<section class="wx-brief"><b>${esc(t("この散歩で届いた {n}枚",{n:other.length}))}</b>
    <p>${esc(summary)}</p><small>${esc(t("向かう {going}枚 ・ あとで見る {later}枚 ・ 未返信 {pending}枚",
      {going:count(0),later:count(1),pending:count(undefined)}))}</small></section>`;
}
function inbox(ctx) {
  const net=ctx.net(),list=ctx.live?.notes||[],other=list.filter(n=>n.from!==net?.myId);
  const mine=list.filter(n=>n.from===net?.myId);
  const active=other.filter(n=>n.replies[net.myId]!==2);
  const saved=ctx.state.picks.filter(id=>!list.some(n=>n.id===id));
  const render=n=>{
    const label=n.from===net.myId ? replyLabel(ctx,n) :
      t(senderLeft(net,n)?"{name}（退出済み）":n.parent?"{name}から別の一枚":"{name}からのお誘い",{name:who(ctx,n.from)});
    return row("note",n.id,summary(ctx,n),label,"photo",REPLIES[n.replies[net.myId]]||"");
  };
  return `${back("go","班のしおりへ","team")}${heading("発見の手紙","chat")}
    ${digest(ctx,other)}
    ${saved.length?heading("あとで見る","book")+saved.map(id=>row("note",id,summary(ctx,{id,media:ctx.state.pickMedia[id]}),"前の散歩で選んだ手紙","photo")).join(""):""}
    ${active.length?active.reverse().map(render).join(""):!mine.length && !saved.length?empty("仲間から届いた手紙がここに並びます。"):""}
    ${mine.length?heading("自分が送った写真","photo")+mine.reverse().map(render).join(""):""}
    ${active.length!==other.length?`<details><summary>見送った手紙</summary>${other.filter(n=>!active.includes(n)).map(render).join("")}</details>`:""}
    ${choose("通知","filter",filters.map((s,i)=>[i,s]),ctx.state.filter)}
    ${help("「あとで見る」と返した写真だけ、この端末に残します。解散後は仲間の名前や返事は残りません。")}`;
}
function notePage(ctx) {
  const net=ctx.net(),live=ctx.live?.notes.find(x=>x.id===ctx.value);
  const n=live || (ctx.state.picks.includes(ctx.value) && {id:ctx.value,media:ctx.state.pickMedia[ctx.value],replies:{}});
  const top=ctx.noteFrom==="bingo"?back("go","盤に戻る","bingo"):
    ctx.noteFrom==="souvenirs"?back("go","記念切手に戻る","souvenirs"):back("go","手紙に戻る","team/inbox");
  if (!n) return top+empty("この手紙の班は解散しました。");
  const o=savedPhoto(ctx.archive,n.id,n.media);
  const mine=!!live && n.from===net.myId;
  const replies=live && replyLabel(ctx,n);
  const left=live && senderLeft(net,n);
  const level=mine ? 2 : ctx.level;
  // 手掛かりだけを読んだ段階で、図鑑に名前を漏らさない。
  if(!mine && level===2 && o)ctx.learnedFromGroup?.(o);
  const original=savedPhoto(ctx.archive,n.parent,ctx.live?.notes.find(r=>r.id===n.parent)?.media);
  return `${top}${heading(summary(ctx,n),level?"photo":"search")}
    ${!o?help(ctx.archive.item(n.id)?"手紙を送ったときの一枚を確認できないので、今の写真は表示しません。":"公開状況や設定に合わせて、写真と名前を伏せています。"):!level?
      help("写真や名前を見る前に、ヒントだけで予想してみよう。") + actions(button("reveal",1,"写真まで見る","primary"),button("reveal",2,"名前と場所も見る")) :
      level===1?`<div class="wx-secret">${photo(o,{large:true,mask:true})}${clueSource(o)}</div>${button("reveal",2,"名前と場所も見る")}`:
      `${letterPhoto(o)}${actions(button("map",n.id,"全体図に表示"),button("saveGo",n.id,"見に行くに追加"))}
      ${original?row("compareNote",n.id,monthOf(original)!==monthOf(o)?"月違いの二枚を比べる":"背景の違いを探す",localName(o),"photo"):""}
      ${live&&!mine&&!left?help("近くで同じ種類の別の写真を開くと、手紙を返せます。"):""}`}
    ${left?help("送り主は班を抜けました。"):""}
    ${!live ? button("forget",n.id,"あとで見るから外す") : !mine ? `<div class="wx-replies">${REPLIES.map((s,i)=>{
      const selected=n.replies[net.myId]===i;
      return `<button type="button" ${attr("reply",i)} class="wx-btn${selected?" primary":""}" aria-pressed="${selected}">${illustration(["boot","book","leaf"][i])}<span>${esc(s)}</span></button>`;
    }).join("")}</div>`:""}
    ${live&&!mine?help("「あとで見る」なら解散後もこの端末で開けます。ほかの返事を選ぶと端末から外れます。"):""}
    ${replies?`<p class="wx-help" translate="no">${esc(replies)}</p>`:""}`;
}

export function teamPage(ctx,path) {
  const top=back("go","班のしおりへ","team");
  const net=ctx.net(), live=ctx.live, joined=!!net?.groupKey;
  if(path==="inbox") return inbox(ctx);
  if(path==="note") return notePage(ctx);
  if(path==="flag" && joined) return top+flagForm(ctx);
  if(path==="invite" && net?.supportsWalk) return top+heading("仲間を招待する","online")+invite(ctx);
  if(path==="join" && net?.supportsWalk && !joined) return top+heading("合言葉で合流","together")+join(ctx);
  const notes=live?.notes.filter(n=>n.from!==net?.myId && n.replies[net?.myId]==null).length;
  const route=savedPhoto(ctx.archive,live?.route?.id,live?.route?.media);
  return `${!joined?teamIntro():bookmark(ctx)}
    ${joined && net?.groupSize ? net.supportsGroupChat ? row("groupChat","","班の会話","今いる仲間だけに文章を送る","chat")
      : help("班の会話は中継の更新後に使えます。") : ""}
    ${route?row("go","visit/route","試合のあとに "+route.name,VISITS[live.route.venue]+" · "+live.route.agreed.length+"人が寄り道","walk"):""}
    ${net?.supportsWalk?`
      ${!joined?row("go","team/join","合言葉で合流する","届いた招待券を使う","together"):""}
      ${!live || live.host===net.myId?row("go","team/invite","招待券と班分け",live?.ticket?.expiry>Date.now()?"発行した合言葉を見る":"30分だけ使える合言葉を作る","online"):""}
      ${joined?row("go","team/flag","集合旗を置く","仲間と場所と時刻を共有","here"):""}
    ` : net?.online ? help("新しい班の遊びは中継の更新後に使えます。") :
      row("onlineSettings","","みんなと一緒に歩く","設定を開いて、招待券や班のビンゴを使おう","online","設定へ")}
    ${row("go","team/inbox","発見の手紙",filters[ctx.state.filter],"chat",notes?notes+"件":"")}
    ${choose("気分札","mood",MOODS.map((s,i)=>[i,s]),ctx.state.mood)}
    ${joined?button("leave","","班を抜ける","quiet"):""}`;
}
export async function confirmLeaveGroup(net,after){
  const key=net?.groupKey;
  if(key && await askConfirm(confirmCopy("leaveGroup")) && key===net.groupKey){
    net.leaveGroup();after();
  }
}
export function teamAction(ctx,cmd,v) {
  const {read,send,go,finish}=ctx;
  if(cmd==="ticket") {
    const cap=Number(read("capacity"));
    send("ticket",{split:cap>0,cap});
  }
  if(cmd==="copyCode" && ctx.live?.ticket) {
    const code=ctx.live.ticket.code;
    if (!navigator.clipboard?.writeText) return ctx.notice("合言葉は "+code+" です");
    navigator.clipboard.writeText(code).then(()=>ctx.notice("合言葉をコピーしました")).catch(()=>ctx.notice("合言葉は "+code+" です"));
  }
  if(cmd==="join") {
    const code=read("code").trim().toUpperCase(),wanted=read("seat"),seat=Number(wanted);
    if(!/^[A-F0-9]{8}$/.test(code) || !Number.isInteger(seat) || seat>30 || (wanted && seat<1)) return ctx.notice("合言葉は半角の英数字8文字、班番号は1〜30です。");
    send("join",{code,seat:seat-1});
  }
  if(cmd==="leave")return confirmLeaveGroup(ctx.net(),()=>ctx.refresh());
  if(cmd==="flag") {
    const purpose=Number(read("purpose")), t=read("time");
    if(!/^\d\d:\d\d$/.test(t)) return ctx.notice("集合時刻を選んでください。");
    const now=Date.now();
    let at=Date.parse(new Date(now+32400000).toISOString().slice(0,10)+"T"+t+":00+09:00");
    if(at<now-59000) at+=86400000;
    const place=(x,z)=>send("flag",{x,z,at,purpose});
    if (v==="here") { const {x,z}=ctx.ui.position();if (place(x,z)) finish("team"); }
    else {
      const group=ctx.net()?.groupKey,back=ctx.putBookAside();
      let chosen;
      ctx.ui.pickFlag((x,z)=>{chosen={x,z};},()=>{
        // 地図から戻る一度だけ入力を復元する。地図を閉じた後の別の班には持ち越さない。
        const same=group && group===ctx.net()?.groupKey;
        ctx.flagDraft=same?{purpose,time:t}:null;
        try {back();} finally {ctx.flagDraft=null;}
        if(!same) {
          finish("team");
          ctx.notice("班の顔ぶれが変わりました。");
        } else if (chosen && place(chosen.x,chosen.z)) finish("team");
      });
    }
  }
  if(cmd==="clearFlag"){
    const flag=ctx.live?.flag, key=ctx.net()?.groupKey;
    return askConfirm(confirmCopy("clearFlag")).then(yes=>{
      if(yes && key===ctx.net()?.groupKey && flag===ctx.live?.flag && send("clearFlag")) finish("team");
    });
  }
  if(cmd==="showFlag" && ctx.live?.flag) ctx.openMap({...ctx.live.flag,r:15});
  if(cmd==="note" || cmd==="cardNote") {
    ctx.noteFrom=cmd==="cardNote"?(ctx.route==="souvenirs"?"souvenirs":"bingo"):"";
    ctx.level=ctx.revealed.has(Number(v))?2:ctx.peeked.has(Number(v))?1:0;
    go("team/note",Number(v));
  }
  if(cmd==="reply" && send("reply",{id:ctx.value,choice:Number(v)})) {
    const picks=ctx.state.picks.filter(id=>id!==ctx.value);
    ctx.state.picks=Number(v)===1?[ctx.value,...picks]:picks;
    if (Number(v)===1) ctx.state.pickMedia[ctx.value]=ctx.live?.notes.find(n=>n.id===ctx.value)?.media;
    else delete ctx.state.pickMedia[ctx.value];
    ctx.save();
  }
  if(cmd==="forget") {
    return askConfirm(confirmCopy("forgetNote")).then(yes=>{
      if(!yes)return;
      ctx.state.picks=ctx.state.picks.filter(id=>id!==Number(v));
      delete ctx.state.pickMedia[Number(v)];
      ctx.save();finish("team/inbox");
    });
  }
  if(cmd==="reveal") {
    ctx.level=Number(v);
    if (ctx.level===1) ctx.peeked.add(ctx.value);
    if (ctx.level===2) ctx.revealed.add(ctx.value);
    ctx.refresh();
  }
  if(cmd==="compareNote") {
    const n=ctx.live?.notes.find(n=>n.id===Number(v));
    if(n?.parent) {
      for(const item of ctx.live.notes.filter(item=>item.id===n.parent || item.id===n.id)) {
        const o=savedPhoto(ctx.archive,item.id,item.media);
        if(o && item.from!==ctx.net()?.myId)ctx.learnedFromGroup?.(o);
      }
      ctx.revealed.add(n.parent);ctx.revealed.add(n.id);ctx.pair([n.parent,n.id]);
    }
  }
}

export function notifyLetters(ctx,prev,m) {
  const {state,archive}=ctx;
  if(state.filter===2 || !m.notes.length || !ctx.canOpen()) return;
  const note=m.notes.at(-1), o=savedPhoto(archive,note.id,note.media);
  const me=ctx.net()?.myId;
  if (!o || note.from===me || note.replies?.[me]!=null || (prev && (prev.g!==m.g || prev.notes.some(n=>n.id===note.id)))) return;
  if (state.filter===1 && !targetNotice(o,ctx.wanted(),m.round?.card,ctx.net()?.myId)) return;
  // 最初の活動が手紙の場合も班全体の控えが届く。途中参加時と区別できないので新着とは限らない。
  ctx.ui.showToast(prev?"発見の手紙が届いたよ。メニューの「仲間」から「班」を開いてみよう":"発見の手紙があります。メニューの「仲間」から「班」へ",3200);
}

export async function confirmShare(ctx,id,parent) {
  const net=ctx.net(),key=net?.groupKey,group=net?.groupIds;
  if (!key || !group?.length || !id || !await askConfirm(confirmCopy("sendNote"))) return false;
  const current=ctx.net();
  if (ctx.detailId!==id || ctx.live?.notes.some(n=>n.id===id)) return false;
  if (current?.groupKey!==key || current.groupSize!==group.length || group.some(i=>!current.groupIds.includes(i))) {
    ctx.notice("班のメンバーが変わったので、手紙を送りませんでした。");
    return false;
  }
  return ctx.send("note",{id,parent});
}

export function shareAction(ctx,o) {
  const net=ctx.net();
  if (!net?.supportsWalk || !net.groupSize || !ctx.archive.item(o?.id)) return "";
  const notes=ctx.live?.notes || [];
  if (notes.some(n=>n.id===o.id)) return help("この一枚は班に届いています。");
  const parent=notes.find(n=>n.from!==net.myId && o.taxonId && savedPhoto(ctx.archive,n.id,n.media)?.taxonId===o.taxonId);
  return `<button type="button" ${attr("share",o.id)} data-parent="${parent?.id||0}" class="wx-btn">${parent?"別の一枚を班に返す":"これ、見に来ない？　班に知らせる"}</button>`;
}
