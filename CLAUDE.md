@AGENTS.md

## Claude Code

- サブエージェントに `fable` を指定しない
- メインエージェントはサブエージェントにどう調査させるか、実装させるかを考える
- メインエージェントは、PR を作るときは `smart-pr` スキルで変更をレビューして PR を作る
  - スキルの手順が PR の作り方を決めているときは、その手順に従う
    - その手順が `review-changes` を起動しないなら、PR を作る前に `loop-review` スキルで変更をレビューして直す
      - 変更がすべて `add-puzzle`・`design-puzzle-tutorial` の手順の中で作られ、その手順のレビューの後に変えていないときは、`loop-review` も `review-changes` も使わない
