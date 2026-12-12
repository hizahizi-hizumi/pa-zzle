---
name: enhance-factory
description: >
  現在の開発セッションから、将来の開発の質・効率・自律性を高める改善機会を見つけ、根拠と反映先を提案する。
  `mode=discussion` なら、候補をラベル `factory` の Discussion に起票する。
  開発の振り返りや開発の仕組みの改善を頼まれたとき（「今回の開発を振り返って」「reflect on this session」）と、smart-pr の手順から起動されたときに使う。
argument-hint: "mode=propose"
allowed-tools: Read, Glob, Grep, Bash(bash .claude/skills/enhance-factory/scripts/discussion.sh *)
---

# enhance-factory

- `mode`: 5 の候補をどうするか。
  - 既定 `propose` で、提案に留める。
  - `discussion` なら、6 で候補を Discussion に起票する。

## 手順

1. 現在のセッション（再起動時は前回以降）の成功・失敗から、開発の仕組みを改善する機会を探す。
   - 要求の変更や通常の設計の試行錯誤を、仕組みの欠陥と混同しない。
2. 経験の原因と他の作業にも当てはまる条件を考え、1000コミット先でも価値が残る改善に絞る。
3. 候補に関係する既存の仕組みと意思決定を確かめ、解消済みの問題は除く。
   - 現状維持・削除・簡素化も含めて案を比べ、導入・実行・保守の費用と品質への影響から費用対効果を判断する。
     - 原因や効果が未確定なら仮説として扱う。
   - 開発情報の置き場所を考えるときは `.claude/rules/context-engineering.md` を読む。
4. 候補ごとに、主題を表す語1つで `bash .claude/skills/enhance-factory/scripts/discussion.sh search '<語>'` を実行し、出たタイトルから同じものを探す。
   - 出なければ、言い換えた語でもう1回だけ探す。
   - スクリプトが失敗したら重複未確認とする。
5. 候補ごとに、次を短く伝える。
   - 観測事実と根拠、長期的な価値。
   - 改善案、期待効果、費用、副作用、検証方法。
   - 反映先と判断が必要なこと。
   - 同じ Discussion、または重複未確認であること。
6. `mode=discussion` なら、候補ごとに次で起票する。
   - 5 で伝えたことを本文にし、PO の確認なしに enhance-factory が起票したことを添える。
   - 重複未確認の候補は、起票せずに 7 で重複未確認として伝える。
   - 同じ Discussion があれば、`bash .claude/skills/enhance-factory/scripts/discussion.sh comment <番号> <<'EOF'` の形で本文をヒアドキュメントで渡してコメントする。
   - 無ければ、`bash .claude/skills/enhance-factory/scripts/discussion.sh create '<タイトル>' <<'EOF'` の形で本文をヒアドキュメントで渡して起票する。
   - スクリプトが失敗したら、残りの候補も起票せず提案に留め、失敗の出力を控える。
7. `mode=discussion` なら、起票・コメントした Discussion の URL と、起票しなかった候補とその理由を伝える。

どの段階でも候補がなくなれば「改善候補なし」、振り返りに必要な情報が足りなければ「情報不足」として終える。
3 と 4 の確認のほかに、候補を作るための追加調査やレビューは行わない。
振り返り専用の記録は作らない。

## 補助ファイル

| ファイル | 使う場面 |
|---|---|
| `scripts/discussion.sh` | 4 で Discussion を探すときと、6 で起票・コメントするとき |
