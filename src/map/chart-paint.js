// 地図は学内の地形・道・水域の輪郭をそのまま使う。単位は散歩と同じメートル。
const parchment="#f7f3e6";
function path(points,closed=true,p=new Path2D()){
  if(points.length){
    p.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)p.lineTo(...points[i]);
    if(closed)p.closePath();
  }
  return p;
}
function hatch(g,color,w){
  const tile=document.createElement("canvas");
  tile.width=tile.height=w;
  const ink=tile.getContext("2d");
  ink.strokeStyle=color;ink.lineWidth=1.4;
  ink.beginPath();
  for(let i=-1;i<=1;i++){
    ink.moveTo(-1,i*w-1);ink.lineTo(w+1,(1+i)*w+1);
  }
  ink.stroke();
  return g.createPattern(tile,"repeat");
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
  const strokes=hatch(g,"#a5925042",9),field=hatch(g,"#49725b2c",12);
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
    path(b.pts,true,feature("campus-house"));
  }
  const [a,b]=[avenue[0],avenue.at(-1)],nx=b[0]-a[0],nz=b[1]-a[1],len=Math.hypot(nx,nz);
  const row=new Path2D();
  for(let i=0;i<=20;i++)for(const sign of [-1,1]){
    const x=a[0]+nx*i/20+sign*nz*8/len,y=a[1]+nz*i/20-sign*nx*8/len;
    row.moveTo(x+4,y);row.arc(x,y,4,0,Math.PI*2);
  }
  function paint({x,z,w,h,scale,angle}){
    g.save();
    g.fillStyle=parchment;g.fillRect(0,0,w,h);
    g.translate(w/2,h/2);g.rotate(angle);g.scale(scale,scale);g.translate(-x,-z);
    const stroke=(p,color,width)=>{
      g.lineWidth=width;g.strokeStyle=color;g.stroke(p);
    };
    const fill=(key,color)=>{
      const p=typeof key==="string"?features.get(key):key;
      if(p){g.fillStyle=color;g.fill(p);}
    };
    g.lineJoin=g.lineCap="round";
    stroke(outline,"#d4cfbc",6/scale);
    stroke(outline,"#fffdf7",4/scale);
    g.save();g.clip(outline);
    fill(outline,"#d9e4b9");
    fill("pasture","#bdd495");fill("pasture",field);
    for(const type of ["corn","field","weeds"]){
      fill(type,type==="weeds"?"#c3d4a6":"#e7d698");fill(type,strokes);
    }
    fill(woods,"#8eb494");
    g.save();g.clip(woods);
    fill(specks,"#78a080");
    stroke(specks,"#54866877",.65/scale);
    g.restore();
    for(const [width,p] of roads)stroke(p,"#8c886b9a",width+1.9/scale);
    fill("terrace","#fcf4dc");
    for(const [width,p] of roads)stroke(p,width>3?"#fffbea":"#fcf4dc",Math.max(width,.95/scale));
    fill("ponds","#80bdc8");
    if(features.has("ponds"))stroke(features.get("ponds"),"#f1fcff",1.5/scale);
    fill(row,"#48755b");stroke(row,"#f9fae9",.7/scale);
    const houses=features.get("campus-house");
    if(houses){
      g.save();g.translate(1.6/scale,2/scale);fill(houses,"#53423862");g.restore();
      fill(houses,"#c18c73");stroke(houses,"#865747",.72/scale);
    }
    g.restore();
    g.setLineDash([5/scale,3/scale]);stroke(outline,"#776e5b",1/scale);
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
