# シオリさんに聞く　実装計画

> 下書きの本文は計画やテストに含めない。共有の許可を得たAIの下書きも、本編の解説とは分けて保管する。

散歩の写真やクエストから、自分で選んだ話題をシオリさんに聞けるようにする。

話題を選ぶ処理と画面の表示を分ける。元の窓は作り直さずに保ち、共通の会話画面と既存の写真拡大を順に開く。公開用の原稿は確認済みのものに限る。

既存の画面と同じ仕組みを使い、自動テストとブラウザで動作を確かめる。

## 1　原稿と公開範囲

- [x] `scripts/shiori-guide.test.mjs` で空の原稿、未確認、クエスト、比較、記録の欠落を検証する。最初は `node --test scripts/shiori-guide.test.mjs` で未実装を確認する。
- [x] `shiori-guide.js` で話題の順番と公開条件を決める。写真は観察記録の番号で照合する。クエストでは地名を伏せた原稿だけを使う。
- [x] `data/shiori-guide.json` を空の配列から始める。`preview-shiori.cmd` から `scripts/preview.mjs` を専用モードで起動したときだけ、このPCで原稿を読めるようにする。通常起動と公開版に混ざらないことを確かめる。

```js
assert.deepEqual(createGuideIndex([], []).topics(sample, true), []);
```

## 2　写真と会話

- [x] `photo-zoom.js` の拡大処理を共用する。シオリさんの顔は今のモデルを一度描画し、小さな画像として使う。
- [x] `shiori-guide-ui.js` と `shiori-guide.css` で写真、話題、吹き出し、撮影者、出典を並べる。`index.html` の読み込みと `i18n.js` の見出しを更新する。
- [x] 散歩の写真、クエストの依頼と一覧、シオリさんと振り返る写真に入口を置く。元の窓を保ち、Escで一つずつ戻す。
- [x] 寄稿が届く前から、学内で記録のある月と同じ種の写真を表示する。クエストから開いたときは場所と時期を伏せる。

```js
await page.keyboard.press("Escape");
assert.equal(await page.locator("#photo-zoom").isVisible(), false);
assert.equal(await page.locator("#shiori-guide").isVisible(), true);
```

## 3　動作確認

- [x] 幅320px、390px、PCで写真の拡大と戻り先、画面の端、話題の切り替え、動きを減らす設定を確かめる。クエストの進み具合とスクロール位置を前後で比べる。
- [x] `node --test scripts/*.test.mjs` と `git diff --check` を実行する。本編のデータに下書きが混ざっていないことを確かめる。
