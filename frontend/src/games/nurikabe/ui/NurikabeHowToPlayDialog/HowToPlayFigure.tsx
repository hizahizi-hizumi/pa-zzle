import { parseNurikabePosition } from "@/games/nurikabe/puzzle/board";
import { createNurikabeCellViews } from "@/games/nurikabe/session/session";
import { NurikabeBoard } from "@/games/nurikabe/ui/board/NurikabeBoard";

type HowToPlayFigureProps = {
  /** 盤面の記法（`parseNurikabePosition`）で書いた盤面。 */
  rows: readonly string[];
  /** 盤面の幅。CSS の長さで渡す。 */
  boardWidth: string;
};

function ignoreBoardInput() {}

/** 本番の盤面部品で描く、触れない図。違反の赤とちょうどで閉じた数字も本番と同じ判定で付ける。 */
export function HowToPlayFigure({ rows, boardWidth }: HowToPlayFigureProps) {
  const { clueGrid, board } = parseNurikabePosition(rows);
  return (
    <div
      inert
      style={{
        width: boardWidth,
        aspectRatio: `${board.width} / ${board.height}`,
      }}
    >
      <NurikabeBoard
        width={board.width}
        height={board.height}
        cells={createNurikabeCellViews(clueGrid, board)}
        operation={null}
        interactionDisabled
        onStartStroke={ignoreBoardInput}
        onExtendStroke={ignoreBoardInput}
        onEndStroke={ignoreBoardInput}
      />
    </div>
  );
}
