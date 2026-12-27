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

API を使う画面を確かめるときは、別のターミナルで `bun run dev:api` も起動し、`localhost` で開く。開発サーバーは `/api/` をこの API サーバーへ中継する。API サーバーは手元の DB に表を作り、`localhost` からの送信を仮の利用者として扱う。

## PRプレビュー

Cloudflare Workers Builds の GitHub 連携を使い、非本番ブランチを Workers Static Assets のプレビューとして配信する。Worker の設定は `wrangler.jsonc` を正本とする。

Cloudflare 側では GitHub リポジトリを接続し、次のビルド設定を指定する。

- Production branch: `release`（変えるときは「フィーチャーフラグ」の手順に従う）
- Root directory: `/frontend`
- Build command: `bun run build`
- Deploy command: `bun run migrate:production && npx wrangler deploy --env production`
- Non-production branch deploy command: `bun run --if-present migrate:preview && npx wrangler versions upload`
  - `--if-present` を付けるのは、`package.json` に `migrate:preview` の無い古いブランチも配信するため。
- API token: Workers のデプロイに要る権限に加えて、アカウントの D1 の編集
- Non-production branch builds: 有効
- Build Variables and Secrets に `BUN_VERSION` を設定しない（`packageManager` を唯一の指定元とする）。本番とプレビューの両方で確認する。

非本番ブランチのビルドでは、Cloudflare の GitHub 連携が、PRのコメントと、コミットのチェック `Workers Builds: pa-zzle` の結果にプレビューURLを出す。ブランチごとに変わらないURL（Branch Preview URL）は、チェックの結果では Preview Alias URL と表示される。プレビューURLは `wrangler.jsonc` で明示的に有効化している。

プレビューURLはそのままでは公開されるため、Cloudflare Access でこの Worker の **Preview URLs** を保護し、許可した利用者だけが認証後に閲覧できる状態にする。

## 本番に出す

本番は `release` ブランチから配信する。`main` に入れただけでは出ない。利用者に、作りかけや確かめる前の変更を届けないため。

1. `main` のプレビューで、前に出した時からの変更を確かめる。出すゲームに「未公開」が付いていないことも見る。プレビューの DB は本番と別なので、本番の記録は出ない。
2. `main` から `release` への PR を作り、merge commit でマージする。squash や rebase をすると、次の PR に出し終えた変更がまた並ぶ。
3. 本番のビルドが終わったら、本番の URL を開いて確かめる。

- 急いで直すとき: `release` からブランチを切って直し、`release` への PR で出す。衝突しても `main` へは rebase しない。出したら、`main` から切ったブランチに `release` を merge し、`main` への PR で戻す。戻さないと、プレビューには直しが無いままで、次に出す時に衝突しうる。
- 戻すとき: 出した merge commit を `release` で revert する PR を作る。DB の変更は戻らない。
  - 次に出す前に、`main` から切ったブランチに `release` を merge し、続けて revert のコミットを revert して直し、1つの PR で `main` に入れる。そのまま出すと、戻した変更は `main` にあっても本番に入らない。
- `main` へ戻すブランチは rebase しない。merge commit が消えると、`release` の直しや revert を戻したことにならない。`main` と衝突したら、`main` を merge して解く。

GitHub では `release` を、削除禁止・force push 禁止・PR 必須・`quality-gate` の成功必須で保護する。入った変更がそのまま本番に出るため。

## API と記録の DB

`/api/` だけを Worker（`worker/`）が受け、ほかのパスは Worker を起動せずに静的ファイルを返す。記録と不具合は D1 に保存する。預かる記録と本人の扱いは `docs/プロダクト/仕様/SPEC-010-記録の預かり.md` に従う。人の記録を消す・利用者をまとめる・集計する・書き出すときは、`docs/開発/記録DBの運用手順.md` に従う。

### 接続先

本番とプレビューは同じ Worker の別の版で、使う DB は版を作るときの設定で決まる。どちらの設定も `wrangler.jsonc` に置く。

- 環境を指定しないとプレビューの設定、`--env production` で本番の設定になる。指定を忘れたときに本番の DB につながらないよう、本番のほうを明示させる。
- `API_HOST` は、その設定の API を呼べるホスト。本番の設定で作った版にもプレビューの URL が付くので、ほかのホストから本番の DB を使えないようにする。ドメインを変えるときは、ここも変える。
- `ACCESS_TEAM_DOMAIN` と `ACCESS_AUD` は、Cloudflare Access のチームのドメインと、その設定のホストを守る Access アプリケーションの AUD タグ。1つのアプリケーションで本番とプレビューの両方を守るときは、同じ値になる。
  - API はログインの証明を Access から受け取るので、プレビューだけでなく本番のホストも Access で守る。
  - どちらかの値が違うと、API はすべての送受信を断る。
- `SYNC_EPOCH` は、DB を過去の時点に戻したことを端末に知らせる値。戻したら1つ上げる。
- プレビューの DB は全ブランチで共用する。

### 表を変える

