// 練習と対戦の相手。通れる地点を結び、同じ移動と持久力の規則で走る。
import { AREA, canSpot, radarRange, randomSource } from "./tag-rules.js";
import { createTagMotion } from "./tag-motion.js";
import { canFly, freeFlight } from "./tag-flight.js";
import { nextCard } from "../race.js";
import { canPursue, hunterSkills, swoopMark } from "./tag-match.js";

const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

// 移動入力の強さ、相手の位置を見直す間隔、加速の長さ、飛び立つ距離、札を見回す時間。
// 既存の通信で使う0〜2は維持。3は初めて、4は上級。
const levels = [
  { pace:.68, reaction:.55, dash:.25, flight:220, look:3.5, evade:8, escape:0 },
  { pace:.86, reaction:.22, dash:.65, flight:155, look:2.3, evade:16, escape:6 },
  { pace:1, reaction:0, dash:1, flight:115, look:1.5, evade:39, escape:12 },
  { pace:.39, reaction:1.35, dash:0, flight:Infinity, look:5, evade:3, escape:0, beginner:true },
  { pace:.94, reaction:.1, dash:.84, flight:135, look:1.8, evade:27, escape:9 },
];

function navigation({ groundAt, blockedAt }, center, area) {
  const step = 5, radius = area.radius<=145 ? 29 : 15, side = 2*radius+1;
  const nodes = [];
  for (let i = 0; i < side * side; i++) {
    const x = center.x + (i % side - radius) * step, z = center.z + (Math.floor(i / side)-radius)*step;
    if (Math.hypot(x-area.x,z-area.z)>area.radius-2) continue;
    // 肩が壁に当たる位置や、曲がり切れない校舎の角を経由地にしない。
    const y = groundAt(x,z);
    if (blockedAt(x,z,y) || blockedAt(x-.8,z,y) || blockedAt(x+.8,z,y) ||
        blockedAt(x,z-.8,y) || blockedAt(x,z+.8,y)) continue;
    nodes[i] = {x,z,edges:[]};
    for (const j of [i-1, i-side, i-side-1, i-side+1]) {
      const n = nodes[j];
      if (!n || Math.abs(n.x-x)>step) continue;
      const a=(x+n.x)/2, b=(z+n.z)/2;
      if (blockedAt(a,b,groundAt(a,b))) continue;
      nodes[i].edges.push(n); n.edges.push(nodes[i]);
    }
  }
  const valid = nodes.filter(n=>n.edges.length);
  const avoided = new Set();
  function closest(target) {
    let best, d = Infinity;
    for (const n of valid) {
      const r = (n.x-target.x)**2+(n.z-target.z)**2;
      if (r<d && !avoided.has(n)) {best=n; d=r;}
    }
    return best;
  }
  // 経路を引く間だけ探索用の配列と印を共用し、各自には通る地点だけを返す。
  const queue = [];
  let search = 0;
  function pathTo(from, to) {
    const path = [];
    const start=closest(from), end=closest(to);
    if (!start || !end) return path;
    queue.length=0;
    queue.push(start);
    start.mark=++search;
    for (const n of queue) {
      if (n === end) break;
      for (const next of n.edges) if (next.mark!==search && !avoided.has(next)) {
        next.mark=search; next.prev=n; queue.push(next);
      }
    }
    if (end.mark===search) for (let n=end;n!==start;n=n.prev) path.push(n);
    return path;
  }
  function avoid(p) {
    // 別の札への経路も同じ狭い角を通ることがある。周辺を作り直すまで迂回する。
    for (const n of valid) if (distance(n,p)<5) avoided.add(n);
  }
  return { pathTo, avoid };
}

