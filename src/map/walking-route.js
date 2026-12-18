// ゲーム内の地面専用。自動運転や現在地追跡には使わない。
// 人が歩く道を優先し、写真と道の間などで歩ける短い区間だけ補う。
import {pointInPoly} from "../world/building-space.js";

const ways=new Set(["footway","steps","service","pedestrian","residential","unclassified","cycleway","track","path","bridleway"]);
export const metres=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=([x,z])=>({x,z});
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const key=p=>Math.round(p.x*10)+":"+Math.round(p.z*10);
const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
const box=poly=>{
  const x=poly.map(p=>p[0]),z=poly.map(p=>p[1]);
  return {l:Math.min(...x),r:Math.max(...x),t:Math.min(...z),b:Math.max(...z),poly};
};
const inBounds=(x,z,r,pad=0)=>x>=r.l-pad&&x<=r.r+pad&&z>=r.t-pad&&z<=r.b+pad;
// 北東の別区画までつながる道は、構内の境界で切らない。公道の通行可否を示すものではない。
const fringe=145;
const nearCampus=(x,z,regions)=>regions.some(r=>{
  if(!inBounds(x,z,r,fringe))return false;
  if(pointInPoly(x,z,r.poly))return true;
  // 構内の境界で分割された道の端もつなぐ。
  for(let i=1;i<r.poly.length;i++){
    const a=r.poly[i-1],b=r.poly[i];
    const dx=b[0]-a[0],dz=b[1]-a[1];
    const k=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
    if((x-a[0]-k*dx)**2+(z-a[1]-k*dz)**2<fringe*fringe)return true;
  }
  return false;
});

