---
name: design-game-pictogram-showcase
description: >
  This skill should be used when designing, refining, or reviewing the showcase pictogram of the pa-zzle game
  selection screen: the colored, animated pictogram of the selected puzzle. Triggers include
  "showcase pictogram", "hero pictogram", "colored pictogram", "animated pictogram", "pictogram animation",
  "pictogramShowcaseSvg", "pictogram-showcase.svg", "選択中パズルの姿", "色付きピクトグラム",
  "動くピクトグラム". Not for the monochrome pictogram.svg (use design-game-pictogram).
argument-hint: <game-id>
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(python3 .claude/skills/design-game-pictogram-showcase/scripts/check_animation.py *), Bash(python3 .claude/skills/design-game-pictogram-showcase/scripts/check_self_review.py *), Bash(python3 .claude/skills/design-game-pictogram-showcase/scripts/make_review_gallery.py *), Bash(python3 .claude/skills/design-game-pictogram-showcase/scripts/resolve_color.py *), Bash(node .claude/skills/design-game-pictogram-showcase/scripts/observe_animation.cjs *), Bash(node .claude/skills/design-game-pictogram-showcase/scripts/check_gallery.cjs *), Bash(node .claude/skills/design-game-pictogram-showcase/scripts/capture_frames.cjs *), Bash(python3 /tmp/pictogram-showcase-*), Bash(node /tmp/pictogram-showcase-*), Bash(bun run --cwd frontend *)
---

# design-game-pictogram-showcase

ホーム（パズル選択画面、SCR-001）で、選ばれたパズルをゲーム固有色（あれば）と動きで見せる `pictogram-showcase.svg` を作る Skill。
下部一覧の選択中は静止状態を見せ、上部のヒーローでは動く。
人間が方向を選び、選ばれた方向を仕上げてカタログへ登録するまでを扱う。

## 引数

引数の game id は `frontend/src/games/<game>/` のディレクトリ名。

## 依頼別の入口

- **新規**: 動作フローの 1 から始める。
- **既存 SVG の改善**: 既存の SVG を manifest に入れて 4 の自己チェックで診断し、6 から続ける。
- **レビューのみ**: 対象を変更せず 4 の自己チェックを行い、A → B → C → D の順に findings を返す。
- **`/add-puzzle` から**: 新規なら 1 から始める。
  - レビューの結果、最終レビューでの人間の選択、白黒版（`pictogram.svg`）の図形が変わったことのどれかを受けて起動されたときは、「`/add-puzzle` から起動されたとき」のその場面の項目から始める。

### `/add-puzzle` から起動されたとき

`/add-puzzle` の実装役（サブエージェント）の中で動くので、人間を待たず、サブエージェントも起動しない。
手順を次のように読み替える。

- 候補の SVG・manifest・人間向けのギャラリーは、白黒版（`/design-game-pictogram`）の候補と同じく `docs/パズル/導入調査/<パズル名>/ピクトグラム検討/` の下の `showcase/` に置く。
- セルフレビュー用のギャラリー・`self-review.json`・観察スクリプトの報告・コマ撮り画像は、動作フローの作業物の置き場所に置く。
- 人間に選んでもらう場面（5 の方向の選択と、「作るもの」の白黒版の修正案を並べるとき）で待たない。
  - 4 の 1〜4 を通った候補から推奨する候補を選んで理由を書き、推奨を仮に採用して、6 を飛ばして 7 で仕上げて登録する。
  - 白黒版の修正案（`base_revision`）がある候補は仮に採用しない。
    - 推奨は修正案の無い候補から選び、修正案のある候補は、最終レビューで人間に見せる候補として起動側への報告に書く。
    - 修正案の無い候補が1つも無ければ仮に採用せず、7 を飛ばし、そのことを起動側への報告に書く。
- 4 の 5 のレビュー役は自分で起動しない。
  - コマ撮り画像まで作り、レビュー役に渡すもの（manifest・コマ撮り画像・観察スクリプトの報告のパス）を起動側への報告の「頼むこと」に書いて、メインに起動してもらう。
  - レビューを待たずに 7 まで進める。
