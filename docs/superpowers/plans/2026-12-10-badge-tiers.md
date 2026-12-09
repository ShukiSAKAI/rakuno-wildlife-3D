# バッジの見直し（段階1） Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** バッジを「ブロンズ → シルバー → ゴールド → プラチナ 1・2・3 → ダイヤ 1・2・3 → マスター 1〜（上限なし）」にし、「調査員」を「生き物屋」に改名し、「足もと探検家」を足す。

**Architecture:** 段階の数え方を、画面と関係のない小さなファイル `badges.js` に移し、node の試し（`node --test`）で確かめる。`quests.js` はこのファイルを使って表示と保存をする。届いた最高の段階を端末に保存し、下げない。

**Tech Stack:** ブラウザの ES モジュール（ビルドなし）、node 標準の `node:test`。

**Spec:** `docs/superpowers/specs/2026-12-09-shiori-guide-design.md` の「1. バッジの見直し」

## Global Constraints

- 色を増やさない。プラチナ 1〜3 は今の `t-platinum`、ダイヤ 1〜3 とマスターは今の `t-diamond` の色を使う。
- アイコンは Streamline と ICOOON MONO だけ（今ある `icon()` の名前から選ぶ）。絵文字なし。
- 動きは利用者の操作に応えるときだけ。
- 開発者モードで、すべての段階の見た目と数を見られる手段を作る。
- 機能追加なので CHANGELOG は中の番号を上げる（v0.31.0）。commit 前に `node scripts/bump-version.mjs`。commit と push は利用者の了承を得てから。

## Review Focus

1. 今まで着られた衣装が、段階の番号の付け替えで着られなくならない（今の Lv.4＝新しいプラチナ 3、Lv.5＝ダイヤ 3）。→ Task 2 の試し `legacy level maps`。
2. 記録が増えて段階の数が変わっても、一度届いた段階が下がって見えない。→ Task 1 `levelOf keeps best`。
3. 記録の少ないなかま（哺乳類6種）で、同じ数の段階が2つ並ばない。→ Task 1 `small group dedupes`。
4. マスターに上限がなくても、ランク（見習い〜キャンパス博士）がこわれない（ダイヤ 3 までで数える）。→ Task 2 の手順4。
5. 大学の記録が0種のなかま（足もと探検家の片方など）でも、0で割らない。→ Task 1 `zero total`。

---

### Task 1: 段階の数え方（badges.js）

**Files:**
- Create: `badges.js`
- Test: `scripts/badges.test.mjs`

**Interfaces:**
- Produces:
  - `TIER_NAMES`：`["ブロンズ","シルバー","ゴールド","プラチナ","ダイヤ","マスター"]`
  - `stepsFor(base: number[5], total: number) → number[]`：ダイヤ 3 までの閾値（最大9個、昇順、重なりなし）。base は今の `steps`（ブロンズ, シルバー, ゴールド, プラチナ, ダイヤ）。プラチナ 1・2 は `ゴールド→プラチナ` の間、ダイヤ 1・2 は `プラチナ→ダイヤ` の間を3等分して切り上げ。`total` 以上の閾値は外し、外したものがあれば最後に `total` を足す（今の `stepsOf` と同じ）。前と同じ数はとばす。
  - `masterStep(total) → number`：`Math.max(1, Math.ceil(total * 0.05))`
  - `levelOf(count, steps, total, best = 0) → { level, next, prev, base }`：base＝`steps.length`。count が最後の閾値以上なら、マスター n＝`Math.floor((count - steps.at(-1)) / masterStep(total))`、level＝base＋n。ただし `count >= total` のときはそれ以上の次はない（next＝null）。`level = Math.max(計算した段階, best)`。
  - `tierLabel(level, steps) → string`：`steps` の閾値の並び（どれがブロンズ〜ダイヤ 3 か）から「ブロンズ」「プラチナ 2」「マスター 3」などを返す。0 は「まだ」。
  - `tierClass(level, steps) → "bronze"|"silver"|"gold"|"platinum"|"diamond"|"master"|"none"`
  - `legacyLevel(old: 1..5) → number`：今の段階の番号を新しい番号に置き換える（base が5個そろっている場合：1→1, 2→2, 3→3, 4→6, 5→9）。衣装の解放で使う。

- [ ] **Step 1: 試しを書く**（`scripts/badges.test.mjs`、`node:test` と `node:assert/strict`）
  - `stepsFor all`：`stepsFor([1,10,30,80,150], 760)` が `[1,10,30,47,64,80,104,127,150]`（3等分の切り上げ。ゴールド30→プラチナ80 は 30+ceil(50/3)=47, 30+ceil(100/3)=64）。
  - `stepsFor bird`：`stepsFor([2,5,12,25,45], 68)` が `[2,5,12,17,21,25,32,39,45]`
  - `small group dedupes`：`stepsFor([1,2,4,6,8], 6)` に同じ数が2つ入らず、最後が 6。
  - `zero total`：`stepsFor([1,2,4,6,8], 0)` が `[]`、`levelOf(0, [], 0)` が level 0・next null。
  - `master`：生き物屋の閾値で `levelOf(150+38*2, s, 760).level === 11`、`tierLabel(11, s) === "マスター 2"`、`masterStep(760) === 38`。
  - `levelOf keeps best`：`levelOf(5, s, 760, 4).level === 4`。
  - `labels`：`tierLabel(4, s) === "プラチナ 1"`、`tierLabel(9, s) === "ダイヤ 3"`、`tierLabel(0, s) === "まだ"`。
  - `legacy level maps`：`[1,2,3,4,5].map(legacyLevel)` が `[1,2,3,6,9]`。