- 本番に入れる前に、`docs/開発/記録DBの運用手順.md` の「書き出す」を行う。当てる移行は配信と一緒に走り、止めて確かめる間が無いため。
- `worker/migrations/` に番号付きの SQL を足す。配信のコマンドが、版を作る前に未適用の分を当てる。
- push した移行ファイルは書き換えず、番号を進めたファイルを足す。`main` に入る前でも、push した時点で全ブランチ共用のプレビューの DB に当たっていて、書き換えた分は反映されないため。
- 前の版の Worker でも動くよう、足す変更だけにする。Worker を前の版に戻しても、DB は戻らない。
  - 列の制約を変えるためでも、表を作り直さない。親の表を消すと、参照している行も消える。

### DB を過去の時点に戻す

1. 戻す前に、`users` と `identities` の中身を書き出す。
2. DB を戻し、戻した時点より後に消した利用者を消し直す。戻した DB にあって、書き出した `users` に無い利用者が、それに当たる。
   - 入れ直すより先に消す。消した後に同じ人が作り直した利用者がいると、その `identities` の行が、戻った古い行とぶつかって入らないため。
3. 書き出した中身のうち、無くなった行を入れ直す。戻した時点より後に作られた利用者は、入れ直さないと別の利用者 ID になり、その人の端末は持ち主の食い違いとして断られ続ける。
4. 戻した時点より後にまとめた利用者を、まとめ直す。書き出した `users` と `merged_into` の違う利用者が、それに当たる。
5. その DB の `SYNC_EPOCH` を1つ上げて配信する。

### 不具合を調べる

画面で起きた不具合は `error_reports`、端末の種類は `clients` に残る。残すものと期間は `docs/プロダクト/仕様/SPEC-011-不具合の報告.md` に従う。開発サーバーで起きた例外は、位置が配信したスクリプトの中ではないので、ほとんど残らない。

次は本番の DB を見る。プレビューの DB を見るときは `--env=production` を `--env=` にする。

```sh
bunx wrangler d1 execute DB --remote --env=production --command "SELECT datetime(e.occurred_at / 1000, 'unixepoch', '+9 hours') AS occurred, e.viewport_width || 'x' || e.viewport_height AS viewport, e.* FROM error_reports e ORDER BY e.received_at DESC LIMIT 20"
```

- 端末の種類と画面の大きさは、`error_reports` の列で見る。`clients` は最後に開いたときのものなので、起きたときと違うことがある。
- 知っている文でなければ、`message` は空になる。`stack` があれば、先頭の位置から投げた行をたどる。
- プレイ画面で起きたものは、`play_attempts` か `play_records` を同じ `user_id`・`game_id`・`problem_id` で引くと、遊んでいたプレイが分かる。

`stack` の位置を元のコードの行に直すには、`app_revision` のコミットに切り替えて `bun install --frozen-lockfile` をした後、`frontend/` で次を実行する。ビルドしたファイルの名前が `stack` と同じなら、同じ配信物になっている。プレビューで起きたものは、ビルドに `WORKERS_CI_BRANCH=preview` も渡す。

```sh
WORKERS_CI_COMMIT_SHA=<app_revision> bunx vite build --sourcemap hidden
node -e '
const { readFileSync } = require("node:fs");
const { SourceMap } = require("node:module");
const [file, line, column] = process.argv[1].split(":");
const map = new SourceMap(JSON.parse(readFileSync(`dist${file}.map`, "utf8")));
console.log(map.findOrigin(Number(line), Number(column)));
' '<stack の1行>'
```

## フィーチャーフラグ

未完成の機能を `main` に入れたまま、本番では利用者全員に対して隠すために使う。
フラグは `src/lib/feature-flags.ts` に置き、`true` の機能だけを本番に出す。プレビューと開発サーバーでは `false` の機能も見せ、`false` のゲームにはタイトルとホームで「未公開」と付ける。
値はビルドで決まる。本番に何を出すかを差分でレビューし、リポジトリに残すため、Cloudflare の変数や外部サービスでは切り替えない。

- ゲーム以外の機能を足す: `false` で1行足し、機能の入口を `isFeatureEnabled` で分ける。
- ゲームを足す: ホームのパスを名前にして `false` で1行足し、本番に出すと決めてから `true` に変える。入口はゲームの一覧がまとめて分けるので、ゲームごとの分岐は要らない。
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
| `src/games/hakoiri-musume/ui/board/target-mark-paths.OFL.txt` | 箱入り娘の目標の駒の字の輪郭（Zen Old Mincho） | `@fontsource/zen-old-mincho` 5.3.0 の `LICENSE` |
| `src/components/ui/shadcn-ui.MIT.txt` | shadcn/ui から写した部品 | `shadcn-ui/ui` のタグ `shadcn@4.23.1` の `LICENSE.md` |
| `src/games/tsume-shogi/ui/board/*.OFL.txt` | 詰将棋の駒の字の輪郭（Zen Old Mincho） | `@fontsource/zen-old-mincho` 5.3.0 の `LICENSE` |

## 検証

```sh
bun run check
bun run typecheck
bun run test
bun run build
```
