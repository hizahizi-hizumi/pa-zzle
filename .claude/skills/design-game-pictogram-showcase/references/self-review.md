# 人間提示前のセルフレビュー

`/design-game-pictogram-showcase` の候補を人間へ見せる前に通す品質ゲート。
役割は次の 2 つに限る。

- 候補が manifest で宣言した狙い（`aim_play` / `aim_payoff`）を実表示サイズで実現しているか、C が生まれているか、D を侵していないかを確かめる
- 受け口の契約違反、実装破綻、未完成状態を人間レビューへ持ち込まない

候補同士の A/B の優劣は比べない。
どの方向が良いかは人間が決める。

## 1. レビュー方法

`DESIGN.md` の「ゲームピクトグラム」と「動き」を確認し、次の 2 段で観察する。

### 1.1 観察スクリプトで描画した姿を測る

```sh
node .claude/skills/design-game-pictogram-showcase/scripts/observe_animation.cjs \
  --manifest path/to/manifest.json --out /tmp/pictogram-showcase-<game>/observe --pixels \
  --filmstrip --webkit [--overlap '<動く対象のセレクタ>|<他の対象のセレクタ>' ...]
```

スクリプトは Playwright をリポジトリ直下の `scripts/playwright-load.cjs` で読み込む（探す場所はそのファイルの冒頭）ので、`NODE_PATH` は要らない。
見つからなければ、エラーに出る探した場所を見て `PLAYWRIGHT_NODE_PATH=<playwright を含む node_modules>` を付ける。
全オプションは `--help`。

各候補を単独のページにヒーロー 177px / 138px（再生）と一覧 46px で描画し、次を報告する。
`observe-report.json` と、開始・終点・静止状態のスクリーンショットを `--out` に書く（ダーク側は `-dark-` 付きの名前）。
違反があれば `FAIL` と終了コード 1、人間の判断が要るものは `WARN`、目安との比較は `NOTE`。
manifest の `playback` が `cut` / `rest-cut` / `seam` でない候補と、`infinite` でない animation は `FAIL` にする。
テーマの色は `frontend/styles/globals.css` の `:root` / `.dark` から読み、アプリのトークン（`--background` 等）もアプリと同じくページに定義する。
ダークはアプリと同じく `<html class="dark">` で描く。

