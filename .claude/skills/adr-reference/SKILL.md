---
name: adr-reference
description: >
  Looks up existing Any Decision Records under docs/adr/ by ADR-NNNN identifier or keyword,
  searching docs/adr/index.csv first and reading bodies as needed.
  Use when asked to find past decisions or why something was decided ("過去の意思決定を確認して", "look up ADR").
  To record a new decision, use adr-create.
argument-hint: "<ADR-NNNN | keyword>"
allowed-tools: Read, Glob, Grep
---

# adr-reference

`docs/adr/index.csv` を先に引き、ADR 本文の Read を最小にする。
結果は `references/output-format.md` の形で返す。

- 引数が `^ADR-\d{4}$` に一致すれば ID 指定、それ以外はキーワード検索にする
- 引数が空なら、ID かキーワードを求めて止まる

## ID 指定

1. `docs/adr/ADR-<NNNN>-*.md` を Glob する
   - 0件なら見つからないことを返す
   - 2件以上なら連番の重複として止まり、当たったパスを並べる
2. 1件ならそのファイルを Read し、frontmatter と本文を示す
   - `status` が `superseded by ADR-NNNN` なら置き換え先を、`partially_superseded_by` があれば置き換え先と置き換えた部分を、本文の前に示す

## キーワード検索

1. `docs/adr/index.csv` をキーワードで Grep し、当たった行を候補にする
2. 次のときだけ `docs/adr/ADR-*.md` も Grep し、当たった ADR の summary は index.csv の行から得る
   - index.csv で0件
   - 固有名詞・数値・コード断片など、summary に出にくい語を探している
   - ユーザーが本文の検索を求めた
3. ファイルごとに重複を除き、最大10件を返す
   - 10件を超えたら連番の新しい順に上位10件だけを返し、絞り込みを促す
4. 置き換えを示す
   - superseded は index.csv の `status` で分かる
   - `partially_superseded_by` は front matter にだけあるので、`docs/adr/ADR-*.md` を `^partially_superseded_by:` で Grep して候補に当たるかを確かめる
   - 当たった ADR は、front matter と表題の直後の置き換えの注記だけを Read して置き換え先と置き換えた部分を得る

## 本文を読むとき

- 最初から全件の本文を Read しない
- ユーザーが全文や詳細を求めたとき、選択肢の良し悪しや帰結を見ないと判断できないとき、置き換えの関係を詳しく追うときは、キーワード検索でも本文を Read する
- 10件を超える本文を一度に示さない

## 今の決まりを問われたとき

ADR は意思決定の記録で、今の決まりの正本ではない。
今の決まりや実装を問われたら、ADR だけで答えを確定せず、次をする。

1. ADR から意思決定の背景・比較・理由と関係する論点をつかむ
2. `AGENTS.md` の文書の案内と、関係するコード・設定・文書を Read する
3. 今の実装・文書と ADR が食い違えば今の事実を優先し、ADR の `status` / `partially_superseded_by` が古い可能性を指摘する

## 守ること

- ADR や index.csv を書き換えず、一時ファイルを書き出さない
- superseded な ADR と、`partially_superseded_by` がある ADR の置き換えた部分を、今の方針として示さない

## 補助ファイル

| ファイル | 使う場面 |
|---|---|
| `references/output-format.md` | 結果を返すとき |
