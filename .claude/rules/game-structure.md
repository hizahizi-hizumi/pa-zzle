---
paths:
  - "frontend/src/games/**/*.{ts,tsx}"
  - "frontend/src/app/game-integration/**/*.{ts,tsx}"
  - "frontend/src/app/game-home/**/*.{ts,tsx}"
  - "frontend/src/views/*HomeView.tsx"
  - "frontend/src/components/HowToPlay*.{ts,tsx}"
  - "frontend/src/components/how-to-play-*.ts"
---

# ゲーム実装の標準構造

## 標準配置

同じ責務はゲームが違っても同じ名前・同じ位置に置く。
責務が存在しない要素を形だけ揃えるために作らない。

## 原則必須の責務

- `puzzle/`: パズルの状態、ルール、合法手、状態遷移を置く。
- `problem/problem.ts`: 1問を実際に遊ぶためのデータ契約を置く。
- `session/session.ts`: 1問に対する1回のプレイ状態、操作、経過事実を置く。
- `play/`: 問題供給、session、評価を組み合わせ、UIへプレイ状態と操作を提供する。
- `ui/`: ゲーム固有の表示とユーザー操作を扱う。
  - 結果画面はプレイ画面の内部ではなく `ui/result/` に置く。
- `display-name.ts`: 利用者に見せるゲーム名 `<GAME>_DISPLAY_NAME` を置く。
  - ゲーム名を出す所（盤面の読み上げ名を含む）はこれを参照し、ゲーム名を直書きしない。
- `difficulty.ts`: ゲームとしての難易度の分類方針を置く。
- `score.ts`: 完了したプレイの事実をゲーム固有の評価へ変換する。
- `problem-selection.ts`: 開始条件に合う問題を問題供給元と難易度方針から選ぶ。
- `play-record.ts`: ゲーム固有の完了事実を共通記録機能へ接続する。
  - 今の版の記録から結果画面に出す内容を作り直す `restore<Game>RecordedResult` も置く。
  - 結果の計算は `play/` の `create<Game>Result` をプレイ中と共用する。
- `play-attempt.ts`: 完了せずに離れたプレイの進み具合として記録する実測値を、`session/` から選ぶ。

これらを省略するのは、そのパズルの仕様上、当該体験を持たないと説明できる場合に限る。

## 記録

- 記録の identity は `<Game>RecordedProblemIdentity`（`games/problem-id.ts` の `RecordedProblemIdentity`）として生成器の版を問わず読み込み、記録一覧と自己ベストに残す。
- 採点に identity の生成条件を使うゲームは、その条件を `RecordedProblemIdentity` の型引数に書き、読めることを確かめる。
- 結果画面の作り直し（`restore<Game>RecordedResult`）は、今の版の記録で、今の生成器の identity のときだけ行う。
- 記録の payload の項目を足す・消す・意味を変えるときは `payloadVersion` を上げ、前の版の記録も読み続ける。
- 記録・試行・診断・location state など外部から読み戻した値は、`@/lib/type-guards` の型ガードと `isRecordObject` による絞り込みで確かめる。
  - 型ガードを各モジュールに書き写さない。

## 条件付きの責務

- `problem/generator.ts`: 実行時に問題を生成するゲームに置く。
  - 固定問題集や外部問題を選ぶだけなら置かない。
- `problem/difficulty-analysis.ts`: 問題から難易度判定用の特徴を導出するゲームに置く。
  - 難易度が問題データの既知情報なら置かない。
- `problem/generation/`: 問題生成・検証の内部でだけ使う解探索、手筋解析などを置く。
  - 通常プレイから直接参照しない。
- `diagnostics.ts`: ゲーム固有の内部診断を提供する場合に置く。
  - `games/diagnostics.ts` の `InternalDiagnosticFormat` を定義する。
  - snapshot の作成と読み戻しは共通の `createInternalDiagnosticSnapshot` / `parseInternalDiagnosticSnapshot` を使う。
  - 公開するのは `<Game>DiagnosticSnapshot` と `create<Game>DiagnosticSnapshot` だけで、読み戻しと問題の復元はテスト用に `_private` で公開する。
