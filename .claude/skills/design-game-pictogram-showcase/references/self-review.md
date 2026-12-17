# 人間提示前のセルフレビュー

候補を人間へ見せる前に通す品質ゲート。
役割は次の 2 つに限り、候補同士の A/B の優劣は比べない（どの方向が良いかは人間が決める）。

- 候補が manifest で宣言した狙い（`aim_play` / `aim_payoff`）を実表示サイズで実現しているか、C が生まれているか、D を侵していないかを確かめる
- 受け口の契約違反、実装破綻、未完成状態を人間レビューへ持ち込まない

## 1. レビュー方法

`DESIGN.md` の「ゲームピクトグラム」と「動き」を確認し、次の 2 段で観察する。

### 1.1 観察スクリプトで描画した姿を測る

```sh
node .claude/skills/design-game-pictogram-showcase/scripts/observe_animation.cjs \
  --manifest path/to/manifest.json --out /tmp/pictogram-showcase-<game>/observe --pixels \
  --filmstrip --webkit [--overlap '<動く対象のセレクタ>|<他の対象のセレクタ>' ...]
```

各候補を単独のページにヒーロー 177px / 138px（再生）と一覧 46px で描画して測り、`observe-report.json` とスクリーンショットを `--out` に書く。
違反は `FAIL`（終了コード 1）、人間の判断が要るものは `WARN`、目安との比較は `NOTE` として条件とともに出る。
測る項目は、ライト/ダークの静止状態との一致と動きを減らす設定、`cut` / `rest-cut` の止まり・間・切り替え（時刻を止めた値と実フレーム）、遅延中のちらつき、アプリの再生の入口、`min viewBox margin`、速度の急変（`<text>` の字の大きさの変化は測らない）、重なりと余白、`static bounds`・`ink coverage`（読み方は `references/motion.md` の 5 節）、`--filmstrip` の `<id>-filmstrip.png`、`--webkit` の WebKit の静止状態と終点、`pageerror` / `console.error`。

`--pixels` の終点と静止状態の画素差は、computed style が一致していても、合成レイヤーのラスタライズで輪郭の縁に出る（177px の 1 候補で全体の 4% 程度まで、チャンネル差の最大 70〜85 前後、輪郭が長いほど多い）。
判定は computed style の一致で行い、画素差は縁以外（面の色、図形の位置）に出ていないかをスクリーンショットで見るために使い、4% を大きく超えるなら特に確かめる。

報告の読み方:

- 実フレームの `hold` / `start beat` は時刻を止めた値より最大 2 フレーム（約 33ms）短く出るので、目安とは時刻を止めた値で比べる
- 速度の急変の `WARN` は時刻ごとに 1 つの原因として判断する
  - 複数の図形が同時に急変していれば、1 つの区間の継ぎ目がそれらを一緒に動かしていることが多い
- 速度の急変は、衝突、出現・消失、意図して速度を上げて始まる動きでも出る
  - 報告の時刻をギャラリーの時刻スライダーで止め、意図した不連続か継ぎ目のかくつきかを判断し、`notes` に書く
  - 区間ごとのイージングで書いた滑らかな動きは 0.05 未満（多くは 0.02〜0.04）に収まり、短く速い動き（数百 ms の移動・拡縮）では 0.06〜0.09 まで出る
- `<text>` だけに急変が出るなら、`<text>` を含む要素を `transform-box: fill-box` で拡縮・回転していないかを見る（`references/motion.md` の 8 節）
- 重なりのセレクタは SVG 内のクラスや構造で書き、動く対象とそれが近づく対象を組にする
  - 例: `--overlap '.pz-<game>-moving|.pz-<game>-board'`
  - 同じクラスの中で 1 つだけが動くなら、動く方に別のクラスを足すか、兄弟結合子（`'.pz-<game>-moving|.pz-<game>-moving ~ .pz-<game>-cell'`）で残りを指す
  - B 側から A 側の図形は除かれる
  - 全要素が時間差で動くなど動く側と相手側が同じ集合なら、同じセレクタを両側に書く（`'.pz-<game>-tile|.pz-<game>-tile'`）
  - 同じ要素の中の図形どうし（駒の枠とその数字など）と入れ子の要素どうしは調べない
  - 接触を意図した組（手渡し、着地）も出るので、スクリーンショットで判断する
