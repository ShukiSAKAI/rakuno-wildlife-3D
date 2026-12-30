// 掲示板では左、中央、右の順。観察記録や投稿写真とは別の、場所を見分けるための挿絵。
const pictures = {
  "board-hall": ["sign-wood", "tit", "sign-frog"],
  "board-kurosawa": ["winter", "bronze", "sign-flower"],
  "board-info1": ["photoowl", "tower", "wood"],
  "board-exhibit": ["sign-wing", "sign-animal", "sign-leaf"],
  "board-info2": ["spring-stamp", "fields", "grassbird"],
  "sign-birches": ["sign-birch"],
  "sign-barn": ["sign-cow"],
  "sign-pond": ["sign-water"],
  "sign-wildlife": ["red"],
};
const focus = { bronze:28, tower:29, fields:71, wood:44, tit:24, grassbird:41, photoowl:19, red:45, "spring-stamp":18 };
const path = file => new URL("../../assets/illustrations/" + file + ".webp", import.meta.url).href;

export function placeSketch(id) {
  const file = pictures[id]?.[0];
  if (!file) return "";
  return `<img data-place-sketch="${id}" src="${path(file)}" alt="" draggable="false" width="58" height="58" style="object-position:${focus[file] ?? 50}% center">`;
}

// 白樺並木の入口の脇で、通路・建物・人を避け、両側の支柱も収まる位置を探す。
export function firstSign({entry:[x,z], axis:[dx,dz], room}, isClear) {
  let best = null;
  for (let u = 1.5; u <= 10; u += .25) for (let v = 5.5; v < 9; v += .25) {
    const error = (u-2.55)**2 + 1.8*(v-6.25)**2;
    if (best && error >= best.error) continue;
    const a = x-dx*u+dz*v, b = z-dz*u-dx*v;
    if (isClear(a,b) && room(a,b,dz,-dx)) best = {pt:[a,b], rot:Math.atan2(dx,dz), error};
  }
  return best;
}

function drawPaper(canvas, files, images, fallback) {
  const ctx = canvas.getContext("2d"), cream = "#fff9e8";
  ctx.save();
  ctx.scale(canvas.width/896, canvas.height/512);
  ctx.imageSmoothingQuality = "high";
  function box(x,y,w,h,color) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  function dot(x,y,r,color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x,y,r,0,2*Math.PI);
    ctx.fill();
  }
  function picture(n,x,y,w,h) {
    const image = images[n], file = files[n];
    if (!image) {
      box(x,y,w,h,"#dce6d4");
      if (image === null) {
        // 読み込めなかった一枚だけに、従来の手描きの挿絵を使う。
        const scale = Math.min(w/186,h/184);
        ctx.save();
        ctx.translate(x+(w-186*scale)/2, y+(h-184*scale)/2);
        ctx.scale(scale,scale);
        ctx.beginPath();
        ctx.rect(0,0,186,184);
        ctx.clip();
        fallback(ctx, n);
        ctx.restore();
      }
      return;
    }
    const iw = image.naturalWidth, ih = image.naturalHeight;
    // 講堂前の絵は、横長の原画の左側に描かれた指先、足、台座の上部までを残す。
    const statue = file === "bronze";
    const sh = Math.min(iw*h/w, statue ? ih*620/768 : ih), sw = sh*w/h;
    const cx = statue ? 390/1344 : (focus[file] ?? 50)/100;
    const cy = statue ? 410/768 : file === "sign-cow" ? .58 : .5;
    const sx = Math.max(0,Math.min(iw-sw,iw*cx-sw/2));
    const sy = Math.max(0,Math.min(ih-sh,ih*cy-sh/2));
    ctx.drawImage(image,sx,sy,sw,sh,x,y,w,h);
  }
  if (files.length === 3) {
    box(0,0,896,512,"#345443");
    for (let y=83; y<512; y+=86) {
      box(0,y,896,3,"#2a4737");
      box(0,y+3,896,1,"#4e6b56");
    }
    for (let n=0; n<3; n++) {
      const main = n === 1;
      const w = main ? 306 : 252, h = main ? (files[n] === "fields" ? 332 : 422) : 296;
      const x = -w/2, y = -h/2;
      ctx.save();
      ctx.translate([152,448,744][n], [245,255,261][n]);
      ctx.rotate([-.042,.012,.035][n]);
      box(x+7,y+11,w,h,"rgba(15,33,27,.38)");
      box(x,y+3,w,h,"#d7c7a1");
      box(x,y,w,h,cream);
      picture(n,x+12,y+42,w-24,h-58);
      dot(3,y+24,12,"rgba(67,53,30,.32)");
      dot(0,y+20,12,main ? "#536f52" : "#a14f36");
      dot(-4,y+16,3.5,"#f4deb5");
      ctx.restore();
    }
  } else {
    box(0,0,896,512,cream);
    picture(0,18,18,860,476);
  }
  ctx.restore();
}

function loadArt(file) {
  return new Promise(resolve => {
    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = "low";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = path(file);
  });
}

// 一つの看板につき一度だけ描き、描画が済んだ元画像は保持しない。読み込み中も解説を開ける。
export function paintNotice(map, id, large, fallback) {
  const files = pictures[id] ?? pictures[large ? "board-hall" : "sign-birches"];
  drawPaper(map.image, files, [], fallback);
  const state = map.userData;
  state.signPending = true;
  state.signMotifs = files.join("/");
  let disposed = false;
  const cancel = () => { disposed = true; };
  map.addEventListener("dispose", cancel);
  Promise.all(files.map(loadArt)).then(images => {
    map.removeEventListener("dispose", cancel);
    if (disposed) return;
    drawPaper(map.image, files, images, fallback);
    state.signMissing = files.filter((_, i) => !images[i]);
    state.signPending = false;
    map.needsUpdate = true;
  });
}
