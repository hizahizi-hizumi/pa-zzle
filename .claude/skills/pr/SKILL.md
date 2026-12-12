---
name: pr
description: >
  今のブランチのコミット済みの変更を push し、指定した base（既定 `main`）へのオープンな PR を1つ作る。
  ブランチは作らず、レビューもしない。
  `smart-pr` やほかのスキルの手順から起動するほか、「レビューせずにPRだけ作って」「pushしてPRだけ作って」「create PR without review」と頼まれたときに使う。
  ただ「PRを作って」「create PR」「open a PR」と頼まれたときは使わず、`smart-pr` を使う。
argument-hint: "[baseBranch=main] [本文に載せること]"
allowed-tools: Read, Bash(git branch --show-current), Bash(git status *), Bash(git log *), Bash(git diff *), Bash(git push --set-upstream origin *), Bash(git push --force-with-lease), Bash(git fetch origin *), Bash(git rebase origin/main), Bash(git rebase --continue), Bash(git rebase --abort), Bash(git rev-parse HEAD), Bash(gh api repos/{owner}/{repo}/commits/*/check-runs *), Bash(gh api repos/{owner}/{repo}/pulls --method POST *), Bash(gh api repos/{owner}/{repo}/pulls/* --method GET --jq .mergeable), Bash(sleep 5)
---

# pr

引数で base（既定 `main`）と本文に載せることを受け取る。
本文に載せることを渡されたら、本文に載せる。

1. `git fetch origin <baseBranch>` を実行し、`git branch --show-current` で今のブランチを控える
   - 次のときは理由を伝えて止まる
     - fetch が失敗した（base が origin に無い）
     - 今のブランチが空（detached HEAD）
     - 今のブランチが base と同じ
       - ブランチを作って PR にするなら `smart-pr` を使うよう伝える
     - `git log origin/<baseBranch>..HEAD` にコミットが無い
2. `git status` に未コミットの変更があれば、PR に入らないことを報告に書くと控える
3. `git log origin/<baseBranch>..HEAD` と `git diff origin/<baseBranch>...HEAD` で変更を読み、目的と、利用者・契約・運用への影響をつかむ
4. `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` のメッセージの形でタイトルを書く
   - `AGENTS.md` の「検証」と `docs/開発/品質検証手順.md` を読み、次の見出しで本文を書く
     - What: 何を変えたか
     - Why: なぜ変えたか
     - Validation: `docs/開発/品質検証手順.md` の「3. 判定と根拠を残す」の形で書く
     - Impact / Risk: 利用者に見える挙動・API やデータの契約・CI や運用・移行のうち、当たるものだけ
     - 差分が大きいなら、分けられない理由とレビューする順番も書く
5. `git push --set-upstream origin <今のブランチ>` で push する
   - `origin/main` から切ったブランチは upstream が `origin/main` になっていて、`git push` だけでは失敗する
6. PR を作り、番号と URL を受け取る
   - `{owner}` と `{repo}` は `gh` が remote から埋めるので、そのまま書く

   ```bash
   gh api repos/{owner}/{repo}/pulls --method POST -f title="<タイトル>" -f head="<今のブランチ>" -f base="<baseBranch>" -F body=@- --jq '.number, .html_url' <<'PR_BODY'
   <本文>
   PR_BODY
   ```

7. base が `main` なら、`gh api repos/{owner}/{repo}/pulls/<番号> --method GET --jq .mergeable` で競合を確かめる
   - `null` は GitHub が計算中なので、`sleep 5` を挟んで5回まで取り直し、5回とも `null` ならそのことを報告に書く
   - `false`（競合している）なら `AGENTS.md` の「Git運用」を読んで従う
     - rebase するときは `git fetch origin main` の後に `git rebase origin/main` を実行して競合を解き、`git push --force-with-lease` で push する
     - 解けなければ `git rebase --abort` で戻し、競合したファイルを伝える
8. `AGENTS.md` の「検証」に従い、push したブランチのプレビューのチェックが終わるのを待つ
9. PR の base・head、7 の結果、2 で控えたこと、`AGENTS.md` の「作業報告」が決める確認先の行を伝える
   - 途中で git か gh が失敗したら、そこで止めて起きたことを伝える
     - push は取り消さない
