import { motionPreference } from "../../ui/motion.js";
// 試合中だけ使う札・範囲の目印と参加者。散歩の観察マーカーは変更しない。
import { createTagWind } from "./tag-wind.js";
import { SAFE_RADIUS } from "./tag-npc.js";
import * as THREE from "three";
import { icon, monoMask } from "../../ui/icons.js";
import { makePerson, makeStellersSeaEagle, makeWhiteTailedEagle, seatRider, outfitArrived } from "../../characters/models.js";
import { disposeModel } from "../../characters/model-resources.js";
import { nameLabel } from "../../community/net.js";
import { traits, SKILLS } from "./tag-rules.js";
import { createHuntPhotos, photoWidth, printPhoto } from "../hunt/hunt-photos.js";

const symbols = { Mammalia:"paw", Insecta:"bug", Plantae:"leaf", Aves:"bird", Arachnida:"spider",
  Reptilia:"snake", Amphibia:"frog", Mollusca:"snail", Fungi:"mushroom" };

export const cardSymbol=card=>card.masked ? "book" : symbols[card.record.iconic] || "leaf";

// 画面のボタンと同じ線画を、野帳から切り取った小さな札に刷る。
function cardMaterial(label, symbol, special, color) {
  const c = document.createElement("canvas");
  c.width = 160; c.height = 192;
  const g = c.getContext("2d");
  const ink="#23392a", paper="#f6f7f3", accent=special ? "#e0b43a" : color;
  // 分類色の表紙に生成りの丸い台紙。影と下の見出しは雪の上でも読める濃さを保つ。
  g.beginPath(); g.roundRect(6,4,148,156,16);
  g.fillStyle=ink; g.fill();
  g.beginPath(); g.roundRect(11,9,138,146,12);
  g.fillStyle=paper; g.fill();
  g.globalAlpha=special ? 1 : .62;
  g.fillStyle=accent; g.fill(); g.globalAlpha=1;
  g.beginPath(); g.arc(80,58,43,0,Math.PI*2);
  g.fillStyle=paper; g.fill();
  g.fillStyle=ink; g.fillRect(7,108,146,44);
  g.font='bold 32px "Zen Maru Gothic",sans-serif'; g.textAlign="center"; g.fillStyle=paper;
  g.fillText(label,80,141,134);
  g.beginPath(); g.moveTo(59,157); g.lineTo(101,157); g.lineTo(80,185); g.closePath();
  g.fillStyle=accent; g.fill(); g.strokeStyle=ink; g.lineWidth=4; g.stroke();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mask = monoMask(symbol);
  if (mask) g.drawImage(mask,47,25,66,66);
  else {
    const img = new Image();
    const markup = icon(symbol);
    const svg = (markup.startsWith("<svg") ? markup : icon("book")).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ').replaceAll("currentColor", "#3d6b35");
    img.onload = () => { g.drawImage(img,47,25,66,66); tex.needsUpdate = true; };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    tex.addEventListener("dispose", () => { img.onload = null; });
  }
  return new THREE.SpriteMaterial({map:tex, depthWrite:false, transparent:true});
}

// 鬼の札は参加者ごとに一度だけ描き、交代時は通常の名札と表示を切り替える。
function oniLabel(name) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  const font = "bold 42px system-ui, sans-serif";
  g.font = font;
  const letters = Array.from(name);
  const tail = letters.splice(-2).join(""); // 同名の参加者に付く番号を残す
  while (letters.length && g.measureText(name).width > 294) {
    letters.pop();
    name = letters.join("") + "…" + tail;
  }
  const w = Math.ceil(g.measureText(name).width) + 104;
  c.width = w; c.height = 104;
  g.strokeStyle = "#23392a"; g.lineWidth = 7; g.lineJoin = "round";
  g.fillStyle = "#a53421";
  g.beginPath(); g.roundRect(4,4,w-8,74,16); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(w/2-22,75); g.lineTo(w/2,100); g.lineTo(w/2+22,75);
  g.stroke(); g.fill();
  g.fillStyle = "#23392a"; g.beginPath(); g.roundRect(12,12,62,58,10); g.fill();
  g.fillStyle="#fffaf0"; g.font = font; g.textBaseline = "middle"; g.fillText(name,86,43);
  g.fillStyle = "#f6f7f3"; g.font = "bold 50px system-ui, sans-serif";
  g.textAlign = "center"; g.fillText("鬼",43,43);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map, sizeAttenuation:false, depthTest:true, depthWrite:false, toneMapped:false,
  }));
  sprite.renderOrder = 6; // 同じ画面位置にある収集札より前に描く。建物には引き続き隠れる。
  sprite.center.set(.5,0); // 下端の三角を頭上に固定し、顔にかぶせない
  sprite.position.y = 2.1;
  sprite.userData.nameTag = true;
  return sprite;
}

