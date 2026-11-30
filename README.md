# 酪農学園大学 いきもの散歩（最小デモ）

キャンパスの3D箱庭を一人称で歩きながら、iNaturalist プロジェクト
「[酪農学園大学の生き物マップ](https://www.inaturalist.org/projects/biodiversity-of-rakuno-gakuen-university-hokkaido-japan)」
の観察記録を見て回るデモです。

## 動かし方

```sh
# 1. データを取得（iNaturalist・OpenStreetMap・国土地理院）。数分かかります
node scripts/fetch-data.mjs

# 2. ローカルサーバーを起動して http://localhost:8000 を開く
python -m http.server 8000
```

`index.html` を直接ダブルクリックしても動きません（ブラウザの制限で data/*.json が読めないため）。必ずサーバー経由で開いてください。

## 操作

| キー | 動作 |
|---|---|
| W A S D / 矢印 | 歩く（Shift で走る、Space でジャンプ） |
| マウス | 見回す |
| クリック | 画面中央の目印の詳細 |
| F | いちばん近い生き物の詳細 |
| M | 上空から見る ↔ 歩く |
| Esc | 一時停止 |

左上のボタンで分類群ごとに表示を切り替えられます。

## しくみ

| ファイル | 役割 |
|---|---|
| `scripts/fetch-data.mjs` | データ取得。`data/` に JSON を保存 |
| `data/observations.json` | 観察記録（種名・位置・写真URL・観察日） |
| `data/osm.json` | 建物・道・林・水域（OpenStreetMap） |
| `data/dem.json` | 標高（国土地理院 DEM5A、欠けている所は DEM10B。約7m間隔） |
| `main.js` | three.js で3D表示・歩行・目印・ミニマップ |

- 地面は標高データで起伏をつけ、OSM の道・林・水域を描いた画像を貼っています。
- 建物は OSM の形を立ち上げたものです。高さ情報（`height` / `building:levels`）が無い建物は一律 9m です。
- 林の中の木はランダム配置の飾りで、実際の木の位置ではありません。
- 位置がぼかされている観察（希少種など）は表示していません。

## 出典・ライセンス

- 観察データ・写真: iNaturalist（写真の著作権・ライセンスは各撮影者）
- 地図データ: © OpenStreetMap contributors（ODbL）
- 標高: 国土地理院 標高タイル

## 今後のアイデア

- OSM に建物の高さ・名前を追加して見た目を改善（OSM を直接編集すれば全員に反映される）
- 正門・牛舎など見せ場だけ写真ベースの3Dモデル（フォトグラメトリ／ガウシアンスプラッティング）に置き換え
- 季節・月で絞り込み、種名検索、おすすめ散策ルート
- スマホのタッチ操作
