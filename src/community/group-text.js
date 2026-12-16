// 班で交わす短い手紙。本文を保存したり、公開の吹き出し用の文に変えたりしない。
export const GROUP_TEXT_MAX = 160;
export const CHAT_BURST = 4;
export const CHAT_INTERVAL = 1500;

// 空白や改行の貼り付けを整える。同じ数え方を入力欄と中継で使う。
export function groupText(value) {
  if (typeof value !== "string" || /[\ud800-\udfff]/u.test(value)) return "";
  const clean = value.replace(/[\t\n\r\u2028\u2029]+/gu, " ")
    .replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u206f\ufeff]/gu, "")
    .trim();
  return /[^\p{White_Space}\p{Cf}\p{M}]/u.test(clean) ? clean : "";
}

// 班の番号だけでなく、送信ボタンを押した時点の顔ぶれも一致させる。
export const groupAudience = ids => [...ids].sort().join(",");

// 短い受け答えは連続で送れる。残りの回復待ちは最大1.5秒。
export const chatWait = (after, now) => Math.max(0, after - (CHAT_BURST - 1) * CHAT_INTERVAL - now);