- レビューの結果を受けて起動されたら、blocking のある候補ごとに直すかを決める。
  - 直す候補は直して 4 の 1〜4 と `capture_frames.cjs` のコマ撮りをやり直し、4 の 6 でもう一度レビューするときは、そのレビューを報告の「頼むこと」に書く。
    - レビューの回数は報告に書き、作業カードか前の報告にある回数から数える。
    - 直した候補が登録した候補（仮に採用した候補か、最終レビューで選ばれた候補）なら、7 で仕上げ直して登録し直す。
  - 直さないと決めた候補は `self-review.json` を `reject` にする。
  - 最後の回で直さずに残った blocking は 4 の 6 に従って `notes` に書き、`reject` にしない。
  - 仮に採用した候補を `reject` にしたときは、残った修正案の無い候補から推奨を選び直して 7 で仕上げ直す。
    - 残らなければ、登録した SVG と import を外し、そのことを起動側への報告に書く。
- 最新のレビューで直した候補の blocking が無くなるか最後の回の直しを終え、直さない候補を `reject` にし終えてから、5 のスクリプトで人間向けのギャラリーを作る。
  - ギャラリーには `self-review.json` で `pass` の候補だけが載る。
  - `--db-doc` は付けず、artifact として公開しない。
  - 人間に見せるのは `/add-puzzle` の最終レビュー資料で、方向の選択もそこで人間が行う。
- 最終レビューでの人間の選択を受けて起動されたら、選ばれた候補か組み合わせを 7 で仕上げ直す（掘るよう頼まれたら 6 から）。
  - ただし、選ばれた候補が白黒版の修正案（`base_revision`）を持つときは、仕上げずに、白黒版の変更を起動側への報告の「頼むこと」に書いて止める。
    - 白黒版は先に `/design-game-pictogram` で変える（「作るもの」）。
    - 白黒版が変わった後の起動は次の項目で受ける。
- 白黒版（`pictogram.svg`）の図形が変わったことを受けて起動されたら（最終レビューで白黒版の別の方向か、白黒版の修正案のある候補が選ばれて、白黒版を変えた後）、まず白黒版の修正案（`base_revision`）を持つ候補を整理する。
  - 白黒版に採られた修正案を持つ候補は修正案の無い候補として扱い、ほかの修正案は古い白黒版をもとにしているので、その候補は `self-review.json` を `reject` にする。
  - 残った候補の静止状態に新しい白黒版の図形を写し、4 の 1〜4 と `capture_frames.cjs` のコマ撮りをやり直し、もう一度のレビューを報告の「頼むこと」に書く。
  - 最終レビューで選ばれた候補があればその候補を、無ければ仮に採用した候補を 7 で仕上げ直して登録し直す。
- スクリプトは、globals.css・ほかのゲームの白黒版（`frontend/src/games`）・tailwind の `theme.css` の既定のパスを、スクリプト自身の位置から求める。
  - Skill の場所が作業ブランチの worktree と別のときも worktree の版を読むよう、worktree のパスを渡す。
    - `observe_animation.cjs` と `make_review_gallery.py` には `--globals-css <worktree>/frontend/styles/globals.css --games-dir <worktree>/frontend/src/games`、`capture_frames.cjs` には `--globals-css <worktree>/frontend/styles/globals.css`、`resolve_color.py` には `--globals-css <worktree>/frontend/styles/globals.css --theme-css <worktree>/frontend/node_modules/tailwindcss/theme.css` を付ける。
- 7 の 5 の開発サーバーは、作業カードで渡されたポートで動いていればそれを使い、動いていなければそのポートで起動する。
- 人間へ報告して止める場面（アプリ側の受け口と `references/contract.md` の食い違い）では、起動側への報告に書いて止める。
- 起動側へ返すもの: 各候補の manifest と SVG、推奨と理由（仮に採用しなかったときはその理由）、仮に採用した SVG と登録したファイル、白黒版の修正案のある候補、「頼むこと」（レビュー役に渡すもの、白黒版の変更）、レビューの回数。
  - 人間向けのギャラリーを作った後は、そのパスも。

