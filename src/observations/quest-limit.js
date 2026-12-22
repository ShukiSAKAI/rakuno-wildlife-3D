// 同時に受けられるクエストの数の上限を守る（quests.js から使う）。
// root は1つの季節の進み具合 { npcId: { active, found, at, ... } }。崩れた値は数えない

const entries = (root) => Object.values(root || {}).filter((v) => v && typeof v === "object" && v.active);

// 受けているクエストの数（会える人かどうかに関係なく、保存データから直接数える）
export const activeTotal = (root) => entries(root).length;

// 散歩中は入口から、依頼のメニュー内では隣の項目から案内する。
export function firstQuestHint(walk, inMenu = false) {
  if (!walk || walk.reported || walk.freeStart) return "";
  if (walk.event) return "体験会ではシオリさんと写真を一枚探して、遊びを選ぼう";
  if (inMenu) return walk.seen ? "「シオリさん」に最初の写真を報告しよう"
    : "「シオリさん」と一緒に探して、最初の写真を報告しよう";
  return walk.seen ? "メニューの「依頼」から「シオリさん」に最初の写真を報告しよう"
    : "メニューの「依頼」から「シオリさん」を選んで、最初の写真を探そう";
}

// 設定のボタンと、止めているクエストの案内で同じ名前を使う。
export const QUEST_EXCLUSIONS = [
  ["Insecta","昆虫","bug"], ["Arachnida","クモ","spider"], ["Reptilia","ヘビ・トカゲ","snake"],
  ["Amphibia","カエル","frog"], ["Mollusca","カタツムリ・ナメクジ","snail"], ["Fungi","きのこ","mushroom"],
];

// すべての候補が同じ設定で隠れているときだけ、外す項目を案内する。
export function excludedQuestLabel(records, avoid) {
  if (!records?.length || !avoid.size) return "";
  return QUEST_EXCLUSIONS.find(([key])=>avoid.has(key) &&
    records.every(o=>o.group===key || o.iconic===key))?.[1] || "";
}

// 上限を超えていたら、見つけ済み → 新しく受けた順に max 件だけ残し、残りは止めておく（paused。条件が合えばまた続けられる）。
// 止めたクエストの名前を返す
export function limitActive(root, max) {
  const list = entries(root);
  if (list.length <= max) return [];
  list.sort((a, b) => Number(!!b.found) - Number(!!a.found) || (b.at || 0) - (a.at || 0));
  return list.slice(max).map((v) => {
    const name = v.active;
    v.paused = name; v.active = null; v.found = false;
    return name;
  });
}
