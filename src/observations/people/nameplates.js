// 散歩中の人物名札だけに適用する。描く文字は32px、名札の元の縮尺は1/110。
const maxFont = 18, edge = 7, gap = 4;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// updateHud の周期で、観察の名札がすでに避ける領域に含まれない操作だけを読む。
export function measureWalkControls(doc, boxes) {
  let sceneryButton = null;
  boxes.length = 0;
  // 近道は生き物と共通の欄、景観ボタンは看板を閉じた直後に備えて個別にも位置を控える。
  for (const el of doc.querySelectorAll('#hint,#t-scenery,#clock,#here,#questlog,#walk-quiz-btn,#chat:not([hidden])')) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height && getComputedStyle(el).visibility === 'visible') {
      boxes.push(r);
      if (el.id === 't-scenery') sceneryButton = r;
    }
  }
  return sceneryButton;
}

function bounds(box, x, y, w, h) {
  box.left = x - w/2; box.right = x + w/2;
  box.top = y - h/2; box.bottom = y + h/2;
  return box;
}

// 同じ高さで、顔の中心からなるべく離れずに置ける区間を探す。
function fitRow(slot, top, shift, width, height, avoid) {
  const { x, w, h } = slot;
  if (top < edge || top + h > height-edge) return false;
  const lo = Math.max(edge, x-w/2-shift), hi = Math.min(width-w-edge, x-w/2+shift);
  if (hi < lo) return false;
  const center = clamp(x-w/2, lo, hi);
  let left = center, right = center, stop;
  do {
    stop = true;
    for (let i = 0; i < avoid.length; i++) {
      const b = avoid[i];
      if (b.bottom + gap <= top || top+h+gap <= b.top) continue;
      const a = b.left-gap-w, z = b.right+gap;
      if (left > a && left < z) { left = a; stop = false; }
      if (right > a && right < z) { right = z; stop = false; }
      if (left < lo && right > hi) return false;
    }
  } while (!stop);
  const start = right > hi || (left >= lo && center-left <= right-center) ? left : right;
  bounds(slot.box, start+w/2, top+h/2, w, h);
  return true;
}

function findSpace(s, width, height, avoid) {
  const top = s.y - s.h - gap;
  const preferred = clamp(s.originY-s.h/2, top-8, top);
  const shift = s.w/2 + edge;
  // 犬の印は耳のすぐ上で、顔より少し広い。左右どちらにも置けるようにする。
  const side = shift + gap + s.halfWidth*(s.n.isDog ? 2 : 1);
  if (fitRow(s,preferred,shift,width,height,avoid)
    || fitRow(s,top,shift,width,height,avoid)) return true;
  // 左右の操作欄の間に数文字分の道が残るなら、視点を傾けても同じ場所で読めるようにする。
  if (s.h > 23.25 && s.w <= 100) {
    const w = s.w, h = s.h;
    s.w *= 23.25/h; s.h = 23.25;
    if (fitRow(s, preferred+(h-s.h)/2, shift,width,height,avoid)
      || fitRow(s,s.y-s.h-gap,shift,width,height,avoid)) return true;
    s.w = w; s.h = h;
  }
  return fitRow(s,preferred-s.h-gap,s.n.isDog ? side : shift,width,height,avoid)
    || fitRow(s,Math.max(edge,s.y-s.h*.32),side,width,height,avoid)
    || fitRow(s,Math.max(edge,s.y+s.radius-s.h/2),side,width,height,avoid)
    || fitRow(s,Math.max(edge,s.y+s.radius*.94),side,width,height,avoid);
}

// 非表示の Sprite もクリック位置の判定に参加する。前の見た目の位置に判定だけを残さない。
function hide(label) {
  label.visible = false;
  label.scale.set(0,0,1);
}

