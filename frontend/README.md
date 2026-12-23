# Frontend

パズル pa-zzle のフロントエンド。

PoC の画面構成やディレクトリ構成は先取りせず、React アプリとして起動・検証できる最小構成にしている。

Biome、Tailwind CSS、shadcn/ui の設定と既存 UI 部品は、後続実装で利用できる開発資産として保持している。これらを採用していること自体から、PoC の画面構成やコンポーネント設計を固定しない。

## セットアップ

Bun のバージョンは `package.json` の `packageManager` に固定している。GitHub Actions・Cloudflare Workers Builds・オフライン依存生成は同じ値を使う。
Node はリポジトリルートの `.node-version` にメジャーバージョンを固定している。ChatGPT実行環境の Node に合わせるため、その環境が上がるまで変えない。

```sh
bun install
```

## 開発

```sh
bun run dev
```

## PRプレビュー

Cloudflare Workers Builds の GitHub 連携を使い、非本番ブランチを Workers Static Assets のプレビューとして配信する。Worker の設定は `wrangler.jsonc` を正本とする。

Cloudflare 側では GitHub リポジトリを接続し、次のビルド設定を指定する。

- Production branch: `main`（変えるときは「フィーチャーフラグ」の手順に従う）
- Root directory: `/frontend`
- Build command: `bun run build`
- Deploy command: `npx wrangler@4.132.0 deploy`
- Non-production branch deploy command: `npx wrangler@4.132.0 versions upload`
- Non-production branch builds: 有効
- Build Variables and Secrets に `BUN_VERSION` を設定しない（`packageManager` を唯一の指定元とする）。本番とプレビューの両方で確認する。

非本番ブランチのビルドでは、Cloudflare の GitHub 連携が、PRのコメントと、コミットのチェック `Workers Builds: pa-zzle` の結果にプレビューURLを出す。ブランチごとに変わらないURL（Branch Preview URL）は、チェックの結果では Preview Alias URL と表示される。プレビューURLは `wrangler.jsonc` で明示的に有効化している。

プレビューURLはそのままでは公開されるため、運用開始前に Cloudflare Access でこの Worker の **Preview URLs** を保護し、許可した利用者だけが認証後に閲覧できる状態にする。本番公開の設定はこのプレビュー環境とは分けて扱う。

## フィーチャーフラグ

未完成の機能を `main` に入れたまま、本番では利用者全員に対して隠すために使う。
フラグは `src/lib/feature-flags.ts` に置き、`true` の機能だけを本番に出す。プレビューと開発サーバーでは `false` の機能も見せる。
値はビルドで決まる。本番に何を出すかを差分でレビューし、リポジトリに残すため、Cloudflare の変数や外部サービスでは切り替えない。

- 足す: `false` で1行足し、機能の入口を `isFeatureEnabled` で分ける。ゲームのフラグはホームのパスを名前にする。入口はゲームの一覧がまとめて分けるので、ゲームごとの分岐は要らない。
- 本番に出す: `true` に変え、本番ブランチに入れる。
- 消す: 本番に出し終えたら、行と分岐を消す。ゲームの行は、後から隠せるよう `true` のまま残す。

本番かプレビューかは、Workers Builds が渡すブランチ名（`WORKERS_CI_BRANCH`）で見分ける。
本番になりうるブランチは `scripts/preview-build.ts` に並べる。ここに載るブランチと、ブランチ名の分からないビルドでは、未完成の機能が本番に漏れないよう隠す。

- Cloudflare の Production branch を変えるときは、新しい本番ブランチを並びに足してから Cloudflare の設定を変え、前の本番ブランチはその後に外す。外すまでは、前の本番ブランチのプレビューでも隠れる。
- 手元のビルドで隠した機能を見るときは、`WORKERS_CI_BRANCH=preview bun run build` のように、本番でないブランチ名を渡す。

隠すための仕組みで、守るための仕組みではない。隠した機能のコードと問題データは配信物に残る。
隠したゲームの記録は消さずに残し、隠している間は一覧・合計・グラフに含めない。再び出せば元どおり見える。

## 検証

```sh
bun run check
bun run typecheck
bun run test
bun run build
```