| 項目 | テーマ | 内容 |
|---|---|---|
| 静止状態との一致 | ライト/ダーク | 再生属性なしの姿（静止状態）と、各 animation を 1 周目の 100% 直前へ移した姿を、全要素の computed style（transform、opacity、fill、stroke、d など）で比べる。`seam` と `rest-cut` は 0%（各 animation の遅延の終わり）も比べる。祖先を含めて見えない要素（opacity 0、`display: none` 等）は両方で見えなければ比べない |
| 動きを減らす設定 | ライト/ダーク | `reducedMotion: 'reduce'` でアニメーションが 0 件、姿が静止状態と一致するか |
| `cut` の止まりと間 | ライト | 1 周目（遅延の後）を時刻を止めて測った止まり（`hold`）と開始の間（`start beat`）、1 周の静止割合（`still ratio`、周期は `animation-duration`）。0% が静止状態と同じなら `FAIL` |
| `rest-cut` の止まりと切り替え | ライト | 1 周目を時刻を止めて測った、開始の間（`start beat`）、見せ場の後の止まり（`payoff hold`）、静止状態への切り替えにかかる時間（`switch`。止まりの最後の姿から静止状態の最初の 1ms まで）、周の終わりの静止状態（`closing rest`）、止まった姿から静止状態へ切り替わる回数（`switches`。動きの途中で静止状態と同じ姿を通るのは数えない）。切り替えのまわりは 1ms 刻みで測るので、1ms までの差は許す。周期と遅延が animation で揃っていない、`closing rest` が 600ms 未満、`switch` が 1 フレーム（約 16.7ms）を超える、`switches` が 1 でないなら `FAIL`。`payoff hold` が 1.5〜2.5 秒の外なら `WARN` |
| 実フレーム | ライト | SVG を挿入した瞬間から requestAnimationFrame で毎フレームの姿を記録する（`cut` と `rest-cut` は `--cycles`（既定 3.3）周ぶん）。遅延中の要素が、開始の姿（0%）と違うのに静止状態を見せていれば `FAIL`（`backwards` / `both` の付け忘れ）。`cut` で開始の姿が静止状態と違うのに最初のフレームが静止状態なら `FAIL` |
| `cut` の切り替え | ライト | 周の境界（基準 animation の `currentIteration` が増えたフレーム。遅延があってもずれない）ごとに、直前フレームが静止状態（S）、直後が 0% の姿（P0）か、その間に途中のフレームが何枚あるかを報告する。直前が S でない、途中のフレームがあるなら `FAIL`。直後が P0 でなければ開始の間が無いと `NOTE` |
| `rest-cut` の実フレーム | ライト | 見せ場の後の止まりの姿（H）から静止状態（S）へ入るフレームを切り替えとして、途中のフレームの枚数と止まりの長さを報告する。途中のフレームが 1 枚なら、1 フレーム以内に並べた 2 つの keyframe の間にフレームが描かれたものとして `NOTE`。周の終わりの静止状態へ H から直接（途中のフレーム 1 枚まで）入っていない、周の境界の直前が S でないなら `FAIL` |
| アプリの再生の入口 | ライト | `cut` と `rest-cut` で、アプリと同じく keyframe の値から求めた周の終わりの静止区間の頭と、選んだときの再生の入口、見た目の静止区間の頭を出す。入口が見た目から求めた入口より 10ms を超えて遅ければ `WARN`（見えない要素の keyframe の値が静止区間で変わっている）。`cut` で入口が周の終わりになり、選んだ瞬間に開始の姿を見せるなら `FAIL` |
| viewBox | ライト | 1 周を 20ms ごとに止め、見えている図形（線幅込み、切り抜きの外側は数えない）と viewBox の端の最小余白（`min viewBox margin`）。負ならはみ出しで `FAIL` |
| 速度の連続性 | ライト | 動く図形ごとに外接矩形の四隅と中心の画面座標（`getScreenCTM`、CSS の transform を含む）を 2ms ごとに時刻を止めて読み、隣り合う速度の差をその図形のピーク速度で割った値（`worst jump`）を出す。`--smooth-threshold`（既定 0.15）を超えた図形を `WARN` にする。`<text>` は外接矩形が描画の大きさに応じて画素単位で変わるため、最初に見えた外接矩形を transform で動かした位置で測る（字の大きさ自体の変化は測らない）。`cut` は 1 周（切り替えは除く）、`seam` は継ぎ目をまたいで、`rest-cut` は周の途中の切り替えを除き、周の境界をまたいで走査する |
| 重なり（任意） | ライト | `--overlap 'A|B'`（全候補）か manifest の候補の `overlap`（その候補だけ）があるとき、1 周を 20ms ごとに止め、A と B の見えている図形の外接矩形（線幅の届く範囲まで広げる）が交わる範囲を 1px 格子で図形の内側判定（塗りが `none` でなければ `isPointInFill`、線が `none` でなければ computed の線幅と transform の拡縮を反映した `isPointInStroke`。`<text>` は外接矩形で近似し `NOTE` を出す）し、重なりの面積（viewBox 単位²）の最大と時刻を出す。0.25 以上なら `WARN` とその時刻のスクリーンショット（`<id>-overlap-<n>.png`）。`--clearance 'A|B[|最小]'`（manifest の候補の `clearance` も同じ）では A と B の外縁（線幅込み）の最小余白（viewBox 単位、交差なら負）を 1 周の走査と静止状態で出し、最小（既定 0.5）未満なら `WARN` とスクリーンショット（`<id>-clearance-<n>.png`） |
| 大きさと位置 | ライト | 静止状態の見えている図形の外接矩形（線幅込み、viewBox 単位）と中心・下端。`base_pictogram` との中心のずれと大きさの比、他ゲームの `pictogram.svg` の中央値との大きさの比と中心・下端の中央値を出す（判定はしない。読み方は `references/motion.md` の 5 節） |
| インク量 | ライト | 一覧 46px の静止状態の塗りと線の被覆率（`ink coverage`）。白黒版との比、他ゲームの白黒版の中央値との比と範囲。範囲を外れたら `NOTE` |
| フィルムストリップ（任意） | ライト | `--filmstrip` を付けたとき、SVG を挿入した瞬間からヒーロー 138px を実時間で連続して撮り（間隔は `--filmstrip-interval`、既定 100ms）、アニメーションの時刻を添えて 1 枚に並べる（`<id>-filmstrip.png`）。1 周と周の境界の後まで撮る |
| WebKit（任意） | ライト/ダーク | `--webkit` を付けたとき、WebKit を起動できれば静止状態と終点のスクリーンショット（`<id>-webkit-*.png`）、終点と静止状態の computed style の差（あれば `WARN`）、`pageerror`（`FAIL`）。起動できなければ `NOTE: WebKit was not checked` |
| エラー | 全ページ | `pageerror` / `console.error` |

