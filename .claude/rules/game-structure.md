---
paths:
  - "frontend/src/games/**/*.{ts,tsx}"
  - "frontend/src/games/*/assets/sounds/**"
  - "frontend/src/app/game-integration/**/*.{ts,tsx}"
  - "frontend/src/app/game-home/**/*.{ts,tsx}"
  - "frontend/src/views/Game{Home,Play,HowTo,Tutorial,Performance}View.tsx"
  - "frontend/src/views/GameHomeView/**/*.tsx"
  - "frontend/src/views/PlayResultView.tsx"
  - "frontend/src/components/HowToPlay*.{ts,tsx}"
  - "frontend/src/components/HowToPlay*/**/*.{ts,tsx}"
  - "frontend/src/components/how-to-play-*.ts"
  - "problem-pools/*/generate.ts"
---

# ゲーム実装の標準構造

## 標準配置

- ゲームは `@/games/takuzu/` を手本に、同じ配置・同じ名前・同じ共通の契約で作る。
  - マスの線・選択の面・数や文字のキー・切り替えのボタンは takuzu に無いので、`@/games/nanpure/` を手本にする。
- 手本にある責務は、そのパズルの仕様にその体験が無いときと、「条件付きの責務」の条件に当たらないときだけ省く。
- ディレクトリとファイルは、中に実装を持つときだけ置く。
- ゲーム直下にはゲーム全体の責務だけを置く。
- 1責務が複数ファイルへ育ったら、責務名を保った同名ディレクトリへ分ける。

## 条件付きの責務

- `problem/generator.ts` と `problem/generation/` は、問題を生成するゲームにだけ置く。
- `problem/difficulty-analysis.ts` は、問題から難易度判定用の特徴を導くゲームにだけ置く。

## 共通の契約

- `@/games/` 直下・`@/components/`・`@/lib/`・`@/features/records/`・`@pa-zzle/shared/` に共通のものがある責務はそれを使う。
  - どの責務に共通のものがあるかは、手本がそれらから import するモジュールで確かめる。
  - 盤・盤の下の操作・見出しの操作は、手本が使わないものも含めて、`@/components/` の `Play*`・`play-*`・`UndoButton.tsx`・`touch-tap.ts` から探す。
- 2つ以上のゲームで同じ意味を持つ契約は `@/games/` 直下へ置く。
- `@/games/` 直下のモジュールは仕組みだけを持ち、採点の係数のようなゲームの表現に属する値はゲームから受け取る。
- 利用者に見せるゲーム名（盤面の読み上げ名を含む）は `display-name.ts` の `<GAME>_DISPLAY_NAME` から出す。

## 依存方向

- `puzzle/`・`problem/`・`session/`・`tutorial/`・`play/` とゲーム共通の契約の依存方向は、層を決める・変えるときに `frontend/scripts/dependency-rules.ts` で確かめる。
- `score.ts` は、評価に要る事実の契約とゲーム共通の契約にだけ依存する。
- `ui/` が依存するゲームの中のものは、`play/`・`tutorial/`・`puzzle/`・`session/`・`problem/problem.ts`・`problem/problem-pool.ts`・`problem/difficulty-analysis.ts`・`difficulty.ts`・`score.ts`・`play-record.ts`・`diagnostics.ts`・`display-name.ts`・`assets/` だけにする。
  - 問題生成・session の更新・採点規則は `ui/` の外に置く。
- `play-record.ts`・`play-attempt.ts`・`diagnostics.ts` は接続先と要るゲーム内部の契約に依存し、`puzzle/`・`problem/`・`session/`・`tutorial/`・`play/` からは依存させない。

## 問題契約

- `<Game>Problem` は、その1問を遊ぶのに要る情報だけを持つ。
- seed・生成器の版・生成条件・生成試行回数など再現用の情報は `<Game>ProblemIdentity` に分ける。
- 生成器は乱数を `@/games/problem-seed` の `ProblemRandom` で受け、identity から同じ問題を作れるようにする。
- 生成手順を変えて同じ identity から別の問題が生成されるようになるときは、生成器の版を上げる。
- 解探索の手順や探索履歴は `problem/generation/` の中に閉じる。
  - 下流で要るときは `optimalMoveCount` のような意味のある派生値へ縮約して渡す。
- `problem/generation/` を参照するのは、`problem/`・`difficulty.ts`・`diagnostics.ts`・テストと、`problem-pools/` のスクリプトだけにする。
- `session/` は `<Game>Problem` に依存し、生成・診断のための情報を持たない。

## 難易度

