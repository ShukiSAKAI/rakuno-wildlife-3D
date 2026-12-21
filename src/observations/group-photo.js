// 配列の最初は撮影者。二列のときは後列の顔が前列の人の間に見えるようにずらす。
export function portraitPositions(count, line) {
  const across=line==="pair" ? Math.ceil(count/2) : count;
  const stagger=across*2===count;
  return Array.from({length:count},(_,i)=>{
    const back=i>=across;
    const column=i%across-((back?count-across:across)-1)/2;
    const x=(column+(stagger?(back ? .25 : -.25):0))*1.18;
    return {x, z:back?-1.25:line==="arc"?x*x*.13:0, lift:back ? .45 : 0};
  });
}

// 端末の縦横比と、写真として切り抜く範囲の両方で、端の人まで入る距離を選ぶ。
export const photoRatios={wide:16/9,tall:3/4,square:1};
export function portraitDistance(positions,cam,format) {
  const angle=Math.tan(cam.fov*Math.PI/360)/cam.zoom;
  const ratio=photoRatios[format] || cam.aspect;
  const across=angle*Math.min(cam.aspect,ratio);
  const vertical=angle*Math.min(1,cam.aspect/ratio);
  let distance=4.2;
  for (const {x,z,lift} of positions) {
    distance=Math.max(distance,z+(Math.abs(x)+.6)/(.9*across),z+(1.53+lift)/vertical);
  }
  return distance;
}

// 切り抜き後の頭上の余白だけを使う。名札は人の真上を優先し、横に重なるものを一段上に移す。
// どの大きさでも収まらない場合は、写真の下の紙に全員の名前を載せる。
export function portraitLabels(names,w,h) {
  if (!names.length) return {labels:[],extra:0};
  const start=Math.min(44,Math.max(22,Math.floor(Math.min(w*.035,h*.063))));
  // 名札を縦に積んで後列の顔を隠さない。名前をずらすのは本人の上と分かる範囲だけ。
  const ceiling=Math.min(...names.map(o=>o.y));
  for (let font=start;font>=Math.ceil(start*.73);font-=2) {
    const labels=[],height=Math.ceil(font*1.45),pad=Math.ceil(font*.35);
    const sorted=names.map((p,i)=>({...p,i,width:Math.ceil((p.em+1)*font)})).sort((a,b)=>a.x-b.x);
    let remaining=sorted.reduce((sum,p)=>sum+p.width+pad,0);
    if (remaining+pad>w) continue;
    let left=pad;
    for (const {name,x,y,width,i} of sorted) {
      const l=Math.max(left,Math.min(x-width/2,w-remaining));
      const top=Math.floor(Math.min(y,ceiling)-height-pad);
      if(top<pad || Math.abs(l+width/2-x)>width*.44 || y-ceiling>height*1.5) break;
      labels.push({x:l,y:top,width,height,font,name,i});
      left=l+width+pad;
      remaining-=width+pad;
    }
    if (labels.length===names.length) return {labels:labels.sort((a,b)=>a.i-b.i),extra:0};
  }
  // 紙に並べる場合も立ち位置と同じ順（前列の左から、次に後列の左から）にする。
  const longest=Math.max(...names.map(o=>o.em));
  const maxColumns=Math.max(1,Math.floor(w/(Math.max(18,w*.018)*(longest+1.5))));
  const cells=Math.min(maxColumns,names.length,4);
  const font=Math.max(18,Math.floor(Math.min(w*.026,w/(cells*(longest+1.5)))));
  const height=Math.round(font*1.6),margin=Math.ceil(font*.25);
  const step=height+margin;
  const labels=names.map(({name},i)=>({name,font,width:Math.floor(w/cells)-2*margin,height,
    x:Math.floor(i%cells*w/cells)+margin,y:h+margin+Math.floor(i/cells)*step}));
  return {labels,extra:step*Math.ceil(names.length/cells)+margin};
}