`--pixels` を付けると、終点（100% 直前）と静止状態のスクリーンショットの画素差もテーマごとに出す。
アニメーション対象の要素は合成レイヤーでラスタライズされるため、computed style が一致していても輪郭の縁に画素差が出る（177px の 1 候補で全体の 4% 程度まで、チャンネル差の最大 70〜85 前後）。
動く要素の輪郭が長いほど多い。
判定は computed style の一致で行い、画素差は縁以外（面の色、図形の位置）に出ていないかをスクリーンショットで見るために使う。
4% を大きく超えるなら、縁以外に差が出ていないかを特に確かめる。

報告の読み方:

- 実フレームの `hold` / `start beat` は、時刻を止めて測った値より最大 2 フレーム（約 33ms）短く出る
  - 境界の直後のフレームは境界から 0〜1 フレーム遅れて描かれ、間の最後のフレームも次の変化の手前のフレームになるため
  - 例: 開始の間 300ms が実フレームでは 283ms
  - 目安との比較は時刻を止めて測った値で行う
- 速度の急変の `WARN` は、同じ時刻（±4ms）に急変した図形をまとめて 1 行で出す（`speed jump at <時刻>: <n> shapes at once, worst ...`）
  - 複数の図形が同時に急変していれば、1 つの区間の継ぎ目がそれらを一緒に動かしている（同じ原因）ことが多い
  - 時刻ごとに 1 つの原因として判断する
- 速度の急変は、衝突（落ちた物が止まる）、出現・消失、意図して速度を上げて始まる動きでも出る
  - 報告の時刻をギャラリーの時刻スライダーで止め、意図した不連続か区間の継ぎ目のかくつきかを判断し、`notes` に書く
  - 区間ごとのイージングで書いた滑らかな動きは 0.05 未満（多くは 0.02〜0.04）に収まる
    - この値は動きの長さに依存し、短く速い動き（数百 ms の移動・拡縮）では 0.06〜0.09 まで大きく出る
- `<text>` だけに速度の急変が出るなら、`<text>` を含む要素を `transform-box: fill-box` で拡縮・回転していないかを見る（`references/motion.md` の 8 節）
- 重なりのセレクタは SVG 内のクラスや構造で書く
  - 動く対象と、それが近づく対象を組にする
    - 例: 動く要素 `.pz-<game>-moving` と盤の他の要素 `.pz-<game>-board` なら `--overlap '.pz-<game>-moving|.pz-<game>-board'`
    - 同じクラスの中で 1 つだけが動くなら、動く方に別のクラスを足して分けるか、兄弟結合子（`'.pz-<game>-moving|.pz-<game>-moving ~ .pz-<game>-cell'`）で残りを指す
  - B 側から A 側の図形は除かれる
  - 全要素が時間差で動くなど、動く側と相手側が同じ集合なら、同じセレクタを両側に書く（`'.pz-<game>-tile|.pz-<game>-tile'`）
  - セレクタに当たる要素どうしを調べ、同じ要素の中の図形どうし（駒の枠とその数字など）と入れ子の要素どうしは調べない
  - 接触を意図した組（手渡し、着地）も出るため、スクリーンショットで判断する
