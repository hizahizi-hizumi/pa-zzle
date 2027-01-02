import type { WadoKaichinPlace } from "@/games/wado-kaichin/puzzle/rules";
import { getCoinArrow } from "@/games/wado-kaichin/ui/board/coin-geometry";
import { cn } from "@/lib/utils";

type CoinArrowProps = {
  place: WadoKaichinPlace;
  /** 真ん中の字と熟語になったか。 */
  matched: boolean;
};

const HEAD_HALF_WIDTH = 6;

export function CoinArrow({ place, matched }: CoinArrowProps) {
  const { start, end } = getCoinArrow(place);
  const horizontal = start.y === end.y;
  const head = horizontal
    ? `M${end.x - HEAD_HALF_WIDTH} ${-HEAD_HALF_WIDTH}L${end.x} 0L${end.x - HEAD_HALF_WIDTH} ${HEAD_HALF_WIDTH}`
    : `M${-HEAD_HALF_WIDTH} ${end.y - HEAD_HALF_WIDTH}L0 ${end.y}L${HEAD_HALF_WIDTH} ${end.y - HEAD_HALF_WIDTH}`;
  return (
    <path
      data-matched={matched || undefined}
      d={`M${start.x} ${start.y}L${end.x} ${end.y}${head}`}
      className={cn(
        "fill-none stroke-play-touch",
        matched ? "stroke-[4.5]" : "stroke-1 opacity-70",
      )}
    />
  );
}
