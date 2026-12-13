// 中継と練習で確定した順位を使う。勝敗がつかなかった試合は得点だけを振り返る。
export function describeFinish(rows, rule, reason) {
  const me = rows.find(r => r.me);
  if (reason === "alone" || reason === "disband" || rows.length === 1) {
    return { me, stopped:true, heading:"勝敗なし", verdict:"参加者の退出で終了しました。途中までの成績です。" };
  }
  const winners = rows.filter(r => r.winner);
  const first = winners[0];
  const by = rule === "hunt" ? "完成した組数" : "札の枚数";
  const heading = me.winner ? (winners.length > 1 ? "1位　同時優勝！" : "1位　優勝！") : "あなたは" + me.rank + "位";
  let verdict;
  if (me.winner && winners.length > 1) {
    verdict = winners.length + "人とも同点で、" + by + "も同じでした。";
  } else if (me.winner) {
    const gap = me.points - rows[1].points;
    verdict = gap ? "2位の" + rows[1].name + "と" + gap + "点差でした。" : "2位と同点。" + by + "で上回りました。";
  } else {
    const leader = winners.length === 1 ? first.name + "が優勝" : winners.length + "人が同時優勝";
    const gap = first.points - me.points;
    verdict = leader + "。" + (gap ? "1位との差は" + gap + "点でした。" : "同点で、" + by + "が決め手でした。");
  }
  return { me, stopped:false, heading, verdict };
}

// 途中の札の入れ替えも含むため、枚数からは計算しない。
export function huntPoints(row, setBonus) {
  const sets = row.sets * setBonus;
  return { cards:row.points - sets - (row.prizePoints || 0), sets };
}
