import { HowToPlayCycleExample } from "@/components/HowToPlayCycleExample";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsCycleDirection } from "@/games/tents/puzzle/transitions";
import {
  TENTS_EMPTY_CELL_NAME,
  tentsPlacementNames,
} from "@/games/tents/ui/board/accessible-name";
import { ExampleHint } from "@/games/tents/ui/TentsHowToPlayDialog/ExampleHint";
import {
  createCellFigure,
  type TentsCycleFigure,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tents/ui/TentsHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/tents/ui/TentsHowToPlayDialog/use-touchable-example";
import { cn } from "@/lib/utils";

type TouchableCycleExampleProps = { figure: TentsCycleFigure };

const directionLeads = {
  forward: "押すたびに",
  backward: "右クリックでは",
} as const satisfies Record<TentsCycleDirection, string>;

const gestures = {
  forward: "press",
  backward: "secondary-press",
} as const satisfies Record<TentsCycleDirection, string>;

function getPlacementName(placement: TentsPlacement): string {
  return placement === null
    ? TENTS_EMPTY_CELL_NAME
    : tentsPlacementNames[placement];
}

export function TouchableCycleExample({ figure }: TouchableCycleExampleProps) {
  const { direction, steps } = figure;
  const { state, operation, cycle, place } = useTouchableExample(() =>
    createCellFigure(null),
  );
  const placement = state.placements[0] ?? null;
  const names = steps.map(getPlacementName);

  return (
    <HowToPlayCycleExample
      frameCount={steps.length}
      renderFrame={(index, current) => (
        <span
          className={cn(
            "rounded-xs outline-2 outline-offset-2",
            current ? "outline-foreground" : "outline-transparent",
          )}
        >
          <HowToPlayFigure
            figure={createCellFigure(steps[index] ?? null)}
            size="example"
            violationsShown={false}
            label={names[index]}
          />
        </span>
      )}
      // 最後の姿は最初の姿に戻ったところなので、今の姿には最初の姿を選ぶ。
      currentFrame={steps.indexOf(placement)}
      arrowDirection="right"
      label={`${directionLeads[direction]}${names.join("、")}の順に変わる。今は${getPlacementName(placement)}`}
      example={
        <HowToPlayFigure
          figure={state}
          size="example"
          violationsShown={false}
          operation={operation}
          // 押すたびに次の姿へ進む手が続くので、手がかりは置いたままにする。
          overlay={
            <ExampleHint
              hint={{ type: "press", cellIndex: 0 }}
              state={state}
              gesture={gestures[direction]}
            />
          }
          onCycleCell={cycle}
          onPlaceCell={place}
        />
      }
    />
  );
}