// 直進できる間は経路図を作らない。同じ屋上の相手なら足元の高さで壁を調べる。
function direct({eye,groundAt,blockedAt},from,to) {
  const steps = Math.ceil(distance(from,to)/1.5);
  const feet = Math.min(from.y-eye,to.y ?? -Infinity);
  for (let i=.25;i<Math.min(steps,100);i++) {
    const x = from.x+(to.x-from.x)*i/steps, z = from.z+(to.z-from.z)*i/steps;
    if (blockedAt(x,z,Math.max(feet,groundAt(x,z)))) return false;
  }
  return true;
}

function nearest(player, candidates, accept) {
  let best = null, range = Infinity;
  for (const p of candidates) {
    const d = distance(player,p);
    if (d<range && accept(p,d)) {best=p; range=d;}
  }
  return best;
}

// 斜めの壁で足が止まったら、肩幅を含めてまっすぐ走れる方向へいったん離れる。
function awayFromWall(ctx, player, yaw) {
  let best, longest = 0;
  for (let i=0;i<16;i++) {
    const a=yaw+Math.PI+i*Math.PI/8;
    const dx=-Math.sin(a), dz=-Math.cos(a);
    for (let d=.4;d<=7;d+=.4) {
      const x=player.x+dx*d, z=player.z+dz*d, y=ctx.groundAt(x,z);
      if (ctx.blockedAt(x,z,y) || ctx.blockedAt(x+.25*Math.sign(dx),z,y) ||
          ctx.blockedAt(x,z+.25*Math.sign(dz),y)) break;
      if (d>longest) { best={x,z}; longest=d; }
    }
  }
  return best;
}

// 大人数では一部の鬼が遠くの逃走者を追い、残りも手近な相手を分担する。
// 直近の追跡を覚え、同じ逃走者に集中しない。隠密や保護は毎フレーム再確認する。
export function createPursuitPlan() {
  const targets=new Map(), recent=new Map();
  let next=0;
  return (time,at,hunters,runners,controlled)=>{
    if (time<next) return targets;
    next=time+.75;
    const previous=new Map(targets);
    targets.clear();
    const free=hunters.filter(h=>controlled.has(h.id) && !h.inZone &&
      !(at<h.shield) && (!h.returnLock || h.returnLock.separated));
    const open=runners.filter(p=>!p.h && !p.inZone && !(p.safeUntil>time) &&
      !(at<p.shield) && (p.time===undefined || time-p.time<1));
    for (const p of hunters) recent.set(p.id,time);
    const assign=(h,p)=>{
      targets.set(h.id,p.id);
      free.splice(free.indexOf(h),1);
      open.splice(open.indexOf(p),1);
      recent.set(p.id,time);
    };
    // 飛んでいる間や距離を詰めている間は、少し近い相手が現れても追い続ける。
    for (const h of [...free]) {
      const p=open.find(p=>p.id===previous.get(h.id));
      if (p && p.id!==h.returnLock?.id && (h.f || distance(h,p)<42)) assign(h,p);
    }
    // 初回も名簿の先頭（練習では必ず自分）を優先しない。
    open.sort((a,b)=>(recent.get(a.id)??-1)-(recent.get(b.id)??-1) ||
      distance(b,hunters[0])-distance(a,hunters[0]));
    for (const p of open.slice(0,Math.ceil(free.length/3))) {
      const h=nearest(p,free,h=>p.id!==h.returnLock?.id);
      if (h) assign(h,p);
    }
    for (const h of [...free]) {
      const p=nearest(h,open,p=>p.id!==h.returnLock?.id);
      if (p) assign(h,p);
    }
    return targets;
  };
}

// 中央館では経路を共有する。広い会場では各自の周囲だけを調べ、遠くの仲間の探索に干渉しない。
export function createPractice(ctx, cards, seed, area=AREA, level=2) {
  let shared;
  const mapAt = p => area.radius<=145 ? (shared ??= navigation(ctx,area,area)) : navigation(ctx,p,area);
  const groundCards = cards.filter(c=>!c.special && !c.prize && !c.unavailable && c.y<=ctx.groundAt(c.x,c.z)+2);
  const seeds = randomSource(seed);
  const controlled=new Set(), plan=createPursuitPlan();
  const targets=(time,at,hunters,runners)=>plan(time,at,hunters,runners,controlled);
  return (opponent,run) => {
    controlled.add(opponent.id);
    return runner(ctx,mapAt,groundCards,opponent,run,randomSource(seeds()*2**32),area,levels[level] ?? levels[2],targets);
  };
}

