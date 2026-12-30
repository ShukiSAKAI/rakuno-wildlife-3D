import * as THREE from "three";
import { getLanguage, placeName } from "../locale/i18n.js";

// スマホで歩くときは建物名を画面の解像度で描く。建物以外の案内札は従来のまま。
export function createRoofLabels(sprites) {
  const slots = sprites.map(s => ({s, box:{}}));
  const changed = [], active = [], avoid = [], point = new THREE.Vector3();
  const closer = (a,b) => a.distance - b.distance;
  let shown = [], previous = [];
  let sceneryButton, clockFloor = 8;

  function clock(bottom) {
    clockFloor = Math.max(8, Math.ceil(bottom) + 4);
  }

  // 既に測った操作欄と名札の位置を借りる。元の配列は変えない。
  function reserve(boxes, controls, face, button) {
    avoid.length = 0;
    avoid.push(...boxes, ...controls);
    if (face) avoid.push(face);
    sceneryButton = button;
  }

  // 指先や足取りの小さな揺れで別の隙間へ飛ばないよう、直近の基準に2pxの幅を持たせる。
  function steady(last, next) {
    return Math.abs(last-next) < 12 ? Math.min(next+2, Math.max(next-2, last)) : next;
  }

  function place(slot, w, h, width, height) {
    const half = w/2, gap = width <= 365 ? 3 : 4;
    // 「景色」が道具に入っているときや下段に移ったときは、時計の下から置く。
    const floor = width > 365 && sceneryButton && sceneryButton.bottom < height*.25
      ? Math.max(clockFloor, sceneryButton.bottom+gap) : clockFloor;
    const x = slot.x = steady(slot.x, slot.screenX);
    const y = slot.y = steady(slot.y, slot.screenY);
    const top = Math.round(Math.max(floor, y-h/2));
    if (top > y-h/2 + Math.min(52,slot.pixels*4.5) || top+h > height-40) return false;
    const reach = Math.max(0, Math.min(56,w*.65,(height*.18-y)*2));
    let lo = Math.max(7+half,x-reach), hi = Math.min(width-7-half,x+reach);
    if (lo > hi) return false;
    for (const b of avoid) {
      if (top >= b.bottom+gap || top+h+gap <= b.top) continue;
      if (x*2 >= b.left+b.right) lo = Math.max(lo, b.right+gap+half);
      else hi = Math.min(hi, b.left-gap-half);
      if (lo > hi) return false;
    }
    const box = slot.box;
    box.left = Math.round(Math.max(lo,Math.min(x,hi))-half);
    box.right = box.left+w;
    box.top = top;
    box.bottom = top+h;
    avoid.push(box);
    return true;
  }

  function show(slot, layer, font, w, h, language) {
    const {s, box} = slot;
    if (!slot.el) {
      slot.el = document.createElement("span");
      slot.el.className = "roof-label";
      layer.prepend(slot.el);
    }
    const el = slot.el;
    if (slot.language !== language) {
      el.textContent = placeName(s.userData.labelText, "キャンパスの建物");
      slot.language = language;
    }
    if (slot.w !== w || slot.font !== font) {
      slot.w = w;
      slot.font = font;
      el.style.width = w+"px";
      el.style.lineHeight = h+"px";
      el.style.fontSize = font+"px";
    }
    if (slot.left !== box.left || slot.top !== box.top) {
      slot.left = box.left;
      slot.top = box.top;
      el.style.transform = `translate(${box.left}px,${box.top}px)`;
    }
    if (slot.alpha !== s.material.opacity) {
      slot.alpha = s.material.opacity;
      el.style.opacity = slot.alpha.toFixed(2);
    }
    if (el.hidden) el.hidden = false;
    shown.push(slot);
  }

  function draw(camera, width, height, people, layer) {
    for (const {n, head, box, mark, bubble} of people) {
      avoid.push(head);
      if (n.label.visible) avoid.push(box);
      if (Number.isFinite(mark?.left) && (n.marks?.["!"]?.visible || n.marks?.["?"]?.visible || n.marks?.g?.visible)) avoid.push(mark);
      if (Number.isFinite(bubble?.left) && n.mesh?.userData?.chatBubble?.sprite?.visible) avoid.push(bubble);
    }
    const focal = height * camera.projectionMatrix.elements[5] / 2;
    const size = width <= 365 ? 12 : 14, language = getLanguage();
    active.length = 0;
    for (const slot of slots) {
      const s = slot.s;
      if (!s.visible) continue;
      changed.push(s);
      s.visible = false;
      point.copy(s.position).applyMatrix4(camera.matrixWorldInverse);
      if (point.z >= -camera.near || point.z <= -camera.far) continue;
      slot.pixels = -focal/point.z;
      point.applyMatrix4(camera.projectionMatrix);
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue;
      slot.screenX = (point.x+1)*width/2;
      slot.screenY = (1-point.y)*height/2;
      slot.distance = s.position.distanceToSquared(camera.position);
      active.push(slot);
    }
    active.sort(closer);
    for (const slot of active) {
      const {s, pixels} = slot;
      // makeLabel の元の文字は38px、札の高さは62px。
      const font = Math.min(size, Math.round(s.scale.y * pixels * 38/62));
      if (font < 12) continue;
      const h = Math.round(font * 62/38), w = Math.round(font * 62/38 * s.scale.x/s.scale.y);
      if (place(slot,w,h,width,height)) show(slot,layer,font,w,h,language);
    }
  }

  // 記念撮影や別視点へ移るときに、散歩中の位置や縮尺を持ち越さない。
  function restore() {
    for (const s of changed) s.visible = true;
    changed.length = 0;
  }
  function finish() {
    for (const slot of previous) if (!shown.includes(slot)) slot.el.hidden = true;
    const spare = previous;
    previous = shown;
    shown = spare;
    shown.length = 0;
  }

  return { clock, reserve, draw, restore, finish };
}
