# 生き物争奪戦で観察写真を見せる

[生き物争奪戦の設計](../specs/2026-12-12-wildlife-hunt-design.md)に沿い、札の観察番号から実際の写真、名前、観察月と場所をたどる。試合の時間、得点、対戦相手との通信は変えない。

## 1　公開範囲と読み込み

- [x] `scripts/hunt-photos.test.mjs` で、伏せた記録の除外、同一写真の再利用、読み込み失敗、試合後の解放を確かめる。
- [x] `tag-review.js` と `hunt-photos.js` で写真の利用条件をそろえる。近くの札の小さな写真だけを読み、`tag-world.js` で元の札を写真札に切り替える。

```js
assert.equal(canShowPhoto({masked:true,record}), false);
assert.equal(canShowPhoto({record:{...record,photoRestricted:true}}), false);
```

## 2　試合中と試合後

- [x] `race.js` で名前と今回の得点だけを通知に残す。`tag.js` の獲得判定を使い、相手が取った札には表示しない。`tag.css` で画面の端に収める。
- [x] `main.js` の周辺の建物名と `quests.js` の「見に行くリスト」を `tag-fieldnotes.js` に渡す。結果の写真を選んで同じ記録に戻れるようにする。図鑑の登録回数とリストの保存は分ける。
- [x] `index.html` の読み込み指定と `CHANGELOG.md` を更新する。

## 3　試遊

- [x] `node --test scripts/*.test.mjs server/tag-rooms.test.mjs` を通す。手元のプレビューでスマホ縦、横、PCを比較する。拾った写真を選んで観察日と場所を確かめ、1種登録、再戦、鬼ごっこへの切り替えも試す。

2026年12月12日、156件のテストがすべて通った。ブラウザで幅320、375、390pxの縦画面、844pxの横画面、1280pxのPC画面を確認した。写真の読み込みを止めても、スズメの札を拾って2点を獲得できた。再戦で通信を戻すと、次の試合の写真が表示された。
