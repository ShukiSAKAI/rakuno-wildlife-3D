// 写真が現れる少し前に読み込む。重なる地点の縦間隔は最大サイズに合わせる。
export const PHOTO = { range: 44, max: 24, size: 2.05, cache: 80 };

function smooth(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

// 遠くは分類色の点。接近時は小さな写真から始め、最後の数歩でゆっくり開ききる。
export function photoAppearance(distance) {
  const opacity = smooth((36 - distance) / 12);
  const near = smooth((25 - distance) / 21);
  return { opacity, size: 0.28 + 0.38 * opacity + (PHOTO.size - 0.66) * near };
}

// 視点を切り替えた直後でも、写真が画面の横幅の52%、高さの30%を超えないようにする。
export function photoLimit(depth, projection) {
  return Math.max(0, depth) * Math.min(1.04 / projection[0], 0.60 / projection[5]);
}

// 写真の支点からのずれを画面のピクセル単位で受け取る。上を正とし、台紙の回転を戻す。
export function photoEdgeDistance(dx, dy, side, centerY, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const x = dx * c + dy * s;
  const y = dy * c - dx * s;
  return Math.hypot(Math.max(0, Math.abs(x) - side / 2),
    Math.max(0, -centerY * side - y, y - (1 - centerY) * side));
}

// 写真や玉を直接押したときは対象が確定済み。ここでは少し外れた候補だけを比べる。
// PCの照準の余白に複数入ったら、今いる場所で観察できる写真を先にする。
export function pickNearbyMarker(best, marker, pixels, nearPhoto, touch) {
  if (!(pixels < (touch ? 28 : 42))) return best;
  const prefer = !touch && nearPhoto;
  if (best && (prefer === best.prefer ? pixels >= best.pixels : best.prefer)) return best;
  return { marker, pixels, prefer };
}

// フレームの間隔に合わせて追従させる。復帰直後の長い空白は一気に進めない。
export function photoBlend(dt, reducedMotion) {
  return reducedMotion ? 1 : 1 - Math.exp(-10 * Math.min(0.1, Math.max(0, dt)));
}

// 一度引き出した写真は名札の範囲を離れるまでそのまま。静止中や視点変更だけでは動かさない。
export const LIFT = { near: 10.5, reset: 16, duration: 1 };

// 片隅を先に持ち上げ、少し遅れて紙全体が浮く。下り際は反対にわずかに傾いて落ち着く。
// 高さは写真一辺に対する比率。回転の中心は分類タブの位置。
export function photoLift(seconds, id) {
  const t = seconds / LIFT.duration;
  const tilt = smooth(t / 0.27) * (1 - smooth((t - 0.27) / 0.43));
  const rise = smooth(t / 0.4) * (1 - smooth((t - 0.4) / 0.6));
  const settle = smooth((t - 0.53) / 0.2) * (1 - smooth((t - 0.73) / 0.27));
  const angle = (id % 2 ? 1 : -1) * (0.22 * tilt - 0.046 * settle);
  const lift = 0.11 * tilt + 0.09 * rise + 0.025 * settle;
  const scale = 1 + 0.12 * rise - 0.035 * smooth(t / 0.1) * (1 - smooth((t - 0.1) / 0.13));
  return { angle, lift, scale };
}

const SIDE = 320;
let mount;

function rounded(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

// 生成りの台紙。細かな繊維と紙の断面を一度だけ描き、すべての記録で共有する。
function paper() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const g = canvas.getContext("2d");
  g.save();
  g.shadowColor = "rgba(20,30,20,.46)";
  g.shadowOffsetY = 5;
  g.shadowBlur = 8;
  rounded(g, 10, 7, 300, 292, 14);
  g.fillStyle = "#b8b29d";
  g.fill();
  g.restore();
  const shade = g.createLinearGradient(10, 7, 245, 300);
  shade.addColorStop(0, "#fffef5");
  shade.addColorStop(0.65, "#f6f4e9");
  shade.addColorStop(1, "#eae6d6");
  rounded(g, 10, 6, 300, 290, 14);
  g.fillStyle = shade;
  g.fill();
  g.strokeStyle = "rgba(52,49,33,.34)";
  g.lineWidth = 1.5;
  g.stroke();
  g.clip();
  let seed = 724;
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  for (let i = 0; i < 7500; i++) {
    const x = random() * SIDE, y = random() * SIDE;
    if (x > 24 && x < 296 && y > 20 && y < 270) continue;
    g.fillStyle = i % 3 ? "rgba(119,88,44,.10)" : "rgba(255,255,255,.60)";
    g.fillRect(x, y, random() * 2 + 0.6, random() + 0.5);
    if (i % 7) continue;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + random() * 12 - 6, y + random() * 5 - 2.5);
    g.strokeStyle = "rgba(127,104,73,.14)";
    g.lineWidth = 0.8;
    g.stroke();
  }
  return canvas;
}

