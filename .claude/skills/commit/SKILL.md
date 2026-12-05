---
name: commit
description: >
  今のブランチの未コミットの変更（staged・unstaged・未追跡）を読み、変えた理由ごとのコミットに分けて作る。ブランチは作らず、push もしない。
  「コミットして」「変更をコミットして」「差分をコミットして」「適切な粒度でコミットして」「コミットを分けて」
  「commit changes」「make commits」「split into commits」と頼まれたときに使う。
argument-hint: "[scope]"
allowed-tools: Read, Bash(git branch --show-current), Bash(git status *), Bash(git diff *), Bash(git log *), Bash(git restore --staged *), Bash(git add *), Bash(git apply --cached *), Bash(git commit *)
---

# commit

引数に scope（言葉・パス・glob）を渡されたら、それに当たる変更だけをコミットする。
無ければ未コミットの変更すべて。

1. `git branch --show-current` が `main` なら、コミットせずに止め、ブランチを作って PR にするなら `smart-pr` を使うよう伝える
   - 空（detached HEAD）なら、コミットせずにそのことを伝えて止める
2. `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` を読む
3. `git status` と `git diff`（staged を含む）で変更を読み、scope に当たる変更を決める
   - 変更が無ければ伝えて終える
   - 言葉の scope で当たる範囲がはっきりしなければ、自分で当てた範囲で進め、当てた範囲を 6 で伝える
4. 2 の決まりでコミットに分け、順番とメッセージを決める
5. コミットごとに、そのコミットの変更だけを stage し、`git diff --staged` で中身を確かめてから `git commit` する
   - 先に stage されていた変更がそのコミットに入らないなら `git restore --staged` で外す
   - ファイルの一部だけを入れるときは、その hunk だけのパッチをヒアドキュメントで `git apply --cached -` に渡して stage する
     - `git add -p` は対話になるので使わない
   - scope に当たらない変更は stage しない
6. 作ったコミットを `git log --oneline` で示し、コミットせずに残した変更と、3 で自分で当てた scope の範囲があればそれも伝える
