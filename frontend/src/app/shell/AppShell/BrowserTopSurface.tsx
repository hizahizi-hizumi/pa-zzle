/** ホーム画面から開いた iOS が、ステータスバーから画面の上端までをぼかさず一色で塗るよう、上端に固定した面を置く。 */
export function BrowserTopSurface() {
  return (
    <div
      aria-hidden="true"
      data-browser-edge="top"
      // WebKitの採色は10px以下の面を除くので、通常の余白3単位（12px）を確保する。
      // 採色は計算後の背景色を読むので、文字の形に切り抜いて画面には何も描かない。
      className="pointer-events-none fixed inset-x-0 top-0 z-20 hidden h-3 bg-[var(--browser-surface,var(--background))] bg-clip-text [@media(display-mode:standalone)]:block"
    />
  );
}
