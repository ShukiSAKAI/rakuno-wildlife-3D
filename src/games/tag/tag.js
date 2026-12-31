import { checkpoints, standings } from "./tag-standings.js";
import { freeFlight } from "./tag-flight.js";
import {reportFor} from "./tag-report.js";
import {courseRun,optionsFor,clearStartYaw,courseGuide} from "./tag-courses.js";
import * as THREE from "three";
import { makeField, roundClock, direction, boundaryHint, playerNames, canSpot, radarRange } from "./tag-rules.js";
import { getArea } from "./tag-areas.js";
import { createTagMap } from "./tag-map.js";
import { POINTS, netScale, swoopMark, drawStarts, matchTimes, specialAt, nearbyCards, canPick, canPursue, hunterSkills, pursuitAvailable, pickCount } from "./tag-match.js";
import { botRoster, protectZone, GRACE_SECONDS } from "./tag-npc.js";
import { PRIZE, RALLY, SET_REWARD, activePrizes, nearestPrize, rallyReward, splitPrize, markTarget, planPrizes, prizeNow, drawReward } from "./tag-prize.js";
import { guideTargets } from "./tag-guides.js";
import { createScenes } from "./tag-scenes.js";
import { makeRound } from "./tag-round.js";
import { createTagMotion } from "./tag-motion.js";
import { createTagInput } from "./tag-input.js";
import { createTagUI } from "./tag-ui.js";
import { createTagWorld, cardSymbol } from "./tag-world.js";
import { createPractice } from "./tag-practice.js";
import { connectRoom } from "./tag-session.js";
import { getSfxOutput } from "../../audio/sounds.js";
import { createTagSounds } from "./tag-sounds.js";
import {keepStamp,makeStamp} from "./match-stamps.js";
import {recordRound,recordView,archive} from "../../community/replay.js";
import { reviewFinds } from "./tag-review.js";
import { askConfirm } from "../../ui/confirm.js";
import { confirmCopy } from "../../ui/confirm-copy.js";
import { attachRecords, faceFirstCard, guideHunt, huntNotice, selectionFor } from "../race.js";
import {matchAlbum} from "./tag-album.js";

const seconds = () => performance.now() / 1000;

