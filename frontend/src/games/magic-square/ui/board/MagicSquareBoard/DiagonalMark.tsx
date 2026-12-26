import {
  type MagicSquareFigureRatios,
  scaleByMagicSquareCell,
} from "@/games/magic-square/ui/board/board-layout";
import { cn } from "@/lib/utils";

type DiagonalMarkProps = {
  from: "top-left" | "top-right";
  ratios: MagicSquareFigureRatios;
};

/** 盤の角から、斜めの列をまっすぐ延ばした先へ引く短い線。 */
export function DiagonalMark({
  from,
  ratios: { sumGap, diagonalMarkEnd },
}: DiagonalMarkProps) {
  const [startX, endX] =
    from === "top-left"
      ? [sumGap, diagonalMarkEnd]
      : [diagonalMarkEnd - sumGap, 0];
  return (
    <svg
      aria-hidden="true"
      data-diagonal-mark=""
      className={cn(
        "pointer-events-none absolute top-0 overflow-visible",
        from === "top-left" ? "left-0" : "right-0",
      )}
      style={{
        width: scaleByMagicSquareCell(diagonalMarkEnd),
        height: scaleByMagicSquareCell(diagonalMarkEnd),
      }}
      viewBox={`0 0 ${diagonalMarkEnd} ${diagonalMarkEnd}`}
    >
      <line
        x1={startX}
        y1={sumGap}
        x2={endX}
        y2={diagonalMarkEnd}
        className="stroke-(length:--border-width-play-line) stroke-play-given"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
