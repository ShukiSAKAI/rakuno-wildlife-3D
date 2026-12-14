# キャンパスの会話を本編に取り入れる手順

[会話の設計書](../specs/2026-12-14-npc-conversation-design.md)に沿って、初めて会った人には何を探しているのかを聞き、再会したら前の話の続きから始める。散歩中に声をかけたときだけカメラを切り替える。

## 会話と散歩をつなぐ

- [x] `scripts/npc-conversation.test.mjs` で、初対面や再会の判定、受付の行き先、写真の選び方を確かめる。
- [x] `src/observations/npc-dialogue.js` に、相手と依頼の進み具合に応じたせりふや返事を書く。
- [x] `src/observations/quests.js` で、近くの人に声をかけたときだけ会話を始める。依頼の選定と報告の記録には今の処理を使う。
- [x] `src/characters/conversation-view.js` と `main.js` で散歩の景色を背景に人物を映す。閉じたら元の視点に戻す。
- [x] `src/observations/npc-conversation.js`、`styles/npc-conversation.css`、`index.html` に、頭上の吹き出しと写真、返事の欄を加える。

## 本編で確かめる

- [x] スマホの縦画面とパソコンで、断って再訪し、依頼を受けてヒントを見てから報告する。写真を拡大して戻り、報告の回数を確かめる。
- [x] 犬と飼い主、案内と対戦の受付、初回の散歩、遠くからの報告を確認する。画面が狭いときや写真を読み込めないときも、返事と終了を試す。
- [x] 自動テストを実行し、差分を読み直す。
