import type { SkyscrapersMemo } from "@/games/skyscrapers/puzzle/board";
import { getMemoPlace } from "@/games/skyscrapers/ui/board/building-geometry";

type LotMemoProps = {
  size: number;
  memo: SkyscrapersMemo;
};

/** 空き地に書いた候補。`LOT_UNITS` の座標の SVG の中に描く。 */
export function LotMemo({ size, memo }: LotMemoProps) {
  return memo.map((height) => {
    const { x, baseline, fontSize } = getMemoPlace(size, height);
    return (
      <text
        key={height}
        x={x}
        y={baseline}
        fontSize={fontSize}
        textAnchor="middle"
        className="fill-(--city-memo) font-sans font-medium"
      >
        {height}
      </text>
    );
  });
}
