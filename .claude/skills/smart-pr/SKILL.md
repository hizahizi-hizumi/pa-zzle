---
name: smart-pr
description: >
  手元の差分（未コミットの変更と、作業ブランチの base に無いコミット）を、差分の大きさと変えたコードの過去の直しから決めた回数だけ
  `review-changes` でレビューして直し、コミットと PR の境界を決めて、`commit` と `pr` でオープンな PR にし、`enhance-factory` でセッションを振り返る。
  「コミットしてPRを作って」「未コミット差分をPRにして」「変更をPRにまとめて」「差分をコミット・PR化して」
  「作業内容をPRにして」「レビューしてPRにして」「変更をGitHubに上げてPRを作成して」
  「commit and create PR」「review and open a PR」「turn my changes into a PR」と頼まれたときに使う。
argument-hint: "baseBranch=main reviews=auto preview=false"
allowed-tools: Read, Glob, Bash(git branch --show-current), Bash(git status --porcelain=v1 -uall), Bash(git ls-files --others --exclude-standard), Bash(git add -N *), Bash(git diff *), Bash(git log --oneline *), Bash(git merge-base *), Bash(git fetch origin *), Bash(git switch -c *), Bash(python3 .claude/skills/smart-pr/scripts/review-rounds.py *), Bash(./scripts/verify.sh), Skill(review-changes), Skill(commit), Skill(pr), Skill(enhance-factory)
---

# smart-pr

- `baseBranch`: PR の base
  - 既定 `main`
- `reviews`: `review-changes` を回す回数
  - 既定 `auto` で、3 で決める
  - 数を渡されたらその回数にする
- `preview`: `true` なら 5 までで止め、回数と PR の計画だけを返す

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
3. `review-changes` を回す回数を決め、回数と根拠を控える
   - `reviews` に数を渡されたら、その数
   - 差分が `CLAUDE.md` の `review-changes` の決まりで `review-changes` を使わない変更に当たるなら、0
   - それ以外は `python3 .claude/skills/smart-pr/scripts/review-rounds.py "<baseRef>"` を実行し、出力の `rounds` を回数にする
     - 出力の行をすべて根拠として控える
     - 浅いクローンなら、スクリプトが `origin main` の履歴を取り足す
4. `references/pr-boundaries.md` を読む
   - `git ls-files --others --exclude-standard` で挙げた未追跡のファイルをすべて `git add -N <ファイル>` で差分に載せ、`git merge-base "<baseRef>" HEAD` で求めた基準と比べた `git diff -M --stat <基準>` と `git diff <基準>` から PR の計画を立てる
   - PR ごとに次を決める
     - 1文で言える目的
     - 含めるファイル（要るなら hunk）
     - 独立の PR か、前の PR に重ねる PR か、と作る順番
     - タイトルの候補と base
   - 1つで足りるなら分けない
     - 5つを超えそうなら、分け方を先にユーザーに示して進めてよいかを聞く
5. `preview=true` なら、3 の回数と根拠と 4 の計画を返して終える
6. 回数だけ、次を繰り返す
   1. `review-changes` を起動し、差分と会話から1〜3文にまとめた変更の意図を引数に渡す
   2. 返った指摘を直す
      - 直さない指摘は理由を控える
      - `baseBranch` が `main` でなければ、`review-changes` は `main` と比べるので、base の PR の差分に当たる指摘は除いて控える
   3. この回で何も直さなかったら、残りの回を打ち切る
   - 回数が 0 なら 6 を飛ばす
7. `docs/開発/品質検証手順.md` を読み、差分に合う検証を選んで実行する
   - 通らなければ原因を突き止めて直し、直したことを控える
     - 直して流し直す回数は `AGENTS.md` の「進め方」の測り直しに従い、回数を使い切っても通らなければ、残った失敗を控える
   - 6 と 7 の直しで 4 の境界が変わったら計画を直す
8. 1つ目の PR を作る
   - ブランチ名は `<ラベル>/<英語の短い説明>` にし、ラベルは `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` の「ラベル」からその PR の目的に合うものを選ぶ
     - 同じ名前のブランチがあって失敗したら、説明を変えて作り直す
   - `git switch -c` には `--discard-changes`・`-f` を付けない
   - 今のブランチが `baseBranch` か `main` なら `git switch -c "<ブランチ名>" "<baseRef>"` で作業ブランチを作る
     - 未コミットの変更は作業ツリーごと持ち越し、stash は使わない
   - それ以外なら今のブランチを使い、ブランチを重ねて作らない
   - `commit` スキルを、この PR に含める変更を scope にして起動する
   - `pr` スキルを `baseBranch=<baseBranch>` で起動し、本文の Validation に載せることとして次を渡す
     - レビューの回数と 3 の根拠、打ち切ったならその回
     - 各回で直したことと、直さなかった指摘とその理由
     - 7 で実行した検証と結果と直したこと、確かめられなかったこと
9. 2つ目からの PR を作る
   - ブランチ名を 8 と同じく決め、前の PR に重ねるなら前の PR のブランチから、独立なら `baseRef` から `git switch -c "<ブランチ名>" "<ブランチの起点>"` でブランチを作る
   - `commit` と `pr` を 8 と同じく起動する
     - `pr` の `baseBranch` は、独立なら入力の `baseBranch`、重ねるなら前の PR のブランチにする
   - 残りの変更がブランチの切り替えで衝突して持ち越せなければ止め、stash や reset をせずに状況を伝える
10. `enhance-factory` を起動する
    - `enhance-factory` が提案し、PO が反映を指示した改善だけを PR にするときは飛ばす
    - 結果を控える
    - 起動や振り返りができなくても、本来の作業の報告へ進む
11. 次を伝える
    - 各 PR の base と head
    - レビューの回数と根拠、各回で直したこと、直さなかった指摘とその理由
    - 7 で実行した検証と結果
    - 残った未コミットの変更があればそのこと
    - `enhance-factory` が返した改善候補、または振り返りができなかったことと理由（候補なしなら省く）
    - `pr` が返した確認先を `AGENTS.md` の「作業報告」に従ってまとめる

## 守ること

- 計画に入らない変更を捨てない

## 補助ファイル

| ファイル | 使う場面 |
|---|---|
| `scripts/review-rounds.py` | 3 でレビューの回数を決めるとき |
| `references/pr-boundaries.md` | 4 で PR の境界を決めるとき |
| `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` | 8 と 9 でブランチ名のラベルを選ぶとき |