## 体験の狙い

全段の判断軸にする。
評価は A → B → C → D の順に行う。

- **目的 A**: 選んだパズルで何を考え何をする遊びかが、動きで分かる（`docs/プロダクト/要件/FR-001-遊ぶパズルを見分けて選べる.md`）。
- **目的 B**: 解けた・揃った瞬間の気持ちよさが見え、遊びたくなる（`docs/プロダクト/要求/RQ-002-遊びたいパズルを手軽に始めたい.md`）。
- **合格条件 C**: 選んだ手応えが即座に返る。
  - A と B ができていれば自然に生まれる。
  - 弱ければ A/B の作り方を直し、C のためだけの演出は足さない。
- **制約 D**: 画面の落ち着きを不必要に崩さない。

## 作るもの

- 白黒版（`pictogram.svg`、`DESIGN.md` の濃淡2色の姿）を土台にした SVG を 1 つ作る。
  - 一覧の選択中はこの SVG の静止状態を見せ、ヒーローもこの静止状態から再生し始める。
- 静止状態は白黒版と同じ形にし、選んだ瞬間に変わるのは色だけにする。
  - 形が跳ぶとがたつきになる。
  - 図形の写し方と、色の変化に含めるものは `references/contract.md` の 2 節。
- 色は濃淡 2 色とプレイ画面のゲーム固有色に限る。
  - 範囲と、ゲーム固有色の無いゲームの扱いは `references/contract.md` の 3 節。
- 静止状態は、見せ場の後の姿（解けた・揃った状態）であることが望ましい。
  - 白黒版が途中の姿を描いていて、そのままでは見せ場の後で止まれない、または動きの余地が無いときは、白黒版の修正案（`base_revision`）を添えた案と今の白黒版に寄せる案を並べ、人間に選んでもらう（`references/exploration.md` の 3 節「白黒版が途中の姿を描くゲーム」）。
- 動きは切り替えループ（`cut`）を基本にする。
  - `rest-cut`・`seam` を使う場面は `references/exploration.md` の 3 節「再生形式を選ぶ」、各形式の定義は `references/contract.md` の 2 節。
- 書き方の規則は `references/contract.md`。
  - 違反は `scripts/check_animation.py` が報告する。

白黒版の修正案 SVG は候補として作るが、`pictogram.svg` は変えない。
修正案が採用されたら、白黒版の変更は `/design-game-pictogram` で行う。
白黒版が無ければ先に `/design-game-pictogram` を使う。
アプリ側の受け口と `DESIGN.md` の変更もこの Skill では行わない。
アプリ側の受け口と `references/contract.md` が食い違ったら、止めて人間へ報告する。

## 動作フロー

作業物は `/tmp/pictogram-showcase-<game>/` に置く。

### 1. 材料を抽出する

パズル仕様（`docs/プロダクト/パズル/`）、プレイ画面（`frontend/src/games/<game>/ui/`）、白黒版から次を拾う。

- 中心の操作（A）: 何を見て、何を考え、何をするか。
- 解けた瞬間（B）: 何が揃い、プレイ画面でどう終わるか。
- プレイ画面のゲーム固有色（無ければ無いこと）と、その定義元とライト/ダークの実値。
- 白黒版が描いている状態（解く前・途中・解けた後、静止か動きの途中か）と字形。

A と B の材料が欠けたまま次へ進まない。
詳しくは `references/exploration.md` の 1 節。

### 2. 発散する

コードを書く前に、何が起こるかが異なるアイデアカードを、刺激を変えた複数回の発散で作る。
各カードに、A の見せ方・B の見せ場・静止状態・再生形式を書く。
速度や量だけが違う案は別案に数えない（`references/exploration.md` の 2〜6 節）。

### 3. 束ねて試作する

