# オンライン中継サーバー

いきもの散歩で、同時に開いている人のアバターを見えるようにするための中継サーバーです。
Cloudflare Workers と Durable Objects で動き、無料プランで使えます。

- 全員が「キャンパス」という 1 つの部屋に WebSocket でつながり、位置・向き・見た目・ジェスチャー・表示名を中継します
- 共有野帳の種名と記録者の表示名は、グループが解散するまで保存します
- 参加者同士は直接つながらないため、互いの IP アドレスは見えません
- 部屋の人数は 60 人まで。1 人が 1 秒に送れるのは 20 通まで（超えた分は捨てる）
- つなげるのは `https://shukisakai.github.io` と手元の `localhost` のページだけ（`src/index.js` の `ALLOWED_ORIGINS`）

## デプロイ

このフォルダで実行します（Node.js 18 以上）。

```sh
npx wrangler login     # 初回だけ。ブラウザで Cloudflare にログインして許可する
npx wrangler deploy    # 表示された https://rakuno-campus-relay.<アカウント名>.workers.dev がサーバーのアドレス
```

ページ側（`main.js` の `RELAY_URL`）には、そのアドレスの `https://` を `wss://` に変え、末尾に `/ws` を付けたものを書きます。

## 手元で試す

```sh
npx wrangler dev       # http://localhost:8787 で起動
```

ページを `?relay=ws://localhost:8787/ws` を付けて開くと、手元のサーバーにつながります。

## 費用の目安

無料プランの上限は 1 日 10 万リクエストで、ブラウザから届くメッセージは 20 通で 1 リクエストと数えます
（[料金](https://developers.cloudflare.com/durable-objects/platform/pricing/)）。
1 人が 1 秒に 8 回位置を送ると 1 時間で約 1,400 リクエストなので、1 日に延べ 70 時間ほど遊べます。
上限を超えるとその日はつながらなくなるだけで、無料プランなら請求はありません。
