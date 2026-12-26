import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  describeLineConnectThread,
  LINE_CONNECT_THREAD_UNIT,
  lineConnectTightThreadLayerWidths,
} from "@/games/line-connect/ui/board/figure-geometry";
import {
  LINE_CONNECT_THREAD_LAYER_ATTRIBUTE,
  type lineConnectFigureParts,
} from "@/games/line-connect/ui/board/figure-parts";

type LineConnectThickLineProps = {
  board: LineConnectBoard;
  line: number;
  path: readonly number[];
  part: (typeof lineConnectFigureParts)["connectedThread" | "unravelingThread"];
};

/** つながった太い線。 */
export function LineConnectThickLine({
  board,
  line,
  path,
  part,
}: LineConnectThickLineProps) {
  return (
    <g
      transform={`scale(${1 / LINE_CONNECT_THREAD_UNIT})`}
      fill="none"
      className="stroke-play-own"
      strokeLinecap="round"
    >
      {lineConnectTightThreadLayerWidths.map((width, layer) => (
        <path
          key={width}
          {...{ [part]: line, [LINE_CONNECT_THREAD_LAYER_ATTRIBUTE]: layer }}
          d={describeLineConnectThread(board, path)}
          pathLength={1}
          strokeWidth={width * LINE_CONNECT_THREAD_UNIT}
        />
      ))}
    </g>
  );
}
