// 試合中だけ使う札・範囲の目印と参加者。散歩の観察マーカーは変更しない。
import * as THREE from "three";
import { icon, monoMask } from "./icons.js";
import { makePerson } from "./models.js";
import { nameLabel } from "./net.js";
import { AREA, traits, SKILLS } from "./tag-rules.js";

const symbols = { Mammalia:"paw", Insecta:"bug", Plantae:"leaf", Aves:"bird", Arachnida:"spider",
  Reptilia:"snake", Amphibia:"frog", Mollusca:"snail", Fungi:"mushroom" };

// 画面のボタンと同じ線画を、野帳から切り取った小さな札に刷る。
function cardMaterial(label, symbol, special) {
  const c = document.createElement("canvas");
  c.width = 160; c.height = 192;
  const g = c.getContext("2d");
  g.beginPath(); g.roundRect(7, 5, 146, 154, 14);
  g.fillStyle = special ? "#e0b43a" : "#f6f7f3"; g.fill();
  g.strokeStyle = "#23392a"; g.lineWidth = 6; g.stroke();
  g.fillStyle = "#e0b43a"; g.beginPath(); g.moveTo(59,156); g.lineTo(101,156); g.lineTo(80,185); g.fill();
  g.fillStyle = "#23392a"; g.fillRect(10,107,140,42);
  g.font = "bold 33px system-ui, sans-serif"; g.textAlign = "center"; g.fillStyle = "#f6f7f3";
  g.fillText(label,80,140,134);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const mask = monoMask(symbol);
  if (mask) g.drawImage(mask,40,16,80,80);
  else {
    const img = new Image();
    const markup = icon(symbol);
    const svg = (markup.startsWith("<svg") ? markup : icon("book")).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ').replaceAll("currentColor", "#3d6b35");
    img.onload = () => { g.drawImage(img,40,16,80,80); tex.needsUpdate = true; };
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
  g.fillStyle = "#e0b43a";
  g.beginPath(); g.roundRect(4,4,w-8,74,16); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(w/2-22,75); g.lineTo(w/2,100); g.lineTo(w/2+22,75);
  g.stroke(); g.fill();
  g.fillStyle = "#23392a"; g.beginPath(); g.roundRect(12,12,62,58,10); g.fill();
  g.font = font; g.textBaseline = "middle"; g.fillText(name,86,43);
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

function addBoundary(root,groundAt) {
  const edge = [];
  for (let i=0; i<=240; i++) {
    const a = i*Math.PI/120, x = AREA.x+AREA.radius*Math.sin(a), z = AREA.z+AREA.radius*Math.cos(a);
    edge.push(new THREE.Vector3(x,groundAt(x,z,Infinity)+.8,z));
  }
  const boundary = new THREE.Line(new THREE.BufferGeometry().setFromPoints(edge),
    new THREE.LineDashedMaterial({color:0xe0b43a, dashSize:2, gapSize:1, transparent:true, opacity:.9}));
  boundary.computeLineDistances();
  root.add(boundary);
}

export function createTagWorld({scene, cards, groundAt, player, blockedAt, hunt=false}) {
  const root = new THREE.Group();
  scene.add(root);
  const mats = new Map(), sprites = [];
  for (const card of cards) {
    if (card.unavailable) continue;
    const skill = SKILLS[traits(card.record)[0]];
    const symbol = card.masked ? "book" : symbols[card.record.iconic] || "leaf";
    const label = card.special ? "特別な札" : hunt && card.value ? card.value+"点" : skill;
    const highlight = card.special || card.topic;
    const key = symbol + label + (highlight ? "-special" : "");
    if (!mats.has(key)) mats.set(key,cardMaterial(label,symbol,highlight));
    const sprite = new THREE.Sprite(mats.get(key));
    sprite.position.set(card.x,card.y+2.85,card.z);
    sprite.visible = false;
    root.add(sprite);
    sprites.push({card,sprite});
  }
  if (!hunt) addBoundary(root,groundAt);

  const racers = new Map();
  // 体が建物に隠れたとき、屋根や壁の端から札だけがのぞくのを防ぐ。
  function canSeeHead(p) {
    const steps = Math.ceil(p.dist);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const y = player.y + (p.y + 1.65 - player.y) * t;
      // blockedAt は足元から 0.6m 上の段差まで通れる判定。
      if (blockedAt(player.x + (p.x-player.x)*t, player.z + (p.z-player.z)*t, y-.6)) return false;
    }
    return true;
  }
  function place(p, it, hidden, dt) {
    let model = racers.get(p.id);
    if (!model) {
      const body = makePerson(["kankyo","joho","jui","junkan"][racers.size%4]);
      const label = nameLabel(p.name), oni = oniLabel(p.name);
      body.add(label,oni);
      root.add(body);
      model = {body,label,oni,phase:0};
      racers.set(p.id, model);
    }
    const {body, label, oni} = model;
    body.visible = !hidden;
    body.position.set(p.x,p.y,p.z);
    body.rotation.y = p.yaw;
    const airborne = p.y-groundAt(p.x,p.z,p.y)>.4;
    model.phase += Math.min(16,p.speed*1.4)*dt;
    body.userData.animate(model.phase,Math.min(.7,p.speed*.1),0,{air:airborne,vy:p.vy||0});
    label.visible = !hidden && !it;
    oni.visible = !hidden && it && canSeeHead(p);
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
  let focus = null, caption = null;
  function showCards(me,run,seconds,special) {
    const far = (hunt ? 75 : 35) * run.stats.insight;
    let best = 18 * run.stats.insight, next = null;
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    for (const {card,sprite} of sprites) {
      if (hunt ? !card.active : run.taken.has(card.record.id) || (card.special && !special)) {
        if (sprite.visible) {
          card.picked ??= seconds;
          const t = Math.min(1,(seconds-card.picked)/.22);
          sprite.position.y = card.y+2.85+t;
          const size = (card.special ? 2 : 1)*(1-t);
          sprite.scale.set(size,size*1.2,1);
          sprite.visible = t < 1;
        }
        continue;
      }
      const d = Math.hypot(me.x-card.x,me.z-card.z);
      sprite.visible = card.special || d < far;
      if (!sprite.visible) continue;
      const size = card.special ? Math.min(6,2+d*.05) : Math.min(hunt ? 3.5 : 2.2, 1.15 + d * .035) * Math.min(1,(far-d)/9);
      sprite.scale.set(size,size*1.2,1);
      if (d < best && !card.masked && (card.x-me.x)*fx+(card.z-me.z)*fz > d*.82) {
        best = d;
        next = card;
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
      if (caption) root.add(caption);
    }
    if (caption) {
      const h = (best + 6) * .032;
      caption.scale.set(h * caption.material.map.image.width / 48, h, 1);
      caption.position.set(focus.x, focus.y + (focus.special ? 4.5 : 3.85) + best * .036, focus.z);
    }
  }
  return {
    showCards,place,
    remove(id) { const m = racers.get(id); if (m) m.body.visible = false; },
    dispose() {
      scene.remove(root);
      const resources = new Set();
      root.traverse(o => {
        if (!o.isSprite && o.geometry) resources.add(o.geometry);
        if (o.material) resources.add(o.material);
        if (o.isSprite && o.material.map) resources.add(o.material.map);
      });
      for (const r of resources) r.dispose();
    },
  };
}
