import { HowToPlayExample } from "@/components/HowToPlayExample";
import { parseCycleStep } from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import type {
  LightUpCycleFigure,
  LightUpHowToPlayBoard,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { CycleFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/TouchableCycleExample/CycleFigure";
import { useTouchableExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/use-touchable-example";

type TouchableCycleExampleProps = {
  /** 巡る順の図。押すときの順か、右クリックのときの逆の順。 */
  cycle: LightUpCycleFigure;
  /** 触れる床1つ。巡る順の最初の姿から始め、図と同じ向きに押す所を示す。 */
  figure: LightUpHowToPlayBoard;
};

/**
 * 巡る順の図と、本番の床1つの触れる例。床は図の真下の中央に置く。
 * 床は本番と同じく、押すと押す順に、右クリックで逆の順に変わり、図の中で今の姿にあたるマスを輪郭で示す。
 * 押すたびに次の姿へ進む手が続くので、押す所の手がかりは床に置いたままにする。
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
  const currentFrame = cycle.steps.findIndex(
    ({ rows }) => parseCycleStep(rows) === placement,
  );

  return (
    <div className="flex flex-col items-center gap-8">
      <CycleFigure cycle={cycle} currentFrame={currentFrame} />
      <HowToPlayExample
        figure={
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
    </div>
  );
}
