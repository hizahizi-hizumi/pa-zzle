---
paths:
  - "frontend/src/pages/**/*.{ts,tsx}"
---

# Pages

- `pages/` は、ルーターにURL・ルート構造を認識させるためだけに使用する。
- ファイル名、ディレクトリ階層、`index.tsx`、動的セグメントは、URL・ルート構造を表すためだけに使用する。
- UIを描画する通常のルートは、そのルート専用のViewをdefault exportする。

  ```tsx
  // OK:
  export { NanpurePlayView as default } from "@/views/NanpurePlayView";
  ```

- 1つのUI描画ルートに1つの専用Viewを対応させ、同じViewを複数ルートから直接利用しない。
- リダイレクトなどUIを描画しないルートにはViewを要求しない。
- ルーターが要求する特殊ファイルやexportには、ルーターとの接続に必要な処理だけを置く。
- `pages/` 配下には、ルートとして認識させる必要のないコンポーネント、hooks、定数、ヘルパーなどの実装ファイルを置かない。
