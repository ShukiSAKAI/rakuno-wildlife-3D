import { advance, nextGoal, placeRace, playRace, randomOrder, slotsFor, isPaired, joinRace, chooseSlot, put, completed } from "./bingo.js";
import { myRound, playAction, startGame } from "./party.js";
import { keepLines } from "./storage.js";

export function createPlay(ctx) {
  const {state,archive,ui,save}=ctx;
  let choice=false, sent=null, inspect=null;
  // 見比べるボタンは盤に残す。別の写真を閉じるたびに前の二枚を開き直さない。
  function compareCollision(){
    if (!inspect || inspect.round!==current()?.id) return;
    inspect.shown=true;
    ctx.go("bingo/collision");
  }
  const team=()=>ctx.live?.round && state.paused!==ctx.live.round.id ? ctx.live.round : null;
  const own=()=>state.mine ? myRound(state.mine,"me",archive.byId) : null;
  const current=()=>team() || (state.active==="mine" ? own() : null);
  const user=()=>team() ? ctx.net()?.myId : "me";
  const hand=()=>team()?state.teamHand:state.hand;
  const pending=()=>current()?.mode==="race" ? current().pending : hand().pending;
  const held=()=>hand().hold;
  const localRecords=()=>archive.visible().filter(o=>ctx.available(o));
  function checkHand(h,r) {
    for (const key of ["pending","hold"]) {
      if (!h[key]) continue;
      const o=archive.byId.get(h[key]);
      if (!o || !slotsFor(r.card,o).length || (r.mode==="duo" && r.photo && r.photo!==o.id)) h[key]=0;
    }
    if (h.hold===h.pending) h.hold=0;
  }
  function achievement(r,announce=true) {
    if (!r) return;
    if (r.mode!=="pair") r.card.photos.forEach((id,i)=>{
      if (id>0 && r.card.placed[i]===user() && state.seen[id]) ctx.keepBingoPhoto?.(archive.item(id));
    });
    const fresh=keepLines(state,r);
    if(fresh.length&&team())ctx.stampAction?.("teamBingo",fresh.length);
    if (fresh.length && announce) ui.showToast(fresh.length>1 ? "一枚で"+fresh.length+"列！　交点の写真を記念切手にしたよ" : "一列そろったよ。散歩日記に三枚を並べました",3800);
  }
  function selectBoard(which) {
    state.paused=which==="team" ? "" : ctx.live?.round?.id || "";
    if (which!=="team") state.active=which;
    sent=null;inspect=null;choice=false;ctx.hint=false;
    save();
  }
  function start(mode,online,fixed,area) {
    if (online) return ctx.send("start",{mode,round:ctx.live?.round?.id,fixed,area});
    const seed=Math.floor(Math.random()*0x100000000);
    const r=startGame({id:Date.now().toString(36)+"-"+seed,mode,seed,fixed,area},localRecords(),["me","shiori"]);
    if (!r) { ctx.notice("お題に合う写真が足りません。設定で「すべての記録」にするか、お題を選び直してください。"); return; }
    state.mine=r;
    state.hand={};
    selectBoard("mine");
    ctx.go("bingo");
  }
  function receive(prev,m) {
    const r=m.round;
    if (!r) return;
    const first=prev?.round?.id!==r.id;
    if (first && state.lastTeam?.id!==r.id) {
      state.teamHand={};
      state.paused="";
      inspect=null;choice=false;ctx.hint=false;
    }
    if(isPaired(r.mode) && state.lastTeam?.id===r.id && state.lastTeam.edition!==r.edition){
      state.teamHand={};ctx.hint=false;sent=null;choice=false;
    }
    state.lastTeam=r;
    state.lastUser=ctx.net()?.myId || "";
    if (sent && (sent.round!==r.id || r.card.photos.includes(sent.id) || (r.mode==="pair" && prev?.round?.turn!==r.turn) ||
        (r.mode==="race" && r.used.includes(sent.id)))) {
      if (state.teamHand.pending===sent.id) state.teamHand.pending=0;
      sent=null;
    }
    // 相手も同時に見つけて、置き場所を選んでいる間に最後の候補が埋まった場合。
    if (!first && team() && ["shared","event"].includes(r.mode)) {
      for (const id of [state.teamHand.pending,state.teamHand.hold]) {
        const o=archive.item(id);
        if (!o || r.card.photos.includes(id) || slotsFor(r.card,o).length) continue;
        const slot=slotsFor(prev.round.card,o).find(i=>r.card.photos[i]);
        if (slot!==undefined) {
          inspect={id,slot,round:r.id,shown:ctx.detailId!==id};
          if (inspect.shown && !ctx.bookOpen()) ui.showToast("同じマスに二枚届いたよ。盤で見比べられます",3000);
        }
      }
    }
    checkHand(state.teamHand,r);
    if (team()) {
      achievement(r,!first);
      if (first && !ctx.bookOpen()) ui.showToast("班の遊びが始まりました。野帳の「ビンゴ」を開いてみよう",3000);
      if (!first && isPaired(r.mode) && r.turn!==prev.round.turn) {
        const role=r.role==="photo"?"写真係":"地図係";
        ui.showToast(!r.searching?"全部見つけたよ！":r.role===prev.round.role?"正解！　そのまま"+role+"を続けよう":"正解！　次は"+role+"だよ",2700);
      }
      if (r.mode==="race" && r.pending && prev?.round?.pending!==r.pending) {
        if (r.pending===ctx.detailId) choice=true;
        else if (!ctx.bookOpen()) ui.showToast("三列勝負に新しい一枚。野帳で置き場所を選べるよ",2800);
      }
    }
    save();
  }
  function failure(m) {
    if(m.round && m.round!==ctx.live?.round?.id)return;
    if(m.id && m.round && ["near","missing","other","used"].includes(m.why)){
      const h=state.teamHand;
      if(h.pending===m.id){h.pending=0;choice=false;}
      if(h.hold===m.id)h.hold=0;
      save();
      if(team() && ctx.bookOpen() && ctx.route==="bingo")ctx.refresh();
    }
    if (!sent || sent.round!==team()?.id || (m.id && m.id!==sent.id)) return;
    if (m.why==="choose" && archive.item(m.id)) {
      state.teamHand.pending=m.id; choice=true;
      if (!ctx.detailId) afterClose();
    }
    if (m.why==="full" && archive.item(m.id)) {
      inspect={id:m.id,slot:m.slot??sent.slot,round:sent.round};
      if (ctx.bookOpen()) compareCollision();
      else if (!ctx.detailId) afterClose();
    }
    sent=null;
    save();
  }
  function publish(action,data={}) {
    const r=team();
    if (!r) return false;
    const ok=ctx.send(action,{round:r.id,...data});
    if (ok && action==="find") sent={...data,round:r.id};
    return ok;
  }
  // 一人の三列勝負は同じ写真を両方の盤に配る。交互に一枚ずつ持ち寄る。
  function shioriTurn() {
    const r=state.mine;
    if (r.mode!=="race" || r.winners.length || r.race.me.pending || !(r.turn%2)) return;
    const cards=localRecords().filter(o=>!r.used.includes(o.id) && slotsFor(r.race.shiori.card,o).length);
    const o=randomOrder(cards,r.seed+r.turn)[0];
    if (o) playRace(r,o,archive.byId,["shiori"]);
  }
  function submit(id,slot) {
    const r=current(), o=r?.mode==="race" ? archive.byId.get(id) : archive.item(id);
    if (!o || !r) return;
    if (team()) {
      const cmd=r.mode==="race" && r.pending===id ? "place" : "find";
      if (!publish(cmd,{id,slot}))return;
    } else {
      const game=state.mine;
      if (r.mode==="race") {
        if (!placeRace(game,"me",slot,archive.byId)) return;
        shioriTurn();
      } else if (!advance(game,o,slot,"me",localRecords())) {
        ui.showToast("もう一枚、手がかりに合う写真を探してみよう",2000);
        return;
      }
      if (r.mode==="pair") ui.showToast("正解！　先輩と役割を交代しよう",3000);
      else if (r.mode!=="race") ui.showToast("「"+o.name+"」を盤に置いたよ",2000);
      achievement(own());
    }
    if (!team())checkHand(state.hand,r);
    if (pending()) choice=true;
    save();
  }
  function offer(o) {
    const r=current();
    if (!r || !archive.item(o.id) || r.winners?.length) return false;
    const cells=slotsFor(r.card,o);
    if (r.mode==="race") {
      if (r.pending) {choice=true;return true;}
      if (r.waitMs!=null) return true;
      if (team()) publish("find",{id:o.id});
      else if (playRace(state.mine,o,archive.byId,["shiori"])) {
        shioriTurn();
        achievement(own());
        choice=!!pending();
        save();
      }
      return true;
    }
    if (isPaired(r.mode)) {
      if (team()) {publish("find",{id:o.id});return true;}
      if (state.mine.goal!==o.id) {
        ui.showToast("手がかりと少し違うみたい。別の写真も見てみよう",2300);
        return true;
      }
      if (r.mode==="pair") {submit(o.id,0);return true;}
    }
    if (!cells.length) return true;
    if (cells.length===1) submit(o.id,cells[0]);
    else {
      const h=hand();
      const held=h.hold && h.hold!==o.id ? h.hold : (h.pending!==o.id ? h.pending : 0);
      if (team() && !publish("reserve",{id:o.id,held}))return true;
      h.hold=held || 0;
      h.pending=o.id;
      choice=true;
      save();
    }
    return true;
  }
  function afterClose() {
    const ask=choice && pending();
    choice=false;
    if (ask && !ctx.bookOpen() && ctx.canOpen()) ctx.go("bingo");
    else if (inspect && !inspect.shown && !ctx.bookOpen() && ctx.canOpen()) compareCollision();
  }
  function act(cmd,v) {
    const r=current(), i=Number(v);
    if (cmd==="mode") {
      if (v==="setup") return ctx.go("bingo/setup");
      selectBoard(v); ctx.go("bingo"); return;
    }
    if (!r) return;
    if (cmd==="compareSlot" && inspect) return compareCollision();
    if ((cmd==="place" || cmd==="autoPlace") && pending()) {
      if (cmd==="autoPlace" && r.mode!=="race")return;
      if(cmd==="autoPlace" && team()) publish("place",{id:pending(),slot:-1});
      else submit(pending(),cmd==="autoPlace" ? chooseSlot(r.card,archive.byId.get(pending())) : i);
      choice=false;
      ctx.go("bingo");return;
    }
    if (cmd==="slot") return ctx.go("bingo/slot",i);
    if (cmd==="discard" && r.mode!=="race"){
      hand().pending=0;choice=false;save();ctx.go("bingo");return;
    }
    if (cmd==="hold" || cmd==="recall") {
      const h=hand();
      [h.hold,h.pending]=[h.pending,h.hold];
      choice=false;
      save();
      if (!h.pending) ctx.close(); else ctx.go("bingo");
      return;
    }
    if (cmd==="hint") { ctx.hint=true;ctx.refresh(); }
    if (["aim","question","clue","nextGoal"].includes(cmd)) {
      if (team()) publish(cmd,{slot:i,choice:i});
      else {
        if (cmd==="nextGoal") {
          nextGoal(state.mine,localRecords());
          state.hand={};
        }
        else {
          const err=playAction(state.mine,"me",{action:cmd,slot:i,choice:i,round:r.id},archive,["me","shiori"]);
          if (err) return;
          achievement(own());
        }
        save();
      }
      ctx.hint=false;
      ctx.go("bingo");
    }
  }
  function inherit() {
    const r=state.lastTeam;
    if (!r || r.winners?.length || ctx.live?.round) return;
    const game={id:r.id,mode:r.mode,turn:r.turn,card:structuredClone(r.card),
      players:["me","shiori"],seed:82,race:{},clues:[],winners:[],used:[...(r.used||[])]};
    const pick=game.card.pencils[state.lastUser];
    game.card.pencils=pick===undefined ? {} : {me:pick};
    for(const [i,author] of Object.entries(game.card.placed)) {
      if (author===state.lastUser)game.card.placed[i]="me";
    }
    if (isPaired(game.mode)) {
      if (r.photo && archive.item(r.photo)) game.goal=r.photo;
      else nextGoal(game,localRecords());
      const turns=game.mode==="pair" ? game.turn:completed(game.card).length;
      if ((r.role==="map")!==!!(turns%2))game.players.reverse();
    }
    if (game.mode==="race") {
      game.race.me={card:game.card,pending:r.pending};
      joinRace(game,"shiori");
      const other=game.race.shiori.card;
      // 合流前の手を先輩の盤にも配る。ここで勝負は決めず、次の写真から再開する。
      for(const id of game.used) {
        const o=archive.byId.get(id), next=chooseSlot(other,o);
        if (next===undefined)continue;
        const copy=structuredClone(other);
        if (put(copy,next,o,"shiori") && completed(copy).length<3) put(other,next,o,"shiori");
      }
    }
    state.mine=game;
    state.hand={...state.teamHand};
    checkHand(state.hand,game);
    selectBoard("mine"); ctx.go("bingo");
  }
  return {current,team,own,user,pending,held,offer,submit,afterClose,start,act,receive,failure,inherit,
    get collision(){return inspect?.round===current()?.id?inspect:null;},resetCollision(){inspect=null;},selectBoard};
}
