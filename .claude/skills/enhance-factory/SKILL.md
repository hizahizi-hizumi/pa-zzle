---
name: enhance-factory
description: >
  現在の開発セッションから、将来の開発の質・効率・自律性を高める改善機会を見つけ、根拠と反映先を提案する。
  `mode=pr` なら、PO の確認を待たずに候補をすべて PR にする。
  「今回の開発を振り返って」「開発の仕組みを改善して」「振り返って改善をPRにして」「reflect on this session」「improve the development workflow」「reflect and open PRs for the improvements」と頼まれたときと、
  smart-pr の手順から起動されたときに使う。
argument-hint: "mode=propose [PR の head ブランチ]"
allowed-tools: Read, Glob, Grep, Bash(gh api -X GET search/issues *), Bash(gh api repos/{owner}/{repo}/issues/* --method GET), Bash(git status --porcelain=v1 -- *), Bash(git fetch origin *), Bash(git branch --show-current), Bash(git log --oneline origin/*), Bash(git diff --stat origin/main...*), Bash(git merge-base --is-ancestor *), Bash(git switch -c *), EnterWorktree, ExitWorktree, Skill(add-skill), Skill(add-rule), Skill(add-agent), Skill(smart-pr)
---

# enhance-factory

- `mode`: 5 の候補をどうするか。
  - 既定 `propose` で、提案に留める。
  - `pr` なら、PO の確認を待たずに 6 で候補をすべて PR にする。
- PR の head ブランチ: `smart-pr` が作った PR のブランチで、6 で base の候補にする。

## 手順

1. 現在のセッション（再起動時は前回以降）の成功・失敗から、開発の仕組みを改善する機会を探す。
   - 要求の変更や通常の設計の試行錯誤を、仕組みの欠陥と混同しない。
   - 欠けた情報を推測で補わない。
2. 経験の原因と他の作業にも当てはまる条件を考え、1000コミット先でも価値が残る改善に絞る。
3. 候補に関係する既存の仕組みと意思決定を確かめ、解消済みの問題は除く。
   - 現状維持・削除・簡素化も含めて案を比べ、費用対効果を判断する。
     - 導入・実行・保守の費用と品質への影響を考慮する。
     - 原因や効果が未確定なら仮説として扱う。
   - 開発情報の置き場所を考えるときは `.claude/rules/context-engineering.md` を読む。
4. `docs/開発/Issue運用.md` を読み、既存Issueとの重複を確かめて反映先を選ぶ（既存Issue・新規Issue・独立PR）。
   - `mode=pr` なら反映先はすべて独立PRにし、関係する既存Issueは PR の本文で参照する。
   - `gh api -X GET search/issues -F q='repo:{owner}/{repo} is:issue <語>'` で探し、中身は `gh api repos/{owner}/{repo}/issues/<番号> --method GET` で読む。
   - 検索できなければ重複未確認とする。
5. 候補ごとに、次を短く伝える。
   - 観測事実と根拠、長期的な価値。
   - 改善案、期待効果、費用、副作用、検証方法。
   - 反映先と判断が必要なこと。
6. `mode=pr` なら、次で候補を PR にする。
   - 1 と 2 は一度だけ行い、3〜5 は PR ごとに行う。
   1. worktree に入る前に、候補ごとに PR の base を決める。
      - 直す対象のファイルが重なる候補は、1つの PR にまとめる。
      - `git status --porcelain=v1 -- <直す対象のファイル>` が空でなければ、PR にせず提案に留める。
      - `git branch --show-current` で今のブランチを求め、空なら PR にせず提案に留める。
      - 今のブランチと、`smart-pr` から受け取った PR の head ブランチを、重なりを除いて base の候補にする。
        - それぞれ `git fetch origin <ブランチ>` を実行し、失敗したブランチは base の候補から除く。
        - 今のブランチは、`git log --oneline origin/<今のブランチ>..HEAD` が空でなければ除く。
      - `git fetch origin main` の後に、base の候補ごとに `git diff --stat origin/main...origin/<ブランチ> -- <直す対象のファイル>` で直す対象が変わっているかを確かめる。
        - 1つだけ変わっていれば、そのブランチを base にする。
        - 2つ以上変わっていて、`git merge-base --is-ancestor` で確かめてそれらが1本の重なった並びに載っていれば、最も後ろのブランチを base にする。
        - それ以外で2つ以上変わっていれば、PR にせず提案に留める。
        - どれも変わっていなければ、`main` を base にする。
      - 今のブランチを base の候補から除いたときは、`git diff --stat origin/main...HEAD -- <直す対象のファイル>` が空でなければ、PR にせず提案に留める。
   2. `EnterWorktree` で worktree を作って入る。
      - セッションがすでに worktree に入っていれば、すべての候補を PR にせず提案に留める。
   3. worktree の中で `git switch -c "<ブランチ名>" "origin/<base>"` で作業ブランチを作る。
      - ブランチ名は `<ラベル>/<英語の短い説明>` にし、ラベルは `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` の「ラベル」から選ぶ。
      - 同じ名前のブランチがあって失敗したら、説明を変えて作り直す。
   4. 直す対象がスキルなら `add-skill`、ルールなら `add-rule`、エージェントなら `add-agent` を起動して直し、それ以外は直接直す。
      - 直すファイルと、起動するスキルに渡すパスは、worktree のルートからのパスにする。
      - そのスキルが置き場所をユーザーに決めてもらおうとしたら、直さずに提案に留める。
   5. `smart-pr` を `baseBranch=<base> enhance=off` で起動し、次を本文に載せることとして渡して PR にする。
      - PO の確認なしに enhance-factory が作ったこと。
      - 5 の観測事実と根拠、判断が必要なこと。
      - 関係する既存Issue、または重複未確認であること。
   - すべての候補を終えたら、2 で入った worktree から `ExitWorktree` を `action: "keep"` で呼んで出る。
   - PR にできなかった候補は、理由を控えて提案に留める。
7. `mode=pr` なら、`smart-pr` が返した PR の確認先の行と、PR にできなかった候補とその理由を伝える。

どの段階でも候補がなくなれば「改善候補なし」、振り返りに必要な情報が足りなければ「情報不足」として終える。
候補を作るための追加調査やレビューは行わない。
6 で起動したスキルが行うレビューは、そのスキルの手順どおりに行わせる。

`mode=pr` でなければ、POの指示までは提案に留める。
振り返り専用の記録は作らない。

## 補助ファイル

| ファイル | 使う場面 |
|---|---|
| `${CLAUDE_PROJECT_DIR}/.claude/skills/share/commit.md` | 6 で PR のブランチ名のラベルを選ぶとき |
