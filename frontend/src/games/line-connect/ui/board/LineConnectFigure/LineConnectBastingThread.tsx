import type { LineConnectBasting } from "@/games/line-connect/puzzle/basting";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { describeLineConnectDashes } from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectBastingThreadProps = {
  board: LineConnectBoard;
  /** 握っている下書きの線は、握っている端を最後に並べる。 */
  basting: LineConnectBasting;
  held: boolean;
};

const THREAD_WIDTH = 0.09;

/** どの数字の線になるかを決めずに引いた点線。 */
export function LineConnectBastingThread({
  board,
  basting,
  held,
}: LineConnectBastingThreadProps) {
  return (
    <g data-basting={basting.join("-")}>
      <path
        d={describeLineConnectDashes(board, basting, { held })}
        className="stroke-play-memo"
        strokeWidth={THREAD_WIDTH}
        strokeLinecap="round"
      />
    </g>
  );
}
