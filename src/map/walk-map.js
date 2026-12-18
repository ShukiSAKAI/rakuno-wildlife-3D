import {createBigMap} from "./bigmap-gl.js";
import {paperChart} from "./paper-chart.js";

// 地図を切り替えても「場所を選ぶ」状態と、凡例で選んだ表示を引き継ぐ。
export function walkMap(options) {
  const local=paperChart(options),remote=createBigMap(options);
  let active=local,pick=null,opened=false,load=0;
  function setVisible(){
    options.container.hidden=active!==remote;
    options.canvas.hidden=active!==local;
  }
  function bindPick(){
    if(pick)active.pick((...args)=>{const ready=pick;pick=null;ready?.(...args);});
  }
  const api={
    get basemap(){return active===local?"campus":remote.basemap;},
    get picking(){return !!pick;},
    async open(){
      setVisible();
      const call=++load;opened=true;
      const ok=await active.open();
      if(call!==load||!opened||!ok)return false;
      bindPick();return true;
    },
    close(){opened=false;load++;pick=null;active.cancelPick();active.close();},
    position:()=>active.location(),
    restore:pos=>pos.all?active.showAll():active.restore(pos),
    setBasemap(id){
      const next=id==="campus"?local:remote;
      if(next===remote)remote.setBasemap(id);
      if(next===active)return false;
      active.cancelPick();active.close();
      active=next;
      setVisible();
      load++;
      return true;
    },
    showLayer(k,on){local.showLayer(k,on);remote.showLayer(k,on);},
    pick(cb){pick=cb;bindPick();},
    cancelPick(){pick=null;active.cancelPick();},
  };
  for(const key of ["refresh","showAll","fit","centerOn","zoomIn","zoomOut","closePopup"])
    api[key]=(...args)=>active[key](...args);
  return api;
}
