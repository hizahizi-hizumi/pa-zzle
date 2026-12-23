import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { describeLineConnectThread } from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectRunningStitchProps = {
  board: LineConnectBoard;
  path: readonly number[];
  color: string;
  /** 最後のマスの中心より手前で終える長さ。 */
  endInset?: number;
};

/** 間を空けて1目ずつ進む並縫い。 */
export function LineConnectRunningStitch({
  board,
  path,
  color,
  endInset = 0,
}: LineConnectRunningStitchProps) {
  return (
    <path
      d={describeLineConnectThread(board, path, endInset)}
      fill="none"
      stroke={color}
      strokeWidth={0.24}
      strokeLinecap="round"
      strokeDasharray="0.22 0.28"
      strokeDashoffset={0.36}
    />
  );
}
