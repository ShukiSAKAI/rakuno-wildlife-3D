import { t } from "../locale/i18n.js";
import { menuArtwork as illustration, menuScene } from "./walk-menu-art.js";
import { icon } from "./icons.js";

export const groups = [
  ["book","野帳",1], ["map","地図",0], ["quest","依頼",2], ["watch","観察",3],
  ["play","遊ぶ",4], ["friends","仲間",5], ["gear","身じたく",6], ["settings","設定",7]
];

// 番号は walkFeatures の項目。配置だけを変えて、実行と解放の条件は本編に任せる。
export const pages=[
 [['',[0,1,2,3,4,5]]],
 [['写真と日記',[1,0,2,3,4,5]],['記録と成長',[6,7,8,9,10,11]]],
 [['',[0,1,2,3,4]]],
 [['',[0,1,2,3,4,5]]],
 [['',[2,3,0,1,4,5]]],
 [['仲間と遊ぶ',[0,1,2,5,6]],['自分の設定',[4,3,7]]],
 [['',[0,3,1,2,4]]],
 [['',[0,1,2,3,4,5]]]
];
const tiles=[
 [['学内地図','map','map'],['散歩コース','sign','guide-avenue'],['視点','view'],['上空へ','compass'],['遊覧飛行','fly'],['並木へ','tree']],
 [['表紙と成績','book','cover'],['写真図鑑','photo','animal'],['散歩日記','diary'],['見に行く','boot'],['季節','season'],['見比べる','compare'],
  ['アルバム','album','album'],['集めた記録','chart','paper'],['ランク','medal'],['スタンプ','stamp'],['場所の一年','tree'],['名前の隣人','family']],
 [['クエスト','quest','guide-bulletin'],['シオリさん','talk','guide-shiori'],['出会った人','friends'],['掲示板','sign'],['今週の分野','leaf']],
 [['双眼鏡','watch','guide-forest'],['記念撮影','camera','guide-team'],['写真の目印','photo'],['呼び寄せる','whistle'],['実地メモ','notes'],['景色だけ','tree']],
 [['ビンゴ','play'],['クイズ','clue'],['収集鬼ごっこ','flag','play-run'],['争奪戦','medal','play-gold'],['写真で練習','lens'],['対戦の部屋','hall']],
 [['オンライン','meet','guide-campus'],['班','friends','guide-team'],['チャット','chat'],['しぐさ','glove','guide-walk'],['調査員証','card','paper'],['フレンド','heart'],['お知らせ','bell'],[null,'settings']],
 [['相棒を選ぶ','buddy','partner'],['呼ぶ','whistle'],['乗り方','boot'],['着替え','shirt','clothes'],['成長帳','medal']],
 [['遊び方','diary','guide-walk'],['ゲーム設定','settings','guide-autumn'],['表示と動き','monitor'],['カーソル','pointer'],['データ管理','save'],['一時停止','pause']]
];
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ui=(image,c='')=>`<img alt="" class="${c}" src="assets/ui/${image}.webp">`;
const scene=(kind,logo,buddy)=>{
 if(kind==='partner')return ui('mount-'+buddy,'pg-animal');
 if(kind==='clothes')return ['kankyo','joho','jui'].map(k=>ui('outfit-'+k,'pg-wear')).join('');
 if(['cover','paper','map','album','animal'].includes(kind)) return illustration(logo);
 return (menuScene(kind)||ui(kind))+`<span class="pg-seal">${illustration(logo)}</span>`;
};
export function card(g,i,row,wide,buddy,phone){
 const {title,lock,key}=row;
 const [short,picture,kind]=tiles[g][i];
 // 名前を変える入口など、短縮名のない項目は本編の表示名とそろえる。
 const name=title==='地上に戻る'?'地上へ':title==='遊覧飛行をやめる'?'飛行を終了':title==='目印を玉に戻す'?'玉の目印':short??title;
 const image=wide?scene(kind,picture,buddy):illustration(picture);
 return `<button type="button" class="pg-action${wide?' pg-main':''}" data-item="${i}" aria-label="${esc(lock?t("{name}の条件を見る",{name:t(title)}):title)}" ${lock?'data-locked aria-description="'+esc(t(lock))+'"':''}>
 <span aria-hidden="true" class="pg-pic pg-${kind||"symbol"}">${image}${lock?'<span class="pg-lock">'+icon('lock')+'</span>':''}</span>
 <span class="pg-label">${esc(name)}${key&&!phone&&!lock?'<kbd>'+esc(key)+'</kbd>':''}</span></button>`;
}
export function spread(g,rows,sheet,buddy,phone){
 const options=pages[g];
 const tabs=options.length>1?`<nav class="pg-tabs" aria-label="ページ">${options.map(([name],j)=>`<button type="button" data-leaf="${j}" aria-pressed="${j===sheet}">${icon(g===1?(j?'medal':'photo'):(j?'person':'together'))}${name}</button>`).join('')}</nav>`:'';
 const blocks=options.map(([,order],j)=>{
   const action=(i,k)=>card(g,i,rows[i],k<2,buddy,phone);
   const pet = g === 6 ? rows.findIndex(item => item.pets) : -1;
   const companion = pet < 0 ? "" : `<button type="button" class="pg-action gp-pets" data-item="${pet}">
     ${illustration("Animalia")}<b>${esc(rows[pet].title)}</b><span>${esc(rows[pet].note)}</span>
   </button>`;
   return `<div class="pg-leaf" data-part="${j}" ${j===sheet?'':'hidden'}>
   <div class="pg-lead">${order.slice(0,2).map(action).join('')}</div>
   ${companion}<div class="pg-minor" style="--cols:${order.length-2}">${order.slice(2).map((i,k)=>action(i,k+2)).join('')}</div>
   </div>`;
 }).join('');
 return tabs+'<div class="gp-rows">'+blocks+'</div><div class="pg-tip" role="status"></div>';
}
