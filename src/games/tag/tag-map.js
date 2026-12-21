// 散歩の地図から道路と建物だけを借りる。試合の札や人は毎回現在の状態から描く。
import { SAFE_RADIUS } from "./tag-npc.js";
import { radarRange } from "./tag-rules.js";
import { FLIGHT_SPEED } from "./tag-flight.js";
import { AREAS } from "./tag-areas.js";

const paper="#f6f7f3", ink="#23392a", gold="#e0b43a", green="#3d6b35";
const labels=["鳥","虫","植"];
const size=256, half=size/2;

// 受付の地図は北を上に固定。すべて同じ縮尺で、学内のどこかを見比べられる。
export function drawAreaPreview(canvas,terrain,area) {
  const g=canvas.getContext("2d"), {image,x,z,scale}=terrain;
  const span=AREAS.campus.radius*2+200, k=canvas.width/span;
  const left=AREAS.campus.x-span/2, top=AREAS.campus.z-span/2;
  g.fillStyle=paper;
  g.fillRect(0,0,canvas.width,canvas.height);
  g.drawImage(image,(left-x)*scale,(top-z)*scale,span*scale,span*scale,0,0,canvas.width,canvas.height);
  g.beginPath();
  g.arc((area.x-left)*k,(area.z-top)*k,area.radius*k,0,Math.PI*2);
  g.strokeStyle=ink; g.lineWidth=10; g.stroke();
  g.strokeStyle=gold; g.lineWidth=6; g.stroke();
  g.rect(0,0,canvas.width,canvas.height);
  g.fillStyle="rgba(35,57,42,.46)";
  g.fill("evenodd");
}

export function mapOffset(me,p,scale) {
  const x=(p.x-me.x)*scale, z=(p.z-me.z)*scale;
  const c=Math.cos(me.yaw), s=Math.sin(me.yaw);
  return { x:c*x-s*z, y:s*x+c*z };
}

export function mapCards({cards,me,hunt,taken,prize,radius,sense,focusPrize}) {
  const pins=[];
  for (const card of cards) {
    if (card.unavailable || card.masked || (card.prize && card!==focusPrize?.card)) continue;
    if (hunt ? !card.active : taken.has(card.record.id) || (card.special && !prize)) continue;
    const d2=(card.x-me.x)**2+(card.z-me.z)**2;
    if (d2>radius*radius) continue;
    const highlight=hunt ? sense && card.index>=0 && card.value>Math.max(2,me.score.slots[card.index])
      : !!card.special;
    pins.push({card,highlight:!!card.prize || highlight,d2});
  }
  return pins;
}

// 未発見の各種から最寄りの一枚。遠い札は地図の縁に寄せて方向を伝える。
export function targetPins(cards,me,scale) {
  const closest=new Map();
  for (const c of cards) {
    if (!c.target || me.targets?.has(c.target)) continue;
    const p=mapOffset(me,c,scale), d=Math.hypot(p.x,p.y);
    if (!(closest.get(c.target)?.d<=d)) closest.set(c.target,{...p,d,id:c.target});
  }
  const pins=[];
  for (const p of [...closest.values()].sort((a,b)=>a.d-b.d)) {
    const theta=Math.atan2(p.y,p.x);
    const r=Math.min(half-24,Math.max(41,p.d));
    for(const offset of [0,-.38,.38,-.76,.76]) {
      const x=r*Math.cos(theta+offset),y=r*Math.sin(theta+offset);
      if(pins.some(q=>Math.hypot(q.x-x,q.y-y)<37)) continue;
      pins.push({x,y,id:p.id});
      break;
    }
  }
  return pins;
}

