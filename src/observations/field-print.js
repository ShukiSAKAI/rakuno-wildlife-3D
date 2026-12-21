import {icon} from "../ui/icons.js";
import {illustration} from "../ui/field-art.js";
import {setupImageSave} from "./photo.js";
import {esc} from "../exploration/elements.js";

// 印刷する一枚の準備から保存まで。この窓を閉じたら、遅れて届いた別の札を開かない。
export function fieldPrint({panelOpened,panelClosed}) {
  const panel=document.createElement("dialog");
  panel.id="summary-card";
  panel.hidden=true;
  panel.setAttribute("aria-describedby","sc-note");
  document.body.append(panel);
  const get=sel=>panel.querySelector(sel);
  let job;
  function close(){
    if(!job)return;
    job.abort();job=null;
    panel.close();
    panel.hidden=true;
    panelClosed();
  }
  panel.oncancel=e=>{e.preventDefault();close();};
  panel.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==="Escape"){e.preventDefault();close();}
  };
  for(const type of ["click","pointerdown","mousedown","touchstart","wheel"])
    panel.addEventListener(type,e=>e.stopPropagation(),{passive:true});

  function open({title,note,alt,filename,share,route,draw}){
    if(job)return;
    const controller=job=new AbortController();
    const {signal}=controller;
    panel.setAttribute("aria-label",title);
    panel.innerHTML=`<div class="sc-head">
      <b>${illustration(route?"book":"photo")} ${esc(title)}</b>
      <button type="button" class="sc-close" aria-label="閉じる" autofocus>${icon("close")}</button></div>
      <div class="sc-body">
        <p id="sc-note" class="sc-note"${route?" hidden":""}>${esc(note)}</p>
        ${route?`<label class="sc-marks"><input type="checkbox" checked>地図に足あと・観察地点・現在地を表示</label>`:""}
        <p class="sc-loading" role="status">画像を準備中…</p>
        <div class="sc-picture" hidden><img class="sc-img" alt="${esc(alt)}"></div>
      </div>
      <div class="sc-buttons">
        <button type="button" class="sc-zoom" aria-pressed="false" hidden>${icon("search")}<span>拡大</span></button>
        <span class="sc-files"></span>
        <button type="button" class="sc-close-btn">戻る</button>
      </div>`;
    get(".sc-close").onclick=get(".sc-close-btn").onclick=close;
    const body=get(".sc-body"),box=get(".sc-picture"),zoom=get(".sc-zoom"),status=get(".sc-loading");
    function enlarge(){
      const large=box.classList.toggle("sc-large");
      zoom.setAttribute("aria-pressed",String(large));
      zoom.querySelector("span").textContent=large?"全体":"拡大";
      box.scrollLeft=0;
      body.scrollTop=large?box.offsetTop:0;
    }
    zoom.onclick=enlarge;
    box.querySelector("img").onclick=enlarge;
    const marks=get(".sc-marks input");
    async function render(){
      const files=get(".sc-files");
      files.replaceChildren();
      try{
        const {url,notice}=await draw(signal,!!marks?.checked);
        if(signal.aborted)return;
        status.hidden=!notice;
        status.textContent=notice||"";
        get(".sc-img").src=url;
        box.hidden=zoom.hidden=false;
        files.innerHTML=`${share && navigator.share?`<button type="button" class="sc-share">${icon("link")} 送る</button>`:""}
          <a class="sc-save" download="${esc(filename)}">${icon("photo")} 画像を保存</a>`;
        const save=get(".sc-save");
        save.href=url;
        setupImageSave(save);
        const send=get(".sc-share");
        if(send)send.onclick=async()=>{
          try{
            const file=new File([await (await fetch(url)).blob()],filename,{type:"image/png"});
            if(!signal.aborted)await navigator.share(navigator.canShare?.({files:[file]})?{...share,files:[file]}:share);
          }catch(e){
            if(!signal.aborted&&e?.name!=="AbortError"){
              status.hidden=false;
              status.textContent="共有できませんでした。画像を保存してから試してください。";
            }
          }
        };
      }catch{
        if(signal.aborted)return;
        box.hidden=zoom.hidden=true;
        status.hidden=false;
        status.textContent="画像を作れませんでした。戻ってもう一度試してください。";
      }
    }
    if(marks)marks.onchange=render;
    panel.hidden=false;
    panel.showModal();
    panelOpened();
    render();
  }
  return {panel,open,close};
}

