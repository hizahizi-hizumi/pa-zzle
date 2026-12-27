# パズル pa-zzle

いろいろなパズルを遊べるウェブアプリ。

## 構成

| ディレクトリ | 役割 |
| --- | --- |
| [`frontend/`](frontend/README.md) | 画面 |
| [`backend/`](backend/README.md) | `/api/` を受け、記録と不具合を DB に保存する Cloudflare Worker |
| `shared/` | 端末とサーバーが同じ意味で扱うデータの形と、その検証 |
| [`problem-pools/`](problem-pools/README.md) | 問題集を作る・確かめる・調べる道具 |

依存の向きは `frontend` → `shared` ← `backend` とする。`problem-pools` は、`frontend` のゲームのうち画面以外の層と `shared` に依存し、どこからも依存されない。何をどこに置くかは `.claude/rules/source-ownership.md` に従う。

## セットアップ

4つのディレクトリは Bun のワークスペースで、依存は直下でまとめて入れる。

```sh
bun install
```

- `frontend/bun.lock` があったころの構成で依存を入れたことがあれば、先に `frontend/node_modules` を消す。`bun install` では消えず、直下の依存より優先して使われるため。中が `.vite` と `.vite-temp` だけなら、今の構成で作られたものなので残してよい。
- Bun のバージョンは `package.json` の `packageManager` に固定している。GitHub Actions・Cloudflare Workers Builds・オフライン依存生成は同じ値を使う。
- Node は `.node-version` にメジャーバージョンを固定している。ChatGPT実行環境の Node に合わせるため、その環境が上がるまで変えない。

## 検証

```sh
./scripts/verify.sh
```

パッケージごとのコマンドは `AGENTS.md` の「実行コマンド」にある。

## PRプレビュー

画面と API は1つの Worker として配信する。Cloudflare Workers Builds の GitHub 連携を使い、本番ブランチを本番へ、ほかのブランチをプレビューへ出す。Worker の設定は `wrangler.jsonc` を正本とする。

Cloudflare 側では GitHub リポジトリを接続し、次のビルド設定を指定する。

- Production branch: `main`（変えるときは [frontend/README.md の「フィーチャーフラグ」](frontend/README.md#フィーチャーフラグ)の手順に従う）
- Root directory: `/frontend`
- Build command: `bun run build`
- Deploy command: `bun run migrate:production && npx wrangler deploy --env production`
- Non-production branch deploy command: `bun run --if-present migrate:preview && npx wrangler versions upload`
- API token: Workers のデプロイに要る権限に加えて、アカウントの D1 の編集
- Non-production branch builds: 有効
- Build Variables and Secrets に `BUN_VERSION` を設定しない（`packageManager` を唯一の指定元とする）。本番用と非本番用のどちらのビルドにも設定しない。

このビルド設定は全ブランチに共通で、`frontend/` の中に API と `wrangler.jsonc` を持っていたころの構成のブランチも、同じ設定で配信する。そのため、次の2つは変えない。

- Root directory を直下に変えない。変えると、そのころの構成のブランチのプレビューを作れなくなる。
- `--if-present` を外さない。`migrate:preview` の無い古いブランチも配信するため。

コマンドは `frontend/` で走る。今の構成は、それで動くように次の形にしている。

- `frontend/package.json` の `migrate:preview` と `migrate:production` は、`backend/` の同じ名前のコマンドを呼ぶ。`migrate:preview` を消しても、`--if-present` のためにビルドは失敗せず、移行を当てないまま配信してしまう。
- `wrangler.jsonc` は直下に置く。wrangler は設定ファイルを実行した場所から親へ向かって探すので、`backend/` に置くと見つからない。
- wrangler は直下の依存に置く。コマンドに版を書かないので、ここに書いた版が使われる。

非本番ブランチのビルドでは、Cloudflare の GitHub 連携が、PRのコメントと、コミットのチェック `Workers Builds: pa-zzle` の結果にプレビューURLを出す。ブランチごとに変わらないURL（Branch Preview URL）は、チェックの結果では Preview Alias URL と表示される。プレビューURLは `wrangler.jsonc` で明示的に有効化している。

プレビューURLはそのままでは公開されるため、Cloudflare Access でこの Worker の **Preview URLs** を保護し、許可した利用者だけが認証後に閲覧できる状態にする。

## 著作権

ソースコードと問題データの無断利用を禁じます。第三者の著作物は、それぞれのライセンスに従います。表示のまとめ方は [frontend/README.md](frontend/README.md#第三者の著作権表示と許諾文) を参照。
