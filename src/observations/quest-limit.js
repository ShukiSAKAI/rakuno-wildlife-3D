// 同時に受けられるクエストの数の上限を守る（quests.js から使う）。
// root は1つの季節の進み具合 { npcId: { active, found, at, ... } }。崩れた値は数えない

const titled = name => typeof name === "string" && name.trim() !== "";
const entries = root => Object.values(root || {}).filter(s => titled(s?.active));
const searching = (s,name) => titled(name) && !s.found && s.story !== name;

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

// 物語と報告待ちは通常の探索枠を使わない。集計対象には旧版の依頼主も含める。
export const ordinaryTotal = root => entries(root).filter(s => searching(s,s.active)).length;
export const isManualPause = s => titled(s?.paused) && s.manualPause === s.paused;

export function reservedNames(root) {
  const names = new Set();
  for (const s of Object.values(root || {})) {
    if (titled(s?.active)) names.add(s.active);
    if (titled(s?.paused)) names.add(s.paused);
  }
  return names;
}

// 手紙の受付番号、発見、回答、写真と二地点の進み具合は元の行に残す。
export function pauseQuest(s, manual = false) {
  if (!titled(s?.active) || s.paused || (manual && s.story === s.active)) return false;
  s.paused = s.active;
  s.active = null;
  if (manual) s.manualPause = s.paused;
  else delete s.manualPause;
  return true;
}

// 以前の自動休止には manualPause がない。手動の中断だけは本人の操作を待つ。
export function resumeBlock(root, s, max, { eligible, manual = false } = {}) {
  if (!eligible || !Number.isSafeInteger(max) || max < 0 || !titled(s?.paused) ||
      s.active || !Object.values(root || {}).includes(s)) return "missing";
  if (isManualPause(s) && !manual) return "manual";
  if (entries(root).some(other => other.active === s.paused)) return "same";
  if (searching(s,s.paused) && ordinaryTotal(root) >= max) return "full";
  return "";
}

export function resumeQuest(root, s, max, options) {
  if (resumeBlock(root,s,max,options)) return false;
  s.active = s.paused;
  delete s.paused;
  delete s.manualPause;
  return true;
}

// 上限を超えた旧データは新しい通常依頼を優先する。発見済みの依頼には触れない。
// すでに二つの名前がある壊れた行は、休止先を上書きしない。
export function limitActive(root, max) {
  if (!Number.isSafeInteger(max) || max < 0) return [];
  const list = entries(root).filter(s => searching(s,s.active));
  if (list.length <= max) return [];
  list.sort((a,b) => Number(!!b.paused)-Number(!!a.paused) || (b.at||0)-(a.at||0));
  return list.slice(max).filter(s => pauseQuest(s)).map(s => s.paused);
}

// 同じ和名の写真が何枚あっても、表示してよい記録だけを候補に数える。
export const shioriFilter = (avoid,hidden) => o => !!o && !avoid.has(o.group) &&
  !avoid.has(o.iconic) && !hidden.has(o.name);

export function dailyRequest(records,book,seasonal,allowed,order) {
  let best=null, size=0;
  for(const [name,rows] of records) {
    if(book[name])continue;
    const list=rows.filter(allowed);
    if(!list.length)continue;
    if(name===seasonal)return {name,rec:list[0],event:true};
    if(list.length>size || list.length===size && order(name)<order(best.name)) {
      best={name,rec:list[0],event:false};
      size=list.length;
    }
  }
  return best;
}