- `NOTE: WebKit was not checked` が出たら、Safari での表示を確かめていないことを `self-review.json` の `notes` と人間への報告に書く
  - `check_animation.py` は色の記法を `WARN`、入れ子の CSS を `FAIL` にするが、`d` のアニメーションと相対色は検査しないので目で確かめる

### 1.2 ギャラリーで狙いと見た目を見る

`scripts/make_review_gallery.py --audience self` で作ったギャラリー（並ぶものは `references/review.md` の 2 節）を実ブラウザで開く。

- Claude Code 環境: まず `scripts/check_gallery.cjs` で崩れを機械的に確かめる

  ```sh
  node .claude/skills/design-game-pictogram-showcase/scripts/check_gallery.cjs /tmp/pictogram-showcase-<game>/self-review.html
  node .claude/skills/design-game-pictogram-showcase/scripts/check_gallery.cjs /tmp/pictogram-showcase-<game>/review-human.html --device <iphone-16|iphone-6> [--dark]
  ```

  - 時刻を止めて拡大する・特定のフレームを撮るなどの操作は、一時ディレクトリに Node スクリプト（例: `/tmp/pictogram-showcase-<game>/zoom.cjs`）を書き、`node /tmp/pictogram-showcase-<game>/zoom.cjs` で実行する
    - Playwright は `require('<リポジトリの絶対パス>/scripts/playwright-load.cjs').loadPlaywright()` で読み込む
    - `page.on('pageerror')` / `page.on('console')` を記録し、動きを減らす設定は `page.emulateMedia({ reducedMotion: 'reduce' })` で再現する
  - `srcdoc` iframe の中では、`frame.evaluate()` に渡した Promise（requestAnimationFrame の待機など）が解決しないことがある
    - iframe 内で待つ処理は、親ページの `page.evaluate()` から `iframe.contentDocument` / `contentWindow` を操作して書くか、候補を単独ページに描画する
- ChatGPT 環境: `docs/メモ/ChatGPT画面確認.md` と `scripts/chatgpt_playwright.py` に従い、ギャラリーの HTML は `page.set_content()` で描画する（`page.goto()` は使えない）
  - 1.1 の項目も同じ手段で確かめる

観察の手順:

1. ヒーローサイズで、周の境界を 2 回以上またいで再生を見る（`rest-cut` は周の途中の切り替えも 2 回以上）
   - `<id>-filmstrip.png` で、動き出しの遅れ、止まりの長さ、見せ場が読める間、動きの量が 138px で読めるか（`references/motion.md` の 6 節）を見る
2. 時刻スライダーで始点・見せ場・終点を止め、拡大表示でも見る
   - 対象が現れる・置き換わる・線が切り替わる区間は、`scripts/capture_frames.cjs` の `--from` / `--to` / `--step` で数十 ms 刻みに止めて見る
     - 拡縮の中心のずれや、縁取りの隙間から線がのぞくといった一瞬の破綻は、開始・終点のフレームでは見つからない
3. 1.1 の報告で、静止状態との一致、`cut` の周の境界と `rest-cut` の周の途中の切り替え、`animation-delay` を使う候補の遅延中のちらつきを確かめる
4. 1.1 の速度の急変と実時間の再生で、区間の継ぎ目で速度が急に変わる・止まりかけて再び動くかくつきがないかを見る
   - `check_animation.py` の線形サンプリングの `WARN` が出ている候補は特に注意する
