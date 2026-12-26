import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import type { LineConnectCut } from "@/games/line-connect/puzzle/drawing-notice";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import { LineConnectThickLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectThickLine";
import { listLineConnectUnravelingPaths } from "@/games/line-connect/ui/board/LineConnectFigure/unraveling-paths";

type LineConnectUnravelingLineProps = {
  board: LineConnectBoard;
  cut: LineConnectCut;
};

/** 切れた瞬間にだけ、切れる前の太い線を、切れて残った線に重ねて見せる。 */
export function LineConnectUnravelingLine({
  board,
  cut,
}: LineConnectUnravelingLineProps) {
  const { line } = cut;
  return (
    <g {...{ [lineConnectFigureParts.unravelingLine]: line }} opacity={0}>
      {listLineConnectUnravelingPaths(cut).map((path) => (
        <LineConnectThickLine
          key={path[0]}
          board={board}
          line={line}
          path={path}
          part={lineConnectFigureParts.unravelingThread}
        />
      ))}
    </g>
  );
}
