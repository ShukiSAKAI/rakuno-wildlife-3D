import {button,attr,row,heading,back,help,actions,figure,photo,credits,empty,esc} from "./elements.js";
import {monthOf, dateInJapan} from "./records.js";

const seasonalArt={spring:'avenue',summer:'butterfly',autumn:'palette',winter:'forest'};
export const LETTERS = {
  spring:{season:"春",name:"白樺の向こう",label:["5月のシラカンバ","4月の鳥"],
    line:"新入生に並木を紹介したいんだ。一枚ずつ探して、案内状の表紙を選んでくれる？"},
  summer:{season:"夏",name:"あの蝶をもう一度",label:["4月の見本","7月のクジャクチョウ"],
    line:"春に残した一枚を貸すね。夏にも同じ種類を見つけて、二枚を並べてみよう。"},
  autumn:{season:"秋",name:"十月の三色",label:["10月の一種目","10月の二種目","10月の三種目"],
    line:"十月の生き物を三種類探して、一枚ずつ色を拾ってみない？　その三色で便せんを染めたいの。"},
  winter:{season:"冬",name:"枝先の手紙",label:["12月のナナカマド","葉のある月のナナカマド"],
    line:"枝の先に、どんな形が見えるかな。冬の写真と、葉のあるころの一枚を比べてみよう。"},
};
// 枝が確認できた写真だけを使う。代表写真が差し替わった記録は、確認するまで外す。
const branchPictures=new Map([[361042497,"658870377"],[363264192,"663095527"],[368635772,"673314598"],
  [419482519,"773080379"],[419489364,"773096063"],[419497767,"773113037"]]);
export const COLORS=[
  ["木の実","#a24b37"],["落ち葉","#c77a34"],["麦","#debd5e"],["苔","#778147"],["松葉","#305844"],
  ["木の幹","#795e48"],["空","#7195af"],["影","#4c4750"],["雲","#e9e5d6"],
];
export function fitsLetter(key,slot,o) {
  if(!o || !LETTERS[key]?.label[slot])return false;
  const m=monthOf(o);
  switch(key) {
    case "spring":return slot===0?m===5 && o.name==="シラカンバ":m===4 && o.iconic==="Aves";
    case "summer":return o.name==="クジャクチョウ" && m===(slot===0?4:7);
    case "autumn":return m===10;
    case "winter":return o.name==="ナナカマド" && branchPictures.has(o.id) &&
      branchPictures.get(o.id)===o.photo.split("/").at(-2) && (slot===0?m===12:m!==12);
    default:return false;
  }
}
export function offerLetter(key,letter,o) {
  if (!letter?.at || letter.sent || !o) return -1;
  if (letter.ids.includes(o.id) || (key==="autumn" && letter.names.includes(o.name))) return -1;
  const slot=LETTERS[key].label.findIndex((_,i)=>!letter.ids[i] && fitsLetter(key,i,o));
  if (slot>=0) {letter.ids[slot]=o.id;letter.names[slot]=o.name;}
  return slot;
}
export function validLetter(key,letter,archive) {
  const def=LETTERS[key];
  if (!def || !letter?.at || letter.sent || !Array.isArray(letter.ids))return false;
  const pics=letter.ids.map(archive.item);
  if (pics.length!==def.label.length || !def.label.every((_,i)=>fitsLetter(key,i,pics[i])))return false;
  if (key==="spring")return [0,1].includes(letter.front);
  if (key==="autumn")return new Set(pics.map(o=>o.name)).size===3 &&
    def.label.every((_,i)=>typeof COLORS[letter.colors?.[i]]?.[1]==="string");
  return pics[0].taxonId===pics[1].taxonId;
}
export function strip(colors,label="秋の三色") {
  if(!Array.isArray(colors) || colors.length!==3 || !colors.every(i=>COLORS[i]))return "";
  return '<span class="wx-band" aria-label="'+esc(label)+'">'+colors.map(i=>`<i style="background:${COLORS[i][1]}" title="${COLORS[i][0]}"></i>`).join("")+"</span>";
}
export function ink(index,letter,cmd="se-ink") {
  return `<div class="wx-swatches">${COLORS.map(([name,color],c)=>
    `<button type="button" ${attr(cmd,index+","+c)} aria-pressed="${letter.colors[index]===c}"><i style="background:${color}"></i>${name}</button>`).join("")}</div>`;
}

