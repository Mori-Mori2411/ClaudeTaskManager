# このリポジトリでのルール

## ファイル構成
- HTML・CSS・JavaScript は言語ごとにファイルを分け、`index.html` の下の `css/` と `js/` に置く。
- さらに機能ごとにファイルを分ける。新しい機能は既存ファイルに足し込まず、新しいファイルにする。
- 各ファイルの1行目に、何の機能のファイルかを日本語のコメントで書く。
- ファイルを増やしたら `index.html` の読み込み（`<link>` / `<script>`）と `README.md` のファイル一覧も更新する。

## JavaScript の読み込み順
`js/` は普通の `<script>` を順に読み込み、トップレベルの変数を共有している。
`util.js` → `store.js` → `render.js` → `parse.js` → `actions.js` → `dialog.js` → `main.js` の順を守る（`main.js` は必ず最後）。

## 公開
- 公開ページ（claude.ai のアーティファクト）: slug `847dc525-8041-4fd3-920e-0d9fb92c946f`
- 変更したら、アーティファクトにも同じファイル構成で公開し直す。
- データは公開ページのデータベース（`projects` / `entries`）にある。構造は `skills/matome-log/SKILL.md` を参照。
