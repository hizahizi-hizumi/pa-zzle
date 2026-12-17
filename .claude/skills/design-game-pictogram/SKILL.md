---
name: design-game-pictogram
description: >
  Designs, refines, reviews, or validates the monochrome pictogram (pictogram.svg) that identifies a game
  in the pa-zzle game list: explores many low-cost concepts before SVG production, filters candidates in
  stages, compares SVGs at real display sizes, and refines the strongest directions into a final pictogram.
  Use when asked to make or revise a game's pictogram or icon ("ゲームのピクトグラムを作って", "design a game pictogram").
  For the colored, animated showcase pictogram, use design-game-pictogram-showcase.
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(python3 .claude/skills/design-game-pictogram/scripts/check_svg.py *), Bash(python3 .claude/skills/design-game-pictogram/scripts/make_review_sheet.py *)
---

# design-game-pictogram

ゲーム一覧で対象ゲームをすぐ見分けられ、そのゲーム自身の姿を保ち、既存のピクトグラム群と並べても成り立つピクトグラムを作る。

## 引数

- 対象ゲーム・表示サイズ・色数などの制約を、引数か会話から受け取る

## 成果物

- 人間の方向選択の前: 異なる方向を代表する複数の SVG 候補、同じ実表示サイズ・同じ文脈で並べた比較表示、候補ごとの一行の方向説明
- 人間の方向選択の後: 選ばれた方向を仕上げた SVG と、`scripts/check_svg.py` の最終検査結果
- 探索中の大量の候補・内部比較・試作 SVG は、原則として一時ファイルに置く
- 方向選択の前の候補は、人間へ見せるものも、完成見本やプロダクションの成果物として扱わない

## 依頼別の入口

- 新規制作: 手順 1 から完成 SVG まで進める
- 既存 SVG の改善: 既存 SVG と利用条件を読み、手順 7 で問題を診断してから手順 8 以降で探し直して仕上げる
- レビュー・検証のみ: 対象 SVG を変えず、手順 7 の実サイズ比較と手順 10 の機械検査を行い、`references/method.md` の評価軸で findings を返す
  - 変更は頼まれたときだけ行う
- `/add-puzzle` から: 新規制作なら手順 1 から、最終レビューでの人間の選択を受けて起動されたら手順 9 から始め、次の節に従う

### `/add-puzzle` から起動されたとき

- 手順 8 で人間の方向選択を待たない
  - 磨いた候補を間引かずに並べ、比較表示に推奨する候補と理由を添える
- 推奨候補を仮採用として手順 9・10 で仕上げ、比較表示・各候補の SVG・仮採用の SVG を起動側へ返す
  - 代替案の SVG は `docs/パズル/導入調査/<パズル名>/ピクトグラム検討/` に置く
- 方向の選択は `/add-puzzle` の最終レビューで人間が行う
  - 仮採用と別の方向や組み合わせか、showcase の候補の白黒版の修正案（`/design-game-pictogram-showcase` の `base_revision`）が選ばれて起動されたら、それを起点に手順 9 から仕上げ直す

## 読むもの

- 着手時に読む
  - `DESIGN.md` の「コンポーネント」の「ゲームを表す表現」と「ゲームピクトグラム」
  - `references/method.md`（目的・評価軸・段階ごとのふるい分け・収束条件）
  - `examples/README.md` と `examples/nanpure.svg`（完成見本の品質水準）
- 評価軸の外部根拠が要るときだけ `references/research.md` を読む
- PoC の途中経緯が要るときだけ `docs/立ち上げ/ゲーム選択ピクトグラムPoC.md` を読む

## 判断の基準

- 大量生成は、AI が最終案を決めるためではなく、人間へ見せる価値のある異なる方向を見つけるために使う
  - AI の選別は人間に見せる価値のある方向を残すところまでにし、一本化しない
- 安い表現（一文の着眼点・言葉の構図案）で広く探り、有望な案だけ SVG へ進める
  - 初期探索では完成度の微差より着眼点の幅を取る
  - 生成前に候補を厳密な型へ押し込まず、構造化は生成後の選別と改善に使う
- 方向間の多様性を保ち、同じ発想の微差で選択肢を水増ししない
  - 候補数そのものを達成条件にせず、異なる有力方向を比べられることを重んじる
- 人間へ見せる前に、粗さで弱く見えないよう各候補を独立に磨き、実表示サイズ・線・余白・光学的重量・機械制約の最低品質を揃える
  - 粗案と磨いた案を同じ比較に混ぜない
