# ClaudeTaskManager（Claude まとめ帳）

Claude と作っているものの **要件定義・進捗・設計・決定事項・課題** を、プロジェクトごとに一画面にまとめる Web アプリです。

- 公開中のページ: https://claude.ai/artifact/HMv2Hxv7TA7j2YWzUagMNN （所有者のみ閲覧可）

## できること

- Claude の出力を貼り付けて「整理して追加」→ 要件 / タスク / 決定事項 / 課題 に自動で振り分け
  - Claude で自動整理（ページ内から Claude を呼び出し）。使えないときは見出しやチェックボックスから読み取る簡易整理
- 何度取り込んでも同じ項目は1つにまとまり、タスクの完了率を表示
- 取り込みの経緯をタイムライン表示（元の文章も見られる）
- 「まとめをMarkdownでコピー」で、新しいチャットに貼れる現状まとめを作成
- バックアップ / 復元（JSON）

## チャットから同期する

データは claude.ai のアーティファクトのデータベースに保存されています。そのため別のチャットでも、

> 今の内容をまとめ帳に記録して

と頼むと、Claude が整理して書き込み、ページにすぐ反映されます。手順は `skills/matome-log/SKILL.md` のスキルにまとめてあります。

## ファイル

```
ClaudeTaskManager/
├── index.html          画面の骨組み
├── css/
│   ├── base.css        色の変数・リセット・ボタン
│   ├── layout.css      上部バー・進捗の帯・2列の配置
│   ├── cards.css       要件・タスク・決定・課題の一覧
│   ├── intake.css      取り込み欄
│   ├── timeline.css    経緯のタイムライン
│   └── dialog.css      ダイアログ・フッター
├── js/
│   ├── util.js         共通の道具・状態・項目の集計
│   ├── store.js        データベース/ブラウザへの保存と読み込み
│   ├── render.js       画面の描画
│   ├── parse.js        Claudeの出力の振り分け
│   ├── actions.js      取り込み・チェック・追加などの操作
│   ├── dialog.js       コピー・バックアップ・復元・削除
│   └── main.js         起動処理
├── skills/matome-log/SKILL.md   「まとめ帳に記録して」で動くスキル
└── CLAUDE.md           このリポジトリでの作業ルール
```

## 補足

- `index.html` を claude.ai 以外（ローカルや GitHub Pages）で開いた場合は、データはそのブラウザの localStorage に保存され、Claude とは同期しません。
- データ構造: `projects/<id>`（名前・ゴール・手動追加項目・チェック状態）と `entries/<id>`（取り込み1件ごと）。詳細は SKILL.md を参照。
