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

pa-zzle の根幹となる意思決定を MADR v3 ベースの ADR として作成する。

## 引数

- `<日本語タイトル>`: ADR本文とindexで使う短いタイトル。
  - 省略時は会話 context から提案して確認する。
- ファイル名にはタイトルの意味を表す短い英語ASCII slugを使う。

## 動作フロー

### 1. 運用基盤を確認

- `docs/adr/README.md` と `docs/adr/index.csv` が存在することを確認する。
- どちらかがなければ ADR 運用基盤が不完全として停止する。
- `docs/adr/README.md` を Read し、ADR と今の決まりの正本を混同しないことを確認する。

### 2. ADR にするべき判断か確認

- `docs/adr/README.md` の作成基準をすべて満たすか確かめる。
  - 満たさない場合は ADR を作らず、理由と記録先を伝えて終える。
- 決定によって今の決まりが変わる場合は、更新が必要なコードや文書を控える。

### 3. 連番採番

- `sh .claude/skills/adr-create/scripts/next-number.sh` を実行して次の4桁の番号を得る。
  - `index.csv` と既存ファイルに同じ番号がないことを確認する。

### 4. タイトルとslugを確定

- 引数があればADRタイトルとして使用する。
- 未指定なら会話 context から日本語タイトルを1つ提案して確認する。
- タイトルの意味を表す短い英語slugを lowercase kebab-case で作る。
  - 使用できる文字はASCII英小文字・数字・ハイフンだけとする。
- ファイル名は `ADR-<NNNN>-<ascii-slug>.md` とする。

### 5. 日付取得

- `Bash(date +%Y-%m-%d)` で日付を取得し、frontmatter の `date` に入れる。

### 6. summary を生成

- `references/madr-authoring-rules.md` に従い、3文・100〜200字程度で次を含める。
  1. 何を決めたか。
  2. 主な選択肢。
  3. 決め手。
- 検索対象にしたい技術名・概念名を含める。
- この summary 文字列を ADR 本文 `## 要約` の `要約` と `docs/adr/index.csv` の `summary` に同一文字列で使用する。

### 7. ADR を作成

- `assets/adr-template.md` を Read する。
- `references/madr-authoring-rules.md` を Read する。
- 会話 context から埋められる内容は埋める。
- `status` は `docs/adr/README.md` の「status」の定義から、決定の今の状態に当たるものを選ぶ。
  - 不確定点が残って `proposed` にしたときは、残る判断点を本文で明示する。
- 検討した選択肢は原則2案以上にする。
- `### 帰結` には Good / Bad の両方を最低1件書く。
- `docs/adr/ADR-<NNNN>-<ascii-slug>.md` に Write する。

### 8. index.csv を更新

- `docs/adr/index.csv` の末尾に1行追記する。
- 6カラム `id,title,summary,status,date,path` を維持する。
- `summary` は本文と完全一致させる。
- CSV 全体を書き直さず Edit で末尾へ追加する。

### 9. 整合確認

- 作成した ADR と `index.csv` の該当行を読み、`id`・`title`・`summary`・`status`・`date`・`path` が一致することを確認する。
- 同じ論点の既存 ADR がある場合、置き換えなのか補完なのかを確認する。
  - 置き換えなら旧 ADR を自動で書き換えず、`docs/adr/README.md` の「置き換え」に沿った次の操作をユーザーへ提示する。
    - 全体を置き換える場合: 旧 ADR の `status` と index.csv の status を `superseded by ADR-<NNNN>` にする。
    - 一部を置き換える場合: 旧 ADR の `status` は変えず、front matter の `partially_superseded_by` に新 ADR の ID を足し、表題の直後に置き換えた部分を明記する。
- 置き換える場合は、新 ADR の本文に、どの ADR のどの部分を置き換えるかを書く。

### 10. 報告

- 作成した ADR パス。
- index.csv に追記した行。
- status。
- 置き換えがある場合は、旧 ADR に必要な操作（`status` または `partially_superseded_by` と注記）。
- 今の決まりの側で別途更新が必要なコード・文書があればその候補。
- `proposed` の場合は残っている判断点。

## 参照する真実情報

- `assets/adr-template.md` — ADR 本文テンプレート。
- `references/madr-authoring-rules.md` — 執筆・命名・CSV・今の決まりとの分離ルール。
- `docs/adr/README.md` — ADR 運用方針と status 定義。
- `docs/adr/index.csv` — ADR 一覧。
- `docs/adr/ADR-*.md` — 既存判断確認対象。
- `scripts/next-number.sh` — 採番時に実行するスクリプト。
  - 引数で数える `docs/adr` を渡せる（無ければ動かしたディレクトリの `docs/adr`）。
- `AGENTS.md` — 文書の位置付けと開発運用。

## 制約

- 起動 context: inline。
- `index.csv` への追記を省略しない。
- 本文 `要約` と CSV `summary` を別々の文章にしない。
- ADR を今の決まりの正本として扱わない。
- 既存 ADR の `status`・`partially_superseded_by`・置き換えの注記を自動で書き換えない。
