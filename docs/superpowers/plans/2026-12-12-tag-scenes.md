# 試合の演出とワシの実装計画

> 実装担当は subagent-driven-development に従い、担当のファイルを分けて並行作業する。下のチェック欄で結果を確認する。

目標　初めての人も操作と勝敗が分かり、広い会場をワシで飛び回れるようにする。

構成　時間とタッチの条件は練習と中継で共有する。端末で試合の時計に合わせて演出を切り替える。

使用技術　JavaScript、三次元描画、双方向通信、自動テスト。

設計　[生き物を探す試合の始まりと終わり、広い会場の移動](../specs/2026-12-12-tag-scenes-design.md)

## 試合と中継

- [x] tag-match.js の `matchTimes(rule,areaId,duration)` で公開の既定値と60〜900秒の指定を扱う。tag-round.js と server/src/tag-rooms.js で直前の相手へのタッチを6秒と8mの両方で判定する。
- [x] tag-session.js と中継で時間、飛行と降下を照合する。server/tag-rooms.test.mjs で上限、不正な入力、同じ場所での再タッチと離れてからのタッチを調べる。

## ワシの移動

- [x] tag-motion.js と tag-practice.js で進行方向へ毎秒56m、最大8秒の飛行と18秒の休みを実装する。tag-world.js で選んだワシと乗る人を描く。
- [x] tag-input.js の `flightTap` は1回の押下で1回だけ返す。main.js で姿勢と視点を調整し、練習でも建物と会場の境界を越えないか検査する。

## 画面

- [x] tag-ui.js、tag.css、tag.js に操作案内、会場別の時間とワシの選択を追加する。出発前の3秒と試合終了に中央の合図を出す。途中退出で合図を消す。
- [x] 成績表に自分の順位、得点の理由、出会った生き物の写真を先に載せる。16人分の順位、写真から戻る操作、野帳への登録を確かめる。
- [x] index.html と CHANGELOG.md を更新する。`node --test scripts/*.test.mjs server/tag-rooms.test.mjs` と手元の通信試験を実行する。幅390pxの縦画面とパソコンで両ゲームを試遊する。
