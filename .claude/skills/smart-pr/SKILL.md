---
name: smart-pr
description: >
  手元の差分（未コミットの変更と、作業ブランチの base に無いコミット）を `loop-review` でレビューして直し、コミットと PR の境界を決めて、`commit` と `pr` でオープンな PR にする。
  既定ではその後 `enhance-factory` でセッションを振り返り、改善を Issue に起票する。
  手元の変更を PR にしたいと頼まれたとき（「PRにして」「create PR」）に使う。
  レビューせずに PR だけ作るときは `pr` を使う。
argument-hint: "baseBranch=main reviews=auto preview=false enhance=on [本文に載せること]"
allowed-tools: Read, Glob, Bash(bash .claude/skills/smart-pr/scripts/state.sh *), Bash(bash .claude/skills/smart-pr/scripts/diff.sh *), Bash(git status --porcelain=v1 -uall), Bash(git diff *), Bash(git log --oneline *), Bash(git switch -c *), Bash(./scripts/verify.sh), Skill(loop-review), Skill(commit), Skill(pr), Skill(enhance-factory)
---

# smart-pr

- `baseBranch`: PR の base
  - 既定 `main`
- `reviews`: `loop-review` に渡す、`review-changes` を回す回数
  - 既定 `auto`
- `preview`: `true` なら 4 で止め、レビューの回数と PR の計画だけを返す
- `enhance`: `off` なら 10 で `enhance-factory` を起動しない
  - 既定 `on`
- 本文に載せること: 8 と 9 で `pr` に渡し、PR の本文に載せさせる

以下 `<baseRef>` は `origin/<baseBranch>` を指す。

## 手順

1. `bash .claude/skills/smart-pr/scripts/state.sh <baseBranch>` で base を取り込み、今のブランチ・未コミットの変更・base に無いコミットを控える
   - `fetch-failed` なら、base が origin に無いことを伝えて終える
   - ブランチが空（detached HEAD）なら伝えて終える
2. 手元の差分から次のときは伝えて終える
   - 未コミットの変更も base に無いコミットも無い
   - 今のブランチが `baseBranch` か `main` で、base に無いコミットがある
     - そのブランチに直接入ったコミットは新しいブランチへ持ち越さないことも伝える
3. `bash .claude/skills/smart-pr/scripts/diff.sh <baseBranch>` で未追跡のファイルを差分に載せて差分を読み、PR の計画を立てる
   - 未コミットの変更が無く、base に無いコミットだけなら1つの PR にする
   - それ以外は `references/pr-boundaries.md` を読んで境界を決める
   - PR ごとに次を決める
     - 1文で言える目的
     - 含めるファイル（要るなら hunk）
     - 独立の PR か、前の PR に重ねる PR か、と作る順番
     - タイトルの候補と base
   - 5つを超えそうなら、分け方を先にユーザーに示して進めてよいかを聞く
4. `preview=true` なら、`loop-review` を `baseBranch=<baseBranch> reviews=<reviews> preview=true` で起動し、返った回数と根拠と 3 の計画を返して終える
5. `loop-review` を `baseBranch=<baseBranch> reviews=<reviews>` で起動し、差分と会話から1〜3文にまとめた変更の意図を渡す
   - 返った回数と根拠、打ち切ったならその回、各回で直したこと、直さなかった指摘とその理由を、以下「レビューの結果」として控える
6. `docs/開発/品質検証手順.md` を読み、差分に合う検証を選んで実行する
   - 本文に載せることで、同じ差分で通した検証を渡されていたら、その検証は流し直さない
   - 通らなければ直して流し直し、直したことと、`AGENTS.md` の測り直しの上限で残った失敗を控える
   - 5 と 6 の直しで 3 の境界が変わったら、`references/pr-boundaries.md` を読んで計画を直す
7. 8 と 9 で作るブランチの名前を `<ラベル>/<英語の短い説明>` にする
   - ラベルは `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` の「ラベル」からその PR の目的に合うものを選ぶ
   - `git switch -c` が同名のブランチで失敗したら、説明を変えて作り直す
   - `git switch -c` には `--discard-changes`・`-f` を付けない
8. 1つ目の PR を作る
   - 今のブランチが `baseBranch` か `main` なら `git switch -c "<ブランチ名>" "<baseRef>"` で作業ブランチを作る
     - 未コミットの変更は作業ツリーごと持ち越し、stash は使わない
   - それ以外なら今のブランチを使い、ブランチを重ねて作らない
   - `commit` スキルを、この PR に含める変更を scope にして起動する
   - `pr` スキルを `baseBranch=<baseBranch>` で起動し、本文の Validation に載せることとして次を渡す
     - レビューの結果
     - 6 で実行した検証と結果と直したこと、確かめられなかったこと
   - 引数で本文に載せることを受け取っていたら、それも `pr` に本文に載せることとして渡す
9. 2つ目からの PR を作る
   - 前の PR に重ねるなら前の PR のブランチから、独立なら `baseRef` から `git switch -c "<ブランチ名>" "<ブランチの起点>"` でブランチを作る
   - `commit` と `pr` を 8 と同じく起動する
     - `pr` の `baseBranch` は、独立なら入力の `baseBranch`、重ねるなら前の PR のブランチにする
   - 残りの変更がブランチの切り替えで衝突して持ち越せなければ止め、stash や reset をせずに状況を伝える
10. `enhance=off` でなければ `enhance-factory` を起動して結果を控える
    - 起動や振り返りができなくても、本来の作業の報告へ進む
11. 次を伝える
    - 各 PR の base と head
    - レビューの結果
    - 6 で実行した検証と結果
    - 残った未コミットの変更があればそのこと
    - `enhance-factory` が返したこと、または起動や振り返りができなかったことと理由
      - `enhance=off` のときと、改善候補が無かったときは省く
    - `pr` が返した PR の確認先を `AGENTS.md` の「作業報告」に従ってまとめる

## 守ること

- 計画に入らない変更を捨てない

## 補助ファイル

| ファイル | 使う場面 |
|---|---|
| `scripts/state.sh` | 1 と 2 で手元の差分を確かめるとき |
| `scripts/diff.sh` | 3 で計画のために差分を読むとき |
| `references/pr-boundaries.md` | 3 で未コミットの変更を含む差分の PR の境界を決めるときと、6 で境界を直すとき |
| `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` | 7 でブランチ名のラベルを選ぶとき |
