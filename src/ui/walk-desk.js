import {icon} from "./icons.js";
import {chapters, illustratedSteps} from "./walk-manual.js";
import {infoTitles, infoPage, guidanceModes} from "./walk-information.js";
import {guideConfirm} from "../walk/guide-confirm.js";
import {scenePrint, outfitPrint} from "./trail-guide.js";
import {cursorLab, displayPage, bindDisplay, bindCursor} from "./desk-controls.js";

const label={...infoTitles,mount:"散歩の支度",outfit:"散歩の支度",ride:"相棒の乗り方",help:"遊び方と設定",
  steps:"3つの手順",controls:"操作の一覧",cursor:"カーソルの調整",display:"表示と動き"};
const tips={cow:"並木道をのんびり",horse:"広い圃場を駆ける",bear:"大きな背中でお散歩",deer:"森の近くを軽やかに",
  ojiro:"白い尾と淡い頭",oowashi:"白い肩と大きなくちばし",bike:"ベルを鳴らして出発"};
const actorImage =(keys,key)=>`assets/ui/mount-${keys.indexOf(key)}.webp`;
const action = (key,symbol,title,main=false)=>`<button type="button" data-go="${key}" class="${main?"desk-main":""}">${icon(symbol)}${title}</button>`;
const row = (key,symbol,title,note,pressed)=>`<button type="button" data-go="${key}" class="desk-line"${pressed==null?"":` aria-pressed="${pressed}"`}>${icon(symbol)}<span>${title}<small>${note}</small></span></button>`;
function switcher(items,current,attr="go") {
  return `<div class="desk-tabs">${items.map(([id,title])=>`<button type="button" data-${attr}="${id}" aria-pressed="${current===id}">${title}</button>`).join("")}</div>`;
}
const helpViews=new Set(["help","steps","controls"]);
export function createWalkDesk(api) {
  const {touch,mounts,styles,prefs}=api;
  const dlg=document.createElement("dialog");
  dlg.id="walk-desk";
  dlg.setAttribute("aria-labelledby","desk-title");
  dlg.innerHTML=`<div class="sheet" hidden>
    <header>${action("back","back","戻る")}<h2 id="desk-title"></h2>
      <button type="button" data-go="close" title="閉じる" aria-label="閉じる">${icon("close")}</button>
    </header>
    <div class="desk-alert"></div>
    <div class="desk-body" tabindex="-1"></div><footer></footer></div>`;
  document.body.append(dlg);
  const body=dlg.querySelector(".desk-body"), foot=dlg.querySelector("footer");
  const confirm=guideConfirm(dlg.querySelector(".desk-alert"),touch);
  const stack=[], mountKeys=Object.keys(mounts), suitKeys=Object.keys(styles);
  let state, tearDown, origin, mount, outfit, control, chapter, topic;
  function remember(){return {...state,top:body.scrollTop};}
  function open(view="mount",screen="walk"){
    if(dlg.open)return navigate(view);
    origin=document.activeElement;
    stack.length=0;
    control=touch?"touch":"pc";
    chapter="walk";
    topic=screen;
    mount=api.buddy();
    outfit=api.outfit();
    state={view};
    draw();
    body.parentElement.hidden=false;
    dlg.showModal();
    api.onOpen();
    if(view==="info")body.querySelector(".desk-line")?.focus({preventScroll:true});
  }
  function navigate(view){
    if(view===state.view)return;
    stack.push(remember());
    if(stack.length>40)stack.shift();
    state={view};
    draw();
  }
  function close(resume=false) {
    if(!dlg.open)return;
    confirm.reset();tearDown?.(); tearDown=null;
    dlg.close();
    body.parentElement.hidden=true;
    body.replaceChildren(); foot.replaceChildren();
    if(!resume && origin?.isConnected)origin.focus?.({preventScroll:true});
    api.onClose(resume);
  }
  function exit(back) {
    const next=()=>{
      if(back&&stack.length){state=stack.pop();draw();}
      else close(!back);
    };
    if(helpViews.has(state.view)&&(!back||!stack.length))confirm.ask(next,"help");
    else next();
  }
  function draw(){
    tearDown?.();tearDown=null;
    const {view}=state;
    dlg.dataset.view=view;
    dlg.dataset.accent=helpViews.has(view)||view==="display"?"blue":"teal";
    dlg.querySelector("h2").textContent=label[view];
    let html="",actions="";
    if(Object.hasOwn(infoTitles,view)){
      html=infoPage(view,{touch,prefs,topic,...(["info","purpose"].includes(view)?api.information():{})},row,action);
      actions=view==="info" ? action("explain","settings",guidanceModes[prefs.guidance][0])+
        (touch ? action("hideInfo","info",prefs.hideWalkInfo?"「i」を右上に戻す":"「i」を道具にしまう") : "") :
        action("back","back","戻る");
    } else if(view==="mount"||view==="outfit"){
      const dress=view==="outfit";
      const list=dress?styles:mounts, key=dress?outfit:mount, item=list[key];
      const locked=!dress&&!api.canRide();
      const img=id=>dress?outfitPrint(id):actorImage(mountKeys,id);
      const note=dress?item.group:item.fly?"飛ぶ速さ　"+item.run+" m/s":"走る速さ　"+item.run+" m/s";
      html=`${switcher([["mount",icon("paw")+" 相棒"],["outfit",icon("hanger")+" 着替え"]],view)}
        <div class="desk-picture" aria-live="polite"><img src="${img(key)}" alt=""><div>
          <b>${item.name}</b><p>${dress?item.outfit:tips[key]}</p><small>${note}</small></div></div>
        <h3>${dress?icon("hanger")+" 学類の服を試す":icon("paw")+" 相棒を選ぶ"}</h3>
        <div class="desk-grid ${dress?"fits":"mounts"}">${(dress?suitKeys:mountKeys).map(k=>
          `<button type="button" data-pick="${k}" aria-pressed="${k===key}"><img src="${img(k)}" alt="" decoding="async">${list[k].name}</button>`).join("")}</div>
        ${locked?`<p class="desk-notice">${icon("lock")}シオリさんが紹介してくれる人のお願いを一つかなえると、相棒を呼べます。</p>`:""}
        ${!dress && item.fly?`<p class="desk-notice">オジロワシとオオワシは同じ速さで飛べます。好きな姿を選ぼう。</p>`:""}
        <p role="status" class="desk-hint"></p>`;
      actions=dress?action("wardrobe","hanger","今の服を直す")+action("try","outfit","この服を試す",true):
        action("ride","info","乗り方")+ (locked?action("outfit","outfit","着替えへ",true):
        action("call","check",api.riding()?"この相棒に変更":item.bike?"自転車を呼ぶ":"この相棒を呼ぶ",true));
    } else if(view==="ride"){
      html=`<h3>${icon("paw")} 相棒と出かけよう</h3>${illustratedSteps("buddy",touch,true)}
        <h3>${icon("eagle")} ワシに乗ったら</h3>
        <p>${touch?"左のスティックを前に倒すと加速。右の上下の矢印で高さを調整します。":"W で加速、Space で上昇、C で下降。Shift でさらに速く飛べます。"}</p>
        <p>飛んでいるときは、地上に降りてからほかの相棒に乗り換えよう。</p>
        <h3>${icon("bike")} 自転車のベル</h3><p>${touch?"相棒をすばやく2回タップ":"Q キー"}でベルが鳴ります。</p>`;
      actions=action("back","back","支度に戻る",true);
    } else if(view==="help"){
      const [,title,steps]=chapters[chapter];
      const stage=steps[1][0];
      html=`${switcher([["pc","パソコン"],["touch","スマホ"]],control,"device")}
        ${switcher(Object.entries(chapters).map(([id,c])=>[id,c[0]]),chapter,"chapter")}
        <button class="manual-banner" data-go="steps" type="button">
          ${scenePrint(stage)}<span>${icon("info")} 3つの手順</span><b>${title}</b><small>手順を大きく見る</small>
        </button>
        ${illustratedSteps(chapter,control==="touch")}
        ${row("controls","controls","すべての操作","一覧を開く")}
        <h3>${icon("settings")} 操作を調整する</h3>
        ${row("cursor","target","メニューのカーソル","形と速さを試す・パソコン向け")}
        ${row("display","view","表示と動き","文字の大きさ・画質・動きを減らす")}`;
      actions=action("mount","hanger","散歩の支度")+action("learn","play","練習の目次",true);
    } else if(view==="steps"){
      html=`<h3>${chapters[chapter][1]}</h3>${illustratedSteps(chapter,control==="touch",true)}`;
      actions=action("back","back","手順に戻る")+action("learn","play","練習の目次",true);
    } else if(view==="controls"){
      html=switcher([["pc","パソコン"],["touch","スマホ"]],control,"device");
      actions=action("back","back",stack.at(-1)?.view==="info"?"案内に戻る":"遊び方に戻る",true);
    } else if(view==="cursor"){
      html=cursorLab(prefs);
      actions=action("cursorDefault","back","初期値に戻す")+action("back","check","決定",true);
    } else if(view==="display"){
      html=displayPage(prefs);
      actions=action("back","check","決定",true);
    }
    body.innerHTML=html;
    foot.innerHTML=actions;
    if(view==="controls"){
      const copy=document.getElementById(control+"-keys").cloneNode(true);
      copy.querySelectorAll("[id]").forEach(node=>node.removeAttribute("id"));
      copy.removeAttribute("id");copy.hidden=false;
      copy.className="manual-all "+control;
      body.append(copy);
    }
    if(view==="cursor")tearDown=bindCursor(body,api);
    if(view==="display")bindDisplay(body,api);
    if(dlg.open)body.focus({preventScroll:true});
    body.scrollTop=state.top||0;
  }
  function choose(key){
    if(confirm.open)return;
    if(key==="close"||key==="back")return exit(key==="back");
    if(key==="hideInfo"||key.startsWith("mode-")){
      api.guideSetting(key==="hideInfo"?{hideWalkInfo:!prefs.hideWalkInfo}:{guidance:key.slice(5)});
      draw();
      dlg.querySelector('[data-go="'+key+'"]')?.focus({preventScroll:true});
      return;
    }
    if(key==="do-dress")return navigate("outfit");
    if(key.startsWith("do-")){
      const view=state.view;
      close();
      api.destination(key.slice(3),()=>open(view));
      return;
    }
    if(key==="call"){
      const failure=api.pick(mount);
      if(failure){body.querySelector(".desk-hint").textContent=failure;return;}
      return close(true);
    }
    if(key==="try"||key==="wardrobe")return api.dress(key==="try"?outfit:undefined);
    if(key==="cursorDefault"){
      for(const [k,v] of [["cursor","arrow"],["cursorSpeed",100],["cursorSize",100]])api.adjust(k,v);
      return draw();
    }
    if(key==="learn"){
      const restore=remember();
      api.learn(()=>{if(dlg.open){state=restore;draw();}},()=>close(false));
      return;
    }
    if(Object.hasOwn(label,key))navigate(key);
  }
  dlg.addEventListener("click",e=>{
    e.stopPropagation();
    const b=e.target.closest("button");
    if(!b||confirm.open)return;
    const {go,pick,device,chapter:section}=b.dataset;
    if(go)return choose(go);
    if(pick){
      if(state.view==="mount")mount=pick;
      else outfit=pick;
    }else if(device)control=device;
    else if(section)chapter=section;
    else return;
    state.top=body.scrollTop;
    draw();
    const focus=body.querySelector(pick?"[data-pick][aria-pressed=true]":device?"[data-device][aria-pressed=true]":"[data-chapter][aria-pressed=true]");
    focus?.focus({preventScroll:true});
  });
  dlg.addEventListener("cancel",e=>{e.preventDefault();if(!confirm.open)exit(true);});
  dlg.addEventListener("keydown",e=>{
    e.stopPropagation();
    if(e.key==="Escape"||e.code==="KeyH"||(e.code==="KeyI"&&state.view==="info"&&!e.ctrlKey&&!e.metaKey&&!e.altKey)){
      e.preventDefault();
      if(!e.repeat&&!confirm.open)exit(true);
    }
  });
  return {open, close, get active(){return dlg.open;},get help(){return dlg.open && helpViews.has(state.view);}};
}
