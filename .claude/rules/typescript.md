---
paths:
  - "**/*.{ts,tsx}"
---

# TypeScript のコーディング規約

## 適用除外

- `frontend/src/components/ui/**` には当てない。

## 責務と依存方向

- 型・関数・モジュールは、実装方法ではなく意味と責務で分ける。
- 名前を付けにくい場合は、包括的な名前でまとめる前に責務の混在を見直す。
- 公開APIには、その責務に必要な値だけを含める。
- 依存は、その意味を所有するモジュールへ向ける。

  ```ts
  // OK: ゲーム結果の意味を所有する場所から契約を読む
  import type { GameResultLevel } from "@/games/result";

  // NG: ゲーム結果の契約をUI実装から借りる
  import type { GameResultLevel } from "@/components/GameResult";
  ```

## ロジックとUI

- ロジックは「何が成立するか」を判断し、意味を保った値で返す。

  ```ts
  // OK:
  type PersonalBestUpdate = { metricId: string; previousValue: number; currentValue: number };

  // NG: 表示表現が混ざっている
  type PersonalBestUpdate = { label: string; previousValue: string; currentValue: string }; // "92点"
  ```

- UIは「どう見せるか」を決める。
  - 表示のためにロジックを再実装しない。
- JSX、React、文字列かどうかではなく、何を決めるコードかで責務を判断する。

## 関数定義

- 名前を付けて定義する関数は、モジュールの直下でも関数の中でも関数宣言で書く。
  - 例外送出を確かめるテストの Act で作る関数は `.claude/rules/vitest.md` に従う。

  ```ts
  // OK:
  function formatScore(score: number) {
    return `${score}点`;
  }

  // NG:
  const formatScore = (score: number) => `${score}点`;
  ```

- 引数や props へその場で渡すコールバックはアロー関数で書く。

## テスト専用公開

- テストから直接参照する内部要素は `_private` で公開し、`_private` はテストからのみ参照する。
