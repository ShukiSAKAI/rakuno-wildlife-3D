// 右ボタンを動かすと見回し、止めたまま長押しすると忍び足。
// 各画面を開く前の押しっぱなしや、画面外からのドラッグは引き継がない。
export function createLookDrag({canSneak, setSneak, win = window}) {
  let pressed = false, hold = null;
  function cancelHold() {
    if (hold) win.clearTimeout(hold.timer);
    hold = null;
  }
  function reset() {
    pressed = false;
    cancelHold();
    setSneak(false);
  }
  function begin(e, allowSneak) {
    reset();
    pressed = true;
    if (!allowSneak) return;
    hold = { x:e.clientX, y:e.clientY, timer:win.setTimeout(() => {
      if (pressed && hold && canSneak()) setSneak(true);
      hold = null;
    }, 630) };
  }
  function move(e) {
    if (!pressed) return false;
    if (!(e.buttons & 2)) { reset(); return false; }
    if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 3) cancelHold();
    return true;
  }
  win.addEventListener("mouseout", e => { if (pressed && !e.relatedTarget) reset(); }, true);
  return { begin, move, reset };
}
