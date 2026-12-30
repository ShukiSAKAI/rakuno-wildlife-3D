import {speciesName} from "../locale/i18n.js";
import {icon} from "../ui/icons.js";
import {choiceKey} from "../ui/choice-focus.js";
import {closeSheet,resetSheet,swipeToClose} from "../ui/sheet.js";
import {createStudyLog} from "./records.js";
import {cueButtons,findItem,studyPaper,studyResults} from "./paper.js";
import {word} from "./words.js";

export function createStudy(options) {
  const log = createStudyLog(options);
  function mount(el,back,o,showFirst) {
    const root = document.createElement("section");
    root.className = "walk-study";
    root.setAttribute("data-keep-original","");
    root.tabIndex = -1;
    el.replaceChildren(root);
    let view = log.snapshot();
    const first = o && log.hasPhoto(o,view) && findItem(view,o.id);
    const state = {
      tab:first?.reported || (!view.pending.length && view.reported.length) ? "reported" : "pending",
      id:first ? first.id : null,direct:!!first,
      page:0,query:"",swapping:false,replace:null,complete:false,notice:""
    };
    let listScroll=0;
    const current = () => findItem(view,state.id);
    function draw({focus="",top=0}={}) {
      root.innerHTML = studyPaper(view,state,{...options,showFirst});
      wirePhotos();
      el.scrollTop = top;
      const target = focus && root.querySelector(focus);
      (target || root).focus({preventScroll:true});
    }
    function toList(notice="") {
      const old=state.id;
      Object.assign(state,{id:null,direct:false,swapping:false,replace:null,notice,complete:false});
      view=log.snapshot();
      draw({top:listScroll,focus:old ? `[data-ws="view"][data-ws-value="${old}"]` : ""});
    }
    function goBack() {
      if (state.swapping) {
        state.swapping=false;
        state.replace=null;
        draw();
      } else if (state.id && !state.direct) toList();
      else back?.();
    }
    function wirePhotos() {
      for (const thumbnail of root.querySelectorAll("[data-ws-thumb]")) {
        thumbnail.onerror=()=>{ thumbnail.hidden=true; };
        if (thumbnail.complete && !thumbnail.naturalWidth) thumbnail.hidden=true;
      }
      const image=root.querySelector("[data-ws-photo]");
      if (!image) return;
      const zoom=image.parentElement;
      const label=zoom.querySelector("span");
      const showState=ok=>{
        if (!root.contains(image)) return;
        image.hidden=!ok;
        zoom.disabled=ok && !options.openPhotoZoom;
        zoom.setAttribute("aria-busy","false");
        label.textContent=ok ? word("enlarge") : word("failed")+" "+word("retry");
        zoom.classList.toggle("ws-failed",!ok);
        for (const button of root.querySelectorAll("[data-ws-needs-photo]")) {
          button.disabled=!ok || !view.writable || (button.dataset.ws==="report" && !current()?.cue);
        }
      };
      image.onload=()=>showState(image.naturalWidth>0);
      image.onerror=()=>{
        if (!root.contains(image)) return;
        const item=current();
        // 大きな一枚だけを読めない場合は、同じ番号の元のサイズを試す。
        if (image.hasAttribute("srcset") && item && log.hasPhoto(item.o)) {
          image.removeAttribute("srcset");
          image.src=item.o.photo;
        } else showState(false);
      };
      if (image.complete) image.naturalWidth ? image.onload() : image.onerror();
    }
    // 選択のたびに大きな写真を読み直さず、目印の欄だけ差し替える。
    function pickCue(cue) {
      const more=root.querySelector(".ws-more");
      const wasOpen=more?.open;
      const wasSub=more?.contains(document.activeElement);
      const previous=view.temporary;
      if (!log.change(view,"cue",current(),cue)) return toList("conflict");
      view=log.snapshot();
      const item=current();
      if (!item) return toList("conflict");
      const focus=`[data-ws="cue"][data-ws-value="${cue}"]`;
      if (view.temporary!==previous) return draw({top:el.scrollTop,focus});
      const controls=root.querySelector(".ws-observe");
      controls.innerHTML=cueButtons(item,view.writable);
      const expanded=controls.querySelector(".ws-more");
      if (expanded && (wasOpen || wasSub)) expanded.open=true;
      controls.querySelector(focus)?.focus({preventScroll:true});
    }
    function filter(input) {
      view=log.snapshot();
      state.page=0;
      state.query=input.value;
      root.querySelector(".ws-results").innerHTML=studyResults(view,state,options);
      wirePhotos();
    }
    function turn(page) {
      view=log.snapshot();
      state.page=Number(page);
      draw({focus:"[data-ws-page]"});
    }
    function press(event) {
      const button=event.target.closest("button[data-ws]");
      if (!button || !root.contains(button) || button.disabled) return;
      event.stopPropagation();
      const {ws:action,wsValue:value}=button.dataset;
      state.notice="";
      const item=current();
      if (action==="tab") {
        state.tab=value;
        state.query="";
        listScroll=state.page=0;
        view=log.snapshot();
        return draw({focus:`[data-ws="tab"][data-ws-value="${value}"]`});
      }
      if (action==="page") return turn(value);
      if (action==="clear") {
        const input=root.querySelector("[data-ws-query]");
        input.value="";
        filter(input);
        return input.focus({preventScroll:true});
      }
      if (action==="shiori" && showFirst) {
        const latest=log.snapshot(), target=findItem(latest,state.id);
        if (!target?.reported || latest.raw!==view.raw || target.media!==item?.media ||
            !options.firstStep?.(target.o)) return toList("conflict");
        return showFirst(target.o);
      }
      if (action==="list") return toList();
      if (action==="cancel") return goBack();
      if (action==="view" || action==="zoom") {
        const latest=log.snapshot(), id=action==="view" ? Number(value) : state.id;
        const target=findItem(latest,id);
        if (!target || latest.raw!==view.raw || target.media!==findItem(view,id)?.media) return toList("conflict");
        if (action==="zoom") {
          const image=button.querySelector("img");
          if (image.naturalWidth) return options.openPhotoZoom?.(image,speciesName(target.o));
          return draw({top:el.scrollTop});
        }
        view=latest;
        state.id=id;
        listScroll=el.scrollTop;
        return draw();
      }
      if (action==="cue") return pickCue(value);
      if (action==="replace" || action==="swap") {
        state.swapping=true;
        state.replace=Number(value)>=0 ? Number(value) : null;
        return draw();
      }
      if (action==="remove") {
        if (!log.change(view,"remove",item,Number(value))) return toList("conflict");
        return toList();
      }
      if (!["confirm","pick","report"].includes(action)) return;
      const ok=action==="report" ? log.change(view,"report",item) :
        log.change(view,"pick",item,action==="confirm" ? Number(value) : undefined);
      if (!ok) return toList("conflict");
      view=log.snapshot();
      Object.assign(state,{swapping:false,replace:null,complete:action==="report"});
      if (!current()) return toList("conflict");
      draw();
    }
    // 相談を開く操作の直後だけ、返事が読める分まで紙面を送る。
    root.addEventListener("toggle",e=>{
      if (e.target.open && e.target.matches("details.photo-advice,details.ws-more") &&
          e.target.isConnected) e.target.scrollIntoView({block:"nearest",behavior:"instant"});
    },true);
    root.addEventListener("click",press);
    root.addEventListener("input",e=>{
      if (!e.isComposing && e.target.matches("[data-ws-query]")) filter(e.target);
    });
    root.addEventListener("compositionend",e=>{
      if (e.target.matches("[data-ws-query]")) filter(e.target);
    });
    root.addEventListener("change",e=>{
      if (e.target.matches("[data-ws-page]")) turn(e.target.value);
    });
    draw();
    return {back:goBack,refresh:()=>toList()};
  }

  let dialog=null;
  function open(back,o) {
    if (dialog?.open) return false;
    const dlg=document.createElement("dialog");
    dialog=dlg;
    dlg.id="walk-study";
    dlg.setAttribute("aria-labelledby","ws-title");
    dlg.setAttribute("data-keep-original","");
    dlg.innerHTML=`<section class="sheet" hidden>
      <header><button type="button" data-ws-back aria-label="${word("back")}">${icon("back")}</button>
        <h2 id="ws-title">${word("title")}</h2>
        <button type="button" data-ws-close aria-label="${word("close")}">${icon("close")}</button>
      </header><div class="ws-body"></div></section>`;
    document.body.append(dlg);
    const sheet=dlg.querySelector(".sheet");
    const close=resume=>{
      if (!closeSheet(sheet,()=>{
        dlg.close();
        dlg.remove();
        dialog=null;
        options.closed?.();
        if (typeof resume==="function") resume();
        else if (resume) back?.();
      })) return;
      sheet.inert=true;
    };
    resetSheet(sheet);
    sheet.hidden=false;
    dlg.showModal();
    options.opened?.();
    const showFirst=options.showFirst && (photo=>close(()=>{
      const revisit=()=>open(back,photo);
      if (options.firstStep?.(photo)) options.showFirst(revisit);
      else revisit();
    }));
    const page=mount(dlg.querySelector(".ws-body"),()=>close(true),o,showFirst);
    dlg.querySelector("[data-ws-back]").onclick=page.back;
    dlg.querySelector("[data-ws-close]").onclick=()=>close(false);
    swipeToClose(sheet,"header",()=>close(false));
    dlg.addEventListener("cancel",e=>{e.preventDefault();page.back();});
    dlg.addEventListener("keydown",e=>{
      e.stopPropagation();
      if (e.key==="Escape" && !e.isComposing) {
        e.preventDefault();
        if (!e.repeat) page.back();
      } else choiceKey(dlg,e);
    });
    dlg.addEventListener("click",e=>{
      e.stopPropagation();
      if (e.target===dlg) close(false);
    });
    return true;
  }
  return {discover:log.discover,summary:log.summary,hasPhoto:o=>log.hasPhoto(o),mount,open};
}