- 候補ごとに動く対象が違うなら、組を manifest の候補の `overlap` / `clearance`（`references/review.md` の 1 節）に書く
  - `--overlap` / `--clearance` は全候補に効く
- `ink coverage` の `NOTE` は判定ではない
  - 比較列で重さが突出していないかを見る合図にする（`references/motion.md` の 5 節）
- `NOTE: WebKit was not checked` が出たら、Safari での表示を確かめていないことを `self-review.json` の `notes` と人間への報告に書く
  - `references/motion.md` の 7 節の書き方のうち、`check_animation.py` は色の記法を `WARN`、入れ子の CSS を `FAIL` にする
    - `d` のアニメーションと相対色は検査しないので目で確かめる

### 1.2 ギャラリーで狙いと見た目を見る

`scripts/make_review_gallery.py --audience self` で作ったギャラリーを実ブラウザで開く。
ギャラリーは候補ごとに隔離した iframe の中で次を並べる。

- ヒーロー 177px / 138px: 祖先に `data-pictogram-motion="play"` を付けて再生
- 一覧選択中 56px / 46px: 属性なしで静止
- 一覧選択中サイズで他ゲームの白黒ピクトグラムと並べた比較列
- 上記をライト/ダーク両方で表示（`--game-pictogram-strong` / `--game-pictogram-soft` と背景はアプリの値、ダーク側は祖先に `.dark` クラスを付ける）

同じ SVG が 1 文書に複数インライン展開されるため、同時 2 表示の干渉もこの状態で確認できる。

実ブラウザは次の手段で開く。

- Claude Code 環境: まず `scripts/check_gallery.cjs` でギャラリーを開き、崩れを機械的に確かめる
  - `pageerror` / `console.error`、横方向のはみ出し、`<img>` の読み込み失敗（人間用）、時間とともに変化しないヒーロー（人間用で、数フレームを撮って比べ、`--motion-window`（既定 7000ms）の間に変化しなければ動いていない）、iframe の高さと中身のずれ（セルフレビュー用）を `FAIL` にし、全体のスクリーンショットを撮る

  ```sh
  node .claude/skills/design-game-pictogram-showcase/scripts/check_gallery.cjs /tmp/pictogram-showcase-<game>/self-review.html
  node .claude/skills/design-game-pictogram-showcase/scripts/check_gallery.cjs /tmp/pictogram-showcase-<game>/review-human.html --device <iphone-16|iphone-6> [--dark]
  ```

  - 時刻を止めて拡大する・特定のフレームを撮るなど、それ以外の操作は一時ディレクトリに Node スクリプト（例: `/tmp/pictogram-showcase-<game>/zoom.cjs`）を書き、`node /tmp/pictogram-showcase-<game>/zoom.cjs` で実行する
    - Playwright は `require('<リポジトリの絶対パス>/scripts/playwright-load.cjs').loadPlaywright()` で読み込む（`NODE_PATH` は要らない）
    - `page.on('pageerror')` / `page.on('console')` を記録し、動きを減らす設定は `page.emulateMedia({ reducedMotion: 'reduce' })` で再現する
  - ギャラリーの `srcdoc` iframe の中では、`frame.evaluate()` に渡した Promise（requestAnimationFrame の待機など）が解決しないことがある
    - iframe 内で待つ処理は、親ページの `page.evaluate()` から `iframe.contentDocument` / `contentWindow` を操作して書くか、候補を単独ページに描画する（`observe_animation.cjs` と同じ方法）
- ChatGPT 環境: `docs/メモ/ChatGPT画面確認.md` と、リポジトリ直下の `scripts/chatgpt_playwright.py` に従う（`page.goto()` は使えないため、ギャラリーの HTML は `page.set_content()` で描画する）
  - 1.1 の項目も同じ手段で確かめる

観察の手順:

1. ヒーローサイズで再生を観察する
   - 周の境界を 2 回以上またいで見る（`rest-cut` は周の途中の切り替えも 2 回以上見る）
   - 実時間の流れは 1.1 の `--filmstrip` の 1 枚（`<id>-filmstrip.png`）で見る
     - コマ間の変化で、動き出しの遅れ、止まりの長さ、見せ場が読める間があるか、動きの量が 138px で読めるか（`references/motion.md` の 6 節）を確かめる
