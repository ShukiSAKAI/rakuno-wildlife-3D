import {makeField} from "../games/tag/tag-rules.js";
import {attachRecords} from "../games/race.js";
import {planPrizes,activePrizes,prizeNow} from "../games/tag/tag-prize.js";
import {createTagWorld} from "../games/tag/tag-world.js";

export function watchField(opts,tape,rows,huntRules){
  const {area:areaId,seed,rule,duration,size}=tape;
  const hunt=rule==="hunt", v=tape.v??(hunt?7:9);
  // 過去の再生記録は選手の動きを残し、別の札だけを重ねない。
  if(hunt && !huntRules.sameHuntDeck(tape))return null;
  const field=hunt?huntRules.makeHunt(seed,areaId):makeField({...opts,seed,areaId,v,avoid:opts.avoid()});
  const {cards}=field;
  if((!tape.practice&&cards.length!==size) || (!hunt&&!field.complete))return null;
  if(hunt)attachRecords(cards,opts.records,opts.avoid());
  const plan=planPrizes({areaId,rule,duration,v,seed,cards,players:rows});
  const world=createTagWorld({...opts,cards,hunt});
  const initial=cards.map(c=>c.active), taken=new Map(), empty=new Set();
  let cursor=0,lastJump,followed;
  function show(me,frame,dt){
    if(cursor>frame.n||tape.practice&&followed!==me.id){
      followed=me.id;
      cursor=0;taken.clear();
      cards.forEach((c,i)=>Object.assign(c,{active:initial[i],taken:false,claimed:false,picked:null,lastSize:null}));
    }
    while(cursor<frame.n){
      const [id,slot]=tape.picks[cursor++];
      if(tape.practice&&id!==me.id)continue;
      const c=cards[slot];
      if(!c)continue;
      if(hunt)huntRules.takeHunt(field,huntRules.newHuntScore(),slot);
      else if(c.record){
        if(!taken.has(id))taken.set(id,new Set());
        taken.get(id).add(c.record.id);
      }
      if(c.prize)c.claimed=true;
    }
    const live=hunt?[]:activePrizes(plan,frame.ms);
    const center=me.free?{...me,...opts.camera.position}:me;
    world.showCards(center,{stats:{insight:1},taken:taken.get(me.id)||empty},performance.now()/1000,false,hunt?prizeNow(plan,frame.ms):null,live);
    const [,progress=-1,jump]=me.visual||[];
    world.wind(me,{flying:me.f,swooping:progress>=0,swoopProgress:Math.max(0,progress)/100,
      swoopYaw:me.yaw,airJump:lastJump===jump?0:jump},dt);
    lastJump=jump;
  }
  return {...world,show};
}
