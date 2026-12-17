// 班に送るのは観察番号と決まった選択肢だけ。地図係と写真係は一方の情報だけ受け取る。
import { completed, roleFor, isPaired, advance, playRace, placeRace, settleRace, slotsFor, nextGoal, joinRace, createRound, rangeFor, chooseSlot } from "./bingo.js";

export const MOODS = ["誰でも歓迎！","見学したい","今はひとりで","一緒に生き物さがし","対戦したい！","のんびり散歩中"];
export const PURPOSES = ["出発","途中合流","解散"];
export const REPLIES = ["向かう","あとで見る","今回は見送り"];
export const CLUES = ["北へ行こう","南へ行こう","東へ行こう","西へ行こう","近くを探そう","鳥のようだよ","草木に注目","虫を探そう","ほかの写真も見よう","ここで待つね"];
export const FOCUS = ["色","形","模様","背景","枝先","動き"];
export const VISITS = ["中央館周辺","南西エリア","北の圃場","学内全域"];
export const isIndex = (i, list) => Number.isInteger(i) && i>=0 && i<list.length;
export const NEAR = 35;
export const MAX_NOTES = 32;
export const TICKET_MS = 30 * 60 * 1000;

// 入室と再接続では班の全体を受信。それ以降は同じ接続から届く変更だけを反映する。
// 以前の控えには触れず、着信の判定・写真を同時に置いた場合の判定に使えるようにする。
export function mergeWalk(prev, m) {
  if (m.event==="state") return m;
  if (m.event!=="change" || !prev || m.g!==prev.g) return null;
  if (m.note) {
    const notes=prev.notes.slice(), i=notes.findIndex(n=>n.id===m.note.id);
    if(i>=0)notes[i]=m.note;
    else if(notes.length<MAX_NOTES)notes.push(m.note);
    return {...prev,notes};
  }
  for (const key of ["round","flag","route"]) if (Object.hasOwn(m,key)) return {...prev,[key]:m[key]};
  return null;
}
export const seatFor = (sizes, capacity, target) => {
  if (isIndex(target,sizes) && sizes[target]<capacity) return target;
  const smallest=Math.min(...sizes);
  return smallest<capacity ? sizes.indexOf(smallest) : -1;
};

export function startGame(spec, records, users) {
  const {mode,fixed=[],area=-1,id,seed} = spec;
  if (mode==="event" && (!Array.isArray(fixed) || fixed.length!==3 || !Number.isInteger(area) || area<0 || area>3)) return null;
  return createRound({mode,id,seed,records,players:users,...(mode==="event" ? {fixed,area} : {})});
}
// 三列目の写真で同着を決める。端末の時計や、誰が次の写真に先に触ったかには左右されない。
function lastMove(round,byId,now){
  const rows=round.players.map(id=>round.race[id]).filter(Boolean);
  if (round.winners.length || !rows.some(row=>row.pending) || !rows.some(row=>completed(row.card).length>=3)){
    delete round.finishAt;
    return;
  }
  round.finishAt ||= now+20000;
  if (now>=round.finishAt) {
    settleRace(round,byId);
    delete round.finishAt;
  }
}
export function syncPlayers(round, users, byId, now=Date.now()) {
  // 空いた担当に新しい人が入る。残った一人の役割は維持する。
  const kept = round.players.map(id=>users.includes(id) ? id : null);
  for (const id of users) if (!kept.includes(id)) {
    const i=kept.indexOf(null);
    if (i<0) kept.push(id); else kept[i]=id;
  }
  round.players=kept;
  if (round.mode==="race") {
    // 返事待ちの人が抜けても、残った人の三列目を次の写真まで保留しない。
    for(const [id,row] of Object.entries(round.race)) {
      const o=row.pending && !users.includes(id) && byId?.get(row.pending);
      if(o)placeRace(round,id,chooseSlot(row.card,o),byId);
    }
    for (const id of users) {
      if (!round.race[id] && Object.keys(round.race).length>=8) {
        const out = Object.keys(round.race).find(other=>!users.includes(other));
        if (out) delete round.race[out];
      }
      joinRace(round,id);
    }
    if(byId)lastMove(round,byId,now);
  }
}
export function myRound(r, user, byId, now=Date.now()) {
  if (!r) return null;
  const out = {id:r.id,mode:r.mode,card:r.card,turn:r.turn};
  if (r.mode==="race") {
    out.card=r.race[user]?.card || r.card;
    out.pending=r.race[user]?.pending || 0;
    out.scores=Object.entries(r.race).filter(([id])=>r.players.includes(id)).map(([id,row])=>[id,completed(row.card).length]);
    out.winners=r.winners;
    out.used=r.used;
    out.recent=r.used.at(-1);
    if (out.pending) out.pendingMedia=byId.get(out.pending)?.media;
    if (out.recent) out.recentMedia=byId.get(out.recent)?.media;
    if(r.finishAt)out.waitMs=Math.max(0,Math.min(20000,r.finishAt-now));
  }
  if (isPaired(r.mode)) {
    const goal = byId.get(r.goal);
    out.edition=r.edition;
    out.role=roleFor(r,user);
    out.alone=r.players.filter(Boolean).length===1;
    out.clues=r.clues;
    if (goal) {
      if (out.role==="photo" || out.alone) { out.photo=goal.id;out.photoMedia=goal.media; }
      if (out.role==="map" || out.alone) out.zone=rangeFor(goal);
      out.searching=true;
    }
  }
  return out;
}

