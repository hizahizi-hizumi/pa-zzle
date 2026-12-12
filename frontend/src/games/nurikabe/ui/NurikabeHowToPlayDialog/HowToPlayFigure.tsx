import { parseNurikabePosition } from "@/games/nurikabe/puzzle/board";
import { createNurikabeCellViews } from "@/games/nurikabe/session/session";
import { NurikabeBoard } from "@/games/nurikabe/ui/board/NurikabeBoard";

type HowToPlayFigureProps = {
  /** 盤面の記法（`parseNurikabePosition`）で書いた盤面。 */
  rows: readonly string[];
  /** 盤面の幅。CSS の長さで渡す。 */
  boardWidth: string;
  /** 解き終えた盤面として、海を水が満ちた色で描くか。 */
  solved?: boolean;
};

function ignoreBoardInput() {}

/** 本番の盤面部品で描く、触れない図。違反の赤とちょうどで閉じた数字も本番と同じ判定で付ける。 */
export function HowToPlayFigure({
  rows,
  boardWidth,
  solved = false,
}: HowToPlayFigureProps) {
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
        solved={solved}
        interactionDisabled
        onStartStroke={ignoreBoardInput}
        onExtendStroke={ignoreBoardInput}
        onEndStroke={ignoreBoardInput}
      />
    </div>
  );
}
