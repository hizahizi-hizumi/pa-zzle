import { HowToPlayAlternationExample } from "@/components/HowToPlayAlternationExample";
import { pressButtonLeads } from "@/components/how-to-play-press-button";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import { lightUpPlacementNames } from "@/games/light-up/ui/board/cell-accessible-name";
import {
  alternationExample,
  createAlternationFrame,
  type LightUpAlternationFigure,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/use-touchable-example";
import { cn } from "@/lib/utils";

type TouchableAlternationExampleProps = {
  alternation: LightUpAlternationFigure;
};

function getPlacementName(placement: LightUpPlacement): string {
  return placement === null ? "空白" : lightUpPlacementNames[placement];
}

export function TouchableAlternationExample({
  alternation,
}: TouchableAlternationExampleProps) {
  const { button, placements } = alternation;
  const { example, operation, press, place } =
    useTouchableExample(alternationExample);
  const placement = example.placements[alternationExample.pressedCell] ?? null;
  const names = placements.map(getPlacementName);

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
            figure={createAlternationFrame(placements[index])}
            size="example"
          />
        </span>
      )}
      // もう一方のボタンで押した姿は図に無いので、そのときはどの姿も示さない。
      currentFrame={placements.indexOf(placement)}
      label={`${pressButtonLeads[button]}${names.join("と")}が入れ替わる。今は${getPlacementName(placement)}`}
      example={
        <HowToPlayFigure
          figure={example}
          size="example"
          operation={operation}
          // 押すたびに次の姿へ進む手が続くので、手がかりは床に置いたままにする。
          hintCell={alternationExample.pressedCell}
          hintButton={button}
          onPressCell={press}
          onPlaceCell={place}
        />
      }
    />
  );
}
