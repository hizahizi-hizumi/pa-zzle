import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { LINE_CONNECT_CLOTH_MARGIN } from "@/games/line-connect/ui/board/figure-geometry";
import { LINE_CONNECT_CLOTH_COLOR } from "@/games/line-connect/ui/board/line-colors";

type LineConnectClothProps = Pick<LineConnectBoard, "width" | "height">;

const HEM_MARGIN = 0.1;
const HEM_COLOR = "#c9bda3";
const GRID_COLOR = "#d8cdb6";

function describeGrid({ width, height }: LineConnectClothProps): string {
  const columns = Array.from(
    { length: width + 1 },
    (_, column) => `M${column} 0V${height}`,
  );
  const rows = Array.from(
    { length: height + 1 },
    (_, row) => `M0 ${row}H${width}`,
  );
  return [...columns, ...rows].join("");
}

/** 端を縫ってとめた布と、マスを分ける筋。布の縁は、マスを狭めないよう盤面の外へ出す。 */
export function LineConnectCloth({ width, height }: LineConnectClothProps) {
  return (
    <>
      <rect
        x={-LINE_CONNECT_CLOTH_MARGIN}
        y={-LINE_CONNECT_CLOTH_MARGIN}
        width={width + LINE_CONNECT_CLOTH_MARGIN * 2}
        height={height + LINE_CONNECT_CLOTH_MARGIN * 2}
        rx={0.12}
        fill={LINE_CONNECT_CLOTH_COLOR}
      />
      <rect
        x={-HEM_MARGIN}
        y={-HEM_MARGIN}
        width={width + HEM_MARGIN * 2}
        height={height + HEM_MARGIN * 2}
        rx={0.06}
        fill="none"
        stroke={HEM_COLOR}
        strokeWidth={0.035}
        strokeDasharray="0.14 0.09"
      />
      <path
        d={describeGrid({ width, height })}
        stroke={GRID_COLOR}
        strokeWidth={0.03}
      />
    </>
  );
}
