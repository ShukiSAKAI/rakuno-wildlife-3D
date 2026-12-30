// 地図は学内の地形・道・水域の輪郭をそのまま使う。単位は散歩と同じメートル。
import {printMap} from "./campus-print.js";
function path(points,closed=true,p=new Path2D()){
  if(points.length){
    p.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)p.lineTo(...points[i]);
    if(closed)p.closePath();
  }
  return p;
}
function grove(seed,n,p,span) {
  let v=seed;
  const next=()=>((v=Math.imul(v,1664525)+1013904223)>>>0)/4294967296;
  for(let i=0;i<n;i++){
    const x=span.x+next()*span.w,y=span.y+next()*span.h,r=4+next()*7;
    p.moveTo(x+r,y);p.arc(x,y,r,0,Math.PI*2);
  }
}
// 初回に道と林を一筆ずつまとめる。拡大しても文字や細い道の輪郭がぼけない。
export function chartPaint(g,options) {
  const {campus,land,osm,footprints,avenue,toXZ,water,roadWidths}=options;
  const features=new Map(),outline=new Path2D(),woods=new Path2D();
  const roads=new Map(),toWorld=line=>line.map(([a,b])=>toXZ(a,b));
  const print=printMap(g,campus),{crop:strokes,field}=print;
  const shapes=[];
  const feature=k=>{
    if(!features.has(k))features.set(k,new Path2D());
    return features.get(k);
  };
  for(const points of campus)path(points,true,outline);
  for(const p of land)path(toWorld(p.pts),true,feature(p.kind));
  const trees=[...osm.woods,...land.filter(f=>f.kind==="wood"||f.kind==="forest")];
  const specks=new Path2D();
  trees.forEach(({pts},i)=>{
    if(!pts.length)return;
    const line=toWorld(pts);
    path(line,true,woods);
    const xs=line.map(p=>p[0]),zs=line.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...zs);
    const span={x,y,w:Math.max(...xs)-x,h:Math.max(...zs)-y};
    grove(i+41,Math.min(145,span.w*span.h/150),specks,span);
  });
  for(const points of water)path(points,true,feature("ponds"));
  for(const r of osm.roads) {
    if(r.tunnel||r.pts.length<2)continue;
    if(r.plaza){path(toWorld(r.pts),true,feature("terrace"));continue;}
    const width=Math.round(r.width??roadWidths[r.kind]??2);
    if(!roads.has(width))roads.set(width,new Path2D());
    path(toWorld(r.pts),false,roads.get(width));
  }
  for(const b of footprints)if(b.campus){
    const p=path(b.pts);
    if(b.name)shapes.push({p,name:b.name});
    path(b.paperReverse?[...b.pts].reverse():b.pts,true,feature("campus-house"));
  }
  const [a,b]=[avenue[0],avenue.at(-1)],nx=b[0]-a[0],nz=b[1]-a[1],len=Math.hypot(nx,nz);
  const row=new Path2D(),birches=[];
  for(let i=0;i<=20;i++)for(const sign of [-1,1]){
    const x=a[0]+nx*i/20+sign*nz*8/len,y=a[1]+nz*i/20-sign*nx*8/len;
    birches.push([x,y]);
    row.moveTo(x+4,y);row.arc(x,y,4,0,Math.PI*2);
  }
  let under=null;
  const crossing=osm.roads[103]?.pts.slice(9,11);
  if(crossing?.length===2 && footprints.some(b=>b.paperReverse)){
    const [a0,a1]=toWorld(crossing).reverse();
    const span=Math.hypot(a1[0]-a0[0],a1[1]-a0[1]);
    if(span>0)under=path([7.55,12.9].map(t=>a0.map((q,j)=>q+t*(a1[j]-q)/span)),false);
  }
  function paint({x,z,w,h,scale,angle}){
    g.save();
    print.ground(x,z,w,h,scale,angle);
    g.translate(w/2,h/2);g.rotate(angle);g.scale(scale,scale);g.translate(-x,-z);
    const stroke=(p,color,width)=>{
      g.lineWidth=width;g.strokeStyle=color;g.stroke(p);
    };
    const fill=(key,color)=>{
      const p=typeof key==="string"?features.get(key):key;
      if(p){g.fillStyle=color;g.fill(p);}
    };
    g.lineJoin=g.lineCap="round";
    stroke(outline,"#80a78a",7/scale);
    stroke(outline,"#fffef5",5/scale);
    g.save();g.clip(outline);
    fill(outline,"#d6e8b0");
    fill("pasture",scale>.42?field:"#bad98f");
    for(const type of ["corn","field","weeds"]){
      fill(type,type==="weeds"?"#c3d4a6":scale>.42?strokes:"#f0d797");
    }
    fill(woods,"#78ad83");
    g.save();g.clip(woods);
    fill(specks,scale>.58?print.woods:"#5f9977");
    stroke(specks,"#38745470",.65/scale);
    g.restore();
    for(const [width,p] of roads)stroke(p,"#756749b3",width+1.9/scale);
    fill("terrace","#fcf4dc");
    for(const [width,p] of roads)stroke(p,width>3?"#fffef5":"#fcf4dc",Math.max(width,.95/scale));
    fill("ponds",scale>.58?print.lake:"#57b7c3");
    if(features.has("ponds"))stroke(features.get("ponds"),"#f1fcff",1.5/scale);
    if(scale>1.05)print.avenue(birches,angle,scale,x,z,w,h);
    else {fill(row,"#417351");stroke(row,"#f9fae9",.7/scale);}
    const houses=features.get("campus-house");
    if(houses){
      g.save();g.translate(1.6/scale,2/scale);fill(houses,"#53423862");g.restore();
      fill(houses,scale>.58?print.roof:"#d88965");
      stroke(houses,"#784c3d",.72/scale);
      // 道のうち建物に隠れる4m弱だけ、拡大時に破線で通り抜けを示す。
      if(under&&scale>1.1){
        g.save();g.lineCap="butt";
        stroke(under,"#786446",2.92);stroke(under,"#fffbea",2.57);
        g.setLineDash([.69,.60]);g.lineDashOffset=.12;stroke(under,"#8d7253",.51);
        g.restore();
      }
    }
    g.restore();
    g.setLineDash([5/scale,3/scale]);stroke(outline,"#486d5a",1/scale);
    g.restore();
  }
  return {paint,building(x,z){
    g.save();g.resetTransform();
    const name=shapes.find(b=>g.isPointInPath(b.p,x,z))?.name||"";
    g.restore();return name;
  }};
}