function runner(ctx, mapAt, cards, opponent, run, rand, area, skill, targets) {
  const player = {x:opponent.x,y:opponent.y+ctx.eye,z:opponent.z};
  let center, nav;
  function routes() {
    if (!nav || area.radius>145 && dist(center)>40) {
      center={x:player.x,z:player.z};
      nav=mapAt(center);
    }
    return nav;
  }
  const motion = createTagMotion({...ctx,scene:null,player,center:area,radius:area.radius});
  const phase = rand()*6;
  const flyable = canFly(area.id), eagle = phase<3 ? 1 : 2;
  let escapeTo, flightReady=0, landedAt=-Infinity;
  let path=[],goal=null,refresh=0,threadStart=-Infinity,prevRival,prevHunt,prevEvade,prevSpecial;
  const dist = o => distance(player,o);
  let sensing=false;
  const visible=(p,d)=>canSpot(p.h,d,sensing,run.stats.sense);
  let skip, detour, stopped=0, seen=0, lookingUntil=0;
  let sprintAt=-Infinity, fleeAt=-Infinity;
  let lastSeen, checkAt=0;
  // 追い詰められて飛び立つときは外周に向かわず、見えている鬼から離れる。
  function escapeLanding(hunters) {
    let safest = null, best = -1;
    for (let i=0;i<12;i++) {
      const angle = i*Math.PI/6;
      const p = {x:player.x+145*Math.sin(angle), z:player.z+145*Math.cos(angle)};
      if (distance(p,area)>area.radius-20) continue;
      let safe = Infinity;
      for (const h of hunters) if (visible(h,dist(h))) safe=Math.min(safe,distance(p,h));
      if (safe>best) { best=safe; safest=p; }
    }
    return safest;
  }
  // 壁で折り返す行き止まりと、外周で挟まれる進路を避ける。
  function escapeCost(x,z) {
    for (let i=1;i<=5;i++) {
      const a=player.x+(x-player.x)*i/5, b=player.z+(z-player.z)*i/5;
      if (ctx.blockedAt(a,b,ctx.groundAt(a,b))) return 50;
    }
    return Math.max(0,Math.hypot(x-area.x,z-area.z)-area.radius+18);
  }
  function seekCard(evade,hunters) {
    if (opponent.score) {
      // やさしい相手は、得点や空き枠よりも近さを優先する。
      if (skill===levels[0]) return nearest(player,cards,c=>c.active && c.index>=0 && c!==skip);
      return nextCard(cards,opponent,sensing,skip);
    }
    // 同じ逃げ道を比べる間、見える鬼の顔ぶれは変わらない。
    const threats=evade && hunters.filter(p=>visible(p,dist(p)));
    let best = null, score = -Infinity;
    function consider(c, bonus) {
      const d = dist(c);
      if (d<2 || (evade && d>55)) return;
      let value = bonus - Math.abs(d-(evade?26:12)) + rand()*6;
      if (evade) {
        // 逃げた先で別の鬼に近づかないよう、次の約1秒で走る方向を比べる。
        const k = Math.min(1,15/d);
        const x = player.x+(c.x-player.x)*k, z = player.z+(c.z-player.z)*k;
        let safe = 60;
        for (const p of threats) safe=Math.min(safe,Math.hypot(p.x-x,p.z-z));
        value += 2*safe - escapeCost(x,z);
      }
      if (value>score) {best=c; score=value;}
    }
    for (const c of cards) if (!run.taken.has(c.record.id)) consider(c,8);
    // 札を取り尽くした所や追い詰められた所にも逃げ道を残す。
    if (evade) for (let dx=-25;dx<=25;dx+=5) for (let dz=-25;dz<=25;dz+=5) {
      const x=player.x+dx, z=player.z+dz;
      if (Math.hypot(x-area.x,z-area.z)<=area.radius-2 && !ctx.blockedAt(x,z,ctx.groundAt(x,z))) consider({x,z},0);
    }
    return best;
  }
  function step(dt,time,{runners,hunters,gather,special,focus,at=0,pursuitEnabled=true,modern=true,v=9,grow=false}) {
    // 第10版の急襲の追尾と鬼どうしの連携は通常鬼だけ。増え鬼では使わない。
    const team=v>=10 && !grow;
    sensing=run.timers.sense>time;
    // ハヤトは札を拾うと少し見回してから次へ向かう。立ち止まった分も試合時間に含める。
    if (skill.beginner && run.taken.size!==seen) {
      seen=run.taken.size;
      lookingUntil=time+2.4+phase*.35;
    }
    if (opponent.score && opponent.score.n!==seen) {
      seen=opponent.score.n;
      lookingUntil=time+skill.look;
      stopped=0;
      skip=detour=null;
    }
    const looking=time<lookingUntil;
    // 塀などで行き詰まったら、一度ほかの札へ向かう。
    if (opponent.score && !looking && !opponent.f && (goal || detour)) {
      stopped=opponent.speed<1 ? stopped+dt : 0;
      if (stopped>.6) {
        routes().avoid(player);
        skip=goal;
        detour=awayFromWall(ctx,player,opponent.yaw);
        stopped=0;
      }
      if (detour && dist(detour)<1.9) { detour=null; refresh=0; }
      if (skip && (!skip.active || goal && !goal.active)) skip=null;
    }
    const hunting = !gather && hunters.some(p=>p.id===opponent.id);
    const lock = hunting && opponent.returnLock;
    const separate = lock && !lock.separated && runners.find(p=>p.id===lock.id);
    const large=modern && !opponent.score && runners.length+hunters.length>=7;
    const assigned=hunting && large ? targets(time,at,hunters,runners).get(opponent.id) : null;
    const available=(p,d)=>p.id!==lock?.id && !(hunting && (p.inZone || p.safeUntil>time ||
      (large && (at<p.shield || (p.time!==undefined && time-p.time>=1))))) &&
      (visible(p,d) || (team && hunting && pursuitEnabled && hunters.some(q=>{const d=distance(p,q);return q.id!==opponent.id && d<=radarRange(false,1) && canSpot(p.h,d,false,1);})));
    const unlimited=freeFlight(v,grow?"grow":"normal",opponent.it);
    const closest = gather ? null : nearest(player,hunting?runners:hunters,available);
    const mark=assigned!=null && runners.find(p=>p.id===assigned && available(p,dist(p)));
    // 目の前に別の逃走者がいるときは、遠くの担当相手より着地してタッチすることを優先。
    const near=unlimited && flyable ? (opponent.f?30:45) : 5;
    const rival=mark && (!closest || dist(closest)>near) ? mark : closest;
    if (skill.reaction && (time>=checkAt || lastSeen?.id!==rival?.id)) {
      lastSeen=rival && {id:rival.id,x:rival.x,y:rival.y,z:rival.z};
      checkAt=time+skill.reaction;
    }
    const range = rival ? dist(rival) : Infinity;
    // 増え鬼の終盤。全員で後ろを追わず、一部はワシで前方へ回り込む。
    // 進路は地上で見えていた相手の向きから予測し、隠れたら追跡をやめる。
    const flank=large && hunting && !pursuitEnabled && phase<3 && !skill.beginner && skill!==levels[0] &&
      rival && !rival.h && !rival.f && !separate;
    // 着地後はしばらく地上で追う。鬼のワシ自体には待ち時間を設けない。
    const canLaunch=flyable && (unlimited ? time-landedAt>=9 : time>=flightReady);
    // 急襲の届く距離では地上を走る。遠くの相手を追うときだけ再び乗る。
    const flightRange=flank ? 66+phase*13 : unlimited && hunting && rival && !skill.beginner ? skill.flight*.5 : skill.flight;
    // 全員が守られている間も札は取りに行ける。札が消えたらその場で待たずに離れる。
    const clearZone = hunting && !rival && runners.some(p=>(p.inZone || p.safeUntil>time) && dist(p)<25);
    const evade = !!separate || clearZone || (!hunting && range < skill.evade);
    if (skill===levels[2] && !hunting && range>4 && range<7) run.use("hide",time);
    opponent.h = run.timers.hide>time ? 1 : 0;
    // すぐ次のタッチを優先し、余裕があれば両陣営とも特別な札を取りに行く。
    // 予告直後に全員が同じ動きにならないよう、出発のタイミングをずらす。
    // 第10版では札を山分けする。自分より札に近い仲間が3人以上いたら取り分が少ないので向かわない。
    // 鬼が15m以内に来たら札をあきらめる条件（range>15）は、金の円が安全地帯でない第10版で効いてくる。
    const crowded = v>=10 && focus?.card.team &&
      (hunting ? hunters : runners).filter(p=>p.id!==opponent.id && Math.hypot(p.x-focus.card.x,p.z-focus.card.z)<Math.max(25,dist(focus.card))).length>=3;
    const rally = focus?.card.team
      ? !skill.beginner && !crowded && (focus.open || focus.seconds<9-phase*.55) &&
        dist(focus.card)<(hunting ? Math.min(240,range*.9+15) : 410) && range>15
      : !mark && focus && (focus.open || focus.seconds<=12-phase*.6-8*skill.reaction) && range>32;
    const takeSpecial = special && !run.taken.has(special.record.id) && dist(special)<Math.min(75,range*.85) && (!evade || range>22);
    const prize = !separate && (rally ? focus.card : takeSpecial ? special : null);
    const chase = hunting && !!rival && !prize && !separate;
    if (time>=refresh || prevHunt!==hunting || prevRival!==rival?.id || prevSpecial!==prize || prevEvade!==evade ||
        goal?.active===false || (goal?.record && run.taken.has(goal.record.id))) {
      refresh = time + (evade ? .6 : chase ? .65 : 1.8) + skill.reaction;
      prevHunt=hunting; prevRival=rival?.id; prevSpecial=prize; prevEvade=evade;
      goal = prize || (chase ? rival : seekCard(evade,separate ? [separate] : clearZone ? runners : hunters));
      path = goal && !opponent.f && !(canLaunch && dist(goal)>flightRange)
        && !direct(ctx,player,goal) ? routes().pathTo(player,goal) : [];
    }
    while (path.length && dist(path.at(-1))<1.9) path.pop();
    const aim = chase ? lastSeen || rival : goal;
    const flee = !hunting && range < (hunters.length>1 ? 26 : 20)*skill.dash;
    if (flee && time-fleeAt>6) fleeAt=time;
    const ready = canLaunch && !looking && !opponent.f;
    if (ready && flee && range<skill.escape && time-fleeAt>1.5+3*skill.reaction) escapeTo=escapeLanding(hunters);
    // 近くの札や相手には地上で向かう。飛行中は道に沿わず、着地の手前でワシを降りる。
    const takeoff = ready && (!!escapeTo || (!!aim && dist(aim)>flightRange));
    let destination = escapeTo || aim;
    if (flank && chase && (takeoff || opponent.f) && range>12 && Number.isFinite(rival.yaw)) {
      const lead=Math.min(48,range*.6);
      const x=aim.x-lead*Math.sin(rival.yaw), z=aim.z-lead*Math.cos(rival.yaw);
      if (Math.hypot(x-area.x,z-area.z)<area.radius-5 && !ctx.blockedAt(x,z,ctx.groundAt(x,z))) destination={x,z};
    }
    const land = !!opponent.f && (!destination || dist(destination)<(unlimited?15:12));
    const riding = !!opponent.f || takeoff;
    const high = (chase || prize) && aim.y>player.y+1 && dist(aim)<55;
    const onFoot = detour || (high ? aim : path.at(-1) || aim);
    const target = (riding ? destination : onFoot) || player;
    const d = Math.max(.1,dist(target)), x=(target.x-player.x)/d,z=(target.z-player.z)/d;
    const yaw = looking ? opponent.yaw + Math.sin((lookingUntil-time)*4)*dt : Math.atan2(-x,-z);
    if (!riding && high && time-threadStart>1.8) threadStart=time;
    // ハヤトは近くの相手が同じ札へ走るのが見えたときだけ、短く加速する。
    let contest=false;
    if (opponent.score && goal && !looking && dist(goal)<26) {
      contest=runners.some(p=>{
        if (p===opponent || !visible(p,dist(p)) || dist(p)>26) return false;
        const dx=goal.x-p.x, dz=goal.z-p.z;
        return -dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw)>.9*Math.hypot(dx,dz);
      });
      if (contest && time-sprintAt>6) sprintAt=time;
    }
    const boost = (flee && time-fleeAt<2.1*skill.dash) || (contest && time-sprintAt<.6*skill.dash) ||
      ((chase && range>4 || prize) && (time+phase)%6<3*skill.dash);
    const waiting=prize && focus && !focus.open && dist(prize)<3 && !riding;
    // 追走中はダッシュを小刻みに使い、急襲は離れた相手に向けて出す。
    const pressing=large && pursuitEnabled && chase && !riding && !high && !path.length && range<75;
    const pace=looking || waiting ? 0 : pressing && !skill.beginner ? Math.min(1,skill.pace+.1) : skill.pace;
    const input = {freeFlight:unlimited,cap:run.cap,x:x*pace,z:z*pace,yaw,now:time,windUntil:run.timers.wind,refill:run.timers.refill,previewHook:false};
    input.pursuit=pursuitEnabled && hunting && canPursue(opponent,runners,time,at);
    input.legacy = !modern;
    if (modern) input.jumps = run.jumps;
    if (modern && hunting) {
      Object.assign(input,hunterSkills(opponent,at,pursuitEnabled));
      input.swoopTap = !skill.beginner && (skill !== levels[0] || (time+phase)%30 < 1) && chase && !riding && !high && !path.length && input.pursuit &&
        !rival.h && !rival.f && !(at < rival.shield) && range > 4 && range < (team ? (large ? 22 : 14) : large ? 18 : 9) - skill.reaction*5;
      // 第10版は急襲が相手を少し追う。追っている相手が正面の範囲にいれば、その人を渡す。
      if (team && rival) input.swoopTarget=swoopMark(opponent,yaw,[rival],time,at) || undefined;
    }
    if (unlimited && opponent.airborne && !riding && time-landedAt<1.2) input.dive=true;
    if (riding) input.flightTap=takeoff || land;
    else if (!looking && !waiting) Object.assign(input,{pitch:.22,boost:boost || (pressing && range>5 && (time+phase)%6<5*skill.dash),web:high && time-threadStart<1.2,
      jump:(high && (!modern || input.jumps<=1 || (time-threadStart)%.6<.3)) || (!evade && (!chase || skill===levels[2]) && (time+phase)%4<.25),glide:high});
    const state = motion.step(dt,input,run.stats);
    if (riding && !state.flying) {
      if (unlimited) landedAt=time;
      flightReady=time+state.flightCooldown;
      escapeTo=detour=null;
      refresh=0;
    }
    Object.assign(opponent,{airborne:!state.grounded,visual:state.visual,x:player.x,y:player.y-ctx.eye,z:player.z,yaw,speed:state.speed,vy:state.vy,f:state.flying?eagle:0});
  }
  return {step,dispose:motion.dispose};
}
