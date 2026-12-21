import {icon} from "./icons.js";
import {illustration} from "./field-art.js";
import {TOUCH} from "./device.js";
import {closeSheet,resetSheet} from "./sheet.js";
import {collectSave,makeFile,MAX_BYTES,readFileSave,summarize} from "../progress/save-data.js";
import {keepCopy,restoreCopy,savedCopies,startBackups,repairCopy} from "../progress/save-vault.js";
import {saveWarnings,unsaved,retrySave} from "../progress/write.js";

const printTime = new Intl.DateTimeFormat("ja-JP",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Tokyo"});
const reasonName = {update:"更新前",before:"復元前",manual:"手動",day:"散歩の前"};
const summary=values=>{
  const {species,days,gifts}=summarize(values);
  return `<div class="save-facts"><span>${illustration("book")}野帳<b>${species}種</b></span><span>${illustration("boot")}散歩<b>${days}日</b></span><span>${illustration("gift")}おみやげ<b>${gifts}個</b></span></div>`;
};
const saveArt={export:"export",import:"import",copy:"save",retry:"save",repair:"gear",reload:"history"};
const row=(action,label,note)=>`<button type="button" class="save-row" data-save="${action}">${illustration(saveArt[action]||"history")}
  <span><b>${label}</b><small>${note}</small></span><i aria-hidden="true"></i></button>`;
const failed = "端末に保存できていません。閉じる前にデータを書き出してください。";
const backupFail = "この端末で自動の控えを作れません。記録はファイルに書き出しておきましょう。";
const damaged = "保存した記録の一部を読めません。以前の控えを確認してください。";
function download(values) {
  const file=makeFile(values);
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([file],{type:"application/json"}));
  link.download="ikimono-sanpo-"+new Date(Date.now()+9*3600000).toISOString().slice(0,16).replace(/[T:]/g,"-")+".json";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
// 起動時の保護が済んだら散歩中のメニューからも同じ窓を開ける。
export let openWalkSave;
export async function startSaveGuard() {
  document.body.classList.toggle("touch",TOUCH);
  const menu=document.querySelector("#walk-data"),title=document.querySelector("#startup-data");
  const alert=document.getElementById("save-status");
  const status=msg=>{
    alert.hidden=!msg;
    alert.textContent=msg;
    menu.classList.toggle("save-error",!!msg);
    menu.querySelector("small").textContent=msg||"書き出し・引き継ぎ";
  };
  const pending=()=>Object.keys(unsaved()).length>0;
  let boot;
  try {boot=await startBackups(localStorage);}
  catch {
    // タブ間の排他制御や自動の控えだけを許さない環境でも、本棚の記録は書き出せる。
    try {boot={offline:true,broken:collectSave(localStorage).broken};}
    catch {boot={offline:true,broken:[],unavailable:true};}
  }
  const warning=()=>boot.unavailable?"この端末の記録を読めません。今の散歩は閉じる前にファイルに書き出してください。":
    pending()?failed:boot.blocked?"復元が途中で止まりました。端末の空き容量を増やして開き直してください。":
    boot.broken.length?damaged:boot.offline?backupFail:boot.corrupt?"復元が中断し、元に戻すための控えが読めませんでした。端末の記録をそのまま残しました。ほかの控えも確認してください。":
    boot.recovered?"前回の復元が中断したため、元の記録に戻しました。":"";
  status(warning());
  saveWarnings.addEventListener("failure",()=>status(warning()));
  saveWarnings.addEventListener("recovered",()=>status(warning()));
  try {
    const channel=new BroadcastChannel("walk-notebook-restored");
    channel.onmessage=e=>{if(e.data==="reload")location.reload();};
  } catch { /* タブ間の通信が許可されていなくても、手元の記録は使える。 */ }
  const dlg=document.createElement("dialog");
  dlg.id="save-panel";
  dlg.setAttribute("aria-labelledby","save-title");
  dlg.innerHTML=`<section class="sheet" hidden>
    <header><button type="button" data-save="back">${icon("back")} 戻る</button><h2 id="save-title"></h2>
    <button type="button" data-save="close" aria-label="閉じる">${icon("close")}</button></header>
    <div class="save-body" tabindex="-1"></div>
    <div role="status" class="save-message" hidden></div>
    <footer hidden></footer>
    <input type="file" accept=".json,application/json" hidden>
  </section>`;
  document.body.append(dlg);
  const sheet=dlg.querySelector(".sheet"),body=dlg.querySelector(".save-body"),foot=dlg.querySelector("footer");
  const text=dlg.querySelector(".save-message"),input=dlg.querySelector("input");
  const heading=dlg.querySelector("h2");
  const blocked=boot.blocked||!!boot.broken.length;
  const current=()=>collectSave(boot.unavailable?{length:0}:localStorage,unsaved()).values;
  let copies=[],selection,origin,fromWalk,top=0,cycle=0,busy=false;
  const show=message=>{text.textContent=message;text.hidden=!message;};
  const disable=value=>{
    busy=value;
    for(const b of dlg.querySelectorAll("button"))b.disabled=value;
    dlg.querySelector('header [data-save="back"]').hidden=blocked&&!selection;
  };
  function home(msg="") {
    selection=null;
    const id=++cycle;
    heading.innerHTML=illustration("save")+"散歩のデータ";
    dlg.querySelector('[data-save="close"]').hidden=blocked;
    foot.hidden=true;
    foot.replaceChildren();
    const values=current();
    const label=blocked?"読み取れた記録":boot.unavailable?"今の散歩の記録":pending()?"未保存分を含む記録":"この端末の記録";
    body.innerHTML=`<section class="save-now"><h3>${icon("book")} ${label}</h3>${summary(values)}</section>
      ${warning()?`<p class="save-warn">${warning()}</p>`:""}
      ${pending()&&!boot.unavailable?row("retry","もう一度保存する","空き容量を確認してからお試しください"):""}
      ${Object.keys(values).length?row("export","ファイルに書き出す","データを手元に保管・別の端末に引き継ぐ"):""}
      ${!boot.blocked&&!boot.offline?row("import","ファイルから復元する","ファイルを選んで内容を確認"):""}
      <p class="save-hint">自分のメモも入っています。自分のファイルだけを使ってください。名前、通信の設定、対戦の記念切手と集合写真はこの端末に残ります。</p>
      <h3>${icon("clock")} この端末の控え ${boot.offline?"":"<small>直近3件</small>"}</h3>
      <div class="save-history" aria-live="polite">確認中…</div>
      ${!blocked&&!boot.offline&&Object.keys(values).length?row("copy","今の控えを作る","同じ内容は一つにまとめます"):""}
      ${boot.offline?"":'<p class="save-hint">ゲームの更新前と、その日の最初の散歩の前に保存します。ブラウザのデータを消すと控えも消えます。</p>'}
      ${boot.broken.length&&!boot.offline?row("repair","読める分だけで再開する","読めない項目を取り除く前に確認します"):""}
      ${blocked&&boot.offline?row("reload","再読み込み","端末の保存設定と空き容量を確認してください"):""}`;
    const list=body.querySelector(".save-history");
    copies=[];
    if(boot.offline)list.textContent="この端末では控えから復元できません。保存の設定を確認してください。";
    else savedCopies().then(entries=>{
      if(cycle!==id)return;
      copies=entries;
      list.innerHTML=entries.map(({at,values,reason},i)=>row("restore-"+i,(i+1)+"　"+printTime.format(at),
        (reasonName[reason]||"控え")+"　野帳 "+summarize(values).species+"種")).join("")||"<small>控えはまだありません。</small>";
      disable(busy);
      body.scrollTop=top;
    }).catch(()=>{list.textContent="控えを読み取れませんでした。";});
    show(msg);
    disable(false);
    body.focus({preventScroll:true});
    body.scrollTop=top;
  }
  function ask(file,repair=false) {
    top=body.scrollTop;
    ++cycle;
    selection=repair?"repair":file;
    const {at,values}=repair?{values:current()}:readFileSave(file);
    heading.innerHTML=illustration("import")+(repair?"読める記録で再開":"復元の確認");
    body.innerHTML=`<h3>${icon("book")} ${repair?"読み取れた記録":printTime.format(at)+" の控え"}</h3>
      <div class="save-now">${summary(values)}</div>
      ${repair?"":`<h3>今の記録</h3>${summary(current())}`}
      <p class="save-warn">${repair?`読み取れない${boot.broken.length}件を取り除きます。読めた分は残ります。`:
        "今の記録を控えの内容に入れ替えます。二つの記録は合算できません。"}</p>
      ${repair?"":'<p>'+icon("lock")+' 野帳と調査員証は「自分だけ」に戻ります。見せたいときは、オンラインの「公開設定」で選び直してください。</p>'}
      <p>${pending()?"未保存の変更も含めて、今の記録を端末の控えに残します。":"今の記録を控えてからゲームを開き直します。"}</p>`;
    foot.innerHTML=`<button type="button" data-save="back">やめる</button>
      <button type="button" data-save="apply">${repair?"読める分で再開":"復元する"}</button>`;
    foot.hidden=false;
    show("");
    disable(false);
    body.scrollTop=0;
    foot.firstElementChild.focus({preventScroll:true});
  }
  function leave(all=false) {
    if(busy)return;
    if(selection && (!all||blocked))return home();
    if(blocked)return;
    cycle++;
    closeSheet(sheet,()=>{
      const parent=fromWalk;
      fromWalk=null;
      dlg.close();
      body.replaceChildren();copies=[];selection=null;
      if (parent) {
        parent.closed();
        if (!all) parent.back();
      } else origin?.focus?.({preventScroll:true});
    });
  }
  function open(parent=null){
    if(dlg.open)return;
    fromWalk=parent;
    origin=document.activeElement;
    resetSheet(sheet);
    sheet.hidden=false;
    dlg.showModal();
    top=0;
    home();
    parent?.opened();
  }
  input.addEventListener("change",async()=>{
    const f=input.files?.[0];
    input.value="";
    if(!f)return;
    if(f.size>MAX_BYTES)return show("ファイルが大きすぎます。散歩のデータを選んでください。");
    disable(true);
    try {const content=await f.text();readFileSave(content);ask(content);}
    catch {show("このファイルは読み取れませんでした。今の記録は変わっていません。");}
    finally {disable(false);}
  });
  dlg.addEventListener("cancel",event=>{event.preventDefault();leave();});
  dlg.addEventListener("keydown",event=>{
    event.stopPropagation();
    if(event.key==="Escape"){event.preventDefault();if(!event.repeat)leave();}
  });
  dlg.addEventListener("click",async event=>{
    event.stopPropagation();
    const op=event.target.closest("button")?.dataset.save;
    if(busy||!op)return;
    if(op==="back" || op==="close")return leave(op==="close");
    if(op==="reload")return location.reload();
    if(op==="import")return input.click();
    if(op==="repair")return ask(null,true);
    if(op.startsWith("restore-"))return ask(copies[Number(op.slice(8))].text);
    if(op==="retry")return home(retrySave()?"端末に保存しました。":failed);
    disable(true);
    try {
      if(op==="export"){
        download(current());
        show("ダウンロード先で、拡張子が .json のファイルをご確認ください。");
      }else if(op==="copy"){
        await keepCopy(current());
        home("今の記録を控えに残しました。");
      }else if(op==="apply" && selection) {
        if(selection==="repair")await repairCopy(localStorage);
        else await restoreCopy(localStorage,selection);
        location.reload();
        return;
      }
    }catch{
      show("保存が完了しませんでした。空き容量とブラウザの設定を確認し、もう一度お試しください。");
    }
    disable(false);
  });
  title.onclick=menu.onclick=()=>open();
  openWalkSave=open;
  if(blocked) {
    document.getElementById("startup-progress").hidden=true;
    document.getElementById("startup-phase").textContent="記録の復旧";
    open();
  }
  return !blocked;
}
