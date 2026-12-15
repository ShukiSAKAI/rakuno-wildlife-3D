// 並木の幹から、飛び移れる二本と枝の位置を決める。配置は散歩用の演出。
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
function clearPath(a,b,trees) {
  const dx=b.x-a.x, dz=b.z-a.z;
  const len2=dx*dx+dz*dz;
  if (len2 < 9 || len2 > 81 || Math.abs(a.y-b.y) > 2) return false;
  return trees.every(tree => {
    const t=Math.max(0,Math.min(1,((tree.x-a.x)*dx+(tree.z-a.z)*dz)/len2));
    return Math.hypot(tree.x-a.x-dx*t,tree.z-a.z-dz*t) > .72;
  });
}

export function branchPairs(trees, home, avenue) {
  if (!trees?.length) return [];
  const [dx,dz] = avenue;
  const side = p => (p.x-home.x)*dz - (p.z-home.z)*dx;
  const seats = [];
  for (const base of trees) {
    if (Math.abs(side(base)) < 2.5 || !Number.isFinite(base.y)) continue;
    // 道に向かう低い枝。幹ごとに長さと高さを少し変える。
    const reach = -Math.sign(side(base))*(1.36+.19*Math.sin(base.z));
    seats.push({base, x:base.x+dz*reach, z:base.z-dx*reach, y:base.y+.26+.11*Math.cos(base.x)});
  }
  seats.sort((a,b) => distance(a,home)-distance(b,home));
  const routes = [];
  for (const p of seats) {
    if (routes.some(route => route.some(q => distance(q,p)<70))) continue;
    const next = seats.find(b => side(b)*side(p)>0 && clearPath(p,b,trees));
    if (next) routes.push([p,next]);
    if (routes.length === 3) break;
  }
  return routes;
}

export function settleBird(c, points) {
  const [a,b] = points;
  c.route = {points, from:0, seconds:0, duration:distance(a,b)/5.4};
  c.x=c.hx=c.tx=a.x;
  c.z=c.hz=c.tz=a.z;
  c.yaw=Math.atan2(a.x-b.x,a.z-b.z);
  c.cy=a.y;
  c.wait=3+c.ang;
  c.mesh.position.set(c.x,c.cy,c.z);
}

// 枝から一度低く飛び出し、次の枝で減速する。遠くでは枝の上で待つ。
export function betweenBranches(c, dt, near, reduced) {
  const route=c.route;
  const a=route.points[route.from], b=route.points[1-route.from];
  if (!route.seconds && (reduced || near > 38)) return false;
  c.wait -= dt;
  if (c.wait > .36) return false;
  // 元の枝へ戻るとき、背中から飛び出さないよう、まず枝の上で向き直る。
  const turn=Math.atan2(a.x-b.x,a.z-b.z)-c.yaw;
  c.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*12);
  if (c.wait > 0) return false;
  route.seconds += dt;
  const u=Math.min(1,route.seconds/route.duration);
  const travel=u*u*(3-2*u);
  c.x=a.x+(b.x-a.x)*travel;
  c.z=a.z+(b.z-a.z)*travel;
  c.cy=a.y+(b.y-a.y)*travel - .54*Math.sin(Math.PI*travel);
  if (u < 1) return true;
  route.seconds=0;
  route.from=1-route.from;
  c.wait=5+c.ang;
  return false;
}
