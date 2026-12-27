import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectThread,
  LINE_CONNECT_LOOSE_THREAD_WIDTH,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectThinLineProps = {
  board: LineConnectBoard;
  path: readonly number[];
};

export function LineConnectThinLine({ board, path }: LineConnectThinLineProps) {
  return (
    <path
      d={describeLineConnectThread(board, path)}
      fill="none"
      className="stroke-play-own"
      strokeWidth={LINE_CONNECT_LOOSE_THREAD_WIDTH}
    />
  );
}
