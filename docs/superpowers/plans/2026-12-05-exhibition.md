# 68「わたしの小さな企画展」作る手順

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 酪農学園本館の白樺並木側に掲示板を置き、遊ぶ人が野帳の1〜3種をポスターにして全員に見せ、決まった言葉の反応を受け取れるようにする。

**Architecture:** 中継サーバー（Durable Object の SQLite）に展示・反応・報告の表を作り、HTTP の `GET /exhibits`・`POST /exhibits` で読み書きする。言葉は番号で送り、クライアントの新しいファイル `exhibition.js` に言葉の一覧・窓・作る画面をまとめる。掲示板の3Dの板は `campus-spots.js` に1つ足し、開くと `exhibition.js` の窓を出す。写真は `sw-photos.js`（観察写真だけを扱うサービスワーカー）でためる。

**Tech Stack:** 素の ES モジュール、three.js、Cloudflare Workers（Durable Object SQLite）、Service Worker と Cache Storage。

**Spec:** [docs/superpowers/specs/2026-12-05-exhibition-design.md](../specs/2026-12-05-exhibition-design.md)

## Global Constraints

- 展示は一人1件、1〜3種。タイトルとコメントは番号（開発者だけ自由な文：タイトル30字・コメント40字まで）。
- 反応8つ、1つの展示に1ブラウザー1つ（押し直しは上書き）。自分の展示には反応・報告できない。
- 報告は1展示に1ブラウザー1回。3件以上で `ok` でない展示は一般向けの一覧から外す。
- 期限60日（`dev` と `pick` は除く）。
- 開発者は `devMode` の合言葉をサーバーに送り、サーバーは `DEV_HASH`（devmode.js と同じ値）と比べる。
- 窓の見た目はポスター（設計の「画面」）。開発者のポスターは紫の紙と紫のテープ、「開発者」の札。
- 置き場所は酪農学園本館の白樺並木側の入口あたり、板の面は道路と平行。
- アイコンは Streamline と ICOOON MONO だけ。絵文字なし。
- 開発者モードで、作成・反応・報告・おすすめ・反応の知らせを1人で試せること。
- commit・push・デプロイは了承を得てから。

## Review Focus

- 合い鍵を消した・別の端末：自分の展示を直せないことを画面で伝え、新しく作ると古い展示はそのまま残る（一人1件は合い鍵ごと）。
- サーバーにつながらない：前に読みこんだ一覧と写真を出し、「前に読みこんだ展示です」と出す。作る・反応は「つながらないので、あとで試してね」。
- 野帳の種が少ない（0種）：作るボタンを押すと「野帳に生き物が入ると、企画展を作れます」。
- 送られた値が範囲外・長すぎ：サーバーで捨てる（番号の範囲、種の名前64字、表示名16字、1リクエスト 4KB まで）。
- 報告で隠れた自分の展示：本人には「確認中」と出して見せ続ける。

---

### Task 1: 中継サーバーに展示の表と HTTP の読み書きを足す

**Files:** Modify `server/src/index.js`

**Interfaces:**
- Produces: `GET /exhibits?k=<合い鍵のハッシュではなく合い鍵>&dev=<合言葉>` → `{ list: [展示], mine: 自分の展示 id か null, my: { 展示 id: 押した反応の番号 } }`。一般向けは報告3件以上で `ok` でない展示を除く。開発者には全件と `rep`（報告の数）を返す。
- Produces: `POST /exhibits`（JSON 4KB まで）`{ k, dev?, op: "put" | "del" | "react" | "report" | "pick" | "ok", ... }` → `{ ok: true }` か `{ error }`。
- 展示の形は設計どおり。`look: { a: -8..8, p: 0..5, f: 0..4, l: 0..2 }`。
- CORS は `ALLOWED_ORIGINS` の Origin にだけ許す。書きこみは1つの合い鍵につき1分に10回まで。

- [ ] Step 1: 表 `exhibits`・`exhibit_reactions`・`exhibit_reports` を作り、上の2つの入口を足す。
- [ ] Step 2: `node --check server/src/index.js`。`wrangler dev` を起動し、node の台本で put → GET → react → report×3（3つの合い鍵）→ 一般の GET で消える → 開発者の ok で戻る、を確かめる。

### Task 2: 企画展の窓・作る画面・反応（exhibition.js）と掲示板の置き場所

**Files:** Create `exhibition.js`、`sw-photos.js`。Modify `campus-spots.js`、`main.js`、`index.html`（import map）、`style.css`（末尾）。

**Interfaces:**
- Consumes: Task 1 の入口。`createExhibition({ relayHttp, obs, book: () => 野帳, speciesName, photoAttrs, showDetail, myName, dev, showToast, panelOpened, panelClosed })` → `{ open(), close(), get isOpen, checkNews() }`。
- `campus-spots.js` は掲示板 `board-exhibit` を酪農学園本館の白樺並木側に置き、板の向きを道路と平行にする。開いたら `ctx.openExhibition()`。

- [ ] Step 1: 言葉の一覧（設計の「言葉の一覧」と「画面」の候補をそのまま）、窓（コルクとポスター）、作る画面（見本つき）、反応・報告・差し替え・取り下げ、開発者の機能（自由な文・おすすめ・取り下げ・報告の確認）を作る。
- [ ] Step 2: 読みこんだ一覧を localStorage に残し、つながらないときに出す。`sw-photos.js` を登録し、観察写真だけを Cache Storage に200枚までためる。
- [ ] Step 3: 遊び始めたときに `checkNews()` で反応が増えていれば知らせる。
- [ ] Step 4: `node --check` と版の番号。スマホ縦（390px）と PC でポスターの見た目、作る、反応、報告で隠れる、開発者の印を確かめる。

### Task 3: 仕上げ

- [ ] code-review と security-review をかけ、指摘を直す。確認用のサーバーとファイルを片付ける。
- [ ] 利用者の了承を得て commit・push・中継サーバーのデプロイ。
