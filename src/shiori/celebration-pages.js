import { icon } from "../ui/icons.js";
import { credit,credits,esc,photo } from "../exploration/elements.js";
import { dateInJapan } from "../exploration/records.js";
import { pageOf,wirePager } from "../observations/book-reader.js";
import { mementos } from "../progress/honours.js";
import { searchWord } from "../progress/field-index.js";
import { stationery } from "../progress/paper-stock.js";
import { clothing } from "../progress/keepsakes.js";
import { playShiori } from "../audio/sounds.js";
import { celebrations,memories,occasion,steps } from "./celebrations.js";

const lines={
  10:["十の名前","今朝の通学路で、名前を呼べる生き物はいた？　次に歩くときは、一つだけでも探してみてね。"],
  30:["足を止めた場所","あれから、どの道をよく歩いてる？　お気に入りの場所ができたら、今度わたしにも教えてよ。"],
  50:["季節を見つける","写真のすみっこに、何が写ってる？　木の葉や雪を見ると、この子に会えそうな季節がわかるかも。"],
  100:["百の出会い","百種も！　最初に開いたころは、白いところのほうが多かったね。ページをめくるのが楽しみだな。"],
  200:["同じ道をもう一度","去年と同じころ、同じ道を歩いても、目に入るものは違うんだ。きみなら、どの季節に歩きたい？"],
  300:["次はきみの番","初めて大学に来た人に、一枚だけ写真を見せるとしたら？　わたし、きみが選ぶ一枚を見てみたいな。"],
  500:["五百の名前","次の空きコマ、ちょっと時間ある？　今度はきみの好きな道を案内してほしいんだ。野帳を持って歩こうよ。"],
};
const day=t=>dateInJapan(t)?.replace(/^(\d+)-0?(\d+)-0?(\d+)$/,"$1年$2月$3日")||"";
const tag=(n,text)=>`<div class="scn-tag"><i>${icon("leaf")}</i><span>${text}</span><b>${n}</b></div>`;
const action=(attr,label,symbol="book",strong=false)=>`<button type="button" class="scn-act${strong?" scn-primary":""}" ${attr}>${icon(symbol)}${esc(label)}</button>`;
const say=s=>`<p class="scn-say"><i class="sg-portrait" aria-hidden="true"></i><span>${esc(s)}</span></p>`;
const heading=(label,summary)=>`<h3 class="scn-title" tabindex="-1">${esc(label)}</h3>${summary?`<p class="scn-copy">${esc(summary)}</p>`:""}`;
const stamp=(n,all)=>`<span class="scn-stamp">${all?"修了":`<b>${n}</b><small>種</small>`}</span>`;
const sheet=(o,label)=>`<figure class="scn-print">
  <div>${photo(o,{large:true})}</div>
  <figcaption><small>${esc(label)}</small><b translate="no">${esc(o.name)}</b>
  <span>学内での観察　${esc(o.date?.replaceAll("-","/")||"日付不明")}</span>
  ${credit(o)}</figcaption></figure>`;
