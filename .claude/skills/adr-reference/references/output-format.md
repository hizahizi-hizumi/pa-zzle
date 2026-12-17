# adr-reference の出力の形

メインの文脈に Markdown で示す。

## ID 指定

1件:

```markdown
### ADR-0001: API境界をHTTPで統一する
- status: accepted / date: 2026-09-13
- パス: docs/adr/ADR-0001-http-api-boundary.md

---

<ADR 本文を全文展開>
```

0件:

```text
ADR-<NNNN> は見つかりません。docs/adr/ 配下に該当ファイルなし。
連番の typo または欠番を確認してください。
```

## キーワード検索

各 ADR を次の形で返し、`summary` は必ず示す。

```markdown
### マッチ <N> 件 (キーワード: "<keyword>")

- **ADR-0001** (status: accepted, date: 2026-09-13): API境界をHTTPで統一する
  - パス: docs/adr/ADR-0001-http-api-boundary.md
  - 概要: <index.csv の summary>
  - ヒット位置: index.csv (本文 Read 省略)
```

本文でだけ当たった場合:

```markdown
- **ADR-0007** (status: accepted, date: <date>): <タイトル>
  - パス: <path>
  - 概要: <index.csv の summary>
  - ヒット位置: 本文 (index.csv では非ヒット)
  - 該当箇所: "..."
```

0件:

```text
キーワード "<keyword>" でマッチする ADR は見つかりません。
- docs/adr/index.csv
- docs/adr/ADR-*.md
の両方を検索しました。別キーワードを試してください。
```

## 置き換え

ID 指定で全文を示すときも、本文の前にこの形で示す。

`status` が `superseded by ADR-<NNNN>`:

```markdown
- **ADR-0003** (status: SUPERSEDED → ADR-0006, date: <date>): <旧タイトル>
  - パス: <path>
  - 概要: <summary>
  - ⚠ ADR-0006 で置き換え済み。今の判断は置き換え先を参照すること。
```

front matter に `partially_superseded_by` がある（`status` はそのまま示す）:

```markdown
- **ADR-0003** (status: accepted, 一部置き換え → ADR-0005, date: <date>): <タイトル>
  - パス: <path>
  - 概要: <summary>
  - ⚠ 一部を ADR-0005 で置き換え済み。置き換えた部分: <表題直後の注記の要点>。この部分の今の判断は置き換え先を参照し、それ以外は有効。
```