function addBoundary(root,groundAt,area) {
  const edge = [], steps = Math.ceil(2*Math.PI*area.radius/4);
  for (let i=0; i<=steps; i++) {
    const a = i*2*Math.PI/steps, x = area.x+area.radius*Math.sin(a), z = area.z+area.radius*Math.cos(a);
    edge.push(new THREE.Vector3(x,groundAt(x,z,Infinity)+.8,z));
  }
  const boundary = new THREE.Line(new THREE.BufferGeometry().setFromPoints(edge),
    new THREE.LineDashedMaterial({color:0xe0b43a, dashSize:2, gapSize:1, transparent:true, opacity:.9}));
  boundary.computeLineDistances();
  root.add(boundary);
}

function photoMaterial(img,card,color) {
  const canvas=printPhoto(img,card,color);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.SpriteMaterial({
    map,sizeAttenuation:false,depthWrite:false,transparent:true,toneMapped:false,fog:false,
  });
  return {material,aspect:canvas.width/300,dispose(){map.dispose();material.dispose();}};
}

// 光の芯とにじみを一枚に描き、足元は札に固定したまま常にカメラへ向ける。
function makeBeacon() {
  const canvas=document.createElement("canvas");
  canvas.width=128; canvas.height=256;
  const g=canvas.getContext("2d");
  const light=g.createLinearGradient(0,0,128,0);
  for (const [t,color] of [[0,"#ffd23a00"],[.31,"#ffd23a50"],[.43,"#e0a52aef"],
    [.47,"#ffe579"],[.5,"#ffffe5"],[.53,"#ffe579"],[.57,"#e0a52aef"],[.69,"#ffd23a50"],[1,"#ffd23a00"]])
    light.addColorStop(t,color);
  g.fillStyle=light; g.fillRect(0,0,128,256);
  const fade=g.createLinearGradient(0,0,0,256);
  fade.addColorStop(0,"transparent"); fade.addColorStop(.36,"black");
  g.globalCompositeOperation="destination-in";
  g.fillStyle=fade; g.fillRect(0,0,128,256);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const beacon=new THREE.Mesh(new THREE.PlaneGeometry(1,1).translate(0,.5,0),
    new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,fog:false}));
  beacon.name="注目の札";
  beacon.renderOrder=-1; // 透明な光の手前に写真を刷り、被写体と文字を明るくしすぎない。
  beacon.visible=false;
  return beacon;
}

// 判定と同じ半径を地面に沿って縁取る。予告する札が替わった時だけ頂点を更新。
function safetyRing(red) {
  const segments=180, geo=new THREE.BufferGeometry(), colors=[], indices=[];
  const pos=new THREE.BufferAttribute(new Float32Array((segments+1)*4*3),3);
  const ink=new THREE.Color(0x283b30), gold=new THREE.Color(red ? 0xff6951 : 0xffde72);
  for (let i=0;i<=segments;i++) {
    for (const color of [ink,gold,gold,ink]) colors.push(color.r,color.g,color.b);
    if (i<segments) for (let j=i*4;j<i*4+3;j++) indices.push(j,j+1,j+4,j+1,j+5,j+4);
  }
  geo.setIndex(indices);
  geo.setAttribute("position",pos);
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,
    transparent:true,depthWrite:false,forceSinglePass:true}));
  mesh.renderOrder=2;
  mesh.visible=false;
  let last;
  function show(card,groundAt) {
    mesh.visible=!!card;
    if (!card || card===last) return;
    last=card;
    for (let i=0;i<=segments;i++) {
      const a=i*2*Math.PI/segments;
      for (let j=0;j<4;j++) {
        const radius=SAFE_RADIUS+(j-1.5)*.16;
        const x=card.x+Math.cos(a)*radius, z=card.z+Math.sin(a)*radius;
        pos.setXYZ(i*4+j,x,groundAt(x,z,-Infinity)+.19,z);
      }
    }
    pos.needsUpdate=true;
    geo.computeBoundingSphere();
  }
  return {mesh,show};
}