- `assets/`: ゲーム固有の静的資産がある場合に置く。
- `tutorial/`: チュートリアルを提供するゲームに置く。

## 問題契約

- `<Game>Problem` は、その1問を遊ぶために必要な情報だけを持つ。
- seed、生成器の版、生成条件、生成試行回数など再現用情報は `<Game>ProblemIdentity` として分離する。
- 問題に付随情報を添えた型は、役割で名前と置き場所を決める。
  - `<Game>IdentifiedProblem`（`problem/problem.ts`）: `problem` と `identity` だけを持つ。
  - `<Game>GeneratedProblem`（`problem/generator.ts`）: 生成器が返す問題。
    - 生成時の解析結果や下流で必要な派生情報を添える。
  - `<Game>PooledProblem`（`problem/problem-pool.ts`）: 問題集から復元した問題。
    - 問題集が持つ派生情報（作業の量、最短手数など）を添える。
    - 問題を含まない問題集項目の読み解き結果は `<Game>DecodedPoolEntry` と呼ぶ。
    - 図鑑に渡す問題の特徴（`<Game>ProblemFeatures` と、それを求める関数・軸）も、問題集の項目から求める派生情報としてここに置く。
      - 特徴の名前と値の書き方は表示なので `ui/problem-features.ts` に置く。
- `problem/problem.ts` は、今の生成器で扱える identity かを確かめる `isCurrent<Game>ProblemIdentity`、記録の identity として読めるかを確かめる `is<Game>RecordedProblemIdentity`、問題の形を確かめる `assert<Game>Problem` を置く。
- `session/` は問題を受け取るときに `assert<Game>Problem` で確かめる。
- 問題生成の乱数は `games/problem-seed.ts` の `ProblemRandom` で受け、並べ替えは `shuffleProblemValues` を使う。
- 解探索の手順や探索履歴は生成内部に閉じる。
  - 下流で必要なら `optimalMoveCount` のような意味のある派生値へ縮約する。
- `session/` は `<Game>Problem` に依存し、生成・診断専用情報を保持しない。

## 難易度

- 問題の特徴を求める処理と、その特徴を `1`〜`5` のレベル等へ分類するゲーム方針を分離する。
- 難易度の共通契約は `games/difficulty.ts` が所有する。
  - `<Game>Difficulty` は `DifficultyLevel` の別名にする。
  - レベルの一覧・parse・表示名、旧3段階の区分（`<Game>RecordedDifficulty` は `RecordedDifficulty` の別名）はゲームごとに定義しない。
- 分類関数は `DifficultyAssessment` を返す。
  - 状態は `classified`・`out-of-range`・`unsupported`・`invalid` だけを使う。
  - 起こらない状態は `never` にする。
  - どのレベルの組にも当たらない理由は `unlisted-combination` とする。
- 問題解析結果の状態名も `analyzed`・`unsupported`・`invalid` から選ぶ。
- レベルごとの基準表は `as const satisfies Record<<Game>Difficulty, …>` で書き、範囲は `NumericRange` と `isInNumericRange` で表す。

## プレイ評価

- `session/` は経過時間、手数、ミス、操作回数など評価元の事実を返す。
- スコアから称賛段階などの意味的な評価段階を決める処理はゲーム層に置く。
  - GAME-004 の段階基準は全ゲーム共通なので `result.ts` の `getGameResultLevel` を使う。
- 色、文言、演出など評価段階の視覚表現はUIが担当する。
- 複数ゲームで同じ意味を持つ契約は `frontend/src/games/` 直下へ置く。
- 共通モジュールは仕組みを一つにする。
  - 演出の時間・量、採点の係数など、ゲームの表現に属する値はゲームが渡し、共通モジュールに固定しない。
- `score.ts` の評価関数は `games/score.ts` の `PlayScore` を返す。
  - 評価項目は `ScoreItem` の名前を使う。
  - 満点は `ScoreMaximums` で結果画面に出す順に並べる。
- 速さは `games/score.ts` の `SpeedScoreRule` と `calculateSpeedScore` で採点する。
  - 各ゲームは `calculate<Game>SpeedScoreRule` と `calculate<Game>TimeDeltaMs` を置く。
  - 各ゲームは結果に `speedRule` と `timeDeltaMs` を含める。