// 名前や記録の状態で変わるのは紙の余白だけ。写真の画素を読んだり、記号で覆ったりしない。
const ink={quest:"#dfaa37",done:"#8aa094",seek:"#fffef9",outside:"#cdcbbb"};
export function decoratePhoto(canvas,{status,weight,leaf,star,count,stamp}) {
  const g=canvas.getContext("2d");
  g.save();
  g.beginPath();
  g.rect(0,0,320,296);g.rect(24,32,272,224);g.rect(124,279,72,17);g.clip("evenodd");
  g.clearRect(0,0,320,296);
  g.drawImage(mount,0,0);
  const color=ink[status];
  g.strokeStyle=color;g.lineWidth=8;
  if(status==="seek"){g.shadowBlur=9;g.shadowColor="#fffad4";}
  rounded(g,16,11,288,268,11);
  g.stroke();g.shadowBlur=0;
  if(weight&&status!=="done"){
    g.strokeStyle=status==="quest"?"#91661d":weight===2?"#81678e":"#789380";
    g.lineWidth=weight===2?4:2;
    rounded(g,21,29,278,230,7);g.stroke();
    if(weight===2){g.lineWidth=2;rounded(g,16,23,288,242,9);g.stroke();}
  }
  g.lineJoin=g.lineCap="round";
  if(star){
    g.fillStyle="#e7b344";g.strokeStyle="#805911";g.lineWidth=2;
    const starMark=new Path2D("M269 4L274 12L283 14L276 21L277 30L269 26L260 30L262 21L255 14L264 12Z");
    g.fill(starMark);g.stroke(starMark);
  }
  if(leaf){
    g.fillStyle="#437554";g.fill(new Path2D("M36 26Q30 6 63 7Q60 35 36 26Z"));
    g.strokeStyle="#fffce8";g.lineWidth=2;g.stroke(new Path2D("M37 26L54 14"));
  }
  if(count>1){
    g.fillStyle="#2f493e";rounded(g,120,3,80,28,5);g.fill();
    g.fillStyle="white";g.font="bold 24px sans-serif";g.textAlign="center";g.fillText("×"+count,160,26);
  }
  if(status==="quest"){
    g.fillStyle="#efc557";rounded(g,24,260,81,33,3);g.fill();
    g.textAlign="left";g.fillStyle="#493821";g.font="bold 22px sans-serif";g.fillText("依頼",42,284);
  }else if(stamp){
    g.textAlign="left";g.strokeStyle=g.fillStyle="#40664d";g.lineWidth=2;
    rounded(g,24,260,92,32,5);g.stroke();
    g.font="bold 23px sans-serif";g.fillText(stamp,32,284);
  }
  g.restore();
}

export function mountPhoto(img, color) {
  mount ??= paper();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const g = canvas.getContext("2d");
  g.drawImage(mount, 0, 0);
  g.save();
  rounded(g, 24, 32, 272, 224, 5);
  g.clip();
  if (img) {
    const scale = Math.max(272 / img.width, 224 / img.height);
    const w = img.width * scale, h = img.height * scale;
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 160 - w / 2, 144 - h / 2, w, h);
  } else {
    g.fillStyle="#e0e8d8";g.fillRect(24,32,272,224);
    g.strokeStyle=color;g.lineWidth=8;g.lineJoin="round";
    g.stroke(new Path2D("M87 85H233V203H87Z M87 178L128 137L158 166L194 127L233 170 M136 114a12 12 0 1 1-24 0a12 12 0 1 1 24 0"));
  }
  g.lineWidth = 4;
  g.strokeStyle = "rgba(27,34,23,.28)";
  g.stroke();
  g.restore();

  // 紙の下端を挟む小さな色見出し。写真の上には重ねない。
  rounded(g, 128, 279, 64, 30, [2, 2, 7, 7]);
  g.save();
  g.shadowColor = "rgba(25,28,19,.4)";
  g.shadowBlur = 3; g.shadowOffsetY = 2;
  g.fillStyle = color;
  g.fill();
  g.restore();
  g.clip();
  g.fillStyle = "rgba(255,255,255,.32)";
  g.fillRect(128, 279, 64, 2);
  g.fillStyle = "rgba(0,0,0,.15)";
  g.fillRect(128, 296, 64, 3);
  for (let x = 130; x < 192; x += 3) g.fillRect(x, 280, 0.45, 28);
  return canvas;
}