- [ ] **Step 2: 試しが失敗するのを見る**　Run: `node --test scripts/badges.test.mjs`　Expected: FAIL（badges.js がない）
- [ ] **Step 3: `badges.js` を書く**（上の Interfaces のとおり。ブラウザでも node でも読める、import のない ES モジュール）
- [ ] **Step 4: 試しが通るのを見る**　Run: `node --test scripts/badges.test.mjs`　Expected: すべて pass

### Task 2: quests.js と衣装の解放を新しい段階につなぐ

**Files:**
- Modify: `quests.js`（`TIERS`・`TRACKS`・`stepsOf`・`badgeLevels`・`rankOf`・`badgeHtml`・レベルアップの知らせ 653〜673 行・`badgeName` 2492 行）
- Modify: `avatar-editor.js`（`isLocked` 40 行、`lockText` 44 行、`unlocksAt` 447 行）

**Interfaces:**
- Consumes: Task 1 のすべて。
- Produces: `badgeLevels()` の各値に `label`（例「プラチナ 2」）と `cls` を足す。外に出す `badgeLevels()`（2491 行）は今までどおり `{ id: level }`（新しい番号）。

- [ ] **Step 1: TRACKS を直す**　`all` の `name` を「生き物屋」に。`foot`（icon は今ある名前から足に近いもの、なければ `paw`、name「足もと探検家」、unit「種類のクモ・貝のなかま」、steps `[1,3,6,10,15]`、Arachnida と Mollusca を数える）を `water` の次に足す。
- [ ] **Step 2: `badgeLevels` を `stepsFor`・`levelOf` に置き換える**　届いた最高の段階を `localStorage` の `rakuno-badge-best`（`{ id: level }`）に保存し、`levelOf` の `best` に渡す。`max` はダイヤ 3 までの段階の数（`steps.length`）。
- [ ] **Step 3: 表示を直す**　`badgeHtml` は `TIERS[...]` の代わりに `label`・`cls` を使う。`Lv.n` の表示は `label` にする。次の段階の文は「あと○種類でプラチナ 2」「あと○種類でマスター 1」。`count >= total` なら「全部見つけた！」。レベルアップの知らせと `badgeName` も `label` を使う。
- [ ] **Step 4: ランクの計算**　`rankOf` は各バッジの `Math.min(level, max)` を足す（マスターは数えない）。
- [ ] **Step 5: 衣装の解放**　`avatar-editor.js` で `item.unlock.level` を `legacyLevel()` で置き換えてから比べる（`isLocked`・`lockText`・`unlocksAt`）。`unlocksAt(track, level)` は新しい番号を受け取り、置き換えた番号と比べる。
- [ ] **Step 6: ブラウザで確かめる**　`http://localhost:8001/?debug=1&touch=1` で野帳のランクのタブを開き、エラーがなく、生き物屋・足もと探検家が出て、今の数で段階名が正しいこと。着替えの画面で、今まで着られた物が着られること。

### Task 3: ランクのタブの整理と、開発者の見る手段

**Files:**
- Modify: `quests.js`（`devBadgeTable` を足す。カレンダーはランクのタブに残し、段階3 でシオリさんへ移す）
- Modify: `main.js`（開発者モードの「画面の点検と試し」の行にボタンを足す）
- Modify: `style.css`（`t-master` の見た目は `t-diamond` の色を使い、名前の横に小さな印を付ける程度。新しい色は足さない）

**Interfaces:**
- Produces: `quests.devBadgeTable()`（全バッジの閾値と段階名の表の HTML）

- [ ] **Step 1:** 開発者モードに「バッジの段階を全部見る」ボタンを足し、`devBadgeTable()` を `.dev-report` の窓に出す（1行＝1バッジ、列＝段階名と必要な数、マスターは 3 まで）。
- [ ] **Step 2:** スマホ縦（390px）と PC で、ランクのタブと開発者の表を見る。文字の点検（`checkTextSizes`）ではみ出しがないこと。

### Task 4: 記録と commit の準備

- [ ] **Step 1:** `CHANGELOG.md` の先頭に v0.31.0 を書く（追加：段階の刻みとマスター、足もと探検家、開発者の段階の表。変更：調査員バッジを生き物屋に）。
- [ ] **Step 2:** `node --test scripts/badges.test.mjs` が通ること、`node scripts/bump-version.mjs` を実行すること。
- [ ] **Step 3:** 差分を見直し（code-review）、利用者に内容を説明して commit・push の了承を得る。