- 時間の自己ベストは `time-delta-ms`（基準時間との差）で比べる。
- 今の採点規則で評価できない記録は記録一覧に残し、評価と自己ベストの値を `null` にする。
- 操作（待った・盤面を戻す・リセット・別の問題）と評価項目の呼び名は `games/play-vocabulary.ts` から使い、文字列で書かない。
- 結果画面の指標は `components/game-result-metrics.ts`、採点基準の文は `components/game-result-score-criteria.ts` で組み立てる。
- 数には単位を付け、採点基準の文は常体で書く。
- 丸めの注記は共通の結果画面が出す。
- 記録表示の指標は `features/records/ui/play-record-display.ts` の共通の指標表示を使う。
  - 自己ベストの改善量の書き方は指標表示の `formatImprovement` が持つ。

## session と play の共通契約

- `<Game>Session` は `games/session.ts` の `GameSession<Problem, PuzzleState>` にプレイの事実を足して作る。
  - 今の盤面は `puzzleState`、状態は `GameSessionStatus` で表す。
- 経過時間は `games/session.ts` の `getSessionElapsedMs`・`getClearedSessionElapsedMs` で求め、ゲームごとに作らない。
- session の操作は `<動詞><Game>Session<対象>` と名付ける。
- session の操作は新しい session を返す。
  - 受け付けない操作（プレイ中でない・成立しない）は受け取った session をそのまま返し、`null` を返さない。
  - 操作の結果を併せて返す操作も、受け付けないときは session を変えない結果を返す。
- 盤面を戻す `restart<Game>Session` は、`canRestart<Game>Session` が偽（盤面が初期状態、またはクリア後）なら何もせず、回数も数えない。
- 同じ問題の新しいプレイ（リセット）は `create<Game>Session(session.problem, startedAt)` で作る。
- 結果の事実は `get<Game>SessionResult(session)` がクリア時刻までで返す。
  - 評価に使う問題の事実は session の結果に含めず、`create<Game>Result` の引数として問題側から渡す。
- `use<Game>Play` は `games/play.ts` の `GamePlay` に、盤面を戻せるなら `RestartableGamePlay`、待ったがあるなら `UndoableGamePlay` とゲーム固有の値を足した `<Game>Play` を返り値型として注釈する。
- 進行は `GameProgress`、state の更新は `applyPlaySession`・`startPlaySession`・`completePlayClearAnimation`、表示する経過時間は `useSessionElapsedMs` を使う。
- 最初の問題と「別の問題」は `games/problem-selection.ts` の `selectProblemAvoiding` で選ぶ。
  - 「別の問題」は今の問題の ID（`createProblemId(problemIdentity)`）を避ける。
- リセットはプレイ中もクリア後も使える。
- `canUndo`・`canRestart` はプレイフックが返し、UI は合成せずそのまま使う。

## プレイ画面と結果画面の共通契約

- `ui/<Game>Play.tsx` の props は `games/play.ts` の `GamePlayScreenProps<Difficulty, Result>` に、盤面を戻せるなら `RestartableGamePlayScreenProps`、待ったがあるなら `UndoableGamePlayScreenProps` と、ゲーム固有の値・操作を足して作る。
- `ui/result/<Game>ResultScreen.tsx` の props は `GamePlayResultScreenProps<Difficulty, Result>` で作る。
- 難易度は値で受け取り、表示名は UI が決める。
- ゲーム固有の地は `ui/<Game>Ground.tsx` の `<Game>Ground` に置き、プレイ画面とチュートリアルにだけ渡す。
- プレイ画面は `components/GamePlayFrame.tsx` にゲーム固有の地（`background` に `<Game>Ground`）、盤面（`main`）、ゲーム固有の操作（`footer`）を渡して作り、外枠・ブランドの帯・見出し・遊び方とチュートリアルの開閉・結果画面への切り替えを各ゲームで書かない。
- 見出しの計測値は `PlayHeaderMetric` の回数（`count`）と経過時間（`elapsed-time`）で渡し、書式・行の分け方は共通部品に任せる。
- プレイで変わらない問題そのものの条件（例: 詰将棋の「5手詰」）は、数え上げる回数と混同しないよう `problem-fact` の文言で渡す。
- 回数の桁の確保は共通部品の既定に任せ、変えるときは `reservedDigits` で渡す。
- 盤面は `progress` が `playing` の間だけ操作を受け付け、受け付けないことを `interactionDisabled` で受け取る。
- 操作の callback props は、タップ・キーボードなどの入力手段ではなく操作の意味で名付ける。

