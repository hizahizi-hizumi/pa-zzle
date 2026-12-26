import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { LINE_CONNECT_CLOTH_MARGIN } from "@/games/line-connect/ui/board/figure-geometry";
import { LINE_CONNECT_CLOTH_COLOR } from "@/games/line-connect/ui/board/line-colors";

type LineConnectClothProps = Pick<LineConnectBoard, "width" | "height">;

const GRID_COLOR = "#e3b9b4";
const WEAVE_COLOR = "#efd2ce";

/** 布の織り目の数。1マスの幅を、この数の升目に分ける。 */
const WEAVE_COUNT = 5;
const WEAVE_INTERVAL = 1 / WEAVE_COUNT;
const WEAVE_MARK_LENGTH = 0.05;

function describeLines(
  { width, height }: LineConnectClothProps,
  positionsPerCell: number,
  offset: number,
  overrun: number,
): { rows: string; columns: string } {
  function listPositions(size: number): number[] {
    return Array.from(
      { length: size * positionsPerCell + (offset === 0 ? 1 : 0) },
      (_, index) => index / positionsPerCell + offset,
    );
  }
  return {
    rows: listPositions(height)
      .map((y) => `M${overrun} ${y}H${width}`)
      .join(""),
    columns: listPositions(width)
      .map((x) => `M${x} ${overrun}V${height}`)
      .join(""),
  };
}

/** 目を数えられる刺繍用の布と、マスを分ける筋。布の縁は、マスを狭めないよう盤面の外へ出す。 */
export function LineConnectCloth({ width, height }: LineConnectClothProps) {
  const grid = describeLines({ width, height }, 1, 0, 0);
  const weave = describeLines(
    { width, height },
    WEAVE_COUNT,
    WEAVE_INTERVAL / 2,
    (WEAVE_INTERVAL - WEAVE_MARK_LENGTH) / 2,
  );
  return (
    <>
      <rect
        x={-LINE_CONNECT_CLOTH_MARGIN}
        y={-LINE_CONNECT_CLOTH_MARGIN}
        width={width + LINE_CONNECT_CLOTH_MARGIN * 2}
        height={height + LINE_CONNECT_CLOTH_MARGIN * 2}
        rx={0.1}
        fill={LINE_CONNECT_CLOTH_COLOR}
      />
      <path
        d={weave.rows + weave.columns}
        stroke={WEAVE_COLOR}
        strokeWidth={0.022}
        strokeDasharray={`${WEAVE_MARK_LENGTH} ${WEAVE_INTERVAL - WEAVE_MARK_LENGTH}`}
      />
      <path
        d={grid.rows + grid.columns}
        stroke={GRID_COLOR}
        strokeWidth={0.03}
      />
    </>
  );
}
