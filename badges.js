// バッジの段階の数え方（画面と関係のない計算だけ。ブラウザでも node でも読める）
// 段階: ブロンズ → シルバー → ゴールド → プラチナ 1・2・3 → ダイヤ 1・2・3 → マスター 1〜（上限なし）
// プラチナ 3・ダイヤ 3 は今までのプラチナ・ダイヤと同じ数。1・2 は前の段階との間を3等分（切り上げ）。
// マスターはダイヤ 3 のあと、大学の記録の 5%（少なくとも1種）ごとに1つ上がる。

export const TIER_NAMES = ["ブロンズ", "シルバー", "ゴールド", "プラチナ", "ダイヤ", "マスター"];
const LABELS = ["ブロンズ", "シルバー", "ゴールド", "プラチナ 1", "プラチナ 2", "プラチナ 3", "ダイヤ 1", "ダイヤ 2", "ダイヤ 3"];

const thirds = (a, b) => [a + Math.ceil((b - a) / 3), a + Math.ceil(((b - a) * 2) / 3), b];

// base: 今までの5段階の数（ブロンズ, シルバー, ゴールド, プラチナ, ダイヤ）。返す配列には段階の名前（labels）も付ける
export function stepsFor(base, total) {
  const out = [];
  out.labels = [];
  if (!(total > 0)) return out;
  const [b, s, g, p, d] = base;
  const raw = [b, s, g, ...thirds(g, p), ...thirds(p, d)];
  let cut = false;
  raw.forEach((n, i) => {
    if (cut) return;
    let v = n, label = LABELS[i];
    if (n >= total) { v = total; cut = true; } // 大学の記録より多い段階は「全部見つける」に置き換えて、そこで終わり
    if (out.length && out.at(-1) >= v) { out.labels[out.labels.length - 1] = label; return; } // 同じ数はとばす（上の段階の名前を残す）
    out.push(v); out.labels.push(label);
  });
  return out;
}

export const masterStep = (total) => Math.max(1, Math.ceil(total * 0.05));

// count: 見つけた数、best: 前に届いた最高の段階（下げないため）
export function levelOf(count, steps, total, best = 0) {
  const base = steps.length;
  let level = steps.filter((n) => count >= n).length, next, prev;
  if (base && level === base) {
    const last = steps.at(-1), m = masterStep(total);
    const n = Math.max(0, Math.floor((count - last) / m));
    level = base + n;
    prev = last + n * m;
    next = count >= total || last >= total ? null : Math.min(total, last + (n + 1) * m);
  } else {
    next = steps[level] ?? null;
    prev = level ? steps[level - 1] : 0;
  }
  return { level: Math.max(level, best), next, prev, base };
}

export function tierLabel(level, steps) {
  if (!level) return "まだ";
  const base = steps.length;
  return level <= base ? steps.labels?.[level - 1] ?? LABELS[level - 1] : `マスター ${level - base}`;
}

const CLASS = { "ブロンズ": "bronze", "シルバー": "silver", "ゴールド": "gold", "プラチナ": "platinum", "ダイヤ": "diamond", "マスター": "master" };
export const tierClass = (level, steps) => level ? CLASS[tierLabel(level, steps).split(" ")[0]] : "none";

