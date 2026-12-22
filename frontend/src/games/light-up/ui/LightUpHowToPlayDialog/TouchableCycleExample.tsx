import { HowToPlayCycleExample } from "@/components/HowToPlayCycleExample";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import { lightUpPlacementNames } from "@/games/light-up/ui/board/cell-accessible-name";
import { parseCycleStep } from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import {
  type LightUpCycleFigure,
  type LightUpHowToPlayBoard,
  parseLightUpFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/use-touchable-example";
import { cn } from "@/lib/utils";

type TouchableCycleExampleProps = {
  cycle: LightUpCycleFigure;
  figure: LightUpHowToPlayBoard;
};

function getStepName(rows: readonly string[]): string {
  const placement = parseCycleStep(rows);
  return placement === null ? "空白" : lightUpPlacementNames[placement];
}

const directionLeads = {
  forward: "押すたびに",
  backward: "右クリックでは",
} as const satisfies Record<LightUpCycleDirection, string>;

function describeCycle(
  { direction, steps }: LightUpCycleFigure,
  currentFrame: number | undefined,
): string {
  const names = steps.map(({ rows }) => getStepName(rows));
  return `${directionLeads[direction]}${names.join("、")}の順に変わる。今は${names[currentFrame ?? 0]}`;
}

export function TouchableCycleExample({
  cycle,
  figure,
}: TouchableCycleExampleProps) {
  const {
    example,
    operation,
    cycle: press,
    place,
  } = useTouchableExample(figure);
  const placement = example.placements[0] ?? null;
  // 最後の姿は最初の姿に戻ったところなので、今の姿には最初の姿を選ぶ。
  const currentFrame = cycle.steps.findIndex(
    ({ rows }) => parseCycleStep(rows) === placement,
  );

  return (
    <HowToPlayCycleExample
      frameCount={cycle.steps.length}
      renderFrame={(index, current) => {
        const step = cycle.steps[index];
        return step === undefined ? null : (
          <span
            className={cn(
              "rounded-xs outline-2 outline-offset-2",
              current ? "outline-foreground" : "outline-transparent",
            )}
          >
            <HowToPlayFigure
              figure={parseLightUpFigure(step.rows)}
              size="example"
            />
          </span>
        );
      }}
      currentFrame={currentFrame}
      arrowDirection="right"
      label={describeCycle(cycle, currentFrame)}
      example={
        <HowToPlayFigure
          figure={example}
          size="example"
          operation={operation}
          // 押すたびに次の姿へ進む手が続くので、手がかりは床に置いたままにする。
          hintCell={figure.pressedCell}
          hintDirection={figure.pressDirection}
          onCycleCell={press}
          onPlaceCell={place}
        />
      }
    />
  );
}
