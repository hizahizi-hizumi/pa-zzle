# pa-zzle

複数種類のパズルを遊び、問題生成・難易度・プレイ成績を扱うウェブアプリ。

## 実行コマンド

### リポジトリ全体

```sh
./scripts/verify.sh # 通常開発環境での全品質検証
./scripts/chatgpt-verify.sh <offline-dependencies.tar.zst> # ChatGPT実行環境での全品質検証
```

### Frontend

```sh
bun run --cwd frontend dev # PC環境の開発サーバー起動
bun run --cwd frontend check # Biome のチェック
bun run --cwd frontend typecheck # TypeScript の型検査
bun run --cwd frontend test # Vitest の1回実行
bun run --cwd frontend build # プロダクションビルド
```

### Semantic lint

- `tools/semantic-lint` と `.semantic-lint/` は運用を停止している。実行・保守・rule 追加をしない。
- Repository Snapshot と Offline Dependencies を使う ChatGPT 実行環境では、対象 Snapshot と同じ workflow run の `repository-environment-<target>-<sha>.json` から依存アーティファクトを取得し、全品質検証ではそのアーカイブを `scripts/chatgpt-verify.sh` に渡す。
- Vite を直接使う画面確認では、依存アーティファクトの `frontend/node_modules` を配置し、次を実行する。

```sh
frontend/node_modules/.bin/vite --config frontend/vite.chatgpt.config.ts --host 127.0.0.1 --port 3000
```

- ChatGPT環境で画面確認する場合は、`docs/メモ/ChatGPT画面確認.md` の手順に従い、`scripts/chatgpt_playwright.py` を使って描画・操作・スクリーンショット・ブラウザエラーまで確認する。

### Backend

```sh
uv run --directory backend pytest # pytest のテスト実行
uv run --directory backend mypy . # mypy の型チェック
uv run --directory backend ruff check . # Ruff の静的解析
```

### GitHub Actions

- 外部アクションは `.github/workflows/actions.lock` でコミットに固定する。`uses:` を追加・変更したら lockfile を更新する。

```sh
gh extension install github/gh-actions-lock # 初回のみ
gh actions-lock # 全ワークフローを走査して actions.lock を更新
```

## 検証

- 変更の種類から必要な品質検証を選び、実施した根拠と未確認事項をPRに残す。選び方と判定は `docs/開発/品質検証手順.md` に従う。
- 恒久的な検証には、既存のテスト基盤・静的解析・ビルドツールなどの汎用的な検証手段を用いること。
  - 特定の変更や不具合だけを対象とする検証を、再発防止だけを理由に追加しない。
- 画面変更の確認は、`docs/開発/画面レビュー手順.md` に従って、実際の描画・操作・途中状態・画面遷移・エラーを確認する。
- 人間の動作確認は、Cloudflare のプレビューURLで行う。仕組みと設定は `frontend/README.md` の「PRプレビュー」を参照。
  - 確認を頼むときは、スキルの手順が別のURLを決めていなければ、Branch Preview URL を渡す。
  - Branch Preview URL は、リモートへ push したブランチの最新コミットのチェック `Workers Builds: pa-zzle` の結果に Preview Alias URL として出ているものをそのまま使う。PR が無くても出る。
  - リモートへ push した後は、そのチェックが終わるまで PO に返信しない。
    - チェックの状態は、確かめるたびにコミットのチェック一覧（`gh api repos/<owner>/<repo>/commits/<sha>/check-runs`）から引き直す。完了すると別の ID のチェックに置き換わる。

## 作業報告

- PR の作成・変更または push の後は、PO への返信ごとに、末尾へそのセッションで作成・変更した PR と push したブランチの確認先を次の例の形で書く。
  - PR の最新状態に応じて先頭に 🩶（ドラフト）、🟢（レビュー可能）、🟡（レビュー可能だが最新コミットの CI に失敗あり）、🟣（マージ済み）、🟥（未マージでクローズ）を付ける。
  - Preview を取得できないときは、状態と原因を書く。
  - 1件の場合:

    ```md
    🟢 [#123 設定画面を改善する](PR_URL) ｜ [Preview](PREVIEW_URL)
    ```

  - 複数件の場合:

    ```md
    🩶 [#123 設定画面を改善する](PR_URL_1) ｜ [Preview](PREVIEW_URL_1)

    🟢 [#124 問題選択画面を改善する](PR_URL_2) ｜ [Preview](PREVIEW_URL_2)

    🟡 [#127 採点処理を改善する](PR_URL_6) ｜ Preview（ビルド失敗: 型検査エラー）

    🟣 [#125 操作時の表示を修正する](PR_URL_3) ｜ [Preview](PREVIEW_URL_3)

    🟥 [#126 不要な実装を削除する](PR_URL_4) ｜ [Preview](PREVIEW_URL_4)

    fix/other-change ｜ [Preview](PREVIEW_URL_5)
    ```

