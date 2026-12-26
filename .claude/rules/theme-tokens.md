---
paths:
  - "frontend/styles/globals.css"
  - "frontend/styles/puzzle.css"
  - "frontend/src/assets/brand/pa-zzle-mark-filled.svg"
---

# デザイントークン編集ルール

- `PUZZLE-DESIGN.md` に定義するトークンは `puzzle.css` に、ほかは `globals.css` に置く
- `puzzle.css` のトークンでは、以下の `DESIGN.md` を `PUZZLE-DESIGN.md` に読み替える
- `shadow-recess*` の影の値を変えたら、同じ値を持つ `frontend/src/components/play-recess-depths.ts` も揃える
- トークンを追加・削除・改名する前と、値の変更でトークンの意味や使い分けが変わる前に、`DESIGN.md` を読む
- 追加するトークンは、意味と使い分けを `DESIGN.md` に定義する
  - 定義できないものは足さない
- トークンを追加・削除・改名したら、同じ変更で `DESIGN.md` の定義も揃える
  - `DESIGN.md` でトークンを探す前に、`.claude/rules/design-md.md` でトークン名の書き方を読む
- 意味や使い分けを変えない値の調整では `DESIGN.md` を変えない
- `--brand`・`--brand-foreground` の値か `pa-zzle-mark-filled.svg` を変えたら、`docs/開発/素材再生成.md` の「ホーム画面のアイコン」の手順でアイコンを作り直す