export function chartFrame(world){
  const limits={
    l:Math.min(...world.map(p=>p[0])),r:Math.max(...world.map(p=>p[0])),
    t:Math.min(...world.map(p=>p[1])),b:Math.max(...world.map(p=>p[1])),
  };
  const view={x:0,z:0,w:300,h:300,scale:1,angle:0};
  const min=()=>Math.min((view.w-22)/(limits.r-limits.l),(view.h-28)/(limits.b-limits.t));
  function limit(){
    view.scale=Math.max(min()*.78,Math.min(view.scale,6));
    view.x=Math.max(limits.l-80,Math.min(view.x,limits.r+80));
    view.z=Math.max(limits.t-80,Math.min(view.z,limits.b+80));
  }
  function frame(l=limits.l,r=limits.r,t=limits.t,b=limits.b,padding=16) {
    view.angle=0;view.x=(l+r)/2;view.z=(t+b)/2;
    view.scale=Math.min((view.w-padding*2)/Math.max(60,Math.abs(r-l)),(view.h-padding*2)/Math.max(60,Math.abs(b-t)));
    limit();
  }
  function project(x,z){
    const c=Math.cos(view.angle),s=Math.sin(view.angle);
    return [view.w*.5+((x-view.x)*c-(z-view.z)*s)*view.scale,
      view.h*.5+((x-view.x)*s+(z-view.z)*c)*view.scale];
  }
  function inverse(u,v){
    const c=Math.cos(view.angle),s=Math.sin(view.angle);
    return [view.x+((u-view.w*.5)*c+(v-view.h*.5)*s)/view.scale,
      view.z+(-(u-view.w*.5)*s+(v-view.h*.5)*c)/view.scale];
  }
  function anchor(from,to,factor=1,angle=0){
    const [x,z]=inverse(...from);
    view.scale*=factor;view.angle+=angle;limit();
    const [a,b]=inverse(...to);
    view.x+=x-a;view.z+=z-b;limit();
  }
  return {view,limit,frame,project,inverse,anchor};
}