- 問題の特徴は `problem/difficulty-analysis.ts` で求め、レベルへの分類は `difficulty.ts` に置く。
- `DifficultyAssessment` の型引数で、そのゲームで起こらない状態は `never` にする。
- どのレベルの組にも当たらない理由は `unlisted-combination` とする。
- 問題解析結果の状態名は `analyzed`・`unsupported`・`invalid` から選ぶ。
- レベルごとの基準表は、`@/games/bridges/difficulty.ts` に倣い、`as const satisfies Record<<Game>Difficulty, …>` で書き、範囲は `NumericRange` で表す。

## session と play

- session の操作は新しい session を返す。
  - 受け付けない操作は、受け取った session をそのまま返す。
  - 操作の結果を併せて返す操作も、受け付けないときは session を変えない結果を返す。
- 盤面を戻す操作は、盤面が初期状態のときとクリア後は何もせず、回数も数えない。
- session の結果は、クリア時刻までの事実を返す。
- 評価に使う問題の事実は session の結果に含めず、`create<Game>Result` の引数として問題側から渡す。
- 途中の状態として保存する項目の形か意味を変えても、前の版で保存した値を `@/games/play-state-persistence` の `restorePlayState` が受け入れるときは、始めたときの状態か `createHistoryEntry` の1手分に現れる項目のうち、変えた所を含むいちばん内側の項目の名前を変える。
  - その項目が `@/games/session` の `GameSession` の項目のときは、名前を変えず、中身を新しい名前の項目を持つオブジェクトで包む。

  ```
  OK:
  - `editingCell`（始めたときは `null`）の中身を変え、`editingCell` の名前を変える
  NG:
  - `editingCell` の中の `cellIndex` の名前だけを変える
  ```

- `canUndo`・`canRestart` はプレイフックが返し、UI は合成せずにそのまま使う。

## プレイ画面と結果画面の共通契約

- 背景・線・遊ぶ人が入れた物の3色と、計算で決まる色の上書きは `ui/<game>-ground-design.ts` に置く。
  - 色を決める・変える前に `PUZZLE-DESIGN.md` の「色の決め方」を読む。
- ゲーム名・ピクトグラム・色は `ui/<game>-game-identity.ts` の `<game>GameIdentity` にまとめ、`GamePlayFrame`・`TutorialOverlay`・`HowToPlayOverlay` の `game` と、カタログエントリの `identity` に渡す。
- 背景は `GamePlayFrame`・`TutorialOverlay` と、遊び方の例の面（`HowToPlayExamplePanel`）に任せる。
  - 遊び方のゴールの盤面のように例の面の外に置く図の下にだけ、ゲームの側で `bg-play-ground` を敷く。
- プレイで変わらない問題そのものの条件（例: 詰将棋の「5手詰」）は、数え上げる回数と分けて `problem-fact` の文言で見出しに渡す。
- 盤面は `progress` が `playing` の間だけ操作を受け付け、受け付けないことを `interactionDisabled` で受け取る。
- クリア演出の層はプレイ画面の中に描く。
  - 重なり順はプレイ画面の中の値で表す。
- 採点基準の文は常体で書く。
- 丸めの注記は `@/components/GameResultScreen` に任せる。

## プレイ評価

- `session/` は経過時間・手数・ミス・操作回数など評価の元になる事実を返す。
- スコアから称賛段階などの評価段階を決める処理はゲーム層に置く。
- 色・文言・演出など評価段階の見せ方は UI に置く。
- `<GAME>_SCORE_MAXIMUMS` の項目は、結果画面に出す順に並べる。
- 操作と評価項目の呼び名は `@/games/play-vocabulary.ts` から取る。

## 記録

- ゲームと `@/app/game-integration/` で外部から読み戻す記録・試行・診断・location state の値は、`@pa-zzle/shared/type-guards` の型ガードで確かめる。
- 記録の identity は、生成器の版を問わず `RecordedProblemIdentity` として読み込み、記録一覧と自己ベストに残す。
- 採点に identity の生成条件を使うゲームは、その条件を `RecordedProblemIdentity` の型引数に書く。
  - 記録からその条件を読めることをテストで確かめる。
- 結果画面の作り直し（`restore<Game>RecordedResult`）は、今の版の記録で、今の生成器の identity のときだけ行う。
- 作り直しでの結果の計算は、`play/` の `create<Game>Result` をプレイ中と共用する。
- 今の採点規則で評価できない記録は記録一覧に残し、評価と自己ベストの値を `null` にする。
- 時間の自己ベストは基準時間との差（`time-delta-ms`）で比べる。
- 記録の payload の項目を足す・消す・意味を変えるときは `payloadVersion` を上げる。
- 前の `payloadVersion` の記録も読み続ける。

