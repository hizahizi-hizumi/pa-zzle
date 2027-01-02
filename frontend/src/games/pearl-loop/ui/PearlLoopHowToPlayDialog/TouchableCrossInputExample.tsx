import { HowToPlayInputToggleExample } from "@/components/HowToPlayInputToggleExample";
import { PearlLoopCrossInputToggle } from "@/games/pearl-loop/ui/PearlLoopCrossInputToggle";
import { ExampleBoard } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/ExampleBoard";
import { crossInputOperationExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { useTouchableExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/use-touchable-example";
import { pearlLoopGroundDesign } from "@/games/pearl-loop/ui/pearl-loop-ground-design";

export function TouchableCrossInputExample() {
  const touchable = useTouchableExample(crossInputOperationExample);
  const { example, changedFromStart, toggleCrossInput } = touchable;
  return (
    <HowToPlayInputToggleExample
      groundDesign={pearlLoopGroundDesign}
      board={
        <ExampleBoard
          touchable={touchable}
          hinting={example.inputMode === "cross"}
        />
      }
      togglePressHintShown={!changedFromStart}
      renderToggle={(overlay) => (
        <PearlLoopCrossInputToggle
          inputMode={example.inputMode}
          overlay={overlay}
          onToggle={toggleCrossInput}
        />
      )}
    />
  );
}
