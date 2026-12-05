---
name: pr
description: >
  Creates a single open pull request from committed changes on the current branch against a specified
  base branch. Use for "PRを作って", "プルリクエストを作成して", "PRにして",
  "現在ブランチでPR作成", "create PR", "open PR".
argument-hint: "baseBranch=main, preview=false"
allowed-tools: Read, Glob, Bash(bash */.claude/skills/share/validate-input.sh *), Bash(git status *), Bash(git log *), Bash(git diff *), Bash(git push --set-upstream origin *), Bash(git push --force-with-lease), Bash(git fetch origin *), Bash(git rebase *), Bash(gh api repos/{owner}/{repo}/pulls --method POST *), Bash(gh api repos/{owner}/{repo}/pulls/* --method GET --jq .mergeable), Bash(sleep 5), Bash(find . -type f -iname *), TaskCreate, TaskUpdate, TaskGet, TaskList
---

# 現在ブランチからのオープンPR作成

現在ブランチのコミット済み差分を、指定 base（既定 `main`）に対する1つのオープンPRとして作成する。ブランチは新規作成しない。

## 入力

- `${input:baseBranch}`: 既定 `main`
- `${input:preview}`: 既定 `false`。`true` ならpush・PR作成を行わず計画のみ返す。

## 手順

### 1. 入力検証

1. 入力を確かめるスクリプトを動かす。`ERROR:` を出して失敗したら、その内容を報告して止まる。

   ```bash
   bash ${CLAUDE_PROJECT_DIR}/.claude/skills/share/validate-input.sh <baseBranch>
   ```

2. `isCreateBranch=true`（今のブランチが baseBranch と同じ）なら止まる。ブランチを作ってPRにするなら `commit-pr` を使うよう報告する。
3. `git log <baseRef>..HEAD --oneline` にコミット差分があることを確かめる。無ければ止まる。
4. `git status --porcelain` に未コミット差分がある場合、それらはPRに含まれないことを明示する。含める必要があるなら `commit-pr` を使う。

### 2. ルールとテンプレート

- `find . -type f -iname "*pull_request*template*"` でリポジトリ内テンプレートを探し、存在すれば4の本文の形より優先する。
- `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` のメッセージ規約を読む。タイトルのラベル・scope に使う。
- `AGENTS.md` の「検証」と `docs/開発/品質検証手順.md` を読む。4で Validation を書くのに使う。

### 3. 差分把握

```bash
git log "<baseRef>..HEAD" --oneline
git diff -M --name-status "<baseRef>...HEAD"
git diff -M --stat "<baseRef>...HEAD"
git diff "<baseRef>...HEAD"
```

変更目的、利用者影響、実装・テスト・文書・運用への影響を把握する。

### 4. PR内容設計

タイトルは「何が変わるか」が1行で分かる、短く具体的なものにする。

本文には以下を含める。

- What: 変更内容
- Why: 背景・理由
- Validation: 2で読んだ `AGENTS.md` の「検証」と `docs/開発/品質検証手順.md` に従って書く
- Impact / Risk: 次のうち該当するものだけ
  - 利用者向け挙動への影響
  - API / データ契約への影響
  - 実行環境・CI・運用への影響
  - breaking change や移行の有無

差分が大きい場合は、分割できない理由と推奨レビュー順序を本文に書く。

ADRに関係する重要判断が含まれる場合は、既存ADRへの参照または新規ADR要否を本文に記載してよい。ただしADR作成をこのSkillが勝手に行わない。

### 5. push

`preview=true` ならここで終了する。

今の upstream によらず、同じ名前のリモートブランチを upstream にして push する。`origin/main` から切ったブランチは upstream が `origin/main` になっていて、`git push` だけでは失敗するため。

```bash
git push --set-upstream origin "<currentBranch>"
```

### 6. PR作成

REST API で PR を作り、番号と URL を受け取る。URL は報告に書く。`{owner}` と `{repo}` は `gh` が git の remote から埋めるので、そのまま書く。

```bash
gh api repos/{owner}/{repo}/pulls --method POST -f title="<title>" -f head="<currentBranch>" -f base="<baseBranch>" -F body=@- --jq '.number, .html_url' <<'PR_BODY'
<PR本文>
PR_BODY
```

### 7. 作業完了時の競合確認

`baseBranch=main` の場合だけ、PR作成後にGitHub上の競合状態を確認する。

1. 競合しているかを取る。`null` の間は GitHub が計算中なので、`sleep 5` の後に取り直す。5回取っても `null` なら、そのことを報告して終える。

   ```bash
   gh api repos/{owner}/{repo}/pulls/<number> --method GET --jq .mergeable
   ```

2. `false` なら競合している、`true` なら競合していないとし、その結果を `AGENTS.md` の「Git運用」の作業完了時の決まりに当てる。
3. rebase するときは、`git fetch origin main` の後、作業ブランチを `origin/main` へ rebase して競合を解消し、`git push --force-with-lease` で push する。

## エラー処理

Git / push / gh が失敗したら、その時点で停止して事実だけを報告する。push済みでPR作成だけ失敗した場合、pushを取り消さない。

## 参照

- `${CLAUDE_PROJECT_DIR}/.claude/skills/share/validate-input.sh` — 手順1で動かす入力の確かめ
- `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` — 手順2で読む。タイトル用ラベル・scope
- `AGENTS.md` の「検証」と `docs/開発/品質検証手順.md` — 手順2で読む。Validation の書き方
- `AGENTS.md` の「Git運用」 — 手順7で、rebase するかを決めるのに当てる
