---
paths:
  - "frontend/styles/globals.css"
  - "frontend/src/assets/brand/pa-zzle-mark-filled.svg"
---

# デザイントークン編集ルール

- トークンを追加・削除・改名する前と、値の変更でトークンの意味や使い分けが変わる前に、`DESIGN.md` を読む
- 追加するトークンは、意味と使い分けを `DESIGN.md` に定義する
  - 定義できないものは足さない
- トークンを追加・削除・改名したら、同じ変更で `DESIGN.md` の定義も揃える
  - `DESIGN.md` でトークンを探す前に、`.claude/rules/design-md.md` でトークン名の書き方を読む
- 意味や使い分けを変えない値の調整では `DESIGN.md` を変えない
- `--brand`・`--brand-foreground` の値か `pa-zzle-mark-filled.svg` を変えたら、`docs/開発/素材再生成.md` の「ホーム画面のアイコン」の手順でアイコンを作り直す
