import * as THREE from "three";
import { AREA, TIMES, makeField, newRun, roundClock, touching, direction, playerNames } from "./tag-rules.js";
import { createTagMotion } from "./tag-motion.js";
import { createTagUI } from "./tag-ui.js";
import { createTagWorld } from "./tag-world.js";
import { practiceRunner } from "./tag-practice.js";
import { connectRoom } from "./tag-session.js";
import { playPing, playBell } from "./sounds.js";

const KEY = { ShiftLeft:"boost", ShiftRight:"boost", Space:"jump", KeyF:"web", KeyC:"dive" };
const MOVES = ["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowLeft","ArrowDown","ArrowRight"];
const seconds = () => performance.now() / 1000;

// 部屋の外では相手や試合用の札を描かない。入力、時計、成長は一試合ごとに捨てる。
export function createTag(ctx) {
  const { player, eye, stick } = ctx;
  let screen = "", room, game, lobbyTimer, privateRoom;
  const pressed = new Set(), taps = new Set();
  function clear() { pressed.clear(); taps.clear(); }
  function hold(key,down) {
    if (down) { pressed.add(key); taps.add(key); }
    else pressed.delete(key);
  }
  function say(text,life = 1.6) {
    game.notice = text;
    game.until = seconds()+life;
  }
  function action(key) {
    if (!game || game.phase === "prep" || !game.run.use(key,seconds())) return;
    say(key === "hide" ? "隠密中　近くでは見つかります" : "周囲の気配を探しています");
    playPing(.45);
  }
  function key(event) {
    if (event.code === "Escape") {
      if (event.type === "keydown" && !event.repeat) leave();
      return;
    }
    if (!game) return;
    const down = event.type === "keydown", code = event.code;
    if (down && event.repeat) return;
    if (down && (code==="KeyQ" || code==="KeyR")) action(code==="KeyQ" ? "hide" : "sense");
    if (KEY[code] || MOVES.includes(code)) {
      event.preventDefault();
      hold(KEY[code] || code,down);
    }
  }
  function readInput(yaw,pitch) {
    const is = k => pressed.has(k) || taps.has(k);
    let x = Number(is("KeyD") || is("ArrowRight")) - Number(is("KeyA") || is("ArrowLeft"));
    let z = Number(is("KeyS") || is("ArrowDown")) - Number(is("KeyW") || is("ArrowUp"));
    if (Math.hypot(stick.x,stick.y)>.15) { x=stick.x; z=stick.y; }
    const len=Math.max(1,Math.hypot(x,z)), s=Math.sin(yaw), c=Math.cos(yaw);
    const input={x:(x*c+z*s)/len,z:(z*c-x*s)/len,yaw,pitch,boost:is("boost"),
      jump:is("jump"),glide:pressed.has("jump"),web:is("web"),dive:is("dive")};
    taps.clear();
    return input;
  }
  const ui = createTagUI({touch:ctx.touch,join,leave,back:()=>menu(),hold,action});
  function stop() {
    clearInterval(lobbyTimer);
    room?.close(); room=null;
    clear();
    if (!game) return;
    game.motion.dispose(); game.bot?.dispose(); game.world.dispose();
    game=null;
    ctx.restore();
  }
  function menu(error="") {
    stop();
    screen="menu"; ctx.panel();
    ui.menu(error);
  }
  function leave() {
    if (!screen) return;
    stop();
    screen="";
    ui.close();
    ctx.close();
  }
  function join(mode,pass="") {
    if (screen!=="menu") return;
    if (mode==="solo") {
      start({...TIMES,players:[{id:"me",name:ctx.myName()},{id:"bot",name:"カケル"}],
        it:"bot",self:"me",seed:Math.floor(Math.random()*2147483646)+1},true);
      return;
    }
    screen="lobby"; privateRoom=mode==="private";
    ui.lobby({names:[],privateRoom,wait:null});
    try {
      room=connectRoom({relay:ctx.relay,pass:privateRoom?pass:"",name:ctx.myName(),onMessage,fail:menu});
    } catch { menu("部屋に接続できません。ひとりで練習することもできます。"); }
  }
  function onMessage(m) {
    if (screen==="lobby") {
      clearInterval(lobbyTimer);
      if (m.t==="start") return start(m,false);
      if (m.t!=="lobby") return;
      const names=playerNames(m.players).map(p=>p.id===m.self?p.name+"（自分）":p.name);
      const deadline=seconds()+m.wait/1000;
      const redraw=()=>ui.lobby({names,privateRoom,wait:m.wait===null?null:deadline-seconds()});
      redraw();
      if (m.wait!==null) lobbyTimer=setInterval(redraw,500);
      return;
    }
    if (!game) return;
    const other=game.others.get(m.id);
    if (m.t==="move" && other) {
      other.target=m; other.hidden=!!m.h; other.time=seconds();
    } else if (m.t==="tag") changeIt(m.it,m.shield);
    else if (m.t==="left") { game.world.remove(m.id); game.others.delete(m.id); }
    else if (m.t==="end") finish(m.rows,m.reason);
  }
  function start(m,solo) {
    const {spawns,cards}=makeField({...ctx,seed:m.seed,avoid:ctx.avoid()});
    if (!cards.length || spawns.length<m.players.length) return menu("記録やスタート地点が足りません。生き物の表示設定を確認してください。");
    const players=playerNames(m.players);
    const selfIndex=players.findIndex(p=>p.id===m.self);
    const others = new Map();
    players.forEach((p,i)=>{
      if (p.id!==m.self) others.set(p.id,{...p,...spawns[i],speed:0,dist:0,n:0});
    });
    ctx.enter(spawns[selfIndex]);
    const motion=createTagMotion({...ctx,THREE,center:AREA,radius:AREA.radius});
    const world=createTagWorld({...ctx,cards});
    game={self:m.self,it:m.it,players,others,cards,world,motion,run:newRun(),
      bot:solo?practiceRunner(ctx,others.get("bot"),cards,m.seed):null,
      times:m,from:performance.now(),phase:"prep",shield:0,lastSend:0,nextHud:0,
      prevWeb:false,until:0,myTime:0,prevTime:0};
    screen="play"; clear(); ui.play();
    playBell();
  }
  function changeIt(id,ms) {
    game.it=id;
    game.shield=seconds()+ms/1000;
    say(id===game.self?"鬼になった！　相手を追おう":"鬼が交代！　今のうちに離れよう",2);
    playBell();
  }
  function finish(rows,reason) {
    const {self,run,players}=game;
    const data=rows.map(row=>({...row,me:row.id===self,name:players.find(p=>p.id===row.id)?.name || "参加者"}));
    stop(); screen="result"; ctx.panel();
    ui.result({rows:data,reason,stats:run.summary()});
    playBell();
  }
  function practice(g,dt,now,elapsed,me) {
    const bot=g.others.get("bot");
    const chase=g.phase==="chase", hunting=g.it==="bot";
    const hidden=me.h && Math.hypot(bot.x-me.x,bot.z-me.z)>4;
    g.bot.step(dt,now,me,hunting,hidden,!chase);
    if (!chase) return;
    const t=Math.min(TIMES.chase,elapsed-TIMES.prep-TIMES.gather);
    if (hunting) g.myTime+=t-g.prevTime;
    g.prevTime=t;
    if (now>=g.shield && touching(bot,me)) changeIt(hunting?g.self:"bot",3000);
    if (t>=TIMES.chase) {
      finish([{id:g.self,ms:g.myTime,n:g.run.taken.size},{id:"bot",ms:t-g.myTime,n:bot.n}]
        .sort((a,b)=>b.ms-a.ms||b.n-a.n),"time");
    }
  }
  function collect(g,me) {
    for (const card of g.cards) {
      if (g.run.taken.has(card.record.id) || Math.abs(me.y-card.y)>4.5 ||
          Math.hypot(me.x-card.x,me.z-card.z)>3.8*g.run.stats.insight) continue;
      const bonus=g.run.collect(card.record);
      if (!bonus) continue;
      say((card.masked ? "記録" : card.record.name)+"　"+bonus+"アップ");
      playPing(.8);
    }
  }
  function nearby(g,me,dt,now,yaw) {
    const sense=g.run.timers.sense>now, skill=g.run.stats.sense, chasing=g.phase==="chase" && g.it===g.self;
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
      const oni=g.phase==="chase" && p.id===g.it;
      g.world.place(p,oni,hidden,dt);
      if (hidden || p.dist>best || (!chasing && !oni && !sense)) continue;
      best=p.dist;
      radar=(oni?"鬼":"相手")+"　"+direction(x,z,yaw)+" "+Math.round(best)+"m";
    }
    if (now<g.shield) return "タッチ再開まで "+Math.ceil(g.shield-now)+"秒";
    if (Math.hypot(player.x-AREA.x,player.z-AREA.z)>AREA.radius-6) return "外周です　中央へ戻ろう";
    return radar || (sense?"近くに気配なし":"");
  }
  function step(dt,yaw,pitch) {
    const g=game;
    if (!g) return;
    const elapsed=performance.now()-g.from, now=seconds();
    const clock=roundClock(elapsed,g.times);
    if (!g.bot && elapsed>g.times.prep+g.times.gather+g.times.chase+8000) return menu("結果を受け取れませんでした。");
    if (clock.phase!==g.phase) {
      g.phase=clock.phase;
      if (g.phase==="chase") playBell();
    }
    const input=readInput(yaw,pitch), ready=g.phase==="prep" || clock.over;
    const state=g.motion.step(ready?0:dt,ready?{yaw,pitch}:input,g.run.stats);
    if (input.web && !g.prevWeb && !state.hooked && !ready)
      say(state.energy < 10 || state.exhausted ? "持久力の回復を待とう" : "建物の方を向いて糸を掛けよう");
    g.prevWeb=!!input.web;
    const me={x:player.x,y:player.y-eye,z:player.z,yaw,h:g.run.timers.hide>now?1:0};
    if (!ready) collect(g,me);
    if (g.bot) {
      if (g.phase!=="prep") practice(g,dt,now,elapsed,me);
      if (!game) return;
    } else if (now-g.lastSend>=.124) {
      room.move({...me,n:g.run.taken.size});
      g.lastSend=now;
    }
    g.world.showCards(me,g.run,now);
    const radar=nearby(g,me,dt,now,yaw);
    if (now>=g.nextHud) {
      const tm=g.run.timers;
      ui.update({...state,...clock,it:g.it===g.self,oni:g.others.get(g.it)?.name,
        count:g.run.taken.size,hideLeft:tm.hide-now,senseLeft:tm.sense-now,
        hideCooldown:tm.hideReady-now,senseCooldown:tm.senseReady-now,radar,
        notice:now<g.until?g.notice:""});
      g.nextHud=now+.085;
    }
    return state;
  }
  window.addEventListener("blur",clear);
  window.addEventListener("pagehide",()=>{if(screen) leave();});
  return {open:()=>menu(), leave, key, step, get busy(){return !!screen;}, get playing(){return !!game;}};
}
