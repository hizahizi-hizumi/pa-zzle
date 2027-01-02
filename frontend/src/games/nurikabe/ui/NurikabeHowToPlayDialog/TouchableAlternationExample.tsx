import { HowToPlayAlternationExample } from "@/components/HowToPlayAlternationExample";
import { pressButtonLeads } from "@/components/how-to-play-press-button";
import type { NurikabeCell } from "@/games/nurikabe/puzzle/board";
import { getNextNurikabeCell } from "@/games/nurikabe/puzzle/transitions";
import { nurikabeCellNames } from "@/games/nurikabe/ui/board/cell-names";
import {
  alternationOperationExample,
  type NurikabeHowToPlayExample,
  secondaryAlternationOperationExample,
} from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/HowToPlayFigure";
import { TouchableFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableFigure";
import { useTouchableExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/use-touchable-example";
import type { PressButton } from "@/games/press-button";
import { cn } from "@/lib/utils";

type TouchableAlternationExampleProps = {
  button: PressButton;
};

const examples = {
  primary: alternationOperationExample,
  secondary: secondaryAlternationOperationExample,
} as const satisfies Record<PressButton, NurikabeHowToPlayExample>;

function listAlternatingCells(
  button: PressButton,
): readonly [NurikabeCell, NurikabeCell] {
  return ["blank", getNextNurikabeCell("blank", button)];
}

export function TouchableAlternationExample({
  button,
}: TouchableAlternationExampleProps) {
  const example = examples[button];
  const touchable = useTouchableExample(example);
  const pressedCell = example.hint?.cells[0] ?? 0;
  const current = touchable.session.puzzleState.cells[pressedCell] ?? "blank";
  const alternatingCells = listAlternatingCells(button);
  const [first, second] = alternatingCells;
  const names = [nurikabeCellNames[first], nurikabeCellNames[second]] as const;

  return (
    <HowToPlayAlternationExample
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
                cell: alternatingCells[index],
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
      // もう一方のボタンで押した姿は図に無いので、そのときはどの姿も示さない。
      currentFrame={alternatingCells.indexOf(current)}
      label={`${pressButtonLeads[button]}${names.join("と")}が入れ替わる。今は${nurikabeCellNames[current]}`}
      example={<TouchableFigure example={example} touchable={touchable} />}
    />
  );
}
