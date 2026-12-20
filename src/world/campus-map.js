// 地図は一千万分の一度、標高は10cm。元の記録と同じ単位の整数に戻してから計算する。
// 観察記録や公開範囲は別に読む。ここに入るのは地形と地図の形だけ。
const sets=["buildings","roads","water","woods","fields","waterways"];
const horizontal=1e7;
function requireGrid(ok){
  if(!ok)throw new Error("地形データの形が正しくありません");
}

export function readGrid({format,features,terrain}){
  requireGrid(format===1);
  const {w,h,data,...boundary}=terrain;
  requireGrid(Number.isInteger(w)&&w>1&&Number.isInteger(h)&&h>1&&data.length===w*h);
  requireGrid(boundary.north>boundary.south&&boundary.east>boundary.west);
  // 左と上の差から予測した残りを足す。最初の行と列の外側は0。
  for(let i=0;i<data.length;i++){
    const x=i%w;
    const v=data[i]+(x?data[i-1]:0)+(i>=w?data[i-w]:0)-(x&&i>=w?data[i-w-1]:0);
    requireGrid(Number.isSafeInteger(v));
    data[i]=v;
  }
  const dem={w,h,data:data.map(v=>v/10),...boundary};
  const osm={};
  for(const key of features.seats ? [...sets,"seats"] : sets){
    let x=0,y=0;
    const [labels,paths]=features[key];
    osm[key]=paths.map(row=>{
      const code=row[0],info=labels[code<0?~code:code];
      requireGrid(info&&typeof info==="object"&&!Object.hasOwn(info,"pts")&&row.length>=3&&row.length%2===1);
      const pts=[];
      for(let i=1;i<row.length;i+=2){
        x+=row[i];y+=row[i+1];
        requireGrid(Number.isInteger(x)&&Number.isInteger(y)&&Math.abs(x)<=180*horizontal&&Math.abs(y)<=90*horizontal);
        pts.push([x/horizontal,y/horizontal]);
      }
      if(code<0)pts.push([...pts[0]]); // 閉じた輪の最後の点
      return {pts,...info};
    });
  }
  return {osm,dem};
}

export async function loadGroundMap(path,original){
  if(typeof DecompressionStream==="function"){
    try{
      const r=await fetch(path,{signal:AbortSignal.timeout(8000)});
      if(r.ok){
        const plain=r.body.pipeThrough(new DecompressionStream("gzip"));
        return readGrid(await new Response(plain).json());
      }
    }catch{ /* 古いブラウザ、転送の途中切れや更新中の不一致には元の地図を使う。 */ }
  }
  return original();
}