## クリア演出

- クリア演出は `@/lib/motion` の `playAnimations` で再生し、完了を通知する。
  - 演出の中身と長さ、完了の決め方（`completion`）、動きを減らす設定と動かせない環境で完了するまでの時間（`reducedMotionHoldMs`・`unanimatedHoldMs`）はゲームが渡す。
- 演出の完了を受け取る盤面の props は `onClearAnimationComplete` とする。
- 演出の層はプレイ画面の中に描き、`document.body` へ portal しない。
  - 重なり順はプレイ画面の中の値で表す。

## 効果音

- ゲームの効果音は題材から作った音声ファイルを `assets/` に同梱し、`@/lib/audio/sound-effects` の `playSound` で鳴らす。
  - 音の中身をコードで合成しない。
- 回数の多い操作の音には `REPEATED_SOUND_VARIATION` を渡す。
- 音声ファイルは FLAC にする。
- プレイ画面は、盤面操作の音を `games/play-sound-effects.ts` の `useOperationSound` で、プレイフックが返す `id` 付きの操作の知らせから鳴らす。
- クリア音は `useClearSound` で完成演出の始まりに鳴らす。
- 動きを減らす設定では、不成立の動きが出ず画面が何も変わらない操作の音と、完成演出が無くすぐ結果へ進むときのクリア音を鳴らさない。
  - 完成した盤面を保持して見せるゲームだけ、その姿に合わせたクリア音を `useClearSound` へ渡す。
- 結果を受け取る瞬間の報酬の音はアプリが `usePlayableGame` で鳴らすので、ゲームは鳴らさない。
- ゲームを選ぶ・プレイを始める音はアプリの共通部品が `@/components/app-decision-sound` で鳴らすので、ゲームは鳴らさない。
- BGM はプレイ中の曲も含めてアプリが画面ごとに `@/app/shell/app-background-music` で流すので、ゲームは BGM を流さない。

## チュートリアル

- `tutorial/tutorial.ts` に、`games/tutorial.ts` の `Tutorial` を満たす `<game>Tutorial`（例: `takuzuTutorial`）を置く。
- 盤面の遷移は `puzzle/` の関数で求める。
- 本番と同じ盤面の反応と見え方が要るときは、`session/` の関数で求める。
- 経過時間と回数を使わない。
- 画面は `ui/<Game>Tutorial.tsx` に置く。
- `<game>Tutorial` は `games/tutorial.ts` の進行関数で進め、`@/components/TutorialOverlay` に渡す。
- 盤面操作の音とクリア音は、プレイ画面と同じゲームの効果音のフックで鳴らす。
- 解き終えたら本番と同じクリア演出を見せる。
- クリア演出の完了で `completeTutorial` を呼ぶ。
- 印と合図は `@/components/TutorialCue`、覆いから抜く所は `@/components/TutorialSpotlight` だけで描く。
- 盤面部品は印・合図・抜く所を任意の props で受け取り、受け取らないときは本番と同じに描く。
- ゲームのホームへは `views/<Game>HomeView.tsx` から `GameHomeScreen` の `renderTutorial` で、プレイ画面へは `ui/<Game>Play.tsx` から `GamePlayFrame` の `renderTutorial` で渡す。

## 遊び方

