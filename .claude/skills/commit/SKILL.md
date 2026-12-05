---
name: commit
description: >
  Analyzes uncommitted diffs on the current branch and creates one or more commits with appropriate
  granularity without branching or pushing. Use for "コミットして", "未コミット差分をコミットして",
  "変更をコミット", "差分をコミット", "適切な粒度でコミット", "コミットを分割して作成",
  "commit changes", "make commits", "split into commits", "コミット作成".
argument-hint: "preview=false, scope=all"
allowed-tools: Read, Glob, Bash(bash */.claude/skills/share/validate-input.sh *), Bash(git status *), Bash(git diff *), Bash(git log *), Bash(git restore --staged *), Bash(git add *), Bash(git commit -m *), TaskCreate, TaskUpdate, TaskGet, TaskList
---

# 現在ブランチへのコミット作成

現在ブランチの staged / unstaged / untracked 差分を分析し、変更を論理単位でコミットする。ブランチ作成と push は行わない。

## 入力

- `${input:preview}`: 既定 `false`。`true` ならコミット計画だけを返す。
- `${input:scope}`: 既定 `all`。自然言語、ファイルパス、glob で対象差分を限定できる。指定範囲外には触れない。

## 手順

### 1. 入力検証

1. 入力を確かめるスクリプトを動かす。`ERROR:` を出して失敗したら、その内容を報告して止まる。

   ```bash
   bash ${CLAUDE_PROJECT_DIR}/.claude/skills/share/validate-input.sh main
   ```

2. `isCreateBranch=true`（今のブランチが `main`）なら、コミットせずに止まる。作業ブランチが要るなら `commit-pr` を使うよう報告する。
3. `git status --porcelain=v1 -uall` で対象差分があることを確かめる。無ければコミットせず、その旨を報告して止まる。

### 2. ルール読込

`${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` を読む。

### 3. 差分把握

```bash
git status --porcelain=v1 -uall
git diff -M --name-status
git diff -M --stat
git diff
git diff --staged
```

`scope` がある場合は差分の意味を読み、対象部分だけに絞る。自然言語 scope の解釈に強い曖昧さが残る場合は、実行前に対象として解釈した差分を明示する。

### 4. コミット計画

2 で読んだ `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` のコア原則とまとまりの判断に当てて差分を分け、各コミットの対象ファイル / hunk、メッセージ、順序を決める。メッセージは同じファイルのメッセージ規約に従う。

### 5. コミット実行

`preview=true` なら計画だけを返して終了する。そうでなければ計画順に:

1. 必要に応じて `git restore --staged .` で staged 状態を整理する。
2. 対象だけを `git add <path>` または `git add -p` で stage する。
3. `git diff --staged` でコミット内容を再確認する。
4. `git commit -m "<message>"` を実行する。
5. 次のコミットへ進む。

計画外の差分は stage しない。途中で差分が変化した場合は残りを止め、現状を報告する。

## 参照

- `${CLAUDE_PROJECT_DIR}/.claude/skills/share/validate-input.sh` — 手順1で動かす入力の確かめ
- `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` — 手順2で読む。コミット粒度・メッセージ・履歴品質の正
