// 鬼ごっこ用。別の操作で同じ技を押している間は、片方を離しても技を続ける。
const KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight",
  "ShiftLeft", "ShiftRight", "Space", "KeyF", "KeyC", "KeyE", "KeyV"]);

export function createTagInput(stick, touch = false) {
  const pressed = new Set(), taps = new Set();
  const is = key => pressed.has(key) || taps.has(key);
  let webOn = false, ray = null;
  function clear() { pressed.clear(); taps.clear(); webOn = false; ray = null; }
  function aimWeb(sight) {
    webOn = !webOn;
    ray = webOn ? sight : null;
  }
  function hold(key, down, cancelled = false) {
    if (cancelled) {
      pressed.delete(key);
      taps.delete(key);
      if (key === "web") { webOn = false; ray = null; }
      return;
    }
    // スマホの糸だけは指を離しても残し、次の押下で外す。
    if (touch && key === "web" && down) {
      if (pressed.has(key)) return;
      aimWeb(null);
    }
    // 短いクリックも次の描画で一度だけ反映する。
    if (down) { pressed.add(key); taps.add(key); }
    else pressed.delete(key);
  }
  function afterMotion(state) {
    // 空振り・到着・急降下などで糸が外れたら、次のタップを待つ。
    if (!state.hooked) webOn = false;
  }
  function moveKey(event) {
    if (!KEYS.has(event.code)) return;
    event.preventDefault();
    if (!event.repeat) hold(event.code, event.type === "keydown");
  }
  function mouse(event, canvas, lockTarget) {
    if (event.sourceCapabilities?.firesTouchEvents) return false;
    if (event.type === "pointercancel") {
      if (event.pointerType === "mouse") {
        for (const id of ["mouseLeft", "mouseRight"]) hold(id, false, true);
      }
      return;
    }
    if (event.type === "mousemove") {
      // 固定できない環境で画面外で離された場合も、戻ったときに解除する。
      if (!(event.buttons & 1)) pressed.delete("mouseLeft");
      if (!(event.buttons & 2)) pressed.delete("mouseRight");
      // 固定なしでも景色の上で向きを変えられる。ボタンに移っただけでは技を出さない。
      return (canvas && event.target === canvas) || pressed.has("mouseLeft") || pressed.has("mouseRight");
    }
    if (event.button !== 0 && event.button !== 2) return false;
    const down = event.type === "mousedown";
    if (down) {
      if (event.defaultPrevented) return false;
      if (event.target !== canvas && !(lockTarget && event.target === lockTarget)) return false;
      event.preventDefault();
    }
    hold(event.button === 0 ? "mouseLeft" : "mouseRight", down);
    return true;
  }
  function readInput(yaw, pitch) {
    // スマホは視点の向きへ走る。上下を見ても水平の移動速度は変えない。
    let x = 0, z = -1;
    if (!touch) {
      x = Number(is("KeyD") || is("ArrowRight")) - Number(is("KeyA") || is("ArrowLeft"));
      z = Number(is("KeyS") || is("ArrowDown")) - Number(is("KeyW") || is("ArrowUp"));
      if (Math.hypot(stick.x, stick.y) > .15) { x = stick.x; z = stick.y; }
    }
    const len = Math.max(1, Math.hypot(x, z)), s = Math.sin(yaw), c = Math.cos(yaw);
    const input = {
      x: (x*c + z*s)/len, z: (z*c - x*s)/len, yaw, pitch,
      boost: (touch ? pressed.has("boost") : is("boost")) || is("ShiftLeft") || is("ShiftRight") || is("mouseRight"),
      web: (touch ? webOn : is("web")) || is("KeyF") || is("mouseLeft"),
      jump: is("jump") || is("Space"), glide: pressed.has("jump") || pressed.has("Space"),
      dive: is("dive") || is("KeyC"),
    };
    if (ray) { input.webRay = ray; input.webTap = true; ray = null; }
    if (taps.has("Space") || taps.has("jump")) input.jumpTap = true;
    if (taps.has("KeyV") || taps.has("swoop")) input.swoopTap = true;
    if (taps.has("KeyE") || taps.has("flight")) input.flightTap = true;
    if (touch) input.autoRun = true;
    if (webOn && taps.has("web")) input.webTap = true;
    taps.clear();
    return input;
  }
  return { clear, hold, aimWeb, moveKey, mouse, readInput, afterMotion };
}
