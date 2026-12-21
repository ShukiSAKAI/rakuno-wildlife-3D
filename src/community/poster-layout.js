// 「全体を見る」は閲覧中は作品の外周、貼り付け中は掲示板全体を収める。
// 空き枠を見渡せる最小倍率は、閲覧時もピンチ操作で使えるように残す。
export const CW = 400, CH = 760;

export function posterOverview(positions, width, height, columns, rows) {
  let left=0, top=0, right=columns*CW, bottom=rows*CH;
  if (positions.length) {
    // 各マスの左右には余白が60pxずつある。外側の余白だけ少し詰める。
    left=Math.min(...positions.map(p=>p.x))+32;
    right=Math.max(...positions.map(p=>p.x))+CW-32;
    top=Math.min(...positions.map(p=>p.y));
    bottom=Math.max(...positions.map(p=>p.y))+CH;
  }
  const s=Math.max(.006,Math.min(1,.96*width/(right-left),.96*height/(bottom-top)));
  return {s, x:(width-(left+right)*s)/2, y:(height-(top+bottom)*s)/2};
}

// 下端に隠れた出典や編集欄まで、前の行を少し残しながら紙面を送る。
// 全体が収まる場合と、ポスターのない位置では操作を増やさない。
export function posterStep(top, bottom, height, photoTops=[]) {
  if(height<1 || top>=height-12 || bottom<=12 || bottom-top<=height-16) return 0;
  if(bottom>height-6) {
    let distance=Math.min(bottom-height+10,Math.max(1,height-58));
    // 上端だけ見えていた写真も、次の一送りでは上から読み始められるようにする。
    for(const y of photoTops)if(y>12)distance=Math.min(distance,y-6);
    return -distance;
  }
  return top<6 ? 10-top : 0;
}
