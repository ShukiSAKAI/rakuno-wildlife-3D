import {row,button,back,heading,actions,choose,empty,esc,help,dateLabel,figure} from "./elements.js";
import {markedPhoto,compareAction} from "./compare.js";
import {topics,choicesFor,chosenPhotos,makeReport,reportPhotos,campusSurvey} from "./project-records.js";
import {fieldNotes,sourceLink} from "./field-notes.js";
import {ink,strip,COLORS} from "./seasons.js";

const goHome=()=>back("go","研究プロジェクト","study/projects");
const groupsList=[
  ["仲間探し",["family","genus","target","diverse"]],
  ["環境と季節",["habitats","mystery","migration","plant"]],
  ["色を集めよう",["colors0","colors1","colors2","colors3"]],
  ["見分け方と生き物の関係",["twins","food","origin"]],
  ["長期目標",["thesis","campus"]]
];
const projectArt={
  family:"family",genus:"telescope",target:"target",diverse:"book",habitats:"forest",
  mystery:"pond",migration:"bird",plant:"plant",twins:"photo",food:"butterfly",
  origin:"search",thesis:"grad",campus:"map",
};
function listPage(ctx) {
  const reports=ctx.state.projects;
  return back("go","見比べる","study")+heading("研究プロジェクト","telescope")+
    help("集めた写真で始められます。報告のあとに残るのは、野帳の写真と自分で書いた気づきです。")+
    groupsList.map(([label,keys],i)=>`<details class="wx-project-group" ${!i?"open":""}><summary>${label}　${keys.filter(k=>reports[k]).length} / ${keys.length}</summary>`+keys.map(key=>{
      const t=topics[key],done=reports[key];
      return row("go","study/projects/"+key,t.title,t.season==null?t.question:"別々の三種から一色ずつ",done?"check":projectArt[key]||"palette",done?"報告済み":t.count+"枚");
    }).join("")+"</details>").join("");
}
function noteBox(answer,required) {
  return `<label class="wx-project-note">${required?"比べた理由と、分かったこと":"気づいたこと（任意）"}　自分だけのメモ
    <textarea data-wx-input="projectNote" maxlength="160" rows="2">${esc(answer)}</textarea></label>`;
}
function prompt(t,v) {
  return `<fieldset class="wx-project-choice"><legend>${esc(t.question)}</legend>${t.choices.map((s,i)=>
    `<label><input type="radio" name="project-choice" value="${i}" ${v.choice===i?"checked":""}>${esc(s)}</label>`).join("")}</fieldset>`+
    noteBox(v.answer,t===topics.thesis);
}
function background(key) {
  const n=fieldNotes[key];
  return n?`<details class="wx-evidence"><summary>確かめる手がかりと出典</summary><p>${esc(n.text)}</p>${sourceLink(n)}</details>`:"";
}
function surveyLine(s){
  return help(`登録した写真の広がり　${s.zones}地区・${s.seasons}季節・${s.groups}分類`);
}
function reportPage(ctx,key,t,record,source) {
  const photos=reportPhotos(record,source),result=record.result;
  const info=key==="mystery"?help(`報告したときは、林${result.forest}件、水辺${result.water}件。学内地図で位置が分かる鳥の写真のうち、そのとき表示できた記録を数えました。`):
    key==="campus"?surveyLine(record.survey):"";
  const proof=key==="thesis"?`<section class="wx-stripe" aria-label="卒業研究の修了証">
    <small>いきもの散歩　卒業研究の修了証</small><b>${esc(topics[record.ref].title)}</b>
    <p>${esc(ctx.ui?.bookOwner?.()||"わたし")}の研究　${dateLabel(record.day)} 修了</p></section>`:"";
  // 依頼や表示設定で写真を伏せているときは、選択肢やメモから種名を明かさない。
  // 画像の差し替えだけなら、自分で書いたメモは引き続き読める。
  const date=proof?"":`<b>${dateLabel(record.day)}　報告済み</b>`;
  const note=record.answer&&(photos.length||!source.restricted)?`<p>${esc(record.answer)}</p>`:"";
  const detail=photos.length?`${record.colors?strip(record.colors,t.title):""}
    <p>${esc(t.question)}</p><p>${result?"予想　":""}${esc(t.choices[record.choice])}</p>
    ${result?help("記録から分かる答え　"+t.choices[result.correct]):""}${info}`:"";
  return proof+(date||detail||note?`<div class="wx-letter">${date}${detail}${note}</div>`:"")+
    gifts(ctx,key,true)+(photos.length?pictures(ctx,t,photos,record,true)+background(key)+help(t.next):help("報告時と同じ写真を表示できません。報告した日とメモは残っています。"))+
    (key==="thesis"?row("go","study/ten","卒業制作へ","後輩に見せたい十種を選ぶ","book"):"")+
    (photos[0]?row("species",photos[0].id,"次の散歩に備える",photos[0].name+"の学内の記録を見る","leaf"):"")+
    row("pr-journal","","次の依頼を選ぶ","","quest");
}
function pictures(ctx,t,photos,v,done=false) {
  const colors=t.season!=null;
  return `<div class="wx-two wx-spread wx-project-photos ${colors?"wx-inks":""}">${photos.map((o,i)=>{
    const desc=t===topics.habitats||t===topics.mystery?(i?"水辺":"林")+"　"+o.name:o.name;
    const palette=colors?(done?help(COLORS[v.colors[i]][0]):ink(i,v,"pr-ink")):"";
    const photo=t.mark?`<b>${esc(o.name)}</b>`+markedPhoto({...ctx,marks:v.marks},o,done):figure(o,desc);
    return `<div>${photo}${palette}</div>`;
  }).join("")}</div>`;
}
function material(ctx,key,v) {
  const source={...ctx.projectSource(),reports:ctx.state.projects},groups=choicesFor(key,source),t=topics[key];
  const group=groups.find(g=>g.name===v.group)||groups[0];
  const photos=group?chosenPhotos(group,t.count,v.ids):[];
  return {source,groups,group,t,photos};
}
function chooseGroup(key,groups,group) {
  if(groups.length<2)return `<p><b>${esc(group.name)}</b></p>`;
  const label=key==="thesis"?"テーマ":key==="plant"?"植物":"仲間";
  return actions(choose(label,"projectGroup",groups.map(g=>[g.name,g.name+"（"+g.have+(key==="plant"||key==="thesis"?"枚":"種")+"）"]),group.name),
    button("pr-group","","選び直す"));
}
function campusHint(source) {
  const s=campusSurvey(source);
  return surveyLine(s)+(Object.values(s).some(v=>v<3)?
    help("目標はそれぞれ三つ以上です。地区は学内地図、季節は撮影月、分類は鳥や植物など野帳の分類で数えます。位置を移した記録は地区に含めません。"):"");
}
function gifts(ctx,key,done=false){
  if(key!=="thesis"&&key!=="campus")return "";
  const extra=key==="campus"?(done?"しぐさと記念撮影で「耳をすます」を選べます。":"報告すると、しぐさと記念撮影で「耳をすます」を使えます。"):
    done?"":"報告すると、選んだテーマが入った修了証をここで見返せます。";
  return (extra?help(extra):"")+(ctx.gift?.("project."+key)??"");
}
export function projectPage(ctx,key) {
  if(!Object.hasOwn(topics,key))return listPage(ctx);
  const title=goHome()+heading(topics[key].title,"telescope");
  const report=ctx.state.projects[key];
  if(report)return title+reportPage(ctx,key,topics[key],report,ctx.projectSource());
  if(!ctx.value||typeof ctx.value!=="object"||Array.isArray(ctx.value))ctx.value={};
  const v=ctx.value;
  v.marks??={};v.colors??=[];
  const {source,group,groups,t,photos}=material(ctx,key,v);
  if(!group)return title+empty(key==="thesis"?"先に二枚以上の写真を使う研究を一つ報告しよう。":"いまの表示条件では材料がそろいません。ほかのテーマも選べます。")+gifts(ctx,key)+
    row("go","study/projects","ほかの研究を選ぶ","","telescope");
  v.ids=photos.map(o=>o.id);v.group=group.name;
  const missing=photos.filter(o=>!source.owned(o));
  let head=title+chooseGroup(key,groups,group)+gifts(ctx,key);
  if(key==="campus")head+=campusHint(source);
  if(key==="colors2"&&ctx.state.seasonal?.autumn?.sent) {
    const l=ctx.state.seasonal.autumn;
    head+=help("季節のお願いで選んだ三色も残っています。")+strip(l.colors);
  }
  if(missing.length) {
    return head+help("野帳に登録した写真　"+(photos.length-missing.length)+" / "+photos.length)+
      photos.map(o=>source.owned(o)?row("species",o.id,o.name,"野帳に登録済み","check"):
        row("pr-find",o.id,o.name+"　"+dateLabel(o.date),ctx.available(o)?"目印の場所を地図で見る":"今の季節には出ていません。記録を調べる","search")).join("")+
      help("目印を開いたら、写真の相談先を確かめて報告しよう。登録済みの写真はそのまま使えます。")+
      row("pr-journal","","依頼を選ぶ","","quest");
  }
  if(key==="campus"&&Object.values(campusSurvey(source)).some(n=>n<3))
    return head+row("go","study/growth","集めた仲間を見る","分野別の成長帳","chart")+row("pr-journal","","依頼を選ぶ","","quest");
  const other=group.list.filter(source.owned).length>photos.length;
  return head+help(t.mark?"二枚の写真に一つずつ丸を付けます。押し直すと位置を変えられます。":
    t.season!=null?"写真ごとに気になる色を一つ選ぼう。どの色でも大丈夫です。":"どんな場所で、いつ撮影されたかな？")+
    pictures(ctx,t,photos,v)+(other?actions(button("pr-other","","別の組み合わせを見る")):"")+
    background(key)+prompt(t,v)+actions(button("pr-report",key,"野帳に報告を残す","primary"));
}
function changeSet(v,group,source,photos) {
  const advance=(list,o)=>list[(list.indexOf(o)+1)%list.length];
  if(group.slots){
    v.ids=group.slots.map((slot,i)=>advance(slot.filter(source.owned),photos[i]).id);
  }else{
    const list=group.list.filter(source.owned);
    v.ids=photos.map(o=>advance(list,o).id);
  }
}
export function projectAction(ctx,cmd,value,b,e) {
  const {go,notice,archive}=ctx;
  if(cmd==="pr-journal")return ctx.openJournal();
  if(cmd==="pr-rank")return go("study/projects/"+(value.endsWith("属")?"genus":"family"),{group:value,marks:{}});
  const key=ctx.route.split("/")[2],v=ctx.value;
  if(!v||!Object.hasOwn(topics,key)||ctx.state.projects[key])return;
  if(cmd==="mark")return compareAction({...ctx,marks:v.marks},cmd,value,b,e);
  if(cmd==="pr-ink"&&topics[key].season!=null){
    const [i,c]=value.split(",").map(Number);
    if(!v.ids[i]||!COLORS[c])return;
    v.colors[i]=c;
    for(const item of b.parentElement.querySelectorAll("button"))item.setAttribute("aria-pressed",String(item===b));
    return;
  }
  const {source,group,groups,t,photos}=material(ctx,key,v);
  if(!group||!photos.every((o,i)=>o.id===v.ids[i]))return notice("いま表示できる写真を確認します。テーマを開き直してね。");
  if(cmd==="pr-find") {
    const o=photos.find(o=>o.id===Number(value));
    if(!o||!archive.item(o.id))return;
    if(!ctx.available(o))return go("study/species",o.id);
    return ctx.showOnMap(o.name,[o]);
  }
  if(cmd==="pr-group"||cmd==="pr-other"){
    if(cmd==="pr-group"){
      const chosen=ctx.read("projectGroup");
      if(!groups.some(g=>g.name===chosen)||chosen===v.group)return;
      v.group=chosen;delete v.ids;
    }else changeSet(v,group,source,photos);
    if(ctx.el.querySelector("[data-wx-input=projectNote]"))v.answer=ctx.read("projectNote");
    v.marks={};v.colors=[];delete v.choice;
    return ctx.refresh();
  }
  if(cmd!=="pr-report"||key!==value||ctx.preview())return;
  const choice=ctx.el.querySelector('input[name="project-choice"]:checked');
  if(t.mark && photos.some(o=>!v.marks[o.id]))return notice("二枚の写真に一つずつ、気になるところを押して丸を付けよう。");
  if(t.season!=null && photos.some((o,i)=>!COLORS[v.colors[i]]))return notice("三枚の写真に一色ずつ選ぼう。");
  if(!choice)return notice("写真を見て気づいたことを一つ選ぼう。");
  if(t.correct!=null&&Number(choice.value)!==t.correct){
    const ref=ctx.el.querySelector(".wx-evidence");
    if(ref){ref.open=true;ref.scrollIntoView({block:"nearest"});}
    return notice("もう少し。「確かめる手がかりと出典」を読んで選び直そう。");
  }
  const answer=ctx.read("projectNote");
  if(key==="thesis"&&!answer.trim())return notice("比べた理由と、写真から分かったことを書いてみよう。");
  const record=makeReport(key,group,photos,source,{choice:Number(choice.value),marks:v.marks,answer,colors:v.colors});
  if(!record)return notice("写真がそろっているか、もう一度確かめよう。");
  ctx.state.projects[key]=record;
  ctx.save();ctx.onGift?.();ctx.refresh();
  const page=ctx.el.querySelector(".fb-page");
  if(page)page.scrollTop=0;
  notice("野帳に報告を残しました。");
}
