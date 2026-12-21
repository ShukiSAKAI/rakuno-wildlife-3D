// 学内での遊び方。静止画はゲーム内で撮影し、短い映像は再生を選んだときだけ取得する。
import {icon} from "./icons.js";

const clips={
  run:["ダッシュとジャンプ","Shiftを押しながら Space","左のダッシュを押しながら、右の跳ぶをタップ","run","左下", "押し続けて加速。跳ぶと段差を越えられます。"],
  thread:["糸で屋上へ","建物や木を向いて左クリック長押し、または F","木や建物をタップ。または右の「糸」","spider","右下","糸を離すと、引かれた勢いで前へ飛びます。"],
  dash:["鬼から逃げる","W A S D と Shift","景色をなぞって曲がり、ダッシュ","run","左下","赤い「鬼」が近づいたら、進む向きを変えよう。"],
  gold:["金札の取り方","金色の円に入る","金色の円に入る","medal","","解禁後、先に円に入った逃走者が獲得。鬼には赤い札があります。"],
  eagle:["ワシでひと飛び","E で呼び、もう一度 E で降りる","ワシをタップ。もう一度押すと降りる","eagle","左","広い会場で使えます。札の手前で降りよう。"],
  collect:["写真札を集める","W A S D で近づく","景色をなぞって札の方を向く","leaf","","学内の観察地点にある鳥、昆虫、植物の札が1枚ずつで1組。"],
};
const printed=id=>`assets/ui/play-${id}.webp`;
export const playCredit=`<small class="play-credit">写真札　<a translate="no" rel="noopener noreferrer" target="_blank" href="https://www.inaturalist.org/photos/658868640">ツリバナ</a>・<a translate="no" rel="noopener noreferrer" target="_blank" href="https://www.inaturalist.org/photos/591182129">ハシボソガラス</a>　turdus_exuviae（<a rel="noopener noreferrer" target="_blank" href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>）</small>`;
export function playCards(access){
  const tile=(mode,src,badge,ic,title,desc)=>{
    const a=access(mode);
    const note=a==="locked"?"最初の写真を撮ってシオリさんに報告":a==="invite"?"今は招待で参加できます":desc;
    return `<button type="button" data-ol="${mode}" class="play-tile">
      <span class="play-picture"><img src="${printed(src)}" alt=""><em>${icon(ic)}${badge}</em></span>
      <strong>${title}<i></i></strong><small>${note}</small></button>`;
  };
  return `<h3 class="play-lead">${icon("play")} 遊びを選ぶ</h3><div class="play-choose">
    ${tile("tag","dash","追う・逃げる","run","生き物収集鬼ごっこ","札で強くなって、鬼から逃げよう。")}
    ${tile("hunt","collect","鳥＋昆虫＋植物","leaf","生き物争奪戦","写真札をそろえて、1組を作ろう。")}
  </div>${playCredit}`;
}
export function gamePreview(hunt,touch,fly){
  const chapters=hunt?["collect","run","thread"]:["dash","run","thread","gold"];
  if(fly)chapters.push("eagle");
  return `<section class="play-sample"><h3>${icon("play")} 操作を映像で見る</h3>
    <div class="play-index">${chapters.map((id,i)=>`<button type="button" data-example="${id}" aria-pressed="${i===0}">${icon(clips[id][3])}${clips[id][0]}</button>`).join("")}</div>
    <div class="play-stage" data-touch="${touch}">${scene(chapters[0],touch)}</div>${hunt?playCredit:""}</section>`;
}
function scene(id,touch) {
  const [title,keys,tap,glyph,side,tip]=clips[id];
  const label=touch?tap:keys;
  const point=touch&&side?`<span class="play-aim play-${id}" aria-hidden="true">${icon(glyph)}</span>`:"";
  return `<button type="button" class="play-movie" data-film="${id}" aria-label="${title}の見本を再生" aria-pressed="false">
    <video muted playsinline preload="none" poster="${printed(id)}" aria-hidden="true"></video>
    ${point}<span class="play-trigger">${icon("play")}短い見本</span></button>
    <p class="play-line" aria-live="polite"><b>${label}</b>${tip}</p>`;
}
export function bindGamePreview(root){
  const el=root.querySelector(".play-sample");
  if(!el)return;
  const stage=el.querySelector(".play-stage");
  el.addEventListener("click",e=>{
    const choice=e.target.closest("[data-example]");
    if(choice){
      stage.querySelector("video").pause();
      el.querySelectorAll("[data-example]").forEach(b=>b.setAttribute("aria-pressed",String(b===choice)));
      stage.innerHTML=scene(choice.dataset.example,stage.dataset.touch==="true");
      return;
    }
    const button=e.target.closest("[data-film]");
    if(!button)return;
    const video=button.querySelector("video"),control=button.querySelector(".play-trigger");
    const display=(active,text)=>{
      button.setAttribute("aria-pressed",String(active));
      button.setAttribute("aria-label",clips[button.dataset.film][0]+"　"+text);
      control.innerHTML=icon(active?"pause":"play")+text;
    };
    if(!video.paused)return video.pause();
    // 通信失敗でも pause が届く。再生前なら「続きを見る」に戻さず、同じ映像を取り直す。
    const failed=()=>{
      if(!video.isConnected)return;
      button.dataset.retry="";
      display(false,"読み直す");
    };
    if(!video.src||video.error||button.hasAttribute("data-retry")){
      delete button.dataset.retry;
      video.muted=true;
      video.onerror=failed;
      video.onplaying=()=>{delete button.dataset.retry;display(true,"一時停止");};
      video.onpause=()=>{if(!video.error&&!video.ended&&video.currentTime>0)display(false,"続きを見る");};
      video.onended=()=>display(false,"もう一度");
      video.src=`assets/ui/play-${button.dataset.film}.mp4`;
    }
    video.play().catch(error=>{
      if(error.name!=="AbortError"&&video.paused)failed();
    });
  });
}
