import { HowToPlayAlternationExample } from "@/components/HowToPlayAlternationExample";
import {
  pressButtonGestures,
  pressButtonLeads,
} from "@/components/how-to-play-press-button";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import {
  TENTS_EMPTY_CELL_NAME,
  tentsPlacementNames,
} from "@/games/tents/ui/board/accessible-name";
import { ExampleHint } from "@/games/tents/ui/TentsHowToPlayDialog/ExampleHint";
import {
  createCellFigure,
  type TentsAlternationFigure,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tents/ui/TentsHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/tents/ui/TentsHowToPlayDialog/use-touchable-example";
import { cn } from "@/lib/utils";

type TouchableAlternationExampleProps = { figure: TentsAlternationFigure };

function getPlacementName(placement: TentsPlacement): string {
  return placement === null
    ? TENTS_EMPTY_CELL_NAME
    : tentsPlacementNames[placement];
}

export function TouchableAlternationExample({
  figure,
}: TouchableAlternationExampleProps) {
  const { button, alternatingPlacements } = figure;
  const { state, operation, press, place } = useTouchableExample(() =>
    createCellFigure(null),
  );
  const placement = state.placements[0] ?? null;
  const names = alternatingPlacements.map(getPlacementName);

  return (
    <HowToPlayAlternationExample
      renderFrame={(index, current) => (
        <span
          className={cn(
            "rounded-xs outline-2 outline-offset-2",
            current ? "outline-foreground" : "outline-transparent",
          )}
        >
          <HowToPlayFigure
            figure={createCellFigure(alternatingPlacements[index])}
            size="example"
            violationsShown={false}
            label={names[index]}
          />
        </span>
      )}
      // もう一方のボタンで置いた姿は図に無いので、そのときはどの姿も示さない。
      currentFrame={alternatingPlacements.indexOf(placement)}
      label={`${pressButtonLeads[button]}${names.join("と")}が入れ替わる。今は${getPlacementName(placement)}`}
      example={
        <HowToPlayFigure
          figure={state}
          size="example"
          violationsShown={false}
          operation={operation}
          // 押すたびに姿が入れ替わる手が続くので、手がかりは置いたままにする。
          overlay={
            <ExampleHint
              hint={{ type: "press", cellIndex: 0 }}
              state={state}
              gesture={pressButtonGestures[button]}
            />
          }
          onPressCell={press}
          onPlaceCell={place}
        />
      }
    />
  );
}
