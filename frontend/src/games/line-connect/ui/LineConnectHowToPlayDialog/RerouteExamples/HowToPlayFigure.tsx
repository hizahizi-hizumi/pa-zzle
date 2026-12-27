import { getPlaySceneAttributes } from "@/components/play-scene";
import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import type { LineConnectDrawing } from "@/games/line-connect/puzzle/drawing";
import { findLineConnectHeldHead } from "@/games/line-connect/puzzle/drawing";
import { listLineConnectLeftoverCells } from "@/games/line-connect/puzzle/rules";
import { LineConnectFigure } from "@/games/line-connect/ui/board/LineConnectFigure";
import { getLineConnectFigureStyle } from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-size";
import { lineConnectGroundDesign } from "@/games/line-connect/ui/line-connect-ground-design";

const scene = getPlaySceneAttributes(lineConnectGroundDesign);

type HowToPlayFigureProps = {
  board: LineConnectBoard;
  drawing: LineConnectDrawing;
};

export function HowToPlayFigure({ board, drawing }: HowToPlayFigureProps) {
  return (
    <span
      {...scene}
      inert
      className="relative block shrink-0"
      style={{ ...scene.style, ...getLineConnectFigureStyle(board) }}
    >
      <LineConnectFigure
        board={board}
        lines={drawing.lines}
        bastings={drawing.bastings}
        heldHead={findLineConnectHeldHead(board, drawing)}
        leftoverCells={listLineConnectLeftoverCells(board, drawing.lines)}
      />
    </span>
  );
}
