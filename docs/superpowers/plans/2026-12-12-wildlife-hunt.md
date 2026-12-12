# 生き物争奪戦の実装計画

ハヤトさんの受付を実際の観察場所で競う2分間のゲームに置き換える。[設計書](../specs/2026-12-12-wildlife-hunt-design.md)の仕様を、分担して実装する。既存の対戦用の部屋、移動と野帳の成長を使う。1通1024バイト、2〜6人、練習では1対1。公開は別途確認する。

## 1　札と得点

- [x] `scripts/hunt-match.test.mjs` で同じ乱数の種からの配置再現、除外地点、札の間隔、お題の分散、重複と補充を検査する。
- [x] `scripts/build-hunt-layout.mjs` で公開記録の番号、実座標、高さ、分類と加点を `hunt-layout.js` にまとめる。観察番号でその日の写真と結び、制限された写真は使わない。
- [x] `hunt-match.js` は中継と練習で共用する。次の流れで得点を確定する。取れない札には null を返す。

```js
const field = makeHunt(seed), score = newHuntScore();
const slot = field.cards.find(c => c.active).slot;
const gain = takeHunt(field, score, slot);
assert.equal(takeHunt(field, score, slot), null);
```

## 2　部屋

- [x] `server/tag-rooms.test.mjs` で混入、位置の誤り、同時取得、時間切れを再現する。
- [x] `server/src/tag-rooms.js` と `tag-session.js` で `rule === "hunt"` を分離する。同じ合言葉でも鬼ごっこと混ぜない。サーバーで取得を確定し全員に届ける。

```js
assert.equal(players.filter(p => p.score.n === 1).length, 1);
```

## 3　受付と試合後の選択

- [x] `tag-ui.js` と `tag.css` で受付、待機、3枠、順位、登録を実装する。`tag-fieldnotes.js` の写真と記録に分類を加え、未登録の1種を確認してから確定する。
- [x] 戻る操作や連打でも登録上限を保つ。スマホ幅390pxとPCで文字の切れと押せる範囲を確かめる。

## 4　散歩との接続と試遊

- [x] `main.js` と `quests.js` から旧受付を外し、`tag.open("hunt")` に接続する。地図や案内、読み込み指定も直す。古い野帳のデータは維持する。
- [x] `tag.js`、`tag-world.js` と練習用の移動処理で全域の案内、早い者勝ちと成長を確かめる。試合を中断しても元の位置に戻す。
- [x] `node --test scripts/*.test.mjs server/tag-rooms.test.mjs` と中継の手元の試合で得点と終了判定を比較する。受付から登録、再戦まで両画面で操作し、変更履歴に記す。