const goBack=action('data-scn-later',"またあとで","back");
const skip=action("data-scn-skip","話を飛ばして修了証へ","medal");
export function celebrationPages({el,api,s,paint,wire,save,enabled,close,dismiss,elsewhere,follow,back}){
  const awards=celebrations(s,{honours:api.honours,save,enabled});
  const {log,unlocked,fresh}=awards;
  const metrics=()=>api.honours().metrics;
  const final=()=>metrics().leaves.data.milestones.species;
  const recall=()=>memories(metrics(),api.canShow,log);
  const on=(key,fn)=>{for(const b of el.querySelectorAll("[data-scn-"+key+"]"))b.onclick=e=>{e.stopPropagation();fn(b);};};
  const entitled=()=>unlocked(occasion)&&(log.date||api.atBirches());
  function page(html,redraw,music=false){
    paint(`<section class="scn-page${music?" scn-finale":""}">${html}</section>`);
    wire(null,redraw);
    const title=el.querySelector(".scn-title");
    title?.focus({preventScroll:true});
    on("skip",()=>finish(null));
    on("later",()=>{awards.read(occasion);dismiss();});
    on("wear",b=>elsewhere(back=>api.tryLook(b.dataset.scnWear,back)));
    for(const img of el.querySelectorAll(".scn-page img"))if(!img.closest("button")){
      img.onerror=()=>{
        const text=document.createElement("small");
        text.textContent="写真を読み込めませんでした";
        img.replaceWith(text);
      };
    }
  }
  function index(){
    const all=unlocked(occasion);
    const row=(n,title,subtitle,ok)=>`<button type="button" class="scn-step" data-cheer="${n}" ${ok?"":"disabled"}>
      ${ok?stamp(n,n===occasion):`<i>${icon("lock")}</i>`}
      <span>${title}<small>${subtitle}</small></span>${ok?icon("play"):""}</button>`;
    const items=steps.map(n=>{
      const date=api.honours().data.earned["species."+n];
      const label=unlocked(n)?day(date)||"いつでも読み返せるよ":`野帳に${n}種で開く`;
      return row(n,lines[n][0],label,unlocked(n));
    });
    const end=row(occasion,log.date?"並木での約束":"最後のお願い",all?"全種登録のお祝い":"全種を登録すると開く",all);
    page(heading("野帳のお祝い","二人で振り返った日のこと。見送ったお祝いも、ここから読めるよ。")+
      (log.date&&all?action("data-scn-cert","野帳の修了証を見る","medal",true):"")+
      `<div class="scn-steps">${all?end:""}${items.reverse().join("")}${all?"":end}</div>`+back,index);
    on("cert",()=>follow(certificate));
  }
  function toast(n){
    const [title,reply]=lines[n],a=api.honours(),o=recall().portrait(n);
    const [,key,name]=mementos.find(([v])=>v===n);
    const item=stationery.find(i=>i.gift===key)||clothing.find(i=>i.gift===key);
    const date=day(a.data.earned["species."+n]);
    page(tag(n+"種",date||"野帳の節目")+heading(title)+say(reply)+
      (o?sheet(o,"きみの野帳から"):"")+
      `<p class="scn-prize">${icon("gift")} ${name}</p>`+
      (item?action(`data-scn-wear="${item.key}"`,item.slot?"野帳の装丁を見る":"着替えてみる",item.slot?"book":"hanger",true):
        action("data-diary","散歩日記を開く","book",true))+back,()=>toast(n));
  }
  function invitation(){
    api.readInvitation();
    const nearby=entitled();
    const msg=log.date?"野帳を開いて、あの日の並木に戻ってみようか。":
      "野帳に全種そろったね。最後に一つだけお願い。初めて見つけた生き物と、きみが大切にしている一枚を見せてほしいな。";
    page(tag("全"+final().n+"種","シオリさんからの手紙")+heading("白樺並木で、もう一度")+
      `<div class="scn-letter">${icon("leaf")}<p>${msg}</p>
      <p>${nearby?"次の講義まで、少し時間ある？":"いつもの白樺並木で待ってるよ。"}</p>
      <b>シオリより</b></div>`+
      (nearby?action("data-scn-start",log.date?"もう一度読む":"先輩と野帳を開く","book",true):
        action("data-scn-guide","白樺並木へ向かう","compass",true))+
      (log.date?action("data-scn-cert","修了証を見る","medal"):goBack),invitation);
    on("guide",()=>{close();api.guide({id:"shiori",call:"シオリさん"});});
    on("start",()=>follow(opening));
    on("cert",()=>follow(certificate));
  }
  function opening(){
    if(!entitled())return invitation();
    const {first,firstName,known,at,photos}=recall();
    const choosing=!log.photo&&photos.length>0;
    const when=day(at);
    const hello=known ? `最初に野帳に書いたのは「${firstName}」だね。見つけたとき、何がいちばん気になった？` :
      firstName?`日付のあるページをさかのぼったら、「${firstName}」に出会ったよ。覚えてる？`:
      "最初のページ、どんな生き物だったか覚えてる？　初めて名前がわかった日のこと、わたしも時々思い出すんだ。";
    page(tag(choosing?"1 / 3":"1 / 2","白樺並木")+heading(known?"野帳の最初の一種":"野帳をさかのぼって")+say(hello)+
      (first?sheet(first,`野帳への登録　${when}`):"")+
      (choosing?action("data-scn-choose","大切な一枚を選ぶ","photo",true):
        action("data-scn-next","思い出のページへ","book",true))+skip,opening,true);
    on("choose",()=>follow(()=>choose()));
    on("next",()=>follow(()=>together(recall().saved)));
  }
  function choose(){
    if(!entitled())return invitation();
    if(log.photo)return together(recall().saved);
    const {photos}=recall(),state={text:"",page:0};
    if(!photos.length)return together(null);
    browse(photos,state);
  }
  function browse(photos,state){
    page(tag("2 / 3","思い出の一枚")+heading("先輩に見せたいのは？","お気に入りが先に並ぶよ。選んだ一枚はこの端末に覚えておくね。")+
      `<label class="scn-search">${icon("search")}<input type="search" maxlength="60" placeholder="生き物の名前で探す" aria-label="生き物の名前で探す"></label>
      <div class="scn-library"></div>`+skip,()=>browse(photos,state),true);
    const box=el.querySelector(".scn-library");
    const query=el.querySelector(".scn-search input");
    query.value=state.text;
    function show(){
      const term=searchWord(state.text);
      const found=term?photos.filter(o=>searchWord(o.name).includes(term)):photos;
      const {rows,pager}=pageOf(found,state.page,9);
      box.innerHTML=rows.length ? `<div class="scn-grid">${rows.map(o=>
        `<button type="button" data-scn-pick="${o.id}">
           <i>${icon("photo")}${photo(o)}</i><b translate="no">${esc(o.name)}</b><small>${esc(o.date?.replaceAll("-","/")||"")}</small>
         </button>`).join("")}</div>${pager}${credits(rows)}`:'<p class="scn-copy">別の名前で探してみよう。</p>';
      for(const img of box.querySelectorAll("img"))img.onerror=()=>img.hidden=true;
      on("pick",b=>{
        const o=rows.find(o=>o.id===+b.dataset.scnPick);
        if(o)follow(()=>together(o));
      });
      wirePager(box,n=>{state.page=n;show();box.scrollIntoView({block:"start"});});
    }
    query.oninput=()=>{state.text=query.value;state.page=0;show();};
    show();
  }
  function together(selected){
    if(!entitled())return invitation();
    const o=log.photo?recall().saved:selected;
    const place=o?api.place(o):"";
    const answer=o?`「${o.name}」かあ。${place?place+"を通るとき、わたしも足を止めてみるね。":"今度、わたしも探してみるね。"}`:
      "ここで出会った日のこと、覚えてる？　あのとききみに渡した野帳、もうこんなに分厚いんだね。";
    const missing=log.photo&&!o?"あの日の一枚は、今の掲載内容や表示設定では開けません。修了日はそのまま残っています。":"";
    page(tag(o&&!log.photo?"3 / 3":"2 / 2","白樺並木")+heading("次の空きコマに",missing)+
      (o?sheet(o,"先輩に見せた一枚"):"")+say(answer)+
      '<p class="scn-copy">今度は、きみが案内してくれる？　並木の向こうで、一緒に本物を探そうよ。</p>'+
      action("data-scn-accept",log.date?(o&&!log.photo?"この一枚を残す":"修了証を見る"):"修了証を受け取る","medal",true)+
      (o&&!log.photo?action("data-scn-back","選び直す","back"):""),()=>together(selected),true);
    on("accept",()=>finish(o));
    on("back",dismiss);
  }
  function finish(o){
    if(!entitled())return invitation();
    if((!log.date||o&&!log.photo)&&!awards.complete(o,api.canShow))return choose();
    follow(certificate);
  }
  function certificate(){
    if(!unlocked(occasion)||!log.date)return index();
    const count=final().n;
    page(`<div class="scn-certificate"><div>${icon("leaf")}<small>いきもの散歩　白樺並木</small>
      ${heading("野帳の修了証")}
      <strong translate="no">${esc(api.userName()||"調査員")} さん</strong>
      <p>あなたはキャンパスを歩き、<br>野帳に全${count}種の名前を残しました。</p>
      <p>これからも、身近な生き物との<br>出会いを楽しめますように。</p>
      <small>${day(log.date)}</small><b>シオリより</b>${stamp(0,true)}</div></div>`+
      `<p class="scn-copy">まだ白いページが残ってるよ。次の一枚も楽しみにしてるね。</p>`+
      action('data-scn-wear="paper.fabric-dawn"',"夜明けの特装本を見る","book",true)+
      action("data-leave","散歩を続ける","walk"),certificate,true);
  }
  function show(value){
    const n=value===occasion?occasion:Number(value);
    if(!unlocked(n))return index();
    if(n===occasion)return invitation();
    awards.read(n);
    playShiori("gift");
    toast(n);
  }
  return {index,show,fresh,available:()=>steps.some(unlocked)||unlocked(occasion)};
}