export function playAction(r, user, cmd, archive, users, now=Date.now()) {
  const {action,slot,id}=cmd;
  const o=archive.byId.get(id);
  if (!r || cmd.round!==r.id) return "changed";
  if (action==="clue" && isPaired(r.mode) && isIndex(cmd.choice,CLUES)) {
    r.clues=[...r.clues.slice(-3),[user,cmd.choice]];
    return "";
  }
  if (action==="nextGoal" && isPaired(r.mode)) {
    nextGoal(r,archive.all);
    return "";
  }
  if (r.mode==="race") {
    if (r.winners.length) return "finished";
    if (r.finishAt && now>=r.finishAt) {
      lastMove(r,archive.byId,now);
      if(r.winners.length)return "";
    }
    if (action==="place") {
      if (!o || r.race[user]?.pending!==id) return "changed";
      const target=slot===-1?chooseSlot(r.race[user].card,o):slot;
      if (!placeRace(r,user,target,archive.byId))return "changed";
    } else if (r.finishAt) return "last";
    else if (action==="find" && o) {
      if(!playRace(r,o,archive.byId,Object.keys(r.race).filter(id=>!users.includes(id))))return "used";
    } else return "invalid";
    lastMove(r,archive.byId,now);
    return "";
  }
  if (action==="aim" && r.mode!=="pair" && isIndex(slot,r.card.cells) && !r.card.photos[slot]) {
    if (r.card.pencils[user]===slot) delete r.card.pencils[user];
    else r.card.pencils[user]=slot;
    return "";
  }
  if (action==="question" && r.mode==="event") return advance(r,null,slot,user,archive.all) ? "" : "changed";
  if (action!=="find" || !o) return "invalid";
  if (isPaired(r.mode) && id!==r.goal) return "other";
  // 同時に同じマスを選んだら、残った候補を本人に返す。
  if (r.mode!=="pair") {
    const options = slotsFor(r.card,o);
    if (!options.length) return r.card.photos.includes(o.id) ? "used" : "full";
    if (!options.includes(slot) && options.length>1) return "choose";
    if (!advance(r,o,options.includes(slot) ? slot : options[0],user,archive.all)) return "changed";
  } else if (!advance(r,o,0,user,archive.all)) return "changed";
  return "";
}

export function addNote(notes, o, parent, user, byId) {
  if (!o || notes.some(n=>n.id===o.id)) return "duplicate";
  if (notes.length>=MAX_NOTES) return "inbox";
  if (parent && (!notes.some(n=>n.id===parent) || !o.taxonId || byId.get(parent)?.taxonId!==o.taxonId)) return "invalid";
  notes.push({id:o.id,media:o.media,from:user,parent:parent||0,replies:{}});
  return "";
}

export function targetNotice(o, wanted, card, user) {
  if (!o) return false;
  if (wanted.includes(o.name)) return true;
  const aim=card?.pencils?.[user];
  if (aim==null) return false;
  return slotsFor(card,o).some(i=>i===aim || Math.floor(i/3)===Math.floor(aim/3) || i%3===aim%3 ||
    (i%4===0 && aim%4===0) || ([2,4,6].includes(i) && [2,4,6].includes(aim)));
}
