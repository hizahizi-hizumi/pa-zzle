import { playPartStyles } from "@/components/play-part-styles";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";

type LineConnectGridProps = Pick<LineConnectBoard, "width" | "height">;

export function LineConnectGrid({ width, height }: LineConnectGridProps) {
  const rows = Array.from(
    { length: height - 1 },
    (_, index) => `M0 ${index + 1}H${width}`,
  );
  const columns = Array.from(
    { length: width - 1 },
    (_, index) => `M${index + 1} 0V${height}`,
  );
  return (
    <path
      d={[...rows, ...columns, `M0 0H${width}V${height}H0Z`].join("")}
      className={playPartStyles.rule}
    />
  );
}
