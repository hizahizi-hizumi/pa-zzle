import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectCellCenter,
  getLineConnectHeadAngle,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectNeedleProps = {
  board: LineConnectBoard;
  path: readonly number[];
  threadColor: string;
};

/** 糸を通す穴を抜いた針。先は、隣のマスへ出さない。 */
const NEEDLE_SHAPE =
  "M-0.36 0C-0.36 -0.08 -0.29 -0.09 -0.2 -0.085L0.05 -0.06L0.46 0L0.05 0.06L-0.2 0.085C-0.29 0.09 -0.36 0.08 -0.36 0ZM-0.29 0C-0.29 0.035 -0.26 0.038 -0.22 0.038H-0.1C-0.06 0.038 -0.06 -0.038 -0.1 -0.038H-0.22C-0.26 -0.038 -0.29 -0.035 -0.29 0Z";
/** 最後の縫い目から、針の穴まで渡る糸。 */
const THREAD_TO_EYE =
  "M-0.62 0C-0.5 0 -0.46 -0.17 -0.33 -0.15C-0.24 -0.135 -0.24 -0.06 -0.2 0";

/** 握っている線の先端の針。進んだ向きを指す。 */
export function LineConnectNeedle({
  board,
  path,
  threadColor,
}: LineConnectNeedleProps) {
  const { x, y } = getLineConnectCellCenter(board, path.at(-1)!);
  const angle = getLineConnectHeadAngle(board, path);
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path d={NEEDLE_SHAPE} fill="#46535e" fillRule="evenodd" />
      <path
        d={THREAD_TO_EYE}
        fill="none"
        stroke={threadColor}
        strokeWidth={0.075}
        strokeLinecap="round"
      />
    </g>
  );
}
