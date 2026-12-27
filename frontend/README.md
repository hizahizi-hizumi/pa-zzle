# Frontend

パズル pa-zzle の画面。Vite と React で作り、`backend/` の API と一緒に配信する。

## 開発

依存はリポジトリ直下の `README.md` の「セットアップ」に従って入れる。この文書のコマンドは `frontend/` で実行する。

```sh
bun run dev
```

開発サーバーは `/api/` を、`backend/README.md` の「開発」の API サーバーへ中継する。API を使う画面を確かめるときは、別のターミナルで API サーバーも起動し、`localhost` で開く。起動していなくても画面は遊べるが、開いたときから送る `/api/` への送信が 502 になり、ブラウザのエラーに残る。

## フィーチャーフラグ

未完成の機能を `main` に入れたまま、本番では利用者全員に対して隠すために使う。
フラグは `src/lib/feature-flags.ts` に置き、`true` の機能だけを本番に出す。プレビューと開発サーバーでは `false` の機能も見せ、`false` のゲームにはタイトルとホームで「未公開」と付ける。
値はビルドで決まる。本番に何を出すかを差分でレビューし、リポジトリに残すため、Cloudflare の変数や外部サービスでは切り替えない。

- ゲーム以外の機能を足す: `false` で1行足し、機能の入口を `isFeatureEnabled` で分ける。
- ゲームを足す: ホームのパスを名前にして `true` で1行足し、`main` に入れた時点で本番に出す。入口はゲームの一覧がまとめて分けるので、ゲームごとの分岐は要らない。
  - 今は利用者がいないので、公開だけの手間を省く。利用者が出たら、この項目を「`false` で足し、本番に出すと決めてから `true` に変える」に直す。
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
