import { HowToPlayInputToggleExample } from "@/components/HowToPlayInputToggleExample";
import { islandInputOperationExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/figure-boards";
import { TouchableFigure } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableFigure";
import { useTouchableExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/use-touchable-example";
import { NurikabeIslandInputToggle } from "@/games/nurikabe/ui/NurikabeIslandInputToggle";
import { nurikabeGroundDesign } from "@/games/nurikabe/ui/nurikabe-ground-design";

export function TouchableIslandInputExample() {
  const touchable = useTouchableExample(islandInputOperationExample);
  const { inputMode, changed, toggleIslandInput } = touchable;
  const marking = inputMode === "island";

  return (
    <HowToPlayInputToggleExample
      groundDesign={nurikabeGroundDesign}
      board={
        <TouchableFigure
          example={islandInputOperationExample}
          touchable={touchable}
          hintShown={marking}
          touchScrollLock={marking ? "board" : "none"}
        />
      }
      togglePressHintShown={!marking && !changed}
      renderToggle={(overlay) => (
        <NurikabeIslandInputToggle
          inputMode={inputMode}
          overlay={overlay}
          onToggle={toggleIslandInput}
        />
      )}
    />
  );
}