- 人間の選択は、候補全体のほか「A の構図 + C の要素」のような部分選択も受け付ける
- 生成案の構造化や大量の候補の保存を目的にしない

## 動作フロー

1. 制作条件を確かめる
   - 対象ゲーム・実表示サイズ・比べる既存ピクトグラム群を確かめる
   - 指定されていないブランド規則を足さない
   - 新規 SVG は、座標系だけを持つ `assets/pictogram.svg` を複製して始める
   - 共通描画契約を守る
     - `viewBox` は `0 0 120 120`
     - 線幅は `4` と `2` のみ
     - 描画色は `var(--game-pictogram-strong)` と `var(--game-pictogram-soft)` の2色のみ
   - 形状・線端・線結合・塗り分けは対象ゲームに合わせて決める
2. SVG を作る前に、何を描くかの着眼点を一文ずつ数十案規模まで出す
3. `references/method.md` の「着眼点の選別」で弱い案と重複を落とし、異なる有望方向を複数残す
4. 残した方向ごとに、主役・補助要素・配置・余白・具体性・省略を振った構図案を複数出す
5. `references/method.md` の「構図案の選別」で、SVG にして磨く価値のある方向を複数残す
6. 方向ごとに SVG を作り、必要なら方向の中で複数試作して、その方向を最もよく表す代表案を探す
   - 内部試作は人間へ見せない
   - 機械検査は必要に応じて `python3 .claude/skills/design-game-pictogram/scripts/check_svg.py path/to/candidate.svg` で行う
7. 各方向を独立に磨き、代表サイズと最小サイズで `references/method.md` の「人間提示前の品質条件」を満たす
   - 必要なら方向の中で作り直しや分岐をし、弱い試作を捨てる
   - 一候補だけを丁寧に仕上げ、ほかをラフなまま比べない
8. 磨いた候補を同じ条件で並べ、代表サイズと最小サイズの両方を見せる

   ```sh
   python3 .claude/skills/design-game-pictogram/scripts/make_review_sheet.py \
     --output /tmp/pictogram-review.html \
     --size 112 \
     candidate-a.svg candidate-b.svg candidate-c.svg existing.svg
   ```

   - 各候補に識別子と一行の方向説明を付ける
   - 順位を付けて一案へ誘導せず、採る方向・組み合わせたい部分・探し直しの要否を人間に確かめる
   - 人間が選択を明示的に委任していなければ、最終 SVG を決めずに選択を待つ
9. 選ばれた方向か要素の組み合わせを起点に、線幅・要素間隔・余白・黒量・視覚階層・光学中心・最小サイズでの可読性を詰める
   - 部分採用なら、その意図を新しい一案へまとめて実サイズ比較をやり直す
10. 採る SVG に `scripts/check_svg.py` を実行する
    - 機械検査の結果を、意味の分かりやすさ・魅力・光学的重量の判定として扱わず、視覚評価の代わりにしたと言わない

## 完成条件

- 新規制作は、人間の方向選択を経て `references/method.md` の「最終完成」の条件を満たし、採る SVG が最終の機械検査を通ったら完了とする
  - 方向候補を見せた時点は中間成果で、選択を明示的に委任されていなければ完了にしない
- レビュー・検証のみは、対象を変えずに評価結果と機械検査結果を返したら完了とする
- `/add-puzzle` から起動されたときは、仮採用の SVG が最終の機械検査を通り、推奨と理由を添えた比較表示を返したら完了とする
- そのゲームに `pictogram-showcase.svg` があり `pictogram.svg` の図形を変えたら、showcase の静止状態に同じ図形を写し、`/design-game-pictogram-showcase` の手順 4（自己チェックとレビュー）からやり直すまでを完了に含める
  - 選んだ瞬間に変わるのを色だけにするため（`DESIGN.md` の「ゲームピクトグラム」）
  - `/add-puzzle` から起動されたときは、showcase（`pictogram-showcase.svg` か `docs/パズル/導入調査/<パズル名>/ピクトグラム検討/showcase/` の候補）があり図形を変えても、このやり直し（静止状態に図形を写し、`/design-game-pictogram-showcase` の手順 4 の 1〜4・コマ撮り・レビューをやり直す）を自分では行わない
  - 代わりに、白黒版の図形が変わったこととして `/design-game-pictogram-showcase` を起動するよう、起動側への報告の「頼むこと」に書く

## 制約

- `DESIGN.md` をこのスキルの成果物として変えない
- ゲーム本体のコンポーネントの縮小や再利用を目的にしない
- ゲーム固有の図形を無理に共通コンポーネントにしない