5. 動く対象が他の動かない要素と重ならないかを、`--overlap` か manifest の `overlap` の結果と、その時刻のスクリーンショットで見る
   - セレクタで分けにくい構造なら、時刻スライダーで動きの全期間を細かく止めて拡大表示で確かめる
6. 一覧選択中サイズの静止状態を、白黒版（`base_revision` があればその修正案も）と比較列の他ゲームと並べ、1.1 の大きさ・インク量とあわせて見る
   - 白黒版（または修正案）から色だけが変わる絵か、入った色がゲーム固有色だけか（無いゲームは同一か）
   - 修正案を添えた候補は、今の白黒版と比べた結果を `notes` に書いたか（`references/review.md` の 1 節「白黒版の修正案」）
7. ライト/ダークの静止状態との一致、動きを減らす設定、`pageerror` / `console.error` を 1.1 の報告で確かめる

再生途中で止まる場面（動きを減らす設定への切り替え、ゲームの切り替え、再生属性の付け外し）で静止状態へ跳ぶのは、契約の対象外とし、不合格の理由にしない。

## 2. 必須チェックリスト

候補ごとに、共通の項目と、manifest の `playback` に応じた継ぎ目の項目をすべて確認する。

### 観察

- `observed_hero_play_full_cycle`: ヒーローサイズ（177px / 138px）で、周の境界を 2 回以上またいで再生を観察した
- `observed_key_moments_zoomed`: 始点・見せ場・終点（継ぎ目）を拡大表示でも確認した
- `observed_list_selected_static`: 一覧選択中サイズ（56px / 46px）で静止状態を確認した
- `observed_light_and_dark`: ライト/ダーク両方で、ギャラリーの見た目と 1.1 の静止状態との一致を確認した
- `observed_reduced_motion_static`: 動きを減らす設定でヒーローが静止状態になることを、ライト/ダーク両方で確認した

### 狙い

- `aim_a_play_readable`: 説明文なしで、`aim_play` の中心の操作（何を考え何をするか）がヒーローサイズの動きから読める
- `aim_b_payoff_visible`: `aim_payoff` の解けた・揃った瞬間が、見せ場としてヒーローサイズで見える
- `aim_c_selection_response_emerges`: 選んだ瞬間に色が入り（ゲーム固有色の無いゲームでは変わらない）、静止状態から A/B の動きへ入ることで選択への応答が返り、C 専用の演出を足していない
- `aim_d_calm_first_impression`: 常時の大振幅、強い点滅、画面の他要素より強い主張、描画域の外へ出る動きがない

### 静止状態

- `static_matches_base`: 静止状態が白黒版（`base_revision` があればその修正案）と同じ形で、片方の図形をもう片方へ写して作り、違いは `references/contract.md` の 2 節が色の変化に含めるものだけである
  - 面を敷いた候補は、3 節の条件を満たしている
- `static_colors_match_play_screen`: 色が濃淡 2 色とゲーム固有色（`references/contract.md` の 3 節）に限られ、ゲーム固有色はプレイ画面の定義元と一致する（アプリのトークンは同じトークンの `var()`、それ以外は実値）
  - ゲーム固有色を持たせない線と面は `--game-pictogram-strong` / `--game-pictogram-soft` で描いている
  - ゲーム固有色の無いゲームは、静止状態が白黒版（または修正案）と同一である
  - 実表示で見えないために代えた色は、理由を `notes` に書いている
- `static_readable_at_list_size`: 一覧選択中サイズで静止状態として読め、色や線が潰れず、比較列で重量・大きさが突出せず小さすぎもしない
  - インク量が他ゲームの範囲を超えて重く、`references/contract.md` の 3 節のとおり `notes` に書いて人間に問う候補は、ほかを満たしていれば `true` にできる
- `light_and_dark_both_hold`: ライト/ダークの両方で、輪郭と補助線、ゲーム固有色があればその色の見分けが成立し、テーマで変わる色はダークの値に切り替わっている

### 継ぎ目（共通）

