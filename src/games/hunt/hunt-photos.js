import { canShowPhoto } from "../tag/tag-review.js";

// 9mでは野帳の一枚を幅146pxで見せる。近くても小さな画面の高さの1/4以内。
import {canvasPhoto} from "../../walk/walk-photos.js";
export function photoWidth(distance,width,height) {
  // 縦持ちでは上のお題表と頭の間に収める。
  const fraction = width>=height ? .25 : height<=620 ? .17 : .19;
  return Math.min(146 * Math.min(1.06,16/(distance+7)),width*.43,height*fraction);
}

// 観察写真の端にも生き物が写っていることがあるので、縦長でも全体を収める。
export function printPhoto(img,card,color) {
  const canvas=document.createElement("canvas");
  const ratio=img.naturalWidth/img.naturalHeight;
  const w=canvas.width=Math.round(Math.max(210,Math.min(300,190*ratio+20)));
  const h=canvas.height=268;
  const g=canvas.getContext("2d");
  g.textBaseline="middle";
  const fill=(x,y,width,height,r,color)=>{
    g.beginPath(); g.roundRect(x,y,width,height,r);
    g.fillStyle=color; g.fill();
  };
  const green="#23392a", paper="#f6f7f3";
  fill(0,0,w,250,12,"rgba(35,57,42,.65)");
  fill(2,2,w-4,244,10,card.prize ? "#e0b43a" : paper);
  const accent=card.prize || card.topic ? "#e0b43a" : color;
  fill(7,4,w-14,10,5,accent);
  fill(10,10,w-20,184,4,"#e1e4d9");
  g.save();
  g.clip();
  const scale=Math.min((w-20)/img.naturalWidth,184/img.naturalHeight);
  const sw=img.naturalWidth*scale,sh=img.naturalHeight*scale;
  g.drawImage(img,(w-sw)/2,102-sh/2,sw,sh);
  g.restore();
  const points=card.target ? "目標"+card.target : card.value+(card.prize ? "＋"+card.prize : "")+"点";
  const badge=card.prize ? 95 : card.value>=10?65:54;
  const topic=card.topic && !card.prize;
  fill(w-10-badge,202,badge,36,7,topic?"#e0b43a":green);
  g.font='bold 25px "Zen Maru Gothic",sans-serif';
  g.fillStyle=topic?green:paper;g.textAlign="center";
  g.fillText(points,w-10-badge/2,221,badge-6);
  // 長い種名は縦横比を崩さず2行に分ける。撮影者と原記録は試合後に見返せる。
  const name=card.record.name, span=w-28-badge;
  g.textAlign="left";g.fillStyle=green;
  let size=30;
  for (;size>=20;size-=2) {
    g.font='bold '+size+'px "Zen Maru Gothic",sans-serif';
    if (g.measureText(name).width<=span) break;
  }
  if (size>=20) g.fillText(name,12,221);
  else {
    const letters=Array.from(name), at=Math.ceil(letters.length/2);
    g.fillText(letters.slice(0,at).join(""),12,210,span);
    g.fillText(letters.slice(at).join(""),12,231,span);
  }
  g.fillStyle=accent;
  g.beginPath();g.moveTo(w/2-14,247);g.lineTo(w/2+14,247);g.lineTo(w/2,267);g.fill();
  return canvas;
}

// 近い順に受け取り、通信中または描画済みの札だけを保持する。
// 読み込めなかった札も近くにいる間は再要求しない。
export function createHuntPhotos(draw, {limit=16, parallel=3, image=()=>new Image()}={}) {
  const entries=new Map();
  let pending=0;
  function release(card,entry) {
    entries.delete(card);
    if (entry.img) {
      pending--;
      entry.img.onload=entry.img.onerror=null;
      entry.img.removeAttribute?.("src");
    }
    entry.print?.dispose();
  }
  function request(card) {
    const img=image(), entry={img,print:null};
    entries.set(card,entry);
    pending++;
    const finish=success=>{
      if (entries.get(card)!==entry || !entry.img) return;
      pending--;
      entry.img=null;
      img.onload=img.onerror=null;
      if (success && card.active && canShowPhoto(card)) entry.print=draw(img,card);
    };
    img.crossOrigin="anonymous";
    img.decoding="async";
    img.onload=()=>finish(true);
    img.onerror=()=>finish(false);
    img.src=canvasPhoto(card.record.photo);
  }
  return {
    prepare(nearby) {
      const wanted=new Set();
      for (const c of nearby) {
        if (c.active && canShowPhoto(c)) wanted.add(c);
        if (wanted.size===limit) break;
      }
      // 糸で遠くへ移ったとき、元の場所の通信で新しい札を待たせない。
      for (const [card,entry] of entries) {
        if (entry.img && !wanted.has(card)) release(card,entry);
      }
      for (const card of wanted) {
        if (entries.has(card)) continue;
        if (entries.size>=limit) {
          const stale=[...entries.keys()].find(c=>!wanted.has(c));
          if (stale) release(stale,entries.get(stale));
        }
        if (pending>=parallel) break;
        request(card);
      }
    },
    get(card) { return entries.get(card)?.print ?? null; },
    dispose() { for (const [card,entry] of entries) release(card,entry); },
  };
}