// 体を包む淡い光と足元から広がる輪。発動のたびに素材を作り直さない。
function rewardGlow(root,reduced) {
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext("2d"), light=ctx.createRadialGradient(64,64,0,64,64,64);
  light.addColorStop(0,"#ffffff65");
  light.addColorStop(.43,"#ffffffde");
  light.addColorStop(1,"#ffffff00");
  ctx.fillStyle=light; ctx.fillRect(0,0,128,128);
  const aura=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),
    transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending}));
  const ring=new THREE.Mesh(new THREE.RingGeometry(.89,1,48),new THREE.MeshBasicMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;
  aura.visible=ring.visible=false;
  root.add(aura,ring);
  let from=-Infinity;
  return {
    start(kind) {
      from=performance.now()/1000;
      const color=kind==="set" ? 0x66ffec : kind==="red" ? 0xff7752 : 0xffda57;
      aura.material.color.setHex(color);
      ring.material.color.setHex(color);
    },
    step(p,now) {
      const t=Math.max(0,(now-from)/1.9);
      aura.visible=t<1;
      ring.visible=t<1 && !reduced.matches;
      if (!aura.visible) return;
      aura.position.set(p.x,p.y+1,p.z);
      aura.scale.set(2.6,3.6,1);
      aura.material.opacity=reduced.matches ? .4 : (.84+.12*Math.sin(12*t))*(1-t*t);
      ring.position.set(p.x,p.y+.14+t*.35,p.z);
      ring.scale.setScalar(.65+2.3*t);
      ring.material.opacity=1-t;
    }
  };
}

