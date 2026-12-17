# MADR 執筆ルール

`assets/adr-template.md` を埋めるときの規約。
章立ては MADR v3 を日本語にしたもの。

## 章立て

| 章 | 必須/任意 | 書き方 |
|---|---|---|
| frontmatter `status` / `date` | 必須 | `status` の値は `docs/adr/README.md` の「status」に従う |
| frontmatter `deciders` | 任意 | 判断した人を残す必要があるときだけ |
| frontmatter `partially_superseded_by` | 任意 | 新規 ADR には付けない |
| `# タイトル` | 必須 | 意思決定の主題を短く |
| `## 要約` | 必須 | `決定` / `主な選択肢` / `背景` / `要約` の4項目 |
| `## 背景と問題` | 必須 | 将来、当時の制約を評価し直せるように書く |
| `## 判断基準` | 任意 | 判断軸が複数あるときに書く |
| `## 検討した選択肢` | 必須 | 原則2案以上で、採らなかった案も残す |
| `## 採用した選択肢と理由` | 必須 | `採用: <名前>。理由: <理由>。` で始める |
| `### 帰結` | 必須 | Good / Bad を最低1行ずつ書く |
| `## 各選択肢の良し悪し` | 任意 | 比較の詳細が将来の評価し直しに役立つときに書く |
| `## 補足` | 任意 | 関連 ADR / Issue / PR / 参考 URL など |

- 決定時の背景・比較・理由・帰結を残し、過去の仕様の完全なスナップショットは残さない

## ファイル名

`docs/adr/ADR-<NNNN>-<ascii-slug>.md`

- `<NNNN>` は `scripts/next-number.sh` で得た4桁の連番
- `<ascii-slug>` はタイトルの意味を表す短い英語の lowercase kebab-case で、ASCII 英小文字・数字・ハイフンだけを使う

## summary

- 3文・100〜200字ほどで、何を決めたか・検討した選択肢・決め手を書く
- `adr-reference` が `index.csv` を先に検索するので、検索させたい技術名・概念・契約名を入れる
- 本文 `## 要約` の `要約` と `index.csv` の `summary` は同じ文字列にする

## index.csv の行

6カラム `id,title,summary,status,date,path` を保つ。

```csv
ADR-0001,API境界をHTTPで統一,"フロントエンドとバックエンドの境界をHTTP APIに統一する。直接呼び出しとHTTP APIを比較した。実行環境を分離しても同じ契約を維持できることを優先した。",proposed,2026-09-13,docs/adr/ADR-0001-http-api-boundary.md
```

- カンマ・改行・ダブルクォートを含むフィールドは RFC 4180 でエスケープし、`summary` は原則ダブルクォートで囲む