export function createSeasons(ctx) {
  const {state,save,archive,notice,go,refresh}=ctx;
  const current=()=>ctx.ui.season();
  const eligible=o=>!ctx.canRegister || ctx.canRegister(o);
  // 記録が公開終了・訂正になった枠だけ開ける。苦手な分類を一時的に伏せた場合は失わない。
  function repair(key,l) {
    if (!l || l.sent || !archive.byId) return;
    for(const [i,id] of l.ids.entries()) {
      const o=archive.byId.get(id);
      if (!id || (o && eligible(o) && fitsLetter(key,i,o))) continue;
      l.ids[i]=0;l.names[i]="";l.colors[i]=-1;
      if (l.front===i) l.front=-1;
    }
    if(key==="summer" && !l.ids[0]) {
      const sample=pickFrom(key,0)[0];
      if(sample) {l.ids[0]=sample.id;l.names[0]=sample.name;}
    }
  }
  for(const [key,l] of Object.entries(state.seasonal)) if(Object.hasOwn(LETTERS,key))repair(key,l);
  const allowed=()=>!ctx.ui.walk?.event && (ctx.ui.walk?.freeStart || ctx.ui.walk?.reported || ctx.preview() || Object.keys(ctx.book()).length>0);
  const info=()=>{
    const key=current(),l=state.seasonal[key],def=LETTERS[key];
    const count=l?.ids?.filter(id=>archive.item(id)).length || 0;
    return def.season+"のお願い　"+def.name+(l?.sent?" ・ 報告済み":l?.at?"　"+count+"/"+def.label.length:"");
  };
  function entry(){return allowed()?row("go","letters",info(),"シオリさんと季節をめぐる","leaf"):"";}
  function pickFrom(key,i,letter) {
    return archive.visible().filter(o=>eligible(o) && fitsLetter(key,i,o) && (key!=="autumn" || !letter?.names.includes(o.name)));
  }
  function offer(o){
    if(!eligible(o))return;
    for (const [key,l] of Object.entries(state.seasonal)) {
      if (!Object.hasOwn(LETTERS,key)) continue;
      const i=offerLetter(key,l,o);
      if(i<0)continue;
      const done=l.ids.every(id=>archive.item(id));
      ctx.ui.showToast(LETTERS[key].name+"　"+(done?"写真がそろったよ。シオリさんの「季節のお願い」へ":LETTERS[key].label[i]+"を見つけたよ"),3300);
    }
  }
  const keyAt=()=>Object.hasOwn(LETTERS,ctx.value)?ctx.value:current();
  function page(path) {
    const key=keyAt(),l=state.seasonal[key],d=LETTERS[key];
    const accepting=key===current();
    if (!allowed())return empty("シオリさんと最初の一枚を報告してから、また来てね。");
    if (path==="choose"){
      const i=ctx.goalIndex;
      const list=pickFrom(key,i,l);
      const shown=list.filter(ctx.available);
      return back("se-show","お願いに戻る",key)+heading(d.label[i],"here")+
        help("写真の目印から35m以内に近づいて開こう。迷ったら地図に候補を表示できるよ。")+
        (shown.length?row("se-map",i,"候補を地図にまとめて表示",shown.length+"件","map")+
          shown.slice(0,8).map(o=>row("map",o.id,o.name,ctx.place(o),"here")).join("") :
          empty(list.length?"設定の「生き物の記録」を「すべての記録」にすると、ほかの月も探せるよ。":"今の表示条件では候補がありません。苦手な分類は伏せたままにしておけます。"));
    }
    // 全部そろうまでは、次に探す写真を見本や受け取る品より先に示す。
    const pending=[];
    const slots=d.label.map((label,i)=>{
      const o=archive.item(l?.ids[i]);
      if (!o && l?.ids[i]) return help(label+" ・ 今は非表示です。分類の設定を戻すともう一度見られます。");
      if(!o&&l?.at&&!l.sent){
        pending.push(row("se-search",i,label,"写真の目印を探す","search"));
        return "";
      }
      if(!o)return help(label);
      const picked=key==="spring" && l.front===i;
      return `<article class="wx-article"><b>${label}${picked?"　表紙":""}</b>${figure(o,o.name+" ・ "+ctx.place(o))}
        ${!l.sent && key==="spring" ? button("se-front",i,picked?"選んだ表紙":"これを表紙に",picked?"primary":""):""}
        ${!l.sent && key==="autumn" ? ink(i,l):""}
      </article>`;
    }).join("");
    const complete=l?.at && !l.sent && d.label.every((_,i)=>archive.item(l.ids[i]));
    const ready=validLetter(key,l,archive);
    const photos=l?.ids.map(archive.item)||[];
    let action="";
    if(l?.sent) {
      action=`<section class="wx-letter">${key==="autumn"?strip(l.colors):""}
        <b>${esc(dateInJapan(l.sent))}　シオリさんへ報告</b>
        <p>${({spring:"この表紙で、新入生に並木を紹介しよう。二枚の場所も書いておくね。",
          summer:"春と夏の写真がそろったね。羽のどこに目がいくかな？",autumn:"三色のしおり、野帳にも挟んでおくね。",winter:"冬と、葉のあるころ。植物のページをめくってみよう。"})[key]}</p>
        ${(key==="summer"||key==="winter") && photos.every(Boolean) ?
          actions(button("pair",l.ids.join(","),"二枚を並べる","primary"),key==="winter"?button("species",l.ids[0],"植物のページへ"):""):""}
        ${key==="spring" && photos[l.front]?figure(photos[l.front],"新入生へ　白樺並木から"):""}</section>`;
    } else if (l?.at) {
      const selected=photos[key==="spring"?l.front:key==="summer"?1:0];
      const helpText=ready?"野帳に残す一種　"+selected.name:complete?(key==="spring"?"表紙にする一枚を選んでね。":"三枚から一色ずつ選んでね。"):"目印から35m以内で写真を開こう。途中で季節が変わっても続けられます。";
      action=help(helpText)+(ready?button("se-report",key,"シオリさんに報告する","primary"):button("close","","散歩に戻る","primary"));
      if(key==="autumn")action=strip(l.colors)+action;
    } else if (accepting) {
      const possible=key==="autumn" ? new Set(pickFrom(key,0,l).map(o=>o.name)).size>=3 : d.label.every((_,i)=>pickFrom(key,i,l).length);
      action=possible?button("se-accept",key,"お願いを受ける","primary"):empty("今の表示条件では遊べません。設定を変えるか、次の季節の手紙を待ってね。");
    } else action=help("散歩の季節が"+d.season+"になったら受けられます。");
    return heading(d.season+" ・ "+d.name,seasonalArt[key])+
      '<div class="wx-letter"><b>シオリさんから</b><p>'+d.line+'</p></div>'+pending.join("")+action+
      (ctx.gift?.("season."+key)??"")+(l||accepting?slots:"")+
      heading("四季の手紙","book")+Object.entries(LETTERS).filter(([k])=>k!==key).map(([k,x])=>
        row("se-show",k,x.season+" ・ "+x.name,"",seasonalArt[k],state.seasonal[k]?.sent?"報告済み":state.seasonal[k]?"続きから":k===current()?"受付中":"")).join("");
  }
  function action(cmd,v) {
    const key=keyAt(),l=state.seasonal[key];
    if (cmd==="se-show")return go("letters",v);
    if (cmd==="se-accept") {
      if (v!==current()) {go("letters");return notice("季節が変わりました。今のお願いを開きました。");}
      if (l || !allowed())return;
      const ids=LETTERS[key].label.map(()=>0);
      if (key==="summer") ids[0]=pickFrom(key,0)[0]?.id || 0;
      state.seasonal[key]={at:Date.now(),ids,names:ids.map(id=>archive.item(id)?.name||""),colors:[-1,-1,-1],front:-1};
      save();return go("letters",key);
    }
    if (!l?.at || l.sent) return;
    if (cmd==="se-search"){ctx.goalIndex=Number(v);return go("letters/choose",key);}
    if (cmd==="se-map"){
      const items=pickFrom(key,Number(v),l).filter(ctx.available);
      if (items.length) {ctx.showOnMap(LETTERS[key].label[Number(v)],items);}
      return;
    }
    if (cmd==="se-front"){l.front=Number(v);save();return refresh();}
    if (cmd==="se-ink"){const [i,c]=v.split(",").map(Number);l.colors[i]=c;save();return refresh();}
    if (cmd==="se-report" && validLetter(key,l,archive) && allowed()) {
      const selected=archive.item(l.ids[key==="spring"?l.front:key==="summer"?1:0]);
      if (!ctx.seasonReport(selected))return notice("今は報告できません。散歩に戻ってからもう一度試してね。");
      for(const id of l.ids)state.leaves[id]=true;
      l.sent=Date.now();save();ctx.onGift?.();go("letters",key);
    }
  }
  return {page,action,entry,info,offer,allowed,strip:()=>state.seasonal.autumn?.sent?strip(state.seasonal.autumn.colors):""};
}
