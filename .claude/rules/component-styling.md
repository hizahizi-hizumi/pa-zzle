---
paths:
  - "frontend/src/**/*.tsx"
---

# コンポーネントの外観契約

- 利用側から変えられる外観は、`variant`、`size`、意味を表す専用propsなど、そのコンポーネントに適した公開APIでだけ変える。
- 公開APIは外観の意味を表し、CSSクラスや具体的なスタイル値を利用側へ漏らさない。
- 外観と振る舞いをひとまとまりのUIとして所有させる場合は専用コンポーネントへ分離し、利用側に実装詳細を持たせない。
- UI・デザインを変更するときは `DESIGN.md` を、プレイ画面とチュートリアルの背景・盤・盤の下の操作では `PUZZLE-DESIGN.md` を読み、正確なデザイントークン値が必要な場合は、`DESIGN.md` のトークンは `frontend/styles/globals.css` の `@theme`、`PUZZLE-DESIGN.md` のトークンは `frontend/styles/puzzle.css` を参照する。
- `DESIGN.md` に意味が定義されていない既存のトークン（shadcn/ui 由来の `chart-*`・`sidebar-*` など）を共通UIで使い始めるときは、同じ変更で `DESIGN.md` に意味と使い分けを定義する。

## 適用除外

- `frontend/src/components/ui/**` には当てない。
