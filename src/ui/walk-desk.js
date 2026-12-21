import {icon} from "./icons.js";
import {illustration} from "./field-art.js";
import {chapters, illustratedSteps} from "./walk-manual.js";
import {infoTitles, infoPage, guidanceModes} from "./walk-information.js";
import {scenePrint, outfitPrint, courseCards} from "./trail-guide.js";
import {cursorLab, displayPage, bindDisplay, bindCursor} from "./desk-controls.js";

const label={...infoTitles,course:"散歩コース",mount:"散歩の支度",outfit:"散歩の支度",ride:"相棒の乗り方",help:"遊び方と設定",
  steps:"3つの手順",controls:"操作の一覧",cursor:"カーソル",display:"表示と動き"};
const tips={cow:"並木道をのんびり",horse:"広い圃場を駆ける",bear:"大きな背中でお散歩",deer:"森の近くを軽やかに",
  ojiro:"白い尾と淡い頭",oowashi:"白い肩と大きなくちばし",bike:"ベルを鳴らして出発"};
const actorImage =(keys,key)=>`assets/ui/mount-${keys.indexOf(key)}.webp`;
const action = (key,symbol,title,main=false)=>`<button type="button" data-go="${key}" class="${main?"desk-main":""}">${icon(symbol)}${title}</button>`;
const deskArt = {
  compass:"compass",search:"lens",info:"notes",controls:"pointer",play:"play",
  quest:"quest",telescope:"compare",outfit:"shirt",map:"map",together:"friends",
  here:"hall",leaf:"leaf",target:"pointer",view:"monitor",check:"stamp",
};
const deskGlyph = symbol => deskArt[symbol] ? illustration(deskArt[symbol]) : icon(symbol);
const row = (key,symbol,title,note,pressed)=>`<button type="button" data-go="${key}" class="desk-line"${pressed==null?"":` aria-pressed="${pressed}"`}>${deskGlyph(symbol)}<span>${title}<small>${note}</small></span></button>`;
function switcher(items,current,attr="go") {
  return `<div class="desk-tabs">${items.map(([id,title])=>`<button type="button" data-${attr}="${id}" aria-pressed="${current===id}">${title}</button>`).join("")}</div>`;
}
const selectedArt = {
  course:"boot",
  info:"compass",purpose:"lens",how:"notes",explain:"notes",mount:"gear",outfit:"gear",ride:"buddy",
  help:"settings",steps:"notes",controls:"pointer",cursor:"pointer",display:"monitor",
};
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
    <div class="desk-body" tabindex="-1"></div><footer></footer></div>`;
  document.body.append(dlg);
  const body=dlg.querySelector(".desk-body"), foot=dlg.querySelector("footer");
  const stack=[], mountKeys=Object.keys(mounts), suitKeys=Object.keys(styles);
  let state, tearDown, origin, returnTo, mount, outfit, control, chapter, topic;
  function remember(){return {...state,top:body.scrollTop};}
  function open(view="mount",screen="walk",back=null){
    if(dlg.open)return navigate(view);
    origin=document.activeElement;
    returnTo=back;
    stack.length=0;
    control=touch?"touch":"pc";
    chapter="walk";
    topic=screen;
    mount=api.buddy();
    outfit=api.outfit();
    state={view};
    if(view==="course")state.course=api.walkPlan().current;
    draw();
    body.parentElement.hidden=false;
    dlg.showModal();
    // 非表示中に scrollTop を指定しても直前のページの位置が残る。
    body.scrollTop=0;
    api.onOpen();
    if(view==="info")body.querySelector(".desk-line")?.focus({preventScroll:true});
  }
  function navigate(view){
    if(view===state.view)return;
    stack.push(remember());
    if(stack.length>40)stack.shift();
    state={view};
    if(view==="course")state.course=api.walkPlan().current;
    draw();
  }
  function close(resume=false) {
    if(!dlg.open)return;
    tearDown?.(); tearDown=null;
    dlg.close();
    body.parentElement.hidden=true;
    body.replaceChildren(); foot.replaceChildren();
    if(!resume && origin?.isConnected)origin.focus?.({preventScroll:true});
    api.onClose(resume);
  }
  function exit(back) {
    if (back && stack.length) {
      state=stack.pop();
      draw();
      return;
    }
    // 操作説明・支度のプレビューはいつでも見返せる。変更の破棄や練習の中断はそれぞれの画面で確認。
    const previous=returnTo;
    close(!back);
    if (back) previous?.();
  }
  function draw(){
    tearDown?.();tearDown=null;
    const {view}=state;
    dlg.dataset.view=view;
    dlg.dataset.accent=helpViews.has(view)||view==="display"?"blue":"teal";
    const heading=dlg.querySelector("h2");
    heading.innerHTML=illustration(selectedArt[view]);
    heading.append(label[view]);
    let html="",actions="";
    if(Object.hasOwn(infoTitles,view)){
      html=infoPage(view,{touch,prefs,topic,...(["info","purpose"].includes(view)?api.information():{})},row,action);
      actions=view==="info" ? action("explain","settings",guidanceModes[prefs.guidance][0])+
        (touch ? action("hideInfo","info",prefs.hideWalkInfo?"「i」を右上に戻す":"「i」を道具にしまう") : "") :
        action("back","back","戻る");
    } else if(view==="course"){
      const {courses,current,automatic,guided}=api.walkPlan();
      const key=state.course,trip=courses[key];
      const note={
        birches:"白い幹の根もとと、枝の先を見比べてみよう。",
        campus:"小径から、建物のそばと木陰にある写真を探そう。",
        forest:"林のふちと木陰で、落ち葉の色はどう違う？",
      }[key];
      html=`<div class="trail-courses" role="group" aria-label="散歩コース">${courseCards(courses,key)}</div>
        <div class="desk-trip" aria-live="polite">
          ${illustration(trip?"flag":"compass")}
          <div><b>${trip?note:"気になる場所を自由に歩こう。"}</b>
          <p>${trip?(key===current && automatic?"自動散歩の途中です。ここから自分で歩くこともできます。":
            "自分で歩くときは紫の旗へ。自動で巡るときは入口から始まります。"):"写真を見つけたら、開いて野帳に残そう。"}</p>
          ${trip&&guided?"<p>出発すると今の道案内は終わります。</p>":""}
          ${trip&&api.riding()?"<p>自動で巡るときは相棒から降ります。</p>":""}</div>
        </div>`;
      actions=trip?action("course-auto","play",key===current&&automatic?"自動でつづける":"自動で巡る")+
        action("course-walk","walk","自分で歩く",true):action("course-walk","walk","自由に歩く",true);
    } else if(view==="mount"||view==="outfit"){
      const dress=view==="outfit";
      const list=dress?styles:mounts, key=dress?outfit:mount, item=list[key];
      const locked=!dress&&!api.canRide();
      const img=id=>dress?outfitPrint(id):actorImage(mountKeys,id);
      const note=dress?item.group:item.fly?"飛ぶ速さ　"+item.run+" m/s":"走る速さ　"+item.run+" m/s";
      const portrait=k=>dress ? `<img src="${img(k)}" alt="" decoding="async">` :
        `<span class="buddy-face" data-face="${k}" aria-hidden="true">${list[k].icon}</span>`;
      html=`${switcher([["mount",illustration("buddy")+" 相棒"],["outfit",illustration("shirt")+" 着替え"]],view)}
        <div class="desk-picture" aria-live="polite"><img src="${img(key)}" alt=""><div>
          <b>${item.name}</b><p>${dress?item.outfit:tips[key]}</p><small>${note}</small></div></div>
        ${dress ? `<h3>${icon("hanger")} 学類の服を試す</h3>` : ""}
        <div role="group" aria-label="${dress?"服":"相棒"}を選ぶ" class="desk-grid ${dress?"fits":"mounts"}">${(dress?suitKeys:mountKeys).map(k=>
          `<button type="button" data-pick="${k}" aria-pressed="${k===key}">${portrait(k)}${list[k].name}</button>`).join("")}</div>
        ${locked?`<p class="desk-notice">${icon("lock")}シオリさんが紹介してくれる人のお願いを一つかなえると、相棒を呼べます。</p>`:""}
        <p role="status" class="desk-hint"></p>`;
      actions=dress?action("wardrobe","hanger","今の服を直す")+action("try","outfit","この服を試す",true):
        action("ride","info","乗り方")+ (locked?action("outfit","outfit","着替えへ",true):
        action("call","check",api.riding()?"この相棒に変更":item.bike?"自転車を呼ぶ":"この相棒を呼ぶ",true));
    } else if(view==="ride"){
      html=`<h3>${icon("paw")} 相棒と出かけよう</h3>${illustratedSteps("buddy",touch,true)}
        <h3>${icon("eagle")} ワシに乗ったら</h3>
        <p>${touch?"左のスティックを前に倒すと加速。右の上下の矢印で高さを調整します。":"W で加速、Space で上昇、C で下降。Shift でさらに速く飛べます。"}</p>
        <p>オジロワシとオオワシは同じ速さで飛べます。ほかの相棒に乗り換えるときは、先に地上へ降りよう。</p>
        <h3>${icon("bike")} 自転車のベル</h3><p>${touch?"相棒をすばやく2回タップ":"Q キー"}でベルが鳴ります。</p>`;
      actions=action("back","back","支度に戻る",true);
    } else if(view==="help"){
      const [,title,steps]=chapters[chapter];
      const stage=steps[1][0];
      html=`${switcher([["pc",illustration("monitor")+"パソコン"],["touch",illustration("glove")+"スマホ"]],control,"device")}
        ${switcher(Object.entries(chapters).map(([id,c])=>[id,c[0]]),chapter,"chapter")}
        <button class="manual-banner" data-go="steps" type="button" aria-label="${title}の3つの手順を大きく見る">
          ${scenePrint(stage)}<span>${icon("info")} 3つの手順</span><b>${title}</b><small>手順を大きく見る</small>
        </button>
        ${illustratedSteps(chapter,control==="touch")}
        ${row("controls","controls","すべての操作",control==="pc"?"キー早見表":"指の使い方")}
        <h3>${icon("settings")} 操作を調整する</h3>
        ${row("cursor","target","メニューのカーソル","形と速さを試す・パソコン向け")}
        ${row("display","view","表示と動き","文字の大きさ・画質・動きを減らす")}`;
      actions=action("mount","hanger","散歩の支度")+action("learn","play","練習の目次",true);
    } else if(view==="steps"){
      html=`<h3>${chapters[chapter][1]}</h3>${illustratedSteps(chapter,control==="touch",true)}`;
      actions=action("back","back","手順に戻る")+action("learn","play","練習の目次",true);
    } else if(view==="controls"){
      html=switcher([["pc",illustration("monitor")+"パソコン"],["touch",illustration("glove")+"スマホ"]],control,"device");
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
      // スタート画面の早見表と同じ内容を、目的ごとに開けるようにする。
      for(const group of copy.querySelectorAll(".kh-group")){
        const label=group.querySelector("h3");
        if(!label)continue;
        const details=document.createElement("details"),title=document.createElement("summary");
        title.append(...label.childNodes);
        label.remove();
        group.replaceWith(details);
        details.append(title,group);
      }
      const signs=control==="touch"?["boot","photo","buddy","map"]:["boot","photo","book","buddy","fly","friends","notes"];
      copy.querySelectorAll("summary").forEach((label,i)=>{
        label.querySelector(":scope > :is(i,svg)")?.remove();
        label.insertAdjacentHTML("afterbegin",illustration(signs[i]||"info"));
      });
      body.append(copy);
    }
    if(view==="cursor")tearDown=bindCursor(body,api);
    if(view==="display")bindDisplay(body,api);
    if(dlg.open)body.focus({preventScroll:true});
    body.scrollTop=state.top||0;
  }
  function choose(key){
    if(key==="close"||key==="back")return exit(key==="back");
    if(key==="hideInfo"||key.startsWith("mode-")){
      api.guideSetting(key==="hideInfo"?{hideWalkInfo:!prefs.hideWalkInfo}:{guidance:key.slice(5)});
      draw();
      dlg.querySelector('[data-go="'+key+'"]')?.focus({preventScroll:true});
      return;
    }
    if(state.view==="course" && (key==="course-auto"||key==="course-walk")){
      api.setWalkPlan(state.course,key==="course-auto");
      return close(true);
    }
    if(key==="do-dress")return navigate("outfit");
    if(key.startsWith("do-")){
      const view=state.view;
      close();
      const previous = returnTo;
      api.destination(key.slice(3),()=>open(view,"walk",previous));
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
  // 矢印ではプレビューまで。呼び出すまで散歩中の相棒を変更しない。
  dlg.addEventListener("keydown",e=>{
    e.stopPropagation();
    if(e.key==="Escape"||e.code==="KeyH"||(e.code==="KeyI"&&state.view==="info"&&!e.ctrlKey&&!e.metaKey&&!e.altKey)){
      e.preventDefault();
      if(!e.repeat)exit(true);
      return;
    }
    const current=e.target.closest?.("[data-pick]");
    if(!current||e.isComposing||!["Home","End","ArrowRight","ArrowLeft","ArrowUp","ArrowDown"].includes(e.key))return;
    e.preventDefault();
    const choices=Array.from(body.querySelectorAll("[data-pick]"));
    const columns=choices.filter(item=>item.offsetTop===choices[0].offsetTop).length;
    const delta={ArrowRight:1,ArrowLeft:-1,ArrowUp:-columns,ArrowDown:columns};
    const next=e.key==="Home"?0:e.key==="End"?choices.length-1:choices.indexOf(current)+delta[e.key];
    if(choices[next]) {
      choices[next].click();
      body.querySelector("[data-pick][aria-pressed=true]")?.scrollIntoView({block:"nearest"});
    }
  });
  dlg.addEventListener("click",e=>{
    e.stopPropagation();
    const b=e.target.closest("button");
    if(!b)return;
    const {go,pick,device,chapter:section}=b.dataset;
    if(go)return choose(go);
    if(pick){
      if(state.view==="course")state.course=b.dataset.courseId;
      else if(state.view==="mount")mount=pick;
      else outfit=pick;
    }else if(device)control=device;
    else if(section)chapter=section;
    else return;
    state.top=body.scrollTop;
    draw();
    const focus=body.querySelector(pick?"[data-pick][aria-pressed=true]":device?"[data-device][aria-pressed=true]":"[data-chapter][aria-pressed=true]");
    focus?.focus({preventScroll:true});
  });
  dlg.addEventListener("cancel",e=>{e.preventDefault();exit(true);});
  return {open, close, get active(){return dlg.open;},get help(){return dlg.open && helpViews.has(state.view);}};
}
