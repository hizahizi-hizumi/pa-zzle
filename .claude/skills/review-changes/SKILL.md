---
name: review-changes
description: >
  今のブランチの変更を、ルール・コードの品質・共通の見た目・遊ぶ側の目線でレビューし、確かめた指摘を報告する。
  今のブランチの変更のレビューを頼まれたとき（「変更をレビューして」「review my changes」）に使う。
  PR 番号やほかのブランチを指定してレビューを頼まれたときは使わない。
  指摘を直すまで繰り返すときは `loop-review` を使う。
argument-hint: "[変更の意図]"
allowed-tools: Bash(bash .claude/skills/review-changes/scripts/prepare.sh), Bash(git log --format=%B *), Bash(mkdir -p /tmp/review-changes/run-*/playtest), Bash(bun install --frozen-lockfile), Bash(bun run --cwd frontend dev *), TaskStop
---

# review-changes

## 手順

1. `bash .claude/skills/review-changes/scripts/prepare.sh` を実行する
   - `fetch: failed` なら、手元の `origin/main` で比べたことを報告に書く
   - `files: 0` なら、レビューする変更が無いことを伝えて終える
2. 変更の意図を決める
   - 引数があれば引数、無ければ `git log --format=%B <base>..HEAD` と会話から1〜3文にまとめる
3. 出力の `== screen` にファイルがあれば、画面に関わる変更として試遊の準備をする
   - 差分から、遊ぶ人から見て変わったことを、画面の見え方・操作・流れの言葉で1〜3文にまとめる
     - コードの名前は書かない
     - 画面の見え方・操作・流れが変わらず書けないときは、3 の残りと試遊を飛ばす
   - `frontend/src/pages/` のファイルの置き場所から、変わった所へ行く入口パスを決める
   - `docs/開発/画面レビュー手順.md` の「2. 実ブラウザで描画する」を読み、その「端末」と「動きを減らす設定」に従って、確かめる端末（`iphone-16`・`iphone-6`・`pc`）と、動きを減らす設定で開く項目を決め、`iphone-16` を先頭に通す順に並べる
   - リポジトリの直下に `node_modules` が無ければ `bun install --frozen-lockfile` を実行する
   - 開発サーバーを `bun run --cwd frontend dev -- --port <ポート> --strictPort` で `run_in_background` で起動し、出力に出た URL を控える
     - ポートが使われていて起動に失敗したら、別のポートで起動し直す
   - 出力先 `<work>/playtest/` を作る
   - 端末の一覧の項目ごとに、`change-playtester` が driver を起動するポートを、開発サーバーのポートと重ならないように決める
   - 出力の `== play-design` にファイルがあり、背景・盤・盤の下の操作・見出しの操作・遊び方の図のどれかの見え方が変わるときは、`play-design-reviewer` の準備をする
     - 対象ゲームは、見え方が変わるゲームにする
       - 共通の部品や `puzzle.css` の変更のように、同じ変わり方をするゲームが4つ以上あるときは、その中から、遊び方の違う3つ（マスに入れる・物を動かす・線を引くなど）に絞る
     - 1つの `play-design-reviewer` に渡すゲームは3つまでにし、4つ以上なら分けて起動する
     - 起動ごとに、3つの端末の driver のポートをほかと重ならないように決め、出力先を `<work>/play-design-<番号>/` にする
   - `docs/開発/画面レビュー手順.md` の「盤と場面」に従って、`change-playtester` が見る盤と場面を決める
     - 盤の無い画面だけの変更なら「無し」にする
     - `play-design-reviewer` を起動するときは、操作か流れが変わった場面だけにし、無ければ「途中」だけにする
4. 次のエージェントを同時に起動する
   - 起動するエージェントと渡すもの
     - `rule-compliance-reviewer`: `diff.patch` と `files.txt` の絶対パス
       - `skill-reviewer`・`rule-reviewer`・`agent-reviewer`・`context-reviewer` のどれかを起動したときは、`== skills` のスキルのディレクトリ配下のファイルと `== rules`・`== agents`・`== dev-info` のファイルには、`.claude/rules/` の skills.md・skill-share.md・rules.md・agents.md・context-engineering.md を当てないよう添える
     - `code-quality-reviewer`（出力が `non-md: yes` のときだけ）: `diff.patch` と `files.txt` の絶対パスと、2 の変更の意図
     - `skill-reviewer`・`rule-reviewer`・`agent-reviewer`・`context-reviewer`（1 の出力の `== skills`・`== rules`・`== agents`・`== dev-info` にファイルがあるときだけ、それぞれ1つ）: その見出しのすべてのファイルの絶対パスと `diff.patch` の絶対パス
       - 差分で足した・変えた行が起こした問題だけを指摘にし、差分の外の問題は「ほかの気づき」に書くよう添える
     - `change-playtester`（3 で試遊の準備をしたときだけ）: 開発サーバーの URL、入口パス、遊ぶ人から見て変わったこと、見る盤と場面、端末の一覧（動きを減らす設定で開く項目はそう添える）、項目ごとの driver のポート、出力先の絶対パス
     - `play-design-reviewer`（3 で準備をしたときだけ）: リポジトリのルート、開発サーバーの URL、対象ゲーム、遊ぶ人から見て変わったこと、端末ごとの driver のポート、出力先の絶対パス
   - エージェントには会話の経緯を渡さない
5. 4 のエージェントがすべて返った後に、3 で起動した開発サーバーを TaskStop で止める
6. 返った指摘をまとめる
   - 同じ箇所への同じ問題は1つにし、重い方の重さにする
   - Critical と Major と `[推測]` の指摘は確かめる
     - コードの指摘は該当するコードを読み、`change-playtester` と `play-design-reviewer` の指摘は添えられた画像を Read で見る
     - 誤っていた指摘は落とし、理由を控える
7. 次をユーザーに伝える
   - 重さ順の指摘
     - 各指摘に、場所（`ファイル:行` か画像のパス）・問題・直し方・出所（ルールのパスと項目、品質の観点、`PUZZLE-DESIGN.md` の項目、または試遊）を書く
   - `rule-compliance-reviewer` が返した当てたルール
     - `code-quality-reviewer` を起動しなかったときはそのこと
   - `change-playtester` が返した通した流れ・人間に確かめてほしい点・確かめられなかったこと
     - 試遊を飛ばしたときや、driver が起動できず試遊できなかったときは、そのことと理由
   - `play-design-reviewer` が返した見た盤と場面・見られなかった盤と場面と、対象ゲームを絞ったときは見ていないゲーム
   - 落とした指摘とその理由
   - 1 の `== git add -N` に出たファイル（インデックスに intent-to-add として残っている）
   - エージェントの「ほかの気づき」（重なりはまとめる）
8. 直すかは `CLAUDE.md` か呼び出した側の指示に従う
   - 指示が無ければユーザーの指示を待つ

## 補助ファイル

| ファイル | 使う場面 |
|---|---|
| `scripts/prepare.sh` | 1 で差分を用意し、画面に関わるファイル・プレイ画面の見た目に関わるファイル・`.md` 以外のファイル・開発情報のレビュアーに渡すファイルを見分けるとき |
| `${CLAUDE_PROJECT_DIR}/.claude/skills/share/playtest-driver.mjs` | 4 で `change-playtester` と `play-design-reviewer` が画面の操作に使う |
| `${CLAUDE_PROJECT_DIR}/.claude/skills/share/play-screens-sheet.mjs` | 4 で `play-design-reviewer` が全ゲームの画面を並べるのに使う |
