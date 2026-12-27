import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectThread,
  LINE_CONNECT_LOOSE_THREAD_WIDTH,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectThinLineProps = {
  board: LineConnectBoard;
  path: readonly number[];
  /** 最後のマスの中心の手前で止める長さ。 */
  endGap?: number;
};

export function LineConnectThinLine({
  board,
  path,
  endGap,
}: LineConnectThinLineProps) {
  return (
    <path
      d={describeLineConnectThread(board, path, { endGap })}
      fill="none"
      className="stroke-play-own"
      strokeWidth={LINE_CONNECT_LOOSE_THREAD_WIDTH}
    />
  );
}