2. 時刻スライダーで始点・見せ場・終点（スライダーの最大値 = 周期 - 1ms）を止め、拡大表示でも確認する
   - 対象が現れる・置き換わる・線が切り替わる区間は、`scripts/capture_frames.cjs` の `--from` / `--to` / `--step` で数十 ms 刻みに止めて見る
     - 拡縮の中心のずれ（対象が自分の位置以外から現れる）や、縁取りの隙間から線がのぞくといった一瞬の破綻は、開始・終点のフレームでは見つからない
3. 1.1 の報告で、静止状態との一致と、`cut` の周の境界の切り替え、`rest-cut` の周の途中の切り替えを確かめる
4. 始点が静止状態と異なり `animation-delay` を使う候補は、遅延中のちらつきを 1.1 の実フレームの報告で確かめる
5. 動きが滑らかかを、1.1 の速度の連続性の報告と実時間の再生で見る
   - 区間の継ぎ目で速度が急に変わる、止まりかけて再び動くなどの「かくつき」がないか
   - `WARN` の時刻は時刻スライダーで止めて、意図した不連続かを判断する
   - `check_animation.py` の線形サンプリングの `WARN` が出ている候補は特に注意する（`references/motion.md`）
6. 動く対象が他の対象（隣のマス・駒・盤の枠など、動かない要素）と重ならないかを見る
   - 1.1 の `--overlap` か manifest の `overlap` に動く対象と他の対象のセレクタを渡して時刻走査で重なりの最大と時刻を出し、その時刻のスクリーンショットを見る
   - セレクタで分けにくい構造なら、時刻スライダーで動きの全期間を細かく止め、外接矩形が交わる時刻を拡大表示で確かめる
7. 一覧選択中サイズの静止状態を、`base_pictogram`（白黒版、`base_revision` があればその修正案も）と、比較列の他ゲームのピクトグラムと並べて見る
   - 白黒版（`base_revision` があればその修正案）から色だけが変わる絵になっているか、入った色がゲーム固有色だけか（ゲーム固有色の無いゲームは同一か）を見る
   - 1.1 の大きさと位置、インク量の数値と合わせて判断する（`references/motion.md` の 5 節）
   - 修正案を添えた候補は、今の白黒版と比べた結果を `notes` に書いたかも確かめる（`references/review.md` の 1 節「白黒版の修正案」）
8. ライト/ダークの静止状態との一致、動きを減らす設定、`pageerror` / `console.error` は 1.1 の報告で確かめる

再生途中で止まる場面（動きを減らす設定への切り替え、ゲームの切り替え、再生属性の付け外し）で静止状態へ切り替わる跳びは、受け口の契約の対象外とし、不合格の理由にしない。

狙いの確認は A → B → C → D の順に行う。
C が弱い候補に C 専用の演出を足して直さない。
A/B の作り方を直して再レビューするか `reject` にする。

## 2. 必須チェックリスト

候補ごとに、共通の項目と、manifest の `playback` に応じた継ぎ目の項目をすべて確認する。
他の形式の項目は書かない（`check_self_review.py` が未知の項目として `FAIL` にする）。

### 観察

- `observed_hero_play_full_cycle`: ヒーローサイズ（177px / 138px）で、周の境界を 2 回以上またいで再生を観察した
- `observed_key_moments_zoomed`: 始点・見せ場・終点（継ぎ目）を拡大表示でも確認した
- `observed_list_selected_static`: 一覧選択中サイズ（56px / 46px）で静止状態を確認した
- `observed_light_and_dark`: ライト/ダーク両方で、ギャラリーの見た目と 1.1 の静止状態との一致を確認した
- `observed_reduced_motion_static`: 動きを減らす設定でヒーローが静止状態になることを、ライト/ダーク両方で確認した

### 狙い