- `delayed_start_has_no_static_flash`: 始点が静止状態と異なり `animation-delay` を使う場合、`animation-fill-mode: backwards` または `both` により遅延中に静止状態がちらつかない
  - 遅延を使わない、または始点が静止状態と同じなら `true`

### 継ぎ目（形式ごと）

`cut`:

- `cut_hold_matches_static`: 各周の終わりの止まりが静止状態と同じ姿で、見せ場が終わったと読める長さ止まり（目安は `references/motion.md` の 2 節、外す場合は `notes` に理由）、アプリの再生の入口が見た目の止まりに合っている
- `cut_switch_is_instant`: 切り替え直前のフレームが静止状態、直後が 0% の開始の姿と一致し、間に途中のフレームが無い
  - 直後に開始の姿での短い間がある
  - SVG 単体を 0% から再生したとき、最初のフレームに見せ場の後の姿が出ない

`rest-cut`:

- `rest_cut_ends_match_static`: 0% と 100% が静止状態と同じ姿で、周の終わりの静止状態が 600ms 以上続き、アプリの再生の入口が見た目の静止状態に合っている
- `rest_cut_payoff_hold_reads`: 見せ場の後の姿で、見せ場が終わったと読める長さ止まる（目安は `references/motion.md` の 2 節、外す場合は `notes` に理由）
- `rest_cut_switch_is_instant`: 見せ場の後の止まりから静止状態への切り替えが周の途中に 1 回だけあり、1 フレーム以内に終わる
  - 直前のフレームが止まりの姿、直後が静止状態で、途中経過を見せない
  - 実フレームで途中のフレームが 1 枚出るのは許す（`observe_animation.cjs` が `NOTE` にする）
  - 動きの途中で静止状態と同じ姿を通るのはよい
  - ほかに見えている要素が跳ぶところが無い

`seam`:

- `seam_matches_static`: 0% と 100% が同じ姿で、その継ぎ目の姿が静止状態であり、周の途中で見えている要素が跳ばない

### 実装

- `motion_smooth_no_stutter`: 実時間の再生で動きが滑らかで、1.1 の速度の急変の `WARN` は意図した衝突・出現だけである
- `parts_stay_attached`: 本来つながる容器・中身・駒などの所属関係が崩れない
- `moving_parts_clear_of_others`: 動く対象が、動きの全期間で他の対象と重ならない（意図した接触は `notes` に書く）
- `no_unintended_overlap_or_overflow`: 意図しない重なり、viewBox からのはみ出し、分離がない
- `transform_and_clip_are_natural`: 回転中心、移動、変形、clip の挙動が自然である
- `no_broken_transient_frame`: 一瞬だけ形状や配置が壊れるフレームがない
- `dual_instance_ok`: 同じ SVG の同時表示（ヒーロー再生 + 一覧静止、ライト + ダーク）で互いに干渉しない
- `no_pageerror`: `pageerror` がない
- `no_unexpected_console_error`: 意図しない `console.error` がない
- `no_obvious_unfinished_artifact`: 人へ見せるには明らかに未完成な箇所が残っていない

## 3. self-review.json

`checks` には 2 節の共通の項目と、その候補の `playback` の項目をすべて書く。

```json
{
  "candidates": {
    "pour-settle-01": {
      "result": "pass",
      "checks": {
        "observed_hero_play_full_cycle": true,
        "cut_switch_is_instant": true,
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
  - 満たせなかった項目を `false` のまま残し、`notes` に理由を書く

修正中の候補を `pass` にしない。
修正後は古い記録を流用せず、観察からやり直して記録を更新する。

## 4. ゲート検査

```sh
python3 .claude/skills/design-game-pictogram-showcase/scripts/check_self_review.py \
  --manifest path/to/manifest.json \
  --self-review path/to/self-review.json
```

人間用ギャラリーは `--self-review` を渡して生成し、`make_review_gallery.py` はこの検査を通った `pass` の候補だけを載せる。
