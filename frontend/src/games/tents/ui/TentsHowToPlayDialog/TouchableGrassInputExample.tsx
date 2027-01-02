import { HowToPlayInputToggleExample } from "@/components/HowToPlayInputToggleExample";
import { TentsGrassInputToggle } from "@/games/tents/ui/TentsGrassInputToggle";
import { ExampleHint } from "@/games/tents/ui/TentsHowToPlayDialog/ExampleHint";
import { createCellFigure } from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/tents/ui/TentsHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/tents/ui/TentsHowToPlayDialog/use-touchable-example";
import { tentsGroundDesign } from "@/games/tents/ui/tents-ground-design";

export function TouchableGrassInputExample() {
  const { state, operation, inputMode, toggleGrassInput, press, place } =
    useTouchableExample(() => createCellFigure(null));
  const growing = inputMode === "grass";
  const empty = state.placements[0] === null;

  return (
    <HowToPlayInputToggleExample
      groundDesign={tentsGroundDesign}
      board={
        <HowToPlayFigure
          figure={state}
          size="example"
          violationsShown={false}
          operation={operation}
          overlay={
            growing && empty ? (
              <ExampleHint
                hint={{ type: "press", cellIndex: 0 }}
                state={state}
              />
            ) : null
          }
          onPressCell={press}
          onPlaceCell={place}
        />
      }
      togglePressHintShown={!growing && empty}
      renderToggle={(overlay) => (
        <TentsGrassInputToggle
          inputMode={inputMode}
          overlay={overlay}
          onToggle={toggleGrassInput}
        />
      )}
    />
  );
}
