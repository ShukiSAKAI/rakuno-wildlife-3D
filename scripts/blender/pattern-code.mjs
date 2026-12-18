// 座標と面番号は隣同士の差にする。各列の下位バイト同士、上位バイト同士を並べ、
// 立体の精度を保ったまま、同じ形の縫い目などを転送時にまとめやすくする。
export function packPattern(points,faces) {
  const n=points.length, m=faces.length;
  if(!n||n>65535||!m||m%3)throw Error("型紙の点または面の数を確認してください");
  const out=Buffer.alloc(2+8*n+(n>256?2:1)*m);
  out.writeUInt16LE(n);
  function column(start,count,wide,value) {
    let previous=0;
    for(let i=0;i<count;i++){
      const x=value(i), diff=x-previous;
      out[start+i]=diff;
      if(wide)out[start+count+i]=diff>>8;
      previous=x;
    }
  }
  for(let c=0;c<3;c++)column(2+2*c*n,n,true,i=>points[i][c]);
  for(let i=0;i<n;i++){
    out[2+6*n+i]=points[i][3];
    out[2+7*n+i]=points[i][4];
  }
  column(2+8*n,m,n>256,i=>faces[i]);
  return out.toString("base64");
}
