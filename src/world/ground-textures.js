import * as THREE from "three";

// 地面の近景ディテール（uv1 に 7.5m 周期でタイルする aoMap / bumpMap。データマップなので NoColorSpace のまま）
export function makeGroundMicro(winter, maxAniso) {
  const S = 512;
  const aoC = document.createElement("canvas"); aoC.width = aoC.height = S;
  const aoG = aoC.getContext("2d");
  const bpC = document.createElement("canvas"); bpC.width = bpC.height = S;
  const bpG = bpC.getContext("2d");
  let s = winter ? 9137 : 4219;
  const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  // シームレスにタイルできるよう、端をはみ出す図形は上下左右9方向に折り返して描く
  const tileEllipse = (ctx, x, y, rx, ry, rot, fill) => {
    ctx.fillStyle = fill;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (x + ox + rx < 0 || x + ox - rx > S || y + oy + ry < 0 || y + oy - ry > S) continue;
      ctx.beginPath(); ctx.ellipse(x + ox, y + oy, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
    }
  };
  if (winter) {
    // 冬: やわらかな風紋（雪のうねり）＋きめ細かいパウダースノー粒
    aoG.fillStyle = "#f2f2f2"; aoG.fillRect(0, 0, S, S);
    bpG.fillStyle = "#808080"; bpG.fillRect(0, 0, S, S);
    for (let i = 0; i < 65; i++) {
      const x = rand() * S, y = rand() * S, rx = 32 + rand() * 58, ry = 8 + rand() * 16;
      const rot = 0.22 + (rand() - 0.5) * 0.2;
      tileEllipse(aoG, x, y, rx, ry, rot, rand() < 0.5 ? "rgba(218,218,218,0.22)" : "rgba(255,255,255,0.25)");
      tileEllipse(bpG, x, y, rx, ry, rot, rand() < 0.5 ? "rgba(155,155,155,0.28)" : "rgba(105,105,105,0.25)");
    }
    for (let i = 0; i < 4200; i++) {
      const x = rand() * S, y = rand() * S, r = 0.8 + rand() * 1.6;
      const v = rand() < 0.5 ? 255 : 226;
      aoG.fillStyle = `rgba(${v},${v},${v},0.35)`; aoG.fillRect(x, y, r, r);
      const bv = rand() < 0.5 ? 168 : 102;
      bpG.fillStyle = `rgba(${bv},${bv},${bv},0.32)`; bpG.fillRect(x, y, r, r);
    }
  } else {
    // 春夏秋: 芝・土・落ち葉のやわらかな絵本調粒感と細かな凹凸
    aoG.fillStyle = "#ebebeb"; aoG.fillRect(0, 0, S, S);
    bpG.fillStyle = "#808080"; bpG.fillRect(0, 0, S, S);
    for (let i = 0; i < 140; i++) {
      const x = rand() * S, y = rand() * S, rx = 14 + rand() * 34, ry = 10 + rand() * 26;
      const rot = rand() * Math.PI;
      tileEllipse(aoG, x, y, rx, ry, rot, rand() < 0.55 ? "rgba(202,202,202,0.22)" : "rgba(255,255,255,0.20)");
      tileEllipse(bpG, x, y, rx, ry, rot, rand() < 0.5 ? "rgba(156,156,156,0.26)" : "rgba(102,102,102,0.24)");
    }
    for (let i = 0; i < 6500; i++) {
      const x = rand() * S, y = rand() * S, w = 1.2 + rand() * 2.2, h = 1.0 + rand() * 3.4;
      const v = rand() < 0.52 ? 196 : 252;
      aoG.fillStyle = `rgba(${v},${v},${v},0.30)`; aoG.fillRect(x, y, w, h);
      const bv = rand() < 0.5 ? 172 : 94;
      bpG.fillStyle = `rgba(${bv},${bv},${bv},0.30)`; bpG.fillRect(x, y, w, h);
    }
  }
  const setup = (canvas) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.channel = 1; // groundGeo の uv1 を参照
    tex.anisotropy = maxAniso;
    return tex;
  };
  return { ao: setup(aoC), bump: setup(bpC) };
}

