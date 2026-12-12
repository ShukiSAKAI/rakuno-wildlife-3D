import * as THREE from "three";
import { AREA, TIMES, makeField, roundClock, direction, playerNames } from "./tag-rules.js";
import { POINTS, SPECIAL_AT, canPick } from "./tag-match.js";
import { makeRound } from "./tag-round.js";
import { createTagMotion } from "./tag-motion.js";
import { createTagInput } from "./tag-input.js";
import { createTagUI } from "./tag-ui.js";
import { createTagWorld } from "./tag-world.js";
import { createPractice } from "./tag-practice.js";
import { connectRoom } from "./tag-session.js";
import { getSfxOutput } from "./sounds.js";
import { createTagSounds } from "./tag-sounds.js";
import { reviewFinds } from "./tag-review.js";
import { attachRecords, faceFirstCard, guideHunt, huntNotice, selectionFor } from "./race.js";

const seconds = () => performance.now() / 1000;

// 部屋の外では相手や試合用の札を描かない。入力、時計、成長は一試合ごとに捨てる。
export function createTag(ctx) {
  const { player, eye, stick } = ctx;
  const sound = createTagSounds(getSfxOutput);
  let screen = "", room, game, lobbyTimer, privateRoom;
  let huntRules, huntMenu=false, loading;
  const { clear, hold, moveKey, mouse, readInput, afterMotion } = createTagInput(stick, ctx.touch);
  function say(text,life = 1.6) {
    game.notice = text;
    game.until = seconds()+life;
  }
  function action(key) {
    if (!game || game.phase === "prep" || !game.run.use(key,seconds())) return;
    say(key === "hide" ? "隠密中　近くでは見つかります" :
      game.hunt ? "加点できる札を探しています" : "周囲の気配を探しています");
    sound.play(key);
  }
  function key(event) {
    if (event.code === "Escape") {
      if (event.type === "keydown" && !event.repeat && !ui.goBack()) leave();
      return;
    }
    if (!game) return;
    const down = event.type === "keydown", code = event.code;
    if (down && !event.repeat && (code==="KeyQ" || code==="KeyR")) action(code==="KeyQ" ? "hide" : "sense");
    moveKey(event);
  }
  const ui = createTagUI({touch:ctx.touch,canvas:ctx.canvas,turn:ctx.turn,join,leave,back:()=>menu(),hold,action,
    groupName:ctx.groupName,observationLink:ctx.observationLink});
  const head = new THREE.Vector3();
  function placeMeter(camera, feet) {
    // 描画したカメラに合わせて頭上の一点を投影する。残量の更新とは分けて毎フレーム追う。
    head.set(feet.x,feet.y+2.02,feet.z).project(camera);
    ui.placeMeter(head);
  }
  function stop() {
    loading=null;
    sound.stop();
    clearInterval(lobbyTimer);
    room?.close(); room=null;
    clear();
    if (!game) return;
    game.motion.dispose();
    for (const p of game.others.values()) p.bot?.dispose();
    game.world.dispose();
    game=null;
    ctx.restore();
  }
  function menu(error="") {
    stop();
    screen="menu"; ctx.panel();
    ui.menu(error,undefined,huntMenu);
  }
  function leave() {
    if (!screen) return;
    stop();
    screen="";
    ui.close();
    ctx.close();
  }
  async function join(mode,pass,{rule,count,want}) {
    if (screen!=="menu" || loading || (rule==="hunt")!==huntMenu) return;
    // 入室のタップで音を準備し、通信待ちのあとも同じ音量で鳴らす。
    sound.ready();
    // 学内全域の札データは争奪戦に参加するときだけ読む。
    if (huntMenu && !huntRules) {
      const request=loading=import("./hunt-match.js");
      try { huntRules=await request; }
      catch {
        if (loading===request) menu("札を読み込めませんでした。ページを再読み込みしてください。");
        return;
      }
      if (loading!==request) return;
      loading=null;
    }
    if (mode==="solo") {
      const players=[{id:"me",name:ctx.myName()},{id:"bot",name:huntMenu?"ハヤト":"カケル"}];
      if (rule==="grow") players.push({id:"bot2",name:"コハル"},{id:"bot3",name:"ハヤテ"});
      const times=huntMenu ? huntRules.HUNT_TIMES : TIMES;
      start({...times,rule,players,onis:huntMenu?[]:[want?"me":"bot"],self:"me",seed:Math.floor(Math.random()*2147483646)+1},true);
      return;
    }
    screen="lobby"; privateRoom=mode==="private";
    ui.lobby({names:[],privateRoom,wait:null,rule,count});
    try {
      room=connectRoom({relay:ctx.relay,pass:privateRoom?pass:"",name:ctx.myName(),rule,count,want,onMessage,fail:menu});
    } catch { menu("部屋に接続できません。ひとりで練習することもできます。"); }
  }
  function onMessage(m) {
    if (screen==="lobby") {
      clearInterval(lobbyTimer);
      if (m.t==="start" && (m.rule==="hunt")!==huntMenu) return menu("部屋のルールを確認してください。");
      if (m.t==="start") return start(m,false);
      if (m.t!=="lobby") return;
      const names=playerNames(m.players).map(p=>p.id===m.self?p.name+"（自分）":p.name);
      const deadline=seconds()+m.wait/1000;
      const redraw=()=>ui.lobby({...m,names,privateRoom,host:m.players[0].id===m.self,
        wants:m.players.map(p=>p.want),wait:m.wait===null?null:deadline-seconds()});
      redraw();
      if (m.wait!==null) lobbyTimer=setInterval(redraw,500);
      return;
    }
    if (!game) return;
    const other=game.others.get(m.id);
    if (m.t==="move" && other) {
      other.target=m; other.hidden=!!m.h; other.time=seconds();
    } else if (m.t==="tag") {
      game.round.change(m);
      game.nextHud=0;
    } else if (m.t==="left" && other) {
      game.world.remove(m.id);
      game.others.delete(m.id);
      game.round.members.splice(game.round.members.indexOf(other),1);
    } else if (m.t==="pick" && game.cards[m.pick]) {
      const card=game.cards[m.pick];
      if (game.hunt && other) award(game,other,card);
      else if (m.id===game.me.id) award(game,game.me,card);
      else if (card.special) {
        game.claimed=true;
        say((other?.name || "ほかの人")+"が特別な札を獲得！");
      }
    } else if (m.t==="end") finish(m.rows,m.reason);
  }
  function start(m,solo) {
    const hunt = m.rule==="hunt" ? huntRules.makeHunt(m.seed) : null;
    if (hunt) attachRecords(hunt.cards,ctx.records,ctx.avoid());
    const {spawns,cards,complete}=hunt || makeField({...ctx,seed:m.seed,avoid:ctx.avoid()});
    if ((hunt ? [0,1,2].some(i=>!cards.some(c=>c.index===i && c.active && !c.unavailable)) : !complete) || spawns.length<m.players.length)
      return menu("試合用の観察記録が足りません。ページを再読み込みしてください。");
    const round=makeRound(playerNames(m.players),m.onis,m.rule);
    const me=round.members.find(p=>p.id===m.self);
    const others=new Map();
    const area=hunt ? huntRules.HUNT_AREA : AREA;
    const bot=solo && createPractice(ctx,hunt ? cards : cards.slice(0,-1),m.seed,area);
    round.members.forEach((p,i)=>{
      if (hunt) p.score=huntRules.newHuntScore();
      Object.assign(p,spawns[i],{speed:0,dist:0});
      if (p===me) return;
      if (solo) p.bot=bot(p,p.run);
      others.set(p.id,p);
    });
    if (hunt) faceFirstCard(cards,me,ctx);
    ctx.enter(me);
    const motion=createTagMotion({...ctx,THREE,center:area,radius:area.radius});
    const world=createTagWorld({...ctx,cards,hunt:!!hunt});
    game={me,others,cards,world,motion,run:me.run,round,solo,rule:m.rule,hunt,
      times:m,from:performance.now(),phase:"prep",lastSend:0,nextHud:0,
      prevWeb:false,until:0,roleUntil:0,announcedIt:null,claimed:false};
    screen="play"; clear(); ui.play();
  }
  function finish(rows,reason) {
    const {me,run,round,cards,rule,hunt}=game;
    const data=rows.map(row=>({...row,me:row.id===me.id,name:round.members.find(p=>p.id===row.id)?.name || "参加者"}));
    stop(); screen="result"; ctx.panel();
    const finds=reviewFinds(cards,run.taken,ctx.records);
    if (hunt) for (const f of finds) f.lineage=cards.find(c=>c.id===f.record.id).lineage;
    ui.result({rule,rows:data,reason,stats:run.summary(),finds,
      ...(hunt ? selectionFor(ctx,finds,reason) : {})});
    sound.play(reason === "alone" || reason === "disband" ? "alone" : "finish");
  }
  function award(g,p,card) {
    const gain=g.hunt && huntRules.takeHunt(g.hunt,p.score,card.slot);
    if (g.hunt && !gain) return;
    const bonus=p.run.collect(card.record,card.special);
    if (!bonus) return;
    if (card.special) g.claimed=true;
    if (p===g.me) {
      if (gain) say(huntNotice(card,gain,bonus),gain.complete ? 2 : 1.35);
      else say((card.masked ? "記録" : card.record.name)+"　"+bonus+(card.special?" 大幅アップ！":"アップ"),card.special?2.6:1.6);
      sound.play(card.special || gain?.complete ? "special" : "collect");
    } else if (card.special) say(p.name+"が特別な札を獲得！");
    g.nextHud=0;
  }
  function practice(g,dt,now,at,special,over) {
    const {members}=g.round;
    if (over) {
      const rows=g.hunt ? huntRules.rankHunt(members.map(({id,score})=>({id,...score})),"time")
        : g.round.standings(at,"time");
      return finish(rows,"time");
    }
    const gather=g.phase==="gather";
    const runners=members.filter(p=>!p.it), hunters=members.filter(p=>p.it);
    for (const p of g.others.values()) p.bot.step(dt,now,{runners,hunters,gather,special});
    if (g.hunt) {
      for (const c of g.cards) {
        if (!c.active || c.unavailable) continue;
        let first, best=Infinity;
        for (const p of members) if (canPick(c,p,p.run.stats.insight)) {
          const distance = Math.hypot(c.x-p.x,c.z-p.z);
          if (distance<best) { first=p; best=distance; }
        }
        if (first) award(g,first,c);
      }
      return;
    }
    // 普通の札は一人ずつ拾える。特別な札に同時に届いたら、近い人を優先する。
    let first, distance=Infinity;
    for (const p of members) {
      for (const card of g.cards) {
        if (card.special || p.run.taken.has(card.record.id) || !canPick(card,p,p.run.stats.insight)) continue;
        award(g,p,card);
      }
      if (special && canPick(special,p,p.run.stats.insight)) {
        const d=Math.hypot(p.x-special.x,p.z-special.z);
        if (d<distance) { first=p; distance=d; }
      }
    }
    if (first) award(g,first,special);
    if (!gather && g.round.practiceTags(at)) finish(g.round.standings(at,"caught"),"caught");
  }
  function transmit(g,now,ready,special) {
    // 札の上を速く通過しても拾えるよう、接近した瞬間の位置と札番号を一緒に送る。
    const {x,y,z,yaw,h}=g.me;
    const near=c=>(g.hunt ? c.active && !c.unavailable : !g.run.taken.has(c.record.id)) &&
      !(c.pending>now) && canPick(c,g.me,g.run.stats.insight);
    const card=!ready && ((special && near(special)) ? special : g.cards.find(c=>!c.special && near(c)));
    if (now-g.lastSend < (card ? .052 : .124)) return;
    if (room.move({x,y,z,yaw,h,pick:card ? card.slot : undefined})) {
      g.lastSend=now;
      if (card) card.pending=now+.45;
    }
  }
  function nearby(g,me,dt,now,yaw,at) {
    const sense=g.run.timers.sense>now, skill=g.run.stats.sense, chase=g.phase==="chase";
    let radar="", best=sense ? 115*skill : 26*skill;
    for (const p of g.others.values()) {
      const dest=p.target;
      if (dest) {
        const d = Math.hypot(dest.x-p.x,dest.z-p.z);
        const a = d>20 ? 1 : 1-Math.exp(-dt*15);
        p.speed=Math.min(45,d*a/Math.max(.001,dt));
        p.vy=(dest.y-p.y)*a/Math.max(.001,dt);
        for (const k of ["x","y","z"]) p[k]+=(dest[k]-p[k])*a;
        p.yaw=dest.yaw;
      }
      const x=p.x-me.x,z=p.z-me.z;
      p.dist=Math.hypot(x,z);
      const hidden=p.hidden && p.dist>(sense?18*skill:4);
      const oni=chase && p.it;
      g.world.place(p,oni,hidden,dt);
      if (hidden || p.dist>best || (chase ? me.it===p.it : !sense)) continue;
      best=p.dist;
      radar=(oni?"鬼":"相手")+"　"+direction(x,z,yaw)+" "+Math.round(best)+"m";
    }
    if (g.hunt) return guideHunt(g.cards,me,sense);
    if (at<me.shield) return "タッチ再開まで "+Math.ceil((me.shield-at)/1000)+"秒";
    if (Math.hypot(player.x-AREA.x,player.z-AREA.z)>AREA.radius-6) return "外周です　中央へ戻ろう";
    return radar || (sense?"近くに気配なし":"");
  }
  function step(dt,yaw,pitch) {
    const g=game;
    if (!g) return;
    const elapsed=performance.now()-g.from, now=seconds();
    const clock=roundClock(elapsed,g.times);
    if (!g.solo && elapsed>g.times.prep+g.times.gather+g.times.chase+8000) return menu("結果を受け取れませんでした。");
    if (clock.phase==="prep" && clock.seconds!==g.tick) {
      g.tick=clock.seconds;
      sound.play("tick");
    }
    if (clock.phase!==g.phase) {
      g.phase=clock.phase;
      if (g.phase==="gather") sound.play("gather");
    }
    const input=readInput(yaw,pitch), ready=g.phase==="prep" || clock.over;
    const state=g.motion.step(ready?0:dt,ready?{yaw,pitch}:input,g.run.stats);
    afterMotion(state);
    if (!clock.over) sound.motion(state);
    if (input.web && (!g.prevWeb || input.webTap) && !state.hooked && !ready)
      say(state.energy < 10 || state.exhausted ? "持久力の回復を待とう" : "建物の方を向いて糸を掛けよう");
    if (input.webTap || g.wasHooked !== state.hooked) g.nextHud=0;
    g.wasHooked=state.hooked;
    g.prevWeb=!!input.web;
    const me=g.me;
    Object.assign(me,{x:player.x,y:player.y-eye,z:player.z,yaw,h:g.run.timers.hide>now?1:0});
    const at=Math.max(0,Math.min(g.times.chase,elapsed-g.times.prep-g.times.gather));
    const special=!g.hunt && elapsed>=SPECIAL_AT && !g.claimed && !clock.over ? g.cards.at(-1) : null;
    if (special && !g.appeared) {
      g.appeared=true;
      g.nextHud=0;
      sound.play("special");
    }
    if (g.solo) {
      if (g.phase!=="prep") practice(g,dt,now,at,special,clock.over);
      if (!game) return;
    } else transmit(g,now,ready,special);
    if (me.catches && me.catches!==g.announcedCatches) {
      g.announcedCatches=me.catches;
      say("タッチ成功！　+"+POINTS.catch+"点");
      if (g.rule==="grow") sound.play("collect");
    }
    const onis=g.round.members.filter(p=>p.it);
    const oniId=onis.map(p=>p.id).join(",");
    // 自分の役が替わったときだけ専用の合図。別の組の交代は名札で知らせる。
    if (g.phase==="chase" && !clock.over && g.announcedIt!==oniId) {
      g.announcedIt=oniId;
      g.roleUntil=now+2.2;
      g.nextHud=0;
      if (g.wasIt!==me.it) sound.play(me.it ? "it" : "escape");
      g.wasIt=me.it;
    }
    const prize=special && !g.claimed;
    g.world.showCards(me,g.run,now,prize);
    const radar=nearby(g,me,dt,now,yaw,at);
    if (now>=g.nextHud) {
      const tm=g.run.timers;
      const dx=prize ? special.x-me.x : 0, dz=prize ? special.z-me.z : 0;
      const distance=Math.round(Math.hypot(dx,dz));
      const hint=prize && distance<4 && Math.abs(special.y-me.y)>4.5
        ? (special.y>me.y ? "真上" : "真下") : direction(dx,dz,yaw);
      const row=me.score || g.round.row(me,at);
      ui.update({...state,...clock,it:me.it,rule:g.rule,oniNames:onis.map(p=>p.name),
        hunt:g.hunt && {topics:g.hunt.topics,score:me.score},
        remaining:g.round.members.length-onis.length,
        points:row.points - (me.initial && g.phase!=="chase" ? POINTS.initial : 0),
        special:prize ? hint+" "+distance+"m" : "",
        oniId,roleLeft:Math.max(0,g.roleUntil-now),
        count:g.run.taken.size,hideLeft:tm.hide-now,senseLeft:tm.sense-now,
        hideCooldown:tm.hideReady-now,senseCooldown:tm.senseReady-now,radar,
        notice:now<g.until?g.notice:""});
      g.nextHud=now+.085;
    }
    return state;
  }
  window.addEventListener("blur",clear);
  document.addEventListener("visibilitychange",()=>{if(document.hidden) clear();});
  window.addEventListener("pagehide",()=>{if(screen) leave();});
  return {open(mode) { huntMenu=mode==="hunt"; menu(); }, leave, key, mouse, step, placeMeter,
    get busy(){return !!screen;}, get playing(){return !!game;}};
}
