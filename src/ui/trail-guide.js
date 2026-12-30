import { illustration } from "./field-art.js";
// 絵は散歩中に撮った画面。観察記録の写真やほかのプレイヤーの姿を焼き込まない。
import { icon } from "./icons.js";

// 仕立て直す前に遊んだ端末でも、最初の支度と着替えに同じ新しい写真を出す。
export const outfitPrint = id => `assets/ui/outfit-${id}.webp?v=2`;

const scenes = {
  book: "avenue", shiori: "shiori", board: "bulletin", team: "team",
  field: "avenue", walk: "walk", buddy: "cow", tag: "kakeru", hunt: "hayato", quiz:"kotoha",
  birches:"avenue", campus:"campus", forest:"forest",
  spring:"spring", summer:"summer", autumn:"autumn", winter:"winter",
};

export function scenePrint(key, mark = "") {
  const name = scenes[key];
  if (!name) return "";
  const detail = key === "book" ? '<i class="trail-cover">' + icon("leaf") + '</i>' : "";
  return `<span class="trail-print tp-${key}" aria-hidden="true"><img loading="lazy" decoding="async" alt="" width="512" height="320" src="assets/ui/guide-${name}.webp">${detail}${mark}</span>`;
}

const places = [
  ["book", "野帳", "写真・日記", "book"],
  ["shiori", "シオリさん", "お願い・相談", "talk"],
  ["board", "掲示板", "新着・観察会", "sign"],
  ["team", "班", "仲間・会話", "team"],
  ["people","出会った人たち","居場所・手紙","friends"],
];
export function signposts() {
  return places.map(([key, name, hint, art]) =>
    `<button type="button" data-place="${key}">${scenePrint(key)}<span class="trail-label">${illustration(art)}<b>${name}</b><small>${hint}</small></span></button>`
  ).join("");
}

// コースの距離は現在地からの直線ではなく、案内の小径を歩いた長さ。
export function courseCards(courses,selected=null) {
  return ["", "birches","campus","forest"].map(key => {
    const course = courses[key];
    let distance = 0;
    if (course) {
      const {path} = course;
      for (let i=1;i<path.length;i++) distance+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);
    }
    const pick=selected===null?"":`data-pick="${key||"free"}" aria-pressed="${key===selected}"`;
    return `<button type="button" data-course-id="${key}" ${pick}>
      ${scenePrint(key||"walk")}<span><b>${course ? course.name : "自由に散歩する"}</b>
      <small>${course ? Math.round(distance/10)*10+" m・"+course.stops.length+"か所" : "行き先を決めずに"}</small></span>
      <i>${icon("check")}</i></button>`;
  }).join("");
}

export function chooseCourse(select, courses) {
  const panel = document.createElement("div");
  panel.className = "trail-courses";
  panel.setAttribute("role","group");
  panel.setAttribute("aria-label","散歩コース");
  panel.innerHTML=courseCards(courses);
  select.before(panel);
  select.hidden = true;
  for (const label of select.labels) label.hidden = true;
  panel.addEventListener("click", e=>{
    const b = e.target.closest("button");
    if (!b || b.dataset.courseId === select.value) return;
    select.value = b.dataset.courseId;
    select.dispatchEvent(new Event("change", {bubbles:true}));
  });
  const update = () => {
    for (const b of panel.children) b.setAttribute("aria-pressed", String(b.dataset.courseId === select.value));
  };
  update();
  return update;
}

export function seasonPrint(key) {
  const id=key.replace(/^cycle:/,"");
  return ["spring","summer","autumn","winter"].includes(id) ? scenePrint(id,icon("check")) : "";
}

// 記録の写真は元のページで写真ごとの許諾・出典と一緒に見せる。ここでは札の形だけを使う。
export function photoMark() {
  return `<i class="trail-marker">${icon("leaf")}</i><i class="trail-point">${icon("point")}</i>`;
}

export function pictureSteps(items, extra = "") {
  return `<ol class="trail-steps ${extra}">${items.map(([picture, title, note], i) =>
    `<li>${picture}<span class="trail-num" aria-hidden="true">${i + 1}</span><b>${title}</b>${note ? `<small>${note}</small>` : ""}</li>`
  ).join("")}</ol>`;
}

export function notebookPath() {
  return pictureSteps([
    [scenePrint("shiori", '<i class="trail-question">!</i>'), "お願いを受ける", "人に話しかける"],
    [scenePrint("walk", photoMark()), "写真を開く", "ここで「見た」"],
    [scenePrint("shiori", '<i class="trail-question">?</i>'), "報告する", "頼んだ人に見せる"],
    [scenePrint("book"), "野帳に登録", "写真図鑑に残る"],
  ], "trail-path");
}

function movePicture(touch) {
  const move = touch ? '<i class="trail-stick"></i>' : '<i class="trail-keys">W<br>A S D</i>';
  return scenePrint("walk", move);
}
function lookPicture(touch) {
  return scenePrint("field", '<i class="trail-swipe">' + icon(touch ? "point" : "view") + '</i>');
}
export function lessonPicture(id, touch) {
  switch (id) {
    case "walk": return movePicture(touch);
    case "look": return lookPicture(touch);
    case "seek": case "photo": return scenePrint("walk",photoMark());
    case "return": return scenePrint("birches",'<i class="trail-key">'+(touch ? icon("here") : "L")+"</i>");
    case "shiori": return scenePrint("shiori",'<i class="trail-question">?</i>');
    default: return "";
  }
}
export function lookControl(mode = globalThis.document?.documentElement?.dataset?.cameraInput) {
  if (mode === "move") return "マウス移動";
  if (mode === "lock") return "マウスを動かす";
  return "右ドラッグ";
}
export function movementGuide(touch) {
  return pictureSteps([
    [movePicture(touch), "歩く", touch ? "左下を倒す" : "W A S D"],
    [lookPicture(touch), "見回す", touch ? "景色をなぞる" : lookControl()],
    [scenePrint("walk", photoMark()), "写真を見る", touch ? "印をタップ" : "印をクリック"],
  ], "trail-move");
}

export function buddyGuide(touch) {
  return pictureSteps([
    [scenePrint("walk", '<i class="trail-key">' + icon("whistle") + '</i>'), "相棒を呼ぶ", touch ? "相棒を選ぶ" : "Q"],
    [scenePrint("buddy", '<i class="trail-point">' + icon("point") + '</i>'), "乗る", touch ? "相棒をタップ" : "近くで E"],
    [scenePrint("field", '<i class="trail-key">' + icon("land") + '</i>'), "降りる", touch ? "降りるを押す" : "もう一度 E"],
  ], "trail-move");
}
