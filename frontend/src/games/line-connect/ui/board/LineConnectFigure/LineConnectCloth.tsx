import { playPartStyles } from "@/components/play-part-styles";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectClothMargin,
  getLineConnectClothUnit,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectClothProps = Pick<LineConnectBoard, "width" | "height">;

/** 糸を刺す布。縁は、マスを狭めないよう盤面の外へ出す。 */
export function LineConnectCloth({ width, height }: LineConnectClothProps) {
  const margin = getLineConnectClothMargin({ width });
  return (
    <rect
      x={-margin}
      y={-margin}
      width={width + margin * 2}
      height={height + margin * 2}
      rx={getLineConnectClothUnit({ width }) * 3}
      className={playPartStyles.board}
    />
  );
}
