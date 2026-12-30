// 異なる道路の面が重なる部分のみ、同じ座標で圧雪を塗る。
// 地図で節点を共有していない立体交差や、ただの曲がり角は除く。
export function crossingMask(points,bounds,w=1024,h=768) {
 const pixels=new Uint8Array(w*h);
 const sx=bounds.z*w,sz=bounds.w*h;
 let count=0;
 for(const {x,z,arms} of points){
  const paths=arms.filter(p=>p.half>1.55);
  if(paths.length<3)continue;
  let radius=0;
  for(const a of paths)for(const b of paths){
    const across=Math.abs(a.x*b.z-b.x*a.z);
    if(across>.27)radius=Math.max(radius,Math.min(8,Math.max(a.half,b.half)*1.35/Math.max(.76,across)));
  }
  if(!radius)continue;
  const x0=sx*(x-bounds.x)-.5,z0=sz*(z-bounds.y)-.5,R=radius+6.4;
  if(x0+sx*R<1||z0+sz*R<1||x0-sx*R>=w-1||z0-sz*R>=h-1)continue;
  count++;
  for(let j=Math.max(1,Math.ceil(z0-sz*R));j<=Math.min(h-2,z0+sz*R);j++){
   const dz=(j-z0)/sz;
   for(let i=Math.max(1,Math.ceil(x0-sx*R));i<=Math.min(w-2,x0+sx*R);i++){
     const dx=(i-x0)/sx,dist=Math.sqrt(dx*dx+dz*dz);
     // 1画素ぶんの補間幅を取り、縁は路面の粒で崩す。
     const t=Math.min(1,Math.max(0,(R-dist)/5.75));
     pixels[j*w+i]=Math.max(pixels[j*w+i],Math.round(255*t*t*(3-2*t)));
   }
  }
 }
 return {pixels,w,h,count};
}
