// 観戦・上位表示・全順位で同点の扱いをそろえる。得点を伏せる試合では呼ばない。
export function tiedPlace(rows,points) {
  return 1+rows.reduce((n,row)=>n+Number(row[4]>points),0);
}

const W=560,H=500,R=222,half=17;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

// 名前が重なるスタート直後と端に寄ったときも、印を残して近い空き行を選ぶ。
export function watchLabels(points) {
  const labels=[];
  for(const p of points) {
    const {width}=p,halfW=width/2;
    const open=(x,y)=>x>=halfW+5 && x<=W-halfW-5 && y>=half+4 && y<=H-half-4 &&
      !points.some(q=>Math.abs(x-q.x)<halfW+15&&Math.abs(y-q.y)<half+15) &&
      !labels.some(q=>Math.abs(x-q.x)<(width+q.width)/2+4&&Math.abs(y-q.y)<half*2+2);
    const center=clamp(p.x,halfW+6,W-halfW-6);
    let box=null,best=Infinity;
    function tryAt(x,y) {
      const score=(x-p.x)**2+(y-p.y)**2;
      if(score>=best||!open(x,y))return;
      best=score;
      box={x,y,width,p};
    }
    for(let d=36;d<H && d*d<=best;d+=37) {
      tryAt(center,p.y-d);
      tryAt(center,p.y+d);
      if(d===36){
        tryAt(p.x-halfW-18,p.y);
        tryAt(p.x+halfW+18,p.y);
      }
    }
    // 縦一列に並んだときなどは左右に余白を探す。
    if(best>100**2)for(const x of [halfW+6,W/2,W-halfW-6]){
      for(let y=24;y<H-half;y+=37)tryAt(x,y);
    }
    if(box)labels.push(box);
  }
  return labels;
}

const grounds=new WeakMap();
function background(canvas,terrain,area) {
  const old=grounds.get(canvas);
  if(old?.area===area && old.terrain===terrain)return old.base;
  const base=document.createElement("canvas");
  base.width=W;base.height=H;
  const g=base.getContext("2d");
  g.fillStyle="#e1ebd6";g.fillRect(0,0,W,H);
  g.beginPath();g.arc(W/2,H/2,R,0,Math.PI*2);
  g.fillStyle="#fff9e9";g.fill();
  if(terrain?.image) {
    const {image,x,z,scale}=terrain,span=2*area.radius*scale;
    g.save();g.clip();g.globalAlpha=.72;
    g.drawImage(image,(area.x-x)*scale-span/2,(area.z-z)*scale-span/2,span,span,W/2-R,H/2-R,2*R,2*R);
    g.restore();
  }
  g.lineWidth=2;g.strokeStyle="#718968";g.setLineDash([7,5]);g.stroke();
  grounds.set(canvas,{base,terrain,area});
  return base;
}

export function drawWatchMap(canvas,terrain,area,rows,caught) {
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
  const g=canvas.getContext("2d"),scale=R/area.radius;
  const x=v=>W/2+(v-area.x)*scale, y=v=>H/2+(v-area.z)*scale;
  g.save();g.resetTransform();g.drawImage(background(canvas,terrain,area),0,0);
  g.font='700 23px "Zen Maru Gothic",sans-serif';
  const names=rows.length<=8;
  const points=rows.map(([name,a,b,it])=>({name,x:x(a),y:y(b),it,
    ink:it?"#963d27":"#1c5141",width:names?Math.min(170,g.measureText(name).width+20):0}));
  const labels=names?watchLabels(points):[];
  g.lineWidth=2;
  for(const {x,y,p} of labels) {
    g.strokeStyle=p.ink;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(x,y);g.stroke();
  }
  g.textAlign="center";g.textBaseline="middle";
  for(const {x,y,width,p} of labels) {
    g.fillStyle="#fffaf0";g.strokeStyle=p.ink;
    g.beginPath();g.roundRect(x-width/2,y-half,width,2*half,10);g.fill();g.stroke();
    g.fillStyle=p.ink;g.fillText(p.name,x,y+1,width-14);
  }
  g.lineWidth=3;g.strokeStyle="#fffaf0";g.lineJoin="round";
  for(const p of points) {
    g.fillStyle=p.ink;g.beginPath();
    if(p.it){g.moveTo(p.x,p.y-15);g.lineTo(p.x+14,p.y+10);g.lineTo(p.x-14,p.y+10);g.closePath();}
    else g.arc(p.x,p.y,10,0,Math.PI*2);
    g.fill();g.stroke();
  }
  if(caught){
    g.strokeStyle="#af5624";
    for(const r of [16,22]){g.beginPath();g.arc(x(caught.x),y(caught.z),r,0,Math.PI*2);g.stroke();}
  }
  g.restore();
}