A の見せ方 × B の見せ場で束ね、系統ごとに代表を選ぶ。
代表の組は、人間がヒーローで見て違いが分かる幅を優先し、見せ場と終わり方が同じ代表で埋めない。
成立しなさそうという予測だけで系統を落とさない。
代表を、A と B の核が伝わるところまで試作する。
静止状態を先に、白黒版（白黒版を直す案ではその修正案）の図形を写して描き、そこから動きを足す。
束ね方は `references/exploration.md` の 7 節、試作の削り方は 8 節、緩急は `references/motion.md` の 3 節。
候補は `manifest.json` にまとめる（`references/review.md` の 1 節）。

### 4. 自己チェックとレビューで、人間へ見せる品質へ引き上げる

この段は、候補を人間へ見せる品質へ引き上げる段とする。
違和感や `WARN` は、説明を付けて通す前に、直せるなら直す。
直して 1〜4 をやり直す回数は `AGENTS.md` の「進め方」の測り直しに従う。

1. `scripts/check_animation.py --manifest <manifest>` で契約違反を検査する。
2. `scripts/observe_animation.cjs` で、実ブラウザでの静止状態との一致、切り替え、かくつき、はみ出し、大きさとインク量を測る（コマンドと報告の読み方は `references/self-review.md` の 1.1 節）。
3. `scripts/make_review_gallery.py --audience self` でセルフレビュー用ギャラリーを作り、`scripts/check_gallery.cjs` で崩れを確かめてから、A → B → C → D と見た目を実表示サイズで確かめる（1.2 節）。
4. 結果を `self-review.json` に記録し、`scripts/check_self_review.py` を通す（2〜4 節）。
5. `scripts/capture_frames.cjs --manifest <manifest> --out <dir>` でコマ撮り画像を作り、作り手とは別のコンテキストで `showcase-pictogram-reviewer` エージェントにレビューさせる。
   - 渡すのは manifest・コマ撮り画像・観察スクリプトの報告のパスで、`self-review.json` は渡さない。
     - 対象のゲームをリポジトリのルートと別の worktree で作っているときは、その worktree のパスも渡す。
   - サブエージェントはさらにサブエージェントを起動できないことがあるため、作り手もサブエージェントのときは、レビュー役の起動はメインが行う。
6. レビューの blocking を直し、1〜5 をやり直す。
   - 5 のレビューの回数と最後の回は `AGENTS.md` の「進め方」の見直しに従い、最後の回の後は 1〜4 だけをやり直す。
   - 直さないと決めた候補は `self-review.json` を `reject` にする。
   - 最後の回で直さずに残った blocking は、レビュー役の blocking の定義によらず `reject` にせず、その候補の manifest の `notes` に「レビューで残った blocking: <内容>」と書く（人間用ギャラリーに「補足」として出る）。
   - 人間へ見せるのは、blocking が無くなった候補と、残った blocking を `notes` に書いた候補だけにする。

### 5. 人間に方向を選んでもらう

```sh
python3 .claude/skills/design-game-pictogram-showcase/scripts/make_review_gallery.py --manifest <manifest> \
  --self-review <self-review.json> --audience human [--db-doc <game>-round<N>] --output <html>
node .claude/skills/design-game-pictogram-showcase/scripts/check_gallery.cjs <html> --device iphone-16
node .claude/skills/design-game-pictogram-showcase/scripts/check_gallery.cjs <html> --device iphone-6
```

人間はスマホでも見る。
Claude アプリ環境では artifact として公開し、判定とメモを artifact の DB から読み取る（`references/review.md` の 4 節）。
点数は求めず、候補ごとに「候補 / 掘る / 一部 / 除外」とメモを受け取り、次の回の入力として記録する。

### 6. 選ばれた方向を掘る

