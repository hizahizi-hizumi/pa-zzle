import { playPartStyles } from "@/components/play-part-styles";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";

type LineConnectGridProps = Pick<LineConnectBoard, "width" | "height"> & {
  hidden: boolean;
};

export function LineConnectGrid({
  width,
  height,
  hidden,
}: LineConnectGridProps) {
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
      data-clear="vanish"
      d={[...rows, ...columns, `M0 0H${width}V${height}H0Z`].join("")}
      className={playPartStyles.rule}
      opacity={hidden ? 0 : 1}
    />
  );
}
