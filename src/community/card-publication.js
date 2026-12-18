// 端末と中継の両方が使う。プロフィールを開いたときの見本と、相手に渡すものを分ける。
import {profileExtras,shareOptions} from "./activity.js";
import {cleanTitle} from "../exploration/records.js";

// 表示名や自由記述を送らず、端末側で同じ称号を引くための番号。実績の増減や並び順に依存しない。
export function awardNumber(key){
  let n=0;
  for(let i=0;i<key.length;i++)n=(Math.imul(n,31)+key.charCodeAt(i))>>>0;
  return n;
}
export function findAward(rows,ticket){
  if(!Number.isSafeInteger(ticket))return "";
  return rows.find(r=>awardNumber(r.id)===ticket)?.title||"";
}
export function cardFor(raw,fields){
  const options=shareOptions(fields), safe=profileExtras(raw);
  const out={scene:safe.scene,pose:safe.pose,pattern:safe.pattern,color:safe.color,hello:safe.hello};
  if(options.look)out.buddy=safe.buddy;
  for(const k of ["cover","count","records","rank","volumes","outings"])if(options[k])out[k]=safe[k];
  if(options.rank)out.named=safe.named;
  if(options.title)out.award=safe.award;
  if(options.favorite){out.photos=safe.photos;out.favorite=safe.photos?.[0]?.[0];}
  if(options.badges){out.pins=safe.pins;out.badges=safe.badges;}
  if(options.skills){out.skills=safe.skills;out.levels=safe.levels;out.field=safe.field;}
  return profileExtras(out);
}

// 「同じ班」は別の通知。古い中継につないだ場合も公開通知に入れない。
// 公開プロフィールは中継に残るが、班限定の追加情報は保存せず、その場の班員へだけ届ける。
export function profilePost({profile,fields,raw,group,hasGroupCards,hide=false}){
  const options=shareOptions(fields);
  const everyone=options.access==="all";
  const sheet=options.access==="self"?{}:cardFor(raw,options);
  if(hide)delete sheet.award;
  const title=options.title&&!hide&&sheet.award==null?cleanTitle(profile.title):"";
  const publicCard={t:"p",name:profile.name,style:options.look?profile.style:"junkan",
    title:everyone?title:"",extras:everyone?sheet:{}};
  const privateCard=hasGroupCards&&group&&options.access==="group"?{t:"pg",g:group,title,extras:sheet}:null;
  return {publicCard,privateCard};
}
export function teamCard(m,member){
  if(!member?.id||!member.group||m?.g!==member.group)return null;
  return {t:"pg",id:member.id,g:member.group,title:cleanTitle(m.title),extras:profileExtras(m.extras)};
}
export const cardLimit=1024;
export const withinLimit=raw=>raw.length<=cardLimit&&new TextEncoder().encode(raw).length<=cardLimit;

// 新しい班員に再送。公開先を狭めたら、新しい内容か空の通知で表示を取り消す。
export function publishCards(send){
  let world="",team="";
  function publish(info,newMember=false){
    const {publicCard,privateCard}=profilePost(info);
    const p=JSON.stringify(publicCard), changed=p!==world;
    const clear=!privateCard&&team&&info.group&&info.hasGroupCards;
    const g=privateCard?JSON.stringify(privateCard):"";
    if(!withinLimit(p)||!withinLimit(g))return false;
    if(changed)send(p);
    if(g&&(g!==team||changed||newMember))send(g);
    if(clear&&!changed)send(JSON.stringify({t:"pg",g:info.group,title:"",extras:{}}));
    world=p;team=g;
    return true;
  }
  return {publish,reset(){world=team="";}};
}
