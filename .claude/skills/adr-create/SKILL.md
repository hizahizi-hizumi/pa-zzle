---
name: adr-create
description: >
  Creates a new ADR (Any Decision Record) under docs/adr/, assigns the next NNNN sequence
  number, and appends a searchable summary to docs/adr/index.csv.
  The optional title is Japanese and the filename uses an ASCII slug.
  Use when asked to record a decision as a new ADR ("意思決定を ADR に残して", "record a decision").
  To look up existing ADRs, use adr-reference.
argument-hint: "<日本語タイトル>?"
allowed-tools: Read, Write, Edit, Glob, Grep, Bash(date +%Y-%m-%d), Bash(sh .claude/skills/adr-create/scripts/next-number.sh)
---

# adr-create

引数の日本語タイトルを ADR 本文と index.csv のタイトルに使う。

1. `docs/adr/README.md` と `docs/adr/index.csv` があるかを確かめる
   - どちらかが無ければ、ADR の運用基盤が不完全なことを伝えて止まる
2. `docs/adr/README.md` を読み、決定が「作成基準」をすべて満たすかを確かめる
   - 満たさなければ ADR を作らず、理由と記録先を伝えて終える
   - 決定で今の決まりが変わるなら、更新が要るコードや文書を控える
3. `sh .claude/skills/adr-create/scripts/next-number.sh` で次の4桁の番号を得る
   - 引数で数える `docs/adr` のパスを渡せる（無ければ動かしたディレクトリの `docs/adr`）
   - `index.csv` と既存のファイルに同じ番号が無いことを確かめる
4. タイトルを決める
   - 引数が無ければ、会話から日本語のタイトルを1つ提案してユーザーに確かめる
5. `assets/adr-template.md` と `references/madr-authoring-rules.md` を読み、規約に沿って slug・summary・本文を書く
   - `date` は `date +%Y-%m-%d` で得る
   - `status` は `docs/adr/README.md` の「status」から決定の今の状態に当たるものを選ぶ
     - 不確定な点が残って `proposed` にしたら、残る判断点を本文に書く
   - 会話から埋められる内容は埋める
   - `docs/adr/ADR-<NNNN>-<ascii-slug>.md` に Write する
6. `docs/adr/index.csv` の末尾に1行を Edit で足す
   - CSV 全体を書き直さない
7. 作った ADR と `index.csv` の行を読み、`id`・`title`・`summary`・`status`・`date`・`path` が一致することを確かめる
8. 同じ論点の既存 ADR があれば、置き換えか補完かを確かめる
   - 置き換えなら、新 ADR の本文に、どの ADR のどの部分を置き換えるかを書く
   - 旧 ADR は書き換えず、`docs/adr/README.md` の「置き換え」に沿って旧 ADR と index.csv に要る操作をユーザーに示す
9. 次を伝える
   - 作った ADR のパス
   - index.csv に足した行
   - status
   - 置き換えがあれば、旧 ADR に要る操作（`status` か `partially_superseded_by` と注記）
   - 今の決まりの側で別に更新が要るコード・文書の候補
   - `proposed` なら残る判断点

## 守ること

- 本文の `要約` と CSV の `summary` を別の文章にしない
- ADR を今の決まりの正本として扱わない
- 既存 ADR の `status`・`partially_superseded_by`・置き換えの注記を自動で書き換えない

## 補助ファイル

| ファイル | 使う場面 |
|---|---|
| `scripts/next-number.sh` | 3 で番号を得るとき |
| `assets/adr-template.md` | 5 で本文を書くとき |
| `references/madr-authoring-rules.md` | 5 で slug・summary・本文・index.csv の行を書くとき |
