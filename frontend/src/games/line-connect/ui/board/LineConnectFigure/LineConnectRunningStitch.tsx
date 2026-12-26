import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectRunningStitches,
  LINE_CONNECT_LOOSE_THREAD_WIDTH,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectRunningStitchProps = {
  board: LineConnectBoard;
  path: readonly number[];
  color: string;
  held?: boolean;
};

/** 間を空けて1目ずつ進む並縫い。 */
export function LineConnectRunningStitch({
  board,
  path,
  color,
  held = false,
}: LineConnectRunningStitchProps) {
  return (
    <path
      d={describeLineConnectRunningStitches(board, path, { held })}
      fill="none"
      stroke={color}
      strokeWidth={LINE_CONNECT_LOOSE_THREAD_WIDTH}
      strokeLinecap="round"
    />
  );
}