const heading=px=>`700 ${px}px "Zen Maru Gothic",sans-serif`;
const body=px=>`500 ${px}px "Zen Kaku Gothic New",sans-serif`;
const green="#254f42",ink="#203b32",muted="#4e6356",paper="#fff9e9",milk="#fffdf7";
function canvasSheet(width,height){
  const c=document.createElement("canvas");c.width=width;c.height=height;
  const g=c.getContext("2d");
  g.fillStyle=paper;g.fillRect(0,0,width,height);
  g.fillStyle=green;g.fillRect(0,0,width,98);
  g.fillStyle=milk;g.font=heading(29);
  g.fillText("酪農学園大学　いきもの散歩",36,45);
  g.font=body(21);
  return {c,g};
}

// 地図は散歩画面と同じ学内境界と建物から描く。現在地や足あとは画像の保存前に外せる。
export function walkCard({sum,bingo,walkDist,walkSpots,walkTrail,player,campusPolys,osm,toXZ,day},includeMarks){
  const W=900,H=1100;
  const {c,g}=canvasSheet(W,H);
  g.fillText("野帳のまとめ　"+day,36,78);
  g.textAlign="right";g.font=heading(26);g.fillText(sum.rank,864,64,388);g.textAlign="left";

  const stats=[
    ["登録した種",`${sum.found} / ${sum.total}種`],
    ["歩いた距離",`${Math.round(walkDist)} m`],
    ["写真ビンゴ",bingo ? `${bingo.done} / ${bingo.size}マス　${bingo.lines}列` : "未開始"],
    ["今回の観察",walkSpots.length+"か所"],
  ];
  const cardW=(W-72-36)/4;
  stats.forEach(([label,value],i)=>{
    const x=36+i*(cardW+12);
    g.fillStyle=i%2?"#e4ecda":milk;g.beginPath();g.roundRect(x,118,cardW,90,12);g.fill();
    g.fillStyle=muted;g.font=body(19);g.fillText(label,x+12,151,cardW-24);
    g.fillStyle=green;g.font=heading(25);g.fillText(value,x+12,187,cardW-24);
  });
  const mx=36,my=226,mw=W-72,mh=420;
  g.fillStyle="#eef3ea";g.strokeStyle="#9ab390";g.lineWidth=2;
  g.beginPath();g.roundRect(mx,my,mw,mh,14);g.fill();g.stroke();
  const allPts = campusPolys.flat();
  const minX = Math.min(...allPts.map((p) => p[0])), maxX = Math.max(...allPts.map((p) => p[0]));
  const minZ = Math.min(...allPts.map((p) => p[1])), maxZ = Math.max(...allPts.map((p) => p[1]));
  const spanX = (maxX - minX) || 1, spanZ = (maxZ - minZ) || 1;
  const pad = 22, scale = Math.min((mw - pad * 2) / spanX, (mh - pad * 2) / spanZ);
  const ox = mx + (mw - spanX * scale) / 2, oz = my + (mh - spanZ * scale) / 2;
  const proj = (x, z) => [ox + (x - minX) * scale, oz + (z - minZ) * scale];
  g.save();
  g.beginPath(); g.roundRect(mx, my, mw, mh, 10); g.clip();
  // キャンパス境界
  g.fillStyle = "#dce8cb"; g.strokeStyle = "#709574"; g.lineWidth = 2;
  for (const poly of campusPolys) {
    g.beginPath();
    poly.forEach(([x, z], idx) => { const [px, pz] = proj(x, z); if (idx === 0) g.moveTo(px, pz); else g.lineTo(px, pz); });
    g.closePath(); g.fill(); g.stroke();
  }
  // 建物
  g.fillStyle = "rgba(166, 89, 53, .45)";
  for (const b of osm.buildings) {
    if (b.part || b.pts.length < 3) continue;
    g.beginPath();
    b.pts.forEach(([lon, lat], idx) => { const [wx, wz] = toXZ(lon, lat); const [px, pz] = proj(wx, wz); if (idx === 0) g.moveTo(px, pz); else g.lineTo(px, pz); });
    g.closePath(); g.fill();
  }
  if(includeMarks){
    // 歩いた足あと
    g.strokeStyle = "#164c3b"; g.lineWidth = 5; g.lineCap = "round"; g.lineJoin = "round";
    for (const seg of walkTrail) {
      if (seg.length < 2) continue;
      g.beginPath();
      seg.forEach(([x, z], idx) => { const [px, pz] = proj(x, z); if (idx === 0) g.moveTo(px, pz); else g.lineTo(px, pz); });
      g.stroke();
    }
    // 今回観察した地点
    for (const sp of walkSpots) {
      const [px, pz] = proj(sp.x, sp.z);
      g.fillStyle = "#e0b43a"; g.strokeStyle = "#1c1d1b"; g.lineWidth = 2;
      g.beginPath(); g.arc(px, pz, 7, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    // 現在地
    const [mpx, mpz] = proj(player.x, player.z);
    g.fillStyle = "#b14428"; g.strokeStyle = "#fff"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(mpx,mpz-13);g.lineTo(mpx+13,mpz);g.lineTo(mpx,mpz+13);g.lineTo(mpx-13,mpz);g.closePath(); g.fill(); g.stroke();  }
  g.restore();

  g.fillStyle=muted;g.font=body(19);
  if(includeMarks){
    g.fillStyle="#164c3b";g.fillRect(55,676,42,5);g.fillText("歩いた道",110,685);
    g.fillStyle="#e0b43a";g.strokeStyle=ink;g.lineWidth=2;
    g.beginPath();g.arc(340,678,7,0,Math.PI*2);g.fill();g.stroke();
    g.fillStyle=ink;g.fillText("今回の観察地点",365,685);
    g.fillStyle="#b14428";g.save();g.translate(693,677);g.rotate(Math.PI/4);g.fillRect(-9,-9,18,18);g.restore();
    g.fillStyle=ink;g.fillText("現在地",717,685);
  }else g.fillText("酪農学園大学のキャンパス",36,683);
  g.font=heading(26);g.fillStyle=green;g.fillText("最近、野帳に登録した生き物",36,742);
  if(sum.recent.length){
    sum.recent.forEach(({name,group},i)=>{
      const x=36+(i%2)*420,y=766+Math.floor(i/2)*59;
      g.fillStyle=milk;g.beginPath();g.roundRect(x,y,408,50,8);g.fill();
      g.font=body(17);
      const width=group ? Math.min(116,g.measureText(group).width):0;
      g.fillStyle=muted;g.textAlign="right";g.fillText(group,x+395,y+32,116);g.textAlign="left";
      g.fillStyle=ink;g.font=heading(22);g.fillText(name,x+13,y+33,366-width);
    });
  }else{
    g.font=body(23);g.fillStyle=muted;
    g.fillText(sum.found ? "表示できる登録がありません。" : "散歩で見つけた写真を報告すると、ここに生き物の名前が並びます。",36,815,828);
  }
  g.fillStyle=muted;g.font=body(18);
  g.fillText("学内の観察記録　iNaturalist「酪農学園大学の生き物マップ」",36,H-53);
  g.fillText("地図 © OpenStreetMap contributors　www.openstreetmap.org/copyright",36,H-23,826);
  return {url:c.toDataURL("image/png")};
}

// 元の一枚が掲載できる場合に限って取り込む。失敗した写真を別の人の同種の写真で置き換えない。
async function fetchPrint(url,signal){
  const request=new AbortController();
  const stop=()=>request.abort();
  signal.addEventListener("abort",stop,{once:true});
  const timer=setTimeout(stop,12000);
  let src;
  try{
    const response=await fetch(url,{mode:"cors",cache:"reload",signal:request.signal});
    if(!response.ok)throw new Error("photo");
    const img=new Image();
    src=URL.createObjectURL(await response.blob());
    img.src=src;
    await img.decode();
    return img;
  }finally{
    signal.removeEventListener("abort",stop);
    clearTimeout(timer);
    if(src)URL.revokeObjectURL(src);
  }
}

export async function speciesCard({o,rights,name,group,game,by},signal){
  let image;
  if(rights){
    try{image=await fetchPrint(o.photo.replace(/\/(small|square|thumb)\./,"/medium."),signal);}
    catch{ /* 明示して、元の観察記録への案内を載せる。 */ }
  }
  if(signal.aborted)return {};
  const W=900,M=38,pw=W-2*M;
  // 長い学名や作者、出典を途中で切らない。必要な行数を測って画像の高さを決める。
  const measure=document.createElement("canvas").getContext("2d"),lines=[];
  const line=(text,font,color,height,gap=0)=>{
    measure.font=font;
    let run="";
    for(const ch of text){
      if(run&&measure.measureText(run+ch).width>pw){
        lines.push({text:run,font,color,height,gap});run="";gap=0;
      }
      run+=ch;
    }
    if(run)lines.push({text:run,font,color,height,gap});
  };
  const notice=image?"":rights?"写真を読み込めなかったので、名前と観察記録の札を作りました。":"写真の利用条件に合わせて、名前と観察記録を載せています。";
  const photoH=image?554:218;
  if(image){
    line(`写真　${rights.author}（${rights.label}）`,body(21),muted,30,15);
    line("https://www.inaturalist.org/photos/"+o.photo.split("/").at(-2),body(18),muted,25);
    line(rights.url,body(18),muted,25);
  }
  line(name,heading(46),green,61,20);
  if(o.sci)line(o.sci,`italic ${body(25)}`,muted,37);
  line(by+"（iNaturalist）の観察記録",heading(25),ink,38,20);
  const observed=Date.parse(o.date);
  const date=Number.isFinite(observed)?new Intl.DateTimeFormat("ja",{dateStyle:"long",timeZone:"UTC"}).format(observed):"日付不明";
  line(`${date}　酪農学園大学`,body(23),ink,34);
  line("https://www.inaturalist.org/observations/"+o.id,body(20),muted,30,6);
  line("ゲーム　"+game,body(18),muted,29,24);
  const H=124+photoH+lines.reduce((v,a)=>v+a.gap+a.height,0)+38;
  const {c,g}=canvasSheet(W,H);
  g.fillText("学内の生き物　／　"+group,36,78,824);
  g.fillStyle="#e6edda";g.beginPath();g.roundRect(M,124,pw,photoH,14);g.fill();
  if(image){
    const scale=Math.min(pw/image.width,photoH/image.height);
    const w=image.width*scale,h=image.height*scale;
    g.drawImage(image,(W-w)/2,124+(photoH-h)/2,w,h);
  }else{
    g.fillStyle=green;g.textAlign="center";g.font=heading(38);
    g.fillText(group,W/2,220,pw-32);
    g.font=body(24);g.fillText("写真は元の観察記録からご覧ください",W/2,280,pw-32);g.textAlign="left";
  }
  let y=124+photoH;
  for(const item of lines){
    y+=item.gap;
    g.fillStyle=item.color;g.font=item.font;
    g.fillText(item.text,M,y+item.height*.8,pw);
    y+=item.height;
  }
  return {url:c.toDataURL("image/png"),notice};
}
