import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { PearlLoopCrossInputToggle } from "@/games/pearl-loop/ui/PearlLoopCrossInputToggle";
import { ExampleBoard } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/ExampleBoard";
import { crossInputOperationExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";
import { useTouchableExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/use-touchable-example";
import { pearlLoopGroundDesign } from "@/games/pearl-loop/ui/pearl-loop-ground-design";

export function TouchableCrossInputExample() {
  const touchable = useTouchableExample(crossInputOperationExample);
  const { example, changedFromStart, toggleCrossInput } = touchable;
  return (
    <HowToPlayExample
      figure={
        <div
          {...getPlaySceneAttributes(pearlLoopGroundDesign)}
          className="flex flex-col items-center gap-6"
        >
          <ExampleBoard
            touchable={touchable}
            hinting={example.inputMode === "cross"}
          />
          <div className="w-32">
            <PearlLoopCrossInputToggle
              inputMode={example.inputMode}
              overlay={
                changedFromStart ? null : (
                  <HowToPlayPressHint
                    frame="edge"
                    outline="square"
                    pointer="outside-corner"
                  />
                )
              }
              onToggle={toggleCrossInput}
            />
          </div>
        </div>
      }
    />
  );
}