// 部屋の外では相手や試合用の札を描かない。入力、時計、成長は一試合ごとに捨てる。
export function createTag(ctx) {
  const { player, eye, stick } = ctx;
  const sound = createTagSounds(getSfxOutput);
  let screen = "", room, game, lobbyTimer, endTimer, privateRoom, eagle, exitAsk = null;
  let origin, huntRules, huntMenu=false, loading, inHall=false;
  const { clear, hold, moveKey, mouse, aimWeb, readInput, afterMotion } = createTagInput(stick, ctx.touch);
  function say(text,life = 1.6) {
    game.findColor = null;
    game.findName = "";
    game.notice = text;
    game.until = seconds()+life;
  }
  function action(key) {
    if (screen !== "play" || game.phase === "prep" || !game.run.use(key,seconds())) return;
    if(game.trial&&key==="sense")game.trial.sensed=true;
    say(key === "hide" ? "隠密中　近くでは見つかります" :
      game.hunt ? "白い矢印は相手、金の輪は加点札" : "白い矢印で相手を察知");
    game.nextHud=0;
    sound.play(key);
  }
  function key(event) {
    if (screen==="ending") return;
    if(screen==="play" && ui.talkKey(event))return;
    if (event.code === "Escape") {
      if(game?.trial && event.type==="keydown" && !event.repeat)return quit();
      if (event.type === "keydown" && !event.repeat && !ui.goBack()) quit();
      return;
    }
    if (!game) return;
    const down = event.type === "keydown", code = event.code;
    if (down && !event.repeat && (code==="KeyQ" || code==="KeyR")) action(code==="KeyQ" ? "hide" : "sense");
    moveKey(event);
  }
  function tapScene(x,y) {
    if (screen!=="play" || game.phase==="prep" || game.me.f) return;
    const rect = ctx.canvas.getBoundingClientRect();
    const cast = new THREE.Raycaster();
    cast.setFromCamera({ x:2*(x-rect.left)/rect.width-1, y:1-2*(y-rect.top)/rect.height },ctx.camera);
    aimWeb(cast.ray);
  }
  const entry = mode => ctx.entry?.(mode || (huntMenu ? "hunt" : "tag")) ?? {access:"full"};
  function openHall(rule,want,bird,invited) {
    const prior=origin, hunt=huntMenu;
    const restore=screen==="menu" && ui.keepDesk();
    leave();
    ctx.hall(rule,want,bird,invited,restore ? () => {
      restore(); origin=prior; huntMenu=hunt; menu();
    } : null);
  }
  const ui = createTagUI({records:ctx.records,avoid:ctx.avoid,playTape:id=>{
    leave();ctx.roomTalk.playSaved(id);
  },renderer:ctx.renderer,entry,openCourses,listCourses, clear, switchMode:mode=>{huntMenu=mode==="hunt";menu();},
    previousScreen:()=>{const dest=origin;leave();dest?.();}, talk:ctx.roomTalk, onTyping:ctx.onTyping, hall:ctx.hall && openHall,touch:ctx.touch,canvas:ctx.canvas,turn:ctx.turn,tapScene,join,leave,quit,back:()=>menu(),hold,action,
    terrain:ctx.terrain, depart:()=>room?.start(),
    groupName:ctx.groupName,observationLink:ctx.observationLink,huntVisit:ctx.huntVisit,openPhotoZoom:ctx.openPhotoZoom});
  const scenes = createScenes(ui.hud, ctx.touch);
  const drawMap=createTagMap(ui.map,ctx.terrain,ctx.mapColors);
  const head = new THREE.Vector3();
  function placeMeter(camera, feet) {
    // 描画したカメラに合わせて頭上の一点を投影する。残量の更新とは分けて毎フレーム追う。
    head.set(feet.x,feet.y+2.02,feet.z).project(camera);
    ui.placeMeter(head);
  }
  function stop() {
    exitAsk?.abort();exitAsk=null;
    loading=null;
    ui.endTalk();
    clearTimeout(endTimer);
    scenes.clear();
    sound.stop();
    clearInterval(lobbyTimer);
    room?.close(); room=null;
    clear();
    if (!game) return;
    if(game.training) ctx.trainingChanged(false);
    game.motion.dispose();
    for (const p of game.others.values()) p.controller?.dispose();
    game.world.dispose();
    game=null;
    ctx.restore();
  }
  function menu(error="",focus) {
    stop();
    screen="menu"; ctx.panel();
    ui.menu(error,focus,huntMenu);
  }
  let desk;
  function openCourses(area,bird,shared=false,heat=null){
    desk={area,bird,shared,hunt:huntMenu,heat};
    listCourses();
  }
  function listCourses(){
    if(desk.shared)ctx.roomTalk.cancelDrill();
    const {area,bird,shared,hunt,heat}=desk;desk.heat=null;
    stop();screen="menu";ctx.panel();huntMenu=hunt;
    ui.courseList(area,shared,course=>{
      huntMenu=course.id==="hunt";
      join("solo","",optionsFor(course,area.id,bird,shared));
    },()=>{
      desk=null;
      if(shared){ctx.roomTalk.watchHeat(null);leave();ctx.hall();}else menu("","[data-courses]");
    },heat);
  }
  function endCourse(g,result,ms){
    const {course}=g.trial;
    ms=Math.max(1,Math.round(ms));
    if(g.training&&result.done)ctx.roomTalk.finishDrill(course,ms);
    stop();screen="menu";ctx.panel();
    if(!result.done&&course.practical&&course.id==="escape")result.escape={cards:g.run.taken.size};
    ui.courseResult(course,g.area,ms,result,next=>join("solo","",optionsFor({...next,team:false},g.area.id,desk.bird,desk.shared)),listCourses,g.training);
  }
  // 試合の途中で抜けると得点が残らず、待合室を出ると席がなくなるので、確認の窓で選んでもらう。
  // 練習は待機室に戻るだけ、結果やメニューは閉じるだけなのでそのまま。抜けたら true を返す
  function quit() {
    if(exitAsk)return Promise.resolve(false);
    const kind=game?.trial && screen==="play" ? "stopTrial" : screen==="play" && !game?.training ? "leaveMatch" : screen==="lobby" ? "leaveRoom" : null;
    if(!kind){leave();return Promise.resolve(true);}
    const at=screen;
    clear();
    const question=exitAsk=new AbortController();
    return askConfirm({...confirmCopy(kind),signal:exitAsk.signal}).then(yes=>{
      if(exitAsk!==question)return false;
      exitAsk=null;
      if(!yes || screen!==at)return false;
      if(kind==="stopTrial"){listCourses();return true;}
      leave();return true;
    });
  }
  function leave() {
    if(desk?.shared){ctx.roomTalk.cancelDrill();ctx.roomTalk.watchHeat(null);}
    desk=null;
    // 終了の合図中にマウスの固定が外れても、完走した人の記録を捨てない。
    if (!screen || screen==="ending") return;
    const training=game?.training;
    const exitEvent = screen === "result" && entry().access === "event";
    stop();
    screen="";origin=null;
    ui.close();
    if (exitEvent) ctx.finishEvent();
    else ctx.close();
    if(training)ctx.hall();
  }
  async function join(mode,pass,{rule,count,want,areaId,duration,bird,fill,level,ticket,v,candidates,ban,training=false,course}) {
    if (screen!=="menu" || loading || !getArea(areaId) || (rule==="hunt")!==huntMenu) return;
    const {access} = entry();
    inHall=!!ticket;
    if (access === "locked") return menu();
    // 入室のタップで音を準備し、通信待ちのあとも同じ音量で鳴らす。
    sound.ready();
    // 学内全域の札データは争奪戦に参加するときだけ読む。
    if (huntMenu && !huntRules) {
      const request=loading=import("../hunt/hunt-match.js");
      try { huntRules=await request; }
      catch {
        if (loading===request) menu("札を読み込めませんでした。ページを再読み込みしてください。");
        return;
      }
      if (loading!==request) return;
      loading=null;
    }
    eagle=bird;
    if (mode==="solo") {
      const players=[{id:"me",name:ctx.myName()},...botRoster(rule,fill-1)];
      const n=pickCount(rule,count,players.length);
      const onis=course?(want?["me"]:course.id==="escape"?[players[1].id]:[]):training || huntMenu ? [] : players.slice(want ? 0 : 1,(want ? 0 : 1)+n).map(p=>p.id);
      const times=matchTimes(rule,areaId,duration);
      if(course&&!huntMenu){times.chase+=times.gather;times.gather=0;}
      if(training&&course){
        const source=desk;
        if(!source||source.pending)return;
        source.pending=true;
        const at=await ctx.roomTalk.beginDrill(course,!!course.team);
        source.pending=false;
        if(!at||source!==desk||screen!=="menu")return;
        times.startAt=at;
        times.prep=Math.max(0,at-performance.now());
      }
      start({...times,course,training,v:huntMenu?7:course||training?10:11,areaId,rule,players,onis,level,self:"me",seed:course?17331:training?ctx.roomTalk.practiceSeed:Math.floor(Math.random()*2147483646)+1},true);
      return;
    }
    screen="lobby"; privateRoom=mode==="private";
    ui.lobby({names:[],areaId,duration,privateRoom,wait:null,rule,count,fill,level});
    try {
      room=connectRoom({ticket,version:ticket?v:11,candidates,ban,trails:!huntMenu,relay:ctx.relay,fill,level,pass:privateRoom?pass:"",name:ctx.myName(),areaId,duration,rule,count,want,onMessage,fail:menu});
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
    if (screen!=="play") return;
    if(m.t==="recovering"){
      game.recovering=true;clear();say("再接続中 ・ CPUが代わりに走っています",60);return;
    }
    if(m.t==="resumed"){
      game.recovering=false;
      game.motion.dispose();
      player.set(m.x,m.y+eye,m.z);
      game.motion=createTagMotion({...ctx,THREE,center:game.area,radius:game.area.radius});
      say("試合に戻りました");return;
    }
    if(m.t==="honors" && Array.isArray(m.part)&&m.part.length<=2 && game.honors.length<32){game.honors.push(...m.part);return;}
    if(m.t==="trail"){game.path=m.path;return;}
    if(m.t==="standings") {
      if(m.at===game.lastRank || game.lastRank==="last")return;
      game.lastRank=m.at;
      showRanking(game,m.at,m.rows);
      return;
    }
    const other=game.others.get(m.id);
    if (m.t==="move" && other) {
      other.target=m; other.f=m.f; other.h=m.h; other.time=seconds();
    } else if (m.t==="tag") {
      game.round.change(m);
      game.nextHud=0;
    } else if (m.t==="separated" && game.me.returnLock?.id===m.id) {
      game.me.returnLock.separated=true;
    } else if (m.t==="left" && other) {
      if (game.me.returnLock?.id===m.id) game.me.returnLock=null;
      game.world.remove(m.id);
      game.others.delete(m.id);
      game.round.members.splice(game.round.members.indexOf(other),1);
    } else if (m.t==="pick" && game.cards[m.pick]) {
      const card=game.cards[m.pick];
      if (card.prize) {
        const winner=m.id===game.me.id ? game.me : other;
        if (winner && m.effect) winPrize(game,winner,card,m,seconds());
      } else if (game.hunt && other) award(game,other,card);
      else if (m.id===game.me.id) award(game,game.me,card);
      else if (card.special) {
        game.claimed=true;
        say((other?.name || "ほかの人")+"が特別な札を獲得！");
      }
    } else if (m.t==="end") finish(m.rows,m.reason);
  }
  function start(m,solo) {
    exitAsk?.abort();exitAsk=null;
    const received=performance.now();
    const area=getArea(m.areaId,m.rule);
    if (!area || m.players.length>area.limit) return menu("会場の設定を確認してください。");
    const hunt = m.rule==="hunt" ? huntRules.makeHunt(m.seed,m.areaId) : null;
    if (hunt) attachRecords(hunt.cards,ctx.records,ctx.avoid());
    const field=hunt || makeField({...ctx,v:m.v,areaId:m.areaId,seed:m.seed,avoid:ctx.avoid()});
    const {cards,complete}=field;
    const spawns=hunt ? field.spawns : drawStarts(m.seed,m.areaId,m.players.length);
    if (m.cardCount!==undefined && m.cardCount!==cards.length)
      return menu("札の配置が更新されました。ページを再読み込みしてください。");
    if ((hunt ? [0,1,2].some(i=>!cards.some(c=>c.index===i && c.active && !c.unavailable)) : !complete) || spawns.length<m.players.length)
      return menu("試合用の観察記録が足りません。ページを再読み込みしてください。");
    const plan=planPrizes({...m,cards});
    const round=makeRound(playerNames(m.players.map(p=>p.bot ? {...p,name:p.name+"（NPC）"} : p)),m.onis,m.rule,hunt ? undefined : m.duration,m.v);
    const me=round.members.find(p=>p.id===m.self);
    const others=new Map();
    const bot=solo && createPractice(ctx,cards,m.seed,area,m.level);
    round.members.forEach((p,i)=>{
      if (hunt) p.score=huntRules.newHuntScore();
      Object.assign(p,spawns[i],{speed:0,dist:0});
      if(p===me){
        if(m.course?.practical&&["dash","swoop","parkour","jump","glide","dive","escape","chase"].includes(m.course.id))
          me.yaw=clearStartYaw(me,area,ctx);
        return;
      }
      if(p.bot)p.style=["kankyo","joho","jui","junkan"][i%4];
      if(m.course){
        // 同じ地面の上に、走り出せる間隔を取って練習相手を置く。
        for(let i=0;i<16;i++){
          const a=me.yaw+Math.PI*i/8,d=m.course.id==="chase"?(m.course.practical?34:12):m.course.practical?-32:-18;
          const x=me.x-Math.sin(a)*d,z=me.z-Math.cos(a)*d,y=ctx.groundAt(x,z);
          if(Math.hypot(x-area.x,z-area.z)<area.radius-1 && !ctx.blockedAt(x,z,y) && Math.abs(y-me.y)<3){
            Object.assign(p,{x,y,z});break;
          }
        }
      }
      if (solo) p.controller=bot(p,p.run);
      else p.time=-Infinity;
      others.set(p.id,p);
    });
    if (hunt) faceFirstCard(cards,me,ctx);
    ctx.enter(me);
    const motion=createTagMotion({...ctx,THREE,center:area,radius:area.radius});
    const world=createTagWorld({...ctx,cards,area,hunt:!!hunt});
    if (m.training) ctx.trainingChanged(true);
    me.style=ctx.ownStyle();
    game={me,others,nearby:solo&&!hunt?nearbyCards(cards):null,honors:[],report:solo&&!m.training&&!m.course?reportFor(round.members,m.duration):null,trainees:m.training?new Map():null,cards,world,motion,area,run:me.run,round,solo,training:m.training,rule:m.rule,hunt,plan,
      checkpoints:solo && m.v>=11 && !hunt && !m.training && !m.course ? checkpoints(m.duration) : null,
      times:m,specialAt:specialAt(m),from:solo?performance.now():received,phase:"prep",lastSend:0,nextHud:0,
      prevWeb:false,until:0,jumpUntil:0,newsUntil:0,roleUntil:0,announcedIt:null,claimed:false};
    if(m.course){
      game.trial=courseRun(m.course,m.areaId);
      if(m.course.practical)game.trial.guide=courseGuide(m.course.id,cards,ctx);
    }
    if(!m.course && !m.training && (solo || inHall && ctx.roomTalk?.watchAllowed)){
      game.replay={id:Date.now(),self:m.self,rule:m.rule,duration:m.duration,seed:m.seed,size:cards.length,deck:hunt ? huntRules.HUNT_EDITION : undefined,
        area:m.areaId,v:m.v,frames:[],picks:[],partial:!solo&&!hunt,outfit:ctx.roomTalk?.outfit||null};
    }
    screen="play"; clear(); ui.play(area.id,eagle,m.training,m.course);
    if(m.training||inHall)ui.startTalk(m.training);
    const targets=hunt || m.course ? [] : [1,2,3].map(i=>cards.find(c=>c.target===i));
    ui.targets(targets);
    if(m.startAt)game.from=m.startAt-m.prep;
    scenes.begin({...m,area,targets,terrain:ctx.terrain});
  }
  function finish(rows,reason) {
    const {me,run,round,cards,rule,hunt,area,solo,training}=game;
    const report=game.report;
    const extras=report?report.finish(rows):game.honors;
    const path=report?report.route(me.id):game.path;
    const data=rows.map(row=>{
      const member=round.members.find(p=>p.id===row.id);
      const extra=extras.find(p=>p?.id===row.id);
      return {...extra,...row,style:member===me?me.style:extra?.style||member?.style,me:row.id===me.id,name:member?.name||"参加者"};
    });
    // 演出中は試合を止め、成績を開くまでは最後の景色とカメラを保つ。
    const replay=game.replay;
    if(replay && ["time","caught"].includes(reason)){
      recordRound(game,performance.now()-game.from,0,me.visual||null,rows);
      ctx.roomTalk?.rememberRound?.(replay);
    }
    screen="ending";
    exitAsk?.abort();exitAsk=null;
    room?.close(); room=null;
    ui.endTalk();
    clear(); sound.stop();
    ui.hud.hidden=true;
    scenes.end(reason);
    const duration=game.times.duration;
    const finds=reviewFinds(cards,run.taken,ctx.records);
    ctx.prepareFinds?.(finds);
    if (hunt) for (const f of finds) f.lineage=cards.find(c=>c.id===f.record.id).lineage;
    const souvenir=!training&&!game.trial&&entry().access!=="event"&&keepStamp(makeStamp({
      at:Date.now(),records:ctx.records,room:inHall?ctx.roomTalk?.stampRoom:null,
      rows:data,area:area.id,rule,finds,replay,reason,solo
    }));
    const completed=!training && !game.trial && entry().access==="full" && ["time","caught"].includes(reason);
    const album=completed?matchAlbum(ctx,finds,reason,rule):null;
    const saved=completed && ctx.bankFinds?.(finds,area.id,!!hunt);
    const resume=origin;
    endTimer=setTimeout(()=>{
      stop(); screen="result"; ctx.panel();
      if(reason==="time"||reason==="caught")sound.play("podium");
      const shown={path,inHall,souvenir,saveReplay:replay?.frames.length && ["time","caught"].includes(reason)?()=>archive("save",replay):null,practice:solo&&!training&&entry().access==="full",rule,area,duration,rows:data,reason,stats:run.summary(),finds,walkAfter:saved&&!training?ctx.walkAfter:null,
        album,...(hunt ? {setBonus:huntRules.SET_BONUS,...(completed ? selectionFor(ctx,finds,reason) : {})} : {})};
      // 寄り道などで試合の窓を離れても、「戻る」で同じ成績の画面を開き直せるようにする。
      shown.reopen=()=>{
        if (screen) return false;
        origin=resume; huntMenu=rule==="hunt";
        screen="result"; ctx.panel();
        ui.result(shown,true);
        return true;
      };
      ui.result(shown);
    },1550);
    sound.play(reason === "alone" || reason === "disband" ? "alone" : "finish");
  }
  function award(g,p,card) {
    const gain=g.hunt && huntRules.takeHunt(g.hunt,p.score,card.slot);
    if (g.hunt && !gain) return;
    const jumps=p.run.jumps;
    const bonus=p.run.collect(card.record,card.special || (!g.hunt && !!card.prize));
    if (!bonus) return;
    if(card.prize&&card.team!=="red")p.gold=(p.gold||0)+1;
    g.replay?.picks.push([p.id,card.slot]);
    if(g.training&&p===g.me){
      g.practiceSlots??=[];g.practiceSlots.push(card.slot);
    }
    if (card.special) g.claimed=true;
    if (card.target && !g.trial) {
      const complete=markTarget(p,card,seconds());
      if (p===g.me) {
        ui.markTarget(card.target);
        if (complete) {
          g.world.glow("set");
          g.prizeNews="3種そろった！　＋"+SET_REWARD.points+"点\n持久力全快・追い風と察知 "+SET_REWARD.wind+"秒";
          g.newsUntil=seconds()+3;
          sound.play("special");
        }
      }
    }
    if (p===g.me) {
      const name=card.masked ? "記録" : card.record.name;
      if (gain) say(huntNotice(card,gain),gain.complete ? 2 : 1.65);
      else say(name+"　"+bonus+(card.special?" 大幅アップ！":"アップ"),card.special?2.6:1.6);
      g.findIcon=cardSymbol(card);
      g.findName = card.masked ? "" : name;
      g.findColor = card.masked ? "#c6deae" : ctx.cardColor(card.record);
      if (p.run.jumps>jumps) {
        g.jumpNotice = (gain ? g.notice : name)+"\n"+p.run.jumps+"段ジャンプ解放！";
        g.jumpColor = g.findColor;
        g.jumpName = g.findName;
        g.jumpUntil = seconds()+1.6;
      }
      if (!card.prize && !card.pulled) sound.play(p.run.jumps>jumps ? "unlock" : card.special || gain?.complete ? "special" : "collect");
    } else if (card.special) say(p.name+"が特別な札を獲得！");
    g.nextHud=0;
  }
  // 第10版では円の中にいた全員で分ける（points が1人分の点）。同じ人に二度は渡さない。
  function winPrize(g,p,card,{effect,extra,points,limits,n},now) {
    // 中継サーバーからの山分けは人数だけが届くので、追い風と察知の時間を同じ式で分ける。
    if (!limits && n>1) limits={...RALLY,wind:RALLY.wind/n,sense:RALLY.sense/n};
    if (card.claimed && (points==null || card.winners?.has(p.id))) return;
    card.claimed=true;
    (card.winners??=new Set()).add(p.id);
    if (g.focusPrize?.card===card) g.focusPrize=null;
    const mine=p===g.me;
    const gain=points ?? card.prize;
    if (!g.hunt) p.prizePoints=(p.prizePoints||0)+gain;
    if (points!=null && !p.it) p.safeUntil=now+GRACE_SECONDS;
    award(g,p,card);
    for (const slot of extra) {
      const c=g.cards[slot];
      if (mine) c.pulled=true;
      award(g,p,c);
    }
    p.run.reward(effect,now,limits ?? (card.team ? RALLY : PRIZE));
    if (mine && card.team) g.world.glow(card.team);
    const effectName=effect==="rally" ? "全快・追い風・察知"+(extra.length ? "・札"+extra.length+"枚" : "") : effect==="magnet" ? "札を"+extra.length+"枚引き寄せた！" :
      effect==="wind" ? "持久力全快・追い風"+PRIZE.wind+"秒" : "野生の勘・察知"+PRIZE.sense+"秒";
    const who=mine ? "自分" : p.name;
    if (mine || !card.team) {
      const label=card.team ? card.team==="red" ? "鬼の朱札" : "金札" : "注目の札";
      const shared=card.winners.size>1 ? "（"+card.winners.size+"人で山分け）" : "";
      g.prizeNews=who+"　"+label+" ＋"+gain+"点"+shared+(mine ? "\n"+effectName : "");
      g.newsUntil=now+(mine ? 3.2 : 2.2);
    }
    g.nextHud=0;
    if (mine) sound.play("special");
  }
  function firstToReach(members,c) {
    let first, best=Infinity;
    for (const p of members) if ((!c.team || (c.team==="red")===p.it) && canPick(c,p,p.run.stats.insight)) {
      const distance=Math.hypot(c.x-p.x,c.z-p.z);
      if (distance<best) { first=p; best=distance; }
    }
    return first;
  }
  function showRanking(g,at,rows) {
    const names=new Map(g.round.members.map(p=>[p.id,p.name]));
    const view=standings(rows.map(r=>({...r,name:names.get(r.id)})),g.me.id);
    // 切断中に届いた順位は得点欄に残す。復帰時に古い「残り1分」を出し直さない。
    if(view.self)ui.showRanking(at,view,!g.recovering);
  }
  function practice(g,dt,now,at,special,over,pursuitEnabled) {
    const {members}=g.round;
    if (over) {
      if(g.training)return leave();
      const rows=g.hunt ? huntRules.rankHunt(members.map(({id,score})=>({id,...score})),"time")
        : g.round.standings(at,"time");
      return finish(rows,"time");
    }
    const gather=g.phase==="gather";
    const runners=members.filter(p=>!p.it), hunters=members.filter(p=>p.it);
    const state={runners,hunters,gather,special,focus:g.focusPrize,at,pursuitEnabled,grow:g.rule==="grow"};
    for (const p of g.others.values()) {
      if (!g.hunt) state.focus=nearestPrize(g.live,p);
      p.controller.step(dt,now,{...state,v:g.times.v});
      if (!g.hunt) protectZone(p,p,g.live,now,g.times.v);
    }
    if(g.report){
      for(const p of members)g.report.move(p.id,p,p.airborne);
      const ms=performance.now()-g.from-g.times.prep;
      if(g.report.due(ms))g.report.sample(ms,g.hunt?members.map(p=>({id:p.id,...p.score})):members.map(p=>g.round.row(p,at)));
      // タブから復帰したときに過ぎた発表が重なったら、直近のものを残す。
      let label;
      while (g.checkpoints?.length && ms>=g.checkpoints[0][1]) label=g.checkpoints.shift()[0];
      if (label) showRanking(g,label,members.map(p=>g.round.row(p,at)));
    }
    for (const {card,open} of g.hunt ? (g.focusPrize ? [g.focusPrize] : []) : g.live) {
      if (!open) continue;
      if (card.team && g.times.v>=10) {
        const winners=members.filter(p=>(card.team==="red")===p.it && canPick(card,p,p.run.stats.insight));
        const canDraw=p=>c=>!c.unavailable && !p.run.taken.has(c.record.id);
        for (const share of splitPrize(g.cards,card,winners,canDraw)) winPrize(g,share.p,card,share,now);
        continue;
      }
      const winner=firstToReach(members,card);
      if (winner) {
        const canDraw=c=>!c.unavailable && (g.hunt ? c.active : !winner.run.taken.has(c.record.id));
        winPrize(g,winner,card,card.team ? rallyReward(g.cards,card,winner,canDraw) : drawReward(g.cards,card,winner,canDraw),now);
      }
    }
    if (g.hunt) {
      for (const c of g.cards) {
        if (!c.active || c.unavailable || c.prize) continue;
        const first=firstToReach(members,c);
        if (first) award(g,first,c);
      }
      return;
    }
    // 普通の札は一人ずつ拾える。特別な札に同時に届いたら、近い人を優先する。
    for (const p of members) {
      if(p.f)continue;
      for (const card of g.nearby(p)) {
        if (!canPick(card,p,p.run.stats.insight,!gather && p.it && netScale(g.times.v)) || p.run.taken.has(card.record.id)) continue;
        award(g,p,card);
      }
    }
    const first=special && firstToReach(members,special);
    if (first) award(g,first,special);
    if(g.trial){
      if(g.others.size&&(!g.trial.course.practical||g.trial.course.id!=="chase"||g.trial.sensed))g.round.practiceTags(at,now);
      return;
    }
    if (!g.training && !gather && g.round.practiceTags(at,now)) finish(g.round.standings(at,"caught"),"caught");
  }
  function transmit(g,now,ready,special,visual) {
    // 札の上を速く通過しても拾えるよう、接近した瞬間の位置と札番号を一緒に送る。
    const {x,y,z,yaw,h,f}=g.me;
    const net=g.phase==="chase" && g.me.it && netScale(g.times.v);
    const near=c=>(g.hunt ? c.active && !c.unavailable : !g.run.taken.has(c.record.id)) &&
      !(c.pending>now) && canPick(c,g.me,g.run.stats.insight,net);
    const priority=g.focusPrize?.open ? g.focusPrize.card : special;
    const card=!ready && (priority && near(priority) ? priority : g.cards.find(c=>!c.special && !c.prize && near(c)));
    if (now-g.lastSend < (card || f!==g.sentFlight ? .052 : .124)) return;
    if (room.move({x,y,z,yaw,h,f,air:g.me.airborne,visual,pick:card ? card.slot : undefined})) {
      g.lastSend=now; g.sentFlight=f;
      if (card) card.pending=now+.45;
    }
  }
  // 共同練習の仲間は本戦の参加者やCPUとは分け、個別の札や強化に干渉させない。
  function warmup(g,me,dt){
    const peers=ctx.roomTalk.warm(me,g.practiceSlots,g.trial?.progress);
    for(const id of g.trainees.keys())if(!peers.has(id)){
      g.world.remove(id);g.trainees.delete(id);
    }
    for(const [id,dest] of peers){
      if(!g.trainees.has(id))g.trainees.set(id,{...dest});
      const p=g.trainees.get(id);
      const k=Math.hypot(dest.x-p.x,dest.z-p.z)>30?1:1-Math.exp(-dt*10);
      p.speed=Math.min(56,Math.hypot(dest.x-p.x,dest.z-p.z)*k/Math.max(.001,dt));
      p.vy=(dest.y-p.y)*k/Math.max(.001,dt);
      p.f=dest.f;
      const turn=dest.yaw-p.yaw;
      p.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*k;
      for(const key of ["x","y","z"])p[key]+=(dest[key]-p[key])*k;
      p.dist=Math.hypot(p.x-me.x,p.z-me.z);
      g.world.place(p,false,p.dist<.85 && Math.abs(p.y-me.y)<2,dt);
    }
  }
  function nearby(g,me,dt,now,yaw,at,pursuitEnabled=false) {
    const sense=g.run.timers.sense>now, skill=g.run.stats.sense, chase=g.phase==="chase";
    const range=radarRange(sense,skill,me.f);
    let radar="", best=sense ? Infinity : range;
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
      const hidden=!canSpot(p.h,p.dist,sense,skill);
      p.spottable=!hidden && (g.solo || now-p.time<1);
      p.detected=p.spottable && p.dist<=range;
      p.shared=false;
      const oni=chase && p.it;
      g.world.place(p,oni,hidden,dt);
      if (!p.spottable || p.dist>best || (chase ? me.it===p.it : !sense)) continue;
      best=p.dist;
      radar=(oni?"鬼":"相手")+"　"+direction(x,z,yaw)+" "+Math.round(best)+"m";
    }
    // 第10版の鬼どうしの連携。ほかの鬼の近く（通常の気配の範囲）にいて見えている逃走者を、自分の地図に薄く出す。
    // 増え鬼で鬼が多数になったら、追撃などと同じく止める。
    if (g.times.v>=10 && g.rule!=="grow" && me.it && pursuitEnabled) {
      const mates=[...g.others.values()].filter(q=>q.it && !q.f);
      for (const p of g.others.values()) {
        if (p.it || p.detected || !(g.solo || now-p.time<1)) continue;
        p.shared=mates.some(q=>{const d=Math.hypot(p.x-q.x,p.z-q.z);return d<=radarRange(false,1) && canSpot(p.h,d,false,1);});
      }
    }
    if (me.inZone) return me.it ? "安全地帯　タッチ禁止" : "安全地帯　タッチされません";
    if (!me.it && me.safeUntil>now) return "保護中　あと"+Math.ceil(me.safeUntil-now)+"秒";
    const boundary=boundaryHint(g.area,me,ctx.blockedAt);
    if (boundary) return boundary;
    if (sense && !radar) return "相手の気配なし";
    if (g.hunt) return guideHunt(g.cards,me,sense);
    if (sense) radar="";
    if (me.f) return radar || (me.it ? "降りてタッチ！" : "降りて札を取ろう");
    if (me.returnLock && (at>=me.shield || g.others.size===1)) {
      const remaining=Math.ceil((me.returnLock.until-at)/1000);
      return remaining>0 ? "同じ人へのタッチまで "+remaining+"秒"+(me.returnLock.separated?"":"　8m離れよう") : "同じ人にタッチするには一度8m離れよう";
    }
    if (at<me.shield) return (me.it?"タッチ再開まで ":"タッチされません　あと ")+Math.ceil((me.shield-at)/1000)+"秒";
    return radar;
  }
  function step(dt,yaw,pitch) {
    const g=game;
    if (screen!=="play") return;
    const elapsed=performance.now()-g.from, now=seconds();
    const clock=roundClock(elapsed,g.times);
    if(clock.over && g.trial)return endCourse(g,{timeout:true},120000);
    if (!g.solo && elapsed>g.times.prep+g.times.gather+g.times.chase+8000) return menu("結果を受け取れませんでした。");
    if (clock.phase==="prep" && clock.seconds!==g.tick) {
      g.tick=clock.seconds;
      scenes.tick(g.tick);
      if(g.tick<=3)sound.play("tick");
    }
    if (clock.phase!==g.phase) {
      if (g.phase==="prep") scenes.go();
      g.phase=clock.phase;
      g.nextHud=0;
      if (g.phase==="gather") sound.play("gather");
    }
    const input=exitAsk||ui.typing()?{x:0,z:0,yaw,pitch}:readInput(yaw,pitch), ready=g.recovering || g.phase==="prep" || clock.over;
    const at=Math.max(0,Math.min(g.times.chase,elapsed-g.times.prep-g.times.gather));
    const ms=elapsed-g.times.prep;
    g.live=g.hunt ? [] : activePrizes(g.plan,ms);
    const focus=g.hunt ? prizeNow(g.plan,ms) : nearestPrize(g.live,g.me);
    g.focusPrize=focus && !focus.card.unavailable && !clock.over ? focus : null;
    if (!g.hunt && !g.solo) {
      for (const p of g.others.values()) protectZone(p,p.target,g.live,now,g.times.v);
    }
    const members=g.round.members;
    const pursuitEnabled=g.phase==="chase" && pursuitAvailable(g.rule,
      members.reduce((n,p)=>n+Number(p.it),0),members.length);
    input.pursuit=pursuitEnabled && canPursue(g.me,members,now,at);
    input.freeFlight=freeFlight(g.times.v,g.rule,g.me.it);
    input.cap=g.run.cap;
    input.jumps=g.trial?4:g.run.jumps;
    if(g.trial && g.trial.course.id!=="flight")input.flightTap=false;
    if (!g.hunt && g.me.it && g.phase==="chase" && !ready)
      Object.assign(input,hunterSkills(g.me,at,pursuitEnabled));
    // 第10版の急襲の追尾。押した瞬間に相手を決め、急襲が終わるまでその人の位置を渡す。隠れたり守られたりしたら追うのをやめる。
    // 増え鬼では鬼が強くなりすぎるので、追尾と連携は通常鬼だけで使う。
    if (g.times.v>=10 && g.rule!=="grow" && input.canSwoop && input.swoopTap && !g.swooping) g.swoopMark=swoopMark(g.me,yaw,members,now,at)?.id;
    const mark=g.swoopMark && members.find(p=>p.id===g.swoopMark);
    if (mark && !mark.it && !mark.h && !mark.f && !(mark.safeUntil>now)) input.swoopTarget=mark;
    else g.swoopMark=null;
    input.now=now;
    input.windUntil=g.run.timers.wind;
    input.refill=g.run.timers.refill;
    const state=g.motion.step(ready?0:dt,ready?{yaw,pitch,now,freeFlight:input.freeFlight}:input,g.run.stats);
    g.swooping=state.swooping;
    if (!state.swooping && !input.swoopTap) g.swoopMark=null;
    afterMotion(state);
    if (!clock.over) sound.motion(state);
    if (input.web && (!g.prevWeb || input.webTap) && !state.hooked && !state.flying && !ready)
      say(state.energy < 10 || state.exhausted ? "持久力の回復を待とう" : input.webRay ? "近くの建物や木をタップしよう" : "建物や木を向いて糸を掛けよう");
    if (input.swoopTap || input.jumpTap || input.webTap || g.wasHooked !== state.hooked) g.nextHud=0;
    g.wasHooked=state.hooked;
    g.prevWeb=!!input.web;
    const me=g.me;
    Object.assign(me,{x:player.x,y:player.y-eye,z:player.z,yaw,vy:state.vy,f:state.flying?eagle:0,h:g.run.timers.hide>now?1:0});
    me.airborne=!state.grounded;
    state.swoopPose=g.world.wind(me,state,dt);
    g.mount=g.world.placeMount(me,dt);
    if (!g.hunt) protectZone(me,me,g.live,now,g.times.v);
    const special=!g.hunt && g.cards.at(-1).special && g.area.id!=="campus" && elapsed>=g.specialAt && !g.claimed && !clock.over ? g.cards.at(-1) : null;
    if (special && !g.appeared) {
      g.appeared=true;
      g.nextHud=0;
      sound.play("special");
    }
    if (g.solo) {
      if (g.phase!=="prep") practice(g,dt,now,at,special,clock.over,pursuitEnabled);
      if (screen!=="play") return;
    } else {
      transmit(g,now,ready,special,state.visual);
      // 相手の描画は通信の分だけ遅れる。離れたかどうかは中継からの通知を使う。
      if (me.returnLock?.separated && at>=me.returnLock.until) me.returnLock=null;
    }
    if(g.trial && !ready){
      state.sensed=g.trial.sensed;
      state.hideWait=g.run.timers.hideReady-now;
      g.trial.target=g.trial.guide?.(me,now);
      const result=g.trial.update(me,state,dt,ms,g.world);
      if(result.done||result.failed)return endCourse(g,result,ms);
      if(result.stage>(g.trial.stage||0)){sound.play("collect");g.nextHud=0;}
      const {hint,tip,zone,stage}=result;
      Object.assign(g.trial,{hint,tip,zone,stage,progress:result.progress});
      g.world.markZone(zone);
    }
    if (me.catches && me.catches!==g.announcedCatches) {
      g.announcedCatches=me.catches;
      const value=g.times.v>=10 ? me.lastValue : POINTS.catch;
      say("タッチ成功！　+"+value+"点");
      if (g.rule==="grow") {
        ui.roleFlash("caught",true,value);
        sound.play("collect");
      }
    }
    const onis=g.round.members.filter(p=>p.it);
    const oniId=onis.map(p=>p.id).join(",");
    // 自分の役が替わったときだけ専用の合図。別の組の交代は名札で知らせる。
    if (g.phase==="chase" && !clock.over && g.announcedIt!==oniId) {
      g.announcedIt=oniId;
      // 大人数の通常戦では、ほかの組の交代が続いても自分の案内を広げ続けない。
      if (g.wasIt!==me.it || g.rule==="grow" || onis.length<=5) g.roleUntil=now+2.2;
      g.nextHud=0;
      if (g.wasIt!==me.it) {
        if (g.wasIt!==undefined) ui.roleFlash(me.it ? "tagged" : "caught",me.it,g.times.v>=10 ? me.lastValue : POINTS.catch);
        sound.play(me.it ? "it" : "escape");
      }
      g.wasIt=me.it;
    }
    if (!g.hunt) g.focusPrize=nearestPrize(g.live,me);
    const prize=special && !g.claimed;
    g.world.showCards(me,g.run,now,prize,g.focusPrize,g.live);
    me.visual=state.visual;
    if(g.training)warmup(g,me,dt);
    const radar=nearby(g,me,dt,now,yaw,at,pursuitEnabled);
    recordRound(g,elapsed,at,state.visual);
    if (now>=g.nextHud) {
      drawMap(g,now,prize);
      const tm=g.run.timers;
      const dx=prize ? special.x-me.x : 0, dz=prize ? special.z-me.z : 0;
      const distance=Math.round(Math.hypot(dx,dz));
      const hint=prize && distance<4 && Math.abs(special.y-me.y)>4.5
        ? (special.y>me.y ? "真上" : "真下") : direction(dx,dz,yaw);
      const row=me.score || g.round.row(me,at);
      // 練習中の鬼の一覧では同じ印を何度も並べず、名札と成績表には残す。
      const oniNames=onis.map(p=>g.solo ? (p===me ? "自分" : p.name.replace("（NPC）","")) : p.name);
      // 目次から始めたひとり練習だけ、札の獲得通知が途切れた合間に短く案内する。
      const secondsIn = (elapsed - g.times.prep) / 1000;
      let hintText = "";
      if (g.solo && secondsIn > 1 && secondsIn < 25 && ctx.training?.(g.hunt ? "hunt" : "tag")) {
        if (!g.run.taken.size) hintText = "写真のそばまで走ると札が取れるよ";
        else if (g.hunt) hintText = "鳥・昆虫・植物をそろえて1組";
        else if (g.phase==="gather") hintText = "鳥や虫の札でジャンプが育つよ";
        else hintText = me.it ? "逃げる人に近づいてタッチ" : "鬼から離れながら札を集めよう";
      }
      const showTip = hintText && now>=g.until && now>=g.newsUntil && now>=g.jumpUntil && secondsIn%8 < 4;
      ui.update({...state,...clock,trial:g.trial,bear:input.bear,swoopEnabled:pursuitEnabled,
        canSwoop:input.canSwoop && !me.inZone && !state.hooked,wingCards:g.run.wingCards,jumpCards:g.run.jumpCards,
        findIcon:g.findIcon,trainingIntro:g.training && secondsIn<3,
        findColor:showTip ? null : now<g.jumpUntil ? g.jumpColor : g.findColor,
        findName:now<g.jumpUntil ? g.jumpName : g.findName,
        jumpNotice:now<g.jumpUntil ? g.jumpNotice : "",it:me.it,rule:g.rule,oniNames,pursuit:input.pursuit && !me.inZone,
        hunt:g.hunt && {topics:g.hunt.topics,score:me.score},
        remaining:g.round.members.length-onis.length,
        points:row.points - (me.initial && g.phase!=="chase" ? POINTS.initial : 0),
        news:now<g.newsUntil, special:now<g.newsUntil ? g.prizeNews : prize ? "特別な札　"+hint+" "+distance+"m" : "",
        windLeft:tm.wind-now,
        oniId,roleLeft:Math.max(0,g.roleUntil-now),
        count:g.run.taken.size,hideLeft:tm.hide-now,senseLeft:tm.sense-now,
        hideCooldown:tm.hideReady-now,senseCooldown:tm.senseReady-now,radar,
        notice:showTip ? hintText : now<g.until && !(now<g.newsUntil)?g.notice:""});
      g.nextHud=now+.085;
    }
    return state;
  }
  window.addEventListener("blur",clear);
  document.addEventListener("visibilitychange",()=>{if(document.hidden) clear();});
  window.addEventListener("pagehide",()=>{if(screen) leave();});
  return {
    get training(){return !!(game?.training||desk?.shared);},
    get musicScene(){
      if (game?.training || game?.trial) {
        const course = game.trial?.course?.id;
        if (course === "flight" || course === "swoop") return "flight";
        if (course === "parkour" || course === "web") return course;
        return "training";
      }
      return game?.hunt ? "hunt" : game?.rule === "grow" ? "grow" : "tag";
    },
    get activity(){return game?.training ? "練習場" : game ? game.hunt?"争奪戦中":game.rule==="grow"?"増え鬼中":"通常鬼中" : "";},
    train(config,bird){
      if(screen)return;
      huntMenu=config.rule==="hunt";
      if(config.drills)return openCourses(getArea(config.areas[0],config.rule),bird,true,config.heat);
      screen="menu"; ctx.panel();
      join("solo","",{rule:config.rule,count:0,want:false,areaId:config.areas[0],
        duration:900,fill:1,level:1,bird,training:true});
    },
    enterRoom(data) {
      if (screen && screen!=="result" || !data.ticket) return false;
      huntMenu=data.rule==="hunt";
      stop(); screen="menu"; ctx.panel();
      join("private","",data);
      return true;
    },
    open(mode, returnTo) {
      origin=returnTo;huntMenu=mode==="hunt";
      if(mode==="stamps"){
        stop();screen="menu";ctx.panel();
        ui.collection(()=>{leave();returnTo?.();});
      }else menu();
    }, leave, quit, key, step, placeMeter,
    get typing(){return ui.typing();}, closeTalk:ui.stopTyping,
    mouse(...args){return !ui.typing() && mouse(...args);},
    get guideTargets(){
      if(screen!=="play")return [];
      if(game.trial?.zone){
        const {x,z}=game.trial.zone;
        return [{key:"tag-sense",kind:"sense",x,z,label:"出発の輪"}];
      }
      if(game.trial?.target){
        const {x,z}=game.trial.target;
        return [{key:"tag-sense",kind:"sense",x,z,label:game.hunt?"足りない札":"次の札"}];
      }
      if(game.trial?.course.practical&&game.trial.course.id==="chase"&&game.run.timers.sense<=seconds())return [];
      if(game.trial && game.others.size){
        const p=game.others.values().next().value;
        return [{key:"tag-sense",kind:"sense",x:p.x,z:p.z,label:p.it?"鬼":"逃走者"}];
      }
      return guideTargets(game,seconds(),ctx.touch);
    },
    get practiceStatus() {
      return {desk:screen ? (huntMenu ? "hunt" : "tag") : "", playing:!!game,
        solo:!!game?.solo, picked:!!game?.run.taken.size, result:screen==="result"};
    },
    captureView(camera,yaw,phase,pose,air,swoop,mode){
      if(screen==="play" && game?.replay)recordView(game,camera,yaw,phase,pose,air,swoop,mode);
    },
    get mount(){return game?.mount;}, get busy(){return !!screen;}, get playing(){return !!game;}};
}