- `aim_a_play_readable`: 説明文なしで、`aim_play` に書いた中心の操作（何を考え何をするか）がヒーローサイズの動きから読める
- `aim_b_payoff_visible`: `aim_payoff` に書いた解けた・揃った瞬間が、見せ場としてヒーローサイズで見える
- `aim_c_selection_response_emerges`: アプリでは選んだ瞬間に色が入り（ゲーム固有色の無いゲームでは色は変わらない）、静止状態から A/B の動きへ入ることで選択への応答が返る
  - C 専用の演出を足していない
- `aim_d_calm_first_impression`: 画面の第一印象・落ち着きを不必要に崩さない（常時の大振幅、強い点滅、画面の他要素より強い主張、描画域の外へ出る動きがない）

### 静止状態

- `static_matches_base`: 静止状態が白黒版（`base_revision` があればその修正案）と同じ形で、片方の図形をもう片方へ写して作り、違いは `references/contract.md` の 2 節が色の変化に含めるものだけである
  - 面を敷いた候補は、3 節の条件を満たしている
- `static_colors_match_play_screen`: 色が濃淡 2 色とゲーム固有色（`references/contract.md` の 3 節）に限られ、ゲーム固有色はプレイ画面の定義元と一致する（アプリのトークンは同じトークンの `var()`、それ以外は実値）
  - ゲーム固有色を持たせない線と面は、白黒版と同じく `--game-pictogram-strong` / `--game-pictogram-soft` で描いている
  - ゲーム固有色の無いゲームは、静止状態が白黒版（`base_revision` があればその修正案）と同一である
  - 実表示で見えないために代えた色は、理由を `notes` に書いている
- `static_readable_at_list_size`: 一覧選択中サイズで静止状態として読め、色や線が潰れず、比較列で他のピクトグラムと並べて重量・大きさが突出せず小さすぎもしない
  - インク量が他ゲームの範囲を超えて重く、`references/contract.md` の 3 節のとおり `notes` に書いて人間に問う候補は、ほかを満たしていれば `true` にできる（人間が判断する重さで、関門で落とさない）
- `light_and_dark_both_hold`: ライト/ダークの両方で、輪郭と補助線、ゲーム固有色があればその色の見分けが成立する
  - ゲーム固有色がテーマで変わるゲームは、ダーク側でダークの値に切り替わっている

### 継ぎ目（共通）

- `delayed_start_has_no_static_flash`: 始点が静止状態と異なり `animation-delay` を使う場合、`animation-fill-mode: backwards` または `both` により遅延中に静止状態がちらつかない
  - 遅延を使わない、または始点が静止状態と同じなら `true`

### 継ぎ目（形式ごと）

`cut`:

- `cut_hold_matches_static`: 各周の終わりの止まりが静止状態（見せ場の後の姿）と同じ姿で、見せ場が終わったと読める長さ止まる（目安は `references/motion.md` の 2 節）
  - 外す場合は `notes` に理由を書く
  - アプリの再生の入口が、見た目の止まりに合っている
- `cut_switch_is_instant`: 切り替え直前のフレームが静止状態、直後のフレームが 0% の開始の姿と一致し、間に途中のフレームが無い（フェード・巻き戻しの途中経過を見せない）
  - 直後に開始の姿での短い間がある
  - SVG 単体を 0% から再生したとき、最初のフレームに見せ場の後の姿が出ない

`rest-cut`:

- `rest_cut_ends_match_static`: 0% と 100% が静止状態と同じ姿で、周の終わりの静止状態が 600ms 以上続く
  - アプリの再生の入口が、見た目の静止状態に合っている
- `rest_cut_payoff_hold_reads`: 見せ場の後の姿で、見せ場が終わったと読める長さ止まる（目安は `references/motion.md` の 2 節）
  - 外す場合は `notes` に理由を書く
- `rest_cut_switch_is_instant`: 見せ場の後の止まりから静止状態への切り替えが周の途中に 1 回だけあり、1 フレーム以内に終わる
  - 直前のフレームが止まりの姿、直後のフレームが静止状態で、フェード・巻き戻しの途中経過を見せない
  - 実フレームで途中のフレームが 1 枚出るのは許す（`observe_animation.cjs` が `NOTE` にする）
  - 動きの途中で静止状態と同じ姿を通るのはよい
  - ほかに見えている要素が跳ぶところが無い

