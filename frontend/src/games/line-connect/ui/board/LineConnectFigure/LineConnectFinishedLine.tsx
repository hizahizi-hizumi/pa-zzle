import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectStitches,
  describeLineConnectThread,
} from "@/games/line-connect/ui/board/figure-geometry";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import { getLineConnectLineColor } from "@/games/line-connect/ui/board/line-colors";

type LineConnectFinishedLineProps = {
  board: LineConnectBoard;
  line: number;
  route: readonly number[];
};

const BAND_WIDTH = 0.5;
const STITCH_INTERVAL = 0.13;

const stitchGap = {
  interval: STITCH_INTERVAL,
  offset: STITCH_INTERVAL / 2,
  reach: BAND_WIDTH / 2,
  slant: 0.07,
};
const stitchSheen = {
  interval: STITCH_INTERVAL,
  offset: STITCH_INTERVAL,
  reach: 0.13,
  slant: 0.036,
};

/** つながった線。斜めの刺し目を隙間なく並べた太い帯で、布を刺し埋めた姿にする。 */
export function LineConnectFinishedLine({
  board,
  line,
  route,
}: LineConnectFinishedLineProps) {
  return (
    <g data-line={line} data-cells={route.join("-")}>
      <path
        {...{ [lineConnectFigureParts.connectedThread]: line }}
        d={describeLineConnectThread(board, route)}
        stroke={getLineConnectLineColor(line)}
        strokeWidth={BAND_WIDTH}
      />
      <g {...{ [lineConnectFigureParts.connectedStitches]: line }}>
        <path
          d={describeLineConnectStitches(board, route, stitchGap)}
          stroke="#000000"
          strokeOpacity={0.22}
          strokeWidth={0.03}
        />
        <path
          d={describeLineConnectStitches(board, route, stitchSheen)}
          stroke="#ffffff"
          strokeOpacity={0.32}
          strokeWidth={0.045}
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}
