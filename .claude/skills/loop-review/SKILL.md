---
name: loop-review
description: >
  今のブランチの変更を、差分の大きさと変えたコードの過去の直しから決めた回数だけ `review-changes` でレビューして直すことを繰り返し、回数と根拠・直したこと・直さなかった指摘を報告する。
  レビューと直しを繰り返すよう頼まれたとき（「レビューして直して」「review and fix my changes」）と、`smart-pr` の手順から起動されたときに使う。
  レビューの指摘を報告するだけのときは `review-changes` を使う。
argument-hint: "baseBranch=main reviews=auto preview=false [変更の意図]"
allowed-tools: Bash(git fetch origin *), Bash(python3 .claude/skills/loop-review/scripts/review-rounds.py *), Skill(review-changes)
---

# loop-review

- `baseBranch`: 比べる base
  - 既定 `main`
- `reviews`: `review-changes` を回す回数
  - 既定 `auto` で、2 で決める
- `preview`: `true` なら 3 で止める
- 変更の意図: 4 で `review-changes` に渡す
  - 渡されなければ、差分と会話から1〜3文にまとめる

## 手順

1. `git fetch origin main` を、`baseBranch` が `main` でなければ `git fetch origin main <baseBranch>` を実行する
   - 失敗したら、base が origin に無いことを伝えて終える
   - 以下 `<baseRef>` は `origin/<baseBranch>` を指す
2. 回数を決め、回数と根拠を控える
   - `reviews` に数を渡されたら、その数
   - `smart-pr` やほかのスキルの手順から起動され、差分が `CLAUDE.md` の `review-changes` の決まりで `review-changes` を使わない変更に当たるなら、0
   - それ以外は `python3 .claude/skills/loop-review/scripts/review-rounds.py "<baseRef>"` を実行し、出力の `rounds` を回数にする
     - 出力の行をすべて根拠として控える
3. `preview=true` なら、回数と根拠を返して終える
4. 回数だけ、次を繰り返す
   1. `review-changes` を起動し、変更の意図を引数に渡す
   2. 返った指摘を直す
      - 直さない指摘は理由を控える
      - `baseBranch` が `main` でなければ、`review-changes` は `main` と比べるので、base の差分に当たる指摘は除いて控える
   3. この回で何も直さなかったら、残りの回を打ち切る
5. 次を伝える
   - 回数と 2 の根拠、打ち切ったならその回
   - 各回で直したことと、直さなかった指摘とその理由

## 守ること

- 直した変更はコミットしない

## 補助ファイル

| ファイル | 使う場面 |
|---|---|
| `scripts/review-rounds.py` | 2 でレビューの回数を決めるとき |