export function segmentFree(a,b,blocked) {
  if(!valid(a)||!valid(b))return false;
  const steps=Math.max(1,Math.ceil(metres(a,b)/.36));
  for(let i=0;i<=steps;i++){
    const t=i/steps;
    if(blocked(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;
  }
  return true;
}
export function walkingSurface(inside,water){
  const wet=water.filter(p=>p.length>2).map(box);
  return (x,z)=>inside(x,z)||wet.some(r=>inBounds(x,z,r)&&pointInPoly(x,z,r.poly));
}

// A* の探索中は、道に沿った残りの推定距離がいちばん短い候補から取り出す。
function priorityQueue() {
  const all=[];
  const push=item=>{
    let k=all.length;
    while(k){
      const i=(k-1)>>1;
      if(all[i].rank<=item.rank)break;
      all[k]=all[i];k=i;
    }
    all[k]=item;
  };
  const pop=()=>{
    const first=all[0],last=all.pop();
    if(all.length){
      let k=0;
      while(k*2+1<all.length) {
        const left=k*2+1;
        const i=left+1<all.length&&all[left+1].rank<all[left].rank?left+1:left;
        if(all[i].rank>=last.rank)break;
        all[k]=all[i];k=i;
      }
      all[k]=last;
    }
    return first;
  };
  return {push,pop};
}

function shortest(start,end) {
  const q=priorityQueue(),best=new Map([[start,0]]),previous=new Map();
  q.push({node:start,cost:0,rank:0});
  for(let item=q.pop();item;item=q.pop()){
    const {node,cost}=item;
    if(cost!==best.get(node))continue;
    if(node===end){
      const path=[];
      for(let p=end;p;p=previous.get(p))path.push({x:p.x,z:p.z});
      return path.reverse();
    }
    for(const [next,weight] of node.links){
      const value=cost+weight;
      if(value>=(best.get(next)??Infinity))continue;
      previous.set(next,node);
      best.set(next,value);q.push({node:next,cost:value,rank:value+metres(next,end)});
    }
  }
  return null;
}

function connect(a,b,factor=1){
  const weight=metres(a,b)*factor;
  if(a===b||a.links.get(b)<=weight)return;
  a.links.set(b,weight);b.links.set(a,weight);
}
function separate(node) {
  for(const n of node.links.keys())n.links.delete(node);
  node.links.clear();
}

export function roadGraph({roads,toXZ,inside,water=[],campus=[]}){
  const blocked=walkingSurface(inside,water);
  const free=(a,b)=>segmentFree(a,b,blocked);
  const nodes=new Map(),regions=campus.filter(p=>p.length>2).map(box);
  function add(p){
    const k=key(p),current=nodes.get(k);
    if(current)return current;
    if((regions.length&&!nearCampus(p.x,p.z,regions))||blocked(p.x,p.z))return null;
    const n={...p,links:new Map()};
    nodes.set(k,n);
    return n;
  }
  for(const road of roads){
    if(!ways.has(road.kind)||road.access==="private"||road.foot==="no")continue;
    let last;
    for(let i=1;i<road.pts.length;i++) {
      const a=point(toXZ(...road.pts[i-1])),b=point(toXZ(...road.pts[i]));
      if(regions.length&&!regions.some(r=>Math.min(a.x,b.x)<=r.r+fringe&&Math.max(a.x,b.x)>=r.l-fringe&&
        Math.min(a.z,b.z)<=r.b+fringe&&Math.max(a.z,b.z)>=r.t-fringe)){last=null;continue;}
      const steps=Math.max(1,Math.ceil(metres(a,b)/7));
      for(let j=last?1:0;j<=steps;j++){
        const n=add(mix(a,b,j/steps));
        if(n&&last&&free(n,last))connect(n,last);
        last=n;
      }
    }
  }
  const all=[...nodes.values()];
  // 道同士が数メートルだけ離れる交差点・行き止まりに限って短い接続を補う。
  const blocks=new Map();
  for(const n of all) {
    const x=Math.floor(n.x/12),z=Math.floor(n.z/12);
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const nearby=blocks.get(i+":"+j);
      if(!nearby)continue;
      for(const p of nearby){
        if(n.links.has(p))continue;
        const r=metres(p,n);
        if((r<=4.9 || r<11&&Math.min(p.links.size,n.links.size)<2)&&free(n,p))connect(n,p,1.45);
      }
    }
    const k=x+":"+z;
    if(!blocks.has(k))blocks.set(k,[]);
    blocks.get(k).push(n);
  }
  const near=(pos,r,include=()=>true)=>{
    const candidates=[];
    for(const p of all){
      if(!p.links.size||Math.abs(p.x-pos.x)>r||Math.abs(p.z-pos.z)>r)continue;
      const d=metres(pos,p);
      if(d<=r&&include(p))candidates.push({p,d});
    }
    return candidates.sort((a,b)=>a.d-b.d);
  };
  function join(pos){
    const n={x:pos.x,z:pos.z,links:new Map()};
    // 圃場の端からは道まで200m以上離れる地点もある。近くに道があればすぐ打ち切る。
    let limit=410;
    for(const {p,d} of near(n,limit)){
      if(d>limit||n.links.size>=16)break;
      if(free(n,p)){
        connect(n,p,2.7);
        limit=Math.min(limit,d+30);
      }
    }
    return n;
  }
  function route(pos,goal,{vicinity=false,include}={}) {
    if(!valid(pos)||!valid(goal)||blocked(pos.x,pos.z))return null;
    // エリア中央が建物や池の中でも、同じエリアの道に着いたら完了。
    const candidates=vicinity?near(goal,180,include):[{p:goal,d:0}];
    if(!candidates.length)return null;
    const start=join(pos);
    try {
      // 道の切れ目で行けない場合は、エリア内の少し先も試す。
      const tried=[];
      for(const {p} of candidates){
        if(tried.some(old=>metres(old,p)<20))continue;
        if(tried.length===8)break;
        tried.push(p);
        if(blocked(p.x,p.z))continue;
        if(metres(pos,p)<15&&free(pos,p))return [{x:pos.x,z:pos.z},{x:p.x,z:p.z}];
        const end=vicinity?p:join(p);
        let result;
        try{result=shortest(start,end);}
        finally{if(!vicinity)separate(end);}
        if(result)return result.filter((n,i,arr)=>!i||metres(n,arr[i-1])>.001);
      }
      return null;
    } finally {separate(start);}
  }
  function approach(pos,goal,radius=27) {
    const first=route(pos,goal);
    if(first||!valid(goal)||!valid(pos)||blocked(pos.x,pos.z))return first;
    // 水辺など、目印そのものに立てないときは、写真を開ける範囲の岸や道まで。
    const angle=Math.atan2(pos.z-goal.z,pos.x-goal.x);
    for(const r of [radius*.5,radius])for(const i of [0,1,-1,2,-2,3,-3,4]){
      const t=angle+i*Math.PI/4;
      const next=route(pos,{x:goal.x+Math.cos(t)*r,z:goal.z+Math.sin(t)*r});
      if(next)return next;
    }
    return null;
  }
  return {route,approach,free,size:nodes.size};
}

const nearestOnLine=(p,a,b)=>{
  const x=b.x-a.x,z=b.z-a.z;
  return mix(a,b,Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1))));
};
export function nextBend(path,at=1) {
  let left=0;
  for(let i=at;i<path.length-1;i++){
    const a=path[i-1],b=path[i],c=path[i+1];
    left+=metres(a,b);
    if(left>46)break;
    const x=b.x-a.x,z=b.z-a.z,u=c.x-b.x,v=c.z-b.z;
    const turn=Math.atan2(x*v-z*u,x*u+z*v);
    if(Math.abs(turn)>.56)return {side:turn>0?"右":"左",metres:left};
  }
  return null;
}

// 進行に合わせて線を短くする。近くに並行する別の道に飛ばないよう、先読みは数区間まで。
export function followRoad(path,position,free,cursor=1,radius=3) {
  if(!path?.length)return null;
  const end=path.at(-1);
  if(metres(position,end)<=radius&&free(position,end))return {arrived:true};
  let start=cursor,gap=Infinity,snap;
  for(let i=cursor;i<Math.min(path.length,cursor+8);i++){
    const p=nearestOnLine(position,path[i-1],path[i]),d=metres(p,position);
    if(d<gap&&free(position,p)){snap=p;gap=d;start=i;}
  }
  if(!snap||gap>10)return null;
  const remaining=[{x:position.x,z:position.z}];
  if(!free(position,path[start]))remaining.push(snap);
  if(start<path.length-1&&metres(position,path[start])<2.7&&free(position,path[start+1]))start++;
  remaining.push(...path.slice(start));
  let distance=0,focus=remaining[1];
  for(let i=1;i<remaining.length;i++){
    distance+=metres(remaining[i-1],remaining[i]);
    if(distance<=17&&free(position,remaining[i]))focus=remaining[i];
  }
  return {cursor:start,distance,remaining,focus,turn:nextBend(remaining)};
}
