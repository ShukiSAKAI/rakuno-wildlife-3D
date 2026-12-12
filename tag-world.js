// 試合中だけ使う札・範囲の目印と参加者。散歩の観察マーカーは変更しない。
import * as THREE from "three";
import { icon, monoMask } from "./icons.js";
import { makePerson } from "./models.js";
import { nameLabel } from "./net.js";
import { AREA, traits, SKILLS } from "./tag-rules.js";

const symbols = { Mammalia:"paw", Insecta:"bug", Plantae:"leaf", Aves:"bird", Arachnida:"spider",
  Reptilia:"snake", Amphibia:"frog", Mollusca:"snail", Fungi:"mushroom" };

// 画面のボタンと同じ線画を、野帳から切り取った小さな札に刷る。
function cardMaterial(id, symbol) {
  const c = document.createElement("canvas");
  c.width = 160; c.height = 192;
  const g = c.getContext("2d");
  g.beginPath(); g.roundRect(7, 5, 146, 154, 14);
  g.fillStyle = "#f6f7f3"; g.fill();
  g.strokeStyle = "#23392a"; g.lineWidth = 6; g.stroke();
  g.fillStyle = "#e0b43a"; g.beginPath(); g.moveTo(59,156); g.lineTo(101,156); g.lineTo(80,185); g.fill();
  g.fillStyle = "#23392a"; g.fillRect(10,107,140,42);
  g.font = "bold 33px system-ui, sans-serif"; g.textAlign = "center"; g.fillStyle = "#f6f7f3";
  g.fillText(SKILLS[id],80,140,134);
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

export function createTagWorld({scene, cards, groundAt}) {
  const root = new THREE.Group();
  scene.add(root);
  const mats = new Map(), sprites = [];
  for (const card of cards) {
    const id = traits(card.record)[0];
    const symbol = card.masked ? "book" : symbols[card.record.iconic] || "leaf";
    const key = symbol + id;
    if (!mats.has(key)) mats.set(key,cardMaterial(id,symbol));
    const sprite = new THREE.Sprite(mats.get(key));
    sprite.position.set(card.x,card.y+2.85,card.z);
    sprite.visible = false;
    root.add(sprite);
    sprites.push({card,sprite});
  }
  const edge = [];
  for (let i=0; i<=240; i++) {
    const a = i*Math.PI/120, x = AREA.x+AREA.radius*Math.sin(a), z = AREA.z+AREA.radius*Math.cos(a);
    edge.push(new THREE.Vector3(x,groundAt(x,z,Infinity)+.8,z));
  }
  const boundary = new THREE.Line(new THREE.BufferGeometry().setFromPoints(edge),
    new THREE.LineDashedMaterial({color:0xe0b43a, dashSize:2, gapSize:1, transparent:true, opacity:.9}));
  boundary.computeLineDistances();
  root.add(boundary);

  const racers = new Map();
  function place(p, it, hidden, dt) {
    let model = racers.get(p.id);
    if (!model) {
      const body = makePerson(["kankyo","joho","jui","junkan"][racers.size%4]);
      const label = nameLabel(p.name), oni = nameLabel("鬼　" + p.name);
      oni.material.color.setHex(0xffda72);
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
    label.visible = !it;
    oni.visible = it;
    const scale = Math.min(4, Math.max(1,p.dist / 12));
    label.scale.setScalar(scale*.44); label.scale.x *= label.material.map.image.width/48;
    oni.scale.setScalar(scale*.52); oni.scale.x *= oni.material.map.image.width/48;
  }
  let focus = null, caption = null;
  function showCards(me,run,seconds) {
    const far = 35 * run.stats.insight;
    let best = 18 * run.stats.insight, next = null;
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    for (const {card,sprite} of sprites) {
      if (run.taken.has(card.record.id)) {
        if (sprite.visible) {
          card.picked ??= seconds;
          const t = Math.min(1,(seconds-card.picked)/.22);
          sprite.position.y = card.y+2.85+t;
          sprite.scale.set(1-t,(1-t)*1.2,1);
          sprite.visible = t < 1;
        }
        continue;
      }
      const d = Math.hypot(me.x-card.x,me.z-card.z);
      sprite.visible = d < far;
      if (!sprite.visible) continue;
      const size = Math.min(2.2, 1.15 + d * .035) * Math.min(1,(far-d)/9);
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
      caption.position.set(focus.x, focus.y + 3.85 + best * .036, focus.z);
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
