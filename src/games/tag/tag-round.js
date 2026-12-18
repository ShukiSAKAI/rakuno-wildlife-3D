// 対戦は中継が確定した時刻で役割を切り替える。練習も同じ時刻と配点で扱う。
import { rankRows, scoreRow, returnLock, updateReturnLock, catchValue } from "./tag-match.js";
import { newRun, touching } from "./tag-rules.js";

// v は試合の決まりの版。第10版からタッチの点と鬼の時間の点を使う。
export function makeRound(players, onis, rule, duration, v = 9) {
  const members = players.map(p => ({
    ...p, it:onis.includes(p.id), initial:onis.includes(p.id), run:newRun(duration),
    catches:0, catchPoints:0, escaped:0, since:0, shield:0,
  }));

  // at と since は追跡開始からのミリ秒。位置送信の間隔や描画速度で点が変わらないようにする。
  function change({onis, initial, at, by, target, shield, value: sent}) {
    // 役割を切り替える前に、捕まった人が逃げ続けた時間を読む。中継が点を送ってきたら、それを使う。
    const victim = by && members.find(p => p.id === target && !p.it);
    const value = Number.isInteger(sent) ? sent : victim ? catchValue(at - victim.since) : 0;
    for (const p of members) {
      const next = onis.includes(p.id);
      if (initial) p.initial = initial.includes(p.id);
      if (p.it !== next) {
        if (!p.it) p.escaped += at - p.since;
        p.it = next;
        p.since = at;
        p.lastCatch = null;
        p.returnLock = rule === "normal" && p.id === target && by ? returnLock(by,at) : null;
      }
      if (p.id === by) { p.catches++; p.catchPoints += value; p.lastCatch = at; p.lastValue = value; }
      if (p.id === by || p.id === target) p.shield = at + shield;
    }
  }
  function row(p,at) {
    const {id,run,it,initial,catches} = p;
    const ms = Math.floor(p.escaped + (it ? 0 : Math.max(0,at-p.since)));
    return scoreRow({id,ms,n:run.taken.size,unique:run.species.size,catches,initial,it,
      ...(v >= 10 ? {catchPoints:p.catchPoints, itMs:Math.max(0, at - ms)} : {}),
      ...(p.targetPoints ? {targetPoints:p.targetPoints} : {}),
      ...(p.prizePoints ? {prizePoints:p.prizePoints} : {})});
  }
  function standings(at,reason) {
    return rankRows(members.map(p=>row(p,at)),rule,reason);
  }
  function updateLocks(at) {
    for (const p of members) {
      if (!p.returnLock) continue;
      const q = members.find(q=>q.id === p.returnLock.id);
      if (!q) p.returnLock = null;
      else updateReturnLock(p, Math.hypot(p.x-q.x, p.y-q.y, p.z-q.z), at);
    }
  }
  function practiceTags(at,now=at/1000) {
    updateLocks(at);
    // 直前のタッチに関わっていない組は、そのまま追いかけられる。
    for (const by of members) {
      if (!by.it || by.inZone || by.f || at < by.shield) continue;
      const target = members.find(p=>!p.it && !p.inZone && !(p.safeUntil>now) && !p.f &&
        p.id!==by.returnLock?.id && at>=p.shield && touching(by,p));
      if (!target) continue;
      const onis = members.filter(p=>p.it && (p!==by || rule==="grow")).map(p=>p.id);
      onis.push(target.id);
      change({onis,at,by:by.id,target:target.id,shield:3000});
      if (onis.length === members.length) return true;
    }
    return false;
  }
  return {members,change,row,standings,practiceTags,updateLocks};
}
