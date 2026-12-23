import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import type { LineConnectCut } from "@/games/line-connect/puzzle/drawing-notice";
import {
  LINE_CONNECT_CUT_DISTANCE_ATTRIBUTE,
  lineConnectFigureParts,
} from "@/games/line-connect/ui/board/figure-parts";
import { LineConnectFilledCell } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectFilledCell";
import { LineConnectRope } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectRope";

type LineConnectUnravelingLineProps = {
  board: LineConnectBoard;
  cut: LineConnectCut;
};

/** 残ったマスから、いちばん近い切れたマスまでの隔たり。切れた所より道筋の手前なら負。 */
function measureCutDistances({
  route,
  brokenCells,
}: LineConnectCut): Map<number, number> {
  const brokenIndexes = brokenCells.map((cell) => route.indexOf(cell));
  return new Map(
    route.flatMap(function measureCell(cell, index) {
      const [nearest = 0] = brokenIndexes
        .map((brokenIndex) => index - brokenIndex)
        .toSorted((left, right) => Math.abs(left) - Math.abs(right));
      return nearest === 0 ? [] : [[cell, nearest]];
    }),
  );
}

/** 切れた瞬間にだけ、ほどける前の姿を、切れて残った線に重ねて見せる。 */
export function LineConnectUnravelingLine({
  board,
  cut,
}: LineConnectUnravelingLineProps) {
  const { line, route } = cut;
  const cutDistances = measureCutDistances(cut);

  function getAttributes(part: string, cell: number) {
    const distance = cutDistances.get(cell);
    return distance === undefined
      ? null
      : { [part]: line, [LINE_CONNECT_CUT_DISTANCE_ATTRIBUTE]: distance };
  }

  return (
    <g {...{ [lineConnectFigureParts.unravelingLine]: line }} opacity={0}>
      {route.map(function renderCloth(cell) {
        const attributes = getAttributes(
          lineConnectFigureParts.unravelingCloth,
          cell,
        );
        return attributes === null ? null : (
          <g key={cell} {...attributes}>
            <LineConnectFilledCell board={board} line={line} cell={cell} />
          </g>
        );
      })}
      <LineConnectRope
        board={board}
        line={line}
        route={route}
        getPartAttributes={(layer, cell) =>
          getAttributes(
            layer === "thread"
              ? lineConnectFigureParts.unravelingThread
              : lineConnectFigureParts.unravelingStitches,
            cell,
          )
        }
      />
    </g>
  );
}