`seam`:

- `seam_matches_static`: 0% と 100% が同じ姿で、その継ぎ目の姿が静止状態である
  - 周の途中で見えている要素が跳ばない

### 実装

- `motion_smooth_no_stutter`: 実時間の再生で動きが滑らかで、区間の継ぎ目で速度が急に変わる・止まりかけて再び動くなどのかくつきがない
  - 1.1 の速度の急変の `WARN` は意図した衝突・出現だけである
- `parts_stay_attached`: 本来つながる容器・中身・駒などの所属関係が崩れない
- `moving_parts_clear_of_others`: 動く対象が、動きの全期間で他の対象（隣のマス・駒・盤の枠など）と重ならない
  - 意図した接触（手渡し、着地など）は `notes` に書く
- `no_unintended_overlap_or_overflow`: 意図しない重なり、viewBox からのはみ出し、分離がない
- `transform_and_clip_are_natural`: 回転中心、移動、変形、clip の挙動が自然である
- `no_broken_transient_frame`: 一瞬だけ形状や配置が壊れるフレームがない
- `dual_instance_ok`: 同じ SVG の同時表示（ヒーロー再生 + 一覧静止、ライト + ダーク）で互いに干渉しない
- `no_pageerror`: `pageerror` がない
- `no_unexpected_console_error`: 意図しない `console.error` がない
- `no_obvious_unfinished_artifact`: 人へ見せるには明らかに未完成な箇所が残っていない

`pass` にできるのは、その候補の形式で必要な全項目が `true` の候補だけとする。

## 3. self-review.json

```json
{
  "candidates": {
    "pour-settle-01": {
      "result": "pass",
      "checks": {
        "observed_hero_play_full_cycle": true,
        "observed_key_moments_zoomed": true,
        "observed_list_selected_static": true,
        "observed_light_and_dark": true,
        "observed_reduced_motion_static": true,
        "aim_a_play_readable": true,
        "aim_b_payoff_visible": true,
        "aim_c_selection_response_emerges": true,
        "aim_d_calm_first_impression": true,
        "static_matches_base": true,
        "static_colors_match_play_screen": true,
        "static_readable_at_list_size": true,
        "light_and_dark_both_hold": true,
        "delayed_start_has_no_static_flash": true,
        "cut_hold_matches_static": true,
        "cut_switch_is_instant": true,
        "motion_smooth_no_stutter": true,
        "parts_stay_attached": true,
        "moving_parts_clear_of_others": true,
        "no_unintended_overlap_or_overflow": true,
        "transform_and_clip_are_natural": true,
        "no_broken_transient_frame": true,
        "dual_instance_ok": true,
        "no_pageerror": true,
        "no_unexpected_console_error": true,
        "no_obvious_unfinished_artifact": true
      },
      "notes": "cut。observe: ライト/ダークとも止まり = 静止状態、reduce 静止。hold 2040ms、start beat 300ms、切り替え 3 回とも S→P0・途中フレーム 0、余白 0.81、速度の急変 WARN なし、重なりなし、インク量は他ゲームの範囲内。フィルムストリップで動き出しと止まりを確認。177/138px 再生を 3 周、56/46px 静止と比較列、ライト/ダークを確認。WebKit は起動できず未確認"
    }
  }
}
```

`result` は次のどちらかにする。

- `pass`: 全チェックを満たし、人間レビューへ提示できる
- `reject`: 修正せず候補から落とす
  - 満たせなかった項目（1 つ以上）を `false` のまま残し、`notes` に理由を書く
  - `check_self_review.py` は、`false` が 1 つも無い、または `notes` が空の `reject` を `FAIL` にする

修正中の候補を `pass` にしない。
修正後は古い記録を流用せず、観察からやり直して記録を更新する。

## 4. ゲート検査

```sh
python3 .claude/skills/design-game-pictogram-showcase/scripts/check_self_review.py \
  --manifest path/to/manifest.json \
  --self-review path/to/self-review.json
```

この検査が PASS するまで人間用ギャラリーを生成しない。
人間用ギャラリーは `--self-review` を渡して生成し、`pass` 候補だけを掲載する。
