// 同時に受けられるクエストの数の上限を守る（quests.js から使う）。
// root は1つの季節の進み具合 { npcId: { active, found, at, ... } }。崩れた値は数えない

const entries = (root) => Object.values(root || {}).filter((v) => v && typeof v === "object" && v.active);

// 受けているクエストの数（会える人かどうかに関係なく、保存データから直接数える）
export const activeTotal = (root) => entries(root).length;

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
