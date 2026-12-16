import {icon} from "../ui/icons.js";
import {VISITS} from "./party.js";
import {dateInJapan,savedPhoto} from "./records.js";
import {row,actions,button,back,heading,help,figure,credit,credits,photo,esc,empty,dateLabel,attr} from "./elements.js";

const VENUES=["central","southwest","north","campus"];
const badge=["grad","tree","flower","map"];
const corners=["book","leaf","sun","here"];
const gameName=m=>m.hunt?"生き物争奪戦":"鬼ごっこ";
export function takeHome(finds,area,hunt,archive,at=Date.now()) {
  const venue=VENUES.indexOf(area);
  if (venue<0)return null;
  const photos=new Map();
  for (const find of finds) {
    const o=archive.item(find.record?.id);
    if(o && !photos.has(o.name)) photos.set(o.name,o.id);
  }
  const ids=[...photos.values()];
  return ids.length?{ids,at,venue,hunt:!!hunt,chosen:0}:null;
}
export function earnStamp(state,archive,name,at=Date.now()) {
  const eligible=m=>m.at<=at && !m.stamped && m.ids.some(id=>archive.item(id)?.name===name);
  const match=state.match.find(m=>eligible(m) && archive.item(m.chosen)?.name===name) || state.match.find(eligible);
  if (!match)return null;
  const id=match.ids.find(k=>archive.item(k)?.name===name);
  const stamp={id,venue:match.venue,hunt:match.hunt,day:dateInJapan(match.at),at};
  // 寄り道に選んだ回を優先し、同じ報告で何試合分も付かないようにする。
  match.stamped=id;
  state.stamps=[stamp,...state.stamps].slice(0,150);
  return stamp;
}
export function createVisits(ctx) {
  const {archive,state,save,go,refresh,notice}=ctx;
  const requests=o=>ctx.requests(o.name);
  const pending=()=>state.match.find(m=>m.chosen && !m.stamped && archive.item(m.chosen));
  function finish(finds,area,hunt) {
    if (ctx.preview() || ctx.ui.walk?.event) return false;
    const record=takeHome(finds,area,hunt,archive);
    if (!record)return false;
    state.match=[record,...state.match].slice(0,16);save();
    return true;
  }
  function report(o) {
    if (!o || ctx.preview() || ctx.ui.walk?.event)return;
    const stamp=earnStamp(state,archive,o.name);
    if (stamp){
      save();
      ctx.ui.showToast(o.name+"を報告したよ。「"+VISITS[stamp.venue]+"」の切手を日記に貼りました",3800);
    }
  }
  function entry(){
    const m=pending();
    return state.match.length?row("go","visit","試合のあとの寄り道",m?"次に探すのは "+archive.item(m.chosen).name:"集めた札から野外へ","walk"):"";
  }
  function suggestions(o,match){
    const options=requests(o);
    const canStamp=state.match.some(m=>!m.stamped && m.ids.some(id=>archive.item(id)?.name===o.name));
    const reward=match?.stamped?"この試合の切手は、もう日記に貼ってあるよ。":
      canStamp?"散歩のお願いでこの一種を報告すると、試合の記念切手が日記に残ります。":
      "切手がもらえるのは、自分が試合で取った札を散歩のお願いで報告したときです。";
    return `${figure(o)}
      ${options.map(r=>row("vi-giver",r.id,r.who+"のお願い",r.where+" ・ "+ctx.requestText(r),"here")).join("")}
      ${!options.length?help("この種のお願いは、今は出ていません。まず記録のある場所を歩いてみよう。"):""}
      ${actions(button("map",o.id,"観察エリアへ","primary"),button("saveGo",o.id,"見に行くに追加"))}
      ${help(reward)}`;
  }
  function page(path) {
    const route=ctx.live?.route,target=savedPhoto(archive,route?.id,route?.media),net=ctx.net();
    const up=back("go","試合の記録へ","visit");
    if(path==="route" && target){
      const joining=route.agreed.includes(net.myId);
      return back("go","グループへ","team")+heading("班で寄り道　"+target.name,"together")+
        help(ctx.person(route.from)+"の提案 ・ "+VISITS[route.venue]+" ・ "+route.agreed.length+"人が参加")+
        (joining?help("この一種を一緒に探します。"):button("vi-join",target.id,"一緒に探す","primary"))+suggestions(target);
    }
    const m=state.match.find(m=>m.at===ctx.value);
    if(path==="target" && m){
      const o=archive.item(m.chosen);
      if(!o)return up+empty("今は表示できない写真です。");
      return up+heading(o.name,"walk")+
        (ctx.live && net?.supportsWalk?(target?.id===o.id?row("go","visit/route","班の寄り道へ","一緒に探す人を確かめよう","together"):
          button("vi-share","","班にこの一種を提案する","primary")):
          row("go","team","班に誘う","一緒に探す人と合流しよう","online"))+suggestions(o,m);
    }
    if(path==="picks" && m) {
      const photos=m.ids.map(archive.item).filter(Boolean);
      photos.sort((a,b)=>Number(requests(b).length>0)-Number(requests(a).length>0));
      return up+heading(VISITS[m.venue]+"の札","photo")+
        help("気になった一種を選んでね。今お願いが出ている種を先に並べたよ。")+
        photos.map(o=>`<button type="button" class="wx-photo-row" ${attr("vi-pick",o.id)}>
          ${photo(o)}<span>${esc(o.name)}<small>${esc(requests(o)[0]?.who||ctx.place(o))}</small></span></button>`).join("")+credits(photos);
    }
    return back("go","見比べる","study")+heading("試合のあとの寄り道","walk")+
      (target?row("go","visit/route",target.name+"を班で探す",route.agreed.length+"人が参加","together"):"")+
      help("最近の16試合から一種を選べます。散歩のお願いで報告すると、一戦に一枚、会場の記念切手をもらえます。")+
      (state.match.map(m=>{
        const o=archive.item(m.chosen);
        return row("vi-list",m.at,gameName(m)+"　"+VISITS[m.venue],dateLabel(dateInJapan(m.at))+" ・ "+m.ids.length+"種から選ぶ",badge[m.venue],m.stamped?"切手あり":"")+
          (o?row("vi-walk",m.at,o.name+"のところへ",ctx.place(o),"walk"):"");
      }).join("")||empty("試合で写真の札を集めてみよう。"));
  }
  function action(cmd,v){
    if (cmd==="vi-list")return go("visit/picks",Number(v));
    if (cmd==="vi-walk")return go("visit/target",Number(v));
    if (cmd==="vi-join")return ctx.send("agree",{id:Number(v)});
    if (cmd==="vi-giver"){
      const giver=ctx.giver(v);
      if (!giver) return notice("依頼を確認し直してください。");
      ctx.close();return ctx.ui.openMap({...giver,r:18});
    }
    const m=state.match.find(m=>m.at===ctx.value);
    if(!m)return;
    if (cmd==="vi-pick" && m.ids.includes(Number(v)) && archive.item(Number(v))){
      m.chosen=Number(v);save();return go("visit/target",m.at);
    }
    if(cmd==="vi-share" && archive.item(m.chosen)) ctx.send("route",{id:m.chosen,venue:m.venue});
  }
  function memories(){
    return state.stamps.map(s=>{
      const o=archive.item(s.id);
      if(!o)return "";
      return `<div class="wx-venue" data-venue="${s.venue}"><div>
        <span aria-hidden="true">${icon(badge[s.venue])}${icon(corners[s.venue])}</span><b>${VISITS[s.venue]}</b>
        <time datetime="${esc(s.day)}">${dateLabel(s.day).replaceAll("/",".")}</time></div>
        <span>${gameName(s)}<b>${esc(o.name)}</b><small>${dateLabel(dateInJapan(s.at))} 報告</small>${credit(o)}</span>
        <button type="button" ${attr("zoom",o.id)}>${photo(o)}</button></div>`;
    }).join("");
  }
  function sync(prev,m) {
    const r=m.route;
    if(!r)return;
    if (r.from!==ctx.net()?.myId && prev?.route?.id!==r.id && state.filter===0 && ctx.canOpen() && savedPhoto(archive,r.id,r.media))
      ctx.ui.showToast("寄り道に誘われました。歯車から「班」を開こう",3500);
    if(ctx.bookOpen() && ctx.route.startsWith("visit"))refresh(true);
  }
  ctx.memories=memories;
  return {finish,report,page,action,entry,sync};
}