## 効果音

- ゲームの効果音は、題材から作った音声ファイルを `assets/sounds/` に同梱して鳴らす。
- 音声ファイルは FLAC にする。
- 回数の多い操作の音には `@/lib/audio/sound-effects` の `REPEATED_SOUND_VARIATION` を渡す。
- 動きを減らす設定では、不成立の動きが出ず画面が何も変わらない操作の音を鳴らさない。
- 動きを減らす設定では、完成演出が無くすぐ結果へ進むときのクリア音を鳴らさない。
  - 完成した盤面を保持して見せるゲームだけ、その姿に合わせたクリア音を `useClearSound` へ渡す。
- ゲームを選ぶ・プレイを始める決定の音は `@/components/app-decision-sound` に任せる。

## チュートリアルと遊び方

- 盤面の遷移と判定は `puzzle/` の関数で求める。
  - 本番と同じ盤面の反応と見え方が要るときは、`session/` の関数で求める。
- 経過時間と回数を使わない。
- 盤面操作の音とクリア音は、プレイ画面と同じゲームの効果音のフックで鳴らす。
- チュートリアルを解き終えたときと、遊び方のゴールの盤面を1手ずつ見せた終わりには、本番のクリア演出の部品でクリア演出を見せる。
  - 1手ずつ見せない遊び方のゴールの盤面は、`@/components/HowToPlayGoalCrossFade` で完成の盤面へ替える。
- 盤面部品の中を変えないと作れない見せ方と振る舞い（チュートリアルの印・合図・覆いから抜く所、遊び方の見せる列・指のスクロールを止める範囲など）は、本番の盤面部品の任意の props で受け取り、受け取らないときは本番と同じに描く。

### チュートリアル

- 置き場所は、手本の `@/games/takuzu/tutorial/tutorial.ts`・`@/games/takuzu/ui/TakuzuTutorial.tsx` に倣う。
- クリア演出の完了で `completeTutorial` を呼ぶ。

### 遊び方

- 置き場所は、手本の `@/games/takuzu/ui/TakuzuHowToPlayDialog.tsx`・`@/games/takuzu/ui/TakuzuHowToPlayDialog/` に倣う。
- 図のマス・駒・知らせの印は、本番の盤面部品の見た目を使う。
- 押す所の手がかりなど、本番の盤面に重ねて描ける遊び方だけの見せ方は、図の props で受け取る。
- 採点の満点は `score.ts` の `<GAME>_SCORE_MAXIMUMS` から出す。
- 遊び方の層・例の面・判定・添える言葉など、盤面の外の並べ方と見せ方は、1つのゲームだけが使うものも、`@/components/` の `HowToPlay` で始まる共通の部品と `how-to-play-` で始まるモジュールに置く。
  - 共通の部品に足す props は任意で受け取る。

## ゲームとアプリの接続

- 履歴を置き換える戻り遷移は、`@/app/game-integration/game-navigation.ts` の遷移に `replacesHistory` を指定する。
- ホーム・プレイ・遊び方・チュートリアル・成績・結果の画面の、ゲームごとの違いは `@/app/game-integration/` の登録から受け取る。
  - 問題集・記録・結果の画面は `@/app/game-integration/<game>/<game>-catalog-entry.ts` に `createGameCatalogEntry` で書き、`@/app/game-integration/game-catalog.ts` に登録する。
  - プレイ画面・遊び方・チュートリアルは、`@/app/game-integration/game-screens.tsx` に `Playable<Game>`・`<Game>HowToPlayDialog`・`<Game>Tutorial` を登録する。
  - 1つのゲームだけが持つ動きは、登録の任意の項目で表す。
- 結果を受け取る瞬間の報酬の音は `@/app/game-integration/playable-game.tsx` の `usePlayableGame` に任せる。

## ゲームを追加するとき

1. `@/app/game-integration/<game>/` を手本の `@/app/game-integration/takuzu/` と同じ形で置く。
2. 「ゲームとアプリの接続」に従って登録する。
3. `@/lib/feature-flags.ts` に、`frontend/README.md` の「フィーチャーフラグ」の「ゲームを足す」に従ってゲームの行を足す。
4. 問題集を持つゲームは、生成スクリプトを `.claude/rules/source-ownership.md` の「`problem-pools/`」に従って置く。
   - 生成スクリプトは `--verify` で全問を再検証できるようにする。
