---
name: pr
description: >
  今のブランチのコミット済みの変更を push し、指定した base（既定 `main`）へのオープンな PR を1つ作る。
  ブランチは作らず、レビューもしない。
  `smart-pr` やほかのスキルの手順から起動するほか、レビューせずに PR だけ作るよう頼まれたとき（「レビューせずにPRだけ作って」「create PR without review」）に使う。
  レビューも含めて PR を作るよう頼まれたときは `smart-pr` を使う。
argument-hint: "[baseBranch=main] [本文に載せること]"
allowed-tools: Read, Bash(bash .claude/skills/pr/scripts/state.sh *), Bash(bash .claude/skills/pr/scripts/mergeable.sh *), Bash(git log *), Bash(git diff *), Bash(git push --set-upstream origin *), Bash(git push --force-with-lease), Bash(git fetch origin *), Bash(git rebase origin/main), Bash(git rebase --continue), Bash(git rebase --abort), Bash(git rev-parse HEAD), Bash(gh api repos/{owner}/{repo}/commits/*/check-runs *), Bash(gh api repos/{owner}/{repo}/pulls --method POST *)
---

# pr

引数で base（既定 `main`）と本文に載せることを受け取り、本文に載せることは本文に載せる。

1. `bash .claude/skills/pr/scripts/state.sh <baseBranch>` で base を取り込み、今のブランチ・未コミットの変更・base に無いコミットを控える
   - 次のときは理由を伝えて止まる
     - `fetch-failed`（base が origin に無い）
     - 今のブランチが空（detached HEAD）
     - 今のブランチが base と同じ
       - ブランチを作って PR にするなら `smart-pr` を使うよう伝える
     - base に無いコミットが無い
   - 未コミットの変更があれば、PR に入らないことを報告に書く
2. `git log origin/<baseBranch>..HEAD` と `git diff origin/<baseBranch>...HEAD` で変更を読み、目的と、利用者・契約・運用への影響をつかむ
3. `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` のメッセージの形でタイトルを書く
   - `AGENTS.md` の「検証」と `docs/開発/品質検証手順.md` を読み、次の見出しで本文を書く
     - What: 何を変えたか
     - Why: なぜ変えたか
     - Validation: `docs/開発/品質検証手順.md` の「3. 判定と根拠を残す」の形で書く
     - Impact / Risk: 利用者に見える挙動・API やデータの契約・CI や運用・移行のうち、当たるものだけ
     - 差分が大きいなら、分けられない理由とレビューする順番も書く
4. `git push --set-upstream origin <今のブランチ>` で push する
   - `origin/main` から切ったブランチは upstream が `origin/main` になっていて、`git push` だけでは失敗する
5. PR を作り、番号と URL を受け取る
   - `{owner}` と `{repo}` は `gh` が remote から埋めるので、そのまま書く

   ```bash
   gh api repos/{owner}/{repo}/pulls --method POST -f title="<タイトル>" -f head="<今のブランチ>" -f base="<baseBranch>" -F body=@- --jq '.number, .html_url' <<'PR_BODY'
   <本文>
   PR_BODY
   ```

6. base が `main` なら、`bash .claude/skills/pr/scripts/mergeable.sh <番号>` で競合を確かめる
   - GitHub の計算中（`null`）なら5秒おきに5回まで取り直すので、`null` が出たらそのことを報告に書く
   - `false`（競合している）なら `AGENTS.md` の「Git運用」を読んで従う
     - rebase するときは `git fetch origin main` の後に `git rebase origin/main` を実行して競合を解き、`git push --force-with-lease` で push する
     - 解けなければ `git rebase --abort` で戻し、競合したファイルを伝える
7. `AGENTS.md` の「検証」に従い、push したブランチのプレビューのチェックが終わるのを待つ
8. PR の base・head、6 の結果、1 で控えた未コミットの変更、`AGENTS.md` の「作業報告」が決める確認先の行を伝える
   - 途中で git か gh が失敗したら、そこで止めて起きたことを伝える
     - push は取り消さない

## 補助ファイル

| ファイル | 使う場面 |
|---|---|
| `scripts/state.sh` | 1 で手元の状態を確かめるとき |
| `scripts/mergeable.sh` | 6 で競合を確かめるとき |
| `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` | 3 でタイトルを書くとき |