export function createTagWorld({scene, camera, cards, groundAt, player, blockedAt, touch, area, cardColor, hunt=false}) {
  const reduced = motionPreference;
  const root = new THREE.Group();
  scene.add(root);
  const pillars=[];
  const glow=rewardGlow(root,reduced);
  const mats = new Map(), sprites = [];
  for (const card of cards) {
    if (card.unavailable) continue;
    const skill = SKILLS[traits(card.record)[0]];
    const symbol = cardSymbol(card);
    const label = card.target ? "目標 "+card.target : card.team==="red" ? "朱札 ＋"+card.prize : card.prize ? "＋"+card.prize+"点" : card.special ? "特別な札" : hunt && card.value ? card.value+"点" : skill;
    const highlight = card.special || card.topic || card.prize;
    const color = card.target ? "#73dbca" : card.masked ? "#c6deae" : cardColor(card.record);
    const key = symbol + label + (highlight ? "-special" : color);
    if (!mats.has(key)) {
      const mat=cardMaterial(label,symbol,card.team==="red" ? false : highlight,card.team==="red" ? "#ff7958" : color);
      // 解禁を待つ間にカメラが札を横切っても、札が画面いっぱいに広がらないようにする。
      if (card.prize) mat.sizeAttenuation=false;
      mats.set(key,mat);
    }
    const sprite = new THREE.Sprite(mats.get(key));
    sprite.position.set(card.x,card.y+2.85,card.z);
    sprite.visible = false;
    root.add(sprite);
    sprites.push({card,sprite,base:sprite.material});
  }
  addBoundary(root,groundAt,area);

  const racers = new Map();
  const mounts = new Map();
  // 自分と相手で同じワシを描く。初めて飛んだときにだけ用意し、試合が終わるまで再利用する。
  function placeMount(p, dt, recorded) {
    let pair = mounts.get(p.id);
    if (!pair) {
      if (!p.f) return null;
      pair = {};
      mounts.set(p.id,pair);
    }
    if (pair.current && pair.current !== pair[p.f]) pair.current.visible = false;
    if (p.f !== 1 && p.f !== 2) return null;
    if (!pair[p.f]) {
      const mesh = p.f === 1 ? makeStellersSeaEagle() : makeWhiteTailedEagle();
      mesh.visible = false;
      mesh.userData.flying = true;
      mesh.userData.phase = 0;
      root.add(mesh);
      pair[p.f] = mesh;
    }
    const bird = pair.current = pair[p.f];
    const dyaw = bird.visible ? p.yaw - bird.rotation.y : 0;
    const turn = Math.atan2(Math.sin(dyaw),Math.cos(dyaw)) / Math.max(.001,dt);
    const climb = p.vy || 0;
    const tilt = THREE.MathUtils.clamp(climb / 100, -.15,.25);
    const bank = THREE.MathUtils.clamp(turn * .13, -.4,.4);
    bird.visible = true;
    bird.position.set(p.x,p.y,p.z);
    bird.rotation.set(recorded?.tilt ?? THREE.MathUtils.damp(bird.rotation.x,tilt,6,dt), p.yaw,
      recorded?.bank ?? THREE.MathUtils.damp(bird.rotation.z,bank,6,dt),"YXZ");
    const flap = climb > 3;
    bird.userData.phase = recorded?.wing ?? (bird.userData.phase + dt * (flap ? 9 : 2.5));
    bird.userData.animate(bird.userData.phase, flap ? .45 : .05, undefined, dt, recorded);
    return bird;
  }
  function hideRacer(id) {
    const m = racers.get(id), bird = mounts.get(id)?.current;
    if (m) m.body.visible = false;
    if (bird) bird.visible = false;
  }
  // 体が建物に隠れたとき、屋根や壁の端から札だけがのぞくのを防ぐ。
  function clearSight(p,d=p.dist,height=1.65) {
    const steps = Math.ceil(d);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const y = player.y + (p.y + height - player.y) * t;
      // blockedAt は足元から 0.6m 上の段差まで通れる判定。
      if (blockedAt(player.x + (p.x-player.x)*t, player.z + (p.z-player.z)*t, y-.6)) return false;
    }
    return true;
  }
  function place(p, it, hidden, dt) {
    let model = racers.get(p.id);
    // 遠くの参加者については姿や名札の更新、建物による遮りの判定を省く。
    if (hidden || p.dist>215) {
      hideRacer(p.id);
      return;
    }
    if (!model||outfitArrived(model.body)) {
      if(model){root.remove(model.body);disposeModel(model.body);}
      const body = makePerson(p.style||["kankyo","joho","jui","junkan"][racers.size%4]);
      if(p.ghost){
        const materials=new Map();
        body.traverse(node=>{
          if(!node.isMesh || !node.material || Array.isArray(node.material))return;
          if(!materials.has(node.material)){
            const mat=node.material.clone();mat.transparent=true;mat.opacity=.36;mat.depthWrite=false;
            materials.set(node.material,mat);
          }
          node.material=materials.get(node.material);
        });
      }
      const label = nameLabel(p.name), oni = oniLabel(p.name);
      body.add(label,oni);
      root.add(body);
      model = {body,label,oni,phase:model?.phase||0};
      racers.set(p.id, model);
    }
    const {body, label, oni} = model;
    body.visible = true;
    const bird = placeMount(p,dt);
    if (bird) {
      seatRider(body, bird);
    } else {
      body.position.set(p.x,p.y,p.z);
      body.rotation.set(0,p.yaw,0);
      const airborne = p.y-groundAt(p.x,p.z,p.y)>.4;
      model.phase += Math.min(16,p.speed*1.4)*dt;
      body.userData.animate(model.phase,Math.min(.7,p.speed*.1),0,{air:airborne,vy:p.vy||0});
    }
    label.visible = !it;
    oni.visible = it && clearSight(p);
    if (oni.visible) {
      // 近くでは約48pxに抑え、離れたら少しずつ小さくする。
      const h = Math.min(.135, 68 / innerHeight, 4.2 / Math.max(1,p.dist));
      const {width,height} = oni.material.map.image;
      oni.scale.set(h * width / height,h,1);
    } else if (label.visible) {
      const scale = Math.min(4, Math.max(1,p.dist / 12));
      label.scale.setScalar(scale*.44); label.scale.x *= label.material.map.image.width/48;
    }
  }
  let focus = null, caption = null, nextLoad=0;
  const photos=createHuntPhotos((img,card)=>photoMaterial(img,card,cardColor(card.record)));
  const targetCards=cards.filter(c=>c.target);
  for (const card of targetCards) card.active=true;
  function showCards(me,run,seconds,special,prize,live) {
    glow.step(me,seconds);
    const target=prize?.card;
    const shown=hunt ? (prize ? [prize] : []) : live.filter(f=>!f.card.claimed && (me.it || f.card.team==="gold"));
    while(pillars.length<shown.length) {
      const beacon=makeBeacon(),gold=hunt ? null : safetyRing(false),red=hunt ? null : safetyRing(true);
      root.add(beacon);
      if (gold) root.add(gold.mesh,red.mesh);
      pillars.push({beacon,gold,red});
    }
    pillars.forEach(({beacon,gold,red},i)=>{
      const f=shown[i], card=f?.card, isRed=card?.team==="red";
      const d=card ? Math.hypot(me.x-card.x,me.z-card.z) : Infinity;
      gold?.show(!isRed && d<150 ? card : null,groundAt);
      red?.show(isRed && d<150 ? card : null,groundAt);
      beacon.visible=!!card && (hunt || me.it===isRed);
      if (!beacon.visible) return;
      beacon.material.color.setHex(isRed ? 0xff563f : 0xffffff);
      beacon.position.set(card.x,card.y,card.z);
      beacon.rotation.y=Math.atan2(camera.position.x-card.x,camera.position.z-card.z);
      beacon.scale.set(3+Math.max(0,d-25)*.049,95+d*.21,1);
      beacon.material.opacity=(f.open ? 1 : .86)*THREE.MathUtils.smoothstep(d,5,38);
    });
    // スタート前にも読み始める。全域の札を一度に読み込まない。
    if (photos && seconds>=nextLoad) {
      nextLoad=seconds+.15;
      const distance=c=>(me.x-c.x)**2+(me.z-c.z)**2;
      const nearby=(hunt ? cards : targetCards).filter(c=>c.active && !c.masked && !c.prize && distance(c)<56**2);
      if (hunt && target && !target.masked && distance(target)<100**2) nearby.push(target);
      photos.prepare(nearby.sort((a,b)=>distance(a)-distance(b)));
    }
    const far = (hunt ? 75 : 35) * run.stats.insight;
    let best = 18 * run.stats.insight, next = null, labelSprite;
    const pixel=2/(innerHeight*camera.projectionMatrix.elements[5]);
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    for (const {card,sprite,base} of sprites) {
      if (!sprite.visible && !card.prize && !card.special && (Math.abs(me.x-card.x)>=far || Math.abs(me.z-card.z)>=far)) continue;
      if (card.prize && !card.claimed && !shown.some(f=>f.card===card) || card.team==="red" && !me.it) { sprite.visible=false; continue; }
      if (card.claimed || (hunt ? !card.active : run.taken.has(card.record.id) || (card.special && !special))) {
        if (sprite.visible) {
          card.picked ??= seconds;
          const t = reduced.matches ? 1 : Math.min(1,(seconds-card.picked)/.28);
          sprite.position.y = card.y+2.85+1.1*t*(2-t);
          if (card.pulled) {
            sprite.position.lerpVectors(pullFrom.set(card.x,card.y+2.85+t,card.z),pullTo.set(me.x,me.y+1.4,me.z),t*t);
          }
          if (sprite.material!==base && !photos.get(card)) { sprite.visible=false; continue; }
          card.lastSize ??= sprite.scale.clone();
          sprite.scale.copy(card.lastSize).multiplyScalar((1-t*t)*(1+.15*Math.sin(Math.PI*t)));
          sprite.visible = t < 1;
        }
        continue;
      }
      const d = Math.hypot(me.x-card.x,me.z-card.z);
      sprite.visible = card.special || d < (card.prize ? 95 : far);
      if (!sprite.visible) continue;
      const print=photos && d<39 && photos.get(card);
      if (card.prize) {
        // 目の前の注目札は木の枝に隠さない。建物の向こうや背後の札には適用しない。
        const front=(card.x-me.x)*fx+(card.z-me.z)*fz;
        const legible=d<24 && front>1 && clearSight(card,d,2.85);
        sprite.renderOrder=legible ? 2 : 0;
        (print?.material || base).depthTest=!legible;
      }
      if (print) {
        const width=photoWidth(d,innerWidth,innerHeight);
        const units=width*pixel;
        sprite.material=print.material;
        // PCでは頭上の持久力表示より上に札の下端を置く。
        sprite.center.set(.5,touch ? .5 : card.prize ? 0 : .20);
        sprite.scale.set(units*print.aspect,units*268/300,1);
        continue;
      }
      sprite.material=base;
      sprite.center.set(.5,card.prize && !touch ? 0 : .5);
      const size = card.prize ? Math.min(6/(d+12),pixel*Math.min(110,innerHeight*.14,innerWidth*.27))
        : card.special ? Math.min(6,2+d*.05) : Math.min(hunt ? 3.5 : 2.2, 1.15 + d * .035) * Math.min(1,(far-d)/9);
      sprite.scale.set(size,size*1.2,1);
      if (d < best && !card.masked && (card.x-me.x)*fx+(card.z-me.z)*fz > d*.82) {
        best = d;
        next = card;
        labelSprite = sprite;
      }
    }
    // 生き物の名前は、進む先の一枚だけに添える。
    if (focus !== next) {
      if (caption) {
        root.remove(caption);
        caption.material.map.dispose();
        caption.material.dispose();
      }
      focus = next;
      caption = focus && nameLabel(focus.record.name);
      if (caption) {
        if (focus.prize) caption.material.sizeAttenuation=false;
        root.add(caption);
      }
    }
    if (caption) {
      const h = focus.prize ? 20*pixel : (best + 6) * .032;
      caption.scale.set(h * caption.material.map.image.width / 48, h, 1);
      if (focus.prize) {
        caption.position.copy(labelSprite.position);
        caption.renderOrder=labelSprite.renderOrder;
        caption.material.depthTest=labelSprite.material.depthTest;
        caption.center.y=-.2-(1-labelSprite.center.y)*labelSprite.scale.y/h;
      } else caption.position.set(focus.x, focus.y + (focus.special ? 4.5 : 3.85) + best * .036, focus.z);
    }
  }
  const pullFrom=new THREE.Vector3(), pullTo=new THREE.Vector3();
  let goalRing;
  function markZone(zone){
    if(!zone){if(goalRing)goalRing.visible=false;return;}
    if(!goalRing){
      goalRing=new THREE.Group();
      const material=new THREE.MeshBasicMaterial({color:0xffd771,side:THREE.DoubleSide,transparent:true,opacity:.7,depthWrite:false});
      const edge=new THREE.Mesh(new THREE.CylinderGeometry(1,1,.7,64,1,true),material);
      const rim=new THREE.Mesh(new THREE.RingGeometry(.92,1,64),material);
      rim.rotation.x=-Math.PI/2;
      goalRing.add(edge,rim);
      root.add(goalRing);
    }
    goalRing.visible=true;
    goalRing.position.set(zone.x,zone.y+.35,zone.z);
    goalRing.scale.set(zone.radius,1,zone.radius);
  }
  return {
    markZone,
    glow:glow.start, wind:createTagWind(root,reduced), showCards, place, placeMount, remove: hideRacer,
    dispose() {
      scene.remove(root);
      if (photos) {
        for (const {sprite,base} of sprites) sprite.material=base;
        photos.dispose();
      }
      disposeModel(root);
    },
  };
}
