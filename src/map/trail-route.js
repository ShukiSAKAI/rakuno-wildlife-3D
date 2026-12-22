import {followRoad,roadGraph,metres} from "./walking-route.js";
import {district,districtAt} from "./districts.js";
import {t} from "../locale/i18n.js";

// シオリさんとの最初の練習や自動のコースとは独立した、自分で選んだ行き先。
export function trailRoute(world,host) {
  const ribbon=host.ribbon;
  const q=s=>ribbon.querySelector(s);
  const mark=q("b"),status=q("small"),hold=q("[data-nav=pause]");
  const modes=ribbon.querySelectorAll("[data-style]");
  let graph,mode="road",active,latest;
  const info=(label,description,paused)=>{
    const stamp=[label,description,paused,mode].join("|");
    if(ribbon.dataset.status===stamp)return;
    ribbon.dataset.status=stamp;
    const was=ribbon.hidden;
    ribbon.hidden=!label;
    mark.textContent=label||"";
    status.textContent=description||"";
    hold.textContent=paused?"再開":"一時停止";
    for(const b of modes)b.setAttribute("aria-pressed",String(b.dataset.style===mode));
    if(was!==ribbon.hidden)host.size();
  };
  function setGoal(goal) {
    if(active===goal)return;
    active=goal;latest=null;
    if(!active)return info("");
    active.path=null;
    active.paused=false;
    active.lastCheck=-Infinity;
  }
  function stop() {
    const previous=active;
    setGoal(null);
    host.clear(previous);
  }
  function plan(p,goal,dest){
    graph??=roadGraph(world());
    const area=district(dest.id);
    if(area)return graph.route(p,dest,{vicinity:true,include:o=>districtAt(o.x,o.z)===area});
    if(goal.destination)return graph.approach(p,dest,26);
    return graph.route(p,dest);
  }
  function show(goal,pos,dest,now,force=false){
    if(goal!==active)setGoal(goal);
    if(!goal)return null;
    if(!dest){stop();return null;}
    if(goal.paused)return null;
    if(!force&&now-goal.lastCheck<120)return latest;
    if(!force&&goal.last&&metres(goal.last,pos)<.04&&metres(dest,goal.last.dest)<.04)return latest;
    goal.last={x:pos.x,z:pos.z,dest:{x:dest.x,z:dest.z}};
    goal.lastCheck=now;
    const label=goal.label||t("目的地"),delta=metres(dest,pos);
    const radius=goal.npc?3:goal.destination?3.5:3;
    const arrived=()=>{
      stop();host.arrived?.();host.notice(t("{name}の近くに着きました",{name:label}));return null;
    };
    if(mode==="direct"){
      if(delta<=radius)return arrived();
      info(label,t("直線で {distance}m ・ 方角だけを表示します",{distance:Math.round(delta)}),false);
      latest={focus:dest,distance:delta,label};return latest;
    }
    if(!force&&goal.missing&&metres(pos,goal.missing)<4)return latest;
    let route=goal.path&&metres(dest,goal.end)<2&&followRoad(goal.path,pos,graph.free,goal.cursor,radius);
    if(!route){
      goal.path=plan(pos,goal,dest);
      goal.end={x:dest.x,z:dest.z};
      goal.cursor=1;
      route=followRoad(goal.path,pos,graph.free,1,radius);
      if(!route){
        goal.missing={x:pos.x,z:pos.z};latest=null;
        info(label,"道が見つかりません。「直線」で方角を確認できます。",false);
        if(!force)host.notice("道に戻ると案内を再開します。地図で「直線」にも変えられます。");
        return;
      }
    }
    goal.missing=null;
    if(route.arrived)return arrived();
    goal.cursor=route.cursor;
    const {distance,focus,remaining,turn}=route;
    const bend=turn?t(turn.side==="右"?"{distance}m先を右へ":"{distance}m先を左へ",
      {distance:Math.max(1,Math.round(turn.metres))}):"";
    info(label,t("あと {distance}m",{distance:Math.round(distance)})+(bend?" ・ "+bend:""),false);
    return latest={label:bend||label,focus,distance,remaining,line:remaining.map(p=>[p.x,p.z])};
  }
  ribbon.addEventListener("click",e=>{
    const b=e.target.closest("button");
    if(!b||!active)return;
    e.stopPropagation();
    if(b.dataset.nav==="stop"){
      stop();host.notice("道案内を終えました");
    }else if(b.dataset.nav==="pause"&&!active.paused){
      active.paused=true;latest=null;
      info(active.label,"道案内を休んでいます",true);
    }else{
      if(b.dataset.style)mode=b.dataset.style;
      active.path=null;
      active.paused=false;
      host.update();
    }
    host.refresh();
  });
  return {show,setGoal,stop,get current(){return latest;},get style(){return mode;}};
}
