// 野帳の紙面の中にある「戻る」の行き先を決める。
// 見出しの「戻る」と同じく、たどってきた道を優先し、ほかの窓から開いた最初のページでは元の窓へ戻す。
const SECTION_ROUTE = { group: "team", bingo: "bingo", study: "study" };

// previous: 一つ前に開いていたページ（なければ undefined）、origin: 開いた窓へ戻れるか、
// target: ボタンに書いた野帳のページ（日記や図鑑など、ページ以外へ移るボタンは null）。
// 返り値は "origin"（開いた窓へ）、"history"（前のページへ）、"target"（書いた行き先へ進む）のどれか。
export function inPageBack({ previous, origin, target }) {
  if (!previous) return origin ? "origin" : "target";
  if (previous.bookPage || !target) return "target";
  const route = previous.notebook?.route || SECTION_ROUTE[previous.bookSec];
  return route === target ? "history" : "target";
}

// 同じ盤での設定や一手は、別のページを訪ねた履歴にしない。
// 地図や日記、班から戻ってきた道は残す。
export function bingoEntryPoint(trail) {
  let end=trail.length;
  while(end && trail[end-1].bookSec==="bingo" && !trail[end-1].bookPage) end--;
  return end;
}