// 高精細・立体道路＆歩道リボン（4096全体マップの1px≒1mのにじみを解消し、足元の道・縁石・雪の路肩をくっきり描く）
export function makeRoadTex(kind, winter, maxAniso) {
  const S = 512;
  const c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d");
  let s = (kind === "paved" ? 3101 : 7309) + (winter ? 500 : 0);
  const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };

  if (kind === "paved") {
    if (winter) {
      // 冬の車道: 除雪された湿り気のあるアスファルト中央＋両脇にふんわり積もった雪の路肩
      g.fillStyle = "#8a9299"; g.fillRect(0, 0, S, S);
      // 轍（わだち）の濃い色味
      for (const cx of [S * 0.33, S * 0.67]) {
        const gr = g.createLinearGradient(cx - 56, 0, cx + 56, 0);
        gr.addColorStop(0, "rgba(72,78,84,0)");
        gr.addColorStop(0.5, "rgba(66,72,78,0.28)");
        gr.addColorStop(1, "rgba(72,78,84,0)");
        g.fillStyle = gr; g.fillRect(cx - 56, 0, 112, S);
      }
      // 細かな雪とアスファルトの粒
      for (let i = 0; i < 6000; i++) {
        const x = rand() * S, y = rand() * S, sz = 1 + rand() * 2.2;
        const v = rand() < 0.45 ? 218 : 112;
        g.fillStyle = `rgba(${v},${v + 2},${v + 6},0.28)`; g.fillRect(x, y, sz, sz);
      }
      // 両端の圧雪路肩
      for (const side of [0, 1]) {
        const x0 = side ? S * 0.80 : 0, x1 = side ? S : S * 0.20;
        const gr = g.createLinearGradient(side ? x0 : x1, 0, side ? x1 : x0, 0);
        gr.addColorStop(0, "rgba(232,238,244,0)");
        gr.addColorStop(0.4, "rgba(197,211,224,0.76)");
        gr.addColorStop(0.7, "rgba(246,249,251,0.97)");
        gr.addColorStop(1, "rgba(240,244,248,0.98)");
        g.fillStyle = gr; g.fillRect(x0, 0, S * 0.20, S);
        // 除雪の境目を細かな雪の塊で崩す。繰り返しの継ぎ目にも同じ雪を描く。
        for (let i=0;i<380;i++) {
          const y=rand()*S, a=2*Math.PI*y/S;
          const edge=S*(.13+.018*Math.sin(a*3)+.012*Math.sin(a*7))+(rand()-.5)*24;
          g.fillStyle = i%3 ? "#f4f9ff50" : "#95aabe49";
          const w=rand()*7+1, h=w*(.7+rand());
          for (const py of [y-S,y,y+S]) {
            g.beginPath(); g.ellipse(side ? S-edge : edge,py,w,h,a,0,Math.PI*2); g.fill();
          }
        }
      }
    } else {
      // 通常期の車道: 落ち着いたスレートグレーのアスファルト粒感＋タイヤ跡＋くっきりした石の縁石
      g.fillStyle = "#6c7176"; g.fillRect(0, 0, S, S);
      // 穏やかな走行跡の濃淡
      for (const cx of [S * 0.32, S * 0.68]) {
        const gr = g.createLinearGradient(cx - 52, 0, cx + 52, 0);
        gr.addColorStop(0, "rgba(52,56,60,0)");
        gr.addColorStop(0.5, "rgba(48,52,56,0.20)");
        gr.addColorStop(1, "rgba(52,56,60,0)");
        g.fillStyle = gr; g.fillRect(cx - 52, 0, 104, S);
      }
      // アスファルト骨材の細かな粒
      for (let i = 0; i < 9000; i++) {
        const x = rand() * S, y = rand() * S, sz = 1 + rand() * 2.0;
        const v = rand() < 0.5 ? 142 : 82;
        g.fillStyle = `rgba(${v},${v},${v - 2},0.26)`; g.fillRect(x, y, sz, sz);
      }
      // 左右の縁石（明石＋内側の細い影溝）
      const curbW = 24;
      for (const side of [0,1]) {
        g.setTransform(side ? -1 : 1, 0, 0, 1, side ? S : 0, 0);
        g.fillStyle = "#999a93"; g.fillRect(0, 0, curbW, S);
        g.fillStyle = "#30363795"; g.fillRect(curbW, 0, 5, S);
        g.fillStyle = "#80858365"; g.fillRect(curbW+5, 0, 16, S);
        for (let y = 0; y < S; y += 64) {
          g.fillStyle = rand() < .5 ? "#c4c1b6" : "#c9c5ba";
          g.fillRect(0, y, curbW-2, 62);
          g.fillStyle = "#faf3db55"; g.fillRect(curbW-5,y,3,62);
        }
        // 片側ずつ場所をずらして溝のふたを描く。
        const y = side ? 325 : 70;
        g.fillStyle = "#474e4c"; g.fillRect(curbW+1, y, 20, 44);
        for (let k=0; k<8; k++) {
          g.fillStyle = "#252f31"; g.fillRect(curbW+3, y+2+k*5, 16, 3);
          g.fillStyle = "#959c96"; g.fillRect(curbW+3, y+5+k*5, 16, 1);
        }
      }
      g.resetTransform();
    }
  } else {
    // 歩道・園路
    if (winter) {
      // 圧雪の道を、両脇の新雪と細い青い陰で浮かせる。縦の端で起伏をつなぐ。
      g.fillStyle = "#bbcdda"; g.fillRect(0, 0, S, S);
      for (const side of [0, 1]) {
        g.save();
        const edge = g.createLinearGradient(0, 0, 110, 0);
        edge.addColorStop(0, "#d9e3ee");
        edge.addColorStop(.17, "#edf2f6");
        edge.addColorStop(.30, "#9dadc1");
        edge.addColorStop(.37, "#aabdcf");
        edge.addColorStop(1, "#bbcdda");
        g.fillStyle = edge;
        for (let y = 0; y < S; ++y) {
          const a = y * (Math.PI * 2 / S) + 2.1 * side;
          const offset = 5 * Math.sin(a) + 3 * Math.sin(5 * a) + 2 * Math.sin(9 * a) + rand() * 3;
          g.setTransform(side ? -1 : 1, 0, 0, 1, side ? S - offset : offset, 0);
          g.fillRect(-14, y, 126, 1);
        }
        g.restore();
      }
      for (let i = 0; i < 4500; i++) {
        const x = rand() * S, y = rand() * S, sz = 1 + rand() * 2.2;
        const v = rand() < 0.5 ? 245 : 190;
        g.fillStyle = `rgba(${v},${v + 2},${v + 5},0.32)`; g.fillRect(x, y, sz, sz);
      }
    } else {
      g.fillStyle = "#d6cab0"; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 7500; i++) {
        const x = rand() * S, y = rand() * S, sz = 1 + rand() * 2.4;
        const v = rand() < 0.5 ? 236 : 168;
        g.fillStyle = `rgba(${v},${v - 8},${v - 22},0.28)`; g.fillRect(x, y, sz, sz);
      }
      // 園路の左右に柔らかな土の縁
      g.fillStyle = "rgba(110,95,70,0.28)"; g.fillRect(0, 0, 16, S); g.fillRect(S - 16, 0, 16, S);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

// 風向きの異なる短い波と長い波に同じ小さな模様を使う。
export function rippleMap() {
  const size = 128, data = new Uint8Array(size * size * 2);
  let seed = 579;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const noise = new THREE.DataTexture(data, size, size, THREE.RGFormat);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.generateMipmaps = true;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.magFilter = THREE.LinearFilter;
  noise.needsUpdate = true;
  return noise;
}
