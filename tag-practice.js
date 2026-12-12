// ひとりで練習する相手。通れる地点を結び、同じ移動と持久力の規則で走る。
import { AREA, newRun, randomSource } from "./tag-rules.js";
import { createTagMotion } from "./tag-motion.js";

function navigation({ groundAt, blockedAt }) {
  const step = 5, side = 59;
  const nodes = [];
  for (let i = 0; i < side * side; i++) {
    const x = AREA.x + (i % side - 29) * step, z = AREA.z + (Math.floor(i / side)-29)*step;
    if (Math.hypot(x-AREA.x,z-AREA.z)>AREA.radius-2 || blockedAt(x,z,groundAt(x,z))) continue;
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
  function closest(target) {
    let best, d = Infinity;
    for (const n of valid) {
      const r = (n.x-target.x)**2+(n.z-target.z)**2;
      if (r<d) {best=n; d=r;}
    }
    return best;
  }
  return (from, to) => {
    const start=closest(from), end=closest(to);
    const path = [];
    if (!start || !end) return path;
    const queue=[start], prev=new Map([[start,null]]);
    for (const n of queue) {
      if (n === end) break;
      for (const next of n.edges) if (!prev.has(next)) {
        prev.set(next,n); queue.push(next);
      }
    }
    if (prev.has(end)) for (let n=end;n!==start;n=prev.get(n)) path.unshift(n);
    return path;
  };
}

export function practiceRunner(ctx, opponent, cards, seed) {
  const rand = randomSource(seed);
  const player = {x:opponent.x,y:opponent.y+ctx.eye,z:opponent.z};
  const motion = createTagMotion({...ctx,scene:null,player,center:AREA,radius:AREA.radius});
  const pathTo = navigation(ctx);
  const run = newRun();
  let path=[],goal=null,refresh=0,nextThread=0,prevHunt=false;
  const dist = o => Math.hypot(player.x-o.x,player.z-o.z);
  function step(dt, time, me, hunting, hidden, gather) {
    const chase = hunting && !hidden && !gather;
    if (time >= refresh || chase !== prevHunt || !goal || (!chase && dist(goal)<4)) {
      refresh = time + (chase ? .85 : 2.8);
      prevHunt = chase;
      if (chase) goal = me;
      else {
        goal = null;
        let score = -Infinity;
        for (const c of cards) {
          if (run.taken.has(c.record.id) || c.y>ctx.groundAt(c.x,c.z)+2) continue;
          const away = gather || hidden ? 0 : Math.hypot(c.x-me.x,c.z-me.z);
          const s = Math.min(75,away)*1.25 - Math.abs(dist(c)-22) + rand()*10;
          if (s>score) {goal=c; score=s;}
        }
      }
      path = goal ? pathTo(player,goal) : [];
    }
    while (path.length && dist(path[0])<3.6) path.shift();
    const target = (chase && dist(me)<8 ? me : path[0] || goal) || player;
    const d = Math.max(.1,dist(target)), x=(target.x-player.x)/d,z=(target.z-player.z)/d;
    const yaw = Math.atan2(-x,-z);
    const high = chase && me.y>player.y+1 && dist(me)<55;
    if (high && time>nextThread+1.8) nextThread=time;
    const state = motion.step(dt,{x,z,yaw,pitch:.22,boost:chase && dist(me)>4 && time%6<3,
      web:high && time-nextThread<1.2,jump:high || time%4<.25,glide:high},run.stats);
    Object.assign(opponent,{x:player.x,y:player.y-ctx.eye,z:player.z,yaw,speed:state.speed,vy:state.vy});
    for (const c of cards) if (dist(c)<3.8*run.stats.insight && Math.abs(c.y-opponent.y)<4) run.collect(c.record);
    opponent.n = run.taken.size;
  }
  return {step,dispose:motion.dispose};
}
