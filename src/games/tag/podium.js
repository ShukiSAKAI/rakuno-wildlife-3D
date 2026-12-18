import {awards} from "./tag-report.js";
import {cleanStyle} from "../../community/activity.js";
import {icon} from "../../ui/icons.js";
import {motionPreference} from "../../ui/motion.js";

export function podium(rows,esc){
  const top=[rows[1],rows[0],rows[2]].filter(Boolean);
  const tags=top.map(p=>`<div class="podium-name${p.me?" tag-me":""}"><b>${p.rank}位　${p.points}点</b><bdi>${esc(p.name)}</bdi></div>`).join("");
  return `<section class="podium" aria-label="表彰台">
    <canvas width="660" height="306" data-cast="${top.map(p=>cleanStyle(p.style)).join(",")}" data-podium="${top.map(p=>p.rank).join(",")}" aria-hidden="true"></canvas>
    <div class="podium-names">${tags}</div>
    ${motionPreference.matches?"":Array.from({length:18},(_,i)=>`<i aria-hidden="true" style="left:${(i*37)%96}%;animation-delay:${(i*17)%13/10}s"></i>`).join("")}
  </section>`;
}
export function distinctions(rows,esc){
  const list=awards(rows);
  if(!list.length)return "";
  return `<details class="tag-help honors"><summary>${icon("medal")}特別賞　${list.length}部門</summary>${list.map(a=>
    `<div><b>${a.title}</b><strong>${a.value}</strong><span>${a.names.map(esc).join("、")}</span></div>`).join("")}</details>`;
}
export function journey(path,label){
  if(!Array.isArray(path)||path.length<2||path.length>37||!path.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isSafeInteger)))return "";
  return `<details class="tag-help journey"><summary>${label}の順位と移動経路</summary><canvas width="600" height="250" data-path="${JSON.stringify(path)}" aria-label="最高${Math.min(...path.map(p=>p[2]))}位、最終${path.at(-1)[2]}位"></canvas><small>左は順位の推移、右は北を上にした経路の概略。金色がゴールです。</small></details>`;
}
export function drawJourney(root){
  const canvas=root.querySelector("canvas[data-path]");
  if(!canvas)return;
  const path=JSON.parse(canvas.dataset.path),g=canvas.getContext("2d");
  const xs=path.map(p=>p[0]),zs=path.map(p=>p[1]),ranks=path.map(p=>p[2]);
  const left=Math.min(...xs),top=Math.min(...zs),w=Math.max(...xs)-left,h=Math.max(...zs)-top;
  const k=190/Math.max(1,w,h),bottom=Math.max(2,...ranks);
  g.fillStyle="#eef1e6";g.fillRect(0,0,600,250);
  g.fillStyle="#d4ddce";g.fillRect(320,12,2,226);
  g.font="bold 21px sans-serif";g.fillStyle="#304439";
  g.fillText("1位",10,37);g.fillText(bottom+"位",10,224);
  g.fillText("北 ↑",526,30);
  for(const chart of [true,false]){
    const points=path.map(([x,z,r],i)=>chart?[68+222*i/(path.length-1),30+(r-1)*186/(bottom-1)]:[456+(x-left-w/2)*k,130+(z-top-h/2)*k]);
    g.strokeStyle="#426a57";g.lineWidth=5;g.lineJoin="round";
    g.beginPath();for(const pt of points)g.lineTo(...pt);g.stroke();
    for(const pt of [points[0],points.at(-1)]){
      g.beginPath();g.arc(...pt,9,0,Math.PI*2);g.fillStyle=pt===points[0]?"white":"#f0c156";g.fill();g.stroke();
    }
  }
}
