import { useLayoutEffect, useRef } from "react";

import type { TakuzuCell } from "@/games/takuzu/puzzle/board";
import { listTerminalGlyphPixels } from "@/games/takuzu/ui/board/terminal-glyph";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** `board` は盤面のマスで、打った数字をその場で点ける。`figure` は遊び方の図のマスで、動かさない。 */
export type TakuzuCellFaceSize = "board" | "figure";

const toneClassNames = {
  given: "text-(--terminal-given)",
  typed: "text-(--terminal-typed)",
} as const;

/** 打った数字が、キーを叩いた瞬間にちらついて点く動き。 */
const TYPED_DIGIT_FLICKER_MS = 180;

const TYPED_DIGIT_FLICKER_EASING = "linear";
const typedDigitFlickerKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 1, offset: 0.3 },
  { opacity: 0.5, offset: 0.5 },
  { opacity: 1 },
];

type TakuzuCellFaceProps = {
  cell: TakuzuCell;
  given: boolean;
  size: TakuzuCellFaceSize;
  /**
   * 描き始めから点き終えた姿で描くか。遊び方の例で、最初の姿からある数字を動かさないときに渡す。
   * 読むのは描き始めだけで、数字が替わったら `key` を替えて描き直す。渡さなければ打った数字をちらつかせて点ける。
   */
  settledOnMount?: boolean;
};

/**
 * マスの中の画面の文字。空いたマスには入力を待つ下線を、数字のマスには 5×7 の画素の 0 と 1 を描く。
 * 画素はにじみを外側の薄い四角で描き、画面の中から光って見せる。
 * 打った数字を点け直すときは、数字ごとに `key` を替えて描き直す。
 */
export function TakuzuCellFace({
  cell,
  given,
  size,
  settledOnMount = false,
}: TakuzuCellFaceProps) {
  const digitRef = useRef<SVGGElement>(null);
  const flickers =
    cell !== null && !given && size === "board" && !settledOnMount;

  useLayoutEffect(() => {
    if (!flickers || prefersReducedMotion()) {
      return;
    }
    digitRef.current?.animate?.(typedDigitFlickerKeyframes, {
      duration: TYPED_DIGIT_FLICKER_MS,
      easing: TYPED_DIGIT_FLICKER_EASING,
    });
  }, [flickers]);

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={cn(
        "size-full",
        given ? toneClassNames.given : toneClassNames.typed,
      )}
    >
      {cell === null ? (
        <rect
          x="15"
          y="92"
          width="70"
          height="6"
          fill="var(--terminal-cursor)"
        />
      ) : (
        <g ref={digitRef} fill="currentColor">
          {listTerminalGlyphPixels(cell).map(({ key, x, y }) => (
            <g key={key}>
              <rect
                x={x - 8}
                y={y - 8}
                width="16"
                height="16"
                rx="4"
                fillOpacity="0.28"
              />
              <rect x={x - 5.5} y={y - 5.5} width="11" height="11" rx="1" />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
