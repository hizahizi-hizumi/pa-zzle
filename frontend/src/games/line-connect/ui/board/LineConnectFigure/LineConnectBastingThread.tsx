import type { LineConnectBasting } from "@/games/line-connect/puzzle/basting";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectRunningStitches,
  getLineConnectClothUnit,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectBastingThreadProps = {
  board: LineConnectBoard;
  /** 握っているしつけ糸は、握っている端を最後に並べる。 */
  basting: LineConnectBasting;
  held: boolean;
};

const THREAD_WIDTH = 0.16;
const EDGE_WIDTH_UNITS = 1.4;

/** 色の糸より細く、間の空いた、色の付かない縫い目。 */
export function LineConnectBastingThread({
  board,
  basting,
  held,
}: LineConnectBastingThreadProps) {
  const thread = {
    d: describeLineConnectRunningStitches(board, basting, { held }),
    strokeLinecap: "round",
  } as const;
  return (
    <g data-basting={basting.join("-")}>
      <path
        {...thread}
        className="stroke-play-line"
        strokeWidth={THREAD_WIDTH}
      />
      <path
        {...thread}
        className="stroke-play-touch"
        strokeWidth={
          THREAD_WIDTH - getLineConnectClothUnit(board) * EDGE_WIDTH_UNITS * 2
        }
      />
    </g>
  );
}
