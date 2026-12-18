// scripts/blender/pattern-code.mjs の逆変換。1単位は0.1mm。型紙一枚ずつ、初めて使うときに戻す。
export function readPattern(source) {
  const bytes=Uint8Array.fromBase64 ? Uint8Array.fromBase64(source) : fromString(source);
  const n=bytes[0] | (bytes[1]<<8), start=2+8*n;
  const m=(bytes.length-start)/(n>256?2:1);
  if(!n||m<=0||m%3!==0)throw Error("型紙の大きさが一致しません");
  const coords=new Int16Array(3*n),faces=new Uint16Array(m);
  for(let c=0;c<3;c++){
    const at=2+2*c*n;
    let x=0;
    for(let i=0;i<n;i++){
      x+=bytes[at+i] | (bytes[at+n+i]<<8);
      coords[i*3+c]=x;
    }
  }
  let k=0;
  for(let i=0;i<m;i++){
    const hi=n>256 ? bytes[start+m+i]<<8 : 0;
    k=(k+bytes[start+i]+hi)&(n>256?65535:255);
    if(k>=n)throw Error("型紙の面に対応する点がありません");
    faces[i]=k;
  }
  return {coords,faces,color:bytes.subarray(2+6*n,2+7*n),shade:bytes.subarray(2+7*n,start)};
}
function fromString(source) {
  const text=atob(source), out=new Uint8Array(text.length);
  for(let i=0;i<text.length;i++)out[i]=text.charCodeAt(i);
  return out;
}