- 遊び方は `@/components/HowToPlayOverlay` で作る。
- `@/components/HowToPlayDialog` で作った遊び方は、GAME-007 に合わせて作り直すときに `HowToPlayOverlay` へ移す。
- 画面は `ui/<Game>HowToPlayDialog.tsx` に置く。
- 遊び方の中だけで使う図・盤面のデータ・例の状態は `ui/<Game>HowToPlayDialog/` に置く。
- 図のマス・駒・知らせの印は、本番の盤面部品の見た目を使う。
- 押す所の手がかりなど、本番の盤面に重ねて描ける遊び方だけの見せ方は、図の props で受け取る。
- 盤面部品の中を変えないと作れない遊び方だけの見せ方と振る舞い（見せる列、指のスクロールを止める範囲など）は、本番の盤面部品の任意の props で受け取り、受け取らないときは本番と同じにする。
- 例の遷移と判定は `puzzle/` の関数で求める。
- 例に本番と同じ盤面の反応と見え方が要るときは、`session/` の関数で求める。
- 例では経過時間と回数を使わない。
- 例の盤面操作の音は、プレイ画面と同じゲームの効果音のフックで鳴らす。
- ゴールの盤面のクリア演出は、本番のクリア演出の部品を使う。
- 採点の満点は `score.ts` の `<GAME>_SCORE_MAXIMUMS` から出す。
- 2つ以上のゲームが使う遊び方の並べ方と見せ方は、`frontend/src/components/` の `HowToPlay` で始まる共通の部品と `how-to-play-` で始まるモジュールに置く。
- 共通の部品に足す props は任意で受け取る。
- ゲームのホームへは `views/<Game>HomeView.tsx` から `GameHomeScreen` の `renderHowToPlayDialog` で、プレイ画面へは `ui/<Game>Play.tsx` から `GamePlayFrame` の `renderHowToPlayDialog` で渡す。
- 遊び方とチュートリアルを開く画面（`views/GameHowToView.tsx`・`views/GameTutorialView.tsx`）へは、`app/game-integration/game-guide.tsx` に `<Game>HowToPlayDialog` と `<Game>Tutorial` を登録して渡す。

## 依存方向

- `puzzle/`・`problem/`・`session/`・`tutorial/`・`play/` とゲーム共通契約の依存方向は、層を決める・変えるときに `frontend/scripts/dependency-rules.ts` を読んで確かめる。
- `score.ts` は評価に必要な事実の契約とゲーム共通契約へ依存できるが、`play/`、`ui/` を知らない。
- `ui/` は `play/`・`tutorial/` と表示に必要な読み取り専用の契約へ依存できる。
  - 遊び方の例は `puzzle/`・`session/` の関数を使える。
  - 問題生成、session更新、採点規則を実装しない。
- `play-record.ts`、`play-attempt.ts`、`diagnostics.ts` は接続先と必要なゲーム内部契約へ依存できるが、通常プレイから逆依存させない。
- 依存規則に例外を足す前に責務の配置を見直す。

## ゲーム直下

- ゲーム直下には `display-name`、`difficulty`、`score`、`problem-selection`、`play-record`、`play-attempt`、`diagnostics` のようなゲーム全体の責務だけを置く。
- `hooks`、`services`、`utils`、`manager`、`game` のような実装方式・汎用箱で責務を分類しない。
- 1責務が複数ファイルへ成長した場合は、責務名を保った同名ディレクトリへ分割する。

## ゲームとアプリの接続

- 選択・記録・結果画面のゲームの一覧と並び順は `app/game-integration/game-catalog.ts` の `gameCatalog` から取り、複製しない。
- 履歴を置き換える必要がある戻り遷移は、`app/game-integration/game-navigation.ts` の遷移に `replacesHistory` を指定する。

## ゲームを追加するとき

1. `games/<game>/` を標準配置で実装する。
2. `app/game-integration/<game>/` に `Playable<Game>.tsx`、`Recorded<Game>Result.tsx`、`<game>-catalog-entry.tsx` を置き、`game-catalog.ts` の並びへ加える。
3. `pages/puzzles/<game>/` と、そのルートの View（ゲームのホーム・プレイ）を置く。
   - ゲームのホームは `pages/puzzles/<game>/index.tsx` に置き、`pages/puzzles/[game]/` の動的ルートにまとめない。
4. 問題集を持つゲームは、生成スクリプト `frontend/scripts/generate-<game>-problem-pool.ts`（`--verify` で全問を再検証できる）と `package.json` の scripts を置き、`frontend/biome.json` の `files.includes` で `problem-pool.json` を除外する。
