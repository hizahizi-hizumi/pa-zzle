import type { LineConnectBasting } from "@/games/line-connect/puzzle/basting";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { describeLineConnectThread } from "@/games/line-connect/ui/board/figure-geometry";
import {
  LINE_CONNECT_BASTING_COLOR,
  LINE_CONNECT_BASTING_EDGE_COLOR,
} from "@/games/line-connect/ui/board/line-colors";

type LineConnectBastingThreadProps = {
  board: LineConnectBoard;
  basting: LineConnectBasting;
};

/** 1つの針目と、次の針目までの間。丸い端の分だけ、見える針目は長く、間は短くなる。 */
const STITCH_DASH = "0.22 0.28";

/** 色の糸より細く、間の空いた、色の付かない縫い目。 */
export function LineConnectBastingThread({
  board,
  basting,
}: LineConnectBastingThreadProps) {
  const thread = {
    d: describeLineConnectThread(board, basting),
    strokeLinecap: "round",
    strokeDasharray: STITCH_DASH,
    strokeDashoffset: -0.14,
  } as const;
  return (
    <g data-basting={basting.join("-")}>
      <path
        {...thread}
        stroke={LINE_CONNECT_BASTING_EDGE_COLOR}
        strokeWidth={0.21}
      />
      <path
        {...thread}
        stroke={LINE_CONNECT_BASTING_COLOR}
        strokeWidth={0.13}
      />
    </g>
  );
}
