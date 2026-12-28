---
paths:
  - "frontend/src/**/*.{ts,tsx,css}"
  - "backend/**"
  - "shared/**"
  - "problem-pools/**"
  - "wrangler.jsonc"
  - "frontend/{scripts,vite-plugins}/**/*.ts"
  - "frontend/*.ts"
  - "frontend/biome.json"
---

# アプリコードの責務と配置

- アプリのコードは `frontend/`（画面とゲームのルール・解法器・問題生成器）・`backend/`・`shared/`・`problem-pools/` の4パッケージに分ける。
- 所有者は規則・状態・不変条件・変更理由・公開契約で決める。
- 新しい責務は所有範囲・公開契約・依存方向を定めてから階層を選ぶ。
- パッケージか `frontend/src/` 直下の領域を新設するときは `docs/adr/README.md` の作成基準に照らして ADR の要否を判断する。

## `frontend/src/` の領域

- 具体ゲーム・共通ゲーム契約・Page・View・親専用子は `.claude/rules/game-structure.md`・`.claude/rules/pages.md`・`.claude/rules/views.md`・`.claude/rules/typescript-react.md` の該当する規則に従う。
- `app/game-integration/` は具体ゲームの登録とプレイ・記録・結果・遷移への接続を所有する。
- `app/game-home/` は各ゲームのホーム画面の合成と専用UIを所有する。
- `app/navigation/` は具体ゲームの登録情報を必要としないURL・遷移の契約と、その契約で画面を行き来するリンク、画面の組から決まる行き来の動きの種類を所有する。
- `app/shell/` はアプリ全体の外枠、複数の画面で共有する画面の枠、画面の行き来の動きと行き来で運ぶものの動き、場面に応じたBGMの選択・接続を所有する。
- `features/records/` はプレイの記録・試行・自己ベストの保存と計算、サーバーとの送受信を所有する。
- `features/zukan/` は問題別の進捗・閲覧・絞り込みと、台紙とピースの形・並び、複数の画面で共有するピースの描画を所有する。
- `features/collection/` はゲーム横断の集計・推移を所有する。
- `features/random-play/` は出題条件と候補の選択を所有する。
- `features/settings/` は設定UIとゲームの並び順を所有する。
- `features/app-tour/` はアプリの案内を出すかどうか、案内の進み、使い方の一覧の表示を所有する。
- `features/error-reports/` は画面で起きた不具合と端末の種類の収集、サーバーへの送信を所有する。
- `components/` は複数の画面・ゲームで意味と操作を共有するUIと、`.claude/rules/game-structure.md` の「遊び方」が置き場所に決めた遊び方の共通の部品を所有する。
- `lib/` は機能固有の意味を知らない技術基盤を所有する。
- `lib/audio/` は音声の取得・復号・再生・音量保持を所有する。
- `lib/app-launch.ts` は共有起動ランタイムの限定例外として、タイトルの読み込み進捗・開始・終了・購読を所有する。
- `lib/feature-flags.ts` は限定例外として、機能を本番に出すか隠すかの一覧と、一覧に照らす判定を所有する。
  - フラグを足す・本番に出す・消すときは `frontend/README.md` の「フィーチャーフラグ」に従う。

## `backend/`

- `/api/` の入口、本人の確認、記録・不具合・端末の種類を置く DB の読み書きと表の移行、人が DB に流す SQL を所有する。
- 表・移行・接続先を変えるときは `backend/README.md` の「接続先」と「表を変える」に従う。
- 人が流す SQL は `backend/operations/` に置く。
- 人が流す SQL を足す・変えるときは、同じ変更で `docs/開発/記録DBの運用手順.md` も直す。

## `shared/`

- 問題の識別子・記録・試行・同期・不具合の報告のように、`frontend/` と `backend/` が同じ意味で扱うデータの形と検証を所有する。
- `frontend/` と `backend/` の両方が使うモジュールと、そのモジュールが使うものだけを置く。
  - どちらにも当たらないものは、もう片方でも使えそうでも、使う側のパッケージに置く。
- 1つの機能が扱うデータの契約は機能名のディレクトリに、ほかは直下に置く。
- 不具合の報告に残してよいものを変えるときは `docs/プロダクト/仕様/SPEC-011-不具合の報告.md` に従う。

## `problem-pools/`

- 問題集を作る・確かめるスクリプトと、問題の分布や解法器の判定を調べるスクリプトを所有する。
- スクリプトを動かす前に `problem-pools/README.md` の「コマンド」を読む。
- スクリプトはゲームごとのディレクトリに置く。
  - 作る・確かめるスクリプトは `<game>/generate.ts`、調べるスクリプトは `<game>/analyze.ts` に置く。
  - 同じゲームの2つ目からの調べるスクリプトは `<game>/analyze-<主題>.ts` に置く。
  - 外部のプログラムが要るスクリプトは `<game>/` に別の名前で置き、直接起動する。
- ゲームのルール・解法器・生成器・難易度の分類は `frontend/src/games/<game>/` に置いて参照する。
- 作った問題集は `frontend/src/games/<game>/problem/` に書き出す。
- `toolkit/` には、どのゲームでも同じ意味になる引数の読み取り・並列実行・書き出し・統計だけを置き、解法・難易度・選別は置かない。

## 参照

- パッケージをまたぐ参照の向きと書き方と、`shared/` で使える実行環境の API は、`frontend/scripts/dependency-rules.ts`・`backend/biome.json`・`shared/biome.json`・`shared/tsconfig.json`・`problem-pools/biome.json` の検査に従う。
- `frontend/src/` の領域をまたぐ参照は、`frontend/scripts/dependency-rules.ts` で公開したモジュールと依存方向に従う。
