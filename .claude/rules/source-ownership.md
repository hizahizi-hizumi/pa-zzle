---
paths:
  - "frontend/src/**/*.{ts,tsx,css}"
  - "frontend/worker/**"
  - "frontend/wrangler.jsonc"
  - "frontend/scripts/dependency-rules*.ts"
  - "frontend/biome.json"
---

# アプリコードの責務と配置

- 所有者は規則・状態・不変条件・変更理由・公開契約で決める。
- 具体ゲーム・共通ゲーム契約・Page・View・親専用子は `.claude/rules/game-structure.md`・`.claude/rules/pages.md`・`.claude/rules/views.md`・`.claude/rules/typescript-react.md` の該当する規則に従う。
- `app/game-integration/` は具体ゲームの登録とプレイ・記録・結果・遷移への接続を所有する。
- `app/game-home/` は各ゲームのホーム画面の合成と専用UIを所有する。
- `app/navigation/` は具体ゲームの登録情報を必要としないURL・遷移の契約と、その契約で画面を行き来するリンク、画面の組から決まる行き来の動きの種類を所有する。
- `app/shell/` はアプリ全体の外枠、複数の画面で共有する画面の枠、画面の行き来の動きと行き来で運ぶものの動き、場面に応じたBGMの選択・接続を所有する。
- `features/records/` はプレイの記録・試行・自己ベストの保存と計算、API と送受信する記録の型と検証、サーバーとの送受信を所有する。
- `features/zukan/` は問題別の進捗・閲覧・絞り込みと、台紙とピースの形・並び、複数の画面で共有するピースの描画を所有する。
- `features/collection/` はゲーム横断の集計・推移を所有する。
- `features/random-play/` は出題条件と候補の選択を所有する。
- `features/settings/` は設定UIとゲームの並び順を所有する。
- `features/error-reports/` は画面で起きた不具合と端末の種類の収集、残してよい項目と形、サーバーへの送信を所有する。
  - 残してよいものを変えるときは `docs/プロダクト/仕様/SPEC-011-不具合の報告.md` に従う。
- `components/` は複数の画面・ゲームで意味と操作を共有するUIと、`.claude/rules/game-structure.md` の「遊び方」が置き場所に決めた遊び方の共通の部品を所有する。
- `lib/` は機能固有の意味を知らない技術基盤を所有する。
- `lib/audio/` は音声の取得・復号・再生・音量保持を所有する。
- `lib/app-launch.ts` は共有起動ランタイムの限定例外として、タイトルの読み込み進捗・開始・終了・購読を所有する。
- `lib/feature-flags.ts` は限定例外として、機能を本番に出すか隠すかの一覧と、一覧に照らす判定を所有する。
  - フラグを足す・本番に出す・消すときは `frontend/README.md` の「フィーチャーフラグ」に従う。
- `frontend/worker/` は `/api/` の入口、本人の確認、記録・不具合・端末の種類を置く DB の読み書きと表の移行、人が DB に流す SQL を所有する。
  - 表・移行・接続先を変えるときは `frontend/README.md` の「API と記録の DB」に従う。
  - 人が流す SQL は `frontend/worker/operations/` に置く。
  - 人が流す SQL を足す・変えるときは、同じ変更で `docs/開発/記録DBの運用手順.md` も直す。
  - `frontend/worker/` の中は相対パスで参照する。
  - `src/` のモジュールは `@/...` で参照する。
  - `src/` と `frontend/worker/` の間の参照は、`frontend/worker/` から `src/` への向きにする。
- 領域をまたぐ参照は `frontend/scripts/dependency-rules.ts` で公開したモジュールと依存方向に従う。
- 新しい責務は所有範囲・公開契約・依存方向を定めてから階層を選ぶ。
- トップレベルの領域を新設するときは `docs/adr/README.md` の作成基準に照らして ADR の要否を判断する。
