import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectCellCenter,
  getLineConnectClothUnit,
  getLineConnectHeadAngle,
} from "@/games/line-connect/ui/board/figure-geometry";

type LineConnectNeedleProps = {
  board: LineConnectBoard;
  path: readonly number[];
  threadColor: string;
};

/** 糸を通す穴を抜いた針。先は、隣のマスへ出さない。 */
const NEEDLE_SHAPE =
  "M-0.3 0C-0.3 -0.07 -0.24 -0.075 -0.16 -0.07L0.37 0L-0.16 0.07C-0.24 0.075 -0.3 0.07 -0.3 0ZM-0.25 0C-0.25 0.03 -0.225 0.032 -0.2 0.032H-0.09C-0.06 0.032 -0.06 -0.032 -0.09 -0.032H-0.2C-0.225 -0.032 -0.25 -0.03 -0.25 0Z";
/** 最後の縫い目から、針の穴まで渡る糸。 */
const THREAD_TO_EYE = "M-0.5 0H-0.2";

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
      <path
        d={THREAD_TO_EYE}
        fill="none"
        stroke={threadColor}
        strokeWidth={getLineConnectClothUnit(board) * 2.2}
        strokeLinecap="round"
      />
      <path d={NEEDLE_SHAPE} className="fill-play-given" fillRule="evenodd" />
    </g>
  );
}