const closer = (a,b) => a.depth-b.depth;
export function createNameplates(people) {
  // 服や人物が入れ替わっても、足元に付いた元の名札を使う。配列と計算欄は最初に用意する。
  const slots = people.map(n => ({n, box:{}, head:{}, mark:{}, bubble:{}, changed:false}));
  const active = [], avoid = [];

  function layout(camera, width, height, occupied, controls, playerFace) {
    const m = camera.matrixWorldInverse.elements, p = camera.projectionMatrix.elements;
    const fx = width*p[0]/2, fy = height*p[5]/2;
    const cx = width*(1-p[8])/2, cy = height*(1+p[9])/2;
    active.length = avoid.length = 0;
    for (const rect of occupied) avoid.push(rect);
    for (const rect of controls) avoid.push(rect);
    if (playerFace) avoid.push(playerFace);

    for (const slot of slots) {
      const {n} = slot, {mesh, label} = n;
      slot.changed = false;
      if (!mesh.parent || !mesh.visible || !label.visible) continue;
      // 人の根元は水平に回転するだけ。ベンチの人と犬はそれぞれの名札位置を基準にする。
      const {x,y,z} = mesh.position;
      const y0 = y + label.position.y;
      const vx = m[0]*x + m[4]*y0 + m[8]*z + m[12];
      const vy = m[1]*x + m[5]*y0 + m[9]*z + m[13];
      const depth = -(m[2]*x + m[6]*y0 + m[10]*z + m[14]);
      const down = n.isDog ? .18 : .41;
      const d = depth + m[6]*down;
      slot.changed = true;
      if (!(depth > camera.near && d > camera.near && d < camera.far)) {
        hide(label);
        continue;
      }
      const headX = cx + fx*(vx-m[4]*down)/d, headY = cy - fy*(vy-m[5]*down)/d;
      const size = n.isDog ? .16 : .225;
      const radius = fy/d*size;
      // 人が画面外なら名札だけを画面の縁に残さない。
      if (headX < 0 || headX > width || headY + radius < 0 || headY > height) {
        hide(label);
        continue;
      }
      const image = label.material.map.image;
      const unit = Math.min(fy/depth/110, maxFont/32, (width-2*edge)/image.width);
      // 画面端では頭が横に広く映る。頭頂から半径分下の球に左右から接する視線を使い、
      // 頭頂を基準にした名札の逃げ幅を確保する。頂点は調べず、真上からの視点や傾きも含める。
      const centerDepth = d + m[6]*size;
      let halfWidth = width;
      if (centerDepth > size) {
        const u = (vx-m[4]*(down+size))/centerDepth, k = size/centerDepth;
        const den = 1-k*k;
        const center = cx + fx*u/den;
        const span = fx*k*Math.sqrt(den+u*u)/den;
        halfWidth = Math.max(radius, span+Math.abs(center-headX));
      }
      slot.w = unit*image.width; slot.h = unit*image.height;
      slot.depth = depth;
      slot.x = headX; slot.y = headY; slot.radius = radius; slot.halfWidth = halfWidth;
      slot.originX = cx + fx*vx/depth; slot.originY = cy - fy*vy/depth;
      // 視線の高さを変えたときにも、本人とほかの人の顔、依頼の印、挨拶を隠さない。
      avoid.push(bounds(slot.head, headX, headY+radius, halfWidth*2, radius*2));
      const mark = n.marks['!'].visible ? n.marks['!'] : n.marks['?'].visible ? n.marks['?'] : n.marks.g;
      if (mark?.visible) protect(slot.mark, mark, label, vx, vy, depth, m, cx, cy, fx, fy);
      const bubble = mesh.userData.chatBubble?.sprite;
      if (bubble?.visible) protect(slot.bubble, bubble, label, vx, vy, depth, m, cx, cy, fx, fy);
      active.push(slot);
    }
    active.sort(closer);
    for (const s of active) {
      const label = s.n.label;
      let fits = findSpace(s, width, height, avoid);
      // 長い名前だけが操作欄の間に収まらないとき。遠くの文字まで一律には縮めない。
      if (!fits && s.w > 100 && s.h > 21) {
        s.w *= 21/s.h; s.h = 21;
        fits = findSpace(s, width, height, avoid);
      }
      if (!fits) {
        hide(label);
        continue;
      }
      avoid.push(s.box);
      // Sprite の基準点と縮尺だけで移動。名札の座標を読む頭上の挨拶には影響しない。
      label.center.set(.5-(s.box.left+s.w/2-s.originX)/s.w, .5+(s.box.top+s.h/2-s.originY)/s.h);
      label.scale.set(s.w*s.depth/fx, s.h*s.depth/fy, 1);
      label.frustumCulled = s.originX >= 0 && s.originX <= width && s.originY >= 0 && s.originY <= height;
    }
  }

  function protect(box, sprite, label, vx, vy, depth, m, cx, cy, fx, fy) {
    const up = sprite.position.y-label.position.y, z = depth-up*m[6];
    if (z <= .01) return;
    const w = fx*sprite.scale.x/z, h = fy*sprite.scale.y/z;
    avoid.push(bounds(box, cx+fx*(vx+up*m[4])/z + (.5-sprite.center.x)*w,
      cy-fy*(vy+up*m[5])/z + (sprite.center.y-.5)*h, w, h));
  }

  // 写真のカメラや切り抜き範囲は散歩と違う。名札ありで写す瞬間だけ元の値を使う。
  function forPhoto() {
    const saved = [];
    for (const {n,changed} of slots) if (changed) {
      const s = n.label, image = s.material.map.image;
      saved.push([s, s.visible, s.frustumCulled, s.center.x, s.center.y, s.scale.x, s.scale.y]);
      s.visible = true; s.frustumCulled = true;
      s.center.set(.5,.5); s.scale.set(image.width/110, image.height/110, 1);
    }
    return () => {
      for (const [s,show,cull,cx,cy,w,h] of saved) {
        s.visible = show; s.frustumCulled = cull;
        s.center.set(cx,cy); s.scale.set(w,h,1);
      }
    };
  }
  return {layout, forPhoto, inView: active};
}
