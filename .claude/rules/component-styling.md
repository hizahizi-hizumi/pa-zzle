---
paths:
  - "frontend/src/**/*.tsx"
  - "frontend/src/games/*/ui/**/*.{ts,css}"
  - "frontend/src/components/play-*.ts"
---

# コンポーネントの外観契約

- 利用側から変えられる外観は、`variant`、`size`、意味を表す専用propsなど、そのコンポーネントに適した公開APIでだけ変える。
- 公開APIは外観の意味を表し、CSSクラスや具体的なスタイル値を利用側へ漏らさない。
  - 盤と盤の下の操作は例外とし、部品の意味で名前を付けた `@/components/play-part-styles` のクラスと `@/components/play-figure-proportions` の比を利用側で使い、盤の大きさから決まる高さと文字の大きさを `className` で受け取ってよい。
- 外観と振る舞いをひとまとまりのUIとして所有させる場合は専用コンポーネントへ分離し、利用側に実装詳細を持たせない。
- UI・デザインを変更する前に読む文書と、トークンの正確な値を見るファイルは、`AGENTS.md` の「文書」に従って選ぶ。
- `DESIGN.md` に意味が定義されていない既存のトークン（shadcn/ui 由来の `chart-*`・`sidebar-*` など）を共通UIで使い始めるときは、同じ変更で `DESIGN.md` に意味と使い分けを定義する。

## 適用除外

- `frontend/src/components/ui/**` には当てない。
