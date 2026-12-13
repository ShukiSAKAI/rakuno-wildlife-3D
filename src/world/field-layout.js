// 区画の最初の点を原点、最長辺を畝の方向にする。地面の絵と立体の植え付けで共有。
export const spacing = { pasture: 6.5, field: 1.55, corn: 1.5, paddy: 0.95 };

export function fieldFrame(pts) {
  const [x0,z0] = pts[0];
  let longest = 0, angle = 0;
  pts.forEach(([x,z],i) => {
    const [a,b] = pts[(i+1) % pts.length];
    const length = Math.hypot(a-x,b-z);
    if (length > longest) { longest = length; angle = Math.atan2(b-z,a-x); }
  });
  return { x0,z0,angle,cos: Math.cos(angle),sin: Math.sin(angle) };
}

// 同じ畝の同じ株を常に同じ場所へ置く。プレイヤーが動いても列がずれない。
export function visitPlot(frame, x,z, radius, rowGap, step, visit) {
  const { x0,z0,cos,sin } = frame;
  const along = (x-x0)*cos + (z-z0)*sin;
  const across = (z-z0)*cos - (x-x0)*sin;
  const last = Math.floor((across+radius)/rowGap);
  for (let row = Math.ceil((across-radius)/rowGap); row <= last; row++) {
    const v = row*rowGap;
    const reach = Math.sqrt(Math.max(0,radius*radius - (v-across)**2));
    const end = Math.floor((along+reach)/step);
    for (let i = Math.ceil((along-reach)/step); i <= end; i++) {
      const u = i*step;
      visit(x0+u*cos-v*sin,z0+u*sin+v*cos,row,i);
    }
  }
}
