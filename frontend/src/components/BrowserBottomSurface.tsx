import { cn } from "@/lib/utils";

type BrowserBottomSurfaceProps = {
  seeThrough?: boolean;
};

/** Safariが全画面の固定枠から前の下端色を引き継がないよう、下端に独立した面を置く。 */
export function BrowserBottomSurface({
  seeThrough = false,
}: BrowserBottomSurfaceProps) {
  return (
    <div
      aria-hidden="true"
      data-browser-edge="bottom"
      // WebKitの採色は10px以下の面を除くので、通常の余白3単位（12px）を確保する。
      className={cn(
        "pointer-events-none sticky bottom-0 z-20 h-3 shrink-0 bg-[var(--browser-surface-bottom,var(--browser-surface,var(--background)))]",
        // 採色は、下端で最も手前にある面の計算後の背景色を読む。地を見せるときも背景色は残し、文字の形に切り抜いて描かない。
        // 斜めの明暗（`PlayGroundOverlay`）の下に隠れると、前の画面の色が残るので、それより手前に置く。
        seeThrough && "z-50 bg-clip-text",
      )}
    />
  );
}
