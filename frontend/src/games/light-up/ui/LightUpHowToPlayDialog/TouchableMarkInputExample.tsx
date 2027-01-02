import { HowToPlayInputToggleExample } from "@/components/HowToPlayInputToggleExample";
import {
  differsFromInitialLightUpExample,
  findLightUpExampleHintCell,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/example-board";
import { markExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/light-up/ui/LightUpHowToPlayDialog/use-touchable-example";
import { LightUpMarkInputToggle } from "@/games/light-up/ui/LightUpMarkInputToggle";
import { lightUpGroundDesign } from "@/games/light-up/ui/light-up-ground-design";

export function TouchableMarkInputExample() {
  const { example, operation, inputMode, toggleMarkInput, press, place } =
    useTouchableExample(markExample);
  const marking = inputMode === "mark";
  const changed = differsFromInitialLightUpExample(markExample, example);

  return (
    <HowToPlayInputToggleExample
      groundDesign={lightUpGroundDesign}
      board={
        <HowToPlayFigure
          figure={example}
          size="example"
          operation={operation}
          hintCell={
            marking ? findLightUpExampleHintCell(markExample, example) : null
          }
          onPressCell={press}
          onPlaceCell={place}
        />
      }
      togglePressHintShown={!marking && !changed}
      renderToggle={(overlay) => (
        <LightUpMarkInputToggle
          inputMode={inputMode}
          overlay={overlay}
          onToggle={toggleMarkInput}
        />
      )}
    />
  );
}