export function createTagMap(canvas,terrain,colors) {
  const g=canvas.getContext("2d");
  function paint(fill,stroke,line=3) {
    if (fill) { g.fillStyle=fill; g.fill(); }
    if (stroke) { g.strokeStyle=stroke; g.lineWidth=line; g.stroke(); }
  }
  function disk(x,y,r,fill,stroke,line) {
    g.beginPath(); g.arc(x,y,r,0,2*Math.PI); paint(fill,stroke,line);
  }
  function draw({me,cards,others,run,hunt,phase,area,focusPrize,live},now,prize) {
    const sense=run.timers.sense>now, hiding=run.timers.hide>now;
    const range=radarRange(sense,run.stats.sense,me.f);
    const radius=sense ? range*1.12 : me.f ? FLIGHT_SPEED*4 : hunt ? 110 : 68;
    const scale=half/radius;
    const {image,x,z,scale:px}=terrain;
    g.save();
    g.translate(half,half);
    g.lineJoin="round";
    g.fillStyle=paper;
    g.fillRect(-half,-half,size,size);
    g.save();
    g.rotate(me.yaw);
    const r=radius*px;
    g.globalAlpha=.74;
    g.drawImage(image,(me.x-x)*px-r,(me.z-z)*px-r,2*r,2*r,-half,-half,size,size);
    g.restore();
    if (area && Math.hypot(me.x-area.x,me.z-area.z)+radius*1.45>=area.radius) {
      const p=mapOffset(me,area,scale);
      disk(p.x,p.y,area.radius*scale,null,ink,5);
      g.setLineDash([8,6]);
      disk(p.x,p.y,area.radius*scale,null,paper,3);
      g.setLineDash([]);
    }
    if (!hunt) for (const {card} of live || []) {
      const red=card.team==="red";
      if (card.claimed || red && !me.it) continue;
      const p=mapOffset(me,card,scale);
      disk(p.x,p.y,SAFE_RADIUS*scale,red ? "#cb412b55" : "#ffe17044",ink,6);
      disk(p.x,p.y,SAFE_RADIUS*scale,null,red ? "#ff6951" : gold,3);
    }
    // 札が密集したら、察知中の加点札と近いものを優先する。
    const pins=mapCards({me,cards,hunt,taken:run.taken,prize,radius,sense,focusPrize});
    const used=[{x:0,y:0,radius:17}];
    const counts=[0,0,0];
    g.textAlign="center"; g.textBaseline="middle";
    g.font='bold 26px "Zen Maru Gothic", sans-serif';
    pins.sort((a,b)=>(b.card.prize||0)-(a.card.prize||0) || Number(b.highlight)-Number(a.highlight) ||
      (hunt && Number(a.card.index<0)-Number(b.card.index<0)) || a.d2-b.d2);
    for (const {card,highlight} of pins) {
      if (used.length>(hunt ? 7 : sense ? 6 : 12)) break;
      const p=mapOffset(me,card,scale);
      // 矢印の近くは分類色だけ残す。小さくなっても、向かっている札を見失わせない。
      const category=hunt && labels[card.index];
      const label=Math.hypot(p.x,p.y)>44 ? category : "";
      if (label && counts[card.index]>=2 && !highlight) continue;
      const radius=label ? 19 : highlight || category ? 8 : 5;
      if (Math.hypot(p.x,p.y)>half-radius-4 || used.some(q=>
        (p.x-q.x)**2+(p.y-q.y)**2<(radius+q.radius+(q===used[0]?0:8))**2)) continue;
      used.push({...p,radius});
      if (highlight) disk(p.x,p.y,radius+6,card.team==="red" ? "#f06049" : card.target ? "#6fedd2" : gold,ink,3);
      if (label) {
        counts[card.index]++;
        disk(p.x,p.y,radius,colors[card.index],paper,2);
        g.fillStyle=card.index===1 ? ink : paper;
        g.fillText(label,p.x,p.y+1);
      } else disk(p.x,p.y,radius,category ? colors[card.index] : highlight ? gold : paper,ink,2);
    }
    if (!hunt) for (const p of targetPins(cards,me,scale)) {
      disk(p.x,p.y,17,"#8cf3db",ink,3);
      g.fillStyle=ink;
      g.fillText(String(p.id),p.x,p.y+1);
    }
    for (const other of others.values()) {
      if (!other.detected && (!other.shared || Math.hypot(other.x-me.x,other.z-me.z)>radius)) continue;
      const p=mapOffset(me,other,scale);
      // すぐ近くの相手も、自分の矢印に隠さず方角を残す。
      const d=Math.hypot(p.x,p.y);
      const k=d ? Math.max(1,23/d) : 1;
      g.save();
      g.translate(p.x*k,d ? p.y*k : -23);
      if (!other.detected) disk(0,0,10,null,"#f06049",4); // ほかの鬼が見つけている逃走者（朱色の輪）
      else if (phase==="chase" && other.it) {
        g.rotate(Math.PI/4);
        g.beginPath(); g.rect(-12,-12,24,24); paint("#f06049",ink,5);
      } else disk(0,0,12,ink,paper,4);
      g.restore();
    }
    // 自分は常に上向き。隠密は破線、察知は外周の二重線で示す。
    if (sense) disk(0,0,half-5,null,gold,8);
    if (hiding) {
      g.setLineDash([6,5]);
      disk(0,0,20,null,ink,3);
      g.setLineDash([]);
    }
    g.beginPath(); g.moveTo(0,-17); g.lineTo(12,12); g.lineTo(0,6); g.lineTo(-12,12); g.closePath();
    paint(hiding ? paper : green,ink,7);
    paint(null,paper,3);
    g.restore();
  }
  return draw;
}
