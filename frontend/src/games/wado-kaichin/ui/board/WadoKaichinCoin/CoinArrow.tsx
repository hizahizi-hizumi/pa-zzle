import type { WadoKaichinPlace } from "@/games/wado-kaichin/puzzle/rules";
import {
  coinGeometry,
  getCoinArrow,
  isCoinPlaceHorizontal,
} from "@/games/wado-kaichin/ui/board/coin-geometry";

type CoinArrowProps = {
  place: WadoKaichinPlace;
  /** 真ん中の字と熟語になったか。 */
  matched: boolean;
};

const PLAIN_STROKE_WIDTH = 1;
const MATCHED_STROKE_WIDTH = 4.5;

export function CoinArrow({ place, matched }: CoinArrowProps) {
  const strokeWidth = matched ? MATCHED_STROKE_WIDTH : PLAIN_STROKE_WIDTH;
  const { start, end } = getCoinArrow(place, strokeWidth);
  const { arrowHeadHalfWidth: reach } = coinGeometry;
  const head = isCoinPlaceHorizontal(place)
    ? `M${end.x - reach} ${-reach}L${end.x} 0L${end.x - reach} ${reach}`
    : `M${-reach} ${end.y - reach}L0 ${end.y}L${reach} ${end.y - reach}`;
  return (
    <path
      data-matched={matched || undefined}
      d={`M${start.x} ${start.y}L${end.x} ${end.y}${head}`}
      strokeWidth={strokeWidth}
      className="fill-none stroke-play-touch"
    />
  );
}