選ばれた A と B を保ったまま、間・誇張・終わり方など良くなりうる差分だけを少数案に分岐し、4〜5 を繰り返す。
人間の判定で終わる繰り返しなので、この回は見直しの回数に数えない。
案数は人間の指定を優先する。
各候補の manifest に `based_on` で元の案を書く（`references/review.md` の 1 節）。
レビュー結果の読み方は `references/review.md` の 6 節、分岐の幅と元の案への寄せ方、発散へ戻る条件は `references/exploration.md` の 9〜10 節。

### 7. 仕上げて登録する

人間が採用を決めたら、次を行う。

1. 実表示サイズで詰め、4 の自己チェックをやり直す。
2. `frontend/src/games/<game>/assets/pictogram-showcase.svg` に置く。
3. `frontend/src/app/game-integration/<game>/<game>-catalog-entry.tsx` で `?raw` import し、`pictogramShowcaseSvg` に渡す。
4. `bun run --cwd frontend check` / `typecheck` / `test` を通す。
5. `bun run --cwd frontend dev` をバックグラウンドで起動し、実アプリのホームで、ヒーロー・一覧の選択中・ライト/ダーク・動きを減らす設定と、選んだ瞬間に形が変わらず（変わるのは色だけ）静止状態から動き始めること（タイトルを閉じた直後も含む）を確かめる（このための Node スクリプトは `/tmp/pictogram-showcase-<game>/` に置き、`references/self-review.md` の 1.2 節のとおり `${CLAUDE_PROJECT_DIR}/scripts/playwright-load.cjs` で Playwright を読み込む）。

## 出力先

- 探索中の候補・記録・ギャラリー: `/tmp/pictogram-showcase-<game>/`。
- 完成 SVG: `frontend/src/games/<game>/assets/pictogram-showcase.svg`。
- 登録: `frontend/src/app/game-integration/<game>/<game>-catalog-entry.tsx`。

Skill 配下には特定ゲームの生成物を置かない。

## 参照する正本

- `references/contract.md` — SVG の書き方の規則（受け口の契約）。
- `references/exploration.md` — 材料抽出、色の定義元の調べ方、発散、再生形式の選び方、束ね方。
- `references/motion.md` — 再生形式の作り方、周期と止まりの目安、イージング、構図の範囲、静止状態の大きさと重さ、動きの量、WebKit で崩れない書き方。
- `references/review.md` — manifest、ギャラリー、人間レビューの受け渡しと問い方、これまでの人間レビューの傾向。
- `references/self-review.md` — 観察方法、必須チェックリスト、`self-review.json`。
- `.claude/agents/showcase-pictogram-reviewer.md` — 人間へ見せる前のレビュー役。
- `scripts/` — 検査（`check_animation.py`、`check_self_review.py`）、観察（`observe_animation.cjs`、`capture_frames.cjs`）、ギャラリー（`make_review_gallery.py`、`check_gallery.cjs`）、色の実値（`resolve_color.py`）。
  - オプションは各スクリプトの `--help`。
- `${CLAUDE_PROJECT_DIR}/scripts/playwright-load.cjs` — Playwright の読み込み。
  - `scripts/` の `.cjs` が使い、一時ディレクトリに書く Node スクリプト（4 の自己チェックと 7 の 5）でも Playwright を読み込むときに使う。
  - 使い方と探す場所はファイルの冒頭。
- `${CLAUDE_PROJECT_DIR}/scripts/screen-check-devices.cjs` — 端末の名前（`iphone-16`・`iphone-6`・`pc`）を Playwright の設定に変える。
  - `check_gallery.cjs` の `--device` が使う。
  - どの端末をいつ使うかは `docs/開発/画面レビュー手順.md` の「2. 実ブラウザで描画する」。
- `DESIGN.md` の「コンポーネント」の「ゲームを表す表現」「ゲームピクトグラム」と「動き」、`docs/プロダクト/画面/SCR-001-ホーム.md`（ホーム）、`docs/adr/ADR-0016-selected-pictogram-color-motion.md`。

## 制約

- 微差を別案として数えない。
- 自動検査だけで採用・不採用を決めない。
- 自己チェックを通っていない候補を人間へ見せない。
- 人間が選んだ方向から、理由なく外れない。
