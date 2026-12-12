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
  /** 巡る順の図。押すときの順か、右クリックのときの逆の順。 */
  cycle: LightUpCycleFigure;
  /** 触れる床1つ。巡る順の最初の姿から始め、図と同じ向きに押す所を示す。 */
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

/** 読み上げでは、巡る順の図を1枚の絵として、向き・巡る順・今の姿を伝える。 */
function describeCycle(
  { direction, steps }: LightUpCycleFigure,
  currentFrame: number | undefined,
): string {
  const names = steps.map(({ rows }) => getStepName(rows));
  return `${directionLeads[direction]}${names.join("、")}の順に変わる。今は${names[currentFrame ?? 0]}`;
}

/**
 * 巡る順の図と、本番の床1つの触れる例。図は床1つの姿を左から順に右向きの矢印でつなぎ、最後に最初の姿へ戻った床を置く。
 * 右クリックの図も左から右へ読み、並ぶ姿の順で逆に巡ることを示す。図の床は触れる例と同じ大きさの本番の盤面のマスで描き、
 * 触れる床の今の姿にあたる床の外側に輪郭を引く。
 * 触れる床は本番と同じく、押すと押す順に、右クリックで逆の順に変わる。押すたびに次の姿へ進む手が続くので、
 * 押す所の手がかりは床に置いたままにする。
 */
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
          hintCell={figure.pressedCell}
          hintDirection={figure.pressDirection}
          onCycleCell={press}
          onPlaceCell={place}
        />
      }
    />
  );
}
