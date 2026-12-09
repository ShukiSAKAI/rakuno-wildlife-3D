# このリポジトリで作業する AI エージェントへ

- 返答と文書は日本語で書く。
- アイコンは Streamline と ICOOON MONO だけ。絵文字は使わない。
- commit・push・中継サーバーのデプロイは、内容を説明して利用者の了承を得てから行う。
- 機能追加や不具合修正を commit するときは、[CHANGELOG.md](CHANGELOG.md) の先頭にバージョン（`v0.x.y`：機能追加は中、修正は小を上げる）と変更内容を追記する。スタート画面のバージョン表示は `CHANGELOG.md` から自動で読み込む。

- アイデアの一覧（`docs/IDEAS.md`。手元だけのファイルで、GitHub には送らない）にある案を実装したら、その項目の番号の前に ★（黒い星）を付け、項目の末尾に「（★ 実装した日・バージョン）」を書き足す。☆（白い星）は「おすすめ」の印で、実装済みの印ではない。くわしい書き方は `docs/IDEAS.md` の冒頭にある。

## 場面ごとに使うスキル

Claude Code では、下の場面になったら右のスキルを呼び出してから作業する。
スキルを使えないエージェントは、「使えないとき」の欄のとおりに同じことをする。

| 場面 | スキル（Claude Code） | 使えないとき |
|---|---|---|
| 画面の見た目を作る・直す | `frontend-design:frontend-design` と `threejs-game-ui-designer`（両方を毎回使う） | 下記のリポジトリ共通スキルと [.agents/skills/threejs-game-ui-designer/SKILL.md](.agents/skills/threejs-game-ui-designer/SKILL.md) を読む |
| 3D の場面・光・材質・操作・重さを作る・直す | 内容に合う `threejs-*`（例：重いときは `threejs-performance`、3D の物を押す判定は `threejs-interaction`、光と影は `threejs-lighting`） | [.agents/skills/](.agents/skills/) の同じ名前の `SKILL.md` を読む |
| 新しい機能に入る前 | `superpowers:brainstorming` | ねらい・だれが使うか・案を2〜3個書き、利用者に選んでもらってから作る |
| 不具合を直す | `superpowers:systematic-debugging` | 再現する → 原因を1つずつ絞る → 原因を確かめてから直す。当てずっぽうで直さない |
| 直したものを確かめる | `run` | プレビュー（`node scripts/preview.mjs`、ポート 8001）を開き、スマホ縦（`?touch=1`、幅 390px ほど）と PC で画面を見る |
| commit の前 | `code-review` | 変更の差分を読み、壊れるところ・書きもれがないかを確かめる |
| コードが大きくなり、整理したいとき | `simplify` | 動きを変えずに、重なったコードをまとめる |
| 中継サーバー（`server/`）を変えたとき | `security-review` | 受け取る知らせの形と大きさ（1024 バイトまで）を確かめ、変な値で壊れないかを見る |

画面や操作を作る・直すときは、どのAIエージェントもリポジトリ共通の [frontend-design スキル](docs/skills/frontend-design/SKILL.md) を適用する。着手前に読み、設計から画面確認まで手順に従う。Claude Code では、利用できる場合にプラグインの同名スキルも呼び出す。

会話や案内の窓は、下からせり上がる窓（[sheet.js](sheet.js) と style.css の `.sheet`）にそろえる。出るときは下から 20px ＋フェードで 0.25 秒、少しだけ弾む。閉じるときは 0.15 秒。窓の高さは中身に合わせる（スマホは横幅いっぱいで最大 88%、PC は幅を決めて上のほうに浮かせる）。まわりは暗くして、3D の画面をほとんど見せない。窓の中で項目を選ばせるときは、細長い丸のボタンではなく、野帳の目次と同じ「行」（アイコン・名前・右に一言）で並べる。動かすのは transform と opacity だけで、動きを減らす設定のときは動かさない。新しく作る窓もこの形にする。

あわせて、画面の作業では毎回 [threejs-game-ui-designer スキル](.agents/skills/threejs-game-ui-designer/SKILL.md) も使う。対象は、ゲームの上に重なる表示（HUD）、メニュー、野帳・掲示板などの重ね画面、設定、タッチ操作のボタン、文字の収まり、スマホの画面の端（安全領域）、3D の世界と画面の見た目のつながりである。小さな直しでも省かない。frontend-design と食い違うときは、このリポジトリの決まり（色を増やさない、アイコンは2つのサイトだけ、利用者が操作したときだけ動かす）を優先する。

## 学びの面を作るとき

このゲームは、キャンパスの生き物を知る学びにつながるように作っている。次の場面では、教育向けのスキルを使う（使えないエージェントは、各項目の考え方で作る）。

| 場面 | スキル（Claude Code） | 考え方 |
|---|---|---|
| NPC のクエストやせりふ | `education-agent-skills:place-based-inquiry-anchor` | キャンパスのその場所でしか考えられない問いにする |
| 生き物クイズ | `education-agent-skills:retrieval-practice-generator` | 見たものを思い出して答える形にする |
| おすすめ散歩のコース | `education-agent-skills:outdoor-learning-sequence-designer` | 歩く順に、見る → 気づく → 記録する流れを作る |

足りないスキルを探すときは `find-skills` を使う。

three.js のスキル（`threejs-*`）は `.agents/skills/` にあり、入れたものの一覧は `skills-lock.json` にある。新しい端末では、リポジトリのフォルダーで `npx skills install` を1回実行すると、Claude Code からも使えるようになる。
