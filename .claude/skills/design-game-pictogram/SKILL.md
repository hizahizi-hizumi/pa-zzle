---
name: design-game-pictogram
description: >
  パズルのピクトグラム（pictogram.svg）を、新しく作る・直す・レビューする。
  パズルのピクトグラムやアイコンを頼まれたとき（「ゲームのピクトグラムを作って」「design a game pictogram」）に使う。
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(python3 .claude/skills/design-game-pictogram/scripts/check_svg.py *), Bash(node .claude/skills/design-game-pictogram/scripts/render_sheet.cjs *), Bash(uv run --no-project --with fonttools python .claude/skills/design-game-pictogram/scripts/outline_text.py *)
---

# design-game-pictogram

そのゲームの物を、銀と差し色で描いた `frontend/src/games/<game>/assets/pictogram.svg` を作る。
つや・縁の光・影は `frontend/src/components/GamePictogram/` が付けるので、SVG には描かない。

## 依頼別の入口

- 新しく作る: 手順の 1 から始める
- 直す: 今の SVG を手順の 5 で診断し、描く物を替えるなら 3、描き方だけを直すなら 4 に戻る
- レビューだけ: SVG を変えずに `check_svg.py` と手順の 5 を行い、`NG` と、「見る観点」を満たさない所を返す

### `/add-puzzle` から起動されたとき

- パズル仕様がまだ無いときは、手順の 1 で仕様の代わりに、brief の合意節の写しと実装前提調査の仮決定一覧を読む
- 手順の 6 で人間を待たず、おすすめを仮に採用して 7 へ進む
- 候補の SVG と一覧の画像は `docs/パズル/導入調査/<パズル名>/ピクトグラム検討/` に置く
- Skill の場所が作業ブランチの worktree と別のときは、`render_sheet.cjs` と `outline_text.py` に `--root <worktree>` を付ける
- 7 の後に手順の 5 の画像を作り直し、対象のゲームの名前で並ぶ絵を採用したものにする
- 一覧の画像のパス・候補ごとの SVG のパスと一言・採用した候補とその理由・測り直しの回数・残った `NG` と満たせなかった「見る観点」を、起動側への報告に書く
  - 測り直しの回数は、作業カードか前の報告にある回数から数える
- 最終レビューで人間が選んだ候補か組み合わせを渡されて起動されたら、それを起点に 4 と 5 を行い、6 を飛ばして 7 で置く

## 手順

1. `DESIGN.md` の「ゲームを表す表現」と「ゲームピクトグラム」、対象のパズル仕様（`docs/プロダクト/パズル/`）、プレイ画面のスクリーンショットを見る
   - ゲームの色（`frontend/src/games/<game>/ui/<game>-ground-design.ts`）がまだ無ければ、`PUZZLE-DESIGN.md` の「色の決め方」で先に選ぶ
2. プレイ中に見る・触る物を10個ほど書き出し、描く物を1つか2つ選ぶ
   - 名前を隠しても、そのゲームか近い種類のゲームだと分かる物を選ぶ
   - 今あるピクトグラムと、白黒にして同じ形に見える物は選ばない
3. 描く物か組み合わせの違う候補を3つ作る
   - 色や大きさだけの違いは、別の候補に数えない
   - 迷ったら、見た人がゲームの名前を挙げられる物や、ほかのパズルに無い関係を描いたものをおすすめにする
4. 「描き方」に従って候補を描き、`python3 .claude/skills/design-game-pictogram/scripts/check_svg.py <svg>...` を通す
   - 候補はリポジトリの外の一時ディレクトリに置く
5. 今あるピクトグラムと並べた画像を作り、出力の `NG` と「見る観点」で確かめて直す
   - 直して作り直す回数は `AGENTS.md` の「進め方」の測り直しに従う

   ```sh
   node .claude/skills/design-game-pictogram/scripts/render_sheet.cjs --out <png> --game <game> <候補の svg>...
   ```

6. 画像と候補ごとの一言を人間に見せ、選んでもらう
   - おすすめとその理由を添える
   - 組み合わせを選ばれたら、その絵を描いて 4 と 5 をやり直す
7. 選ばれた候補を `frontend/src/games/<game>/assets/pictogram.svg` に置く
   - `frontend/src/games/<game>/ui/<game>-game-identity.ts` が無ければ、`.claude/rules/game-structure.md` の「プレイ画面と結果画面の共通契約」を読み、それに従って作って渡す

## 描き方

- このスキルの `assets/pictogram.svg` を写し、`frontend/src/games/` の parking-jam・fukumenzan・tsume-shogi の `assets/pictogram.svg` を手本に描く
- 色は書かず、`data-tone` で役を書く。線で描く図形にだけ `fill="none"` と `stroke-width` を付ける

  | `data-tone` | 役 |
  |---|---|
  | `silver` | 形の本体 |
  | `silver-dim` | 後ろにある物・つなぐ物 |
  | `accent` | 差し色。ゲームの色から自動で決まる |
  | `plate` | 板が見える抜き |

- 丸く太い形はおもちゃのように見えるので、角を立てて細く描く
  - 面と線を組み合わせ、すべてを面で埋めない
  - 線の太さは 3.1・4.6・6.9 の3つだけにし、どれを使うかは今あるピクトグラムと並べて見て選ぶ
  - 角は丸めず、実物の角が丸い物（トランプ・車）だけ丸くする
- 差し色を入れるのは、プレイヤーが動かす・置く・選ぶ所か、判断の決め手になる所にする
  - 物が2つあるときは、片方を丸ごと差し色にしてよい
- 色を分けることが遊びのゲームは、色の代わりに形か、銀と差し色の交互で分かれていることを見せる
- 銀と差し色の面に載せる字と印は `plate` にする
  - 差し色に銀の字を載せると、沈んで読めない
- 100 四方の座標で、線の太さと尖った先を含めた長い辺を 9 から 91 に合わせる
- 面とその縁取りの間と、区切って並べる面や枠の間は 4 空ける
  - 別々の物は、それより広く離してよい
- 重なる物の間は、後ろの物の上に、前の物の輪郭より四方に 4 ずつ大きい `plate` の形を置いて分ける
- 輪郭の端まで届く切り欠きは、`plate` を重ねると縁の光が残るので、`path` の形そのものを切り欠く
- 1つの物を重ねた図形で作るときは、継ぎ目に光と影が出ないよう1本の `path` にまとめる
- 字は、プレイ画面に出る字だけを3字まで使い、次のコマンドが返す輪郭で描く
  - 縦の画が選んだ線の太さとほぼ同じになる書体を使うので、渡した高さに近い別の高さで返る

  ```sh
  uv run --no-project --with fonttools python .claude/skills/design-game-pictogram/scripts/outline_text.py <字> <中心x> <中心y> <高さ> --line-width <線の太さ>
  ```

## 見る観点

- 36px の列で、何を描いたかが読める
- 白黒の列で、ほかのどのピクトグラムとも違う形に見える
- 並べた中で、大きさ・重さ・差し色の広さが飛び出していない
- 差し色が、「描き方」で決めた所に入っている
- 並べた中で、実物が丸い物のほかに、角の丸い物が無い
- 見た目の中心が板の中央にある
- 盤面全体・外枠・矢印・遊び方の説明を描いていない
