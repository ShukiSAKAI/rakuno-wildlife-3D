// 長押しや別のページで過ごした時間を、次の練習の時間に数えない。
export function practiceClock() {
  let last, elapsed;
  function reset(now = performance.now()) { last = now; elapsed = 0; }
  reset();
  return {
    reset,
    tick(paused = false, now = performance.now()) {
      if (!paused && last != null) elapsed += Math.min(250, Math.max(0, now-last));
      last = paused ? null : now;
      return elapsed;
    }
  };
}

// すでに開いているページや、前の操作と対になった「離す」は一度だけ読み替える。
// 条件を満たしている間ずっと次の課題へ進む仕組みにはしない。
export function lessonPosition(id, index, s) {
  switch (id) {
    case "book":
      if (index <= 1 && s.book === "diary") index = 2;
      if (index === 2 && s.book === "diary") {
        if (s.species) return 3;
        if (s.bookPhoto === false) return 4;
      }
      if (index === 3 && s.book === "diary" && !s.species) return 4;
      break;
    case "buddy":
      if (index===1 && s.onBuddy) return 2;
      if (index===2 && !s.riding) return 3;
      break;
    case "flight":
      if (index<=1 && s.flying) return 2;
      if (index===0 && s.eagle) return 1;
      break;
    case "keys":
      if (index === 2 && !s.quick) return 3;
      break;
    case "pace":
      if (index === 3 && !s.auto && !s.lock) return 4;
      break;
    case "quest":
      if (index === 2 && !s.journal) return 3;
      break;
    case "map":
      if (index === 4 && s.map && !s.month) return 5;
      break;
    case "portrait":
      if (index === 1 && !s.gestures) return 2;
      break;
  }
  return index;
}

// 再開時は閉じた窓を「閉じる練習の達成」にしない。
export function resumePosition(id, index, s, touch=false) {
  switch (id) {
    case "buddy":
      if (s.onBuddy) return 2;
      if (index===2) return 1;
      break;
    case "flight":
      if (s.flying) return Math.max(index,2);
      break;
    case "pace":
      if (index===3 && !s.auto && !s.lock) return 1;
      break;
    case "keys":
      if (index===2 && !s.quick || index===4 && !s.help) return index-1;
      break;
    case "portrait":
      if (index%2) return index-1;
      break;
    case "tour":
      if (index<4 && !s.riding) return 0;
      break;
    case "web":
      if (index===1 && !s.hooked) return 0;
      break;
    case "book":
      if (!s.book && (index===3 || index===8)) return index-1;
      break;
    case "field":
      if (s.recordGuide) return 3;
      if (index>=2) return s.book==="go" ? 2 : 1;
      break;
    case "quest":
      if (index===2 && !s.journal) return 1;
      break;
    case "observe":
      if (index===3 && !s.detail) return 0;
      break;
    case "map":
      if (index===5 && !s.map) return 3;
      if (index===(touch ? 8 : 7) && !s.filters) return index-1;
      break;
  }
  return index;
}

// 前から押していた移動キーやスティックを一度離してから測り直す。
export function heldPracticeInput(id, index, s) {
  if (id === "pace") {
    if ((index===1 && (s.lock || s.auto)) || (index===2 && s.auto===2)) return "resetRun";
    if (index===0 || index===2 && s.lock) return s.moving;
    if (index===4) return s.sneaking;
  }
  if (id === "flight" && index >= 2 && index <= 5)
    return [s.rising, s.steering, s.moving, s.sinking][index-2];
  if (id === "keys" && index === 1) return s.space;
  return false;
}

export function safeForMoment(s) {
  return !(s.detail || s.zoom || s.ask || s.book || s.recordGuide || s.journal || s.map || s.desk ||
    s.flying || s.touring || s.playing || s.hooked || s.airborne || s.quick || s.gestures ||
    s.portrait || s.help || s.tourMenu || s.spot || s.chat || s.filters);
}
