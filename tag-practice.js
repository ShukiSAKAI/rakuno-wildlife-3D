// ひとりで練習する相手。通れる地点を結び、同じ移動と持久力の規則で走る。
import { AREA, randomSource } from "./tag-rules.js";
import { createTagMotion } from "./tag-motion.js";
import { nextCard } from "./race.js";

const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const visible = (p,d) => !p.h || d<=4;

function navigation({ groundAt, blockedAt, eye }, center=AREA) {
  const step = 5, side = 59;
  const nodes = [];
  for (let i = 0; i < side * side; i++) {
    const x = center.x + (i % side - 29) * step, z = center.z + (Math.floor(i / side)-29)*step;
    if (Math.hypot(x-center.x,z-center.z)>AREA.radius-2) continue;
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
    // 同じ道の上で5m刻みの格子に吸い寄せられないよう、直進できる区間はそのまま走る。
    const steps = Math.ceil(distance(from,to)/1.5);
    // 屋上まで登ったときは、同じ屋上にいる相手を地上に降りて追いかけない。
    const feet = Math.min(from.y-eye,to.y ?? -Infinity);
    let clear = true;
    // 壁際で走り出すときは最初の一歩から調べる。
    for (let i=.25;i<steps;i++) {
      const x = from.x+(to.x-from.x)*i/steps, z = from.z+(to.z-from.z)*i/steps;
      if (blockedAt(x,z,Math.max(feet,groundAt(x,z)))) { clear=false; break; }
    }
    if (clear) return path;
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
  return { valid, pathTo, avoid };
}

function nearest(player, rivals) {
  let best = null, range = Infinity;
  for (const p of rivals) {
    const d = distance(player,p);
    if (d<range && visible(p,d)) {best=p; range=d;}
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

// 通れる道と地上の札は全員で共有する。移動・持久力・拾った札は一人ずつ管理する。
export function createPractice(ctx, cards, seed, area=AREA) {
  // 全域を一度に調べず、練習相手が走る周辺だけに経路を引く。
  let center=AREA, nav=navigation(ctx);
  function route(from, to) {
    if (area!==AREA && distance(from,center)>90) {
      center={x:from.x,z:from.z};
      nav=navigation(ctx,center);
    }
    return nav.pathTo(from,to);
  }
  const groundCards = cards.filter(c=>!c.special && c.y<=ctx.groundAt(c.x,c.z)+2);
  const seeds = randomSource(seed);
  return (opponent,run) => runner(ctx,{valid:nav.valid,pathTo:route,avoid:p=>nav.avoid(p)},groundCards,opponent,run,randomSource(seeds()*2**32),area);
}

function runner(ctx, nav, cards, opponent, run, rand, area) {
  const player = {x:opponent.x,y:opponent.y+ctx.eye,z:opponent.z};
  const motion = createTagMotion({...ctx,scene:null,player,center:area,radius:area.radius});
  const phase = rand()*6;
  let path=[],goal=null,refresh=0,threadStart=-Infinity,prevRival,prevHunt,prevEvade,prevSpecial;
  const dist = o => distance(player,o);
  let skip, detour, stopped=0, seen=0, lookingUntil=0;
  function seekCard(evade,hunters) {
    if (opponent.score) return nextCard(cards,opponent,false,skip);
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
        for (const p of hunters) if (visible(p,dist(p))) safe=Math.min(safe,Math.hypot(p.x-x,p.z-z));
        value += 2*safe;
      }
      if (value>score) {best=c; score=value;}
    }
    for (const c of cards) if (!run.taken.has(c.record.id)) consider(c,8);
    // 札を取り尽くした所や追い詰められた所にも逃げ道を残す。
    if (evade) for (const n of nav.valid) {
      if (Math.abs(player.x-n.x)<30 && Math.abs(player.z-n.z)<30) consider(n,0);
    }
    return best;
  }
  function step(dt,time,{runners,hunters,gather,special}) {
    // ハヤトは札を拾うと少し見回してから次へ向かう。立ち止まった分も試合時間に含める。
    if (opponent.score && opponent.score.n!==seen) {
      seen=opponent.score.n;
      lookingUntil=time+1.5;
      stopped=0;
      skip=detour=null;
    }
    const looking=time<lookingUntil;
    // 塀などで行き詰まったら、一度ほかの札へ向かう。
    if (opponent.score && !looking && (goal || detour)) {
      stopped=opponent.speed<1 ? stopped+dt : 0;
      if (stopped>.6) {
        nav.avoid(player);
        skip=goal;
        detour=awayFromWall(ctx,player,opponent.yaw);
        stopped=0;
      }
      if (detour && dist(detour)<1.9) { detour=null; refresh=0; }
      if (skip && (!skip.active || goal && !goal.active)) skip=null;
    }
    const hunting = !gather && hunters.some(p=>p.id===opponent.id);
    const rival = gather ? null : nearest(player,hunting?runners:hunters);
    const range = rival ? dist(rival) : Infinity;
    const evade = !hunting && range < 35;
    // すぐ次のタッチを優先し、余裕があれば両陣営とも特別な札を取りに行く。
    const prize = !!special && !run.taken.has(special.record.id) && dist(special)<Math.min(75,range*.85);
    const chase = hunting && !!rival && !prize;
    if (time>=refresh || prevHunt!==hunting || prevRival!==rival?.id || prevSpecial!==prize || prevEvade!==evade ||
        goal?.active===false || (goal?.record && run.taken.has(goal.record.id))) {
      refresh = time + (chase || evade ? .65 : 1.8);
      prevHunt=hunting; prevRival=rival?.id; prevSpecial=prize; prevEvade=evade;
      goal = prize ? special : chase ? rival : seekCard(evade,hunters);
      path = goal ? nav.pathTo(player,goal) : [];
    }
    while (path.length && dist(path.at(-1))<1.9) path.pop();
    const aim = chase ? rival : goal;
    const high = (chase || prize) && aim.y>player.y+1 && dist(aim)<55;
    const target = detour || (high ? aim : path.at(-1) || aim) || player;
    const d = Math.max(.1,dist(target)), x=(target.x-player.x)/d,z=(target.z-player.z)/d;
    const yaw = looking ? opponent.yaw + Math.sin((lookingUntil-time)*4)*dt : Math.atan2(-x,-z);
    if (high && time-threadStart>1.8) threadStart=time;
    // 鬼が増えたら挟まれる前に加速する。最初の一人を追う間は初心者にも追いつく余地を残す。
    const flee = evade && range < (hunters.length>1 ? 26 : 12);
    const boost = (chase && range>4 || flee || prize) && (time+phase)%6<3;
    const state = motion.step(dt,looking ? {x:0,z:0,yaw,pitch:0} : {x,z,yaw,pitch:.22,boost,
      web:high && time-threadStart<1.2,jump:high || (time+phase)%4<.25,glide:high},run.stats);
    Object.assign(opponent,{x:player.x,y:player.y-ctx.eye,z:player.z,yaw,speed:state.speed,vy:state.vy});
  }
  return {step,dispose:motion.dispose};
}
