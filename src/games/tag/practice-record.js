import {readProgress,writeProgress} from "../../progress/write.js";
// この端末だけで練習の続きと記録を残す。チケット・部屋・名前は保存しない。
import {getArea} from "./tag-areas.js";
const key = rule => "walkPractice1." + (rule === "hunt" ? "hunt" : "tag");

export function readPractice(mode) {
  try {
    const data = JSON.parse(readProgress(key(mode)));
    const hunt = mode === "hunt";
    if (!data || !(hunt ? ["hunt"] : ["grow", "normal"]).includes(data.rule)) return;
    const area = getArea(data.areaId, data.rule, hunt ? 7 : 9);
    const ok = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
    if (!area || !ok(data.fill, 2, area.limit) || !ok(data.count, 0, hunt ? 0 : data.fill-1)
      || !ok(data.level, 0, hunt ? 2 : 4) || !ok(data.duration, hunt ? 60 : 300, 900)) return;
    return {rule:data.rule,areaId:area.id,fill:data.fill,count:data.count,level:data.level,
      bird:data.bird === 2 ? 2 : 1,want:!hunt && data.want === true,duration:data.duration};
  } catch { /* 保存を使えないときは初期値で遊べる */ }
}
export function savePractice({areaId,rule,fill,count,level,duration,bird,want}) {
  writeProgress({[key(rule)]:JSON.stringify({areaId,rule,fill,count,level,duration,bird,want})});
}
export function practiceBest(area, rule, duration, points) {
  // 同じ会場・ルール・制限時間だけを比較。保管数にも上限を設ける。
  const id = [area,rule,duration].join("/");
  try {
    const store = "walkPracticeBest1";
    const list = JSON.parse(readProgress(store) || "[]");
    const best = list.find(row=>row[0]===id)?.[1];
    const score = Number.isSafeInteger(best) && best >= 0 ? best : null;
    if (Number.isSafeInteger(points) && points >= 0 && (score == null || points > score)) {
      writeProgress({[store]:JSON.stringify([[id,points],...list.filter(row=>row[0]!==id).slice(0,79)])});
    }
    return score;
  } catch { return null; }
}
