import { canvasPhoto } from "../walk/walk-photos.js";
import { PHOTO } from "./marker-photo.js";

// 写真そのものと、立体の景色に置く台紙は別に数える。台紙の方が大きい。
// 少し引き返したときは元の写真をすぐ開けるようにし、別の通信を始めない。
export function markerCache(frame,{touch=false,image=()=>new Image(),clock=Date.now}={}) {
  const saved=new Map(),selected=new Set();
  const spare=touch?6:14;
  function release(row) {
    const texture=row.texture;
    if(!texture)return;
    texture.dispose();
    // 台紙はこの目印専用。共通の紙、元写真、詳細で表示中の画像は触らない。
    texture.image.width=texture.image.height=0;
    row.texture=null;
    row.status=null;
  }
  function forget(id,row) {
    saved.delete(id);
    release(row);
    if(row.request) {
      row.request.onload=row.request.onerror=null;
      row.request.removeAttribute("src");
    }
  }
  function request(o,url) {
    const img=image(),row={url,request:img,preview:null,texture:null};
    saved.set(o.id,row);
    const settle=ok=>{
      if(saved.get(o.id)!==row||row.request!==img)return;
      img.onload=img.onerror=null;
      row.request=null;
      if(ok)row.preview=img;
      else row.retry=clock()+45000;
      // 通信中に遠くへ移動したときは、戻るまで台紙を作らない。
      if(row.selected)row.texture=frame(o,row.preview);
    };
    img.crossOrigin="anonymous";
    img.onload=()=>settle(true);
    img.onerror=()=>settle(false);
    img.src=url;
    return row;
  }
  function pick(o) {
    const url=canvasPhoto(o.photo);
    let row=saved.get(o.id);
    if(row&&(row.url!==url||row.retry<=clock())) {
      forget(o.id,row);
      row=null;
    }
    if(!row)row=request(o,url);
    else {
      saved.delete(o.id);
      saved.set(o.id,row);
    }
    selected.add(o.id);
    row.selected=true;
    if(!row.request&&!row.texture)row.texture=frame(o,row.preview);
    return row;
  }
  // 表紙と後ろの写真がすべて決まってから、現在使っていないものだけを外す。
  function finish() {
    const cold=[];
    for(const [id,row] of saved) {
      row.selected=selected.has(id);
      if(row.selected)continue;
      if(saved.size>PHOTO.cache)forget(id,row);
      else if(row.texture)cold.push(row);
    }
    for(let i=0;i<cold.length-spare;i++)release(cold[i]);
    selected.clear();
  }
  return {pick,finish,preview:id=>saved.get(id)?.preview};
}
