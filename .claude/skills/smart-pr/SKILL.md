---
name: smart-pr
description: >
  手元の差分（未コミットの変更と、作業ブランチの base に無いコミット）を `loop-review` でレビューして直し、コミットと PR の境界を決めて、
  `commit` と `pr` でオープンな PR にし、`enhance-factory` でセッションを振り返る（既定では改善を PR にする）。
  「PRを作って」「PRにして」「プルリクエストを作って」「コミットしてPRを作って」「未コミット差分をPRにして」「変更をPRにまとめて」
  「差分をコミット・PR化して」「作業内容をPRにして」「レビューしてPRにして」「変更をGitHubに上げてPRを作成して」
  「create PR」「open PR」「commit and create PR」「review and open a PR」「turn my changes into a PR」と頼まれたときに使う。
argument-hint: "baseBranch=main reviews=auto preview=false enhance=auto [本文に載せること]"
allowed-tools: Read, Glob, Bash(git branch --show-current), Bash(git status --porcelain=v1 -uall), Bash(git ls-files --others --exclude-standard), Bash(git add -N *), Bash(git diff *), Bash(git log --oneline *), Bash(git merge-base *), Bash(git fetch origin *), Bash(git switch -c *), Bash(./scripts/verify.sh), Skill(loop-review), Skill(commit), Skill(pr), Skill(enhance-factory)
---

# smart-pr

- `baseBranch`: PR の base
  - 既定 `main`
- `reviews`: `loop-review` に渡す、`review-changes` を回す回数
  - 既定 `auto`
- `preview`: `true` なら 4 で止め、レビューの回数と PR の計画だけを返す
- `enhance`: 10 で `enhance-factory` に渡す使い方
  - 既定 `auto` で、`mode=pr` を渡して改善をすべて PO の確認なしに PR にさせる
  - `propose` なら `mode=propose` を渡して提案だけをさせる
  - `off` なら起動しない
- 本文に載せること: 8 と 9 で `pr` に渡し、PR の本文に載せさせる

## 手順

1. `git fetch origin main` と、`baseBranch` が `main` でなければ `git fetch origin <baseBranch>` を実行する
   - fetch が失敗したら、base が origin に無いことを伝えて終える
   - `git branch --show-current` で今のブランチを控え、空（detached HEAD）なら伝えて終える
   - 以下 `<baseRef>` は `origin/<baseBranch>` を指す
2. 手元の差分を確かめる
   - `git status --porcelain=v1 -uall` で未コミットの変更を挙げる
   - `git log --oneline "<baseRef>..HEAD"` で base に無いコミットを挙げる
   - どちらも無ければ、PR にする差分が無いことを伝えて終える
   - 今のブランチが `baseBranch` か `main` で、コミットがあれば、そのブランチに直接入ったコミットは新しいブランチへ持ち越さないことを伝えて終える
3. `references/pr-boundaries.md` を読む
   - `git ls-files --others --exclude-standard` で挙げた未追跡のファイルをすべて `git add -N <ファイル>` で差分に載せ、`git merge-base "<baseRef>" HEAD` で求めた基準と比べた `git diff -M --stat <基準>` と `git diff <基準>` から PR の計画を立てる
   - PR ごとに次を決める
     - 1文で言える目的
     - 含めるファイル（要るなら hunk）
     - 独立の PR か、前の PR に重ねる PR か、と作る順番
     - タイトルの候補と base
   - 1つで足りるなら分けない
   - 未コミットの変更が無く、base に無いコミットだけなら分けない
   - 5つを超えそうなら、分け方を先にユーザーに示して進めてよいかを聞く
4. `preview=true` なら、`loop-review` を `baseBranch=<baseBranch> reviews=<reviews> preview=true` で起動し、返った回数と根拠と 3 の計画を返して終える
5. `loop-review` を `baseBranch=<baseBranch> reviews=<reviews>` で起動し、差分と会話から1〜3文にまとめた変更の意図を渡す
   - 返った回数と根拠、打ち切ったならその回、各回で直したこと、直さなかった指摘とその理由を控える
6. `docs/開発/品質検証手順.md` を読み、差分に合う検証を選んで実行する
   - 本文に載せることで、同じ差分で通した検証を渡されていたら、その検証は流し直さない
   - 通らなければ原因を突き止めて直し、直したことを控える
     - 直して流し直す回数は `AGENTS.md` の「進め方」の測り直しに従い、回数を使い切っても通らなければ、残った失敗を控える
   - 5 と 6 の直しで 3 の境界が変わったら計画を直す
7. 8 と 9 で作るブランチの名前を決める
   - `<ラベル>/<英語の短い説明>` にし、ラベルは `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` の「ラベル」からその PR の目的に合うものを選ぶ
   - 同じ名前のブランチがあって `git switch -c` が失敗したら、説明を変えて作り直す
   - `git switch -c` には `--discard-changes`・`-f` を付けない
8. 1つ目の PR を作る
   - 今のブランチが `baseBranch` か `main` なら `git switch -c "<ブランチ名>" "<baseRef>"` で作業ブランチを作る
     - 未コミットの変更は作業ツリーごと持ち越し、stash は使わない
   - それ以外なら今のブランチを使い、ブランチを重ねて作らない
   - `commit` スキルを、この PR に含める変更を scope にして起動する
   - `pr` スキルを `baseBranch=<baseBranch>` で起動し、本文の Validation に載せることとして次を渡す
     - 5 で控えたレビューの回数と根拠、打ち切ったならその回、各回で直したこと、直さなかった指摘とその理由
     - 6 で実行した検証と結果と直したこと、確かめられなかったこと
   - 引数で本文に載せることを受け取っていたら、それも `pr` に本文に載せることとして渡す
9. 2つ目からの PR を作る
   - 前の PR に重ねるなら前の PR のブランチから、独立なら `baseRef` から `git switch -c "<ブランチ名>" "<ブランチの起点>"` でブランチを作る
   - `commit` と `pr` を 8 と同じく起動する
     - `pr` の `baseBranch` は、独立なら入力の `baseBranch`、重ねるなら前の PR のブランチにする
   - 残りの変更がブランチの切り替えで衝突して持ち越せなければ止め、stash や reset をせずに状況を伝える
10. `enhance` に従って `enhance-factory` を起動する
    - `enhance-factory` の改善だけを PR にするときは飛ばす
    - `enhance=auto` なら、8 と 9 で作った PR の head ブランチも渡す
    - 結果を控える
    - 起動や振り返りができなくても、本来の作業の報告へ進む
11. 次を伝える
    - 各 PR の base と head
    - 5 で控えたレビューの回数と根拠、打ち切ったならその回、各回で直したこと、直さなかった指摘とその理由
    - 6 で実行した検証と結果
    - 残った未コミットの変更があればそのこと
    - `enhance-factory` が返した改善候補、PR にできなかった候補とその理由、または振り返りができなかったことと理由
      - 10 を飛ばしたときと、`enhance=off` のときと、改善候補が無かったときは省く
    - `pr` と `enhance-factory` が返した PR の確認先を `AGENTS.md` の「作業報告」に従ってまとめる

## 守ること

- 計画に入らない変更を捨てない

## 補助ファイル

| ファイル | 使う場面 |
|---|---|
| `references/pr-boundaries.md` | 3 で PR の境界を決めるとき |
| `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` | 7 でブランチ名のラベルを選ぶとき |
