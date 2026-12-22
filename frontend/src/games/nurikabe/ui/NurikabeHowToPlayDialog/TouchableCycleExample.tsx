import { HowToPlayCycleExample } from "@/components/HowToPlayCycleExample";
import type { NurikabeCell } from "@/games/nurikabe/puzzle/board";
import {
  getNextNurikabeCell,
  type NurikabeCycleDirection,
} from "@/games/nurikabe/puzzle/transitions";
import { nurikabeCellNames } from "@/games/nurikabe/ui/board/cell-names";
import {
  backwardCycleOperationExample,
  cycleOperationExample,
  type NurikabeHowToPlayExample,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/HowToPlayFigure";
import { TouchableFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableFigure";
import { useTouchableExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/use-touchable-example";
import { cn } from "@/lib/utils";

type TouchableCycleExampleProps = {
  direction: NurikabeCycleDirection;
};

const PRESS_COUNT = 3;

const examples = {
  forward: cycleOperationExample,
  backward: backwardCycleOperationExample,
} as const satisfies Record<NurikabeCycleDirection, NurikabeHowToPlayExample>;

const directionLeads = {
  forward: "押すたびに",
  backward: "右クリックでは",
} as const satisfies Record<NurikabeCycleDirection, string>;

function listCycleCells(direction: NurikabeCycleDirection): NurikabeCell[] {
  const cells: NurikabeCell[] = ["blank"];
  for (let press = 0; press < PRESS_COUNT; press += 1) {
    cells.push(getNextNurikabeCell(cells.at(-1) ?? "blank", direction));
  }
  return cells;
}

export function TouchableCycleExample({
  direction,
}: TouchableCycleExampleProps) {
  const example = examples[direction];
  const touchable = useTouchableExample(example);
  const pressedCell = example.hint?.cells[0] ?? 0;
  const current = touchable.session.puzzleState.cells[pressedCell] ?? "blank";
  const cycleCells = listCycleCells(direction);
  const names = cycleCells.map((cell) => nurikabeCellNames[cell]);

  return (
    <HowToPlayCycleExample
      frameCount={cycleCells.length}
      renderFrame={(index, isCurrent) => (
        <span
          className={cn(
            "rounded-xs outline-2 outline-offset-2",
            isCurrent ? "outline-foreground" : "outline-transparent",
          )}
        >
          <HowToPlayFigure
            width={1}
            height={1}
            cells={[
              {
                cell: cycleCells[index] ?? "blank",
                clue: null,
                violating: false,
                closesIsland: false,
              },
            ]}
            size="example"
          />
        </span>
      )}
      frameNames={names}
      // 最後の姿は最初の姿に戻ったところなので、今の姿には最初の姿を選ぶ。
      currentFrame={cycleCells.indexOf(current)}
      arrowDirection="right"
      label={`${directionLeads[direction]}${names.join("、")}の順に変わる。今は${nurikabeCellNames[current]}`}
      example={<TouchableFigure example={example} touchable={touchable} />}
    />
  );
}
