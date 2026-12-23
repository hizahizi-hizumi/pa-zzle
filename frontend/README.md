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

API を使う画面を確かめるときは、別のターミナルで `bun run dev:api` も起動し、`localhost` で開く。開発サーバーは `/api/` をこの API サーバーへ中継する。

## PRプレビュー

Cloudflare Workers Builds の GitHub 連携を使い、非本番ブランチを Workers Static Assets のプレビューとして配信する。Worker の設定は `wrangler.jsonc` を正本とする。

Cloudflare 側では GitHub リポジトリを接続し、次のビルド設定を指定する。

- Production branch: `main`（変えるときは「フィーチャーフラグ」の手順に従う）
- Root directory: `/frontend`
- Build command: `bun run build`
- Deploy command: `npx wrangler@4.176.2 deploy --env production`
- Non-production branch deploy command: `npx wrangler@4.176.2 versions upload`
  - 2つのコマンドの wrangler の版は `package.json` と揃える。版を書くのは、`package.json` に wrangler の無い古いブランチも同じ版で配信するため。
- Non-production branch builds: 有効
- Build Variables and Secrets に `BUN_VERSION` を設定しない（`packageManager` を唯一の指定元とする）。本番とプレビューの両方で確認する。

非本番ブランチのビルドでは、Cloudflare の GitHub 連携が、PRのコメントと、コミットのチェック `Workers Builds: pa-zzle` の結果にプレビューURLを出す。ブランチごとに変わらないURL（Branch Preview URL）は、チェックの結果では Preview Alias URL と表示される。プレビューURLは `wrangler.jsonc` で明示的に有効化している。

プレビューURLはそのままでは公開されるため、Cloudflare Access でこの Worker の **Preview URLs** を保護し、許可した利用者だけが認証後に閲覧できる状態にする。

## API

`/api/` だけを Worker（`worker/`）が受け、ほかのパスは Worker を起動せずに静的ファイルを返す。

本番とプレビューは同じ Worker の別の版で、どちらの設定も `wrangler.jsonc` に置く。環境を指定しないとプレビューの設定、`--env production` で本番の設定になる。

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

## 第三者の著作権表示と許諾文

`bun run build` は、配信物に入る第三者の著作物の著作権表示と許諾文を `dist/licenses.txt` に書き出す。`vite-plugins/license-notices.ts` が配信物に入ったパッケージと素材から集めるので、依存を足す・更新すると追従する。書体の輪郭のように、依存に入っているパッケージの中身を写して形を変えたものは、`vite.config.ts` の `derivedFromPackages` に書く。

原文を手で置くのは次の2つだけにする。どちらも配布元の原文をそのまま置き、書き換えない。

- npm パッケージに許諾文が付いていないもの: `licenses/<パッケージ名>.txt`。パッケージ自身の許諾文があれば、そちらを使う。無いまま配信物に入るパッケージがあると、ビルドが失敗する。その版の原文が配布元にも無いと確かめたものは、`vite.config.ts` の `packagesWithoutLicenseText` に版つきで書く。`licenses.txt` には名前・版・ライセンス名だけが出る。
- パッケージを通さずに `src/` へ取り込んだ素材・コード: 取り込んだものの隣の `<名前>.<ライセンス>.txt`。`*.CC0.txt` は表示が要らない素材の記録なので、書き出さない。

置いてある原文の取得元:

| ファイル | 対象 | 取得元 |
| --- | --- | --- |
| `licenses/budoux.txt` | budoux | `google/budoux` のタグ `v0.10.3` の `LICENSE` |
| `licenses/victory-vendor.txt` | victory-vendor | `FormidableLabs/victory` のタグ `v37.3.6` の `LICENSE.txt` |
| `src/assets/brand/Inter.OFL.txt` | ロゴタイプの「PA-ZZLE」の輪郭（Inter 600） | `@fontsource/inter` 5.3.0 の `LICENSE` |
| `src/components/ui/shadcn-ui.MIT.txt` | shadcn/ui から写した部品 | `shadcn-ui/ui` のタグ `shadcn@4.23.1` の `LICENSE.md` |
| `src/games/tsume-shogi/ui/board/*.OFL.txt` | 詰将棋の駒と盤の字の輪郭（Zen Old Mincho） | `@fontsource/zen-old-mincho` 5.3.0 の `LICENSE` |

## 検証

```sh
bun run check
bun run typecheck
bun run test
bun run build
```
