// シオリさん専用の表情。左右の光は同じ向きから。
export function drawGuideFace(g, mood) {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const oval = (x, y, w, h, color, angle = 0) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    g.fill();
  };
  const arc = (x, y, u, v, endX, endY, weight, color) => {
    g.strokeStyle = color;
    g.lineWidth = weight;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(u, v, endX, endY);
    g.stroke();
  };
  const smile = mood === 'happy';
  const listen = mood === 'focus';
  const ink = '#31201b';
  for (const side of [-1, 1]) {
    const x = 128 + side * 59;
    const cheek = 128 + side * 84;
    const color = g.createRadialGradient(cheek, 159, 2, cheek, 159, 40);
    color.addColorStop(0, smile ? '#ea7969a0' : '#ed807375');
    color.addColorStop(.58, smile ? '#ee907f56' : '#ee907f38');
    color.addColorStop(1, '#ed8e7400');
    oval(cheek, 159, 40, 31, color);

    const brow = listen ? 67 : smile ? 72 : 74;
    arc(x - side * 16, brow, x, brow - 11, x + side * 16, brow - 3, 4.5, '#66432ac2');
    if (smile) {
      arc(x - 21, 118, x, 87, x + 21, 118, 8.5, ink);
    } else if (mood === 'blink') {
      arc(x - 20, 117, x, 129, x + 20, 117, 7, ink);
    } else {
      const y = listen ? 112 : 115;
      const w = listen ? 22 : 21;
      const h = listen ? 32 : 31;
      const iris = g.createLinearGradient(x, y - h, x, y + h);
      iris.addColorStop(0, '#281a16');
      iris.addColorStop(.68, '#301e19');
      iris.addColorStop(1, '#523426');
      oval(x, y, w, h, iris);
      // 短い目尻。下の光点と金の弧を外し、上だけに小さな反射を残す。
      arc(x + side * 15, y - 17, x + side * 21, y - 18, x + side * 24, y - 22, 3.8, ink);
      oval(x - 5.5, y - 9, 5.7, 6.2, '#f7ecd7', -.15);
    }
  }
  if (smile) {
    g.beginPath();
    g.moveTo(104, 170);
    g.quadraticCurveTo(128, 176, 152, 170);
    g.bezierCurveTo(148, 198, 108, 198, 104, 170);
    g.closePath();
    g.fillStyle = '#9b493d';
    g.fill();
    g.strokeStyle = '#703829';
    g.lineWidth = 4.5;
    g.stroke();
    g.save();
    g.clip();
    oval(128, 193, 17, 9, '#ee9a86');
    g.restore();
  } else if (listen) {
    arc(111, 177, 128, 189, 145, 177, 6, '#73402e');
  } else {
    arc(104, 174, 128, 198, 152, 174, 6.6, '#703924');
  }
}

// 会話に返事をした直後だけ。通常時のまばたきは既存の人物側に任せる。
export function replyFace(seconds, replies, reduced) {
  const listening = replies % 3 === 1;
  if (reduced) return listening ? 'focus' : 'normal';
  const elapsed = seconds - (replies ? 0 : .37);
  if (elapsed < .14 || elapsed >= (listening ? 1.01 : .82)) return null;
  return listening ? 'focus' : 'happy';
}

// 画面の上から髪までの割合。横向きの会話では左半分に名札と二行の声が入る。
export function welcomeInset(height, sideways) {
  const regular = height < 510 ? .345 : .313;
  return sideways ? Math.max(regular, Math.min(.46, 151 / height)) : regular;
}

export function menuInset(height, aspect) {
  if (height > 510 && aspect < 1.25) return Math.max(.19, Math.min(.30, 154 / height));
  return Math.max(.18, Math.min(.235, 122 / height));
}

// 主人公の標準の顔。選んだ瞳やそばかすは着せ替えの指定を優先する。
export function drawWalkFace(g, mood) {
  const oval = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    g.fill();
  };
  const arc = (ink, width, x, y, u, v, a, b) => {
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(u, v, a, b);
    g.lineWidth = width;
    g.strokeStyle = ink;
    g.stroke();
  };
  const smile = mood === 'happy';
  for (const side of [-1, 1]) {
    const x = 128 + 59 * side, y = 116;
    const cheek = 128 + 88 * side;
    const blush = g.createRadialGradient(cheek, 152, 0, cheek, 152, 37);
    blush.addColorStop(0, smile ? '#ed7f6890' : '#eb83666a');
    blush.addColorStop(1, '#e57c6500');
    oval(cheek, 152, 42, 37, blush);
    arc('#533325', 5, x - 17 * side, smile ? 78 : 84, x + side, smile ? 68 : 73,
      x + 18 * side, smile ? 73 : 79);
    if (smile || mood === 'blink') {
      arc('#37261d', smile ? 8 : 6, x - 17, y + 3, x, smile ? 91 : 130, x + 17, y + 3);
    } else {
      const w = 20.5, h = 28;
      oval(x, y, w, h, '#251b19');
      oval(x, y + 3, w * .8, h * .83, '#594133');
      oval(x, y - 2, w * .67, h * .73, '#231b1b');
      oval(x - 6, y - 9, w * .315, h * .25, '#fffcf0');
      oval(x + 6, y + 8, 2.35, 2.55, '#fffaf2bd');
    }
  }
  if (smile) {
    g.fillStyle = '#944537';
    g.beginPath();
    g.moveTo(103, 170);
    g.quadraticCurveTo(128, 175, 153, 170);
    g.quadraticCurveTo(128, 221, 103, 170);
    g.fill();
    arc('#df8375', 7, 120, 186, 128, 182, 136, 186);
  } else {
    arc('#693d30', 6.8, 105, 174, 128, 193, 151, 173);
  }
}
