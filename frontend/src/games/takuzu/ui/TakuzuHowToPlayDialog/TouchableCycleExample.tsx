import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  createTakuzuExampleBoard,
  findTakuzuExampleHintCell,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import type {
  TakuzuHowToPlayFigureBoard,
  TakuzuHowToPlayOperationFigures,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/HowToPlayFigure";
import { CycleFigure } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/TouchableCycleExample/CycleFigure";
import { useTouchableExample } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/use-touchable-example";

type TouchableCycleExampleProps = {
  cycle: TakuzuHowToPlayOperationFigures;
  board: TakuzuHowToPlayFigureBoard;
};

export function TouchableCycleExample({
  cycle,
  board,
}: TouchableCycleExampleProps) {
  const { example, tap } = useTouchableExample(board);
  const cell = example.board.cells[0] ?? null;
  const currentFrame = cycle.steps.findIndex(
    (frame) => createTakuzuExampleBoard(frame).board.cells[0] === cell,
  );
  const hintCell = findTakuzuExampleHintCell(board, example);

  return (
    <div className="flex flex-col items-center gap-8">
      <CycleFigure cycle={cycle} currentFrame={currentFrame} />
      <HowToPlayExample
        figure={
          <HowToPlayFigure
            example={example}
            size="example"
            pressedCells={hintCell === null ? undefined : [hintCell]}
            pressDirection={board.pressDirection}
            onTapCell={tap}
          />
        }
      />
    </div>
  );
}