## 文書

- 文書を書く・変える前に `.claude/rules/documents.md` を読み、置き場所と保ち方を確認する。
- 関係する文書は次のタイミングで読む:

  - 機能を足す・削る: `docs/プロダクト/要求/`・`要件/`
  - 振る舞いを実装・変更・レビューする: `docs/プロダクト/要件/`・`仕様/`・`ゲーム/`。パズルを作る・変えるときは `docs/プロダクト/パズル/` の該当パズル仕様
  - 画面・機能・演出を足す・変える、アプリとゲームの分担を判断する: `APP.md`
  - ゲームを作る・変える: `GAME.md`
  - 画面を足す・変える・レビューする: `docs/プロダクト/画面/` の該当する画面の文書
  - UI を作る・変える・レビューする: `DESIGN.md`。正確な値は `frontend/styles/globals.css` の `@theme`
  - 難易度を作る・変える: `docs/パズル/README.md` から難易度文書
  - 決まりを変える・新しく決める前に、関係する過去の意思決定を確かめる: `docs/adr/`（`index.csv` から探す）

- レビューや作業で決めたことは、同じ変更の中で、振る舞いはコードとテストに、守るべき決まりは該当する文書かルールに、`docs/adr/README.md` の作成基準を満たす意思決定は ADR に反映する。

- 文書・ルールを直すときは、指摘された箇所への継ぎ足しではなく、全文を読み直して一続きに読める形に書き直す。ADR の本文は書き換えない。
- 書き終えたら、文脈を引き継がないサブエージェントに全文を読ませ、継ぎ目・重複・ほかの文書との食い違いを指摘させる。

## 進め方

- 決まりと文書、PO のこれまでの発言から判断できることは自分で判断する。PO には、それで決められず、答えによって作業が変わることだけを聞く。
- PO に判断を求めるのは、原因と、比べられる選択肢を揃えてからにする。
- 失敗は原因を突き止めてから直す。タイムアウトを延ばすだけの対応はしない。
- 確認事項は、番号だけでなく内容を書く。
- 見た目は、ブラウザで表示したスクリーンショットで確かめてから見せる。
- ゲームの実装は、文脈を引き継がないサブエージェントに、作る側と遊ぶ側の両方の目線でレビューさせてから見せる。
- 作ったものをレビュー役・試遊役などに見せて指摘を直すことを繰り返す「見直し」は、最初を含めて2回までにし、2回目を最後の回とする。最後の回の指摘は違反と不具合だけを直して先へ進み、残りは人間に任せる。トークンの費用を抑えるため。
- 直して測り直す・流し直すことを繰り返す「測り直し」（難易度の検査、上流へ戻ってからの通し直し、検証を通すための直しなど）は、最初に測った後、直して測り直すのを3回までにする。3回で終わらなければ、当たる検査や失敗が最も少ない回の結果を採り、残った検査・失敗を報告に書いて人間に任せる。
  - 1回の見直しの中で、検査を通すためにする直しは、その回の測り直しとして数える。
- PO と最終レビューの指摘そのものは、すべて直す。回数の上限は、直した後の確かめ（AI の見直しと検査）にだけかける。指摘1回ごとに、見直しは1回（最後の回）、測り直しは3回までにする。
- 見直しと測り直しの回数は、前の手順から作り直したとき・作業を再開したとき・新しい作業カードで起動し直されたときも0に戻さない。
- 上限で残ったものは、スキルが「必ず守る」とするものや PO の指摘でも、未達として報告に書いて先へ進む。
- `loop-review` のレビューの回数（引数かスクリプトが決める）と、試遊役の1問あたりの操作の上限は、見直しと測り直しの回数に当てはめない。人間の返事やマージで終わる繰り返しと、項目・段・候補のように数の決まった並びを順に回す繰り返しも数えない。

## Issue運用

- Issueの作成・更新・着手・完了判断では `docs/開発/Issue運用.md` を読む。

## Git運用

- PRはドラフトではなくオープンで作成する。
- PRはmerge commitでマージする。squash merge / rebase mergeは使わない。
- PRの中でレビューや作業の指摘を直すときは、修正のコミットを重ねず、元のコミットに含める。push済みなら `--force-with-lease` でpushする。
- 作業中に`main`を取り込まない。
- 作業完了時、PRが`main`とコンフリクトしている場合のみ、最新`main`へrebaseする。コンフリクトしていなければrebaseしない。
