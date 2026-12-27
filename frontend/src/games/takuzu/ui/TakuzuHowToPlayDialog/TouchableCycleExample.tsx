import { HowToPlayCycleExample } from "@/components/HowToPlayCycleExample";
import type { TakuzuCycleDirection } from "@/games/takuzu/puzzle/transitions";
import { takuzuTileNames } from "@/games/takuzu/ui/board/tile-names";
import {
  createTakuzuExampleBoard,
  findTakuzuExampleHintCell,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";
import type {
  TakuzuHowToPlayFigureBoard,
  TakuzuHowToPlayOperationFigures,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/takuzu/ui/TakuzuHowToPlayDialog/use-touchable-example";

type TouchableCycleExampleProps = {
  cycle: TakuzuHowToPlayOperationFigures;
  board: TakuzuHowToPlayFigureBoard;
};

const arrowDirections = {
  forward: "right",
  backward: "left",
} as const satisfies Record<TakuzuCycleDirection, "right" | "left">;

function getFrameName(board: TakuzuHowToPlayFigureBoard): string {
  const cell = createTakuzuExampleBoard(board).board.cells[0] ?? null;
  return cell === null ? "空き" : takuzuTileNames[cell];
}

const directionNames = {
  forward: "",
  backward: "右クリックでは",
} as const satisfies Record<TakuzuCycleDirection, string>;

function describeCycle(
  { direction, steps }: TakuzuHowToPlayOperationFigures,
  currentFrame: number | undefined,
): string {
  const names = steps.map(getFrameName);
  const ordered = direction === "forward" ? names : [...names].reverse();
  const current = currentFrame === undefined ? undefined : names[currentFrame];
  return [
    `${directionNames[direction]}${ordered.join("、")}の順に変わる`,
    `${ordered.at(-1)}の次は${ordered[0]}に戻る`,
    current === undefined ? null : `今は${current}`,
  ]
    .filter((sentence) => sentence !== null)
    .join("。");
}

export function TouchableCycleExample({
  cycle,
  board,
}: TouchableCycleExampleProps) {
  const { example, tap } = useTouchableExample(board);
  const cell = example.board.cells[0] ?? null;
  const found = cycle.steps.findIndex(
    (frame) => createTakuzuExampleBoard(frame).board.cells[0] === cell,
  );
  const currentFrame = found === -1 ? undefined : found;
  const hintCell = findTakuzuExampleHintCell(board, example);

  return (
    <HowToPlayCycleExample
      frameCount={cycle.steps.length}
      renderFrame={(index, current) => {
        const frame = cycle.steps[index];
        return frame === undefined ? null : (
          <HowToPlayFigure
            example={createTakuzuExampleBoard(frame)}
            size="example"
            outlined={current}
          />
        );
      }}
      currentFrame={currentFrame}
      arrowDirection={arrowDirections[cycle.direction]}
      returns
      label={describeCycle(cycle, currentFrame)}
      example={
        <HowToPlayFigure
          example={example}
          size="example"
          pressedCells={hintCell === null ? undefined : [hintCell]}
          pressDirection={board.pressDirection}
          onTapCell={tap}
        />
      }
    />
  );
}
